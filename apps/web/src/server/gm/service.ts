import type { PrismaClient } from "@omnitrix/database";
import { appendEvent, membershipOf } from "@omnitrix/campaigns";
import { act, createEncounter, current, skipTurn, type Action, type CombatState } from "@omnitrix/combat";
import { ENEMIES, RULES, getItem } from "@omnitrix/content";
import { cryptoRng, type Rng } from "@omnitrix/dice";
import { levelForXp } from "@omnitrix/shared-types";
import { addItem } from "../game/characters";
import { CATALOG, playerInit, writeBack } from "../game/combat";

// Game Master tools. Every function checks the caller's campaign role on the
// server; nothing here trusts the client about who is GM or whose turn it is.
// Player-visible changes are written to the campaign event log.

export type Fail = { ok: false; code: "NOT_FOUND" | "FORBIDDEN" | "VALIDATION" | "CONFLICT"; message: string };
export type Result<T> = { ok: true; value: T } | Fail;
const fail = (code: Fail["code"], message: string): Fail => ({ ok: false, code, message });
const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export type Objective = { id: string; text: string; done: boolean };
export type Reward = { itemId: string; quantity: number };
export type EnemyGroup = { enemyId: string; count: number };

async function requireGM(prisma: PrismaClient, userId: string, campaignId: string): Promise<Fail | null> {
  const m = await membershipOf(prisma, campaignId, userId);
  if (!m) return fail("NOT_FOUND", "Campaign not found.");
  return m.role === "GM" ? null : fail("FORBIDDEN", "Only the Game Master can do that.");
}

/** Characters the players brought to the table. */
async function partyCharacters(prisma: PrismaClient, campaignId: string) {
  const members = await prisma.campaignMember.findMany({
    where: { campaignId, characterId: { not: null } },
    include: { character: { include: { aliens: true, items: true } }, user: { select: { id: true, username: true } } },
    orderBy: { joinedAt: "asc" },
  });
  return members.filter((m) => m.character).map((m) => ({ user: m.user, character: m.character! }));
}

// ---------------------------------------------------------------- dashboard

export async function gmOverview(prisma: PrismaClient, userId: string, campaignId: string) {
  if (await requireGM(prisma, userId, campaignId)) return null;
  const [campaign, party, npcs, quests, encounters] = await Promise.all([
    prisma.campaign.findUniqueOrThrow({ where: { id: campaignId }, include: { members: { include: { user: { select: { username: true } } } } } }),
    partyCharacters(prisma, campaignId),
    prisma.campaignNpc.findMany({ where: { campaignId }, orderBy: { createdAt: "asc" } }),
    prisma.campaignQuest.findMany({ where: { campaignId }, orderBy: { createdAt: "asc" } }),
    prisma.campaignEncounter.findMany({ where: { campaignId }, orderBy: { createdAt: "desc" } }),
  ]);
  return { campaign, party, npcs, quests, encounters };
}

/** What players see: public NPCs, non-draft quests and the live encounter. */
export async function playerView(prisma: PrismaClient, userId: string, campaignId: string) {
  if (!(await membershipOf(prisma, campaignId, userId))) return null;
  const [npcs, quests, encounter] = await Promise.all([
    prisma.campaignNpc.findMany({ where: { campaignId, hidden: false }, orderBy: { createdAt: "asc" } }),
    prisma.campaignQuest.findMany({ where: { campaignId, status: { not: "DRAFT" } }, orderBy: { createdAt: "asc" } }),
    prisma.campaignEncounter.findFirst({ where: { campaignId, status: { in: ["ACTIVE", "PAUSED"] } } }),
  ]);
  return { npcs, quests, encounter };
}

// ---------------------------------------------------------------- narration & NPCs

export async function narrate(prisma: PrismaClient, userId: string, campaignId: string, body: unknown, npcId?: string): Promise<Result<null>> {
  const denied = await requireGM(prisma, userId, campaignId);
  if (denied) return denied;
  const t = text(body, 1000);
  if (!t) return fail("VALIDATION", "Write something to narrate.");
  let speaker: string | undefined;
  if (npcId) {
    const npc = await prisma.campaignNpc.findFirst({ where: { id: npcId, campaignId } });
    if (!npc) return fail("NOT_FOUND", "NPC not found.");
    speaker = npc.name;
    // Speaking reveals a hidden NPC to the party.
    if (npc.hidden) await prisma.campaignNpc.update({ where: { id: npc.id }, data: { hidden: false } });
  }
  await appendEvent(prisma, campaignId, userId, "narration", { text: t, ...(speaker ? { speaker } : {}) });
  return ok(null);
}

export async function createNpc(prisma: PrismaClient, userId: string, campaignId: string, input: { name?: unknown; description?: unknown; disposition?: unknown; hidden?: unknown }): Promise<Result<{ id: string }>> {
  const denied = await requireGM(prisma, userId, campaignId);
  if (denied) return denied;
  const name = text(input.name, 40);
  if (name.length < 2) return fail("VALIDATION", "NPC name must be 2–40 characters.");
  const disposition = ["ALLY", "NEUTRAL", "HOSTILE"].includes(String(input.disposition)) ? (input.disposition as "ALLY" | "NEUTRAL" | "HOSTILE") : "NEUTRAL";
  const npc = await prisma.campaignNpc.create({ data: { campaignId, name, description: text(input.description, 500), disposition, hidden: input.hidden !== false } });
  if (!npc.hidden) await appendEvent(prisma, campaignId, null, "system", { text: `${name} enters the story.` });
  return ok({ id: npc.id });
}

export async function setNpcHidden(prisma: PrismaClient, userId: string, npcId: string, hidden: boolean): Promise<Result<null>> {
  const npc = await prisma.campaignNpc.findUnique({ where: { id: npcId } });
  if (!npc) return fail("NOT_FOUND", "NPC not found.");
  const denied = await requireGM(prisma, userId, npc.campaignId);
  if (denied) return denied;
  await prisma.campaignNpc.update({ where: { id: npcId }, data: { hidden } });
  if (!hidden && npc.hidden) await appendEvent(prisma, npc.campaignId, null, "system", { text: `${npc.name} enters the story.` });
  return ok(null);
}

export async function deleteNpc(prisma: PrismaClient, userId: string, npcId: string): Promise<Result<null>> {
  const npc = await prisma.campaignNpc.findUnique({ where: { id: npcId } });
  if (!npc) return fail("NOT_FOUND", "NPC not found.");
  const denied = await requireGM(prisma, userId, npc.campaignId);
  if (denied) return denied;
  await prisma.campaignNpc.delete({ where: { id: npcId } });
  return ok(null);
}

// ---------------------------------------------------------------- rewards

function validRewards(items: unknown): Reward[] | null {
  if (!Array.isArray(items)) return [];
  const out: Reward[] = [];
  for (const r of items as { itemId?: unknown; quantity?: unknown }[]) {
    const q = Number(r?.quantity);
    if (!getItem(String(r?.itemId)) || !Number.isInteger(q) || q < 1 || q > 99) return null;
    out.push({ itemId: String(r.itemId), quantity: q });
  }
  return out;
}

async function grant(prisma: PrismaClient, characterId: string, xp: number, items: Reward[]) {
  if (xp > 0) {
    const c = await prisma.character.findUniqueOrThrow({ where: { id: characterId } });
    await prisma.character.update({ where: { id: characterId }, data: { xp: c.xp + xp, level: levelForXp(RULES, c.xp + xp) } });
  }
  for (const r of items) await addItem(prisma, characterId, r.itemId, r.quantity);
}

const rewardText = (xp: number, items: Reward[]) =>
  [xp > 0 ? `${xp} XP` : "", ...items.map((r) => `${r.quantity}× ${getItem(r.itemId)?.name ?? r.itemId}`)].filter(Boolean).join(", ");

/** Awards XP and/or items to characters at the table. */
export async function awardRewards(prisma: PrismaClient, userId: string, campaignId: string, input: { characterIds: unknown; xp?: unknown; items?: unknown }): Promise<Result<null>> {
  const denied = await requireGM(prisma, userId, campaignId);
  if (denied) return denied;
  const xp = Number(input.xp ?? 0);
  if (!Number.isInteger(xp) || xp < 0 || xp > 10_000) return fail("VALIDATION", "XP must be a whole number from 0 to 10,000.");
  const items = validRewards(input.items);
  if (!items) return fail("VALIDATION", "Unknown item or bad quantity (1–99).");
  if (xp === 0 && items.length === 0) return fail("VALIDATION", "Choose some XP or an item to award.");
  const party = await partyCharacters(prisma, campaignId);
  const ids = Array.isArray(input.characterIds) ? input.characterIds.map(String) : [];
  const targets = party.filter((p) => ids.includes(p.character.id));
  if (targets.length === 0 || targets.length !== ids.length) return fail("VALIDATION", "Choose characters that are at this table.");
  for (const t of targets) await grant(prisma, t.character.id, xp, items);
  await appendEvent(prisma, campaignId, userId, "reward", { text: `${targets.map((t) => t.character.name).join(", ")} received ${rewardText(xp, items)}.` });
  return ok(null);
}

// ---------------------------------------------------------------- quests

export async function createQuest(
  prisma: PrismaClient, userId: string, campaignId: string,
  input: { title?: unknown; description?: unknown; objectives?: unknown; prerequisiteIds?: unknown; rewardXp?: unknown; rewardItems?: unknown },
): Promise<Result<{ id: string }>> {
  const denied = await requireGM(prisma, userId, campaignId);
  if (denied) return denied;
  const title = text(input.title, 80);
  if (title.length < 3) return fail("VALIDATION", "Quest title must be 3–80 characters.");
  const objectives = (Array.isArray(input.objectives) ? input.objectives : []).map((o) => text(o, 120)).filter(Boolean);
  if (objectives.length === 0 || objectives.length > 10) return fail("VALIDATION", "Add 1–10 objectives.");
  const rewardXp = Number(input.rewardXp ?? 0);
  if (!Number.isInteger(rewardXp) || rewardXp < 0 || rewardXp > 10_000) return fail("VALIDATION", "Reward XP must be 0–10,000.");
  const rewardItems = validRewards(input.rewardItems);
  if (!rewardItems) return fail("VALIDATION", "Unknown reward item or bad quantity.");
  const prereqs = Array.isArray(input.prerequisiteIds) ? [...new Set(input.prerequisiteIds.map(String))] : [];
  if (prereqs.length && (await prisma.campaignQuest.count({ where: { campaignId, id: { in: prereqs } } })) !== prereqs.length) return fail("VALIDATION", "Prerequisites must be quests in this campaign.");
  const q = await prisma.campaignQuest.create({
    data: {
      campaignId, title, description: text(input.description, 1000), prerequisiteIds: prereqs, rewardXp, rewardItems,
      objectives: objectives.map((t, i): Objective => ({ id: `o${i + 1}`, text: t, done: false })),
    },
  });
  return ok({ id: q.id });
}

export async function setQuestStatus(prisma: PrismaClient, userId: string, questId: string, status: "DRAFT" | "ACTIVE" | "COMPLETED" | "FAILED"): Promise<Result<null>> {
  const q = await prisma.campaignQuest.findUnique({ where: { id: questId } });
  if (!q) return fail("NOT_FOUND", "Quest not found.");
  const denied = await requireGM(prisma, userId, q.campaignId);
  if (denied) return denied;
  if (!["DRAFT", "ACTIVE", "COMPLETED", "FAILED"].includes(status)) return fail("VALIDATION", "Unknown status.");
  if (q.status === status) return ok(null);
  if (q.rewardsApplied) return fail("CONFLICT", "This quest is finished and its rewards were given.");
  if (status === "ACTIVE" && q.prerequisiteIds.length) {
    const done = await prisma.campaignQuest.count({ where: { id: { in: q.prerequisiteIds }, status: "COMPLETED" } });
    if (done !== q.prerequisiteIds.length) return fail("CONFLICT", "Complete this quest's prerequisites first.");
  }
  await prisma.campaignQuest.update({ where: { id: questId }, data: { status } });
  if (status === "ACTIVE") await appendEvent(prisma, q.campaignId, null, "quest", { text: `New quest: ${q.title}`, questId });
  if (status === "FAILED") await appendEvent(prisma, q.campaignId, null, "quest", { text: `Quest failed: ${q.title}`, questId });
  if (status === "COMPLETED") {
    // Claim the reward exactly once, then pay every character at the table.
    const claim = await prisma.campaignQuest.updateMany({ where: { id: questId, rewardsApplied: false }, data: { rewardsApplied: true } });
    const items = (q.rewardItems as Reward[]) ?? [];
    const party = claim.count === 1 ? await partyCharacters(prisma, q.campaignId) : [];
    for (const p of party) await grant(prisma, p.character.id, q.rewardXp, items);
    const reward = rewardText(q.rewardXp, items);
    await appendEvent(prisma, q.campaignId, null, "quest", { text: `Quest complete: ${q.title}${reward && party.length ? `. The party receives ${reward} each.` : "."}`, questId });
  }
  return ok(null);
}

export async function toggleObjective(prisma: PrismaClient, userId: string, questId: string, objectiveId: string): Promise<Result<null>> {
  const q = await prisma.campaignQuest.findUnique({ where: { id: questId } });
  if (!q) return fail("NOT_FOUND", "Quest not found.");
  const denied = await requireGM(prisma, userId, q.campaignId);
  if (denied) return denied;
  const objectives = q.objectives as Objective[];
  const o = objectives.find((x) => x.id === objectiveId);
  if (!o) return fail("NOT_FOUND", "Objective not found.");
  o.done = !o.done;
  await prisma.campaignQuest.update({ where: { id: questId }, data: { objectives } });
  if (o.done && q.status === "ACTIVE") await appendEvent(prisma, q.campaignId, null, "quest", { text: `${q.title}: ${o.text} ✓`, questId });
  return ok(null);
}

export async function deleteQuest(prisma: PrismaClient, userId: string, questId: string): Promise<Result<null>> {
  const q = await prisma.campaignQuest.findUnique({ where: { id: questId } });
  if (!q) return fail("NOT_FOUND", "Quest not found.");
  const denied = await requireGM(prisma, userId, q.campaignId);
  if (denied) return denied;
  await prisma.campaignQuest.delete({ where: { id: questId } });
  return ok(null);
}

// ---------------------------------------------------------------- encounters

export async function createCampaignEncounter(prisma: PrismaClient, userId: string, campaignId: string, input: { name?: unknown; enemies?: unknown }): Promise<Result<{ id: string }>> {
  const denied = await requireGM(prisma, userId, campaignId);
  if (denied) return denied;
  const name = text(input.name, 60);
  if (name.length < 3) return fail("VALIDATION", "Encounter name must be 3–60 characters.");
  const groups: EnemyGroup[] = [];
  for (const g of Array.isArray(input.enemies) ? (input.enemies as { enemyId?: unknown; count?: unknown }[]) : []) {
    const count = Number(g?.count);
    if (!CATALOG.enemies.has(String(g?.enemyId)) || !Number.isInteger(count) || count < 1 || count > 6) return fail("VALIDATION", "Choose known enemies, 1–6 of each.");
    groups.push({ enemyId: String(g.enemyId), count });
  }
  const total = groups.reduce((n, g) => n + g.count, 0);
  if (total < 1 || total > 8) return fail("VALIDATION", "An encounter needs 1–8 enemies.");
  const e = await prisma.campaignEncounter.create({ data: { campaignId, name, enemies: groups } });
  return ok({ id: e.id });
}

const summary = (events: { text: string; kind: string }[]) => events.filter((e) => e.kind !== "round").map((e) => e.text).join(" ");

export async function startCampaignEncounter(prisma: PrismaClient, userId: string, encounterId: string, rng: Rng = cryptoRng): Promise<Result<null>> {
  const enc = await prisma.campaignEncounter.findUnique({ where: { id: encounterId } });
  if (!enc) return fail("NOT_FOUND", "Encounter not found.");
  const denied = await requireGM(prisma, userId, enc.campaignId);
  if (denied) return denied;
  if (enc.status !== "DRAFT") return fail("CONFLICT", "This encounter has already started.");
  if (await prisma.campaignEncounter.findFirst({ where: { campaignId: enc.campaignId, status: { in: ["ACTIVE", "PAUSED"] } } })) return fail("CONFLICT", "End the current encounter first.");
  const party = (await partyCharacters(prisma, enc.campaignId)).filter((p) => p.character.hp > 0);
  if (party.length === 0) return fail("CONFLICT", "No player has brought a healthy character to the table.");
  const enemyIds = (enc.enemies as EnemyGroup[]).flatMap((g) => Array<string>(g.count).fill(g.enemyId));
  const state = createEncounter(CATALOG, party.map((p) => playerInit(p.character)), enemyIds, rng);
  const claimed = await prisma.campaignEncounter.updateMany({ where: { id: encounterId, status: "DRAFT" }, data: { status: "ACTIVE", state: state as object } });
  if (claimed.count !== 1) return fail("CONFLICT", "This encounter has already started.");
  const first = current(state);
  await appendEvent(prisma, enc.campaignId, null, "combat", { text: `Combat! ${enc.name} begins.${first ? ` ${first.name} acts first.` : ""}`, encounterId });
  if (state.status !== "active") await finish(prisma, encounterId, state);
  return ok(null);
}

export async function setEncounterPaused(prisma: PrismaClient, userId: string, encounterId: string, paused: boolean): Promise<Result<null>> {
  const enc = await prisma.campaignEncounter.findUnique({ where: { id: encounterId } });
  if (!enc) return fail("NOT_FOUND", "Encounter not found.");
  const denied = await requireGM(prisma, userId, enc.campaignId);
  if (denied) return denied;
  const from = paused ? "ACTIVE" : "PAUSED";
  const r = await prisma.campaignEncounter.updateMany({ where: { id: encounterId, status: from }, data: { status: paused ? "PAUSED" : "ACTIVE" } });
  if (r.count !== 1) return fail("CONFLICT", paused ? "Only a running encounter can be paused." : "Only a paused encounter can be resumed.");
  await appendEvent(prisma, enc.campaignId, null, "combat", { text: paused ? `The Game Master pauses ${enc.name}.` : `${enc.name} resumes.`, encounterId });
  return ok(null);
}

/** GM ends a fight early: no rewards, but HP and energy are written back. */
export async function endCampaignEncounter(prisma: PrismaClient, userId: string, encounterId: string): Promise<Result<null>> {
  const enc = await prisma.campaignEncounter.findUnique({ where: { id: encounterId } });
  if (!enc) return fail("NOT_FOUND", "Encounter not found.");
  const denied = await requireGM(prisma, userId, enc.campaignId);
  if (denied) return denied;
  if (enc.status === "ENDED") return fail("CONFLICT", "This encounter is already over.");
  if (enc.status === "DRAFT") {
    await prisma.campaignEncounter.delete({ where: { id: encounterId } });
    return ok(null);
  }
  const state = enc.state as unknown as CombatState;
  await finish(prisma, encounterId, { ...state, rewards: null }, `The Game Master ends ${enc.name}.`);
  return ok(null);
}

export async function skipEncounterTurn(prisma: PrismaClient, userId: string, encounterId: string, rng: Rng = cryptoRng): Promise<Result<null>> {
  const enc = await prisma.campaignEncounter.findUnique({ where: { id: encounterId } });
  if (!enc) return fail("NOT_FOUND", "Encounter not found.");
  const denied = await requireGM(prisma, userId, enc.campaignId);
  if (denied) return denied;
  if (enc.status !== "ACTIVE") return fail("CONFLICT", "The encounter is not running.");
  const r = skipTurn(enc.state as unknown as CombatState, rng, CATALOG);
  if (!r.ok) return fail("VALIDATION", r.error);
  return save(prisma, enc, r.state, summary(r.events));
}

/** A player acts on their own fighter's turn. */
export async function encounterAction(prisma: PrismaClient, userId: string, encounterId: string, action: Action, rng: Rng = cryptoRng): Promise<Result<null>> {
  const enc = await prisma.campaignEncounter.findUnique({ where: { id: encounterId } });
  if (!enc) return fail("NOT_FOUND", "Encounter not found.");
  const me = await membershipOf(prisma, enc.campaignId, userId);
  if (!me) return fail("NOT_FOUND", "Encounter not found.");
  if (enc.status === "PAUSED") return fail("CONFLICT", "The Game Master has paused this fight.");
  if (enc.status !== "ACTIVE") return fail("CONFLICT", "This encounter is not running.");
  const state = enc.state as unknown as CombatState;
  const turn = current(state);
  const owner = turn?.side === "player" ? await prisma.character.findFirst({ where: { id: turn.refId, userId } }) : null;
  if (!turn || !owner) return fail("CONFLICT", turn ? `It is ${turn.name}'s turn.` : "Nobody can act right now.");
  const r = act(state, turn.id, action, rng, CATALOG);
  if (!r.ok) return fail("VALIDATION", r.error);
  return save(prisma, enc, r.state, summary(r.events));
}

async function save(prisma: PrismaClient, enc: { id: string; campaignId: string; updatedAt: Date }, state: CombatState, line: string): Promise<Result<null>> {
  const saved = await prisma.campaignEncounter.updateMany({ where: { id: enc.id, updatedAt: enc.updatedAt, status: "ACTIVE" }, data: { state: state as object } });
  if (saved.count !== 1) return fail("CONFLICT", "The fight changed; reload and try again.");
  if (line) await appendEvent(prisma, enc.campaignId, null, "combat", { text: line, encounterId: enc.id });
  if (state.status !== "active") await finish(prisma, enc.id, state);
  return ok(null);
}

/** Ends the encounter once: writes back every player fighter and pays rewards on victory. */
async function finish(prisma: PrismaClient, encounterId: string, state: CombatState, reason?: string) {
  const claim = await prisma.campaignEncounter.updateMany({ where: { id: encounterId, rewardsApplied: false }, data: { rewardsApplied: true, status: "ENDED", state: state as object } });
  if (claim.count !== 1) return;
  const enc = await prisma.campaignEncounter.findUniqueOrThrow({ where: { id: encounterId } });
  const players = state.fighters.filter((f) => f.side === "player");
  const xp = state.status === "victory" ? (state.rewards?.xp ?? 0) : 0;
  const loot = state.status === "victory" ? (state.rewards?.loot ?? []) : [];
  // Everyone gets the XP; loot is dealt round-robin starting with the first player.
  for (const [i, f] of players.entries()) await writeBack(prisma, f, xp, loot.filter((_, j) => j % players.length === i));
  const outcome = reason ?? (state.status === "victory" ? `Victory! ${enc.name} is over.` : state.status === "defeat" ? `Defeat. The party falls back from ${enc.name}.` : `${enc.name} is over.`);
  const reward = xp || loot.length ? ` Each hero gains ${xp} XP${loot.length ? `; loot: ${loot.map((l) => getItem(l.itemId)?.name ?? l.itemId).join(", ")}` : ""}.` : "";
  await appendEvent(prisma, enc.campaignId, null, "combat", { text: outcome + reward, encounterId });
}

export const ENEMY_OPTIONS = ENEMIES.map((e) => ({ id: e.id, name: e.name, hp: e.hp }));
