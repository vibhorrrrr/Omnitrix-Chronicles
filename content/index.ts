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
