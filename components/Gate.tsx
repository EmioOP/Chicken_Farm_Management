"use client";
// Screens shown before a farm is open: sign in, then create or join a farm.
import { useState, type FormEvent } from "react";
import type { TextKey } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";
import { Field, values } from "./ui";

type L = (k: TextKey) => string;

export function Auth({ L }: { L: L }) {
  const [signingUp, setSigningUp] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const { email, password } = values(e.currentTarget);
    setBusy(true); setNote("");
    const { data, error } = signingUp
      ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: location.origin } })
      : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setNote(error.message);
    else if (signingUp && !data.session) { setNote(L("checkEmail")); setSigningUp(false); }
  }

  return (
    <section className="card">
      <h2>{L(signingUp ? "signUp" : "signIn")}</h2>
      <form onSubmit={submit}>
        <Field name="email" label={L("email")} type="email" required autoComplete="email" />
        <Field name="password" label={L("password")} type="password" required minLength={8} autoComplete={signingUp ? "new-password" : "current-password"} />
        <button disabled={busy}>{L(signingUp ? "signUp" : "signIn")}</button>
      </form>
      {note && <p role="status">{note}</p>}
      <button className="alt" onClick={() => { setSigningUp(!signingUp); setNote(""); }}>{L(signingUp ? "signIn" : "signUp")}</button>
    </section>
  );
}

export function FarmSetup({ L, done, joinOnly }: { L: L; done: (id: string) => void; joinOnly?: boolean }) {
  const [note, setNote] = useState("");

  async function run(fn: "create_farm" | "join_farm", args: Record<string, string>) {
    setNote("");
    const { data, error } = await supabase.rpc(fn, args);
    if (error) setNote(L(error.message.includes("wrong code") ? "eCode" : "eSave"));
    else done(data as string);
  }

  return (
    <>
      {!joinOnly && (
        <section className="card">
          <h2>{L("createFarm")}</h2>
          <form onSubmit={e => { e.preventDefault(); run("create_farm", { farm_name: values(e.currentTarget).name }); }}>
            <Field name="name" label={L("farm")} required maxLength={60} />
            <button>{L("save")}</button>
          </form>
        </section>
      )}
      <section className="card">
        <h2>{L("joinFarm")}</h2>
        <form onSubmit={e => { e.preventDefault(); run("join_farm", { code: values(e.currentTarget).code }); }}>
          <Field name="code" label={L("code")} required autoCapitalize="characters" />
          <button>{L("save")}</button>
        </form>
        {note && <p className="bad" role="status">{note}</p>}
      </section>
      {!joinOnly && <button className="alt" onClick={() => supabase.auth.signOut()}>{L("signOut")}</button>}
    </>
  );
}
