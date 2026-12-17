// Validated game content. Files are imported statically so they are bundled
// into the server build, and parsed with the shared Zod schemas at import
// time: a malformed file fails fast instead of surfacing mid-game.

import { alienSchema, characterRulesSchema, combatRulesSchema, encounterSchema, enemySchema, itemSchema, type Alien, type CharacterRules, type CombatRules, type EncounterDef, type Enemy, type Item } from "@omnitrix/shared-types";
import { z } from "zod";
import diamondhead from "./aliens/diamondhead.json";
import fourArms from "./aliens/four-arms.json";
import heatblast from "./aliens/heatblast.json";
import xlr8 from "./aliens/xlr8.json";
import items from "./items/items.json";
import character from "./rules/character.json";
import combat from "./rules/combat.json";
import enemies from "./enemies/enemies.json";
import encounters from "./encounters/encounters.json";
import rustBucketSummer from "./campaigns/rust-bucket-summer.json";

function parse<T>(schema: z.ZodType<T>, data: unknown, source: string): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`).join("; ");
    throw new Error(`Invalid content in ${source}: ${issues}`);
  }
  return result.data;
}

export const RULES: CharacterRules = parse(characterRulesSchema, character, "rules/character.json");

export const ALIENS: Alien[] = [
  parse(alienSchema, heatblast, "aliens/heatblast.json"),
  parse(alienSchema, fourArms, "aliens/four-arms.json"),
  parse(alienSchema, xlr8, "aliens/xlr8.json"),
  parse(alienSchema, diamondhead, "aliens/diamondhead.json"),
];

export const ITEMS: Item[] = parse(z.array(itemSchema), items, "items/items.json");
export const COMBAT: CombatRules = parse(combatRulesSchema, combat, "rules/combat.json");
export const ENEMIES: Enemy[] = parse(z.array(enemySchema), enemies, "enemies/enemies.json");
export const ENCOUNTERS: EncounterDef[] = parse(z.array(encounterSchema), encounters, "encounters/encounters.json");

const byId = <T extends { id: string }>(list: T[]) => new Map(list.map((x) => [x.id, x]));
const alienIndex = byId(ALIENS);
const itemIndex = byId(ITEMS);

export const getAlien = (id: string) => alienIndex.get(id) ?? null;
export const getItem = (id: string) => itemIndex.get(id) ?? null;
const enemyIndex = byId(ENEMIES);
const encounterIndex = byId(ENCOUNTERS);
export const getEnemy = (id: string) => enemyIndex.get(id) ?? null;
export const getEncounter = (id: string) => encounterIndex.get(id) ?? null;
export const STARTER_ALIENS = ALIENS.filter((a) => a.unlock.starter);

// ------------------------------------------------------------ campaigns

const campaignSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(3).max(60),
  description: z.string().max(500),
  /** Narration posted when the campaign is seeded. */
  intro: z.array(z.string().min(1).max(1000)).max(10),
  npcs: z.array(z.object({
    key: z.string(), name: z.string().min(2).max(40), description: z.string().max(500),
    disposition: z.enum(["ALLY", "NEUTRAL", "HOSTILE"]), hidden: z.boolean(),
  })),
  quests: z.array(z.object({
    key: z.string(), title: z.string().min(3).max(80), description: z.string().max(1000),
    objectives: z.array(z.string().min(1).max(120)).min(1).max(10),
    prerequisites: z.array(z.string()).default([]),
    rewardXp: z.number().int().min(0).max(10_000),
    rewardItems: z.array(z.object({ itemId: z.string(), quantity: z.number().int().min(1).max(99) })).default([]),
    /** Revealed to players straight away (prerequisites must be empty). */
    active: z.boolean().default(false),
  })),
  encounters: z.array(z.object({
    name: z.string().min(3).max(60),
    enemies: z.array(z.object({ enemyId: z.string(), count: z.number().int().min(1).max(6) })).min(1),
  })),
});
export type CampaignDef = z.infer<typeof campaignSchema>;

/** Checks references between files: items, enemies and quest prerequisites. */
function checkCampaign(c: CampaignDef): CampaignDef {
  const where = `campaigns/${c.id}.json`;
  const keys = new Set<string>();
  for (const q of c.quests) {
    for (const p of q.prerequisites) if (!keys.has(p)) throw new Error(`Invalid content in ${where}: quest "${q.key}" requires "${p}", which must be defined before it.`);
    if (q.active && q.prerequisites.length) throw new Error(`Invalid content in ${where}: quest "${q.key}" cannot start active and have prerequisites.`);
    for (const r of q.rewardItems) if (!itemIndex.has(r.itemId)) throw new Error(`Invalid content in ${where}: unknown item "${r.itemId}".`);
    keys.add(q.key);
  }
  for (const e of c.encounters) {
    for (const g of e.enemies) if (!enemyIndex.has(g.enemyId)) throw new Error(`Invalid content in ${where}: unknown enemy "${g.enemyId}".`);
    if (e.enemies.reduce((n, g) => n + g.count, 0) > 8) throw new Error(`Invalid content in ${where}: encounter "${e.name}" has more than 8 enemies.`);
  }
  return c;
}

export const parseCampaign = (data: unknown, source = "campaign") => checkCampaign(parse(campaignSchema, data, source));
export const CAMPAIGNS: CampaignDef[] = [parseCampaign(rustBucketSummer, "campaigns/rust-bucket-summer.json")];
export const getCampaignDef = (id: string) => CAMPAIGNS.find((c) => c.id === id) ?? null;
