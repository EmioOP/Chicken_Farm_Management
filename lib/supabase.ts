import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const configured = Boolean(url && key);
// The anon key is public by design. Row level security (supabase/schema.sql) protects the data.
export const supabase = createClient(url || "http://localhost:54321", key || "missing");
