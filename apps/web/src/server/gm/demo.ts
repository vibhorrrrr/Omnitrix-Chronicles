import type { PrismaClient } from "@omnitrix/database";
import { chooseCharacter, createCampaign, inviteByUsername, respondToInvite } from "@omnitrix/campaigns";
import type { CampaignDef } from "@omnitrix/content";
import { registerUser } from "../auth/users";
import { createCharacter } from "../game/characters";
import { createCampaignEncounter, createNpc, createQuest, narrate, setQuestStatus } from "./service";

export const DEMO_ACCOUNTS = [
  { username: "demo_gm", email: "demo_gm@example.com", hero: null },
  { username: "demo_ben", email: "demo_ben@example.com", hero: { name: "Ben", avatar: "ben", aliens: ["heatblast", "four-arms"] } },
  { username: "demo_gwen", email: "demo_gwen@example.com", hero: { name: "Gwen", avatar: "gwen", aliens: ["xlr8", "heatblast"] } },
] as const;

async function account(prisma: PrismaClient, a: (typeof DEMO_ACCOUNTS)[number], password: string) {
  const existing = await prisma.user.findUnique({ where: { usernameLower: a.username } });
  if (existing) return existing.id;
  const r = await registerUser(prisma, { email: a.email, username: a.username, password });
  if (!r.ok) throw new Error(`Could not create ${a.username}: ${JSON.stringify(r)}`);
  return r.user.id;
}

/**
 * Deletes the demo accounts and their sign-in lockouts. Their characters, fights, memberships and the
 * campaign they own go with them (database cascades). Other users are untouched.
 */
export async function resetDemo(prisma: PrismaClient): Promise<number> {
  // Also lift sign-in lockouts on the demo accounts.
  await prisma.loginAttempt.deleteMany({ where: { key: { in: DEMO_ACCOUNTS.map((a) => `email:${a.email}`) } } });
  const r = await prisma.user.deleteMany({ where: { usernameLower: { in: DEMO_ACCOUNTS.map((a) => a.username) } } });
  return r.count;
}

/**
 * Builds a playable campaign from content through the same services the UI
 * uses: demo accounts, characters, membership, NPCs, quests, encounters and
 * opening narration. Running it again does nothing.
 */
export async function seedDemoCampaign(prisma: PrismaClient, def: CampaignDef, password: string): Promise<{ campaignId: string; created: boolean }> {
  const ids = [];
  for (const a of DEMO_ACCOUNTS) ids.push(await account(prisma, a, password));
  const [gmId, ...playerIds] = ids as [string, ...string[]];

  const existing = await prisma.campaign.findFirst({ where: { ownerId: gmId, name: def.name } });
  if (existing) return { campaignId: existing.id, created: false };

  const c = await createCampaign(prisma, gmId, { name: def.name, description: def.description });
  if (!c.ok) throw new Error(c.message);
  const campaignId = c.value.id;
  const must = <T>(r: { ok: true; value: T } | { ok: false; message: string }): T => {
    if (!r.ok) throw new Error(r.message);
    return r.value;
  };

  for (const [i, a] of DEMO_ACCOUNTS.slice(1).entries()) {
    const userId = playerIds[i]!;
    let character = await prisma.character.findFirst({ where: { userId } });
    if (!character && a.hero) {
      const made = must(await createCharacter(prisma, userId, {
        name: a.hero.name, avatar: a.hero.avatar, starterAlienIds: [...a.hero.aliens],
        allocation: { strength: 2, agility: 2, intelligence: 2, defence: 2, luck: 2 },
      }));
      character = await prisma.character.findUniqueOrThrow({ where: { id: made.id } });
    }
    const invite = must(await inviteByUsername(prisma, gmId, campaignId, a.username));
    must(await respondToInvite(prisma, userId, invite.id, true));
    if (character) must(await chooseCharacter(prisma, userId, campaignId, character.id));
  }

  for (const n of def.npcs) must(await createNpc(prisma, gmId, campaignId, n));
  const questIds = new Map<string, string>();
  for (const q of def.quests) {
    const made = must(await createQuest(prisma, gmId, campaignId, { ...q, prerequisiteIds: q.prerequisites.map((k) => questIds.get(k)!) }));
    questIds.set(q.key, made.id);
  }
  for (const e of def.encounters) must(await createCampaignEncounter(prisma, gmId, campaignId, e));
  for (const line of def.intro) must(await narrate(prisma, gmId, campaignId, line));
  for (const q of def.quests.filter((x) => x.active)) must(await setQuestStatus(prisma, gmId, questIds.get(q.key)!, "ACTIVE"));
  return { campaignId, created: true };
}
