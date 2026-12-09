"use client";
import { uuid } from "@/lib/uuid";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { useFarm } from "@/components/FarmProvider";
import { QuickDeaths, QuickFeed } from "@/components/Quick";
import { Field, Fold, num, rs, Stat, values } from "@/components/ui";
import { ageOn, summary, today } from "@/lib/calc";
import { supabase } from "@/lib/supabase";
import type { Batch } from "@/lib/types";

export default function Home() {
  const { batches, entries, farm, save, busy, L } = useFarm();
  const router = useRouter();
  const live = batches.filter(b => !b.deleted_at), trash = batches.filter(b => b.deleted_at);
  const sorted = [...live].sort((a, b) => b.placed.localeCompare(a.placed));
  const open = sorted.filter(b => !b.closed), done = sorted.filter(b => b.closed);
  const profit = done.reduce((a, b) => a + summary(b, entries).profit, 0);

  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = values(e.currentTarget), id = uuid();
    const ok = await save(() => supabase.from("batches").insert({
      id, farm_id: farm.id, name: v.name, placed: v.placed, chicks: Number(v.chicks), chick_price: Number(v.chickPrice), supplier: v.supplier,
    }));
    if (ok) router.push(`/batch/${id}`);
  }

  const card = (b: Batch) => {
    const s = summary(b, entries);
    return (
      <article className="card" key={b.id}>
        <Link className="batch" href={`/batch/${b.id}`}>
          <h3>{b.name} ›</h3>
          <div className="stats">
            {b.closed
              ? <><Stat label={L("profit")} value={rs(s.profit)} tone={s.profit < 0 ? "bad" : "good"} /><Stat label={L("fcr")} value={num(s.fcr, 2)} /></>
              : <><Stat label={L("day")} value={ageOn(b, today())} /><Stat label={L("alive")} value={num(s.alive)} /></>}
            <Stat label={L("mortality")} value={num(s.mortality) + "%"} />
            <Stat label={L("feed")} value={num(s.feed)} />
          </div>
        </Link>
        {!b.closed && <><QuickDeaths batch={b} s={s} /><Fold title={L("feedAdd")}><QuickFeed batch={b} /></Fold></>}
      </article>
    );
  };

  return (
    <>
      <h2>{L("active")}</h2>
      {open.length ? open.map(card) : <p className="mute">{L("none")}</p>}
      <Fold title={"＋ " + L("newBatch")} open={!live.length}>
        <form onSubmit={create}>
          <Field name="name" label={L("name")} required maxLength={60} />
          <Field name="placed" label={L("placed")} type="date" required max={today()} defaultValue={today()} />
          <Field name="chicks" label={L("chicks")} type="number" required min={1} step={1} />
          <Field name="chickPrice" label={L("chickPrice")} type="number" required />
          <Field name="supplier" label={L("supplier")} />
          <button disabled={busy}>{L("save")}</button>
        </form>
      </Fold>
      <section className="card">
        <div className="stats">
          <Stat label={L("birdsNow")} value={num(open.reduce((a, b) => a + summary(b, entries).alive, 0))} />
          <Stat label={L("totalProfit")} value={rs(profit)} tone={profit < 0 ? "bad" : "good"} />
          <Stat label={L("feedAll")} value={num(live.reduce((a, b) => a + summary(b, entries).feed, 0))} />
        </div>
      </section>
      {done.length > 0 && <><h2>{L("closed")}</h2>{done.map(card)}</>}
      {trash.length > 0 && (
        <Fold title={`${L("trash")} (${trash.length})`}>
          <p className="mute">{L("trashNote")}</p>
          {trash.map(b => (
            <div className="rec" key={b.id}>
              <Link href={`/batch/${b.id}`}><b>{b.name}</b><br /><span className="mute">{b.placed}</span></Link>
              <button className="alt" disabled={busy} onClick={() => save(() => supabase.from("batches").update({ deleted_at: null }).eq("id", b.id), L("restored"))}>{L("restore")}</button>
            </div>
          ))}
        </Fold>
      )}
    </>
  );
}
