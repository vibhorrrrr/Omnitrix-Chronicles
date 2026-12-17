"use server";

import { revalidatePath } from "next/cache";
import { notifyRealtime } from "@omnitrix/campaigns";
import type { Action } from "@omnitrix/combat";
import { getPrisma } from "@omnitrix/database";
import { requireUser } from "@/server/auth/session";
import * as gm from "./service";

export interface GmState {
  error?: string;
  ok?: string;
}

/** Runs a GM/player service call, then refreshes pages and tells the realtime server. */
async function run(campaignId: string, fn: (userId: string) => Promise<gm.Result<unknown>>, okText: string): Promise<GmState> {
  const user = await requireUser();
  const r = await fn(user.id);
  revalidatePath(`/campaigns/${campaignId}`, "layout");
  if (!r.ok) return { error: r.message };
  await notifyRealtime(campaignId);
  return { ok: okText };
}

const list = (v: FormDataEntryValue | null) => String(v ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
const num = (v: FormDataEntryValue | null) => (v === null || v === "" ? 0 : Number(v));

export async function narrateAction(campaignId: string, _p: GmState, form: FormData): Promise<GmState> {
  const npcId = String(form.get("npcId") ?? "") || undefined;
  return run(campaignId, (u) => gm.narrate(getPrisma(), u, campaignId, form.get("text"), npcId), "Posted to the story.");
}

export async function createNpcAction(campaignId: string, _p: GmState, form: FormData): Promise<GmState> {
  return run(campaignId, (u) => gm.createNpc(getPrisma(), u, campaignId, {
    name: form.get("name"), description: form.get("description"), disposition: form.get("disposition"), hidden: form.get("hidden") === "on",
  }), "NPC added.");
}

export const npcVisibilityAction = async (campaignId: string, npcId: string, hidden: boolean) =>
  run(campaignId, (u) => gm.setNpcHidden(getPrisma(), u, npcId, hidden), hidden ? "NPC hidden." : "NPC revealed.");
export const deleteNpcAction = async (campaignId: string, npcId: string) => run(campaignId, (u) => gm.deleteNpc(getPrisma(), u, npcId), "NPC deleted.");

export async function createQuestAction(campaignId: string, _p: GmState, form: FormData): Promise<GmState> {
  const itemId = String(form.get("rewardItem") ?? "");
  return run(campaignId, (u) => gm.createQuest(getPrisma(), u, campaignId, {
    title: form.get("title"), description: form.get("description"), objectives: list(form.get("objectives")),
    prerequisiteIds: form.getAll("prerequisiteIds").map(String), rewardXp: num(form.get("rewardXp")),
    rewardItems: itemId ? [{ itemId, quantity: num(form.get("rewardQty")) || 1 }] : [],
  }), "Quest created.");
}

export const questStatusAction = async (campaignId: string, questId: string, status: "DRAFT" | "ACTIVE" | "COMPLETED" | "FAILED") =>
  run(campaignId, (u) => gm.setQuestStatus(getPrisma(), u, questId, status), "Quest updated.");
export const objectiveAction = async (campaignId: string, questId: string, objectiveId: string) =>
  run(campaignId, (u) => gm.toggleObjective(getPrisma(), u, questId, objectiveId), "Objective updated.");
export const deleteQuestAction = async (campaignId: string, questId: string) => run(campaignId, (u) => gm.deleteQuest(getPrisma(), u, questId), "Quest deleted.");

export async function awardAction(campaignId: string, _p: GmState, form: FormData): Promise<GmState> {
  const itemId = String(form.get("itemId") ?? "");
  return run(campaignId, (u) => gm.awardRewards(getPrisma(), u, campaignId, {
    characterIds: form.getAll("characterIds").map(String), xp: num(form.get("xp")),
    items: itemId ? [{ itemId, quantity: num(form.get("quantity")) || 1 }] : [],
  }), "Rewards given.");
}

export async function createEncounterAction(campaignId: string, _p: GmState, form: FormData): Promise<GmState> {
  const enemies = gm.ENEMY_OPTIONS.map((e) => ({ enemyId: e.id, count: num(form.get(`count:${e.id}`)) })).filter((g) => g.count > 0);
  return run(campaignId, (u) => gm.createCampaignEncounter(getPrisma(), u, campaignId, { name: form.get("name"), enemies }), "Encounter ready.");
}

export const startEncounterAction = async (campaignId: string, id: string) => run(campaignId, (u) => gm.startCampaignEncounter(getPrisma(), u, id), "Encounter started.");
export const pauseEncounterAction = async (campaignId: string, id: string, paused: boolean) =>
  run(campaignId, (u) => gm.setEncounterPaused(getPrisma(), u, id, paused), paused ? "Paused." : "Resumed.");
export const endEncounterAction = async (campaignId: string, id: string) => run(campaignId, (u) => gm.endCampaignEncounter(getPrisma(), u, id), "Encounter ended.");
export const skipTurnAction = async (campaignId: string, id: string) => run(campaignId, (u) => gm.skipEncounterTurn(getPrisma(), u, id), "Turn skipped.");
export const encounterAct = async (campaignId: string, id: string, action: Action) => run(campaignId, (u) => gm.encounterAction(getPrisma(), u, id, action), "");
