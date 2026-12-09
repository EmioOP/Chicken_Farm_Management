"use client";
import { useFarm } from "@/components/FarmProvider";
import { FarmSetup } from "@/components/Gate";
import { Field, Fold, values } from "@/components/ui";
import { importOld } from "@/lib/importOld";
import { supabase } from "@/lib/supabase";
import { FEEDS } from "@/lib/types";

export default function Settings() {
  const { farm, farms, email, save, busy, reload, chooseFarm, toast, L } = useFarm();
  return (
    <>
      <section className="card">
        <form key={farm.id} onSubmit={e => {
          e.preventDefault();
          const v = values(e.currentTarget);
          save(() => supabase.from("farms").update({
            name: v.name, feed_pre: Number(v.pre), feed_starter: Number(v.starter), feed_finisher: Number(v.finisher), bag_kg: Number(v.bag),
          }).eq("id", farm.id));
        }}>
          <Field name="name" label={L("farm")} required maxLength={60} defaultValue={farm.name} />
          <p className="wide"><b>{L("feedPrices")}</b><br /><span className="mute">{L("priceNote")}</span></p>
          {FEEDS.map(f => <Field key={f} name={f} label={L(f)} type="number" required defaultValue={farm[`feed_${f}`]} />)}
          <Field name="bag" label={L("bagKg")} type="number" required min={1} defaultValue={farm.bag_kg} />
          <button disabled={busy}>{L("save")}</button>
        </form>
      </section>

      <section className="card">
        <h3>{L("code")}: <code>{farm.join_code}</code></h3>
        <p className="mute">{L("shareCode")}</p>
        {farms.length > 1 && (
          <label>{L("chooseFarm")}
            <select value={farm.id} onChange={e => chooseFarm(e.target.value)}>{farms.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
          </label>
        )}
      </section>
      <Fold title={L("joinFarm")}><FarmSetup L={L} joinOnly done={async id => { chooseFarm(id); await reload(); }} /></Fold>

      <Fold title={L("oldImport")}>
        <p className="mute">{L("oldImportNote")}</p>
        <input type="file" accept=".json" disabled={busy} onChange={async e => {
          const input = e.currentTarget, file = input.files?.[0];
          if (!file) return;
          const ok = await save(async () => {
            try { await importOld(file, farm); return { error: null }; } catch (error) { return { error }; }
          }, L("imported"));
          if (!ok) toast(L("eFile"));
          input.value = "";
        }} />
      </Fold>

      <p className="mute">{email}</p>
      <button className="alt" onClick={() => supabase.auth.signOut()}>{L("signOut")}</button>
    </>
  );
}
