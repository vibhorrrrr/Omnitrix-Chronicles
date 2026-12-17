import { createServer, type Server as HttpServer } from "node:http";
import { Server, type Socket } from "socket.io";
import type { PrismaClient } from "@omnitrix/database";
import { SERVICE_SUBJECT, eventsSince, membershipOf, postChat, postRoll, verifyRealtimeToken, type CampaignEventView } from "@omnitrix/campaigns";

/**
 * Realtime layer. The database is the source of truth: every chat message
 * and dice roll is persisted with a sequence number before it is broadcast,
 * so a client that drops can call `sync` with its last seq and catch up.
 *
 * Client → server (all with an ack callback):
 *   join  { campaignId, afterSeq? }  → { ok, events, lastSeq, hasMore, online }
 *   sync  { campaignId, afterSeq }   → { ok, events, lastSeq, hasMore }
 *   chat  { campaignId, text }       → { ok, event }
 *   roll  { campaignId, notation, label? } → { ok, event }
 *   leave { campaignId }
 * Server → client:
 *   event    CampaignEventView & { campaignId }
 *   presence { campaignId, online: { id, username }[] }
 *
 * The web app writes some events itself (joins, leaves). It then calls
 * POST /internal/notify { campaignId } with a service token, and the server
 * broadcasts every event it has not yet sent for that campaign.
 */

type Ack = (r: unknown) => void;
type User = { id: string; username: string };
const room = (id: string) => `campaign:${id}`;

export type RealtimeOptions = {
  prisma: PrismaClient;
  secret: string;
  corsOrigin?: string | string[];
  /** Chat messages + dice rolls allowed per connection per window. */
  messageLimit?: { max: number; windowMs: number };
};

export function createRealtimeServer({ prisma, secret, corsOrigin = "http://localhost:3000", messageLimit = { max: 8, windowMs: 10_000 } }: RealtimeOptions): { http: HttpServer; io: Server } {
  const sent = new Map<string, number>(); // campaignId → highest seq broadcast
  const http = createServer((req, res) => {
    if (req.method === "POST" && req.url === "/internal/notify") return void notify(req, res);
    if (req.url === "/health") {
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(JSON.stringify({ status: "ok" }));
    }
    res.writeHead(404).end();
  });
  // Small payloads only: the biggest legitimate message is a 500-character chat line.
  const io = new Server(http, { cors: { origin: corsOrigin, credentials: true }, maxHttpBufferSize: 16 * 1024 });

  // Authenticate the handshake with a short-lived ticket from the web app.
  io.use(async (socket, next) => {
    const id = verifyRealtimeToken(socket.handshake.auth?.token, secret);
    const user = id ? await prisma.user.findUnique({ where: { id }, select: { id: true, username: true } }) : null;
    if (!user) return next(new Error("unauthorized"));
    socket.data.user = user;
    next();
  });

  async function online(campaignId: string): Promise<User[]> {
    const sockets = await io.in(room(campaignId)).fetchSockets();
    const seen = new Map<string, User>();
    for (const s of sockets) seen.set((s.data.user as User).id, s.data.user as User);
    return [...seen.values()].sort((a, b) => a.username.localeCompare(b.username));
  }
  const announcePresence = async (campaignId: string) => io.to(room(campaignId)).emit("presence", { campaignId, online: await online(campaignId) });
  const broadcast = (campaignId: string, event: CampaignEventView) => {
    sent.set(campaignId, Math.max(sent.get(campaignId) ?? 0, event.seq));
    io.to(room(campaignId)).emit("event", { campaignId, ...event });
  };

  async function notify(req: import("node:http").IncomingMessage, res: import("node:http").ServerResponse) {
    const reply = (code: number) => res.writeHead(code).end();
    if (verifyRealtimeToken(String(req.headers.authorization ?? "").replace(/^Bearer /, ""), secret) !== SERVICE_SUBJECT) return reply(401);
    let body = "";
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 1024) return reply(413);
    }
    try {
      const campaignId = String((JSON.parse(body) as { campaignId?: unknown }).campaignId ?? "");
      const c = await prisma.campaign.findUnique({ where: { id: campaignId }, select: { lastSeq: true } });
      if (!c) return reply(404);
      const after = Math.max(sent.get(campaignId) ?? c.lastSeq - 1, c.lastSeq - 50);
      const rows = await prisma.campaignEvent.findMany({ where: { campaignId, seq: { gt: after } }, include: { author: { select: { id: true, username: true } } }, orderBy: { seq: "asc" } });
      for (const e of rows) broadcast(campaignId, { seq: e.seq, type: e.type as CampaignEventView["type"], author: e.author, payload: e.payload as Record<string, unknown>, createdAt: e.createdAt.toISOString() });
      await announcePresence(campaignId);
      reply(204);
    } catch {
      reply(400);
    }
  }

  const safe = (fn: (payload: Record<string, unknown>, ack: Ack) => Promise<void>) => async (payload: unknown, ack?: unknown) => {
    const reply: Ack = typeof ack === "function" ? (ack as Ack) : () => {};
    try {
      await fn(payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {}, reply);
    } catch (e) {
      console.error(e);
      reply({ ok: false, error: "Server error." });
    }
  };

  io.on("connection", (socket: Socket) => {
    const user = socket.data.user as User;
    const str = (v: unknown) => (typeof v === "string" ? v : "");

    socket.on("join", safe(async (p, ack) => {
      const campaignId = str(p.campaignId);
      if (!(await membershipOf(prisma, campaignId, user.id))) return ack({ ok: false, error: "Campaign not found." });
      const r = await eventsSince(prisma, user.id, campaignId, Number(p.afterSeq) || 0);
      if (!r.ok) return ack({ ok: false, error: r.message });
      await socket.join(room(campaignId));
      ack({ ok: true, ...r.value, online: await online(campaignId) });
      await announcePresence(campaignId);
    }));

    socket.on("sync", safe(async (p, ack) => {
      const r = await eventsSince(prisma, user.id, str(p.campaignId), Number(p.afterSeq) || 0);
      ack(r.ok ? { ok: true, ...r.value } : { ok: false, error: r.message });
    }));

    const inRoom = (campaignId: string) => socket.rooms.has(room(campaignId));
    // Sliding-window flood control per connection for chat and dice.
    const sentAt: number[] = [];
    const flooding = () => {
      const now = Date.now();
      while (sentAt.length && sentAt[0]! <= now - messageLimit.windowMs) sentAt.shift();
      if (sentAt.length >= messageLimit.max) return true;
      sentAt.push(now);
      return false;
    };

    socket.on("chat", safe(async (p, ack) => {
      const campaignId = str(p.campaignId);
      if (!inRoom(campaignId)) return ack({ ok: false, error: "Join the campaign first." });
      if (flooding()) return ack({ ok: false, error: "Slow down a little." });
      const r = await postChat(prisma, user.id, campaignId, p.text);
      if (!r.ok) return ack({ ok: false, error: r.message });
      broadcast(campaignId, r.value);
      ack({ ok: true, event: r.value });
    }));

    socket.on("roll", safe(async (p, ack) => {
      const campaignId = str(p.campaignId);
      if (!inRoom(campaignId)) return ack({ ok: false, error: "Join the campaign first." });
      if (flooding()) return ack({ ok: false, error: "Slow down a little." });
      const r = await postRoll(prisma, user.id, campaignId, p.notation, p.label);
      if (!r.ok) return ack({ ok: false, error: r.message });
      broadcast(campaignId, r.value);
      ack({ ok: true, event: r.value });
    }));

    socket.on("leave", safe(async (p) => {
      const campaignId = str(p.campaignId);
      await socket.leave(room(campaignId));
      await announcePresence(campaignId);
    }));

    socket.on("disconnecting", () => {
      const ids = [...socket.rooms].filter((r) => r.startsWith("campaign:")).map((r) => r.slice(9));
      // Rooms are left after this handler; recompute presence on the next tick.
      setImmediate(() => ids.forEach((id) => void announcePresence(id)));
    });
  });

  return { http, io };
}
