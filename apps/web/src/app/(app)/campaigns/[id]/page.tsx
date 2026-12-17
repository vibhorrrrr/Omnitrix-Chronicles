import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCampaign, recentEvents, signRealtimeToken } from "@omnitrix/campaigns";
import { getPrisma } from "@omnitrix/database";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { CampaignRoom } from "@/components/campaigns/room";
import { CharacterPicker, DangerZone, InviteForm, MemberActions, RevokeInvite } from "@/components/campaigns/forms";
import { requireUser } from "@/server/auth/session";
import { playerView, type Objective } from "@/server/gm/service";

export const metadata: Metadata = { title: "Campaign lobby" };

export default async function CampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const prisma = getPrisma();
  const found = await getCampaign(prisma, user.id, id);
  if (!found) notFound();
  const { campaign, role } = found;
  const isGM = role === "GM";
  const [events, view, characters] = await Promise.all([
    recentEvents(prisma, id),
    playerView(prisma, user.id, id),
    prisma.character.findMany({ where: { userId: user.id }, select: { id: true, name: true, level: true }, orderBy: { createdAt: "asc" } }),
  ]);
  const mine = campaign.members.find((m) => m.userId === user.id)!;
  const token = signRealtimeToken(user.id, process.env.AUTH_SECRET ?? "");
  const realtimeUrl = process.env.NEXT_PUBLIC_REALTIME_URL ?? "http://localhost:4000";

  return (
    <div className="space-y-6">
      <Link href="/campaigns" className="text-sm text-muted hover:text-ink">← All campaigns</Link>
      <header>
        <p className="font-display text-xs uppercase tracking-[0.35em] text-plasma">{isGM ? "You are the Game Master" : "Campaign lobby"}</p>
        <h1 className="mt-2 font-display text-3xl font-bold">{campaign.name}</h1>
        {campaign.description && <p className="mt-1 max-w-prose text-sm text-muted">{campaign.description}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          {isGM && <Link href={`/campaigns/${id}/gm`} className="rounded-md bg-cyan px-4 py-2 text-sm font-semibold text-void hover:bg-cyan/85">GM dashboard</Link>}
          {view?.encounter && (
            <Link href={`/campaigns/${id}/encounter`} className="rounded-md bg-danger/90 px-4 py-2 text-sm font-semibold text-void hover:bg-danger">
              {view.encounter.status === "PAUSED" ? "Fight paused" : "Join the fight"}: {view.encounter.name}
            </Link>
          )}
        </div>
      </header>
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <CampaignRoom campaignId={id} me={{ id: user.id, username: user.username }} token={token} url={realtimeUrl} initialEvents={events} />
        <aside className="space-y-6">
          <Card>
            <CardTitle>Party</CardTitle>
            <ul className="mt-3 space-y-2 text-sm">
              {campaign.members.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-2 rounded-md bg-panel-raised px-3 py-2">
                  <span>
                    <span className="font-semibold">{m.user.username}</span>
                    <span className="ml-2 text-xs uppercase tracking-wider text-muted">{m.role === "GM" ? "GM" : "Player"}</span>
                    {m.character && <span className="block text-xs text-muted">{m.character.name} · level {m.character.level}</span>}
                  </span>
                  <MemberActions campaignId={id} userId={m.userId} canRemove={m.userId !== campaign.ownerId && (isGM || m.userId === user.id)} self={m.userId === user.id} />
                </li>
              ))}
            </ul>
          </Card>
          {view && view.quests.length > 0 && (
            <Card>
              <CardTitle>Quests</CardTitle>
              <ul className="mt-3 space-y-3 text-sm">
                {view.quests.map((q) => (
                  <li key={q.id}>
                    <span className="font-semibold">{q.title}</span>{" "}
                    <span className={q.status === "COMPLETED" ? "text-xs uppercase text-plasma" : q.status === "FAILED" ? "text-xs uppercase text-danger" : "text-xs uppercase text-cyan"}>{q.status.toLowerCase()}</span>
                    {q.description && <span className="block text-xs text-muted">{q.description}</span>}
                    <ul className="mt-1 space-y-0.5 text-xs">
                      {(q.objectives as Objective[]).map((o) => <li key={o.id} className={o.done ? "text-muted line-through" : ""}>{o.done ? "✓" : "○"} {o.text}</li>)}
                    </ul>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {view && view.npcs.length > 0 && (
            <Card>
              <CardTitle>People you have met</CardTitle>
              <ul className="mt-3 space-y-2 text-sm">
                {view.npcs.map((n) => (
                  <li key={n.id}>
                    <span className="font-semibold">{n.name}</span> <span className="text-xs uppercase text-muted">{n.disposition.toLowerCase()}</span>
                    {n.description && <span className="block text-xs text-muted">{n.description}</span>}
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card>
            <CardTitle>Your character</CardTitle>
            <CharacterPicker campaignId={id} current={mine.characterId} characters={characters} />
          </Card>
          {isGM && (
            <Card>
              <CardTitle>Invite players</CardTitle>
              <CardDescription>Invites expire after 7 days.</CardDescription>
              <InviteForm campaignId={id} />
              {campaign.invites.length > 0 && (
                <ul className="mt-4 space-y-2 text-sm">
                  {campaign.invites.map((i) => (
                    <li key={i.id} className="flex items-center justify-between">
                      <span>{i.recipient.username} <span className="text-xs text-muted">pending</span></span>
                      <RevokeInvite campaignId={id} inviteId={i.id} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
          {campaign.ownerId === user.id && <DangerZone campaignId={id} />}
        </aside>
      </div>
    </div>
  );
}
