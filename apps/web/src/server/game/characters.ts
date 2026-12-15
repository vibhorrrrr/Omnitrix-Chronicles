import { Prisma, type Character, type PrismaClient } from "@omnitrix/database";
import { ALIENS, ITEMS, RULES, getAlien, getItem } from "@omnitrix/content";
import {
  STAT_KEYS,
  addStats,
  alienStats,
  canTransform,
  characterCreateSchema,
  effectiveStats,
  maxEnergy,
  maxHp,
  unlockable,
  validateCreation,
  xpToNext,
  type Alien,
  type Item,
  type StatBlock,
} from "@omnitrix/shared-types";

// Server-side authority for characters. Every mutation re-reads state from the
// database, re-validates against the content rules and checks ownership, so
// nothing the client sends is trusted.

export const MAX_CHARACTERS_PER_USER = 5;

export type GameError =
  | "VALIDATION"
  | "NOT_FOUND"
  | "NAME_TAKEN"
  | "LIMIT"
  | "LOCKED"
  | "LEVEL"
  | "ENERGY"
  | "ALREADY"
  | "NOT_TRANSFORMED"
  | "INVENTORY_FULL"
  | "NOT_USABLE";

export type Result<T> = { ok: true; value: T } | { ok: false; code: GameError; message: string; fieldErrors?: Record<string, string[]> };

const fail = <T>(code: GameError, message: string, fieldErrors?: Record<string, string[]>): Result<T> => ({ ok: false, code, message, fieldErrors });

const humanStats = (c: Character): StatBlock => ({ strength: c.strength, agility: c.agility, intelligence: c.intelligence, defence: c.defence, luck: c.luck });

async function owned(prisma: PrismaClient, userId: string, characterId: string) {
  return prisma.character.findFirst({ where: { id: characterId, userId }, include: { aliens: true, items: true } });
}

export async function createCharacter(prisma: PrismaClient, userId: string, raw: unknown): Promise<Result<{ id: string }>> {
  const parsed = characterCreateSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) (fieldErrors[String(issue.path[0] ?? "form")] ??= []).push(issue.message);
    return fail("VALIDATION", "Check the highlighted fields.", fieldErrors);
  }
  const input = parsed.data;
  const issues = validateCreation(RULES, ALIENS, input);
  if (issues.length) {
    const fieldErrors: Record<string, string[]> = {};
    for (const i of issues) (fieldErrors[i.field] ??= []).push(i.message);
    return fail("VALIDATION", issues[0]!.message, fieldErrors);
  }
  if ((await prisma.character.count({ where: { userId } })) >= MAX_CHARACTERS_PER_USER) {
    return fail("LIMIT", `You can have at most ${MAX_CHARACTERS_PER_USER} characters.`);
  }

  const stats = addStats(RULES.baseStats, input.allocation);
  try {
    const character = await prisma.character.create({
      data: {
        userId,
        name: input.name,
        avatar: input.avatar,
        ...stats,
        hp: maxHp(RULES, 1, stats),
        energy: maxEnergy(RULES, 1, stats),
        aliens: { create: input.starterAlienIds.map((alienId) => ({ alienId })) },
        items: { create: [{ itemId: "energy-cell", quantity: 2 }, { itemId: "med-kit", quantity: 2 }] },
      },
    });
    return { ok: true, value: { id: character.id } };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return fail("NAME_TAKEN", "You already have a character with this name.", { name: ["You already have a character with this name"] });
    }
    throw err;
  }
}

export async function listCharacters(prisma: PrismaClient, userId: string) {
  const rows = await prisma.character.findMany({ where: { userId }, orderBy: { createdAt: "asc" }, include: { aliens: true } });
  return rows.map((c) => ({
    id: c.id, name: c.name, avatar: c.avatar, level: c.level,
    activeAlien: c.activeAlienId ? getAlien(c.activeAlienId)?.name ?? null : null,
    aliens: c.aliens.length,
  }));
}

export type CharacterSheet = NonNullable<Awaited<ReturnType<typeof getCharacterSheet>>>;

/** Everything the character sheet needs, derived from stored state plus content. */
export async function getCharacterSheet(prisma: PrismaClient, userId: string, characterId: string) {
  const c = await owned(prisma, userId, characterId);
  if (!c) return null;
  const human = humanStats(c);
  const equipped = c.items.filter((i) => i.equipped).map((i) => getItem(i.itemId)).filter((x): x is Item => Boolean(x));
  const active = c.activeAlienId ? getAlien(c.activeAlienId) : null;
  const activeLevel = c.aliens.find((a) => a.alienId === c.activeAlienId)?.level ?? 1;
  const ownedIds = new Set(c.aliens.map((a) => a.alienId));

  return {
    id: c.id, name: c.name, avatar: c.avatar, level: c.level, xp: c.xp, progress: xpToNext(RULES, c.xp),
    hp: c.hp, maxHp: maxHp(RULES, c.level, human),
    energy: c.energy, maxEnergy: maxEnergy(RULES, c.level, human),
    human,
    effective: effectiveStats(human, equipped, active ? { alien: active, level: activeLevel } : null),
    form: active ? { alien: active, level: activeLevel, roundsLeft: active.restrictions.maxRounds - c.formRounds } : null,
    aliens: ALIENS.map((alien) => {
      const row = c.aliens.find((a) => a.alienId === alien.id);
      const check = canTransform(alien, { characterLevel: c.level, energy: c.energy, unlocked: Boolean(row), activeAlienId: c.activeAlienId });
      return {
        alien, unlocked: Boolean(row), level: row?.level ?? 0, xp: row?.xp ?? 0,
        stats: alienStats(alien, row?.level ?? 1),
        active: c.activeAlienId === alien.id,
        canTransform: check.ok, blockedBy: check.ok ? null : check.reason,
      };
    }),
    unlockable: unlockable(ALIENS, c.level, ownedIds).map((a) => a.id),
    inventory: c.items.flatMap((row) => {
      const item = getItem(row.itemId);
      return item ? [{ id: row.id, item, quantity: row.quantity, equipped: row.equipped }] : [];
    }),
    slots: { used: c.items.length, max: RULES.inventorySlots },
  };
}

const MESSAGES = {
  LOCKED: "You have not unlocked this alien's DNA yet.",
  LEVEL: "Your character's level is too low for this alien.",
  ENERGY: "Not enough Omnitrix energy to transform.",
  ALREADY: "You are already in this form.",
} as const;

/**
 * Transform into an alien. The read-check-write runs in a transaction with a
 * conditional update on energy, so two rapid requests cannot both spend it.
 */
export async function transform(prisma: PrismaClient, userId: string, characterId: string, alienId: string): Promise<Result<{ energy: number }>> {
  const alien = getAlien(alienId);
  if (!alien) return fail("NOT_FOUND", "Unknown alien.");
  return prisma.$transaction(async (tx) => {
    const c = await tx.character.findFirst({ where: { id: characterId, userId }, include: { aliens: { where: { alienId } } } });
    if (!c) return fail<{ energy: number }>("NOT_FOUND", "Character not found.");
    const check = canTransform(alien, { characterLevel: c.level, energy: c.energy, unlocked: c.aliens.length > 0, activeAlienId: c.activeAlienId });
    if (!check.ok) return fail<{ energy: number }>(check.reason, MESSAGES[check.reason]);
    const updated = await tx.character.updateMany({
      where: { id: c.id, energy: { gte: alien.energy.transform } },
      data: { energy: { decrement: alien.energy.transform }, activeAlienId: alien.id, formRounds: 0 },
    });
    if (updated.count !== 1) return fail<{ energy: number }>("ENERGY", MESSAGES.ENERGY);
    return { ok: true as const, value: { energy: check.energyAfter } };
  });
}

/** Return to human form. Free, always allowed while transformed. */
export async function revert(prisma: PrismaClient, userId: string, characterId: string): Promise<Result<null>> {
  const updated = await prisma.character.updateMany({
    where: { id: characterId, userId, activeAlienId: { not: null } },
    data: { activeAlienId: null, formRounds: 0 },
  });
  if (updated.count === 1) return { ok: true, value: null };
  return (await owned(prisma, userId, characterId)) ? fail("NOT_TRANSFORMED", "Already in human form.") : fail("NOT_FOUND", "Character not found.");
}

/** Unlock new alien DNA once the character's level allows it. */
export async function unlockAlien(prisma: PrismaClient, userId: string, characterId: string, alienId: string): Promise<Result<null>> {
  const alien = getAlien(alienId);
  const c = await owned(prisma, userId, characterId);
  if (!alien || !c) return fail("NOT_FOUND", "Not found.");
  if (c.aliens.some((a) => a.alienId === alienId)) return fail("ALREADY", "Already unlocked.");
  if (c.level < alien.unlock.characterLevel) return fail("LEVEL", `Reach level ${alien.unlock.characterLevel} to unlock ${alien.name}.`);
  await prisma.characterAlien.create({ data: { characterId, alienId } });
  return { ok: true, value: null };
}

/** Add items, stacking where allowed and respecting slot limits. */
export async function addItem(prisma: PrismaClient, characterId: string, itemId: string, quantity = 1): Promise<Result<null>> {
  const item = getItem(itemId);
  if (!item || quantity < 1) return fail("NOT_FOUND", "Unknown item.");
  const c = await prisma.character.findUnique({ where: { id: characterId }, include: { items: true } });
  if (!c) return fail("NOT_FOUND", "Character not found.");
  const existing = c.items.find((i) => i.itemId === itemId);
  if (existing) {
    if (!item.stackable) return fail("ALREADY", `${item.name} does not stack.`);
    await prisma.inventoryItem.update({ where: { id: existing.id }, data: { quantity: Math.min(item.maxStack, existing.quantity + quantity) } });
    return { ok: true, value: null };
  }
  if (c.items.length >= RULES.inventorySlots) return fail("INVENTORY_FULL", "Inventory is full.");
  await prisma.inventoryItem.create({ data: { characterId, itemId, quantity: item.stackable ? Math.min(item.maxStack, quantity) : 1 } });
  return { ok: true, value: null };
}

/** Use a consumable: restore HP or energy up to the maximum and spend one. */
export async function useItem(prisma: PrismaClient, userId: string, characterId: string, inventoryId: string): Promise<Result<{ hp: number; energy: number }>> {
  const c = await owned(prisma, userId, characterId);
  const row = c?.items.find((i) => i.id === inventoryId);
  const item = row ? getItem(row.itemId) : null;
  if (!c || !row || !item) return fail("NOT_FOUND", "Item not found.");
  if (item.kind !== "consumable" || !item.restore) return fail("NOT_USABLE", `${item.name} cannot be used.`);
  const human = humanStats(c);
  const hp = Math.min(maxHp(RULES, c.level, human), c.hp + (item.restore.hp ?? 0));
  const energy = Math.min(maxEnergy(RULES, c.level, human), c.energy + (item.restore.energy ?? 0));
  await prisma.$transaction([
    prisma.character.update({ where: { id: c.id }, data: { hp, energy } }),
    row.quantity > 1 ? prisma.inventoryItem.update({ where: { id: row.id }, data: { quantity: { decrement: 1 } } }) : prisma.inventoryItem.delete({ where: { id: row.id } }),
  ]);
  return { ok: true, value: { hp, energy } };
}

/** Equip or unequip; equipping replaces whatever occupied the same slot. */
export async function setEquipped(prisma: PrismaClient, userId: string, characterId: string, inventoryId: string, equipped: boolean): Promise<Result<null>> {
  const c = await owned(prisma, userId, characterId);
  const row = c?.items.find((i) => i.id === inventoryId);
  const item = row ? getItem(row.itemId) : null;
  if (!c || !row || !item) return fail("NOT_FOUND", "Item not found.");
  if (item.kind !== "equipment") return fail("NOT_USABLE", `${item.name} cannot be equipped.`);
  const sameSlot = c.items.filter((i) => i.equipped && i.id !== row.id && getItem(i.itemId)?.slot === item.slot).map((i) => i.id);
  await prisma.$transaction([
    prisma.inventoryItem.updateMany({ where: { id: { in: sameSlot } }, data: { equipped: false } }),
    prisma.inventoryItem.update({ where: { id: row.id }, data: { equipped } }),
  ]);
  return { ok: true, value: null };
}

export { STAT_KEYS, ITEMS, ALIENS, RULES };
export type { Alien };
