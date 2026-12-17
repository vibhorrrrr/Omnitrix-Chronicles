import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createTestPrisma, resetDatabase } from "../../../tests/db";
import { LOGIN_WINDOW_MS, MAX_FAILURES_PER_EMAIL, MAX_FAILURES_PER_IP, clearLoginFailures, clientIp, isLoginThrottled, loginKeys, recordLoginFailure } from "./rate-limit";

const prisma = createTestPrisma();
beforeEach(() => resetDatabase(prisma));
afterAll(() => prisma.$disconnect());

describe("login rate limiting", () => {
  it("throttles an account after repeated failures, case-insensitively, and expires", async () => {
    const keys = loginKeys("Ben@Example.com", "10.0.0.1");
    for (let i = 0; i < MAX_FAILURES_PER_EMAIL - 1; i++) await recordLoginFailure(prisma, keys);
    expect(await isLoginThrottled(prisma, keys)).toBe(false);
    await recordLoginFailure(prisma, keys);
    expect(await isLoginThrottled(prisma, loginKeys("ben@example.com", "10.9.9.9"))).toBe(true);
    expect(await isLoginThrottled(prisma, loginKeys("gwen@example.com", "10.0.0.1"))).toBe(false);
    expect(await isLoginThrottled(prisma, keys, new Date(Date.now() + LOGIN_WINDOW_MS + 1000))).toBe(false);
  });

  it("throttles one address trying many accounts, and clears on success", async () => {
    for (let i = 0; i < MAX_FAILURES_PER_IP; i++) await recordLoginFailure(prisma, loginKeys(`user${i}@example.com`, "10.0.0.2"));
    expect(await isLoginThrottled(prisma, loginKeys("new@example.com", "10.0.0.2"))).toBe(true);
    expect(await isLoginThrottled(prisma, loginKeys("new@example.com", null))).toBe(false);
    const keys = loginKeys("user0@example.com", null);
    await clearLoginFailures(prisma, keys);
    expect(await prisma.loginAttempt.count({ where: { key: keys.email } })).toBe(0);
  });

  it("reads the client address from proxy headers", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
    expect(clientIp(new Headers({ "x-real-ip": "198.51.100.2" }))).toBe("198.51.100.2");
    expect(clientIp(new Headers())).toBeNull();
    expect(clientIp(undefined)).toBeNull();
  });
});
