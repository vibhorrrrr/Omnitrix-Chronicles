// Turn-based combat engine. Pure: (state, action, rng) -> new state. Given
// the same dice results it always produces the same outcome, so the server
// can validate every action and a fight can be replayed from its rolls.

import { d20, modifier, roll, type Rng } from "@omnitrix/dice";
import { alienStats, canTransform, type Ability, type StatBlock } from "@omnitrix/shared-types";
import type { ActResult, Action, Catalog, CombatEvent, CombatState, Fighter, PlayerInit, RollRecord } from "./types";
import { chooseEnemyAction } from "./ai";

const clone = <T>(x: T): T => structuredClone(x);
const alive = (f: Fighter) => f.hp > 0 && !f.fled;

export function statsOf(f: Fighter, catalog: Catalog): StatBlock {
  if (!f.form) return f.stats;
  const alien = catalog.aliens.get(f.form.alienId);
  return alien ? alienStats(alien, f.form.level) : f.stats;
}

export const armourClass = (f: Fighter, catalog: Catalog) =>
  catalog.rules.acBase + modifier(statsOf(f, catalog).defence) + (f.defending ? catalog.rules.defendBonus : 0);

export function current(state: CombatState): Fighter | undefined {
  return state.fighters.find((f) => f.id === state.order[state.turn]);
}

/** Starts an encounter: builds fighters and rolls initiative (d20 + agility modifier). */
export function createEncounter(catalog: Catalog, players: PlayerInit[], enemyIds: string[], rng: Rng): CombatState {
  const fighters: Fighter[] = [
    ...players.map((p, i): Fighter => ({
      id: `p${i + 1}`, side: "player", name: p.name, refId: p.characterId, hp: p.hp, maxHp: p.maxHp, energy: p.energy, maxEnergy: p.maxEnergy,
      stats: p.stats, level: p.level, form: p.form ? { ...p.form, rounds: 0 } : null, aliens: p.aliens, items: p.items,
      cooldowns: {}, defending: false, evading: false, shield: 0, fled: false, initiative: 0,
    })),
    ...enemyIds.map((id, i): Fighter => {
      const e = catalog.enemies.get(id);
      if (!e) throw new Error(`Unknown enemy ${id}`);
      const dupes = enemyIds.filter((x) => x === id).length > 1;
      return {
        id: `e${i + 1}`, side: "enemy", name: dupes ? `${e.name} ${enemyIds.slice(0, i + 1).filter((x) => x === id).length}` : e.name, refId: id,
        hp: e.hp, maxHp: e.hp, energy: 0, maxEnergy: 0, stats: e.stats, level: 1, form: null, aliens: [], items: [],
        cooldowns: {}, defending: false, evading: false, shield: 0, fled: false, initiative: 0,
      };
    }),
  ];
  const state: CombatState = { round: 1, order: [], turn: 0, fighters, log: [], status: "active", rewards: null };
  for (const f of fighters) {
    const r = d20(rng, modifier(statsOf(f, catalog).agility));
    f.initiative = r.total;
    state.log.push({ round: 1, actorId: f.id, kind: "initiative", text: `${f.name} rolls ${r.total} for initiative.`, rolls: [{ label: "Initiative", dice: r.rolls, modifier: r.modifier, total: r.total }] });
  }
  // Highest initiative first; ties go to higher agility, then players, then id for determinism.
  state.order = [...fighters]
    .sort((a, b) => b.initiative - a.initiative || statsOf(b, catalog).agility - statsOf(a, catalog).agility || (a.side === b.side ? 0 : a.side === "player" ? -1 : 1) || a.id.localeCompare(b.id))
    .map((f) => f.id);
  startTurn(state, catalog);
  advanceEnemies(state, catalog, rng);
  return state;
}

/** Abilities a fighter can use right now, with the reason when not. */
export function abilityOptions(f: Fighter, catalog: Catalog): { ability: Ability; usable: boolean; reason: string | null }[] {
  if (!f.form) return [];
  const alien = catalog.aliens.get(f.form.alienId);
  if (!alien) return [];
  return alien.abilities.map((ability) => {
    const reason = ability.unlockLevel > f.form!.level ? `Unlocks at alien level ${ability.unlockLevel}`
      : (f.cooldowns[ability.id] ?? 0) > 0 ? `Cooldown ${f.cooldowns[ability.id]}`
      : f.energy < ability.energyCost ? "Not enough energy" : null;
    return { ability, usable: reason === null, reason };
  });
}

export function act(prev: CombatState, actorId: string, action: Action, rng: Rng, catalog: Catalog): ActResult {
  if (prev.status !== "active") return { ok: false, error: "This encounter is over." };
  const actor = current(prev);
  if (!actor || actor.id !== actorId || actor.side !== "player") return { ok: false, error: "It is not your turn." };

  const state = clone(prev);
  const me = state.fighters.find((f) => f.id === actorId)!;
  const before = state.log.length;
  const error = resolve(state, me, action, rng, catalog);
  if (error) return { ok: false, error };

  endTurn(state, catalog, rng);
  advanceEnemies(state, catalog, rng);
  return { ok: true, state, events: state.log.slice(before) };
}

/** GM control: ends the current player's turn without an action (e.g. an absent player). */
export function skipTurn(prev: CombatState, rng: Rng, catalog: Catalog): ActResult {
  if (prev.status !== "active") return { ok: false, error: "This encounter is over." };
  const actor = current(prev);
  if (!actor || actor.side !== "player") return { ok: false, error: "No player turn to skip." };
  const state = clone(prev);
  const before = state.log.length;
  state.log.push({ round: state.round, actorId: "system", kind: "round", text: `The Game Master skips ${actor.name}'s turn.` });
  endTurn(state, catalog, rng);
  advanceEnemies(state, catalog, rng);
  return { ok: true, state, events: state.log.slice(before) };
}

/** Applies one action. Returns an error string if it is not legal. */
function resolve(state: CombatState, me: Fighter, action: Action, rng: Rng, catalog: Catalog): string | null {
  const log = (e: Omit<CombatEvent, "round" | "actorId">) => state.log.push({ round: state.round, actorId: me.id, ...e });
  const target = (id?: string) => state.fighters.find((f) => f.id === id && alive(f) && f.side !== me.side);

  switch (action.type) {
    case "attack": {
      const t = target(action.targetId);
      if (!t) return "Choose a valid enemy target.";
      const dice = me.side === "player" ? (me.form ? catalog.rules.alienAttack : catalog.rules.humanAttack) : catalog.rules.humanAttack;
      strike(state, me, t, dice, "strength", "attacks", catalog, rng);
      return null;
    }
    case "defend": {
      me.defending = true;
      log({ kind: "defend", text: `${me.name} takes a defensive stance (+${catalog.rules.defendBonus} AC).` });
      return null;
    }
    case "ability": {
      const opt = abilityOptions(me, catalog).find((o) => o.ability.id === action.abilityId);
      if (!opt) return me.form ? "That ability belongs to a different form." : "Transform first to use alien abilities.";
      if (!opt.usable) return opt.reason ?? "Ability unavailable.";
      const ab = opt.ability;
      me.energy -= ab.energyCost;
      me.cooldowns[ab.id] = ab.cooldown;
      if (ab.kind === "attack") {
        const t = target(action.targetId);
        if (!t) { me.energy += ab.energyCost; delete me.cooldowns[ab.id]; return "Choose a valid enemy target."; }
        strike(state, me, t, ab.dice ?? "1d6", ab.scaling ?? "strength", `uses ${ab.name} on`, catalog, rng);
      } else if (ab.kind === "defence") {
        const r = roll(rng, ab.dice ?? "1d6", modifier(statsOf(me, catalog)[ab.scaling ?? "defence"]));
        me.shield += r.total;
        log({ kind: "ability", text: `${me.name} uses ${ab.name}, gaining a ${r.total}-point shield.`, rolls: [{ label: ab.name, dice: r.dice, modifier: r.bonus, total: r.total }] });
      } else if (ab.kind === "mobility") {
        me.evading = true;
        log({ kind: "ability", text: `${me.name} uses ${ab.name}: attacks against them roll with disadvantage.` });
      } else {
        log({ kind: "ability", text: `${me.name} uses ${ab.name}.` });
      }
      return null;
    }
    case "transform": {
      const alien = catalog.aliens.get(action.alienId);
      const owned = me.aliens.find((a) => a.alienId === action.alienId);
      if (!alien) return "Unknown alien.";
      const check = canTransform(alien, { characterLevel: me.level, energy: me.energy, unlocked: Boolean(owned), activeAlienId: me.form?.alienId ?? null });
      if (!check.ok) return { LOCKED: "You have not unlocked that DNA.", LEVEL: "Your level is too low for that alien.", ENERGY: "Not enough energy to transform.", ALREADY: "You are already in that form." }[check.reason];
      me.energy = check.energyAfter;
      me.form = { alienId: alien.id, level: owned!.level, rounds: 0 };
      me.cooldowns = {};
      log({ kind: "transform", text: `${me.name} slams the Omnitrix: ${alien.name}!` });
      return null;
    }
    case "revert": {
      if (!me.form) return "You are already in human form.";
      me.form = null;
      log({ kind: "revert", text: `${me.name} returns to human form.` });
      return null;
    }
    case "item": {
      const slot = me.items.find((i) => i.itemId === action.itemId && i.quantity > 0);
      const item = catalog.items.get(action.itemId);
      if (!slot || !item) return "You don't have that item.";
      if (item.kind !== "consumable" || !item.restore) return `${item.name} can't be used in combat.`;
      const hp = Math.min(me.maxHp, me.hp + (item.restore.hp ?? 0)) - me.hp;
      const en = Math.min(me.maxEnergy, me.energy + (item.restore.energy ?? 0)) - me.energy;
      me.hp += hp; me.energy += en; slot.quantity--;
      log({ kind: "item", text: `${me.name} uses ${item.name}${hp ? `, recovering ${hp} HP` : ""}${en ? `${hp ? " and" : ","} ${en} energy` : ""}.`, heal: hp });
      return null;
    }
    case "escape": {
      const r = d20(rng, modifier(statsOf(me, catalog).agility));
      const dc = catalog.rules.escapeDc;
      const success = r.critical === "success" || (r.critical !== "failure" && r.total >= dc);
      const rolls = [{ label: "Escape", dice: r.rolls, modifier: r.modifier, total: r.total, target: dc, critical: r.critical }];
      if (success) { me.fled = true; log({ kind: "escape", text: `${me.name} escapes the fight!`, rolls }); }
      else log({ kind: "escape", text: `${me.name} tries to escape but is cut off.`, rolls });
      return null;
    }
  }
}

/** To-hit roll against armour class, then damage through any shield. */
function strike(state: CombatState, me: Fighter, t: Fighter, dice: string, scaling: keyof StatBlock, verb: string, catalog: Catalog, rng: Rng, area = false) {
  const stats = statsOf(me, catalog);
  const ac = armourClass(t, catalog);
  const hit = d20(rng, modifier(stats[scaling]), t.evading ? "disadvantage" : "normal");
  const lands = hit.critical === "success" || (hit.critical !== "failure" && hit.total >= ac);
  const rolls: RollRecord[] = [{ label: "To hit", dice: hit.rolls, modifier: hit.modifier, total: hit.total, target: ac, critical: hit.critical }];
  if (!lands) {
    state.log.push({ round: state.round, actorId: me.id, targetId: t.id, kind: "attack", text: `${me.name} ${verb} ${t.name} and misses${hit.critical === "failure" ? " badly" : ""}.`, rolls });
    return;
  }
  const dmg = roll(rng, dice, modifier(stats[scaling]), hit.critical === "success");
  rolls.push({ label: "Damage", dice: dmg.dice, modifier: dmg.bonus, total: dmg.total, critical: null });
  const absorbed = Math.min(t.shield, dmg.total);
  t.shield -= absorbed;
  const dealt = Math.max(0, dmg.total - absorbed);
  t.hp = Math.max(0, t.hp - dealt);
  state.log.push({
    round: state.round, actorId: me.id, targetId: t.id, kind: "attack", damage: dealt, rolls,
    text: `${me.name} ${verb} ${t.name} for ${dealt} damage${hit.critical === "success" ? " (critical!)" : ""}${absorbed ? `, ${absorbed} absorbed by a shield` : ""}.`,
  });
  if (t.hp === 0) state.log.push({ round: state.round, actorId: t.id, kind: "downed", text: `${t.name} is down!` });
}

/** Start-of-turn upkeep for whoever is now acting. */
function startTurn(state: CombatState, catalog: Catalog) {
  const f = current(state);
  if (!f) return;
  f.defending = false;
  f.evading = false;
  if (f.shield > 0) f.shield = 0;
  if (f.form) {
    const alien = catalog.aliens.get(f.form.alienId);
    f.form.rounds += 1;
    if (alien) {
      f.energy = Math.max(0, f.energy - alien.energy.perRound);
      if (f.form.rounds > alien.restrictions.maxRounds || f.energy === 0) {
        state.log.push({ round: state.round, actorId: f.id, kind: "timeout", text: `The Omnitrix times out: ${f.name} reverts to human form.` });
        f.form = null;
      }
    }
  }
}

function endTurn(state: CombatState, catalog: Catalog, rng: Rng) {
  const f = current(state);
  if (f) for (const k of Object.keys(f.cooldowns)) if (f.cooldowns[k]! > 0) f.cooldowns[k]! -= 1;
  if (settle(state, catalog, rng)) return;
  // Next living fighter; wrapping starts a new round.
  for (let i = 0; i < state.order.length; i++) {
    state.turn = (state.turn + 1) % state.order.length;
    if (state.turn === 0) {
      state.round += 1;
      if (state.round > catalog.rules.maxRounds) {
        state.status = "timeout";
        state.log.push({ round: state.round, actorId: "system", kind: "end", text: "The fight drags on too long and everyone backs off." });
        return;
      }
      for (const p of state.fighters) if (p.side === "player" && alive(p)) p.energy = Math.min(p.maxEnergy, p.energy + catalog.rules.energyRegenPerRound);
      state.log.push({ round: state.round, actorId: "system", kind: "round", text: `Round ${state.round}.` });
    }
    if (alive(current(state)!)) break;
  }
  startTurn(state, catalog);
}

/** Checks victory, defeat and escape; returns true if the fight ended. */
function settle(state: CombatState, catalog: Catalog, rng: Rng): boolean {
  const players = state.fighters.filter((f) => f.side === "player");
  const enemies = state.fighters.filter((f) => f.side === "enemy");
  let status: CombatState["status"] | null = null;
  if (enemies.every((e) => !alive(e))) status = "victory";
  else if (players.every((p) => p.hp === 0)) status = "defeat";
  else if (players.every((p) => !alive(p))) status = "fled";
  if (!status) return false;
  state.status = status;
  if (status === "victory") {
    let xp = 0;
    const loot: { itemId: string; quantity: number }[] = [];
    for (const e of enemies) {
      const def = catalog.enemies.get(e.refId);
      if (!def || e.fled) continue;
      xp += def.xp;
      for (const l of def.loot) if (rng(100) <= Math.round(l.chance * 100)) loot.push({ itemId: l.itemId, quantity: l.quantity });
    }
    state.rewards = { xp, loot };
    state.log.push({ round: state.round, actorId: "system", kind: "end", text: `Victory! ${xp} XP earned${loot.length ? ` and ${loot.length} item${loot.length > 1 ? "s" : ""} found` : ""}.` });
  } else {
    state.log.push({ round: state.round, actorId: "system", kind: "end", text: status === "defeat" ? "Defeat. The heroes are knocked out." : "The heroes escape." });
  }
  return true;
}

/** Runs enemy turns until a player must act or the fight ends. */
function advanceEnemies(state: CombatState, catalog: Catalog, rng: Rng) {
  for (let guard = 0; guard < 200 && state.status === "active"; guard++) {
    const f = current(state);
    if (!f || f.side === "player") return;
    if (alive(f)) {
      const def = catalog.enemies.get(f.refId)!;
      const choice = chooseEnemyAction(state, f, def, catalog, rng);
      if (choice.type === "flee") {
        f.fled = true;
        state.log.push({ round: state.round, actorId: f.id, kind: "flee", text: `${f.name} panics and runs away!` });
      } else if (choice.type === "defend") {
        f.defending = true;
        state.log.push({ round: state.round, actorId: f.id, kind: "defend", text: `${f.name} braces for the next hit.` });
      } else {
        const atk = def.attacks.find((a) => a.id === choice.attackId)!;
        const targets = atk.area ? state.fighters.filter((p) => p.side === "player" && alive(p)) : state.fighters.filter((p) => p.id === choice.targetId);
        for (const t of targets) strike(state, f, t, atk.dice, atk.scaling, `hits with ${atk.name},`, catalog, rng, atk.area);
      }
    }
    endTurn(state, catalog, rng);
  }
}
