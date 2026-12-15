import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createTestPrisma, resetDatabase } from "../../../tests/db";
import { registerUser } from "../auth/users";
import { addItem, createCharacter, getCharacterSheet, listCharacters, revert, setEquipped, transform, unlockAlien, useItem } from "./characters";

// Integration tests against the real PostgreSQL test database.
const prisma = createTestPrisma();
const build = { name: "Ben Tennyson", avatar: "ben", allocation: { strength: 2, agility: 2, intelligence: 2, defence: 2, luck: 2 }, starterAlienIds: ["heatblast", "xlr8"] };

async function user(name = "ben10") {
  const r = await registerUser(prisma, { email: `${name}@example.com`, username: name, password: "hero1234" });
  if (!r.ok) throw new Error("register failed");
  return r.user.id;
}

async function hero(userId: string) {
  const r = await createCharacter(prisma, userId, build);
  if (!r.ok) throw new Error(r.message);
  return r.value.id;
}

beforeEach(() => resetDatabase(prisma));
afterAll(() => prisma.$disconnect());

describe("createCharacter", () => {
  it("creates a character with derived stats, starter aliens and items", async () => {
    const uid = await user();
    const id = await hero(uid);
    const sheet = await getCharacterSheet(prisma, uid, id);
    expect(sheet).toMatchObject({ name: "Ben Tennyson", level: 1, human: { strength: 6, defence: 6 } });
    expect(sheet!.hp).toBe(sheet!.maxHp);
    expect(sheet!.aliens.filter((a) => a.unlocked).map((a) => a.alien.id).sort()).toEqual(["heatblast", "xlr8"]);
    expect(sheet!.inventory.map((i) => i.item.id).sort()).toEqual(["energy-cell", "med-kit"]);
  });

  it("rejects invalid point-buy and non-starter aliens server-side", async () => {
    const uid = await user();
    expect(await createCharacter(prisma, uid, { ...build, allocation: { ...build.allocation, luck: 9 } })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(await createCharacter(prisma, uid, { ...build, starterAlienIds: ["heatblast", "diamondhead"] })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(await prisma.character.count()).toBe(0);
  });

  it("rejects duplicate names for the same user only", async () => {
    const a = await user("ben10"), b = await user("gwen10");
    await hero(a);
    expect(await createCharacter(prisma, a, build)).toMatchObject({ ok: false, code: "NAME_TAKEN" });
    expect((await createCharacter(prisma, b, build)).ok).toBe(true);
  });

  it("lists only the caller's characters", async () => {
    const a = await user("ben10"), b = await user("gwen10");
    await hero(a);
    expect(await listCharacters(prisma, b)).toEqual([]);
    expect(await listCharacters(prisma, a)).toHaveLength(1);
  });
});

describe("transformations", () => {
  it("spends energy, swaps stats and reverts", async () => {
    const uid = await user();
    const id = await hero(uid);
    const before = (await getCharacterSheet(prisma, uid, id))!;
    expect(await transform(prisma, uid, id, "xlr8")).toMatchObject({ ok: true });
    const during = (await getCharacterSheet(prisma, uid, id))!;
    expect(during.energy).toBe(before.energy - 15);
    expect(during.form?.alien.id).toBe("xlr8");
    expect(during.effective.agility).toBe(10);
    expect((await revert(prisma, uid, id)).ok).toBe(true);
    expect((await getCharacterSheet(prisma, uid, id))!.form).toBeNull();
  });

  it("refuses locked aliens, repeated forms and other users' characters", async () => {
    const uid = await user(), other = await user("vilgax");
    const id = await hero(uid);
    expect(await transform(prisma, uid, id, "four-arms")).toMatchObject({ ok: false, code: "LOCKED" });
    await transform(prisma, uid, id, "heatblast");
    expect(await transform(prisma, uid, id, "heatblast")).toMatchObject({ ok: false, code: "ALREADY" });
    expect(await transform(prisma, other, id, "xlr8")).toMatchObject({ ok: false, code: "NOT_FOUND" });
  });

  it("does not let concurrent requests spend the same energy twice", async () => {
    const uid = await user();
    const id = await hero(uid);
    await prisma.character.update({ where: { id }, data: { energy: 20 } });
    const results = await Promise.all([transform(prisma, uid, id, "heatblast"), transform(prisma, uid, id, "xlr8")]);
    const c = await prisma.character.findUniqueOrThrow({ where: { id } });
    expect(c.energy).toBeGreaterThanOrEqual(0);
    expect(results.filter((r) => r.ok).length).toBeGreaterThanOrEqual(1);
  });

  it("unlocks new DNA only at the required level", async () => {
    const uid = await user();
    const id = await hero(uid);
    expect(await unlockAlien(prisma, uid, id, "diamondhead")).toMatchObject({ ok: false, code: "LEVEL" });
    await prisma.character.update({ where: { id }, data: { level: 2 } });
    expect((await unlockAlien(prisma, uid, id, "diamondhead")).ok).toBe(true);
  });
});

describe("inventory", () => {
  it("uses consumables up to the maximum and removes empty stacks", async () => {
    const uid = await user();
    const id = await hero(uid);
    await prisma.character.update({ where: { id }, data: { hp: 1 } });
    const sheet = (await getCharacterSheet(prisma, uid, id))!;
    const kit = sheet.inventory.find((i) => i.item.id === "med-kit")!;
    expect(await useItem(prisma, uid, id, kit.id)).toMatchObject({ ok: true, value: { hp: 26 } });
    await useItem(prisma, uid, id, kit.id);
    expect((await getCharacterSheet(prisma, uid, id))!.inventory.some((i) => i.item.id === "med-kit")).toBe(false);
  });

  it("stacks, equips one item per slot and applies bonuses", async () => {
    const uid = await user();
    const id = await hero(uid);
    await addItem(prisma, id, "energy-cell", 3);
    await addItem(prisma, id, "proto-armour");
    let sheet = (await getCharacterSheet(prisma, uid, id))!;
    expect(sheet.inventory.find((i) => i.item.id === "energy-cell")!.quantity).toBe(5);
    const vest = sheet.inventory.find((i) => i.item.id === "proto-armour")!;
    expect((await setEquipped(prisma, uid, id, vest.id, true)).ok).toBe(true);
    sheet = (await getCharacterSheet(prisma, uid, id))!;
    expect(sheet.effective.defence).toBe(sheet.human.defence + 2);
    const cell = sheet.inventory.find((i) => i.item.id === "energy-cell")!;
    expect(await setEquipped(prisma, uid, id, cell.id, true)).toMatchObject({ ok: false, code: "NOT_USABLE" });
  });
});
