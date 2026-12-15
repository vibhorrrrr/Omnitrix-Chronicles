import type { Alien, CombatRules, Enemy, Item, StatBlock } from "@omnitrix/shared-types";

/** Content the engine needs; injected so the engine stays pure and testable. */
export type Catalog = {
  rules: CombatRules;
  aliens: Map<string, Alien>;
  items: Map<string, Item>;
  enemies: Map<string, Enemy>;
};

export type Side = "player" | "enemy";

export type Fighter = {
  id: string;
  side: Side;
  name: string;
  /** Character id for players, enemy content id for enemies. */
  refId: string;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  /** Human-form stats for players (equipment included); fixed stats for enemies. */
  stats: StatBlock;
  level: number;
  form: { alienId: string; level: number; rounds: number } | null;
  /** Unlocked aliens and their upgrade levels (players only). */
  aliens: { alienId: string; level: number }[];
  /** Consumables carried into the fight (players only). */
  items: { itemId: string; quantity: number }[];
  cooldowns: Record<string, number>;
  defending: boolean;
  evading: boolean;
  shield: number;
  fled: boolean;
  initiative: number;
};

export type Status = "active" | "victory" | "defeat" | "fled" | "timeout";

export type RollRecord = { label: string; dice: number[]; modifier: number; total: number; target?: number; critical?: "success" | "failure" | null };

export type CombatEvent = {
  round: number;
  actorId: string;
  kind: "initiative" | "attack" | "ability" | "defend" | "transform" | "revert" | "item" | "escape" | "flee" | "timeout" | "round" | "end" | "downed";
  text: string;
  targetId?: string;
  damage?: number;
  heal?: number;
  rolls?: RollRecord[];
};

export type CombatState = {
  round: number;
  order: string[];
  turn: number;
  fighters: Fighter[];
  log: CombatEvent[];
  status: Status;
  rewards: { xp: number; loot: { itemId: string; quantity: number }[] } | null;
};

export type Action =
  | { type: "attack"; targetId: string }
  | { type: "defend" }
  | { type: "ability"; abilityId: string; targetId?: string }
  | { type: "transform"; alienId: string }
  | { type: "revert" }
  | { type: "item"; itemId: string }
  | { type: "escape" };

export type PlayerInit = {
  characterId: string;
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  stats: StatBlock;
  form: { alienId: string; level: number } | null;
  aliens: { alienId: string; level: number }[];
  items: { itemId: string; quantity: number }[];
};

export type ActResult = { ok: true; state: CombatState; events: CombatEvent[] } | { ok: false; error: string };
