import { z } from "zod";

// Data-driven game content. Every JSON file under /content is validated against
// these schemas at load time, so balance changes never need code changes.

export const STAT_KEYS = ["strength", "agility", "intelligence", "defence", "luck"] as const;
export type StatKey = (typeof STAT_KEYS)[number];

/** Dice notation such as "2d8", "1d6+2" or "3d4-1". */
export const diceSchema = z.string().regex(/^\d{1,2}d(4|6|8|10|12|20|100)([+-]\d{1,3})?$/, "Use dice notation like 2d8 or 1d6+2");

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use a lower-case slug like four-arms");
const statValue = z.number().int().min(0).max(30);

export const statBlockSchema = z.object({
  strength: statValue,
  agility: statValue,
  intelligence: statValue,
  defence: statValue,
  luck: statValue,
});
export type StatBlock = z.infer<typeof statBlockSchema>;

export const abilitySchema = z.object({
  id: slug,
  name: z.string().min(2).max(40),
  description: z.string().min(10).max(240),
  kind: z.enum(["attack", "defence", "mobility", "utility"]),
  /** Damage or effect dice; omitted for pure utility abilities. */
  dice: diceSchema.optional(),
  /** Stat added to the roll. */
  scaling: z.enum(STAT_KEYS).optional(),
  energyCost: z.number().int().min(0).max(100),
  cooldown: z.number().int().min(0).max(10),
  /** Minimum alien level needed to use it (upgrades unlock stronger abilities). */
  unlockLevel: z.number().int().min(1).max(10).default(1),
});
export type Ability = z.infer<typeof abilitySchema>;

export const alienSchema = z.object({
  id: slug,
  name: z.string().min(2).max(40),
  species: z.string().min(2).max(40),
  homeworld: z.string().min(2).max(40),
  category: z.enum(["fire", "strength", "speed", "crystal", "tech", "psychic", "water", "plant"]),
  role: z.enum(["damage", "tank", "mobility", "defence", "support", "control"]),
  description: z.string().min(20).max(400),
  colour: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  /** Transformation stats replace the human's stats while transformed. */
  stats: statBlockSchema,
  /** Energy spent to transform, and drained per combat round while transformed. */
  energy: z.object({ transform: z.number().int().min(0).max(100), perRound: z.number().int().min(0).max(30) }),
  abilities: z.array(abilitySchema).min(2).max(4),
  weaknesses: z.array(z.string().min(3).max(120)).min(1).max(4),
  restrictions: z.object({
    minCharacterLevel: z.number().int().min(1).max(20).default(1),
    /** Rounds before the Omnitrix times out and forces a return to human form. */
    maxRounds: z.number().int().min(1).max(50),
  }),
  unlock: z.object({ characterLevel: z.number().int().min(1).max(20), starter: z.boolean().default(false) }),
  /** Persistent upgrades bought with alien XP: flat stat bonuses per level. */
  upgrades: z.array(z.object({ level: z.number().int().min(2).max(10), xp: z.number().int().min(1), bonus: statBlockSchema.partial() })).max(9),
});
export type Alien = z.infer<typeof alienSchema>;

export const characterRulesSchema = z.object({
  /** Every new character starts here, then spends the point-buy pool. */
  baseStats: statBlockSchema,
  pointBuy: z.object({ pool: z.number().int().min(0).max(40), maxPerStat: z.number().int().min(1).max(20) }),
  hp: z.object({ base: z.number().int().min(1), perLevel: z.number().int().min(0), perDefence: z.number().int().min(0) }),
  energy: z.object({ base: z.number().int().min(1), perLevel: z.number().int().min(0), perIntelligence: z.number().int().min(0) }),
  /** Total XP needed to reach level n+2 (index 0 = level 2). */
  xpCurve: z.array(z.number().int().positive()).min(1),
  maxLevel: z.number().int().min(2).max(50),
  startingAliens: z.number().int().min(1).max(4),
  inventorySlots: z.number().int().min(4).max(100),
});
export type CharacterRules = z.infer<typeof characterRulesSchema>;

export const itemSchema = z.object({
  id: slug,
  name: z.string().min(2).max(40),
  description: z.string().min(10).max(200),
  kind: z.enum(["consumable", "equipment", "key"]),
  slot: z.enum(["head", "body", "hands", "gadget"]).optional(),
  stackable: z.boolean(),
  maxStack: z.number().int().min(1).max(99).default(1),
  /** Equipment: passive stat bonus. Consumables: restore HP or energy. */
  bonus: statBlockSchema.partial().optional(),
  restore: z.object({ hp: z.number().int().min(0).optional(), energy: z.number().int().min(0).optional() }).optional(),
  rarity: z.enum(["common", "uncommon", "rare", "legendary"]),
});
export type Item = z.infer<typeof itemSchema>;

export const AVATARS = ["ben", "gwen", "kevin", "rook", "julie", "max"] as const;

export const characterCreateSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(32, "Name must be at most 32 characters").regex(/^[\p{L}\p{N} '-]+$/u, "Use letters, numbers, spaces, apostrophes or hyphens"),
  avatar: z.enum(AVATARS),
  /** Points added on top of baseStats. */
  allocation: statBlockSchema,
  starterAlienIds: z.array(slug).min(1).max(4),
});
export type CharacterCreateInput = z.infer<typeof characterCreateSchema>;

export const enemyAttackSchema = z.object({
  id: slug,
  name: z.string().min(2).max(40),
  dice: diceSchema,
  scaling: z.enum(STAT_KEYS),
  /** Relative chance the AI picks this attack. */
  weight: z.number().int().min(1).max(10).default(1),
  /** Hits every player at once instead of one target. */
  area: z.boolean().default(false),
});

export const enemySchema = z.object({
  id: slug,
  name: z.string().min(2).max(40),
  description: z.string().min(10).max(300),
  colour: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  hp: z.number().int().min(1).max(500),
  stats: statBlockSchema,
  attacks: z.array(enemyAttackSchema).min(1).max(4),
  /** aggressive: always attacks; defensive: defends when hurt; cowardly: flees when badly hurt. */
  behaviour: z.enum(["aggressive", "defensive", "cowardly"]),
  /** Targeting: weakest player, strongest player or random. */
  targeting: z.enum(["weakest", "strongest", "random"]),
  xp: z.number().int().min(0).max(5000),
  loot: z.array(z.object({ itemId: slug, chance: z.number().min(0).max(1), quantity: z.number().int().min(1).max(10).default(1) })).default([]),
});
export type Enemy = z.infer<typeof enemySchema>;

export const encounterSchema = z.object({
  id: slug,
  name: z.string().min(2).max(60),
  description: z.string().min(10).max(300),
  difficulty: z.enum(["easy", "medium", "hard"]),
  enemies: z.array(z.object({ enemyId: slug, count: z.number().int().min(1).max(4) })).min(1).max(4),
  minLevel: z.number().int().min(1).max(20).default(1),
});
export type EncounterDef = z.infer<typeof encounterSchema>;

export const combatRulesSchema = z.object({
  /** Armour class = acBase + modifier(defence). */
  acBase: z.number().int().min(5).max(20),
  /** Bonus AC while defending, until the start of your next turn. */
  defendBonus: z.number().int().min(0).max(10),
  /** Damage of a basic attack in human form and in alien form (alien adds its scaling stat). */
  humanAttack: diceSchema,
  alienAttack: diceSchema,
  escapeDc: z.number().int().min(5).max(25),
  /** Energy regained by every player at the start of each round. */
  energyRegenPerRound: z.number().int().min(0).max(30),
  /** HP fraction below which defensive and cowardly enemies change behaviour. */
  lowHp: z.number().min(0).max(1),
  maxRounds: z.number().int().min(5).max(100),
});
export type CombatRules = z.infer<typeof combatRulesSchema>;
