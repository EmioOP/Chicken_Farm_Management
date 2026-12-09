// Farm calculations and the price model. No screen code here.
import basePrices from "./prices.json";
import type { Batch, Entry, Price } from "./types";

export const DAY = 864e5;
export const toTime = (d: string) => Date.parse(d + "T00:00:00Z");
export const ageOn = (b: Batch, date: string) => Math.round((toTime(date) - toTime(b.placed)) / DAY);
export const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

const stage = () => ({ deaths: 0, feed: 0, feedCost: 0, days: new Set<string>() });
const ratio = (a: number, b: number) => (b > 0 ? a / b : null);

export function summary(b: Batch, entries: Entry[]) {
  const stages = { brooder: stage(), shed: stage() };
  let sold = 0, weight = 0, revenue = 0, other = 0, unpriced = 0;
  for (const e of entries) {
    if (e.batch_id !== b.id) continue;
    // Records dated on or after the move belong to the grower shed.
    const s = stages[b.move_date && e.date >= b.move_date ? "shed" : "brooder"];
    if (e.kind === "death") { s.deaths += e.qty; s.days.add(e.date); }
    if (e.kind === "feed") { s.feed += Number(e.kg); s.feedCost += e.kg * e.rate; s.days.add(e.date); if (!Number(e.rate)) unpriced += Number(e.kg); }
    if (e.kind === "weight" || e.kind === "note") s.days.add(e.date);
    if (e.kind === "sale") { sold += e.qty; weight += Number(e.kg); revenue += e.kg * e.rate; }
    if (e.kind === "expense") other += Number(e.amount);
  }
  const deaths = stages.brooder.deaths + stages.shed.deaths;
  const feed = stages.brooder.feed + stages.shed.feed;
  const feedCost = stages.brooder.feedCost + stages.shed.feedCost;
  const chickCost = b.chicks * b.chick_price;
  const cost = chickCost + feedCost + other;
  const profit = revenue - cost;
  return {
    stages, deaths, feed, feedCost, chickCost, other, cost, sold, weight, revenue, profit, unpriced,
    alive: b.chicks - deaths - sold,
    mortality: (deaths / b.chicks) * 100,
    feedPerBird: ratio(feed, b.chicks - deaths),
    fcr: ratio(feed, weight),
    costPerBird: ratio(cost, sold),
    costPerKg: ratio(cost, weight),
    profitPerBird: ratio(profit, sold),
    avgWeight: ratio(weight, sold),
  };
}
export type Summary = ReturnType<typeof summary>;

export function priceSeries(extra: Price[]) {
  const m: Record<string, number> = { ...basePrices };
  for (const p of extra) m[p.date] = Number(p.rate);
  const keys = Object.keys(m).sort();
  const v: number[] = [];
  let last = m[keys[0]];
  const end = toTime(keys[keys.length - 1]);
  for (let d = toTime(keys[0]); d <= end; d += DAY) {
    const k = new Date(d).toISOString().slice(0, 10);
    if (k in m) last = m[k];
    v.push(last);
  }
  return { v, end, mean: v.reduce((a, c) => a + c, 0) / v.length };
}

// Today's gap from the average fades with time; the range comes from past errors.
export function predict(S: ReturnType<typeof priceSeries>, h: number) {
  const { v, mean } = S, n = v.length - h;
  let xy = 0, xx = 0;
  for (let i = 0; i < n; i++) { const x = v[i] - mean; xy += x * (v[i + h] - mean); xx += x * x; }
  const w = h <= 45 ? Math.min(1, Math.max(0, xy / xx)) : 0;
  const p = mean + w * (v[v.length - 1] - mean);
  const sims: number[] = [];
  for (let i = 0; i < n; i++) sims.push(p + (v[i + h] - mean) - w * (v[i] - mean));
  sims.sort((a, c) => a - c);
  const q = (f: number) => { const at = (n - 1) * f, i = Math.floor(at); return sims[i] + ((sims[i + 1] ?? sims[i]) - sims[i]) * (at - i); };
  return { p, lo: q(0.05), hi: q(0.95) };
}
