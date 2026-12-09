"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { TEXT, type TextKey } from "@/lib/i18n";
import { configured, supabase } from "@/lib/supabase";
import type { Batch, Entry, Farm, NewEntry, Price } from "@/lib/types";
import { Auth, FarmSetup } from "./Gate";

type Data = { farms: Farm[]; batches: Batch[]; entries: Entry[]; prices: Price[] };
type Ctx = Data & {
  farm: Farm; busy: boolean; email: string;
  L: (k: TextKey) => string;
  toast: (m: string) => void;
  /** Runs a database write, reports the result and reloads. Returns true on success. */
  save: (write: () => PromiseLike<{ error: unknown }>, done?: string) => Promise<boolean>;
  addEntry: (e: NewEntry, id?: string) => Promise<boolean>;
  reload: () => Promise<void>;
  chooseFarm: (id: string) => void;
};
const FarmContext = createContext<Ctx | null>(null);
export const useFarm = () => useContext(FarmContext)!;

const remember = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch {} };
const recall = (k: string) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } };

// Supabase returns at most 1000 rows per request, so read in pages.
async function readAll<T>(table: string, farmId: string, order: string): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select("*").eq("farm_id", farmId).order(order).range(from, from + 999);
    if (error) throw error;
    rows.push(...(data as T[]));
    if (data.length < 1000) return rows;
  }
}

export default function FarmProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState(0);
  const [user, setUser] = useState<{ id: string; email: string } | null | undefined>(undefined);
  const [data, setData] = useState<Data | null>(null);
  const [farmId, setFarmId] = useState("");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const writing = useRef(false);
  const request = useRef(0);
  const path = usePathname();

  const L = useCallback((k: TextKey) => TEXT[k][lang], [lang]);
  const toast = useCallback((m: string) => {
    setMessage(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(""), 4000);
  }, []);

  useEffect(() => {
    if (recall("lang") === "ml") setLang(1);
    setFarmId(recall("farm"));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user;
      setUser(old => (!u ? null : old?.id === u.id ? old : { id: u.id, email: u.email || "" }));
      if (!u) setData(null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);
  useEffect(() => { document.documentElement.lang = lang ? "ml" : "en"; }, [lang]);

  const reload = useCallback(async () => {
    const mine = ++request.current;
    try {
      const { data: farms, error } = await supabase.from("farms").select("*").order("name");
      if (error) throw error;
      const farm = farms.find(f => f.id === farmId) ?? farms[0];
      const [batches, entries, prices] = farm
        ? await Promise.all([readAll<Batch>("batches", farm.id, "id"), readAll<Entry>("entries", farm.id, "id"), readAll<Price>("prices", farm.id, "date")])
        : [[], [], []];
      if (mine !== request.current) return; // a newer load is on its way
      setData({ farms: farms as Farm[], batches, entries, prices });
      setFailed(false);
    } catch {
      if (mine === request.current) setFailed(true);
    }
  }, [farmId]);

  // Load on sign-in, and again when the app comes back to the front (another phone may have added records).
  useEffect(() => {
    if (!user) return;
    reload();
    const seen = () => { if (!document.hidden) reload(); };
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, [user, reload]);

  const save = useCallback<Ctx["save"]>(async (write, done) => {
    if (writing.current) return false; // blocks double taps
    writing.current = true;
    setBusy(true);
    let ok = false;
    try { ok = !(await write()).error; } catch {}
    await reload();
    writing.current = false;
    setBusy(false);
    toast(ok ? done || L("saved") : L("eSave"));
    return ok;
  }, [reload, toast, L]);

  const farm = data?.farms.find(f => f.id === farmId) ?? data?.farms[0];
  const chooseFarm = (id: string) => { remember("farm", id); setData(null); setFarmId(id); };
  const addEntry = (e: NewEntry, id?: string) =>
    save(() => supabase.from("entries").insert({ ...e, ...(id ? { id } : {}), farm_id: farm!.id }));

  const toggle = () => { remember("lang", lang ? "en" : "ml"); setLang(lang ? 0 : 1); };

  let body: ReactNode;
  if (!configured) body = <p className="card">Add your Supabase URL and key to <code>.env.local</code>, then restart. See README.md.</p>;
  else if (user === undefined) body = <p>{L("loading")}</p>;
  else if (!user) body = <Auth L={L} />;
  else if (!data) body = failed
    ? <div className="card"><p>{L("eLoad")}</p><button onClick={reload}>{L("retry")}</button></div>
    : <p>{L("loading")}</p>;
  else if (!farm) body = <FarmSetup L={L} done={async id => { chooseFarm(id); await reload(); }} />;
  else body = (
    <FarmContext.Provider value={{ ...data, farm, busy, email: user.email, L, toast, save, addEntry, reload, chooseFarm }}>
      {failed && <p className="card bad">{L("eLoad")}</p>}
      {children}
      <nav>
        {([["/", "home"], ["/prices", "prices"], ["/settings", "settings"]] as const).map(([href, key]) => (
          <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{L(key)}</Link>
        ))}
      </nav>
    </FarmContext.Provider>
  );

  return (
    <>
      <header><h1>{farm?.name || L("app")}</h1><button className="alt" onClick={toggle}>{lang ? "English" : "മലയാളം"}</button></header>
      <main>{body}</main>
      {message && <div id="toast" role="status">{message}</div>}
    </>
  );
}
