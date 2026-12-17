import type { PrismaClient } from "@omnitrix/database";

// Throttles password guessing. Stored in Postgres so the limit holds across
// restarts and multiple app instances. Only failures are recorded; a
// successful sign-in clears the account's counter.

export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const MAX_FAILURES_PER_EMAIL = 5;
export const MAX_FAILURES_PER_IP = 20;

export const loginKeys = (email: unknown, ip: string | null) => ({
  email: `email:${String(email ?? "").trim().toLowerCase()}`,
  ip: ip ? `ip:${ip}` : null,
});

export async function isLoginThrottled(prisma: PrismaClient, keys: ReturnType<typeof loginKeys>, now = new Date()): Promise<boolean> {
  const since = new Date(now.getTime() - LOGIN_WINDOW_MS);
  const [byEmail, byIp] = await Promise.all([
    prisma.loginAttempt.count({ where: { key: keys.email, createdAt: { gt: since } } }),
    keys.ip ? prisma.loginAttempt.count({ where: { key: keys.ip, createdAt: { gt: since } } }) : 0,
  ]);
  return byEmail >= MAX_FAILURES_PER_EMAIL || byIp >= MAX_FAILURES_PER_IP;
}

export async function recordLoginFailure(prisma: PrismaClient, keys: ReturnType<typeof loginKeys>, now = new Date()): Promise<void> {
  await prisma.loginAttempt.createMany({ data: [keys.email, keys.ip].filter((k): k is string => Boolean(k)).map((key) => ({ key, createdAt: now })) });
  // Opportunistic cleanup keeps the table small.
  await prisma.loginAttempt.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - LOGIN_WINDOW_MS) } } });
}

export async function clearLoginFailures(prisma: PrismaClient, keys: ReturnType<typeof loginKeys>): Promise<void> {
  await prisma.loginAttempt.deleteMany({ where: { key: keys.email } });
}

/** First address in X-Forwarded-For (set by the reverse proxy), else X-Real-IP. */
export function clientIp(headers: Headers | undefined): string | null {
  const fwd = headers?.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || headers?.get("x-real-ip")?.trim() || null;
}
