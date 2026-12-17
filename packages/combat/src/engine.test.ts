import { describe, expect, it } from "vitest";
import { ALIENS, COMBAT, ENEMIES, ITEMS } from "@omnitrix/content";
import { scriptedRng, seededRng, type Rng } from "@omnitrix/dice";
import { act, armourClass, createEncounter, current, skipTurn } from "./engine";
import type { Catalog, CombatState, PlayerInit } from "./types";

/** Scripted dice, then natural 1s (misses) once the script runs out. */
const script = (...values: number[]): Rng => {
  const r = scriptedRng(values);
  let used = 0;
  return (sides) => (used++ < values.length ? r(sides) : 1);
};

const catalog: Catalog = {
  rules: COMBAT,
  aliens: new Map(ALIENS.map((a) => [a.id, a])),
  items: new Map(ITEMS.map((i) => [i.id, i])),
  enemies: new Map(ENEMIES.map((e) => [e.id, e])),
};

const ben = (over: Partial<PlayerInit> = {}): PlayerInit => ({
  characterId: "c1", name: "Ben", level: 1, hp: 50, maxHp: 50, energy: 90, maxEnergy: 90,
  stats: { strength: 6, agility: 8, intelligence: 6, defence: 6, luck: 4 },
  form: null, aliens: [{ alienId: "heatblast", level: 1 }, { alienId: "xlr8", level: 1 }],
  items: [{ itemId: "med-kit", quantity: 1 }], ...over,
});

/** Initiative: player rolls 20, thug rolls 1, so the player acts first. */
const start = (extra: number[] = [], enemies = ["street-thug"]) =>
  createEncounter(catalog, [ben()], enemies, script(20, ...enemies.map(() => 1), ...extra));

describe("initiative and turns", () => {
  it("orders fighters by initiative and waits for the player", () => {
    const s = start();
    expect(s.order).toEqual(["p1", "e1"]);
    expect(current(s)?.id).toBe("p1");
    expect(s.log.filter((e) => e.kind === "initiative")).toHaveLength(2);
  });

  it("runs enemy turns automatically when they win initiative", () => {
    // Thug 20 initiative, player 1; thug attacks: to-hit 20 (crit), damage 3+3.
    const s = createEncounter(catalog, [ben()], ["street-thug"], script(1, 20, 20, 3, 3));
    expect(current(s)?.id).toBe("p1");
    expect(s.fighters[0]!.hp).toBe(50 - (6 + 1));
  });

  it("rejects actions out of turn or against invalid targets", () => {
    const s = start();
    expect(act(s, "e1", { type: "defend" }, seededRng(1), catalog)).toMatchObject({ ok: false });
    expect(act(s, "p1", { type: "attack", targetId: "p1" }, seededRng(1), catalog)).toMatchObject({ ok: false, error: "Choose a valid enemy target." });
  });
});

describe("attacks", () => {
  it("hits when the roll meets armour class and applies damage", () => {
    // Player to-hit 15 (+1 str) vs thug AC 10; damage 1d4 = 4 (+1). Then thug: miss on nat 1.
    const r = act(start([15, 4, 1]), "p1", { type: "attack", targetId: "e1" }, script(15, 4, 1), catalog);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.fighters[1]!.hp).toBe(14 - 5);
    expect(r.events.some((e) => e.kind === "attack" && e.damage === 5)).toBe(true);
  });

  it("misses on a natural 1 and doubles damage dice on a natural 20", () => {
    const miss = act(start(), "p1", { type: "attack", targetId: "e1" }, script(1, 1), catalog);
    expect(miss.ok && miss.state.fighters[1]!.hp).toBe(14);
    const crit = act(start(), "p1", { type: "attack", targetId: "e1" }, script(20, 2, 3, 1), catalog);
    expect(crit.ok && crit.state.fighters[1]!.hp).toBe(14 - (2 + 3 + 1));
  });

  it("adds the defend bonus to armour class", () => {
    const s = start();
    const r = act(s, "p1", { type: "defend" }, script(1), catalog);
    expect(r.ok).toBe(true);
    const me = s.fighters[0]!;
    expect(armourClass({ ...me, defending: true }, catalog)).toBe(armourClass(me, catalog) + COMBAT.defendBonus);
  });
});

describe("transformations and abilities", () => {
  it("transforms, swaps stats and unlocks abilities", () => {
    const r = act(start(), "p1", { type: "transform", alienId: "heatblast" }, script(1), catalog);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const me = r.state.fighters[0]!;
    expect(me.form?.alienId).toBe("heatblast");
    expect(me.energy).toBeLessThan(90);
  });

  it("refuses locked DNA and abilities from human form", () => {
    expect(act(start(), "p1", { type: "transform", alienId: "four-arms" }, seededRng(1), catalog)).toMatchObject({ ok: false });
    expect(act(start(), "p1", { type: "ability", abilityId: "fireball", targetId: "e1" }, seededRng(1), catalog)).toMatchObject({ ok: false });
  });

  it("spends energy and sets a cooldown when using an ability", () => {
    let s = act(start(), "p1", { type: "transform", alienId: "heatblast" }, script(1), catalog);
    if (!s.ok) throw new Error(s.error);
    const energy = s.state.fighters[0]!.energy;
    const r = act(s.state, "p1", { type: "ability", abilityId: "flame-shield" }, script(4, 1), catalog);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.fighters[0]!.cooldowns["flame-shield"]).toBeGreaterThan(0);
    expect(r.state.fighters[0]!.energy).toBeLessThan(energy);
    expect(act(r.state, "p1", { type: "ability", abilityId: "flame-shield" }, seededRng(1), catalog)).toMatchObject({ ok: false });
  });

  it("times the Omnitrix out after the alien's max rounds", () => {
    const rng = seededRng(3);
    let s: CombatState = createEncounter(catalog, [ben({ hp: 999, maxHp: 999, energy: 999, maxEnergy: 999 })], ["drone"], script(20, 1));
    const r = act(s, "p1", { type: "transform", alienId: "xlr8" }, rng, catalog);
    if (!r.ok) throw new Error(r.error);
    s = r.state;
    for (let i = 0; i < 12 && s.status === "active" && s.fighters[0]!.form; i++) {
      const n = act(s, "p1", { type: "defend" }, rng, catalog);
      if (!n.ok) throw new Error(n.error);
      s = n.state;
    }
    expect(s.fighters[0]!.form).toBeNull();
    expect(s.log.some((e) => e.kind === "timeout")).toBe(true);
  });
});

describe("items and escape", () => {
  it("heals with a consumable and uses it up", () => {
    const s = start();
    s.fighters[0]!.hp = 10;
    const r = act(s, "p1", { type: "item", itemId: "med-kit" }, script(1), catalog);
    expect(r.ok && r.state.fighters[0]!.hp).toBe(35);
    expect(r.ok && r.state.fighters[0]!.items[0]!.quantity).toBe(0);
    if (r.ok) expect(act(r.state, "p1", { type: "item", itemId: "med-kit" }, seededRng(1), catalog)).toMatchObject({ ok: false });
  });

  it("ends the fight as fled when the only player escapes", () => {
    const r = act(start(), "p1", { type: "escape" }, script(20), catalog);
    expect(r.ok && r.state.status).toBe("fled");
  });
});

describe("enemy AI", () => {
  it("cowardly enemies flee when badly hurt, giving no xp for them", () => {
    const s = start();
    s.fighters[1]!.hp = 3;
    const r = act(s, "p1", { type: "defend" }, seededRng(1), catalog);
    expect(r.ok && r.state.fighters[1]!.fled).toBe(true);
    expect(r.ok && r.state.status).toBe("victory");
    expect(r.ok && r.state.rewards?.xp).toBe(0);
  });

  it("weakest-targeting enemies pick the player with the lowest HP", () => {
    const players = [ben({ characterId: "a", name: "Ben" }), ben({ characterId: "b", name: "Gwen", hp: 5 })];
    const s = createEncounter(catalog, players, ["mutant-hound"], script(20, 19, 1));
    const r1 = act(s, "p1", { type: "defend" }, script(2, 1, 1), catalog);
    if (!r1.ok) throw new Error(r1.error);
    const r2 = act(r1.state, "p2", { type: "defend" }, script(1, 1), catalog);
    if (!r2.ok) throw new Error(r2.error);
    const attack = r2.events.find((e) => e.kind === "attack" && e.actorId === "e1");
    expect(attack?.targetId).toBe("p2");
  });
});

/** A simple scripted player: transform once, then attack the first standing enemy. */
function autoplay(seed: number, enemies: string[]): CombatState {
  const rng: Rng = seededRng(seed);
  let s = createEncounter(catalog, [ben()], enemies, rng);
  for (let i = 0; i < 500 && s.status === "active"; i++) {
    const me = s.fighters[0]!;
    const target = s.fighters.find((f) => f.side === "enemy" && f.hp > 0 && !f.fled)!;
    const action = !me.form && me.energy >= 30 ? { type: "transform" as const, alienId: "heatblast" } : { type: "attack" as const, targetId: target.id };
    const r = act(s, "p1", action, rng, catalog);
    if (!r.ok) throw new Error(`seed ${seed}: ${r.error}`);
    s = r.state;
  }
  return s;
}

describe("full encounters", () => {
  it("always resolves, keeps HP in range and is deterministic per seed", () => {
    const outcomes = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) {
      const enemies = ENEMIES.map((e) => e.id).slice(0, 1 + (seed % 3));
      const a = autoplay(seed, enemies), b = autoplay(seed, enemies);
      expect(a.status).not.toBe("active");
      expect(a).toEqual(b);
      for (const f of a.fighters) expect(f.hp).toBeGreaterThanOrEqual(0);
      outcomes.add(a.status);
    }
    expect(outcomes.has("victory")).toBe(true);
  });

  it("awards xp for defeated enemies on victory", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const s = autoplay(seed, ["drone"]);
      if (s.status === "victory") { expect(s.rewards?.xp).toBe(25); return; }
    }
    throw new Error("no victory in 50 seeds");
  });

  it("lets the GM skip a player's turn", () => {
    const players = [ben({ characterId: "a", name: "Ben" }), ben({ characterId: "b", name: "Gwen" })];
    const s = createEncounter(catalog, players, ["mutant-hound"], script(20, 19, 1));
    expect(current(s)?.id).toBe("p1");
    const r = skipTurn(s, script(1, 1), catalog);
    if (!r.ok) throw new Error(r.error);
    expect(current(r.state)?.id).toBe("p2");
    expect(r.events[0]?.text).toBe("The Game Master skips Ben's turn.");
    expect(act(r.state, "p1", { type: "defend" }, script(1), catalog)).toMatchObject({ ok: false });
  });
});
