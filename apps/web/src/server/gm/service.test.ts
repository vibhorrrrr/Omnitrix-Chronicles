import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createCampaign, chooseCharacter, eventsSince, inviteByUsername, respondToInvite } from "@omnitrix/campaigns";
import { current, type CombatState } from "@omnitrix/combat";
import { seededRng } from "@omnitrix/dice";
import { createTestPrisma, resetDatabase } from "../../../tests/db";
import { registerUser } from "../auth/users";
import { createCharacter } from "../game/characters";
import {
  awardRewards, createCampaignEncounter, createNpc, createQuest, encounterAction, endCampaignEncounter, gmOverview, narrate, playerView,
  setEncounterPaused, setNpcHidden, setQuestStatus, skipEncounterTurn, startCampaignEncounter, toggleObjective,
} from "./service";

const prisma = createTestPrisma();
beforeEach(() => resetDatabase(prisma));
afterAll(() => prisma.$disconnect());

async function player(username: string, hero: string) {
  const u = await registerUser(prisma, { email: `${username}@example.com`, username, password: "hero1234" });
  if (!u.ok) throw new Error("register");
  const c = await createCharacter(prisma, u.user.id, { name: hero, avatar: "ben", allocation: { strength: 2, agility: 2, intelligence: 2, defence: 2, luck: 2 }, starterAlienIds: ["heatblast", "four-arms"] });
  if (!c.ok) throw new Error(c.message);
  return { userId: u.user.id, characterId: c.value.id };
}

async function table() {
  const gm = await player("max", "Max");
  const ben = await player("ben", "Ben");
  const gwen = await player("gwen", "Gwen");
  const c = await createCampaign(prisma, gm.userId, { name: "Summer Road Trip" });
  if (!c.ok) throw new Error(c.message);
  const id = c.value.id;
  for (const [p, name] of [[ben, "ben"], [gwen, "gwen"]] as const) {
    const inv = await inviteByUsername(prisma, gm.userId, id, name);
    if (!inv.ok) throw new Error(inv.message);
    await respondToInvite(prisma, p.userId, inv.value.id, true);
    await chooseCharacter(prisma, p.userId, id, p.characterId);
  }
  return { gm, ben, gwen, id };
}

const xpOf = async (characterId: string) => (await prisma.character.findUniqueOrThrow({ where: { id: characterId } })).xp;

describe("GM tools", () => {
  it("runs a complete campaign without touching the database by hand", async () => {
    const { gm, ben, gwen, id } = await table();

    // Dashboard sees both party sheets.
    const overview = await gmOverview(prisma, gm.userId, id);
    expect(overview?.party.map((p) => p.character.name)).toEqual(["Ben", "Gwen"]);

    // NPC introduced hidden, revealed by speaking.
    const npc = await createNpc(prisma, gm.userId, id, { name: "Azmuth", description: "Creator of the Omnitrix", disposition: "ALLY" });
    if (!npc.ok) throw new Error(npc.message);
    expect((await playerView(prisma, ben.userId, id))?.npcs).toEqual([]);
    expect(await narrate(prisma, gm.userId, id, "The Rust Bucket rolls into Bellwood.")).toMatchObject({ ok: true });
    expect(await narrate(prisma, gm.userId, id, "You are not ready.", npc.value.id)).toMatchObject({ ok: true });
    expect((await playerView(prisma, ben.userId, id))?.npcs.map((n) => n.name)).toEqual(["Azmuth"]);

    // Quest chain with a prerequisite.
    const q1 = await createQuest(prisma, gm.userId, id, { title: "Find the Omnitrix", objectives: ["Search the woods"], rewardXp: 40, rewardItems: [{ itemId: "med-kit", quantity: 1 }] });
    const q2 = await createQuest(prisma, gm.userId, id, { title: "Stop Vilgax", objectives: ["Defeat the drones", "Escape"], prerequisiteIds: [q1.ok ? q1.value.id : ""] });
    if (!q1.ok || !q2.ok) throw new Error("quest");
    expect(await setQuestStatus(prisma, gm.userId, q2.value.id, "ACTIVE")).toMatchObject({ ok: false, code: "CONFLICT" });
    await setQuestStatus(prisma, gm.userId, q1.value.id, "ACTIVE");
    await toggleObjective(prisma, gm.userId, q1.value.id, "o1");
    const before = await xpOf(ben.characterId);
    await setQuestStatus(prisma, gm.userId, q1.value.id, "COMPLETED");
    expect(await xpOf(ben.characterId)).toBe(before + 40);
    expect(await xpOf(gwen.characterId)).toBe(before + 40);
    expect(await setQuestStatus(prisma, gm.userId, q1.value.id, "ACTIVE")).toMatchObject({ ok: false });
    expect(await setQuestStatus(prisma, gm.userId, q2.value.id, "ACTIVE")).toMatchObject({ ok: true });

    // Group encounter: players act only on their own turn; GM can pause and skip.
    const enc = await createCampaignEncounter(prisma, gm.userId, id, { name: "Drone ambush", enemies: [{ enemyId: "drone", count: 2 }] });
    if (!enc.ok) throw new Error(enc.message);
    const rng = seededRng(7);
    expect(await startCampaignEncounter(prisma, gm.userId, enc.value.id, rng)).toMatchObject({ ok: true });
    await setEncounterPaused(prisma, gm.userId, enc.value.id, true);
    expect(await encounterAction(prisma, ben.userId, enc.value.id, { type: "defend" }, rng)).toMatchObject({ ok: false, code: "CONFLICT" });
    await setEncounterPaused(prisma, gm.userId, enc.value.id, false);

    const owners = new Map([[ben.characterId, ben.userId], [gwen.characterId, gwen.userId]]);
    let row = await prisma.campaignEncounter.findUniqueOrThrow({ where: { id: enc.value.id } });
    let skipped = false;
    for (let i = 0; i < 300 && row.status === "ACTIVE"; i++) {
      const state = row.state as unknown as CombatState;
      const turn = current(state)!;
      const other = turn.refId === ben.characterId ? gwen.userId : ben.userId;
      expect(await encounterAction(prisma, other, enc.value.id, { type: "defend" }, rng)).toMatchObject({ ok: false });
      if (!skipped) {
        expect(await skipEncounterTurn(prisma, gm.userId, enc.value.id, rng)).toMatchObject({ ok: true });
        skipped = true;
      } else {
        const target = state.fighters.find((f) => f.side === "enemy" && f.hp > 0 && !f.fled)!;
        const r = await encounterAction(prisma, owners.get(turn.refId)!, enc.value.id, { type: "attack", targetId: target.id }, rng);
        if (!r.ok) throw new Error(r.message);
      }
      row = await prisma.campaignEncounter.findUniqueOrThrow({ where: { id: enc.value.id } });
    }
    expect(row.status).toBe("ENDED");
    expect(row.rewardsApplied).toBe(true);

    // Manual rewards.
    expect(await awardRewards(prisma, gm.userId, id, { characterIds: [gwen.characterId], xp: 15, items: [{ itemId: "med-kit", quantity: 2 }] })).toMatchObject({ ok: true });
    const pack = await prisma.inventoryItem.findFirst({ where: { characterId: gwen.characterId, itemId: "med-kit" } });
    expect(pack?.quantity).toBeGreaterThanOrEqual(3);

    // Everything players need to follow the story is in the event log.
    const log = await eventsSince(prisma, ben.userId, id, 0, 500);
    if (!log.ok) throw new Error(log.message);
    const types = new Set(log.value.events.map((e) => e.type));
    for (const t of ["narration", "quest", "combat", "reward", "system"]) expect(types.has(t as never)).toBe(true);
    expect(log.value.events.find((e) => e.payload.speaker === "Azmuth")?.payload.text).toBe("You are not ready.");
  });

  it("refuses GM actions from players and validates input", async () => {
    const { gm, ben, id } = await table();
    expect(await gmOverview(prisma, ben.userId, id)).toBeNull();
    expect(await narrate(prisma, ben.userId, id, "I win")).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await createNpc(prisma, ben.userId, id, { name: "Fake" })).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await awardRewards(prisma, ben.userId, id, { characterIds: [ben.characterId], xp: 9999 })).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await createQuest(prisma, gm.userId, id, { title: "No objectives", objectives: [] })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(await createCampaignEncounter(prisma, gm.userId, id, { name: "Too many", enemies: [{ enemyId: "drone", count: 9 }] })).toMatchObject({ ok: false });
    expect(await createCampaignEncounter(prisma, gm.userId, id, { name: "Ghosts", enemies: [{ enemyId: "ghostfreak", count: 1 }] })).toMatchObject({ ok: false });
    expect(await awardRewards(prisma, gm.userId, id, { characterIds: [gm.characterId], xp: 10 })).toMatchObject({ ok: false, code: "VALIDATION" });
    const npc = await createNpc(prisma, gm.userId, id, { name: "Kevin" });
    if (!npc.ok) throw new Error(npc.message);
    expect(await setNpcHidden(prisma, ben.userId, npc.value.id, false)).toMatchObject({ ok: false, code: "FORBIDDEN" });

    const enc = await createCampaignEncounter(prisma, gm.userId, id, { name: "Thugs", enemies: [{ enemyId: "street-thug", count: 1 }] });
    if (!enc.ok) throw new Error(enc.message);
    await startCampaignEncounter(prisma, gm.userId, enc.value.id, seededRng(3));
    const second = await createCampaignEncounter(prisma, gm.userId, id, { name: "More thugs", enemies: [{ enemyId: "street-thug", count: 1 }] });
    if (!second.ok) throw new Error(second.message);
    expect(await startCampaignEncounter(prisma, gm.userId, second.value.id)).toMatchObject({ ok: false, code: "CONFLICT" });
    expect(await endCampaignEncounter(prisma, ben.userId, enc.value.id)).toMatchObject({ ok: false, code: "FORBIDDEN" });
    const xp = await xpOf(ben.characterId);
    expect(await endCampaignEncounter(prisma, gm.userId, enc.value.id)).toMatchObject({ ok: true });
    expect(await xpOf(ben.characterId)).toBe(xp);
    expect(await endCampaignEncounter(prisma, gm.userId, enc.value.id)).toMatchObject({ ok: false });
  });
});
