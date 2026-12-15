// Pure game rules shared by the client (live previews) and the server (the
// only authority). Nothing here touches the database.

import { STAT_KEYS, type Alien, type CharacterCreateInput, type CharacterRules, type Item, type StatBlock } from "./schemas";

export type Issue = { field: string; message: string };

export const addStats = (a: StatBlock, b: Partial<StatBlock>): StatBlock =>
  Object.fromEntries(STAT_KEYS.map((k) => [k, a[k] + (b[k] ?? 0)])) as StatBlock;

export const pointsSpent = (allocation: StatBlock) => STAT_KEYS.reduce((s, k) => s + allocation[k], 0);

/** Level reached for a given total XP. */
export function levelForXp(rules: CharacterRules, xp: number): number {
  let level = 1;
  for (const need of rules.xpCurve) {
    if (xp >= need && level < rules.maxLevel) level++;
    else break;
  }
  return level;
}

/** XP needed for the next level, or null at the cap. */
export function xpToNext(rules: CharacterRules, xp: number): { needed: number; into: number; span: number } | null {
  const level = levelForXp(rules, xp);
  if (level >= rules.maxLevel || level - 1 >= rules.xpCurve.length) return null;
  const prev = level === 1 ? 0 : rules.xpCurve[level - 2]!;
  const next = rules.xpCurve[level - 1]!;
  return { needed: next - xp, into: xp - prev, span: next - prev };
}

export function maxHp(rules: CharacterRules, level: number, stats: StatBlock): number {
  return rules.hp.base + rules.hp.perLevel * (level - 1) + rules.hp.perDefence * stats.defence;
}

export function maxEnergy(rules: CharacterRules, level: number, stats: StatBlock): number {
  return rules.energy.base + rules.energy.perLevel * (level - 1) + rules.energy.perIntelligence * stats.intelligence;
}

/** Validates a creation request against the rules and the alien roster. */
export function validateCreation(rules: CharacterRules, aliens: Alien[], input: CharacterCreateInput): Issue[] {
  const issues: Issue[] = [];
  const spent = pointsSpent(input.allocation);
  if (spent !== rules.pointBuy.pool) issues.push({ field: "allocation", message: `Spend exactly ${rules.pointBuy.pool} points (you spent ${spent})` });
  for (const k of STAT_KEYS) {
    if (input.allocation[k] > rules.pointBuy.maxPerStat) issues.push({ field: k, message: `At most ${rules.pointBuy.maxPerStat} points in ${k}` });
  }
  const ids = new Set(input.starterAlienIds);
  if (ids.size !== input.starterAlienIds.length) issues.push({ field: "starterAlienIds", message: "Pick each alien only once" });
  if (ids.size !== rules.startingAliens) issues.push({ field: "starterAlienIds", message: `Pick exactly ${rules.startingAliens} starter aliens` });
  for (const id of ids) {
    const alien = aliens.find((a) => a.id === id);
    if (!alien) issues.push({ field: "starterAlienIds", message: `Unknown alien "${id}"` });
    else if (!alien.unlock.starter) issues.push({ field: "starterAlienIds", message: `${alien.name} is not a starter alien` });
  }
  return issues;
}

/** Alien stats after persistent upgrades. */
export function alienStats(alien: Alien, alienLevel: number): StatBlock {
  return alien.upgrades.filter((u) => u.level <= alienLevel).reduce((s, u) => addStats(s, u.bonus), alien.stats);
}

/**
 * Effective stats: the alien's (upgraded) stats replace the human's while
 * transformed; equipment bonuses apply in either form.
 */
export function effectiveStats(human: StatBlock, equipped: Item[], form: { alien: Alien; level: number } | null): StatBlock {
  const base = form ? alienStats(form.alien, form.level) : human;
  return equipped.reduce((s, item) => addStats(s, item.bonus ?? {}), base);
}

export type TransformCheck =
  | { ok: true; energyAfter: number }
  | { ok: false; reason: "LOCKED" | "LEVEL" | "ENERGY" | "ALREADY" };

export function canTransform(
  alien: Alien,
  state: { characterLevel: number; energy: number; unlocked: boolean; activeAlienId: string | null },
): TransformCheck {
  if (!state.unlocked) return { ok: false, reason: "LOCKED" };
  if (state.activeAlienId === alien.id) return { ok: false, reason: "ALREADY" };
  if (state.characterLevel < alien.restrictions.minCharacterLevel) return { ok: false, reason: "LEVEL" };
  if (state.energy < alien.energy.transform) return { ok: false, reason: "ENERGY" };
  return { ok: true, energyAfter: state.energy - alien.energy.transform };
}

/** Aliens that a character at this level may unlock but has not yet. */
export function unlockable(aliens: Alien[], characterLevel: number, owned: Set<string>): Alien[] {
  return aliens.filter((a) => !owned.has(a.id) && a.unlock.characterLevel <= characterLevel);
}
