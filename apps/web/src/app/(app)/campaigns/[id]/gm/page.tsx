import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPrisma } from "@omnitrix/database";
import { ALIENS, ITEMS, RULES } from "@omnitrix/content";
import { maxEnergy, maxHp } from "@omnitrix/shared-types";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { ActionButton, EncounterForm, NarrationForm, NpcForm, QuestForm, RewardForm } from "@/components/gm/panels";
import { Meter } from "@/components/game/meters";
import { requireUser } from "@/server/auth/session";
import * as A from "@/server/gm/actions";
import { ENEMY_OPTIONS, gmOverview, type EnemyGroup, type Objective } from "@/server/gm/service";

export const metadata: Metadata = { title: "GM dashboard" };

const STATUS_STYLE: Record<string, string> = { DRAFT: "text-muted", ACTIVE: "text-cyan", PAUSED: "text-amber-300", COMPLETED: "text-plasma", FAILED: "text-danger", ENDED: "text-muted" };

export default async function GmPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const data = await gmOverview(getPrisma(), user.id, id);
  if (!data) notFound();
  const { campaign, party, npcs, quests, encounters } = data;
  const items = ITEMS.map((i) => ({ id: i.id, name: i.name }));
  const enemyName = new Map(ENEMY_OPTIONS.map((e) => [e.id, e.name]));
  const live = encounters.find((e) => e.status === "ACTIVE" || e.status === "PAUSED");

  return (
    <div className="space-y-6">
      <Link href={`/campaigns/${id}`} className="text-sm text-muted hover:text-ink">← Back to the table</Link>
      <header>
        <p className="font-display text-xs uppercase tracking-[0.35em] text-plasma">Game Master dashboard</p>
        <h1 className="mt-2 font-display text-3xl font-bold">{campaign.name}</h1>
        <p className="mt-1 text-sm text-muted">
          {campaign.members.length} members · {party.length} characters at the table · {quests.filter((q) => q.status === "ACTIVE").length} active quest{quests.filter((q) => q.status === "ACTIVE").length === 1 ? "" : "s"}
          {live ? ` · encounter "${live.name}" ${live.status.toLowerCase()}` : ""}
        </p>
      </header>

      <section aria-labelledby="party" className="space-y-3">
        <h2 id="party" className="font-display text-lg font-semibold">Party</h2>
        {party.length === 0 ? <Card><CardDescription>Players choose a character in the lobby; their sheets appear here.</CardDescription></Card> : (
          <div className="grid gap-4 sm:grid-cols-[repeat(auto-fit,minmax(320px,1fr))]">
            {party.map(({ user: u, character: c }) => {
              const form = c.activeAlienId ? ALIENS.find((a) => a.id === c.activeAlienId) : null;
              return (
                <Card key={c.id}>
                  <div className="flex items-baseline justify-between gap-2"><CardTitle>{c.name}</CardTitle><span className="text-xs text-muted">{u.username} · level {c.level}</span></div>
                  {form && <p className="mt-1 text-xs" style={{ color: form.colour }}>Transformed: {form.name}</p>}
                  <div className="mt-3 space-y-2">
                    <Meter label="HP" value={c.hp} max={maxHp(RULES, c.level, c)} tone="plasma" />
                    <Meter label="Energy" value={c.energy} max={maxEnergy(RULES, c.level, c)} tone="cyan" />
                  </div>
                  <dl className="mt-3 grid grid-cols-5 gap-1 text-center text-xs">
                    {(["strength", "agility", "intelligence", "defence", "luck"] as const).map((k) => (
                      <div key={k} className="rounded bg-panel-raised py-1"><dt className="text-muted">{k.slice(0, 3).toUpperCase()}</dt><dd className="font-semibold">{c[k]}</dd></div>
                    ))}
                  </dl>
                  <p className="mt-3 text-xs text-muted">XP {c.xp} · Aliens: {c.aliens.map((a) => ALIENS.find((x) => x.id === a.alienId)?.name ?? a.alienId).join(", ") || "none"}</p>
                  <p className="mt-1 text-xs text-muted">Items: {c.items.map((i) => `${ITEMS.find((x) => x.id === i.itemId)?.name ?? i.itemId}${i.quantity > 1 ? ` ×${i.quantity}` : ""}`).join(", ") || "none"}</p>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardTitle>Narrate</CardTitle>
          <CardDescription>Posts to the table chat as story text, or as an NPC speaking.</CardDescription>
          <NarrationForm campaignId={id} npcs={npcs.map((n) => ({ id: n.id, name: n.name }))} />
        </Card>
        <Card>
          <CardTitle>Rewards</CardTitle>
          <CardDescription>Give XP and items to characters at the table.</CardDescription>
          <RewardForm campaignId={id} party={party.map((p) => ({ id: p.character.id, name: p.character.name }))} items={items} />
        </Card>
      </div>

      <section aria-labelledby="encounters" className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardTitle id="encounters">Encounters</CardTitle>
          {encounters.length === 0 && <CardDescription className="mt-2">No encounters yet.</CardDescription>}
          <ul className="mt-3 space-y-2 text-sm">
            {encounters.map((e) => (
              <li key={e.id} className="rounded-md bg-panel-raised px-3 py-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span><span className="font-semibold">{e.name}</span> <span className={`text-xs uppercase ${STATUS_STYLE[e.status]}`}>{e.status.toLowerCase()}</span></span>
                  <span className="flex flex-wrap gap-1">
                    {e.status === "DRAFT" && <ActionButton variant="primary" run={A.startEncounterAction.bind(null, id, e.id)}>Start</ActionButton>}
                    {e.status === "ACTIVE" && <ActionButton run={A.pauseEncounterAction.bind(null, id, e.id, true)}>Pause</ActionButton>}
                    {e.status === "PAUSED" && <ActionButton run={A.pauseEncounterAction.bind(null, id, e.id, false)}>Resume</ActionButton>}
                    {e.status === "ACTIVE" && <ActionButton run={A.skipTurnAction.bind(null, id, e.id)}>Skip turn</ActionButton>}
                    {(e.status === "ACTIVE" || e.status === "PAUSED") && <Link href={`/campaigns/${id}/encounter`} className="inline-flex h-8 items-center px-3 text-sm text-cyan hover:underline">Watch</Link>}
                    {e.status !== "ENDED" && <ActionButton variant="ghost" confirmText={e.status === "DRAFT" ? "Delete this encounter?" : "End this fight now? No rewards are given."} run={A.endEncounterAction.bind(null, id, e.id)}>{e.status === "DRAFT" ? "Delete" : "End"}</ActionButton>}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted">{(e.enemies as EnemyGroup[]).map((g) => `${g.count}× ${enemyName.get(g.enemyId) ?? g.enemyId}`).join(", ")}</p>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardTitle>New encounter</CardTitle>
          <CardDescription>Pick enemies; the party is everyone who brought a character. Initiative decides turn order.</CardDescription>
          <EncounterForm campaignId={id} enemies={ENEMY_OPTIONS} />
        </Card>
      </section>

      <section aria-labelledby="quests" className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardTitle id="quests">Quests</CardTitle>
          {quests.length === 0 && <CardDescription className="mt-2">No quests yet. New quests start as drafts that players cannot see.</CardDescription>}
          <ul className="mt-3 space-y-3 text-sm">
            {quests.map((q) => (
              <li key={q.id} className="rounded-md bg-panel-raised px-3 py-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span><span className="font-semibold">{q.title}</span> <span className={`text-xs uppercase ${STATUS_STYLE[q.status]}`}>{q.status.toLowerCase()}</span></span>
                  <span className="flex flex-wrap gap-1">
                    {q.status === "DRAFT" && <ActionButton variant="primary" run={A.questStatusAction.bind(null, id, q.id, "ACTIVE")}>Reveal</ActionButton>}
                    {q.status === "ACTIVE" && <ActionButton variant="primary" run={A.questStatusAction.bind(null, id, q.id, "COMPLETED")}>Complete</ActionButton>}
                    {q.status === "ACTIVE" && <ActionButton run={A.questStatusAction.bind(null, id, q.id, "FAILED")}>Fail</ActionButton>}
                    {q.status === "DRAFT" && <ActionButton variant="ghost" confirmText="Delete this quest?" run={A.deleteQuestAction.bind(null, id, q.id)}>Delete</ActionButton>}
                  </span>
                </div>
                <ul className="mt-2 space-y-1">
                  {(q.objectives as Objective[]).map((o) => (
                    <li key={o.id} className="flex items-center gap-2">
                      {q.status === "COMPLETED" || q.status === "FAILED" ? <span aria-hidden>{o.done ? "✓" : "·"}</span> : <ActionButton variant="ghost" run={A.objectiveAction.bind(null, id, q.id, o.id)}>{o.done ? "✓" : "○"}</ActionButton>}
                      <span className={o.done ? "text-muted line-through" : ""}>{o.text}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-1 text-xs text-muted">
                  Reward: {q.rewardXp} XP{(q.rewardItems as { itemId: string; quantity: number }[]).map((r) => `, ${r.quantity}× ${ITEMS.find((i) => i.id === r.itemId)?.name ?? r.itemId}`).join("")} each
                  {q.prerequisiteIds.length > 0 && ` · requires ${q.prerequisiteIds.map((p) => quests.find((x) => x.id === p)?.title ?? "?").join(", ")}`}
                </p>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardTitle>New quest</CardTitle>
          <QuestForm campaignId={id} quests={quests.map((q) => ({ id: q.id, name: q.title }))} items={items} />
        </Card>
      </section>

      <section aria-labelledby="npcs" className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardTitle id="npcs">NPCs</CardTitle>
          {npcs.length === 0 && <CardDescription className="mt-2">No NPCs yet.</CardDescription>}
          <ul className="mt-3 space-y-2 text-sm">
            {npcs.map((n) => (
              <li key={n.id} className="flex flex-wrap items-start justify-between gap-2 rounded-md bg-panel-raised px-3 py-2">
                <span>
                  <span className="font-semibold">{n.name}</span> <span className="text-xs uppercase text-muted">{n.disposition.toLowerCase()}{n.hidden ? " · hidden" : ""}</span>
                  {n.description && <span className="block text-xs text-muted">{n.description}</span>}
                </span>
                <span className="flex gap-1">
                  <ActionButton run={A.npcVisibilityAction.bind(null, id, n.id, !n.hidden)}>{n.hidden ? "Reveal" : "Hide"}</ActionButton>
                  <ActionButton variant="ghost" confirmText={`Delete ${n.name}?`} run={A.deleteNpcAction.bind(null, id, n.id)}>Delete</ActionButton>
                </span>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardTitle>New NPC</CardTitle>
          <NpcForm campaignId={id} />
        </Card>
      </section>
    </div>
  );
}
