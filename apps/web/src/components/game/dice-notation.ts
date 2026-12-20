/**
 * Pure display helpers for dice. These never produce or change a roll result:
 * rolls happen on the server, the client only describes what it received.
 */

const STANDARD = [4, 6, 8, 10, 12, 20, 100];

/** Sides of the die in a notation such as "2d6+1" (→ 6) or "d20" (→ 20). Null if unparseable. */
export function sidesFromNotation(notation: string): number | null {
  const m = /^\s*\d*\s*d\s*(\d+)/i.exec(notation);
  if (!m) return null;
  const sides = Number(m[1]);
  return Number.isInteger(sides) && sides > 1 ? sides : null;
}

/** Smallest standard die that can show every value, used when a notation can't be read. */
export function guessSides(values: number[]): number {
  const max = Math.max(1, ...values);
  return STANDARD.find((s) => s >= max) ?? max;
}

/** "1d20+2" style notation for a set of dice, grouping equal die types. */
export function describeDice(dice: { sides: number }[], bonus = 0): string {
  const counts = new Map<number, number>();
  for (const d of dice) counts.set(d.sides, (counts.get(d.sides) ?? 0) + 1);
  const base = [...counts].map(([sides, n]) => `${n}d${sides}`).join("+");
  return `${base}${formatBonus(bonus)}`;
}

/** "+2", "-1" or "" for zero. */
export function formatBonus(bonus: number): string {
  if (!bonus) return "";
  return bonus > 0 ? `+${bonus}` : String(bonus);
}

/** Natural 20 / natural 1 on a single d20, for display highlighting only. */
export function naturalCritical(dice: { sides: number; value: number }[]): "success" | "failure" | null {
  const [d] = dice;
  if (dice.length !== 1 || !d || d.sides !== 20) return null;
  if (d.value === 20) return "success";
  if (d.value === 1) return "failure";
  return null;
}
