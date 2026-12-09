"use client";
// First tap arms the button, a second tap within 4 seconds does the action. Protects against mis-touches.
import { useEffect, useRef, useState, type ReactNode } from "react";

export default function ConfirmButton({ onConfirm, armed, children, className = "alt", disabled }: {
  onConfirm: () => void; armed: string; children: ReactNode; className?: string; disabled?: boolean;
}) {
  const [on, setOn] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button type="button" className={className} disabled={disabled} onClick={() => {
      if (!on) { setOn(true); timer.current = setTimeout(() => setOn(false), 4000); return; }
      clearTimeout(timer.current); setOn(false); onConfirm();
    }}>{on ? armed : children}</button>
  );
}
