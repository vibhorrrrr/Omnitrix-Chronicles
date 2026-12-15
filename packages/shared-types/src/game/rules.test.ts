import { describe, expect, it } from "vitest";
import { addStats, alienStats, canTransform, effectiveStats, levelForXp, maxEnergy, maxHp, unlockable, validateCreation, xpToNext } from "./rules";
import type { Alien, CharacterRules, Item, StatBlock } from "./schemas";

const rules: CharacterRules = {
  baseStats: { strength: 4, agility: 4, intelligence: 4, defence: 4, luck: 4 },
  pointBuy: { pool: 10, maxPerStat: 5 },
  hp: { base: 40, perLevel: 8, perDefence: 2 },
  energy: { base: 60, perLevel: 5, perIntelligence: 3 },
  xpCurve: [100, 250, 450],
  maxLevel: 4,
  startingAliens: 2,
  inventorySlots: 20,
};

const alien = (id: string, over: Partial<Alien> = {}): Alien => ({
  id, name: id, species: "x", homeworld: "y", category: "fire", role: "damage", description: "A test alien used in unit tests.", colour: "#ffffff",
  stats: { strength: 6, agility: 6, intelligence: 5, defence: 4, luck: 5 },
  energy: { transform: 20, perRound: 4 },
  abilities: [], weaknesses: ["water"],
  restrictions: { minCharacterLevel: 1, maxRounds: 10 },
  unlock: { characterLevel: 1, starter: true },
  upgrades: [{ level: 2, xp: 100, bonus: { intelligence: 1 } }, { level: 3, xp: 300, bonus: { strength: 2 } }],
  ...over,
});

const alloc = (s: Partial<StatBlock>): StatBlock => ({ strength: 0, agility: 0, intelligence: 0, defence: 0, luck: 0, ...s });

describe("levels", () => {
  it("maps xp to levels and caps at max", () => {
    expect(levelForXp(rules, 0)).toBe(1);
    expect(levelForXp(rules, 100)).toBe(2);
    expect(levelForXp(rules, 449)).toBe(3);
    expect(levelForXp(rules, 99999)).toBe(4);
  });
  it("reports progress to the next level", () => {
    expect(xpToNext(rules, 150)).toEqual({ needed: 100, into: 50, span: 150 });
    expect(xpToNext(rules, 99999)).toBeNull();
  });
  it("derives hp and energy from level and stats", () => {
    const s = addStats(rules.baseStats, { defence: 3, intelligence: 2 });
    expect(maxHp(rules, 2, s)).toBe(40 + 8 + 2 * 7);
    expect(maxEnergy(rules, 1, s)).toBe(60 + 3 * 6);
  });
});

describe("character creation", () => {
  const aliens = [alien("a"), alien("b"), alien("c", { unlock: { characterLevel: 2, starter: false } })];
  const input = { name: "Ben", avatar: "ben" as const, allocation: alloc({ strength: 5, agility: 5 }), starterAlienIds: ["a", "b"] };

  it("accepts a valid build", () => expect(validateCreation(rules, aliens, input)).toEqual([]));
  it("requires spending exactly the pool", () => {
    expect(validateCreation(rules, aliens, { ...input, allocation: alloc({ strength: 5 }) })[0]?.field).toBe("allocation");
  });
  it("enforces the per-stat cap", () => {
    expect(validateCreation(rules, aliens, { ...input, allocation: alloc({ strength: 6, agility: 4 }) }).map((i) => i.field)).toContain("strength");
  });
  it("rejects non-starter, unknown and duplicate aliens", () => {
    expect(validateCreation(rules, aliens, { ...input, starterAlienIds: ["a", "c"] })).not.toEqual([]);
    expect(validateCreation(rules, aliens, { ...input, starterAlienIds: ["a", "zzz"] })).not.toEqual([]);
    expect(validateCreation(rules, aliens, { ...input, starterAlienIds: ["a", "a"] })).not.toEqual([]);
  });
});

describe("transformations", () => {
  const heat = alien("heatblast");
  const state = { characterLevel: 1, energy: 50, unlocked: true, activeAlienId: null };

  it("spends energy to transform", () => expect(canTransform(heat, state)).toEqual({ ok: true, energyAfter: 30 }));
  it("blocks locked, already-active, under-level and low-energy transforms", () => {
    expect(canTransform(heat, { ...state, unlocked: false })).toEqual({ ok: false, reason: "LOCKED" });
    expect(canTransform(heat, { ...state, activeAlienId: "heatblast" })).toEqual({ ok: false, reason: "ALREADY" });
    expect(canTransform(alien("d", { restrictions: { minCharacterLevel: 3, maxRounds: 5 } }), state)).toEqual({ ok: false, reason: "LEVEL" });
    expect(canTransform(heat, { ...state, energy: 19 })).toEqual({ ok: false, reason: "ENERGY" });
  });
  it("applies upgrades up to the alien's level", () => {
    expect(alienStats(heat, 1).intelligence).toBe(5);
    expect(alienStats(heat, 3)).toMatchObject({ intelligence: 6, strength: 8 });
  });
  it("replaces human stats while transformed and keeps equipment bonuses", () => {
    const vest = { id: "v", name: "Vest", description: "A test vest item.", kind: "equipment", stackable: false, maxStack: 1, bonus: { defence: 2 }, rarity: "rare" } as Item;
    expect(effectiveStats(rules.baseStats, [vest], null).defence).toBe(6);
    expect(effectiveStats(rules.baseStats, [vest], { alien: heat, level: 1 })).toMatchObject({ strength: 6, defence: 6 });
  });
  it("lists aliens that became unlockable", () => {
    const all = [alien("a"), alien("c", { unlock: { characterLevel: 2, starter: false } })];
    expect(unlockable(all, 1, new Set(["a"]))).toEqual([]);
    expect(unlockable(all, 2, new Set(["a"])).map((a) => a.id)).toEqual(["c"]);
  });
});
