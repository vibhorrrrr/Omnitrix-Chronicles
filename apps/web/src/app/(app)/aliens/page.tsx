import type { Metadata } from "next";
import { ALIENS } from "@omnitrix/content";
import { Card } from "@/components/ui/card";
import { AlienBadge, StatGrid } from "@/components/game/meters";

export const metadata: Metadata = { title: "Alien database" };

export default function AliensPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="font-display text-xs uppercase tracking-[0.35em] text-plasma">Omnitrix database</p>
        <h1 className="mt-2 font-display text-3xl font-bold">Alien collection</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">Every transformation is defined as data in <code className="text-cyan">content/aliens</code>. Stats replace your human stats while transformed; energy drains each round until the Omnitrix times out.</p>
      </header>
      <div className="grid gap-6 md:grid-cols-2">
        {ALIENS.map((a) => (
          <Card key={a.id} style={{ borderTop: `3px solid ${a.colour}` }}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl" style={{ color: a.colour }}>{a.name}</h2>
                <p className="text-xs uppercase tracking-wider text-muted">{a.species} of {a.homeworld} · {a.role}</p>
              </div>
              <AlienBadge name={a.unlock.starter ? "Starter" : `Level ${a.unlock.characterLevel}`} colour={a.colour} />
            </div>
            <p className="mt-3 text-sm text-ink/90">{a.description}</p>
            <div className="mt-4"><StatGrid stats={a.stats} /></div>
            <h3 className="mt-5 text-xs uppercase tracking-[0.2em] text-cyan">Abilities</h3>
            <ul className="mt-2 grid gap-2">
              {a.abilities.map((ab) => (
                <li key={ab.id} className="rounded-md bg-panel-raised p-3 text-sm">
                  <div className="flex justify-between gap-3"><span className="font-semibold">{ab.name}</span><span className="font-mono text-xs text-muted">{ab.dice ?? ab.kind} · {ab.energyCost}⚡{ab.cooldown ? ` · cd ${ab.cooldown}` : ""}{ab.unlockLevel > 1 ? ` · lv ${ab.unlockLevel}` : ""}</span></div>
                  <p className="mt-1 text-xs text-muted">{ab.description}</p>
                </li>
              ))}
            </ul>
            <h3 className="mt-5 text-xs uppercase tracking-[0.2em] text-danger">Weaknesses</h3>
            <ul className="mt-2 list-disc pl-5 text-sm text-muted">{a.weaknesses.map((w) => <li key={w}>{w}</li>)}</ul>
          </Card>
        ))}
      </div>
    </div>
  );
}
