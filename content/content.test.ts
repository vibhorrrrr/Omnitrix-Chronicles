import { describe, expect, it } from "vitest";
import { ALIENS, CAMPAIGNS, ENCOUNTERS, ENEMIES, ITEMS, RULES, STARTER_ALIENS, getAlien, getEnemy, getItem, parseCampaign } from "./index";
import { alienSchema } from "@omnitrix/shared-types";

describe("game content", () => {
  it("loads and validates every file", () => {
    expect(ALIENS).toHaveLength(4);
    expect(ITEMS.length).toBeGreaterThan(0);
    expect(RULES.maxLevel).toBeGreaterThan(1);
  });

  it("has unique ids", () => {
    expect(new Set(ALIENS.map((a) => a.id)).size).toBe(ALIENS.length);
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(ITEMS.length);
    for (const a of ALIENS) expect(new Set(a.abilities.map((x) => x.id)).size).toBe(a.abilities.length);
  });

  it("gives every alien a distinct role and 2-3 starting abilities", () => {
    expect(new Set(ALIENS.map((a) => a.role)).size).toBe(ALIENS.length);
    for (const a of ALIENS) expect(a.abilities.filter((x) => x.unlockLevel === 1).length).toBeGreaterThanOrEqual(2);
  });

  it("offers enough starters for character creation", () => {
    expect(STARTER_ALIENS.length).toBeGreaterThanOrEqual(RULES.startingAliens);
  });

  it("keeps upgrade levels increasing and xp costs rising", () => {
    for (const a of ALIENS) {
      const lv = a.upgrades.map((u) => u.level), xp = a.upgrades.map((u) => u.xp);
      expect(lv).toEqual([...lv].sort((x, y) => x - y));
      expect(xp).toEqual([...xp].sort((x, y) => x - y));
    }
  });

  it("rejects malformed alien data", () => {
    const bad = { ...getAlien("heatblast"), abilities: [] };
    expect(alienSchema.safeParse(bad).success).toBe(false);
  });

  it("references only existing enemies and items", () => {
    for (const e of ENCOUNTERS) for (const x of e.enemies) expect(getEnemy(x.enemyId)).not.toBeNull();
    for (const e of ENEMIES) for (const l of e.loot) expect(getItem(l.itemId)).not.toBeNull();
  });

  it("ships a valid demo campaign", () => {
    const demo = CAMPAIGNS.find((c) => c.id === "rust-bucket-summer");
    expect(demo?.quests.filter((q) => q.active)).toHaveLength(1);
    expect(demo?.encounters.length).toBeGreaterThanOrEqual(3);
  });

  it("rejects campaigns with broken references", () => {
    const base = { id: "x", name: "Broken", description: "", intro: [], npcs: [], encounters: [] };
    const quest = { key: "a", title: "Quest", description: "", objectives: ["Do it"], rewardXp: 0 };
    expect(() => parseCampaign({ ...base, quests: [{ ...quest, prerequisites: ["missing"] }] })).toThrow(/requires "missing"/);
    expect(() => parseCampaign({ ...base, quests: [{ ...quest, rewardItems: [{ itemId: "nope", quantity: 1 }] }] })).toThrow(/unknown item/);
    expect(() => parseCampaign({ ...base, quests: [], encounters: [{ name: "Ghosts", enemies: [{ enemyId: "ghost", count: 1 }] }] })).toThrow(/unknown enemy/);
  });
});
