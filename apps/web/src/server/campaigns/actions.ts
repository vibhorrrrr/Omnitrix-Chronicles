"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { chooseCharacter, createCampaign, deleteCampaign, inviteByUsername, notifyRealtime, removeMember, respondToInvite, revokeInvite } from "@omnitrix/campaigns";
import { getPrisma } from "@omnitrix/database";
import { requireUser } from "@/server/auth/session";

export interface CampaignActionState {
  error?: string;
  ok?: string;
}

export async function createCampaignAction(_prev: CampaignActionState, form: FormData): Promise<CampaignActionState> {
  const user = await requireUser();
  const r = await createCampaign(getPrisma(), user.id, { name: String(form.get("name") ?? ""), description: String(form.get("description") ?? "") });
  if (!r.ok) return { error: r.message };
  redirect(`/campaigns/${r.value.id}`);
}

export async function inviteAction(campaignId: string, _prev: CampaignActionState, form: FormData): Promise<CampaignActionState> {
  const user = await requireUser();
  const username = String(form.get("username") ?? "");
  const r = await inviteByUsername(getPrisma(), user.id, campaignId, username);
  revalidatePath(`/campaigns/${campaignId}`);
  return r.ok ? { ok: `Invite sent to ${username.trim()}.` } : { error: r.message };
}

export async function respondAction(inviteId: string, accept: boolean): Promise<CampaignActionState> {
  const user = await requireUser();
  const r = await respondToInvite(getPrisma(), user.id, inviteId, accept);
  revalidatePath("/campaigns");
  if (!r.ok) return { error: r.message };
  if (accept) await notifyRealtime(r.value.campaignId);
  if (accept) redirect(`/campaigns/${r.value.campaignId}`);
  return { ok: "Invite declined." };
}

export async function revokeAction(campaignId: string, inviteId: string): Promise<CampaignActionState> {
  const user = await requireUser();
  const r = await revokeInvite(getPrisma(), user.id, inviteId);
  revalidatePath(`/campaigns/${campaignId}`);
  return r.ok ? { ok: "Invite revoked." } : { error: r.message };
}

export async function chooseCharacterAction(campaignId: string, characterId: string | null): Promise<CampaignActionState> {
  const user = await requireUser();
  const r = await chooseCharacter(getPrisma(), user.id, campaignId, characterId);
  revalidatePath(`/campaigns/${campaignId}`);
  return r.ok ? { ok: "Character updated." } : { error: r.message };
}

export async function removeMemberAction(campaignId: string, userId: string): Promise<CampaignActionState> {
  const user = await requireUser();
  const r = await removeMember(getPrisma(), user.id, campaignId, userId);
  if (!r.ok) return { error: r.message };
  await notifyRealtime(campaignId);
  if (userId === user.id) redirect("/campaigns");
  revalidatePath(`/campaigns/${campaignId}`);
  return { ok: "Player removed." };
}

export async function deleteCampaignAction(campaignId: string): Promise<CampaignActionState> {
  const user = await requireUser();
  const r = await deleteCampaign(getPrisma(), user.id, campaignId);
  if (!r.ok) return { error: r.message };
  redirect("/campaigns");
}
