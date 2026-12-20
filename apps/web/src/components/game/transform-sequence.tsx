"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { Emblem } from "./emblem";

export type TransformCue = { id: number; mode: "transform" | "revert"; name: string; colour: string };

/** Full-card DNA-lock overlay. Tap, click or Esc skips; reduced motion gets a plain fade. */
export function TransformSequence({ cue, onDone }: { cue: TransformCue; onDone: () => void }) {
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; });

  useEffect(() => {
    const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const ms = reduced ? 700 : cue.mode === "transform" ? 1700 : 850;
    const timer = window.setTimeout(() => done.current(), ms);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") done.current(); };
    window.addEventListener("keydown", onKey);
    return () => { window.clearTimeout(timer); window.removeEventListener("keydown", onKey); };
  }, [cue.id, cue.mode]);

  const transform = cue.mode === "transform";
  const c = transform ? cue.colour : "var(--color-muted,#8b98ad)";

  return (
    <div role="status" aria-live="polite" onClick={() => done.current()}
      className="bt-motion absolute inset-0 z-30 flex cursor-pointer select-none flex-col items-center justify-center overflow-hidden bg-void/90 backdrop-blur-[2px] animate-[bt-fade-in_150ms_ease-out]">
      {/* scanlines */}
      <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,transparent_0,transparent_2px,rgb(125_255_106/0.04)_2px,rgb(125_255_106/0.04)_3px)]" aria-hidden="true" />
      {/* phosphor flash */}
      {transform && <div className="pointer-events-none absolute inset-0 animate-[bt-flash_900ms_ease-out_450ms_both] bg-[radial-gradient(circle,var(--color-phosphor,#7dff6a)_0%,transparent_65%)]" aria-hidden="true" />}

      <div className="relative grid h-40 w-40 place-items-center sm:h-48 sm:w-48">
        {/* spinning selector dial */}
        <svg viewBox="0 0 200 200" className={cn("absolute inset-0 h-full w-full", transform ? "animate-[bt-spin_900ms_cubic-bezier(.6,0,.3,1)_2]" : "animate-[bt-spin-rev_850ms_ease-in_forwards]")} aria-hidden="true">
          <circle cx={100} cy={100} r={94} fill="none" stroke="var(--color-phosphor,#7dff6a)" strokeOpacity={0.35} strokeWidth={2} />
          <circle cx={100} cy={100} r={82} fill="none" stroke={c} strokeWidth={6} strokeDasharray="22 10" />
          {Array.from({ length: 24 }, (_, i) => {
            const a = (i / 24) * Math.PI * 2;
            return <line key={i} x1={100 + 66 * Math.cos(a)} y1={100 + 66 * Math.sin(a)} x2={100 + (i % 6 === 0 ? 56 : 61) * Math.cos(a)} y2={100 + (i % 6 === 0 ? 56 : 61) * Math.sin(a)} stroke="var(--color-phosphor,#7dff6a)" strokeWidth={2} strokeOpacity={0.7} />;
          })}
        </svg>
        {transform && <span className="pointer-events-none absolute inset-6 animate-[bt-burst_1.1s_ease-out_both] rounded-full border-4" style={{ borderColor: c }} aria-hidden="true" />}
        <div className={transform ? "animate-[bt-resolve_1.3s_ease-out_both]" : "animate-[bt-drain_850ms_ease-in_forwards]"}>
          <Emblem name={cue.name} colour={transform ? cue.colour : undefined} size={88} />
        </div>
      </div>

      <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.4em] text-[var(--color-phosphor,#7dff6a)]">{transform ? "DNA lock confirmed" : "DNA released"}</p>
      <p className={cn("mt-1 font-display text-2xl font-bold uppercase tracking-[0.15em] sm:text-3xl", transform ? "animate-[bt-resolve_1.3s_ease-out_both]" : "text-muted")} style={transform ? { color: cue.colour, textShadow: `0 0 18px ${cue.colour}66` } : undefined}>
        {transform ? cue.name : "Human form"}
      </p>
      <p className="mt-3 font-mono text-[9px] uppercase tracking-widest text-muted">tap or esc to skip</p>
    </div>
  );
}
