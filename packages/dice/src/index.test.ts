import { describe, expect, it } from "vitest";
import { DICE, check, combineModes, cryptoRng, d20, modifier, parse, roll, scriptedRng, seededRng } from "./index";

describe("notation", () => {
  it("parses counts, sides and bonuses", () => {
    expect(parse("2d8")).toEqual({ count: 2, sides: 8, bonus: 0 });
    expect(parse("d20")).toEqual({ count: 1, sides: 20, bonus: 0 });
    expect(parse("3d6 - 2")).toEqual({ count: 3, sides: 6, bonus: -2 });
  });
  it("rejects invalid notation", () => {
    for (const bad of ["2d7", "d", "0d6", "21d6", "2d6+", "hello"]) expect(() => parse(bad)).toThrow();
  });
});

describe("rolling", () => {
  it("sums dice and bonus, and never goes below zero", () => {
    expect(roll(scriptedRng([3, 5]), "2d8+1").total).toBe(9);
    expect(roll(scriptedRng([1]), "1d4-3").total).toBe(0);
  });
  it("doubles dice, not bonus, on a critical", () => {
    const r = roll(scriptedRng([4, 4, 4, 4]), "2d6+2", 0, true);
    expect(r.dice).toHaveLength(4);
    expect(r.total).toBe(18);
    expect(r.notation).toBe("4d6+2");
  });
  it("is reproducible with a seed", () => {
    const a = roll(seededRng(7), "4d10"), b = roll(seededRng(7), "4d10");
    expect(a).toEqual(b);
  });
});

describe("secure rng", () => {
  it("stays in range for every die and covers every face", () => {
    for (const s of DICE) {
      const seen = new Set<number>();
      for (let i = 0; i < s * 40; i++) {
        const r = cryptoRng(s);
        expect(r).toBeGreaterThanOrEqual(1);
        expect(r).toBeLessThanOrEqual(s);
        seen.add(r);
      }
      expect(seen.size).toBe(s);
    }
  });
  it("is roughly uniform on a d6", () => {
    const counts = Array(6).fill(0);
    for (let i = 0; i < 60000; i++) counts[cryptoRng(6) - 1]++;
    for (const c of counts) expect(Math.abs(c - 10000)).toBeLessThan(600);
  });
});

describe("d20 mechanics", () => {
  it("maps stats to modifiers", () => {
    expect([2, 4, 5, 6, 10, 15].map(modifier)).toEqual([-1, 0, 0, 1, 3, 5]);
  });
  it("keeps the higher die with advantage and the lower with disadvantage", () => {
    expect(d20(scriptedRng([5, 17]), 2, "advantage")).toMatchObject({ kept: 17, total: 19 });
    expect(d20(scriptedRng([5, 17]), 2, "disadvantage")).toMatchObject({ kept: 5, total: 7 });
  });
  it("cancels advantage against disadvantage", () => {
    expect(combineModes("advantage", "disadvantage")).toBe("normal");
    expect(combineModes("advantage", "normal")).toBe("advantage");
  });
  it("treats natural 20 and natural 1 as automatic success and failure", () => {
    expect(check(scriptedRng([20]), 1, 25)).toMatchObject({ success: true, critical: "success" });
    expect(check(scriptedRng([1]), 15, 2)).toMatchObject({ success: false, critical: "failure" });
    expect(check(scriptedRng([10]), 8, 12)).toMatchObject({ success: true, total: 12, margin: 0 });
  });
});
