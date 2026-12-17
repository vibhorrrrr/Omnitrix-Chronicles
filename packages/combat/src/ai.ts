// Enemy AI: small, readable and data-driven. Behaviour and targeting come
// from the enemy definition; randomness comes from the same injected RNG as
// the dice, so enemy turns are reproducible too.

import type { Rng } from "@omnitrix/dice";
import type { Enemy } from "@omnitrix/shared-types";
import type { Catalog, CombatState, Fighter } from "./types";

export type EnemyChoice = { type: "attack"; attackId: string; targetId: string } | { type: "defend" } | { type: "flee" };

export function chooseEnemyAction(state: CombatState, me: Fighter, def: Enemy, catalog: Catalog, rng: Rng): EnemyChoice {
  const hurt = me.hp / me.maxHp <= catalog.rules.lowHp;
  if (hurt && def.behaviour === "cowardly") return { type: "flee" };
  // Defensive enemies brace every other turn while hurt, so they still fight back.
  if (hurt && def.behaviour === "defensive" && !state.log.some((e) => e.actorId === me.id && e.kind === "defend" && e.round === state.round - 1)) return { type: "defend" };

  const targets = state.fighters.filter((f) => f.side === "player" && f.hp > 0 && !f.fled);
  const target =
    def.targeting === "weakest" ? [...targets].sort((a, b) => a.hp - b.hp || a.id.localeCompare(b.id))[0]
    : def.targeting === "strongest" ? [...targets].sort((a, b) => b.hp - a.hp || a.id.localeCompare(b.id))[0]
    : targets.length === 1 ? targets[0] : targets[rng(targets.length) - 1];

  // Weighted pick between attacks (no roll needed when there is only one).
  const total = def.attacks.reduce((s, a) => s + a.weight, 0);
  let pick = def.attacks.length === 1 ? 1 : rng(total);
  const attack = def.attacks.find((a) => (pick -= a.weight) <= 0) ?? def.attacks[0]!;
  return { type: "attack", attackId: attack.id, targetId: target!.id };
}
