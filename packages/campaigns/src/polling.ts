import type { PrismaClient } from "@omnitrix/database";
import { membershipOf } from "./campaigns";

// Presence and flood control for deployments without the Socket.IO server
// (e.g. serverless hosting), where clients poll the event log over HTTP.

export const PRESENCE_WINDOW_MS = 15_000;
export const POLL_MESSAGE_LIMIT = { max: 8, windowMs: 10_000 };

/** Marks the member as present and returns who polled recently. */
export async function touchPresence(prisma: PrismaClient, campaignId: string, userId: string, now = new Date()) {
  await prisma.campaignMember.updateMany({ where: { campaignId, userId }, data: { lastSeenAt: now } });
  const members = await prisma.campaignMember.findMany({
    where: { campaignId, lastSeenAt: { gt: new Date(now.getTime() - PRESENCE_WINDOW_MS) } },
    include: { user: { select: { id: true, username: true } } },
  });
  return members.map((m) => m.user).sort((a, b) => a.username.localeCompare(b.username));
}

/** True when this member has sent too many chat messages or rolls recently. */
export async function messageRateLimited(prisma: PrismaClient, campaignId: string, userId: string, now = new Date()): Promise<boolean> {
  if (!(await membershipOf(prisma, campaignId, userId))) return false;
  const recent = await prisma.campaignEvent.count({
    where: { campaignId, authorId: userId, type: { in: ["chat", "dice"] }, createdAt: { gt: new Date(now.getTime() - POLL_MESSAGE_LIMIT.windowMs) } },
  });
  return recent >= POLL_MESSAGE_LIMIT.max;
}
