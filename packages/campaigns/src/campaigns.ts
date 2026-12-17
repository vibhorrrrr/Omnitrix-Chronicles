import type { CampaignRole, PrismaClient } from "@omnitrix/database";
import { appendEvent } from "./events";

export type Fail = { ok: false; code: "NOT_FOUND" | "FORBIDDEN" | "VALIDATION" | "CONFLICT"; message: string };
export type Result<T> = { ok: true; value: T } | Fail;
const fail = (code: Fail["code"], message: string): Fail => ({ ok: false, code, message });

export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const MAX_PLAYERS = 8;

/** The caller's membership, or null. All permission checks start here. */
export function membershipOf(prisma: PrismaClient, campaignId: string, userId: string) {
  return prisma.campaignMember.findUnique({ where: { campaignId_userId: { campaignId, userId } } });
}

export async function createCampaign(prisma: PrismaClient, userId: string, input: { name: string; description?: string }): Promise<Result<{ id: string }>> {
  const name = input.name?.trim() ?? "";
  const description = (input.description ?? "").trim();
  if (name.length < 3 || name.length > 60) return fail("VALIDATION", "Campaign name must be 3–60 characters.");
  if (description.length > 500) return fail("VALIDATION", "Description must be at most 500 characters.");
  const c = await prisma.campaign.create({
    data: { name, description, ownerId: userId, members: { create: { userId, role: "GM" } } },
  });
  await appendEvent(prisma, c.id, null, "system", { text: `Campaign "${name}" was created.` });
  return { ok: true, value: { id: c.id } };
}

export function listMyCampaigns(prisma: PrismaClient, userId: string) {
  return prisma.campaign.findMany({
    where: { members: { some: { userId } } },
    include: { _count: { select: { members: true } }, members: { where: { userId }, select: { role: true } }, owner: { select: { username: true } } },
    orderBy: { updatedAt: "desc" },
  });
}

/** Lobby view: only members may see a campaign. */
export async function getCampaign(prisma: PrismaClient, userId: string, campaignId: string) {
  const me = await membershipOf(prisma, campaignId, userId);
  if (!me) return null;
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: {
      members: { include: { user: { select: { id: true, username: true } }, character: { select: { id: true, name: true, level: true } } }, orderBy: { joinedAt: "asc" } },
      invites: { where: { status: "PENDING", expiresAt: { gt: new Date() } }, include: { recipient: { select: { username: true } } } },
    },
  });
  return campaign ? { campaign, role: me.role as CampaignRole } : null;
}

export async function inviteByUsername(prisma: PrismaClient, userId: string, campaignId: string, username: string, now = new Date()): Promise<Result<{ id: string }>> {
  const me = await membershipOf(prisma, campaignId, userId);
  if (!me) return fail("NOT_FOUND", "Campaign not found.");
  if (me.role !== "GM") return fail("FORBIDDEN", "Only the Game Master can invite players.");
  const recipient = await prisma.user.findUnique({ where: { usernameLower: (username ?? "").trim().toLowerCase() } });
  if (!recipient) return fail("NOT_FOUND", "No player with that username.");
  if (await membershipOf(prisma, campaignId, recipient.id)) return fail("CONFLICT", `${recipient.username} is already in this campaign.`);
  const count = await prisma.campaignMember.count({ where: { campaignId } });
  if (count >= MAX_PLAYERS) return fail("CONFLICT", `A campaign can have at most ${MAX_PLAYERS} members.`);
  const open = await prisma.campaignInvite.findFirst({ where: { campaignId, recipientId: recipient.id, status: "PENDING", expiresAt: { gt: now } } });
  if (open) return fail("CONFLICT", `${recipient.username} already has a pending invite.`);
  const invite = await prisma.campaignInvite.create({
    data: { campaignId, senderId: userId, recipientId: recipient.id, expiresAt: new Date(now.getTime() + INVITE_TTL_MS) },
  });
  return { ok: true, value: { id: invite.id } };
}

export function listMyInvites(prisma: PrismaClient, userId: string, now = new Date()) {
  return prisma.campaignInvite.findMany({
    where: { recipientId: userId, status: "PENDING", expiresAt: { gt: now } },
    include: { campaign: { select: { id: true, name: true } }, sender: { select: { username: true } } },
    orderBy: { createdAt: "desc" },
  });
}

export async function respondToInvite(prisma: PrismaClient, userId: string, inviteId: string, accept: boolean, now = new Date()): Promise<Result<{ campaignId: string }>> {
  const invite = await prisma.campaignInvite.findFirst({ where: { id: inviteId, recipientId: userId } });
  if (!invite) return fail("NOT_FOUND", "Invite not found.");
  if (invite.status !== "PENDING") return fail("CONFLICT", "This invite has already been answered.");
  if (invite.expiresAt <= now) return fail("CONFLICT", "This invite has expired.");
  // Claim the invite atomically so a double click cannot join twice.
  const claimed = await prisma.campaignInvite.updateMany({ where: { id: inviteId, status: "PENDING" }, data: { status: accept ? "ACCEPTED" : "DECLINED" } });
  if (claimed.count !== 1) return fail("CONFLICT", "This invite has already been answered.");
  if (accept) {
    if ((await prisma.campaignMember.count({ where: { campaignId: invite.campaignId } })) >= MAX_PLAYERS) {
      await prisma.campaignInvite.update({ where: { id: inviteId }, data: { status: "PENDING" } });
      return fail("CONFLICT", "This campaign is full.");
    }
    await prisma.campaignMember.upsert({
      where: { campaignId_userId: { campaignId: invite.campaignId, userId } },
      create: { campaignId: invite.campaignId, userId, role: "PLAYER" },
      update: {},
    });
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    await appendEvent(prisma, invite.campaignId, null, "system", { text: `${user.username} joined the campaign.` });
  }
  return { ok: true, value: { campaignId: invite.campaignId } };
}

export async function revokeInvite(prisma: PrismaClient, userId: string, inviteId: string): Promise<Result<null>> {
  const invite = await prisma.campaignInvite.findUnique({ where: { id: inviteId } });
  if (!invite) return fail("NOT_FOUND", "Invite not found.");
  const me = await membershipOf(prisma, invite.campaignId, userId);
  if (me?.role !== "GM") return fail("FORBIDDEN", "Only the Game Master can revoke invites.");
  await prisma.campaignInvite.updateMany({ where: { id: inviteId, status: "PENDING" }, data: { status: "REVOKED" } });
  return { ok: true, value: null };
}

/** Players pick which of their own characters they bring. */
export async function chooseCharacter(prisma: PrismaClient, userId: string, campaignId: string, characterId: string | null): Promise<Result<null>> {
  const me = await membershipOf(prisma, campaignId, userId);
  if (!me) return fail("NOT_FOUND", "Campaign not found.");
  if (characterId && !(await prisma.character.findFirst({ where: { id: characterId, userId } }))) return fail("NOT_FOUND", "Character not found.");
  await prisma.campaignMember.update({ where: { id: me.id }, data: { characterId } });
  return { ok: true, value: null };
}

/** GMs remove players; players remove themselves. The owner cannot leave. */
export async function removeMember(prisma: PrismaClient, userId: string, campaignId: string, targetUserId: string): Promise<Result<null>> {
  const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
  const me = await membershipOf(prisma, campaignId, userId);
  if (!campaign || !me) return fail("NOT_FOUND", "Campaign not found.");
  if (targetUserId === campaign.ownerId) return fail("FORBIDDEN", "The campaign owner cannot be removed.");
  if (targetUserId !== userId && me.role !== "GM") return fail("FORBIDDEN", "Only the Game Master can remove players.");
  const target = await prisma.campaignMember.findUnique({ where: { campaignId_userId: { campaignId, userId: targetUserId } }, include: { user: true } });
  if (!target) return fail("NOT_FOUND", "Member not found.");
  await prisma.campaignMember.delete({ where: { id: target.id } });
  await appendEvent(prisma, campaignId, null, "system", { text: targetUserId === userId ? `${target.user.username} left the campaign.` : `${target.user.username} was removed from the campaign.` });
  return { ok: true, value: null };
}

export async function deleteCampaign(prisma: PrismaClient, userId: string, campaignId: string): Promise<Result<null>> {
  const c = await prisma.campaign.findUnique({ where: { id: campaignId } });
  if (!c) return fail("NOT_FOUND", "Campaign not found.");
  if (c.ownerId !== userId) return fail("FORBIDDEN", "Only the owner can delete a campaign.");
  await prisma.campaign.delete({ where: { id: campaignId } });
  return { ok: true, value: null };
}
