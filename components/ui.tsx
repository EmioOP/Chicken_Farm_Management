import type { InputHTMLAttributes, ReactNode } from "react";

export const values = (form: HTMLFormElement) => Object.fromEntries(new FormData(form)) as Record<string, string>;

export function Field({ label, type = "text", ...rest }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  const numeric = type === "number" ? { min: 0, step: "any", inputMode: "decimal" as const } : {};
  return <label>{label}<input type={type} {...numeric} {...rest} /></label>;
}

export function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: "good" | "bad" }) {
  return <div className="stat"><span>{label}</span><b className={tone}>{value}</b></div>;
}

export function Fold({ title, children, open }: { title: string; children: ReactNode; open?: boolean }) {
  return <details className="card" open={open}><summary>{title}</summary>{children}</details>;
}

export const num = (v: number | null, d = 1) => (v == null ? "–" : Number(v).toLocaleString("en-IN", { maximumFractionDigits: d }));
export const rs = (v: number | null, d = 0) => (v == null ? "–" : (v < 0 ? "−₹" : "₹") + num(Math.abs(v), d));
