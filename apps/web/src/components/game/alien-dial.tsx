"use client";

import { useState, type KeyboardEvent } from "react";
import type { Fighter } from "@omnitrix/combat";
import type { Ability, Alien } from "@omnitrix/shared-types";
import { cn } from "@/lib/utils";
import { CHAMFER_SM } from "./arena";
import { Emblem, initials } from "./emblem";

const mod = (a: number, n: number) => ((a % n) + n) % n;

function wedge(i: number, step: number, r0: number, r1: number, gapDeg: number): string {
  const a0 = ((i * step - step / 2 + gapDeg / 2 - 90) * Math.PI) / 180;
  const a1 = ((i * step + step / 2 - gapDeg / 2 - 90) * Math.PI) / 180;
  const p = (r: number, a: number) => `${(100 + r * Math.cos(a)).toFixed(2)} ${(100 + r * Math.sin(a)).toFixed(2)}`;
  const large = step - gapDeg > 180 ? 1 : 0;
  return `M ${p(r1, a0)} A ${r1} ${r1} 0 ${large} 1 ${p(r1, a1)} L ${p(r0, a1)} A ${r0} ${r0} 0 ${large} 0 ${p(r0, a0)} Z`;
}

/** Rotary DNA selector: arrows / keyboard / tap a segment to rotate; centre readout + Transform. */
export function AlienDial({ options, energy, characterLevel, disabled, onTransform }: {
  options: { alien: Alien; level: number }[]; energy: number; characterLevel: number; disabled: boolean; onTransform: (alienId: string) => void;
}) {
  // `turn` is unbounded so the dial always rotates the short way instead of snapping back on wrap.
  const [turn, setTurn] = useState(0);
  const n = options.length;
  if (n === 0) return <p className="font-mono text-xs uppercase tracking-wider text-muted">No DNA samples loaded.</p>;
  const step = 360 / n;
  const idx = mod(turn, n);
  const sel = options[idx]!;
  const cost = sel.alien.energy.transform;
  const short = energy < cost;
  const lowLevel = characterLevel < sel.alien.restrictions.minCharacterLevel;
  const blocked = disabled || short || lowLevel;

  const goTo = (i: number) => {
    let d = mod(i - idx, n);
    if (d > n / 2) d -= n;
    setTurn((t) => t + d);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); setTurn((t) => t - 1); }
    else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); setTurn((t) => t + 1); }
    else if (e.key === "Enter" && !blocked) { e.preventDefault(); onTransform(sel.alien.id); }
  };

  return (
    <div className="flex flex-col items-center">
      <div className="flex w-full items-center justify-center gap-2">
        <button type="button" onClick={() => setTurn((t) => t - 1)} aria-label="Previous alien" disabled={n < 2}
          className={cn("grid h-11 w-11 shrink-0 place-items-center border border-line bg-panel-raised font-mono text-lg text-muted hover:border-[var(--color-phosphor,#7dff6a)] hover:text-ink disabled:opacity-40", CHAMFER_SM)}>‹</button>

        <div role="group" tabIndex={0} onKeyDown={onKey} aria-roledescription="rotary selector"
          aria-label={`DNA dial: ${sel.alien.name}, ${idx + 1} of ${n}. Use left and right arrows to rotate, Enter to transform.`}
          className="relative aspect-square w-full max-w-[220px] rounded-full outline-offset-4">
          <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full" aria-hidden="true">
            <circle cx={100} cy={100} r={98} fill="rgb(7 11 22 / 0.85)" stroke="var(--color-line,#263044)" strokeWidth={2} />
            {Array.from({ length: 48 }, (_, i) => {
              const a = (i / 48) * Math.PI * 2;
              return <line key={i} x1={100 + 98 * Math.cos(a)} y1={100 + 98 * Math.sin(a)} x2={100 + (i % 4 === 0 ? 92 : 95) * Math.cos(a)} y2={100 + (i % 4 === 0 ? 92 : 95) * Math.sin(a)} stroke="var(--color-muted,#8b98ad)" strokeOpacity={0.4} strokeWidth={1} />;
            })}
            <g style={{ transform: `rotate(${-turn * step}deg)`, transformOrigin: "100px 100px", transition: "transform 380ms cubic-bezier(.3,1.3,.5,1)" }} className="motion-reduce:!transition-none">
              {options.map((o, i) => {
                const on = i === idx;
                const mid = ((i * step - 90) * Math.PI) / 180;
                const unaffordable = energy < o.alien.energy.transform;
                return (
                  <g key={o.alien.id} onClick={() => goTo(i)} className="cursor-pointer">
                    <path d={wedge(i, step, 58, 90, n > 1 ? 4 : 0)} fill={o.alien.colour} fillOpacity={on ? 0.32 : 0.1} stroke={o.alien.colour} strokeOpacity={on ? 1 : 0.45} strokeWidth={on ? 2 : 1} />
                    <text x={100 + 74 * Math.cos(mid)} y={100 + 74 * Math.sin(mid)} textAnchor="middle" dominantBaseline="central" fontSize={n > 6 ? 10 : 12} fontWeight={700}
                      fontFamily="var(--font-mono, ui-monospace, monospace)" fill={o.alien.colour} fillOpacity={unaffordable ? 0.4 : 1}
                      transform={`rotate(${i * step} ${100 + 74 * Math.cos(mid)} ${100 + 74 * Math.sin(mid)})`}>
                      {initials(o.alien.name)}
                    </text>
                  </g>
                );
              })}
            </g>
            {/* fixed pointer notch at 12 o'clock */}
            <path d="M 92 2 L 108 2 L 100 14 Z" fill="var(--color-phosphor,#7dff6a)" />
            <circle cx={100} cy={100} r={54} fill="rgb(7 11 22 / 0.95)" stroke="var(--color-phosphor,#7dff6a)" strokeOpacity={0.35} strokeWidth={1.5} />
          </svg>
          <div className="pointer-events-none absolute inset-[28%] flex flex-col items-center justify-center text-center" aria-live="polite">
            <Emblem name={sel.alien.name} colour={sel.alien.colour} size={30} />
            <p className="mt-0.5 max-w-full truncate text-xs font-bold uppercase tracking-wider" style={{ color: sel.alien.colour }}>{sel.alien.name}</p>
            <p className={cn("font-mono text-[10px] tabular-nums", short ? "text-danger" : "text-muted")}>{cost}/{energy} EN</p>
          </div>
        </div>

        <button type="button" onClick={() => setTurn((t) => t + 1)} aria-label="Next alien" disabled={n < 2}
          className={cn("grid h-11 w-11 shrink-0 place-items-center border border-line bg-panel-raised font-mono text-lg text-muted hover:border-[var(--color-phosphor,#7dff6a)] hover:text-ink disabled:opacity-40", CHAMFER_SM)}>›</button>
      </div>

      <button type="button" disabled={blocked} onClick={() => onTransform(sel.alien.id)}
        className={cn("mt-3 h-12 w-full max-w-[300px] border font-display text-sm font-bold uppercase tracking-[0.2em] transition-[filter,opacity] disabled:cursor-not-allowed disabled:opacity-45", CHAMFER_SM,
          blocked ? "border-line bg-panel-raised text-muted" : "border-transparent text-void hover:brightness-110")}
        style={blocked ? undefined : { background: sel.alien.colour, boxShadow: `0 0 16px -4px ${sel.alien.colour}` }}>
        {lowLevel ? `Needs level ${sel.alien.restrictions.minCharacterLevel}` : short ? `Need ${cost - energy} more energy` : `Transform · ${sel.alien.name}`}
      </button>
    </div>
  );
}

/** In-form abilities as device function keys. Same disabled rules as the server: cooldown, unlock level, energy. */
export function FunctionKeys({ alien, me, pending, onUse }: { alien: Alien; me: Fighter; pending: boolean; onUse: (ab: Ability) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {alien.abilities.map((ab, i) => {
        const cd = me.cooldowns[ab.id] ?? 0;
        const locked = ab.unlockLevel > (me.form?.level ?? 1);
        const short = me.energy < ab.energyCost;
        const disabled = pending || cd > 0 || locked || short;
        return (
          <button key={ab.id} type="button" disabled={disabled} onClick={() => onUse(ab)} title={ab.description}
            className={cn("relative flex min-h-[64px] flex-col justify-between border bg-panel-raised p-2 text-left transition-colors disabled:cursor-not-allowed", CHAMFER_SM,
              disabled ? "border-line opacity-55" : "border-line hover:bg-void/60")}
            style={disabled ? undefined : { borderColor: `${alien.colour}99` }}>
            <span className="flex items-center justify-between font-mono text-[9px] uppercase tracking-widest text-muted">
              <span>F{i + 1} · {ab.kind}</span>
              {locked ? <span className="text-[var(--color-amber,#ffb547)]">lock lv{ab.unlockLevel}</span> : cd > 0 ? <span className="text-cyan">cd {cd}</span> : null}
            </span>
            <span className="mt-1 truncate text-xs font-semibold sm:text-sm" style={disabled ? undefined : { color: alien.colour }}>{ab.name}</span>
            <span className="mt-0.5 flex justify-between font-mono text-[10px] tabular-nums">
              <span className={short ? "text-danger" : "text-cyan"}>{ab.energyCost} EN</span>
              <span className="text-muted">{ab.cooldown ? `cd ${ab.cooldown}r` : "no cd"}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
