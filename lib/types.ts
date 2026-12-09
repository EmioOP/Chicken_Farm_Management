export const FEEDS = ["pre", "starter", "finisher"] as const;
export type FeedType = (typeof FEEDS)[number];

export type Farm = { id: string; name: string; join_code: string; feed_pre: number; feed_starter: number; feed_finisher: number; bag_kg: number };
export type Batch = { id: string; farm_id: string; name: string; placed: string; chicks: number; chick_price: number; supplier: string; move_date: string | null; move_shed: string; closed: boolean; deleted_at: string | null };
export type Kind = "death" | "feed" | "weight" | "note" | "expense" | "sale";
export type Entry = { id: string; farm_id: string; batch_id: string; date: string; kind: Kind; qty: number; kg: number; rate: number; amount: number; feed_type: FeedType | null; note: string; created_at: string };
export type Price = { farm_id: string; date: string; rate: number };
export type NewEntry = Pick<Entry, "batch_id" | "date" | "kind"> & Partial<Pick<Entry, "qty" | "kg" | "rate" | "amount" | "feed_type" | "note">>;
