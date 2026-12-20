"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { current, type Action, type CombatState } from "@omnitrix/combat";
import type { Alien } from "@omnitrix/shared-types";
import { Button } from "@/components/ui/button";
import { combatAction, startCombatAction } from "@/server/game/actions";
import { cn } from "@/lib/utils";
import { AlienDial, FunctionKeys } from "./alien-dial";
import { Arena, CHAMFER, CHAMFER_SM, CombatKeyframes, fxFromEvents, type Fx, type Hits } from "./arena";
import { CombatLog } from "./combat-log";
import { TransformSequence, type TransformCue } from "./transform-sequence";

const DIFFICULTY_PIPS: Record<string, number> = { easy: 1, normal: 2, medium: 2, hard: 3, boss: 4, heroic: 4 };

export function EncounterPicker({ characterId, encounters }: { characterId: string; encounters: { id: string; name: string; description: string; difficulty: string; locked: boolean; minLevel: number }[] }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {encounters.map((e, i) => {
        const pips = DIFFICULTY_PIPS[e.difficulty.toLowerCase()] ?? 2;
        return (
          <article key={e.id} className={cn("bezel flex flex-col border border-line bg-panel p-5 transition-colors", e.locked ? "opacity-60" : "hover:border-phosphor/60")}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="readout text-muted">Mission {String(i + 1).padStart(2, "0")}</p>
                <h3 className="mt-1 font-display text-lg font-bold leading-tight text-ink">{e.name}</h3>
              </div>
              <div className="shrink-0 text-right">
                <div className="flex justify-end gap-1" aria-hidden>
                  {[1, 2, 3, 4].map((n) => <span key={n} className={cn("h-3 w-1.5", n <= pips ? (pips >= 3 ? "bg-danger" : "bg-amber") : "bg-line")} />)}
                </div>
                <p className="readout mt-1 text-muted">{e.difficulty}</p>
              </div>
            </div>
            <p className="mt-3 flex-1 text-sm leading-relaxed text-muted">{e.description}</p>
            <Button className="mt-4 self-start" size="sm" variant={e.locked ? "secondary" : "primary"} disabled={e.locked || pending}
              onClick={() => start(async () => { const r = await startCombatAction(characterId, e.id); if (r.error) setError(r.error); router.refresh(); })}>
              {e.locked ? `Locked · level ${e.minLevel}` : pending ? "Deploying…" : "Start fight"}
            </Button>
          </article>
        );
      })}
      {error && <p className="text-sm text-danger sm:col-span-2" role="alert">{error}</p>}
    </div>
  );
}

type BattleProps = {
  characterId: string;
  id: string;
  state: CombatState;
  aliens: Alien[];
  items: Record<string, string>;
  /** Group fights: which fighter this user controls (none for the GM). */
  meFighterId?: string | null;
  /** Group fights: sends the action somewhere other than the solo combat service. */
  onAction?: (a: Action) => Promise<{ error?: string }>;
  /** Shown instead of the action panel, e.g. "Paused by the Game Master". */
  notice?: string;
  backHref?: string;
};

export function Battle({ characterId, id, state, aliens, items, meFighterId, onAction, notice, backHref }: BattleProps) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const players = state.fighters.filter((f) => f.side === "player");
  const me = (meFighterId === undefined ? players[0] : players.find((f) => f.id === meFighterId)) ?? null;
  const acting = current(state);
  const myTurn = Boolean(me && acting?.id === me.id && !notice);
  const enemies = state.fighters.filter((f) => f.side === "enemy");
  const alive = enemies.filter((e) => e.hp > 0 && !e.fled);
  const [target, setTarget] = useState<string | undefined>(alive[0]?.id);
  const t = alive.some((e) => e.id === target) ? target : alive[0]?.id;
  const form = me?.form ? aliens.find((a) => a.id === me.form!.alienId) : null;
  const over = state.status !== "active";
  const send = (a: Action) => start(async () => { const r = onAction ? await onAction(a) : await combatAction(characterId, id, a); setError(r.error ?? null); router.refresh(); });

  // --- Juice, derived from log entries that arrive after mount (render-time diff, no effects). ---
  const [animateFrom, setAnimateFrom] = useState(state.log.length);
  const [seenLen, setSeenLen] = useState(state.log.length);
  const [fx, setFx] = useState<Fx[]>([]);
  const [hits, setHits] = useState<Hits>({});
  if (state.log.length !== seenLen) {
    setSeenLen(state.log.length);
    if (state.log.length < seenLen) {
      // A different fight replaced this one: treat everything now present as history.
      setAnimateFrom(state.log.length);
    } else {
      const fresh = fxFromEvents(state.log.slice(seenLen), seenLen);
      if (fresh.fx.length) setFx((cur) => [...cur, ...fresh.fx].slice(-24));
      if (fresh.hit.length) setHits((cur) => {
        const next = { ...cur };
        for (const h of fresh.hit) next[h.id] = { n: (next[h.id]?.n ?? 0) + 1, crit: h.crit };
        return next;
      });
    }
  }
  const dropFx = (key: string) => setFx((cur) => cur.filter((x) => x.key !== key));

  // --- Transformation cue: my form changed between renders (never on first mount). ---
  const myForm = me?.form?.alienId ?? null;
  const [prevForm, setPrevForm] = useState(myForm);
  const [cue, setCue] = useState<TransformCue | null>(null);
  if (myForm !== prevForm) {
    setPrevForm(myForm);
    const al = aliens.find((a) => a.id === (myForm ?? prevForm));
    if (al) setCue({ id: (cue?.id ?? 0) + 1, mode: myForm ? "transform" : "revert", name: al.name, colour: al.colour });
  }

  const targetName = enemies.find((e) => e.id === t)?.name;
  const statusBadge = over
    ? <span className={cn("border px-1.5 font-mono text-[10px] font-bold uppercase tracking-widest", state.status === "victory" ? "border-[var(--color-phosphor,#7dff6a)] text-[var(--color-phosphor,#7dff6a)]" : "border-danger text-danger")}>{state.status}</span>
    : myTurn ? <span className="font-mono text-[10px] uppercase tracking-widest text-[var(--color-phosphor,#7dff6a)] animate-[bt-pulse_1.6s_ease-in-out_infinite]">your move</span> : null;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-6 2xl:grid-cols-[minmax(0,1fr)_420px]">
      <CombatKeyframes />
      <div className="min-w-0 space-y-4">
        <Arena state={state} aliens={aliens} meId={me?.id ?? null} actingId={acting?.id} over={over} target={t} onTarget={setTarget}
          fx={fx} hits={hits} onFxDone={dropFx} status={statusBadge}
          overlay={cue ? <TransformSequence key={cue.id} cue={cue} onDone={() => setCue(null)} /> : null} />

        {!over && !myTurn ? (
          <section className={cn("bezel border border-line bg-panel p-4", CHAMFER)} aria-live="polite">
            <p className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.25em] text-[var(--color-amber,#ffb547)]">
              <span className="h-2 w-2 animate-[bt-pulse_1.2s_ease-in-out_infinite] bg-[var(--color-amber,#ffb547)]" aria-hidden="true" />
              {notice ? "Link paused" : "Standby"}
            </p>
            <h2 className="mt-2 font-display text-base uppercase tracking-[0.15em] text-ink">{notice ?? (acting ? `Waiting for ${acting.name}…` : "Waiting…")}</h2>
            <p className="mt-1 text-sm text-muted">{notice ? "Actions are locked until the fight resumes." : "The table updates as soon as they act."}</p>
          </section>
        ) : !over && me ? (
          <section className={cn("bezel border border-line bg-panel", CHAMFER)} aria-label="Action console">
            <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2 sm:px-4">
              <h2 className="truncate font-display text-sm uppercase tracking-[0.2em] text-[var(--color-phosphor,#7dff6a)]">
                Your turn{form ? <span style={{ color: form.colour }}> · {form.name}</span> : null}
              </h2>
              <span className="shrink-0 font-mono text-[11px] tabular-nums text-cyan">{me.energy}/{me.maxEnergy} EN</span>
            </div>
            <div className="space-y-4 p-3 sm:p-4">
              {form ? (
                <div>
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.25em] text-muted">Form functions</p>
                  <FunctionKeys alien={form} me={me} pending={pending} onUse={(ab) => send({ type: "ability", abilityId: ab.id, targetId: ab.kind === "attack" ? t : undefined })} />
                </div>
              ) : (
                <div>
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.25em] text-muted">DNA dial</p>
                  <AlienDial
                    options={me.aliens.flatMap((a) => { const al = aliens.find((x) => x.id === a.alienId); return al ? [{ alien: al, level: a.level }] : []; })}
                    energy={me.energy} characterLevel={me.level} disabled={pending}
                    onTransform={(alienId) => send({ type: "transform", alienId })} />
                </div>
              )}
              {me.items.some((i) => i.quantity > 0) && (
                <div>
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.25em] text-muted">Field kit</p>
                  <div className="flex flex-wrap gap-2">
                    {me.items.filter((i) => i.quantity > 0).map((i) => (
                      <button key={i.itemId} type="button" disabled={pending} onClick={() => send({ type: "item", itemId: i.itemId })}
                        className={cn("h-10 border border-line bg-panel-raised px-3 text-xs font-semibold text-ink hover:border-[var(--color-amber,#ffb547)] disabled:opacity-50", CHAMFER_SM)}>
                        {items[i.itemId] ?? i.itemId} <span className="font-mono text-[var(--color-amber,#ffb547)]">×{i.quantity}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            {/* Primary actions: pinned to the bottom edge on small screens so they stay under the thumb. */}
            <div className="sticky bottom-0 z-20 border-t border-line bg-panel/95 p-2 backdrop-blur sm:p-3 lg:static">
              <div className={cn("grid gap-2", form ? "grid-cols-4" : "grid-cols-3")}>
                <button type="button" disabled={pending || !t} onClick={() => t && send({ type: "attack", targetId: t })}
                  className={cn("col-span-1 flex h-14 flex-col items-center justify-center bg-danger px-1 text-void hover:brightness-110 disabled:opacity-50", CHAMFER_SM)}>
                  <span className="font-display text-xs font-bold uppercase tracking-[0.15em]">Attack</span>
                  {targetName && <span className="max-w-full truncate font-mono text-[9px] uppercase">{targetName}</span>}
                </button>
                <button type="button" disabled={pending} onClick={() => send({ type: "defend" })}
                  className={cn("h-14 border border-cyan/60 bg-panel-raised font-display text-xs font-bold uppercase tracking-[0.15em] text-cyan hover:bg-cyan/10 disabled:opacity-50", CHAMFER_SM)}>Defend</button>
                <button type="button" disabled={pending} onClick={() => send({ type: "escape" })}
                  className={cn("h-14 border border-line bg-panel-raised font-display text-xs font-bold uppercase tracking-[0.15em] text-muted hover:text-ink disabled:opacity-50", CHAMFER_SM)}>Escape</button>
                {form && (
                  <button type="button" disabled={pending} onClick={() => send({ type: "revert" })}
                    className={cn("h-14 border border-line bg-panel-raised font-display text-xs font-bold uppercase tracking-[0.15em] text-muted hover:text-ink disabled:opacity-50", CHAMFER_SM)}>Revert</button>
                )}
              </div>
              {pending && <p className="mt-1.5 text-center font-mono text-[10px] uppercase tracking-[0.3em] text-muted">transmitting…</p>}
            </div>
          </section>
        ) : (
          <section className={cn("bezel border bg-panel p-4", CHAMFER, state.status === "victory" ? "border-[var(--color-phosphor,#7dff6a)]/60" : "border-danger/60")}>
            <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-muted">Engagement closed · round {state.round}</p>
            <h2 className={cn("mt-1 font-display text-xl font-bold uppercase tracking-[0.2em]", state.status === "victory" ? "text-[var(--color-phosphor,#7dff6a)]" : state.status === "defeat" ? "text-danger" : "text-ink")}>
              {state.status === "victory" ? "Victory" : state.status === "defeat" ? "Defeat" : "Fight over"}
            </h2>
            {state.rewards && (
              <dl className="mt-3 grid gap-1 font-mono text-sm">
                <div className="flex gap-2"><dt className="text-muted">XP</dt><dd className="text-[var(--color-phosphor,#7dff6a)]">+{state.rewards.xp}</dd></div>
                {state.rewards.loot.length > 0 && <div className="flex gap-2"><dt className="text-muted">Loot</dt><dd className="text-[var(--color-amber,#ffb547)]">{state.rewards.loot.map((l) => `${items[l.itemId] ?? l.itemId}${l.quantity > 1 ? ` ×${l.quantity}` : ""}`).join(", ")}</dd></div>}
              </dl>
            )}
            <Button className="mt-4" onClick={() => router.push(backHref ?? `/characters/${characterId}`)}>{backHref ? "Back" : "Back to character"}</Button>
          </section>
        )}
        {error && <p className={cn("border border-danger/60 bg-danger/10 px-3 py-2 font-mono text-xs text-danger", CHAMFER_SM)} role="alert">{error}</p>}
      </div>
      <CombatLog log={state.log} fighters={state.fighters} aliens={aliens} animateFrom={animateFrom}
        className="max-h-[60vh] min-w-0 self-start lg:sticky lg:top-4 lg:max-h-[calc(100dvh-6rem)]" />
    </div>
  );
}
