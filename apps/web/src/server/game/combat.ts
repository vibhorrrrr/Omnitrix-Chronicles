import type { PrismaClient } from "@omnitrix/database";
import { ALIENS, COMBAT, ENCOUNTERS, ENEMIES, ITEMS, RULES, getEncounter, getItem } from "@omnitrix/content";
import { act, createEncounter, type Action, type Catalog, type CombatState, type Fighter, type PlayerInit } from "@omnitrix/combat";
import { cryptoRng, type Rng } from "@omnitrix/dice";
import { addStats, levelForXp, maxEnergy, maxHp, type Item, type StatBlock } from "@omnitrix/shared-types";
import { addItem, type Result } from "./characters";

// Server authority for combat. Dice come from a CSPRNG on the server; the
// engine is pure, so every action is validated against stored state and the
// whole fight is persisted after each turn.

export const CATALOG: Catalog = {
  rules: COMBAT,
  aliens: new Map(ALIENS.map((a) => [a.id, a])),
  items: new Map(ITEMS.map((i) => [i.id, i])),
  enemies: new Map(ENEMIES.map((e) => [e.id, e])),
};

const fail = <T>(code: string, message: string): Result<T> => ({ ok: false, code: code as never, message });

export function availableEncounters(level: number) {
  return ENCOUNTERS.map((e) => ({ ...e, locked: level < e.minLevel }));
}

type CharacterWithGear = Awaited<ReturnType<PrismaClient["character"]["findFirstOrThrow"]>> & {
  aliens: { alienId: string; level: number }[];
  items: { itemId: string; quantity: number; equipped: boolean }[];
};

/** Turns a stored character into a combat fighter (equipment bonuses applied). */
export function playerInit(c: CharacterWithGear): PlayerInit {
  const human: StatBlock = { strength: c.strength, agility: c.agility, intelligence: c.intelligence, defence: c.defence, luck: c.luck };
  const equipped = c.items.filter((i) => i.equipped).map((i) => getItem(i.itemId)).filter((x): x is Item => Boolean(x));
  const stats = equipped.reduce((s, it) => addStats(s, it.bonus ?? {}), human);
  const form = c.activeAlienId ? { alienId: c.activeAlienId, level: c.aliens.find((a) => a.alienId === c.activeAlienId)?.level ?? 1 } : null;
  return {
    characterId: c.id, name: c.name, level: c.level, hp: c.hp, maxHp: maxHp(RULES, c.level, human), energy: c.energy, maxEnergy: maxEnergy(RULES, c.level, human),
    stats, form, aliens: c.aliens.map((a) => ({ alienId: a.alienId, level: a.level })),
    items: c.items.filter((i) => getItem(i.itemId)?.kind === "consumable").map((i) => ({ itemId: i.itemId, quantity: i.quantity })),
  };
}

export async function activeEncounter(prisma: PrismaClient, userId: string, characterId: string) {
  return prisma.encounter.findFirst({ where: { characterId, status: "active", character: { userId } }, orderBy: { createdAt: "desc" } });
}

export async function startEncounter(prisma: PrismaClient, userId: string, characterId: string, encounterId: string, rng: Rng = cryptoRng): Promise<Result<{ id: string }>> {
  const def = getEncounter(encounterId);
  const c = await prisma.character.findFirst({ where: { id: characterId, userId }, include: { aliens: true, items: true } });
  if (!def || !c) return fail("NOT_FOUND", "Not found.");
  if (c.level < def.minLevel) return fail("LEVEL", `Reach level ${def.minLevel} for this encounter.`);
  if (c.hp <= 0) return fail("VALIDATION", "Your character needs to heal first.");
  if (await activeEncounter(prisma, userId, characterId)) return fail("ALREADY", "Finish your current fight first.");

  const state = createEncounter(CATALOG, [playerInit(c)], def.enemies.flatMap((e) => Array(e.count).fill(e.enemyId) as string[]), rng);

  const row = await prisma.encounter.create({ data: { characterId: c.id, encounterId: def.id, state: state as object, status: state.status } });
  if (state.status !== "active") await settle(prisma, row.id, state);
  return { ok: true, value: { id: row.id } };
}

export async function getEncounterView(prisma: PrismaClient, userId: string, id: string) {
  const row = await prisma.encounter.findFirst({ where: { id, character: { userId } } });
  return row ? { id: row.id, encounterId: row.encounterId, characterId: row.characterId, status: row.status, state: row.state as unknown as CombatState } : null;
}

export async function takeAction(prisma: PrismaClient, userId: string, id: string, action: Action, rng: Rng = cryptoRng): Promise<Result<{ status: string }>> {
  const row = await prisma.encounter.findFirst({ where: { id, character: { userId } } });
  if (!row) return fail("NOT_FOUND", "Encounter not found.");
  if (row.status !== "active") return fail("VALIDATION", "This encounter is over.");
  const state = row.state as unknown as CombatState;
  const player = state.fighters.find((f) => f.side === "player" && f.refId === row.characterId);
  if (!player) return fail("NOT_FOUND", "You are not in this fight.");
  const r = act(state, player.id, action, rng, CATALOG);
  if (!r.ok) return fail("VALIDATION", r.error);
  // Optimistic concurrency: only save if nobody else moved the fight on.
  const saved = await prisma.encounter.updateMany({ where: { id, updatedAt: row.updatedAt, status: "active" }, data: { state: r.state as object, status: r.state.status } });
  if (saved.count !== 1) return fail("VALIDATION", "The fight changed; reload and try again.");
  if (r.state.status !== "active") await settle(prisma, id, r.state);
  return { ok: true, value: { status: r.state.status } };
}

/** Applies the outcome to the character exactly once. */
async function settle(prisma: PrismaClient, id: string, state: CombatState) {
  const claim = await prisma.encounter.updateMany({ where: { id, rewardsApplied: false }, data: { rewardsApplied: true } });
  if (claim.count !== 1) return;
  const row = await prisma.encounter.findUniqueOrThrow({ where: { id } });
  const me = state.fighters.find((f) => f.side === "player" && f.refId === row.characterId)!;
  await writeBack(prisma, me, state.rewards?.xp ?? 0, state.rewards?.loot ?? []);
}

/**
 * Writes a fighter's end-of-fight state back to its character: HP (at least 1),
 * energy, form, used consumables, plus any XP (with level-ups) and loot.
 */
export async function writeBack(prisma: PrismaClient, fighter: Fighter, xpGain: number, loot: { itemId: string; quantity: number }[]) {
  const c = await prisma.character.findUnique({ where: { id: fighter.refId }, include: { items: true } });
  if (!c) return;
  const xp = c.xp + xpGain;
  await prisma.$transaction([
    prisma.character.update({
      where: { id: c.id },
      data: { hp: Math.max(1, fighter.hp), energy: fighter.energy, xp, level: levelForXp(RULES, xp), activeAlienId: fighter.form?.alienId ?? null, formRounds: 0 },
    }),
    // Consumables used during the fight.
    ...c.items.flatMap((inv) => {
      const left = fighter.items.find((i) => i.itemId === inv.itemId);
      if (!left || left.quantity === inv.quantity) return [];
      return left.quantity <= 0 ? [prisma.inventoryItem.delete({ where: { id: inv.id } })] : [prisma.inventoryItem.update({ where: { id: inv.id }, data: { quantity: left.quantity } })];
    }),
  ]);
  for (const l of loot) await addItem(prisma, c.id, l.itemId, l.quantity);
}
