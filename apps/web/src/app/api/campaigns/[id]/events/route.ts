import { NextResponse } from "next/server";
import { eventsSince, messageRateLimited, postChat, postRoll, touchPresence } from "@omnitrix/campaigns";
import { getPrisma } from "@omnitrix/database";
import { auth } from "@/auth";

// HTTP transport for campaign events, used when the Socket.IO server is not
// deployed (REALTIME_MODE=polling). Same services, same permission checks.

export const dynamic = "force-dynamic";

async function currentUserId(): Promise<string | null> {
  const id = (await auth())?.user?.id;
  if (!id) return null;
  return (await getPrisma().user.findUnique({ where: { id }, select: { id: true } }))?.id ?? null;
}

const error = (status: number, message: string) => NextResponse.json({ ok: false, error: message }, { status });

/** GET ?after=<seq>: events after that seq, plus who is online. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await currentUserId();
  if (!userId) return error(401, "Sign in again.");
  const { id } = await params;
  const after = Number(new URL(req.url).searchParams.get("after") ?? 0) || 0;
  const prisma = getPrisma();
  const r = await eventsSince(prisma, userId, id, after);
  if (!r.ok) return error(404, r.message);
  return NextResponse.json({ ok: true, ...r.value, online: await touchPresence(prisma, id, userId) }, { headers: { "cache-control": "no-store" } });
}

/** POST { type: "chat", text } | { type: "roll", notation, label? } */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  // CSRF: cross-site forms cannot send JSON without a CORS preflight, and the
  // Origin must be this site.
  if (!req.headers.get("content-type")?.startsWith("application/json")) return error(415, "Send JSON.");
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== (req.headers.get("x-forwarded-host") ?? req.headers.get("host"))) return error(403, "Cross-site request refused.");
  const userId = await currentUserId();
  if (!userId) return error(401, "Sign in again.");
  const { id } = await params;
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return error(400, "Malformed request.");
  }
  const prisma = getPrisma();
  if (await messageRateLimited(prisma, id, userId)) return error(429, "Slow down a little.");
  const r = body.type === "roll" ? await postRoll(prisma, userId, id, body.notation, body.label) : body.type === "chat" ? await postChat(prisma, userId, id, body.text) : null;
  if (!r) return error(400, "Unknown message type.");
  if (!r.ok) return error(r.code === "NOT_FOUND" ? 404 : 400, r.message);
  return NextResponse.json({ ok: true, event: r.value });
}
