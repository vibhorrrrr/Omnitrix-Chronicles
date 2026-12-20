import { describe, expect, it } from "vitest";
import { describeDice, guessSides, naturalCritical, sidesFromNotation } from "./dice-notation";

describe("dice notation helpers", () => {
  it("reads die sides from notation", () => {
    expect(sidesFromNotation("2d6+1")).toBe(6);
    expect(sidesFromNotation("1d20")).toBe(20);
    expect(sidesFromNotation("d100-2")).toBe(100);
    expect(sidesFromNotation("D8")).toBe(8);
    expect(sidesFromNotation("banana")).toBeNull();
  });

  it("guesses the smallest standard die", () => {
    expect(guessSides([3, 5])).toBe(6);
    expect(guessSides([17])).toBe(20);
    expect(guessSides([42])).toBe(100);
  });

  it("describes dice and criticals", () => {
    expect(describeDice([{ sides: 6 }, { sides: 6 }, { sides: 8 }], 2)).toBe("2d6+1d8+2");
    expect(describeDice([{ sides: 20 }], -1)).toBe("1d20-1");
    expect(naturalCritical([{ sides: 20, value: 20 }])).toBe("success");
    expect(naturalCritical([{ sides: 20, value: 1 }])).toBe("failure");
    expect(naturalCritical([{ sides: 6, value: 1 }])).toBeNull();
  });
});
