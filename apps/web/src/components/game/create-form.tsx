"use client";

import { useActionState, useMemo, useState } from "react";
import { RULES, STARTER_ALIENS } from "@omnitrix/content";
import { AVATARS, STAT_KEYS, addStats, maxEnergy, maxHp, pointsSpent, type StatBlock } from "@omnitrix/shared-types";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { createCharacterAction, type CreateCharacterState } from "@/server/game/actions";
import { cn } from "@/lib/utils";
import { AlienBadge, StatGrid } from "./meters";

const ZERO: StatBlock = { strength: 0, agility: 0, intelligence: 0, defence: 0, luck: 0 };

export function CreateCharacterForm() {
  const [state, action, pending] = useActionState<CreateCharacterState, FormData>(createCharacterAction, {});
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState<(typeof AVATARS)[number]>("ben");
  const [alloc, setAlloc] = useState<StatBlock>(ZERO);
  const [picks, setPicks] = useState<string[]>([]);

  const remaining = RULES.pointBuy.pool - pointsSpent(alloc);
  const stats = useMemo(() => addStats(RULES.baseStats, alloc), [alloc]);
  const bump = (k: keyof StatBlock, d: number) =>
    setAlloc((a) => {
      const next = a[k] + d;
      if (next < 0 || next > RULES.pointBuy.maxPerStat || (d > 0 && remaining <= 0)) return a;
      return { ...a, [k]: next };
    });
  const toggle = (id: string) => setPicks((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < RULES.startingAliens ? [...p, id] : p));
  const ready = name.trim().length >= 2 && remaining === 0 && picks.length === RULES.startingAliens;
  const err = (k: string) => state.fieldErrors?.[k]?.[0];

  return (
    <form action={action} className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <input type="hidden" name="payload" value={JSON.stringify({ name, avatar, allocation: alloc, starterAlienIds: picks })} />
      <div className="grid gap-6">
        <Card>
          <CardTitle>Identity</CardTitle>
          <label className="mt-4 block text-sm text-muted" htmlFor="name">Hero name</label>
          <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={32} className="mt-1 h-10 w-full rounded-md border border-line bg-navy px-3 outline-none focus:border-cyan" placeholder="e.g. Ben Tennyson" />
          {err("name") && <p className="mt-1 text-xs text-danger">{err("name")}</p>}
          <p className="mt-5 text-sm text-muted">Avatar</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {AVATARS.map((a) => (
              <button key={a} type="button" onClick={() => setAvatar(a)} aria-pressed={avatar === a}
                className={cn("h-12 w-12 rounded-full border font-display text-sm uppercase", avatar === a ? "border-plasma bg-plasma/15 text-plasma" : "border-line bg-panel-raised text-muted hover:border-cyan/60")}>
                {a.slice(0, 2)}
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <CardTitle>Attributes</CardTitle>
            <span className={cn("font-mono text-sm", remaining === 0 ? "text-plasma" : "text-cyan")}>{remaining} points left</span>
          </div>
          <p className="mt-1 text-sm text-muted">Everyone starts at {RULES.baseStats.strength}. Spend {RULES.pointBuy.pool} points, at most {RULES.pointBuy.maxPerStat} per attribute.</p>
          <div className="mt-4 grid gap-2">
            {STAT_KEYS.map((k) => (
              <div key={k} className="flex items-center justify-between rounded-md bg-panel-raised px-3 py-2">
                <span className="capitalize">{k}</span>
                <div className="flex items-center gap-3">
                  <Button type="button" size="sm" variant="secondary" onClick={() => bump(k, -1)} aria-label={`Lower ${k}`} disabled={alloc[k] === 0}>−</Button>
                  <span className="w-10 text-center font-mono">{stats[k]}</span>
                  <Button type="button" size="sm" variant="secondary" onClick={() => bump(k, 1)} aria-label={`Raise ${k}`} disabled={remaining === 0 || alloc[k] >= RULES.pointBuy.maxPerStat}>+</Button>
                </div>
              </div>
            ))}
          </div>
          {err("allocation") && <p className="mt-2 text-xs text-danger">{err("allocation")}</p>}
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <CardTitle>Starter DNA</CardTitle>
            <span className="font-mono text-sm text-muted">{picks.length} / {RULES.startingAliens}</span>
          </div>
          <p className="mt-1 text-sm text-muted">Pick {RULES.startingAliens} aliens to start with. More unlock as you level up.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {STARTER_ALIENS.map((a) => (
              <button key={a.id} type="button" onClick={() => toggle(a.id)} aria-pressed={picks.includes(a.id)}
                className={cn("rounded-lg border p-4 text-left transition-colors", picks.includes(a.id) ? "border-plasma bg-plasma/10" : "border-line bg-panel-raised hover:border-cyan/60")}>
                <AlienBadge name={a.name} colour={a.colour} />
                <p className="mt-2 text-xs uppercase tracking-wider text-muted">{a.role} · {a.species}</p>
                <p className="mt-2 text-sm text-ink/90">{a.description}</p>
              </button>
            ))}
          </div>
          {err("starterAlienIds") && <p className="mt-2 text-xs text-danger">{err("starterAlienIds")}</p>}
        </Card>
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <Card>
          <CardTitle>Preview</CardTitle>
          <p className="mt-3 font-display text-xl">{name.trim() || "Unnamed hero"}</p>
          <p className="text-sm text-muted">Level 1 · {maxHp(RULES, 1, stats)} HP · {maxEnergy(RULES, 1, stats)} energy</p>
          <div className="mt-4"><StatGrid stats={stats} /></div>
          {state.error && <p className="mt-4 rounded-md border border-danger/40 bg-danger/10 p-3 text-sm text-danger" role="alert">{state.error}</p>}
          <Button type="submit" size="lg" className="mt-5 w-full" disabled={!ready || pending}>{pending ? "Creating…" : "Create character"}</Button>
        </Card>
      </aside>
    </form>
  );
}
