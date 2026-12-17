"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { current, type Action, type CombatState, type Fighter } from "@omnitrix/combat";
import type { Alien } from "@omnitrix/shared-types";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { combatAction, startCombatAction } from "@/server/game/actions";
import { cn } from "@/lib/utils";
import { Meter } from "./meters";

export function EncounterPicker({ characterId, encounters }: { characterId: string; encounters: { id: string; name: string; description: string; difficulty: string; locked: boolean; minLevel: number }[] }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {encounters.map((e) => (
        <Card key={e.id} className={cn(e.locked && "opacity-60")}>
          <div className="flex items-center justify-between"><CardTitle>{e.name}</CardTitle><span className="text-xs uppercase tracking-wider text-muted">{e.difficulty}</span></div>
          <p className="mt-2 text-sm text-muted">{e.description}</p>
          <Button className="mt-4" size="sm" disabled={e.locked || pending} onClick={() => start(async () => { const r = await startCombatAction(characterId, e.id); if (r.error) setError(r.error); router.refresh(); })}>
            {e.locked ? `Unlocks at level ${e.minLevel}` : "Start fight"}
          </Button>
        </Card>
      ))}
      {error && <p className="text-sm text-danger" role="alert">{error}</p>}
    </div>
  );
}

function FighterCard({ f, active, selectable, selected, onSelect, colour }: { f: Fighter; active: boolean; selectable: boolean; selected: boolean; onSelect: () => void; colour?: string }) {
  const down = f.hp <= 0 || f.fled;
  return (
    <button type="button" disabled={!selectable} onClick={onSelect}
      className={cn("w-full rounded-lg border bg-panel-raised p-3 text-left transition-colors", active ? "border-plasma" : "border-line", selected && "ring-2 ring-danger", selectable && "hover:border-danger/70", down && "opacity-40")}>
      <div className="flex items-center justify-between text-sm"><span className="font-semibold" style={colour ? { color: colour } : undefined}>{f.name}</span><span className="text-xs text-muted">{f.fled ? "fled" : f.hp <= 0 ? "down" : active ? "acting" : `init ${f.initiative}`}</span></div>
      <div className="mt-2"><Meter label="HP" value={f.hp} max={f.maxHp} tone={f.side === "player" ? "plasma" : "danger"} /></div>
      {f.side === "player" && <div className="mt-2"><Meter label="Energy" value={f.energy} max={f.maxEnergy} tone="cyan" /></div>}
      {(f.defending || f.shield > 0 || f.evading) && <p className="mt-2 text-xs text-cyan">{[f.defending && "defending", f.shield > 0 && `shield ${f.shield}`, f.evading && "evading"].filter(Boolean).join(" · ")}</p>}
    </button>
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

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <Card>
          <div className="flex items-center justify-between"><CardTitle>Round {state.round}</CardTitle>
            {over && <span className={cn("font-display text-sm uppercase", state.status === "victory" ? "text-plasma" : "text-danger")}>{state.status}</span>}</div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="space-y-2"><p className="text-xs uppercase tracking-wider text-muted">{players.length > 1 ? "Party" : "Hero"}</p>
              {players.map((p) => <FighterCard key={p.id} f={p} active={!over && acting?.id === p.id} selectable={false} selected={false} onSelect={() => {}} colour={p.form ? aliens.find((a) => a.id === p.form!.alienId)?.colour : undefined} />)}</div>
            <div className="space-y-2"><p className="text-xs uppercase tracking-wider text-muted">Enemies · tap to target</p>
              {enemies.map((e) => <FighterCard key={e.id} f={e} active={false} selectable={!over && e.hp > 0 && !e.fled} selected={t === e.id && !over} onSelect={() => setTarget(e.id)} />)}</div>
          </div>
        </Card>
        {!over && !myTurn ? (
          <Card>
            <CardTitle>{notice ?? (acting ? `Waiting for ${acting.name}…` : "Waiting…")}</CardTitle>
            <p className="mt-2 text-sm text-muted">{notice ? "Actions are locked until the fight resumes." : "The table updates as soon as they act."}</p>
          </Card>
        ) : !over && me ? (
          <Card>
            <CardTitle>Your turn{form ? ` · ${form.name}` : ""}</CardTitle>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button disabled={pending || !t} onClick={() => t && send({ type: "attack", targetId: t })}>Attack</Button>
              <Button variant="secondary" disabled={pending} onClick={() => send({ type: "defend" })}>Defend</Button>
              <Button variant="ghost" disabled={pending} onClick={() => send({ type: "escape" })}>Escape</Button>
              {form && <Button variant="ghost" disabled={pending} onClick={() => send({ type: "revert" })}>Revert</Button>}
            </div>
            {form && (
              <div className="mt-4 flex flex-wrap gap-2">
                {form.abilities.map((ab) => {
                  const cd = me.cooldowns[ab.id] ?? 0;
                  const locked = ab.unlockLevel > (me.form?.level ?? 1);
                  return <Button key={ab.id} size="sm" variant="secondary" disabled={pending || cd > 0 || locked || me.energy < ab.energyCost}
                    onClick={() => send({ type: "ability", abilityId: ab.id, targetId: ab.kind === "attack" ? t : undefined })}>{ab.name} · {ab.energyCost}⚡{cd ? ` · cd ${cd}` : ""}</Button>;
                })}
              </div>
            )}
            {!form && (
              <div className="mt-4 flex flex-wrap gap-2">
                {me.aliens.map((a) => {
                  const al = aliens.find((x) => x.id === a.alienId);
                  return al && <Button key={a.alienId} size="sm" variant="secondary" disabled={pending || me.energy < al.energy.transform} onClick={() => send({ type: "transform", alienId: a.alienId })} style={{ color: al.colour }}>Transform: {al.name} · {al.energy.transform}⚡</Button>;
                })}
              </div>
            )}
            {me.items.some((i) => i.quantity > 0) && (
              <div className="mt-4 flex flex-wrap gap-2">{me.items.filter((i) => i.quantity > 0).map((i) => <Button key={i.itemId} size="sm" variant="ghost" disabled={pending} onClick={() => send({ type: "item", itemId: i.itemId })}>Use {items[i.itemId] ?? i.itemId} ×{i.quantity}</Button>)}</div>
            )}
            {error && <p className="mt-3 text-sm text-danger" role="alert">{error}</p>}
          </Card>
        ) : (
          <Card>
            <CardTitle>{state.status === "victory" ? "Victory" : state.status === "defeat" ? "Defeat" : "Fight over"}</CardTitle>
            {state.rewards && <p className="mt-2 text-sm">+{state.rewards.xp} XP{state.rewards.loot.length ? ` · loot: ${state.rewards.loot.map((l) => items[l.itemId] ?? l.itemId).join(", ")}` : ""}</p>}
            <Button className="mt-4" onClick={() => router.push(backHref ?? `/characters/${characterId}`)}>{backHref ? "Back" : "Back to character"}</Button>
          </Card>
        )}
      </div>
      <Card className="max-h-[70vh] self-start overflow-y-auto">
        <CardTitle>Combat log</CardTitle>
        <ol className="mt-3 space-y-2 text-sm">
          {[...state.log].reverse().map((e, i) => (
            <li key={i} className={cn("rounded-md px-2 py-1.5", e.kind === "end" ? "bg-plasma/10 text-plasma" : e.kind === "round" ? "text-xs uppercase tracking-wider text-muted" : "bg-panel-raised")}>
              {e.text}
              {e.rolls?.length ? <div className="mt-1 font-mono text-[11px] text-muted">{e.rolls.map((r) => `${r.label}: [${r.dice.join(", ")}]${r.modifier ? (r.modifier > 0 ? `+${r.modifier}` : r.modifier) : ""} = ${r.total}${r.target != null ? ` vs ${r.target}` : ""}${r.critical ? ` (${r.critical})` : ""}`).join(" · ")}</div> : null}
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
