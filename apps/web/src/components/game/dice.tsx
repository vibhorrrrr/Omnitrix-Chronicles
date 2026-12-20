"use client";

import { useEffect, useState, type CSSProperties, type JSX } from "react";
import { cn } from "@/lib/utils";
import { describeDice, formatBonus } from "./dice-notation";

/**
 * 3D dice tray. Purely presentational: it animates results the SERVER already
 * rolled (packages/dice, crypto RNG) and never generates or alters a value.
 */
export type DieView = { sides: number; value: number };

type Size = "sm" | "md" | "lg";
type Critical = "success" | "failure" | null;

const PHOSPHOR = "var(--color-phosphor,#7dff6a)";
const DANGER = "var(--color-danger,#f87171)";

const SIZES: Record<Size, { px: number; value: string; tag: string; readout: string }> = {
  sm: { px: 36, value: "text-[15px]", tag: "text-[7px]", readout: "text-sm" },
  md: { px: 46, value: "text-lg", tag: "text-[8px]", readout: "text-sm" },
  lg: { px: 64, value: "text-2xl", tag: "text-[10px]", readout: "text-base" },
};

// Orientation the cube settles in: a slight tilt so it reads as 3D while the
// result face points at the viewer.
const REST = "rotateX(-14deg) rotateY(18deg) rotateZ(0deg)";
const BASE_MS = 950;
const STAGGER_MS = 120;

const CHAMFER = "polygon(5px 0, 100% 0, 100% calc(100% - 5px), calc(100% - 5px) 100%, 0 100%, 0 5px)";
const HEX = "polygon(25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%)";

const CSS = `
@keyframes omx-die-spin {
  0% { transform: rotateX(var(--omx-rx)) rotateY(var(--omx-ry)) rotateZ(var(--omx-rz)); }
  100% { transform: ${REST}; }
}
@keyframes omx-die-drop {
  0% { transform: translateY(-34px) scale(.86); opacity: 0; }
  12% { opacity: 1; }
  62% { transform: translateY(0) scale(1); }
  76% { transform: translateY(-8px) scale(1); }
  88% { transform: translateY(0) scale(1); }
  94% { transform: translateY(-2px) scale(1); }
  100% { transform: translateY(0) scale(1); opacity: 1; }
}
@keyframes omx-dice-flash {
  0% { box-shadow: 0 0 0 0 var(--omx-flash); }
  30% { box-shadow: 0 0 22px 2px var(--omx-flash); }
  100% { box-shadow: 0 0 0 0 transparent; }
}
.omx-die-drop { animation: omx-die-drop var(--omx-dur) cubic-bezier(.25,.8,.35,1) var(--omx-delay) both; }
.omx-die-spin { animation: omx-die-spin var(--omx-dur) cubic-bezier(.15,.7,.25,1) var(--omx-delay) both; }
.omx-dice-flash { animation: omx-dice-flash 900ms ease-out 1; }
@media (prefers-reduced-motion: reduce) {
  .omx-die-drop, .omx-die-spin, .omx-dice-flash { animation: none !important; }
}
`;

/** Deterministic per-die tumble (no client RNG, so SSR and hydration agree). */
function tumble(i: number, d: DieView) {
  const seed = (d.value * 37 + d.sides * 11 + i * 53) % 97;
  const turnsX = 2 + (seed % 2);
  const turnsY = 1 + ((seed >> 1) % 2);
  return {
    rx: `${-(turnsX * 360 + 40 + (seed % 50))}deg`,
    ry: `${turnsY * 360 + 30 + ((seed * 7) % 60)}deg`,
    rz: `${(seed % 2 ? 1 : -1) * (90 + ((seed * 3) % 90))}deg`,
    dur: BASE_MS + (i % 3) * 110 + (seed % 5) * 20,
    delay: i * STAGGER_MS,
  };
}

/** Decorative numbers for the non-result faces (never shown as the result). */
function sideFaces(d: DieView): [number, number, number, number, number] {
  const out: number[] = [];
  const step = Math.max(1, Math.floor(d.sides / 5));
  for (let k = 1; out.length < 5 && k < 40; k++) {
    const n = ((d.value - 1 + k * step) % d.sides) + 1;
    if (n !== d.value && !out.includes(n)) out.push(n);
  }
  while (out.length < 5) out.push(d.value);
  return out as [number, number, number, number, number];
}

function Die({ die, index, size, animate, critical }: { die: DieView; index: number; size: Size; animate: boolean; critical: Critical }) {
  const s = SIZES[size];
  const half = s.px / 2;
  const t = tumble(index, die);
  const clip = die.sides === 20 ? HEX : CHAMFER;
  const others = sideFaces(die);
  const valueColor = critical === "success" ? PHOSPHOR : critical === "failure" ? DANGER : undefined;

  const faces: { transform: string; n: number; main?: boolean }[] = [
    { transform: `translateZ(${half}px)`, n: die.value, main: true },
    { transform: `rotateY(180deg) translateZ(${half}px)`, n: others[0] },
    { transform: `rotateY(90deg) translateZ(${half}px)`, n: others[1] },
    { transform: `rotateY(-90deg) translateZ(${half}px)`, n: others[2] },
    { transform: `rotateX(90deg) translateZ(${half}px)`, n: others[3] },
    { transform: `rotateX(-90deg) translateZ(${half}px)`, n: others[4] },
  ];

  const vars = { "--omx-rx": t.rx, "--omx-ry": t.ry, "--omx-rz": t.rz, "--omx-dur": `${t.dur}ms`, "--omx-delay": `${t.delay}ms` } as CSSProperties;

  return (
    <div className={cn(animate && "omx-die-drop")} style={{ ...vars, width: s.px, height: s.px, perspective: s.px * 6 }} title={`d${die.sides}: ${die.value}`}>
      <div className={cn("relative size-full", animate && "omx-die-spin")} style={{ ...vars, transformStyle: "preserve-3d", transform: REST }}>
        {faces.map((f, i) => (
          <div
            key={i}
            className={cn(
              "absolute inset-0 flex flex-col items-center justify-center font-mono font-bold leading-none tabular-nums",
              f.main ? "bg-panel-raised text-ink" : "bg-panel text-muted/70",
            )}
            style={{
              transform: f.transform,
              clipPath: clip,
              backfaceVisibility: "hidden",
              boxShadow: f.main ? "inset 0 0 0 1px var(--color-line), inset 0 -6px 12px rgba(0,0,0,.35)" : "inset 0 0 0 1px var(--color-line)",
              color: f.main ? valueColor : undefined,
            }}
          >
            <span className={cn(s.value, die.sides >= 100 && f.n >= 100 && "text-[0.8em]")}>{f.n}</span>
            {f.main && <span className={cn("mt-0.5 font-normal tracking-wider text-muted", s.tag)}>d{die.sides}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function DiceTray({
  dice,
  bonus = 0,
  total,
  critical = null,
  animate = true,
  size = "md",
  label,
}: {
  dice: DieView[];
  bonus?: number;
  total?: number;
  critical?: "success" | "failure" | null;
  animate?: boolean;
  size?: "sm" | "md" | "lg";
  label?: string;
}): JSX.Element {
  const sig = dice.map((d) => `${d.sides}:${d.value}`).join(",");
  const [settledSig, setSettledSig] = useState<string | null>(null);
  const settled = !animate || settledSig === sig;

  useEffect(() => {
    if (!animate) return;
    const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const longest = dice.reduce((m, d, i) => Math.max(m, tumble(i, d).delay + tumble(i, d).dur), 0);
    const timer = setTimeout(() => setSettledSig(sig), reduced ? 0 : longest);
    return () => clearTimeout(timer);
    // `sig` captures every die; `dice` identity changes are irrelevant.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animate, sig]);

  // Display only: prefer the server's total, otherwise sum what it sent.
  const shownTotal = total ?? dice.reduce((sum, d) => sum + d.value, 0) + bonus;
  const notation = describeDice(dice, bonus);
  const accent = critical === "success" ? PHOSPHOR : critical === "failure" ? DANGER : undefined;
  const s = SIZES[size];
  const spoken = `Rolled ${label ? `${label}, ` : ""}${notation}: ${dice.map((d) => d.value).join(", ")}, total ${shownTotal}${critical === "success" ? ". Critical success" : critical === "failure" ? ". Critical failure" : ""}`;

  return (
    <div
      className={cn("inline-flex max-w-full flex-col gap-2 border border-line bg-panel/80 px-3 py-2", settled && accent && animate && "omx-dice-flash")}
      style={{ clipPath: CHAMFER.replaceAll("5px", "8px"), borderColor: settled && accent ? accent : undefined, "--omx-flash": accent ?? "transparent" } as CSSProperties}
    >
      <style href="omx-dice" precedence="default">{CSS}</style>
      <div className={cn("flex items-baseline justify-between gap-3 font-mono uppercase tracking-[0.18em] text-muted", size === "lg" ? "text-[11px]" : "text-[10px]")}>
        <span className="truncate">{label ?? "Roll"}</span>
        <span>{notation}</span>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 py-1">
      <div className="flex flex-wrap items-center gap-3" aria-hidden>
        {dice.map((d, i) => (
          <Die key={`${sig}-${i}`} die={d} index={i} size={size} animate={animate} critical={critical} />
        ))}
      </div>
      <div
        className={cn("flex items-baseline gap-2 font-mono tabular-nums transition-opacity duration-300", s.readout, settled ? "opacity-100" : "opacity-0")}
        aria-hidden
      >
        {bonus !== 0 && <span className="text-muted">{formatBonus(bonus)}</span>}
        <span className="text-muted">=</span>
        <span className={cn("font-bold", !accent && "text-ink", size === "lg" ? "text-2xl" : size === "md" ? "text-xl" : "text-base")} style={{ color: accent }}>
          {shownTotal}
        </span>
        {critical && settled && (
          <span className="ml-1 text-[10px] uppercase tracking-[0.2em]" style={{ color: accent }}>
            {critical === "success" ? "Critical" : "Fumble"}
          </span>
        )}
      </div>
      </div>
      <p className="sr-only" aria-live="polite" aria-atomic>
        {settled ? spoken : ""}
      </p>
    </div>
  );
}
