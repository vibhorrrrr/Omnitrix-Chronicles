import type { Metadata } from "next";
import { listMyCampaigns, listMyInvites } from "@omnitrix/campaigns";
import { getPrisma } from "@omnitrix/database";
import { CampaignsPanel } from "@/components/dashboard/campaigns-panel";
import { DiceLog, type DiceRollSummary } from "@/components/dashboard/dice-log";
import { HeroesPanel } from "@/components/dashboard/heroes-panel";
import { IdStrip } from "@/components/dashboard/id-strip";
import { requireUser } from "@/server/auth/session";
import { MAX_CHARACTERS_PER_USER, listCharacters } from "@/server/game/characters";

export const metadata: Metadata = { title: "Dashboard" };

function readPayload(payload: unknown) {
  const p = (payload && typeof payload === "object" ? payload : {}) as Record<string, unknown>;
  return {
    notation: typeof p.notation === "string" ? p.notation : "?",
    total: typeof p.total === "number" ? p.total : null,
    label: typeof p.label === "string" && p.label ? p.label : null,
  };
}

export default async function DashboardPage() {
  const user = await requireUser();
  const prisma = getPrisma();
  const [heroes, campaigns, invites, diceEvents] = await Promise.all([
    listCharacters(prisma, user.id),
    listMyCampaigns(prisma, user.id),
    listMyInvites(prisma, user.id),
    prisma.campaignEvent.findMany({
      where: { type: "dice", campaign: { members: { some: { userId: user.id } } } },
      include: { author: { select: { username: true } }, campaign: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);

  const rolls: DiceRollSummary[] = diceEvents.map((e) => ({
    id: e.id,
    campaign: e.campaign,
    author: e.author?.username ?? null,
    at: e.createdAt,
    ...readPayload(e.payload),
  }));

  return (
    <div className="space-y-6 pt-8 sm:pt-10">
      <header className="space-y-4">
        <div>
          <p className="readout text-phosphor">Field device · Command deck</p>
          <h1 className="mt-2 font-display text-3xl font-bold uppercase tracking-wide sm:text-4xl">
            Welcome, <span className="break-all">{user.username}</span>
          </h1>
        </div>
        <IdStrip user={user} />
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <HeroesPanel heroes={heroes} max={MAX_CHARACTERS_PER_USER} />
        <CampaignsPanel
          campaigns={campaigns.map((c) => ({ id: c.id, name: c.name, role: c.members[0]?.role, members: c._count.members }))}
          invites={invites.length}
        />
        <DiceLog rolls={rolls} hasCampaigns={campaigns.length > 0} />
      </div>
    </div>
  );
}
