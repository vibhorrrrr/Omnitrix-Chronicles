import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { io as connect, type Socket } from "socket.io-client";
import { createCampaign, inviteByUsername, notifyRealtime, postChat, removeMember, respondToInvite, signRealtimeToken } from "@omnitrix/campaigns";
import { createTestPrisma, makeUser, resetDatabase } from "@omnitrix/campaigns/testing";
import { createRealtimeServer } from "./realtime";

const SECRET = "test-secret";
const prisma = createTestPrisma();
const { http, io } = createRealtimeServer({ prisma, secret: SECRET });
let url = "";
const sockets: Socket[] = [];

beforeAll(() => new Promise<void>((r) => http.listen(0, () => { url = `http://localhost:${(http.address() as AddressInfo).port}`; r(); })));
afterAll(async () => { await io.close(); await prisma.$disconnect(); });
beforeEach(() => resetDatabase(prisma));
afterEach(() => { sockets.splice(0).forEach((s) => s.disconnect()); });

function client(token: string): Socket {
  const s = connect(url, { auth: { token }, transports: ["websocket"], forceNew: true, reconnection: false });
  sockets.push(s);
  return s;
}
const connected = (s: Socket) => new Promise<void>((ok, bad) => { s.once("connect", ok); s.once("connect_error", bad); });
const call = <T = any>(s: Socket, ev: string, p: object) => s.timeout(3000).emitWithAck(ev, p) as Promise<T>;
const next = <T = any>(s: Socket, ev: string, pred: (x: T) => boolean = () => true) =>
  new Promise<T>((ok) => { const h = (x: T) => { if (pred(x)) { s.off(ev, h); ok(x); } }; s.on(ev, h); });

async function table() {
  const gm = await makeUser(prisma, "max");
  const ben = await makeUser(prisma, "ben");
  const outsider = await makeUser(prisma, "vilgax");
  const c = await createCampaign(prisma, gm.id, { name: "Summer Road Trip" });
  if (!c.ok) throw new Error(c.message);
  const inv = await inviteByUsername(prisma, gm.id, c.value.id, "ben");
  if (!inv.ok) throw new Error(inv.message);
  await respondToInvite(prisma, ben.id, inv.value.id, true);
  return { gm, ben, outsider, id: c.value.id };
}

describe("realtime server", () => {
  it("rejects connections without a valid token", async () => {
    await expect(connected(client("nope"))).rejects.toThrow("unauthorized");
    await expect(connected(client(signRealtimeToken("ghost", SECRET)))).rejects.toThrow("unauthorized");
    await expect(connected(client(signRealtimeToken("x", "other-secret")))).rejects.toThrow("unauthorized");
  });

  it("only lets members join a campaign room", async () => {
    const { outsider, id } = await table();
    const s = client(signRealtimeToken(outsider.id, SECRET));
    await connected(s);
    expect(await call(s, "join", { campaignId: id })).toEqual({ ok: false, error: "Campaign not found." });
    expect(await call(s, "chat", { campaignId: id, text: "hi" })).toMatchObject({ ok: false });
  });

  it("broadcasts chat and dice to everyone in the room and tracks presence", async () => {
    const { gm, ben, id } = await table();
    const a = client(signRealtimeToken(gm.id, SECRET));
    const b = client(signRealtimeToken(ben.id, SECRET));
    await Promise.all([connected(a), connected(b)]);
    const joinedA = await call(a, "join", { campaignId: id });
    expect(joinedA.ok).toBe(true);
    expect(joinedA.events.map((e: any) => e.type)).toEqual(["system", "system"]);

    const bothOnline = next<any>(a, "presence", (p) => p.online.length === 2);
    await call(b, "join", { campaignId: id });
    expect((await bothOnline).online.map((u: any) => u.username)).toEqual(["ben", "max"]);

    const heard = next<any>(b, "event", (e) => e.type === "chat");
    expect(await call(a, "chat", { campaignId: id, text: "Hero time!" })).toMatchObject({ ok: true });
    expect(await heard).toMatchObject({ campaignId: id, type: "chat", seq: 3, author: { username: "max" }, payload: { text: "Hero time!" } });

    const rolled = next<any>(a, "event", (e) => e.type === "dice");
    const r = await call(b, "roll", { campaignId: id, notation: "1d20+2", label: "Stealth" });
    expect(r.ok).toBe(true);
    const ev = await rolled;
    expect(ev.payload.total).toBe(ev.payload.dice[0] + 2);
    expect(ev.payload.label).toBe("Stealth");
    expect(await call(b, "roll", { campaignId: id, notation: "banana" })).toMatchObject({ ok: false });

    const left = next<any>(a, "presence", (p) => p.online.length === 1);
    b.disconnect();
    expect((await left).online.map((u: any) => u.username)).toEqual(["max"]);
  });

  it("recovers missed events after a reconnect", async () => {
    const { gm, ben, id } = await table();
    const b = client(signRealtimeToken(ben.id, SECRET));
    await connected(b);
    const first = await call(b, "join", { campaignId: id });
    const seen = first.lastSeq as number;
    b.disconnect();

    // While ben is offline, the GM keeps talking (persisted, not delivered).
    for (const text of ["Where did Ben go?", "Gwen, check the map."]) await postChat(prisma, gm.id, id, text);

    const back = client(signRealtimeToken(ben.id, SECRET));
    await connected(back);
    const rejoin = await call(back, "join", { campaignId: id, afterSeq: seen });
    expect(rejoin.events.map((e: any) => e.payload.text)).toEqual(["Where did Ben go?", "Gwen, check the map."]);
    expect(rejoin.events.map((e: any) => e.seq)).toEqual([seen + 1, seen + 2]);
    expect(rejoin.lastSeq).toBe(seen + 2);
    expect((await call(back, "sync", { campaignId: id, afterSeq: rejoin.lastSeq })).events).toEqual([]);
  });
});

describe("internal notify", () => {
  it("broadcasts events written by the web app, and requires a service token", async () => {
    const { gm, ben, id } = await table();
    const a = client(signRealtimeToken(gm.id, SECRET));
    await connected(a);
    await call(a, "join", { campaignId: id });
    expect(await notifyRealtime(id, { url, secret: "wrong" })).toBe(false);
    const post = (token: string) => fetch(`${url}/internal/notify`, { method: "POST", headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ campaignId: id }) });
    expect((await post(signRealtimeToken(gm.id, SECRET))).status).toBe(401);

    const heard = next<any>(a, "event", (e) => e.payload.text === "ben was removed from the campaign.");
    await removeMember(prisma, gm.id, id, ben.id);
    expect(await notifyRealtime(id, { url, secret: SECRET })).toBe(true);
    expect(await heard).toMatchObject({ type: "system", campaignId: id });
  });
});

describe("flood control", () => {
  it("limits chat and dice per connection", async () => {
    const { gm, id } = await table();
    const a = client(signRealtimeToken(gm.id, SECRET));
    await connected(a);
    await call(a, "join", { campaignId: id });
    const results = [];
    for (let i = 0; i < 10; i++) results.push(await call(a, i % 2 ? "roll" : "chat", { campaignId: id, text: `spam ${i}`, notation: "1d6" }));
    expect(results.filter((r) => r.ok)).toHaveLength(8);
    expect(results.at(-1)).toEqual({ ok: false, error: "Slow down a little." });
  });
});
