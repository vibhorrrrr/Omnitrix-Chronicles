// Dice engine: notation parsing, secure rolling, modifiers, advantage and
// critical results. Randomness is injected so the server uses a CSPRNG while
// tests use a seeded generator and the combat engine stays deterministic for
// a given sequence of rolls.

export const DICE = [4, 6, 8, 10, 12, 20, 100] as const;
export type Die = (typeof DICE)[number];

/** Returns an integer in [1, sides]. */
export type Rng = (sides: number) => number;

/** Cryptographically secure, unbiased roller (Web Crypto, available in Node 20+). */
export const cryptoRng: Rng = (sides) => {
  if (!Number.isInteger(sides) || sides < 2) throw new RangeError(`Invalid die: d${sides}`);
  const limit = Math.floor(0x1_0000_0000 / sides) * sides; // rejection sampling removes modulo bias
  const buf = new Uint32Array(1);
  for (;;) {
    globalThis.crypto.getRandomValues(buf);
    if (buf[0]! < limit) return (buf[0]! % sides) + 1;
  }
};

/** Deterministic generator for tests and replays (mulberry32). */
export function seededRng(seed: number): Rng {
  let t = seed >>> 0;
  return (sides) => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return (Math.floor((((x ^ (x >>> 14)) >>> 0) / 4294967296) * sides)) + 1;
  };
}

/** Replays a fixed list of results, for tests that need exact outcomes. */
export function scriptedRng(results: number[]): Rng {
  let i = 0;
  return (sides) => {
    const r = results[i++];
    if (r === undefined) throw new Error("scriptedRng ran out of results");
    if (r < 1 || r > sides) throw new Error(`scripted ${r} is not a valid d${sides} result`);
    return r;
  };
}

export type DiceExpr = { count: number; sides: Die; bonus: number };

const NOTATION = /^\s*(\d{1,2})?d(4|6|8|10|12|20|100)\s*([+-]\s*\d{1,3})?\s*$/i;

export function parse(notation: string): DiceExpr {
  const m = notation.match(NOTATION);
  if (!m) throw new SyntaxError(`Invalid dice notation: "${notation}"`);
  const count = m[1] ? Number(m[1]) : 1;
  if (count < 1 || count > 20) throw new RangeError("Roll between 1 and 20 dice");
  return { count, sides: Number(m[2]) as Die, bonus: m[3] ? Number(m[3].replace(/\s/g, "")) : 0 };
}

export const format = (e: DiceExpr) => `${e.count}d${e.sides}${e.bonus ? (e.bonus > 0 ? `+${e.bonus}` : e.bonus) : ""}`;

export type Roll = { notation: string; dice: number[]; bonus: number; total: number };

/** Rolls an expression; `critical` doubles the number of dice, not the bonus. */
export function roll(rng: Rng, expr: DiceExpr | string, extraBonus = 0, critical = false): Roll {
  const e = typeof expr === "string" ? parse(expr) : expr;
  const n = critical ? e.count * 2 : e.count;
  const dice = Array.from({ length: n }, () => rng(e.sides));
  const bonus = e.bonus + extraBonus;
  return { notation: format({ ...e, count: n, bonus }), dice, bonus, total: Math.max(0, dice.reduce((a, b) => a + b, 0) + bonus) };
}

/** Attribute modifier. Stats run roughly 1-15; 4 is average (+0), each 2 points above adds +1. */
export const modifier = (stat: number) => Math.floor((stat - 4) / 2);

export type Mode = "normal" | "advantage" | "disadvantage";

export type D20Result = {
  rolls: number[];
  kept: number;
  modifier: number;
  total: number;
  critical: "success" | "failure" | null;
  mode: Mode;
};

/** A d20 roll with advantage/disadvantage; natural 20 and natural 1 are criticals. */
export function d20(rng: Rng, mod: number, mode: Mode = "normal"): D20Result {
  const rolls = mode === "normal" ? [rng(20)] : [rng(20), rng(20)];
  const kept = mode === "advantage" ? Math.max(...rolls) : mode === "disadvantage" ? Math.min(...rolls) : rolls[0]!;
  return { rolls, kept, modifier: mod, total: kept + mod, critical: kept === 20 ? "success" : kept === 1 ? "failure" : null, mode };
}

/** Combines advantage sources: any advantage and any disadvantage cancel out. */
export function combineModes(...modes: Mode[]): Mode {
  const adv = modes.includes("advantage"), dis = modes.includes("disadvantage");
  return adv && !dis ? "advantage" : dis && !adv ? "disadvantage" : "normal";
}

export const DIFFICULTY = { trivial: 5, easy: 10, medium: 13, hard: 16, heroic: 20 } as const;

export type Check = D20Result & { dc: number; success: boolean; margin: number };

/** Skill check: natural 20 always succeeds, natural 1 always fails. */
export function check(rng: Rng, stat: number, dc: number, mode: Mode = "normal"): Check {
  const r = d20(rng, modifier(stat), mode);
  const success = r.critical === "success" ? true : r.critical === "failure" ? false : r.total >= dc;
  return { ...r, dc, success, margin: r.total - dc };
}
