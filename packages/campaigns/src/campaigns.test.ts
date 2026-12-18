import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { scriptedRng } from "@omnitrix/dice";
import { createTestPrisma, makeUser, resetDatabase } from "../tests/db";
import {
  INVITE_TTL_MS, appendEvent, chooseCharacter, createCampaign, deleteCampaign, eventsSince, getCampaign, inviteByUsername, listMyCampaigns,
  listMyInvites, messageRateLimited, postChat, postRoll, removeMember, respondToInvite, revokeInvite, signRealtimeToken, touchPresence, verifyRealtimeToken,
} from "./index";

const prisma = createTestPrisma();
beforeEach(() => resetDatabase(prisma));
afterAll(() => prisma.$disconnect());

async function table() {
  const gm = await makeUser(prisma, "Grandpa_Max");
  const ben = await makeUser(prisma, "ben10");
  const gwen = await makeUser(prisma, "gwen");
  const c = await createCampaign(prisma, gm.id, { name: "Rust Bucket Road Trip" });
  if (!c.ok) throw new Error(c.message);
  return { gm, ben, gwen, id: c.value.id };
}

async function join(campaignId: string, gmId: string, user: { id: string; username: string }) {
  const inv = await inviteByUsername(prisma, gmId, campaignId, user.username);
  if (!inv.ok) throw new Error(inv.message);
  const r = await respondToInvite(prisma, user.id, inv.value.id, true);
  if (!r.ok) throw new Error(r.message);
}

describe("campaigns and memberships", () => {
  it("makes the creator a GM and validates input", async () => {
    const { gm, ben, id } = await table();
    expect((await getCampaign(prisma, gm.id, id))?.role).toBe("GM");
    expect(await getCampaign(prisma, ben.id, id)).toBeNull();
    expect(await createCampaign(prisma, gm.id, { name: "x" })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect((await listMyCampaigns(prisma, gm.id)).map((c) => c.id)).toEqual([id]);
    expect(await listMyCampaigns(prisma, ben.id)).toEqual([]);
  });

  it("enforces GM-only and owner-only actions", async () => {
    const { gm, ben, gwen, id } = await table();
    await join(id, gm.id, ben);
    expect(await inviteByUsername(prisma, ben.id, id, "gwen")).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await removeMember(prisma, ben.id, id, gm.id)).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await deleteCampaign(prisma, ben.id, id)).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await inviteByUsername(prisma, gwen.id, id, "ben10")).toMatchObject({ ok: false, code: "NOT_FOUND" });
    expect(await removeMember(prisma, ben.id, id, ben.id)).toMatchObject({ ok: true });
    expect(await getCampaign(prisma, ben.id, id)).toBeNull();
    expect(await deleteCampaign(prisma, gm.id, id)).toMatchObject({ ok: true });
  });

  it("lets players bring only their own character", async () => {
    const { gm, ben, id } = await table();
    await join(id, gm.id, ben);
    const theirs = await prisma.character.create({ data: { userId: gm.id, name: "Max", avatar: "max", strength: 4, agility: 4, intelligence: 4, defence: 4, luck: 4, hp: 20, energy: 20 } });
    const mine = await prisma.character.create({ data: { userId: ben.id, name: "Ben", avatar: "ben", strength: 4, agility: 4, intelligence: 4, defence: 4, luck: 4, hp: 20, energy: 20 } });
    expect(await chooseCharacter(prisma, ben.id, id, theirs.id)).toMatchObject({ ok: false, code: "NOT_FOUND" });
    expect(await chooseCharacter(prisma, ben.id, id, mine.id)).toMatchObject({ ok: true });
  });
});

describe("invitations", () => {
  it("invites by username, case-insensitively, and accepts once", async () => {
    const { gm, ben, id } = await table();
    const inv = await inviteByUsername(prisma, gm.id, id, "BEN10");
    if (!inv.ok) throw new Error(inv.message);
    expect(await inviteByUsername(prisma, gm.id, id, "ben10")).toMatchObject({ ok: false, code: "CONFLICT" });
    expect((await listMyInvites(prisma, ben.id)).length).toBe(1);
    expect(await respondToInvite(prisma, gm.id, inv.value.id, true)).toMatchObject({ ok: false, code: "NOT_FOUND" });
    const [a, b] = await Promise.all([respondToInvite(prisma, ben.id, inv.value.id, true), respondToInvite(prisma, ben.id, inv.value.id, true)]);
    expect([a.ok, b.ok].filter(Boolean)).toHaveLength(1);
    expect((await getCampaign(prisma, ben.id, id))?.role).toBe("PLAYER");
    expect(await inviteByUsername(prisma, gm.id, id, "ben10")).toMatchObject({ ok: false, code: "CONFLICT" });
  });

  it("supports decline, revoke and expiry", async () => {
    const { gm, ben, gwen, id } = await table();
    const a = await inviteByUsername(prisma, gm.id, id, "ben10");
    const b = await inviteByUsername(prisma, gm.id, id, "gwen");
    if (!a.ok || !b.ok) throw new Error("invite");
    expect(await respondToInvite(prisma, ben.id, a.value.id, false)).toMatchObject({ ok: true });
    expect(await getCampaign(prisma, ben.id, id)).toBeNull();
    expect(await revokeInvite(prisma, gm.id, b.value.id)).toMatchObject({ ok: true });
    expect(await respondToInvite(prisma, gwen.id, b.value.id, true)).toMatchObject({ ok: false, code: "CONFLICT" });

    const old = new Date(Date.now() - INVITE_TTL_MS - 1000);
    const c = await inviteByUsername(prisma, gm.id, id, "gwen", old);
    if (!c.ok) throw new Error(c.message);
    expect(await listMyInvites(prisma, gwen.id)).toEqual([]);
    expect(await respondToInvite(prisma, gwen.id, c.value.id, true)).toMatchObject({ ok: false, message: "This invite has expired." });
    expect(await inviteByUsername(prisma, gm.id, id, "gwen")).toMatchObject({ ok: true });
  });
});

describe("event log", () => {
  it("numbers events without gaps, even under concurrency", async () => {
    const { gm, id } = await table();
    await Promise.all(Array.from({ length: 20 }, (_, i) => appendEvent(prisma, id, gm.id, "chat", { text: `m${i}` })));
    const r = await eventsSince(prisma, gm.id, id, 0);
    if (!r.ok) throw new Error(r.message);
    expect(r.value.events.map((e) => e.seq)).toEqual(Array.from({ length: 21 }, (_, i) => i + 1));
    expect(r.value.lastSeq).toBe(21);
  });

  it("recovers exactly the missed events after a given seq, in pages", async () => {
    const { gm, ben, id } = await table();
    for (let i = 0; i < 5; i++) await postChat(prisma, gm.id, id, `hello ${i}`);
    const r = await eventsSince(prisma, gm.id, id, 3, 2);
    if (!r.ok) throw new Error(r.message);
    expect(r.value.events.map((e) => e.seq)).toEqual([4, 5]);
    expect(r.value.hasMore).toBe(true);
    expect(await eventsSince(prisma, ben.id, id, 0)).toMatchObject({ ok: false, code: "NOT_FOUND" });
  });

  it("validates chat and rolls dice on the server", async () => {
    const { gm, ben, id } = await table();
    expect(await postChat(prisma, gm.id, id, "   ")).toMatchObject({ ok: false });
    expect(await postChat(prisma, gm.id, id, "x".repeat(501))).toMatchObject({ ok: false });
    expect(await postChat(prisma, ben.id, id, "hi")).toMatchObject({ ok: false, code: "NOT_FOUND" });
    const r = await postRoll(prisma, gm.id, id, "2d6+1", "Perception", scriptedRng([3, 5]));
    expect(r).toMatchObject({ ok: true, value: { type: "dice", payload: { notation: "2d6+1", dice: [3, 5], total: 9, label: "Perception" } } });
    expect(await postRoll(prisma, gm.id, id, "7d7")).toMatchObject({ ok: false, code: "VALIDATION" });
  });
});

describe("realtime tokens", () => {
  it("accepts valid tokens and rejects forged, expired or foreign ones", () => {
    const t = signRealtimeToken("user-1", "secret-a", 60);
    expect(verifyRealtimeToken(t, "secret-a")).toBe("user-1");
    expect(verifyRealtimeToken(t, "secret-b")).toBeNull();
    expect(verifyRealtimeToken(t, "secret-a", Date.now() + 61_000)).toBeNull();
    const [body, mac] = t.split(".");
    const forged = Buffer.from(JSON.stringify({ sub: "admin", exp: 9e9 })).toString("base64url");
    expect(verifyRealtimeToken(`${forged}.${mac}`, "secret-a")).toBeNull();
    expect(verifyRealtimeToken(`${body}`, "secret-a")).toBeNull();
    expect(verifyRealtimeToken(42, "secret-a")).toBeNull();
  });
});

describe("polling mode", () => {
  it("tracks presence from recent polls and limits message floods", async () => {
    const { gm, ben, id } = await table();
    await join(id, gm.id, ben);
    expect((await touchPresence(prisma, id, gm.id)).map((u) => u.username)).toEqual(["Grandpa_Max"]);
    expect((await touchPresence(prisma, id, ben.id)).map((u) => u.username)).toEqual(["ben10", "Grandpa_Max"]);
    expect((await touchPresence(prisma, id, ben.id, new Date(Date.now() + 20_000))).map((u) => u.username)).toEqual(["ben10"]);
    for (let i = 0; i < 7; i++) await postChat(prisma, ben.id, id, `m${i}`);
    expect(await messageRateLimited(prisma, id, ben.id)).toBe(false);
    await postRoll(prisma, ben.id, id, "1d6");
    expect(await messageRateLimited(prisma, id, ben.id)).toBe(true);
    expect(await messageRateLimited(prisma, id, gm.id)).toBe(false);
  });
});
