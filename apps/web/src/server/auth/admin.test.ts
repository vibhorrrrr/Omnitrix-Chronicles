import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createTestPrisma, resetDatabase } from "../../../tests/db";
import { ensureAdmin } from "./admin";
import { authenticateUser, registerUser } from "./users";

const prisma = createTestPrisma();
const admin = { email: "admin@example.com", username: "admin", password: "adminPass123" };

beforeEach(() => resetDatabase(prisma));
afterAll(() => prisma.$disconnect());

describe("ensureAdmin", () => {
  it("creates an admin who can log in", async () => {
    const { user, created } = await ensureAdmin(prisma, admin);
    expect(created).toBe(true);
    expect(user.role).toBe("ADMIN");
    expect(await authenticateUser(prisma, admin)).toMatchObject({ role: "ADMIN" });
  });

  it("is idempotent", async () => {
    await ensureAdmin(prisma, admin);
    const second = await ensureAdmin(prisma, admin);
    expect(second.created).toBe(false);
    expect(await prisma.user.count()).toBe(1);
  });

  it("promotes an existing user without changing their password", async () => {
    await registerUser(prisma, { ...admin, password: "original123" });
    const { user, created } = await ensureAdmin(prisma, admin);
    expect(created).toBe(false);
    expect(user.role).toBe("ADMIN");
    expect(await authenticateUser(prisma, { email: admin.email, password: "original123" })).not.toBeNull();
  });

  it("rejects invalid admin credentials", async () => {
    await expect(ensureAdmin(prisma, { ...admin, password: "weak" })).rejects.toThrow();
  });

  it("new registrations are never admins", async () => {
    const result = await registerUser(prisma, { email: "p@example.com", username: "player", password: "player123", role: "ADMIN" });
    expect(result.ok && result.user.role).toBe("USER");
  });
});
