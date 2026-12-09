// Moves a backup file from the earlier single-device app into Supabase.
// Ids are derived from the file, so importing the same file twice does not duplicate records.
import { supabase } from "./supabase";
import { FEEDS, type Farm, type NewEntry } from "./types";

async function stableId(text: string) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  const x = Array.from(h.slice(0, 16), n => n.toString(16).padStart(2, "0")).join("");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}
const check = ({ error }: { error: unknown }) => { if (error) throw error; };

export async function importOld(file: File, farm: Farm) {
  const data = JSON.parse(await file.text());
  if (data.version !== 1 || !Array.isArray(data.batches)) throw new Error("not a backup");

  for (const b of data.batches) {
    const batchId = await stableId(`${farm.id}|${b.id}`);
    check(await supabase.from("batches").upsert({
      id: batchId, farm_id: farm.id, name: b.name, placed: b.placed, chicks: b.chicks, chick_price: b.chickPrice || 0,
      supplier: b.supplier || "", move_date: b.transfer?.date || null, move_shed: b.transfer?.shed || "", closed: !!b.closed,
    }, { onConflict: "id", ignoreDuplicates: true }));

    const rows: (NewEntry & { key: string })[] = [];
    const add = (key: string, e: Omit<NewEntry, "batch_id">) => rows.push({ key, batch_id: batchId, ...e });
    for (const [date, log] of Object.entries<any>(b.logs || {})) {
      if (log.deaths) add(`d|${date}`, { date, kind: "death", qty: log.deaths });
      for (const f of FEEDS) if (log.feed?.[f]) add(`f|${date}|${f}`, { date, kind: "feed", feed_type: f, kg: log.feed[f], rate: log.price?.[f] || 0 });
      if (log.weight) add(`w|${date}`, { date, kind: "weight", qty: Math.round(log.weight) });
      if (log.note) add(`n|${date}`, { date, kind: "note", note: log.note });
    }
    (b.expenses || []).forEach((e: any, i: number) => add(`e|${i}`, { date: e.date, kind: "expense", amount: e.amount, note: e.what }));
    (b.sales || []).forEach((s: any, i: number) => add(`s|${i}`, { date: s.date, kind: "sale", qty: s.birds, kg: s.weight, rate: s.rate, note: s.buyer || "" }));

    // Every row needs the same columns for a bulk insert.
    const complete = await Promise.all(rows.map(async ({ key, ...e }) => ({
      qty: 0, kg: 0, rate: 0, amount: 0, feed_type: null, note: "", ...e,
      id: await stableId(`${batchId}|${key}`), farm_id: farm.id,
    })));
    if (complete.length) check(await supabase.from("entries").upsert(complete, { onConflict: "id", ignoreDuplicates: true }));
  }

  const prices = Object.entries<number>(data.prices || {}).map(([date, rate]) => ({ farm_id: farm.id, date, rate }));
  if (prices.length) check(await supabase.from("prices").upsert(prices, { onConflict: "farm_id,date" }));

  const feed: Record<string, number> = {};
  for (const f of FEEDS) if (!Number(farm[`feed_${f}`]) && data.feedPrices?.[f]) feed[`feed_${f}`] = data.feedPrices[f];
  if (Object.keys(feed).length) check(await supabase.from("farms").update(feed).eq("id", farm.id));
}
