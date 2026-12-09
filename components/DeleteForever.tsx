"use client";
// Permanent delete: the batch name must be typed first.
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Batch } from "@/lib/types";
import { useFarm } from "./FarmProvider";

export default function DeleteForever({ batch, after }: { batch: Batch; after: () => void }) {
  const { save, busy, L } = useFarm();
  const [text, setText] = useState("");
  const match = text.trim().toLowerCase() === batch.name.trim().toLowerCase();
  return (
    <form onSubmit={async e => {
      e.preventDefault();
      if (match && await save(() => supabase.from("batches").delete().eq("id", batch.id))) after();
    }}>
      <label className="wide">{L("typeName")} <b>{batch.name}</b>
        <input value={text} onChange={e => setText(e.target.value)} autoComplete="off" autoCapitalize="off" />
      </label>
      <button className="alt danger" disabled={!match || busy}>{L("deleteForever")}</button>
    </form>
  );
}
