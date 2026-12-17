import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { seededRng } from "@omnitrix/dice";
import { createTestPrisma, resetDatabase } from "../../../tests/db";
import { registerUser } from "../auth/users";
import { createCharacter } from "./characters";
import { getEncounterView, startEncounter, takeAction } from "./combat";

const prisma = createTestPrisma();
beforeEach(() => resetDatabase(prisma));
afterAll(() => prisma.$disconnect());

async function setup() {
  const u = await registerUser(prisma, { email: "ben@example.com", username: "ben10", password: "hero1234" });
  if (!u.ok) throw new Error("register");
  const c = await createCharacter(prisma, u.user.id, { name: "Ben", avatar: "ben", allocation: { strength: 2, agility: 2, intelligence: 2, defence: 2, luck: 2 }, starterAlienIds: ["heatblast", "xlr8"] });
  if (!c.ok) throw new Error(c.message);
  return { userId: u.user.id, characterId: c.value.id };
}

describe("combat service", () => {
  it("plays a full encounter to the end and applies the outcome once", async () => {
    const { userId, characterId } = await setup();
    const rng = seededRng(42);
    const s = await startEncounter(prisma, userId, characterId, "drone-patrol", rng);
    if (!s.ok) throw new Error(s.message);
    let view = await getEncounterView(prisma, userId, s.value.id);
    for (let i = 0; i < 200 && view!.status === "active"; i++) {
      const target = view!.state.fighters.find((f) => f.side === "enemy" && f.hp > 0 && !f.fled)!;
      const me = view!.state.fighters.find((f) => f.side === "player")!;
      const action = !me.form && me.energy >= 20 ? { type: "transform" as const, alienId: "heatblast" } : { type: "attack" as const, targetId: target.id };
      const r = await takeAction(prisma, userId, s.value.id, action, rng);
      if (!r.ok) throw new Error(r.message);
      view = await getEncounterView(prisma, userId, s.value.id);
    }
    expect(view!.status).not.toBe("active");
    const row = await prisma.encounter.findUniqueOrThrow({ where: { id: s.value.id } });
    expect(row.rewardsApplied).toBe(true);
    const c = await prisma.character.findUniqueOrThrow({ where: { id: characterId } });
    expect(c.hp).toBeGreaterThanOrEqual(1);
    if (view!.status === "victory") expect(c.xp).toBe(view!.state.rewards!.xp);
    expect(await takeAction(prisma, userId, s.value.id, { type: "defend" })).toMatchObject({ ok: false });
  });

  it("validates actions, ownership and one active fight at a time", async () => {
    const { userId, characterId } = await setup();
    const other = await registerUser(prisma, { email: "vilgax@example.com", username: "vilgax", password: "hero1234" });
    if (!other.ok) throw new Error("register");
    const s = await startEncounter(prisma, userId, characterId, "alley-ambush", seededRng(1));
    if (!s.ok) throw new Error(s.message);
    expect(await startEncounter(prisma, userId, characterId, "drone-patrol")).toMatchObject({ ok: false, code: "ALREADY" });
    expect(await takeAction(prisma, other.user.id, s.value.id, { type: "defend" })).toMatchObject({ ok: false, code: "NOT_FOUND" });
    expect(await takeAction(prisma, userId, s.value.id, { type: "attack", targetId: "p1" })).toMatchObject({ ok: false });
    expect(await startEncounter(prisma, userId, characterId, "bounty")).toMatchObject({ ok: false });
  });
});
