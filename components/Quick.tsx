"use client";
// One-tap entry for today. The date is filled in automatically.
import { uuid } from "@/lib/uuid";
import { useState } from "react";
import { today, type Summary } from "@/lib/calc";
import { supabase } from "@/lib/supabase";
import { FEEDS, type Batch, type FeedType } from "@/lib/types";
import { useFarm } from "./FarmProvider";
import { num } from "./ui";

function useQuick(batch: Batch, kind: "death" | "feed") {
  const { entries, busy, save, addEntry, L } = useFarm();
  const [text, setText] = useState("");
  const [lastId, setLastId] = useState("");
  const todays = entries.filter(e => e.batch_id === batch.id && e.kind === kind && e.date === today());
  const last = todays.find(e => e.id === lastId);
  const undo = last && (
    <button type="button" className="alt" disabled={busy}
      onClick={async () => { if (await save(() => supabase.from("entries").delete().eq("id", last.id))) setLastId(""); }}>
      {L("undo")} ({num(kind === "death" ? last.qty : last.kg)})
    </button>
  );
  async function add(values: { qty?: number; kg?: number; rate?: number; feed_type?: FeedType }) {
    const id = uuid();
    if (await addEntry({ batch_id: batch.id, date: today(), kind, ...values }, id)) { setText(""); setLastId(id); }
  }
  return { text, setText, todays, undo, add };
}

export function QuickDeaths({ batch, s }: { batch: Batch; s: Summary }) {
  const { L, toast, busy } = useFarm();
  const q = useQuick(batch, "death");
  const step = (by: number) => q.setText(String(Math.max(0, (Number(q.text) || 0) + by) || ""));
  const submit = () => {
    const n = Number(q.text);
    if (!Number.isInteger(n) || n < 1) return toast(L("eCount"));
    if (today() < batch.placed) return toast(L("eDate"));
    if (n > s.alive) { q.setText(""); return toast(L("eBirds")); }
    q.add({ qty: n });
  };
  return (
    <form className="quick" noValidate onSubmit={e => { e.preventDefault(); submit(); }}>
      <label htmlFor={`d-${batch.id}`}>{L("diedToday")}</label>
      <div className="stepper">
        <button type="button" className="alt" aria-label={L("less")} onClick={() => step(-1)}>−</button>
        <input id={`d-${batch.id}`} type="number" inputMode="numeric" placeholder="0" value={q.text} onChange={e => q.setText(e.target.value)} />
        <button type="button" className="alt" aria-label={L("more")} onClick={() => step(1)}>+</button>
        <button disabled={busy}>{L("add")}</button>
      </div>
      <div className="today"><span>{L("soFar")}: <b>{num(q.todays.reduce((a, e) => a + e.qty, 0))}</b></span>{q.undo}</div>
    </form>
  );
}

export function QuickFeed({ batch }: { batch: Batch }) {
  const { L, toast, busy, farm, entries } = useFarm();
  const q = useQuick(batch, "feed");
  // Start with the type used most recently for this batch.
  const latest = entries.filter(e => e.batch_id === batch.id && e.kind === "feed").sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  const [chosen, setType] = useState<FeedType | "">("");
  const type: FeedType = chosen || latest?.feed_type || "pre";
  const submit = () => {
    const kg = Number(q.text);
    if (!(kg > 0)) return toast(L("eKg"));
    if (today() < batch.placed) return toast(L("eDate"));
    q.add({ kg, feed_type: type, rate: Number(farm[`feed_${type}`]) });
  };
  return (
    <form className="quick" noValidate onSubmit={e => { e.preventDefault(); submit(); }}>
      <label htmlFor={`f-${batch.id}`}>{L("feedAdd")}</label>
      <select aria-label={L("feedType")} value={type} onChange={e => setType(e.target.value as FeedType)}>
        {FEEDS.map(f => <option key={f} value={f}>{L(f)}</option>)}
      </select>
      <div className="stepper">
        <input id={`f-${batch.id}`} type="number" inputMode="decimal" step="any" placeholder="kg" value={q.text} onChange={e => q.setText(e.target.value)} />
        <button type="button" className="alt" onClick={() => q.setText(String((Number(q.text) || 0) + Number(farm.bag_kg)))}>{L("bag")}</button>
        <button disabled={busy}>{L("add")}</button>
      </div>
      <div className="today"><span>{L("soFar")}: <b>{num(q.todays.reduce((a, e) => a + Number(e.kg), 0))} kg</b></span>{q.undo}</div>
    </form>
  );
}
