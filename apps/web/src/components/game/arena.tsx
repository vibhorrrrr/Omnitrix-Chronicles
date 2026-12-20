"use client";

import type { CombatEvent, CombatState, Fighter } from "@omnitrix/combat";
import type { Alien } from "@omnitrix/shared-types";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Emblem } from "./emblem";
import { Meter } from "./meters";

export const PHOSPHOR = "var(--color-phosphor,#7dff6a)";
export const AMBER = "var(--color-amber,#ffb547)";
/** Chamfered corners (clip-path) used across the combat device. */
export const CHAMFER = "[clip-path:polygon(10px_0,100%_0,100%_calc(100%-10px),calc(100%-10px)_100%,0_100%,0_10px)]";
export const CHAMFER_SM = "[clip-path:polygon(6px_0,100%_0,100%_calc(100%-6px),calc(100%-6px)_100%,0_100%,0_6px)]";

/** A floating combat number / label over a fighter. */
export type Fx = { key: string; fighterId: string; text: string; tone: "damage" | "heal" | "miss" | "info"; crit: boolean };
/** Per-fighter hit counter: bumping `n` remounts the shake wrapper so the animation replays. */
export type Hits = Record<string, { n: number; crit: boolean }>;

/** Turns freshly-arrived log entries into floating numbers and hit shakes. */
export function fxFromEvents(events: CombatEvent[], startIndex: number): { fx: Fx[]; hit: { id: string; crit: boolean }[] } {
  const fx: Fx[] = [];
  const hit: { id: string; crit: boolean }[] = [];
  events.forEach((e, i) => {
    const key = `fx-${startIndex + i}`;
    const crit = Boolean(e.rolls?.some((r) => r.critical === "success"));
    if ((e.kind === "attack" || e.kind === "ability") && e.targetId) {
      if (e.damage == null) fx.push({ key, fighterId: e.targetId, text: "MISS", tone: "miss", crit: false });
      else if (e.damage === 0) fx.push({ key, fighterId: e.targetId, text: "ABSORBED", tone: "info", crit });
      else {
        fx.push({ key, fighterId: e.targetId, text: `-${e.damage}`, tone: "damage", crit });
        hit.push({ id: e.targetId, crit });
      }
    } else if (e.heal && e.heal > 0) {
      fx.push({ key, fighterId: e.targetId ?? e.actorId, text: `+${e.heal}`, tone: "heal", crit: false });
    }
  });
  return { fx, hit };
}

/** Keyframes for the combat device. Scoped names (bt-*) so they never clash with the global theme. */
export function CombatKeyframes() {
  return (
    <style>{`
@keyframes bt-shake { 0%,100% { transform: translateX(0) } 15% { transform: translateX(-5px) } 30% { transform: translateX(5px) } 45% { transform: translateX(-4px) } 60% { transform: translateX(3px) } 75% { transform: translateX(-2px) } }
@keyframes bt-shake-hard { 0%,100% { transform: translate(0,0) } 10% { transform: translate(-8px,2px) } 25% { transform: translate(8px,-2px) } 40% { transform: translate(-6px,1px) } 55% { transform: translate(5px,-1px) } 70% { transform: translate(-3px,0) } }
@keyframes bt-float { 0% { opacity: 0; transform: translate(-50%, 6px) scale(.8) } 15% { opacity: 1; transform: translate(-50%, -4px) scale(1.08) } 70% { opacity: 1 } 100% { opacity: 0; transform: translate(-50%, -38px) scale(1) } }
@keyframes bt-flash { 0% { opacity: .85 } 100% { opacity: 0 } }
@keyframes bt-pulse { 0%,100% { opacity: 1 } 50% { opacity: .45 } }
@keyframes bt-spin { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }
@keyframes bt-spin-rev { from { transform: rotate(0deg) } to { transform: rotate(-540deg) } }
@keyframes bt-fade-in { from { opacity: 0 } to { opacity: 1 } }
@keyframes bt-fade-out { 0% { opacity: 1 } 70% { opacity: 1 } 100% { opacity: 0 } }
@keyframes bt-resolve { 0%,45% { opacity: 0; transform: scale(.6); filter: blur(6px) } 75% { opacity: 1; transform: scale(1.06); filter: blur(0) } 100% { opacity: 1; transform: scale(1) } }
@keyframes bt-burst { 0%,35% { opacity: 0; transform: scale(.2) } 50% { opacity: 1 } 100% { opacity: 0; transform: scale(2.4) } }
@keyframes bt-drain { 0% { opacity: 1; transform: scale(1) } 100% { opacity: 0; transform: scale(.7); filter: grayscale(1) } }
@keyframes bt-enter { from { opacity: 0; transform: translateY(-4px) } to { opacity: 1; transform: none } }
@media (prefers-reduced-motion: reduce) {
  .bt-motion, .bt-motion * { animation-name: bt-fade-in !important; animation-iteration-count: 1 !important; }
  .bt-float-num { animation: bt-fade-out 1.1s linear forwards !important; transform: translateX(-50%) !important; }
  .bt-shake { animation: none !important; }
}
`}</style>
  );
}

function statusChips(f: Fighter): { label: string; tone: "cyan" | "amber" | "muted" | "danger" }[] {
  const chips: { label: string; tone: "cyan" | "amber" | "muted" | "danger" }[] = [];
  if (f.fled) chips.push({ label: "fled", tone: "muted" });
  else if (f.hp <= 0) chips.push({ label: "down", tone: "danger" });
  if (f.defending) chips.push({ label: "guard", tone: "cyan" });
  if (f.shield > 0) chips.push({ label: `shield ${f.shield}`, tone: "cyan" });
  if (f.evading) chips.push({ label: "evade", tone: "amber" });
  return chips;
}

const CHIP_TONE = {
  cyan: "border-cyan/50 text-cyan",
  amber: "border-[var(--color-amber,#ffb547)]/50 text-[var(--color-amber,#ffb547)]",
  muted: "border-line text-muted",
  danger: "border-danger/60 text-danger",
} as const;

function Reticle() {
  // Corner brackets drawn inside the (clipped) contact frame.
  const arm = "absolute h-3 w-3 border-danger";
  return (
    <span className="pointer-events-none absolute inset-1 animate-[bt-pulse_1.6s_ease-in-out_infinite]" aria-hidden="true">
      <span className={cn(arm, "left-0 top-0 border-l-2 border-t-2")} />
      <span className={cn(arm, "right-0 top-0 border-r-2 border-t-2")} />
      <span className={cn(arm, "bottom-0 left-0 border-b-2 border-l-2")} />
      <span className={cn(arm, "bottom-0 right-0 border-b-2 border-r-2")} />
    </span>
  );
}

function Contact({ f, alien, active, mine, selectable, selected, onSelect, fx, hit, onFxDone }: {
  f: Fighter; alien?: Alien; active: boolean; mine: boolean; selectable: boolean; selected: boolean; onSelect: () => void;
  fx: Fx[]; hit?: { n: number; crit: boolean }; onFxDone: (key: string) => void;
}) {
  const down = f.hp <= 0 || f.fled;
  const enemy = f.side === "enemy";
  const chips = statusChips(f);
  const colour = alien?.colour;
  const flip = enemy ? "flex-row-reverse text-right" : "flex-row";

  const body = (
    <div
      key={hit ? `hit-${hit.n}` : "idle"}
      className={cn("bt-shake relative", hit && (hit.crit ? "animate-[bt-shake-hard_420ms_ease-out]" : "animate-[bt-shake_320ms_ease-out]"))}
    >
      <div
        className={cn(
          "relative border bg-panel-raised/80 p-2 transition-[border-color,box-shadow,opacity] sm:p-2.5",
          CHAMFER,
          active ? "border-[var(--color-phosphor,#7dff6a)] shadow-[inset_0_0_18px_-6px_var(--color-phosphor,#7dff6a)]" : selected ? "border-danger/80" : "border-line",
          down && "opacity-45",
        )}
      >
        <div className={cn("flex items-center gap-2", flip)}>
          <Emblem name={alien?.name ?? f.name} colour={colour} hostile={enemy} size={40} dimmed={down} className="sm:h-12 sm:w-12" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold sm:text-sm" style={colour ? { color: colour } : undefined}>{alien ? alien.name : f.name}</p>
            <p className="truncate font-mono text-[10px] uppercase tracking-wider text-muted">
              {alien ? f.name : enemy ? `lv ${f.level} hostile` : mine ? "you" : `lv ${f.level}`}
              {active && <span className="ml-1 text-[var(--color-phosphor,#7dff6a)]">· acting</span>}
            </p>
          </div>
        </div>
        <div className="mt-1.5 space-y-1">
          <Meter compact label="HP" value={f.hp} max={f.maxHp} tone={enemy ? "danger" : "phosphor"} />
          {!enemy && <Meter compact label="EN" value={f.energy} max={f.maxEnergy} tone="cyan" />}
        </div>
        {chips.length > 0 && (
          <div className={cn("mt-1.5 flex flex-wrap gap-1", enemy && "justify-end")}>
            {chips.map((c) => <span key={c.label} className={cn("border px-1 font-mono text-[9px] uppercase leading-4 tracking-wider", CHIP_TONE[c.tone])}>{c.label}</span>)}
          </div>
        )}
        {selected && <Reticle />}
        {selected && <span className="absolute left-1/2 top-0 -translate-x-1/2 bg-danger px-1 font-mono text-[9px] font-bold uppercase leading-3 tracking-widest text-void">target</span>}
        {hit?.crit && <span className="bt-motion pointer-events-none absolute inset-0 animate-[bt-flash_380ms_ease-out_forwards] bg-white/70 mix-blend-overlay" aria-hidden="true" />}
      </div>
    </div>
  );

  return (
    <div className="relative">
      {selectable ? (
        <button type="button" onClick={onSelect} aria-pressed={selected} aria-label={`Target ${f.name}, ${f.hp} of ${f.maxHp} HP`}
          className="block w-full text-left outline-offset-2 hover:brightness-110">
          {body}
        </button>
      ) : body}
      {/* floating numbers sit outside the clipped frame so they can rise above it */}
      <div className="pointer-events-none absolute inset-x-0 top-1/3 z-10" aria-hidden="true">
        {fx.map((x) => (
          <span key={x.key} onAnimationEnd={() => onFxDone(x.key)}
            className={cn(
              "bt-float-num absolute left-1/2 animate-[bt-float_1.1s_ease-out_forwards] whitespace-nowrap font-mono font-bold drop-shadow-[0_2px_4px_rgb(0_0_0/0.9)]",
              x.crit ? "text-3xl" : x.tone === "miss" || x.tone === "info" ? "text-sm tracking-widest" : "text-xl",
              x.tone === "damage" ? "text-danger" : x.tone === "heal" ? "text-[var(--color-phosphor,#7dff6a)]" : "text-muted",
            )}>
            {x.text}{x.crit && <span className="ml-1 align-top text-[10px] tracking-widest text-[var(--color-amber,#ffb547)]">CRIT</span>}
          </span>
        ))}
      </div>
    </div>
  );
}

function TurnStrip({ state, aliens, actingId, over }: { state: CombatState; aliens: Alien[]; actingId?: string; over: boolean }) {
  const byId = new Map(state.fighters.map((f) => [f.id, f]));
  return (
    <div className="flex items-center gap-2 border-b border-line pb-2">
      <span className="shrink-0 font-mono text-[10px] uppercase tracking-widest text-muted">R{String(state.round).padStart(2, "0")}</span>
      <ol className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto pb-0.5" aria-label="Turn order">
        {state.order.map((id) => {
          const f = byId.get(id);
          if (!f) return null;
          const alien = f.form ? aliens.find((a) => a.id === f.form!.alienId) : undefined;
          const cur = !over && id === actingId;
          const down = f.hp <= 0 || f.fled;
          return (
            <li key={id} title={`${f.name} · init ${f.initiative}`} aria-current={cur ? "step" : undefined}
              className={cn("relative flex shrink-0 items-center gap-1 border px-1 py-0.5", CHAMFER_SM,
                cur ? "border-[var(--color-phosphor,#7dff6a)] bg-[var(--color-phosphor,#7dff6a)]/10" : "border-line bg-void/40", down && "opacity-40")}>
              <Emblem name={alien?.name ?? f.name} colour={alien?.colour} hostile={f.side === "enemy"} size={22} dimmed={down} />
              <span className={cn("max-w-[64px] truncate font-mono text-[10px]", cur ? "text-[var(--color-phosphor,#7dff6a)]" : "text-muted")}>{f.name}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function Arena({ state, aliens, meId, actingId, over, target, onTarget, fx, hits, onFxDone, status, overlay }: {
  state: CombatState; aliens: Alien[]; meId: string | null; actingId?: string; over: boolean;
  target?: string; onTarget: (id: string) => void; fx: Fx[]; hits: Hits; onFxDone: (key: string) => void;
  status?: ReactNode; overlay?: ReactNode;
}) {
  const players = state.fighters.filter((f) => f.side === "player");
  const enemies = state.fighters.filter((f) => f.side === "enemy");
  const alienOf = (f: Fighter) => (f.form ? aliens.find((a) => a.id === f.form!.alienId) : undefined);
  const contact = (f: Fighter) => (
    <Contact key={f.id} f={f} alien={alienOf(f)} active={!over && actingId === f.id} mine={f.id === meId}
      selectable={f.side === "enemy" && !over && f.hp > 0 && !f.fled} selected={f.side === "enemy" && !over && target === f.id}
      onSelect={() => onTarget(f.id)} fx={fx.filter((x) => x.fighterId === f.id)} hit={hits[f.id]} onFxDone={onFxDone} />
  );

  return (
    <section aria-label="Combat arena" className={cn("device-screen relative overflow-hidden border border-line bg-panel p-2.5 sm:p-4", CHAMFER)}>
      <TurnStrip state={state} aliens={aliens} actingId={actingId} over={over} />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 font-mono text-[10px] uppercase tracking-widest text-muted">
        <span>{players.length > 1 ? "Party" : "Agent"}</span>
        {status}
        <span>Hostiles{!over && " · tap to target"}</span>
      </div>
      <div className="mt-2 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-3">
        <div className="space-y-2">{players.map(contact)}</div>
        <div className="hidden flex-col items-center justify-center gap-1 sm:flex" aria-hidden="true">
          <span className="h-10 w-px bg-gradient-to-b from-transparent to-line" />
          <span className="font-mono text-[10px] tracking-[0.3em] text-muted">VS</span>
          <span className="h-10 w-px bg-gradient-to-t from-transparent to-line" />
        </div>
        <div className="space-y-2">{enemies.map(contact)}</div>
      </div>
      {overlay}
    </section>
  );
}
