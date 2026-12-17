import type { PrismaClient } from "@omnitrix/database";
import { cryptoRng, format, parse, roll, type Rng } from "@omnitrix/dice";
import { membershipOf, type Result } from "./campaigns";

/** chat and dice come from players; the rest are written by the server or the GM. */
export type EventType = "chat" | "dice" | "system" | "narration" | "quest" | "combat" | "reward";
export type CampaignEventView = {
  seq: number;
  type: EventType;
  author: { id: string; username: string } | null;
  payload: Record<string, unknown>;
  createdAt: string;
};

export const MAX_CHAT_LENGTH = 500;
export const SYNC_PAGE = 200;

/**
 * Appends an event with the next per-campaign sequence number. Incrementing
 * `lastSeq` row-locks the campaign, so concurrent writers are serialised and
 * the sequence has no gaps or duplicates.
 */
export async function appendEvent(prisma: PrismaClient, campaignId: string, authorId: string | null, type: EventType, payload: Record<string, unknown>): Promise<CampaignEventView> {
  const e = await prisma.$transaction(async (tx) => {
    const c = await tx.campaign.update({ where: { id: campaignId }, data: { lastSeq: { increment: 1 } }, select: { lastSeq: true } });
    return tx.campaignEvent.create({
      data: { campaignId, seq: c.lastSeq, type, authorId, payload: payload as object },
      include: { author: { select: { id: true, username: true } } },
    });
  });
  return toView(e);
}

function toView(e: { seq: number; type: string; author: { id: string; username: string } | null; payload: unknown; createdAt: Date }): CampaignEventView {
  return { seq: e.seq, type: e.type as EventType, author: e.author, payload: e.payload as Record<string, unknown>, createdAt: e.createdAt.toISOString() };
}

/** Events after `afterSeq`, oldest first: the reconnect-recovery query. */
export async function eventsSince(prisma: PrismaClient, userId: string, campaignId: string, afterSeq = 0, limit = SYNC_PAGE): Promise<Result<{ events: CampaignEventView[]; lastSeq: number; hasMore: boolean }>> {
  if (!(await membershipOf(prisma, campaignId, userId))) return { ok: false, code: "NOT_FOUND", message: "Campaign not found." };
  const c = await prisma.campaign.findUniqueOrThrow({ where: { id: campaignId }, select: { lastSeq: true } });
  const rows = await prisma.campaignEvent.findMany({
    where: { campaignId, seq: { gt: Math.max(0, Math.floor(afterSeq) || 0) } },
    include: { author: { select: { id: true, username: true } } },
    orderBy: { seq: "asc" },
    take: limit,
  });
  return { ok: true, value: { events: rows.map(toView), lastSeq: c.lastSeq, hasMore: rows.length === limit && rows.at(-1)!.seq < c.lastSeq } };
}

/** The most recent events, for the first page load. */
export async function recentEvents(prisma: PrismaClient, campaignId: string, limit = 100): Promise<CampaignEventView[]> {
  const rows = await prisma.campaignEvent.findMany({ where: { campaignId }, include: { author: { select: { id: true, username: true } } }, orderBy: { seq: "desc" }, take: limit });
  return rows.reverse().map(toView);
}

export async function postChat(prisma: PrismaClient, userId: string, campaignId: string, text: unknown): Promise<Result<CampaignEventView>> {
  if (!(await membershipOf(prisma, campaignId, userId))) return { ok: false, code: "NOT_FOUND", message: "Campaign not found." };
  const body = typeof text === "string" ? text.trim() : "";
  if (!body) return { ok: false, code: "VALIDATION", message: "Message is empty." };
  if (body.length > MAX_CHAT_LENGTH) return { ok: false, code: "VALIDATION", message: `Messages are limited to ${MAX_CHAT_LENGTH} characters.` };
  return { ok: true, value: await appendEvent(prisma, campaignId, userId, "chat", { text: body }) };
}

/** Rolls on the server so nobody can fake a result, then announces it. */
export async function postRoll(prisma: PrismaClient, userId: string, campaignId: string, notation: unknown, label?: unknown, rng: Rng = cryptoRng): Promise<Result<CampaignEventView>> {
  if (!(await membershipOf(prisma, campaignId, userId))) return { ok: false, code: "NOT_FOUND", message: "Campaign not found." };
  let expr;
  try {
    expr = parse(typeof notation === "string" ? notation : "");
  } catch (e) {
    return { ok: false, code: "VALIDATION", message: e instanceof Error ? e.message : "Invalid dice notation." };
  }
  const r = roll(rng, expr);
  const why = typeof label === "string" ? label.trim().slice(0, 60) : "";
  return { ok: true, value: await appendEvent(prisma, campaignId, userId, "dice", { notation: format(expr), dice: r.dice, bonus: r.bonus, total: r.total, ...(why ? { label: why } : {}) }) };
}
