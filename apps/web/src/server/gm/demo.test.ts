import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getCampaignDef } from "@omnitrix/content";
import { createTestPrisma, resetDatabase } from "../../../tests/db";
import { authenticateUser } from "../auth/users";
import { resetDemo, seedDemoCampaign } from "./demo";
import { gmOverview, playerView } from "./service";

const prisma = createTestPrisma();
beforeEach(() => resetDatabase(prisma));
afterAll(() => prisma.$disconnect());

describe("demo campaign seed", () => {
  it("builds a playable campaign once, with working demo logins", async () => {
    const def = getCampaignDef("rust-bucket-summer")!;
    const first = await seedDemoCampaign(prisma, def, "demo-password-1");
    expect(first.created).toBe(true);
    expect(await seedDemoCampaign(prisma, def, "demo-password-1")).toEqual({ campaignId: first.campaignId, created: false });

    const gm = await authenticateUser(prisma, { email: "demo_gm@example.com", password: "demo-password-1" });
    const ben = await authenticateUser(prisma, { email: "demo_ben@example.com", password: "demo-password-1" });
    expect(gm && ben).toBeTruthy();
    const overview = await gmOverview(prisma, gm!.id, first.campaignId);
    expect(overview?.party.map((p) => p.character.name)).toEqual(["Ben", "Gwen"]);
    expect(overview?.quests.map((q) => q.status)).toEqual(["ACTIVE", "DRAFT", "DRAFT"]);
    expect(overview?.encounters).toHaveLength(def.encounters.length);
    expect(overview?.npcs).toHaveLength(def.npcs.length);
    const view = await playerView(prisma, ben!.id, first.campaignId);
    expect(view?.quests.map((q) => q.title)).toEqual(["The Crash Site"]);
    expect(view?.npcs.map((n) => n.name)).toEqual(["Grandpa Rook"]);
  });

  it("resets the demo without touching other users", async () => {
    const def = getCampaignDef("rust-bucket-summer")!;
    const first = await seedDemoCampaign(prisma, def, "demo-password-1");
    const other = await prisma.user.create({ data: { email: "x@example.com", username: "x_player", usernameLower: "x_player", passwordHash: "x" } });
    await prisma.loginAttempt.create({ data: { key: "email:demo_ben@example.com" } });
    expect(await resetDemo(prisma)).toBe(3);
    expect(await prisma.loginAttempt.count()).toBe(0);
    expect(await prisma.campaign.findUnique({ where: { id: first.campaignId } })).toBeNull();
    expect(await prisma.character.count()).toBe(0);
    expect(await prisma.user.findUnique({ where: { id: other.id } })).not.toBeNull();
    expect((await seedDemoCampaign(prisma, def, "demo-password-1")).created).toBe(true);
  });
});
