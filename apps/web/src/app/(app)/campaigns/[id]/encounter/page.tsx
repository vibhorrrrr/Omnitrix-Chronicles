import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPrisma } from "@omnitrix/database";
import { ALIENS, ITEMS } from "@omnitrix/content";
import type { CombatState } from "@omnitrix/combat";
import { getCampaign, signRealtimeToken } from "@omnitrix/campaigns";
import { Card, CardDescription } from "@/components/ui/card";
import { GroupBattle } from "@/components/gm/group-battle";
import { LiveRefresh } from "@/components/campaigns/live-refresh";
import { requireUser } from "@/server/auth/session";
import { realtimeUrl } from "@/server/realtime";

export const metadata: Metadata = { title: "Encounter" };

export default async function EncounterPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const prisma = getPrisma();
  const found = await getCampaign(prisma, user.id, id);
  if (!found) notFound();
  // The live fight, or the most recent one so players can see how it ended.
  const shown =
    (await prisma.campaignEncounter.findFirst({ where: { campaignId: id, status: { in: ["ACTIVE", "PAUSED"] } } })) ??
    (await prisma.campaignEncounter.findFirst({ where: { campaignId: id, status: "ENDED" }, orderBy: { updatedAt: "desc" } }));
  const state = shown?.state as unknown as CombatState | undefined;
  const myCharacterIds = new Set((await prisma.character.findMany({ where: { userId: user.id }, select: { id: true } })).map((c) => c.id));
  const meFighter = state?.fighters.find((f) => f.side === "player" && myCharacterIds.has(f.refId)) ?? null;
  const items = Object.fromEntries(ITEMS.map((i) => [i.id, i.name]));

  return (
    <div className="space-y-6">
      <Link href={`/campaigns/${id}`} className="text-sm text-muted hover:text-ink">← Back to the table</Link>
      <header>
        <p className="font-display text-xs uppercase tracking-[0.35em] text-danger">Encounter</p>
        <h1 className="mt-2 font-display text-3xl font-bold">{shown?.name ?? "No fight right now"}</h1>
        {found.role === "GM" && <p className="mt-1 text-sm text-muted">You are watching as Game Master. Pause, skip turns or end the fight from the <Link className="text-cyan hover:underline" href={`/campaigns/${id}/gm`}>GM dashboard</Link>.</p>}
      </header>
      <LiveRefresh campaignId={id} lastSeq={(await prisma.campaign.findUnique({ where: { id }, select: { lastSeq: true } }))?.lastSeq ?? 0} token={signRealtimeToken(user.id, process.env.AUTH_SECRET ?? "")} url={realtimeUrl()} />
      {!shown || !state ? (
        <Card><CardDescription>The Game Master hasn&apos;t started an encounter yet.</CardDescription></Card>
      ) : (
        <GroupBattle campaignId={id} encounterId={shown.id} state={state} aliens={ALIENS} items={items} meFighterId={meFighter?.id ?? null}
          notice={shown.status === "PAUSED" ? "Paused by the Game Master" : undefined} />
      )}
    </div>
  );
}
