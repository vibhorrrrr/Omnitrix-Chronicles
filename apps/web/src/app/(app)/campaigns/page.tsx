import type { Metadata } from "next";
import Link from "next/link";
import { listMyCampaigns, listMyInvites } from "@omnitrix/campaigns";
import { getPrisma } from "@omnitrix/database";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { CreateCampaignForm, InviteResponse } from "@/components/campaigns/forms";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Campaigns" };

export default async function CampaignsPage() {
  const user = await requireUser();
  const prisma = getPrisma();
  const [campaigns, invites] = await Promise.all([listMyCampaigns(prisma, user.id), listMyInvites(prisma, user.id)]);
  return (
    <div className="space-y-8">
      <header>
        <p className="font-display text-xs uppercase tracking-[0.35em] text-plasma">Multiplayer</p>
        <h1 className="mt-2 font-display text-3xl font-bold">Campaigns</h1>
        <p className="mt-1 text-sm text-muted">Start a campaign as Game Master, or join one you were invited to.</p>
      </header>

      {invites.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-semibold">Invitations</h2>
          {invites.map((i) => (
            <Card key={i.id} className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>{i.campaign.name}</CardTitle>
                <CardDescription>From {i.sender.username} · expires {i.expiresAt.toLocaleDateString()}</CardDescription>
              </div>
              <InviteResponse inviteId={i.id} />
            </Card>
          ))}
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <section className="space-y-3">
          <h2 className="font-display text-lg font-semibold">Your campaigns</h2>
          {campaigns.length === 0 ? (
            <Card><CardDescription>No campaigns yet. Create one, then invite your friends by username.</CardDescription></Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {campaigns.map((c) => (
                <Link key={c.id} href={`/campaigns/${c.id}`} className="block rounded-xl focus-visible:outline-2 focus-visible:outline-plasma">
                  <Card className="h-full transition-colors hover:border-plasma/60">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle>{c.name}</CardTitle>
                      <span className="text-xs uppercase tracking-wider text-plasma">{c.members[0]?.role === "GM" ? "GM" : "Player"}</span>
                    </div>
                    {c.description && <CardDescription className="mt-1 line-clamp-2">{c.description}</CardDescription>}
                    <p className="mt-3 text-xs text-muted">{c._count.members} member{c._count.members === 1 ? "" : "s"} · GM {c.owner.username}</p>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </section>
        <Card className="self-start">
          <CardTitle>New campaign</CardTitle>
          <CreateCampaignForm />
        </Card>
      </div>
    </div>
  );
}
