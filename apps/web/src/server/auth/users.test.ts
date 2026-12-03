import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createTestPrisma, resetDatabase } from "../../../tests/db";
import { authenticateUser, registerUser } from "./users";

// Integration tests: run against the real PostgreSQL test database.
const prisma = createTestPrisma();
const input = { email: "Ben@Example.com", username: "Ben_10", password: "hero1234" };

beforeEach(() => resetDatabase(prisma));
afterAll(() => prisma.$disconnect());

describe("registerUser", () => {
  it("creates a user with normalised email and hashed password", async () => {
    const result = await registerUser(prisma, input);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.user).toMatchObject({ email: "ben@example.com", username: "Ben_10", role: "USER" });
    expect(result.user).not.toHaveProperty("passwordHash");

    const row = await prisma.user.findUniqueOrThrow({ where: { id: result.user.id } });
    expect(row.passwordHash).not.toContain("hero1234");
    expect(row.usernameLower).toBe("ben_10");
  });

  it("rejects invalid input without touching the database", async () => {
    const result = await registerUser(prisma, { email: "bad", username: "x", password: "short" });
    expect(result).toMatchObject({ ok: false, code: "VALIDATION" });
    if (result.ok) return;
    expect(Object.keys(result.fieldErrors).sort()).toEqual(["email", "password", "username"]);
    expect(await prisma.user.count()).toBe(0);
  });

  it("rejects a duplicate email (case-insensitive)", async () => {
    await registerUser(prisma, input);
    const result = await registerUser(prisma, { ...input, email: "BEN@example.com", username: "other" });
    expect(result).toMatchObject({ ok: false, code: "EMAIL_TAKEN" });
  });

  it("rejects a duplicate username (case-insensitive)", async () => {
    await registerUser(prisma, input);
    const result = await registerUser(prisma, { ...input, email: "x@example.com", username: "BEN_10" });
    expect(result).toMatchObject({ ok: false, code: "USERNAME_TAKEN" });
  });

  it("handles concurrent duplicate registrations via the unique constraint", async () => {
    const results = await Promise.all([registerUser(prisma, input), registerUser(prisma, input)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await prisma.user.count()).toBe(1);
  });
});

describe("authenticateUser", () => {
  beforeEach(async () => {
    await registerUser(prisma, input);
  });

  it("returns the public user for valid credentials", async () => {
    const user = await authenticateUser(prisma, { email: "ben@example.com", password: "hero1234" });
    expect(user).toMatchObject({ email: "ben@example.com", username: "Ben_10" });
    expect(user).not.toHaveProperty("passwordHash");
  });

  it("is case-insensitive on email", async () => {
    expect(await authenticateUser(prisma, { email: "BEN@EXAMPLE.COM", password: "hero1234" })).not.toBeNull();
  });

  it("returns null for a wrong password", async () => {
    expect(await authenticateUser(prisma, { email: "ben@example.com", password: "nope12345" })).toBeNull();
  });

  it("returns null for an unknown email", async () => {
    expect(await authenticateUser(prisma, { email: "ghost@example.com", password: "hero1234" })).toBeNull();
  });

  it("returns null for malformed input", async () => {
    expect(await authenticateUser(prisma, { email: 42 })).toBeNull();
    expect(await authenticateUser(prisma, null)).toBeNull();
  });
});
