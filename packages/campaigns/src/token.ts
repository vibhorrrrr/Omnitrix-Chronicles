import { createHmac, timingSafeEqual } from "node:crypto";

// Short-lived, HMAC-signed tickets that let a signed-in web user open a
// realtime connection. The realtime server shares AUTH_SECRET with the web
// app, but never sees the NextAuth session cookie.

const b64 = (s: string | Buffer) => Buffer.from(s).toString("base64url");
const sign = (body: string, secret: string) => createHmac("sha256", `realtime:${secret}`).update(body).digest("base64url");

export function signRealtimeToken(userId: string, secret: string, ttlSeconds = 3600, now = Date.now()): string {
  if (!secret) throw new Error("AUTH_SECRET is required");
  const body = b64(JSON.stringify({ sub: userId, exp: Math.floor(now / 1000) + ttlSeconds }));
  return `${body}.${sign(body, secret)}`;
}

/** Returns the user id, or null for a missing, forged or expired token. */
export function verifyRealtimeToken(token: unknown, secret: string, now = Date.now()): string | null {
  if (typeof token !== "string" || !secret) return null;
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const expected = Buffer.from(sign(body, secret));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const { sub, exp } = JSON.parse(Buffer.from(body, "base64url").toString()) as { sub?: unknown; exp?: unknown };
    if (typeof sub !== "string" || typeof exp !== "number" || exp * 1000 <= now) return null;
    return sub;
  } catch {
    return null;
  }
}

/** Subject used for web-app → realtime-server calls; never a user id (ids are cuids). */
export const SERVICE_SUBJECT = "service:web";

/**
 * Tells the realtime server to broadcast events the web app just wrote.
 * Best effort: clients also catch up on their next reconnect.
 */
export async function notifyRealtime(campaignId: string, opts: { url?: string; secret?: string } = {}): Promise<boolean> {
  // Polling deployments have no realtime server: clients pick events up on their next poll.
  if (!opts.url && process.env.REALTIME_MODE === "polling") return false;
  const url = opts.url ?? process.env.REALTIME_INTERNAL_URL ?? process.env.NEXT_PUBLIC_REALTIME_URL ?? "http://localhost:4000";
  const secret = opts.secret ?? process.env.AUTH_SECRET ?? "";
  try {
    const res = await fetch(`${url}/internal/notify`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${signRealtimeToken(SERVICE_SUBJECT, secret, 60)}` },
      body: JSON.stringify({ campaignId }),
      signal: AbortSignal.timeout(2000),
    });
    return res.ok;
  } catch {
    return false;
  }
}
