"use client";
import { useParams, useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useFarm } from "@/components/FarmProvider";
import ConfirmButton from "@/components/ConfirmButton";
import DeleteForever from "@/components/DeleteForever";
import { QuickDeaths, QuickFeed } from "@/components/Quick";
import { Field, Fold, num, rs, Stat, values } from "@/components/ui";
import { ageOn, DAY, predict, priceSeries, summary, today, toTime } from "@/lib/calc";
import { supabase } from "@/lib/supabase";
import { FEEDS, type Entry, type FeedType, type Kind } from "@/lib/types";

export default function BatchPage() {
  const { id } = useParams<{ id: string }>();
  const { batches, entries, prices, farm, save, addEntry, toast, busy, L } = useFarm();
  const router = useRouter();
  const [kind, setKind] = useState<Kind>("death");
  const batch = batches.find(b => b.id === id);
  if (!batch) return <p className="card">{L("notFound")}</p>;

  const s = summary(batch, entries);
  const trashed = Boolean(batch.deleted_at);
  const mine = entries.filter(e => e.batch_id === id).sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at));
  const update = (change: object) => save(() => supabase.from("batches").update(change).eq("id", id));

  // Reads a form, checks its date, and clears it once saved.
  const onSubmit = (run: (v: Record<string, string>) => Promise<boolean> | void) => async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget, v = values(form);
    if (v.date < batch.placed || v.date > today()) return toast(L("eDate"));
    if (await run(v)) form.reset();
  };
  const date = <Field name="date" label={L("date")} type="date" required min={batch.placed} max={today()} defaultValue={today()} />;
  const submit = <button disabled={busy}>{L("save")}</button>;

  let forecast = null;
  if (!batch.closed) {
    const S = priceSeries(prices), h = Math.round((toTime(batch.placed) + 40 * DAY - S.end) / DAY);
    if (h >= 1 && h <= 100) { const r = predict(S, h); forecast = <p className="mute">{L("d40")}: <b>{rs(r.p)}</b> ({rs(r.lo)} – {rs(r.hi)})</p>; }
  }

  const describe = (e: Entry) =>
    e.kind === "death" ? `${L("deaths")}: ${e.qty}`
    : e.kind === "feed" ? `${L(e.feed_type!)}: ${num(e.kg)}`
    : e.kind === "weight" ? `${L("weightKind")}: ${e.qty} g`
    : e.kind === "expense" ? `${e.note}: ${rs(e.amount)}`
    : e.kind === "sale" ? `${L("sale")}: ${e.qty} · ${num(e.kg)} kg × ${rs(e.rate, 2)}${e.note ? " · " + e.note : ""}`
    : e.note;

  const stage = (key: "brooder" | "shed") => (
    <section className="card">
      <h3>{L(key === "shed" ? "grower" : "brooder")}{key === "shed" && batch.move_shed ? ` · ${batch.move_shed}` : ""}</h3>
      <div className="stats">
        <Stat label={L("deaths")} value={num(s.stages[key].deaths)} />
        <Stat label={L("feedKg")} value={num(s.stages[key].feed)} />
        <Stat label={L("feedCost")} value={rs(s.stages[key].feedCost)} />
        <Stat label={L("days")} value={s.stages[key].days.size} />
      </div>
    </section>
  );

  return (
    <>
      <h2>{batch.name}</h2>
      {trashed && <p className="card bad">{L("inTrash")}</p>}
      <p className="mute">{L("placed")}: {batch.placed} · {num(batch.chicks)}{batch.supplier && ` · ${batch.supplier}`}</p>
      <section className="card">
        <div className="stats">
          {!batch.closed && <Stat label={L("day")} value={ageOn(batch, today())} />}
          <Stat label={L("alive")} value={num(s.alive)} tone={s.alive < 0 ? "bad" : undefined} />
          <Stat label={L("deaths")} value={num(s.deaths)} />
          <Stat label={L("mortality")} value={num(s.mortality) + "%"} />
        </div>
        {forecast}
      </section>

      {!batch.closed && !trashed && (
        <>
          <section className="card"><QuickDeaths batch={batch} s={s} /></section>
          <section className="card"><QuickFeed batch={batch} /></section>

          <Fold title={L("otherDay")}>
            <form onSubmit={onSubmit(v => {
              const e = { batch_id: id, date: v.date, kind };
              if (kind === "note") return addEntry({ ...e, note: v.note });
              const n = Number(v.value);
              if (!(n > 0) || (kind !== "feed" && !Number.isInteger(n))) { toast(L("value")); return; }
              if (kind === "death") { if (n > s.alive) { toast(L("eBirds")); return; } return addEntry({ ...e, qty: n }); }
              if (kind === "weight") return addEntry({ ...e, qty: n });
              const type = v.feedType as FeedType;
              return addEntry({ ...e, kg: n, feed_type: type, rate: Number(farm[`feed_${type}`]) });
            })}>
              {date}
              <label>{L("recordType")}
                <select value={kind} onChange={e => setKind(e.target.value as Kind)}>
                  <option value="death">{L("deaths")}</option><option value="feed">{L("feedWord")}</option>
                  <option value="weight">{L("weightKind")}</option><option value="note">{L("noteKind")}</option>
                </select>
              </label>
              {kind === "feed" && <label>{L("feedType")}<select name="feedType">{FEEDS.map(f => <option key={f} value={f}>{L(f)}</option>)}</select></label>}
              {kind === "note" ? <Field name="note" label={L("note")} required /> : <Field name="value" label={L("value")} type="number" required />}
              {submit}
            </form>
          </Fold>

          <Fold title={L("transfer") + (batch.move_date ? ` ✓ ${batch.move_shed}, ${batch.move_date}` : "")}>
            <form key={batch.move_date} onSubmit={e => { e.preventDefault(); const v = values(e.currentTarget); if (v.date < batch.placed || v.date > today()) return toast(L("eDate")); update({ move_date: v.date, move_shed: v.shed }); }}>
              <Field name="date" label={L("movedOn")} type="date" required min={batch.placed} max={today()} defaultValue={batch.move_date || today()} />
              <Field name="shed" label={L("shed")} required defaultValue={batch.move_shed} />
              {submit}
            </form>
          </Fold>

          <Fold title={L("expense")}>
            <form onSubmit={onSubmit(v => addEntry({ batch_id: id, date: v.date, kind: "expense", note: v.what, amount: Number(v.amount) }))}>
              {date}<Field name="what" label={L("what")} required /><Field name="amount" label={L("amount")} type="number" required />{submit}
            </form>
          </Fold>

          <Fold title={L("sale")}>
            <form key={s.alive} onSubmit={onSubmit(async v => {
              const birds = Number(v.birds);
              if (birds > s.alive) { toast(L("eBirds")); return false; }
              const ok = await addEntry({ batch_id: id, date: v.date, kind: "sale", qty: birds, kg: Number(v.weight), rate: Number(v.rate), note: v.buyer });
              if (ok && v.completes) await update({ closed: true });
              return ok;
            })}>
              {date}
              <Field name="birds" label={L("birdsSold")} type="number" required min={1} step={1} defaultValue={Math.max(s.alive, 0)} />
              <Field name="weight" label={L("weight")} type="number" required />
              <Field name="rate" label={L("rate")} type="number" required />
              <Field name="buyer" label={L("buyer")} />
              <label className="check"><input type="checkbox" name="completes" defaultChecked />{L("completes")}</label>
              {submit}
            </form>
          </Fold>
        </>
      )}

      {stage("brooder")}
      {stage("shed")}

      <section className="card">
        <h3>{L("report")}</h3>
        {s.unpriced > 0 && (
          <>
            <p className="bad">{L("unpriced")}</p>
            <button className="alt" disabled={busy} onClick={() => save(async () => {
              for (const f of FEEDS) {
                const rate = Number(farm[`feed_${f}`]);
                if (!rate) continue;
                const result = await supabase.from("entries").update({ rate }).eq("batch_id", id).eq("kind", "feed").eq("feed_type", f).eq("rate", 0);
                if (result.error) return result;
              }
              return { error: null };
            })}>{L("applyPrices")}</button>
          </>
        )}
        <div className="stats">
          <Stat label={L("feed")} value={num(s.feed)} />
          <Stat label={L("feedPerBird")} value={num(s.feedPerBird, 2)} />
          <Stat label={L("chickCost")} value={rs(s.chickCost)} />
          <Stat label={L("feedCost")} value={rs(s.feedCost)} />
          <Stat label={L("other")} value={rs(s.other)} />
          <Stat label={L("cost")} value={rs(s.cost)} />
          {s.sold > 0 && <>
            <Stat label={L("birdsSold")} value={num(s.sold)} />
            <Stat label={L("avgWeight")} value={num(s.avgWeight, 2)} />
            <Stat label={L("fcr")} value={num(s.fcr, 2)} />
            <Stat label={L("revenue")} value={rs(s.revenue)} />
          </>}
          {batch.closed && <>
            <Stat label={L("costPerBird")} value={rs(s.costPerBird, 1)} />
            <Stat label={L("costPerKg")} value={rs(s.costPerKg, 1)} />
            <Stat label={L("profit")} value={rs(s.profit)} tone={s.profit < 0 ? "bad" : "good"} />
            <Stat label={L("profitPerBird")} value={rs(s.profitPerBird, 1)} />
            <Stat label={L("missing")} value={num(s.alive)} tone={s.alive ? "bad" : undefined} />
          </>}
        </div>
        {trashed ? null : batch.closed
          ? <button className="alt" onClick={() => update({ closed: false })}>{L("reopen")}</button>
          : s.sold > 0 && <button onClick={() => update({ closed: true })}>{L("finish")}</button>}
      </section>

      <Fold title={L("history")}>
        {mine.map(e => (
          <div className="rec" key={e.id}>
            <div><b>{e.date}</b> · {L("day")} {ageOn(batch, e.date)}<br />{describe(e)}</div>
            {!batch.closed && !trashed && <ConfirmButton armed={L("tapAgain")} disabled={busy} onConfirm={() => save(() => supabase.from("entries").delete().eq("id", e.id))}>{L("del")}</ConfirmButton>}
          </div>
        ))}
      </Fold>
      {trashed ? (
        <>
          <button disabled={busy} onClick={() => save(() => supabase.from("batches").update({ deleted_at: null }).eq("id", id), L("restored"))}>{L("restore")}</button>
          <DeleteForever batch={batch} after={() => router.push("/")} />
        </>
      ) : (
        <ConfirmButton className="alt danger" armed={L("tapAgain")} disabled={busy} onConfirm={async () => {
          if (await save(() => supabase.from("batches").update({ deleted_at: new Date().toISOString() }).eq("id", id), L("movedTrash"))) router.push("/");
        }}>{L("moveTrash")}</ConfirmButton>
      )}
    </>
  );
}
