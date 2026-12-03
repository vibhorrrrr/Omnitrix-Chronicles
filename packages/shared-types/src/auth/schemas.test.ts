import { describe, expect, it } from "vitest";
import { loginInputSchema, registerInputSchema } from "./schemas";

const valid = { email: "  Ben@Example.COM ", username: "ben_10", password: "hero1234" };

describe("registerInputSchema", () => {
  it("accepts valid input and normalises email", () => {
    const parsed = registerInputSchema.parse(valid);
    expect(parsed.email).toBe("ben@example.com");
    expect(parsed.username).toBe("ben_10");
  });

  it.each([
    ["invalid email", { ...valid, email: "not-an-email" }],
    ["short username", { ...valid, username: "ab" }],
    ["long username", { ...valid, username: "a".repeat(25) }],
    ["username with symbols", { ...valid, username: "ben-10!" }],
    ["short password", { ...valid, password: "abc1" }],
    ["password without number", { ...valid, password: "abcdefgh" }],
    ["password without letter", { ...valid, password: "12345678" }],
    ["oversized password", { ...valid, password: "a1".repeat(65) }],
  ])("rejects %s", (_label, input) => {
    expect(registerInputSchema.safeParse(input).success).toBe(false);
  });

  it("rejects missing fields", () => {
    expect(registerInputSchema.safeParse({}).success).toBe(false);
  });
});

describe("loginInputSchema", () => {
  it("does not enforce password complexity", () => {
    expect(loginInputSchema.safeParse({ email: "a@b.co", password: "x" }).success).toBe(true);
  });

  it("rejects empty password", () => {
    expect(loginInputSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
  });
});
