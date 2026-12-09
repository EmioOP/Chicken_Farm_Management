"use client";
import { useFarm } from "@/components/FarmProvider";
import { Field, Fold, rs, Stat, values } from "@/components/ui";
import { predict, priceSeries, today } from "@/lib/calc";
import { supabase } from "@/lib/supabase";

export default function Prices() {
  const { prices, farm, save, busy, L } = useFarm();
  const S = priceSeries(prices);
  return (
    <>
      <section className="card"><Stat label={`${L("latest")} · ${new Date(S.end).toISOString().slice(0, 10)}`} value={rs(S.v[S.v.length - 1])} /></section>
      <section className="card">
        {[7, 14, 30, 40].map(h => {
          const r = predict(S, h);
          return (
            <div className="rec" key={h}>
              <div>{L("inDays")} <b>{h}</b><br /><span className="mute">{L("range")}: {rs(r.lo)} – {rs(r.hi)}</span></div>
              <b className="big">{rs(r.p)}</b>
            </div>
          );
        })}
        <p className="mute">{L("rough")}</p>
      </section>
      <Fold title={L("addPrice")} open>
        <form onSubmit={e => {
          e.preventDefault();
          const v = values(e.currentTarget);
          save(() => supabase.from("prices").upsert({ farm_id: farm.id, date: v.date, rate: Number(v.rate) }, { onConflict: "farm_id,date" }));
        }}>
          <Field name="date" label={L("date")} type="date" required max={today()} defaultValue={today()} />
          <Field name="rate" label={L("rate")} type="number" required min={1} />
          <button disabled={busy}>{L("save")}</button>
        </form>
      </Fold>
    </>
  );
}
