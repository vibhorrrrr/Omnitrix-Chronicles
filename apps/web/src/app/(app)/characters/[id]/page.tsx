import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPrisma } from "@omnitrix/database";
import { getAlien } from "@omnitrix/content";
import { Card, CardTitle } from "@/components/ui/card";
import { AlienBadge, Meter, StatGrid } from "@/components/game/meters";
import { ItemButtons, RevertButton, TransformButton, UnlockButton } from "@/components/game/sheet-actions";
import { requireUser } from "@/server/auth/session";
import { getCharacterSheet } from "@/server/game/characters";

export const metadata: Metadata = { title: "Character sheet" };

const BLOCKED: Record<string, string> = { LOCKED: "DNA locked", LEVEL: "Level too low", ENERGY: "Not enough energy", ALREADY: "Active form" };

export default async function CharacterSheetPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const sheet = await getCharacterSheet(getPrisma(), user.id, (await params).id);
  if (!sheet) notFound();
  const form = sheet.form;

  return (
    <div className="space-y-6">
      <Link href="/characters" className="text-sm text-muted hover:text-ink">← All characters</Link>
      <header className="flex flex-wrap items-center gap-5">
        <span className="grid h-16 w-16 place-items-center rounded-full border-2 font-display text-xl uppercase" style={{ borderColor: form?.alien.colour ?? "var(--color-cyan)", color: form?.alien.colour ?? "var(--color-cyan)" }}>
          {sheet.avatar.slice(0, 2)}
        </span>
        <div>
          <h1 className="font-display text-3xl font-bold">{sheet.name}</h1>
          <p className="text-sm text-muted">
            Level {sheet.level} · {sheet.xp} XP{sheet.progress ? ` · ${sheet.progress.needed} to next level` : " · max level"}
          </p>
        </div>
        <Link href={`/characters/${sheet.id}/combat`} className="ml-auto rounded-md bg-danger/90 px-4 py-2 text-sm font-semibold text-void hover:bg-danger">Fight</Link>
        <div>{form ? <AlienBadge name={`${form.alien.name} · ${form.roundsLeft} rounds left`} colour={form.alien.colour} /> : <span className="text-sm text-muted">Human form</span>}</div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <div className="grid gap-6 self-start">
          <Card>
            <CardTitle>Vitals</CardTitle>
            <div className="mt-4 grid gap-4">
              <Meter label="Health" value={sheet.hp} max={sheet.maxHp} tone="plasma" />
              <Meter label="Omnitrix energy" value={sheet.energy} max={sheet.maxEnergy} tone="cyan" />
              {sheet.progress && <Meter label="Experience" value={sheet.progress.into} max={sheet.progress.span} tone="cyan" />}
            </div>
          </Card>
          <Card>
            <div className="flex items-center justify-between">
              <CardTitle>{form ? `${form.alien.name} stats` : "Attributes"}</CardTitle>
              {form && <RevertButton characterId={sheet.id} />}
            </div>
            <div className="mt-4"><StatGrid stats={sheet.effective} compare={form ? sheet.human : undefined} /></div>
            {form && <p className="mt-3 text-xs text-muted">Alien stats replace human stats while transformed. Equipment bonuses still apply.</p>}
          </Card>
          <Card>
            <div className="flex items-center justify-between">
              <CardTitle>Inventory</CardTitle>
              <span className="font-mono text-xs text-muted">{sheet.slots.used} / {sheet.slots.max} slots</span>
            </div>
            {sheet.inventory.length === 0 ? <p className="mt-4 text-sm text-muted">Empty. Items drop from quests in Phase 3.</p> : (
              <ul className="mt-4 divide-y divide-line">
                {sheet.inventory.map((row) => (
                  <li key={row.id} className="flex items-start justify-between gap-4 py-3">
                    <div>
                      <p className="font-semibold">{row.item.name}{row.quantity > 1 && <span className="ml-2 font-mono text-xs text-muted">×{row.quantity}</span>}{row.equipped && <span className="ml-2 text-xs text-plasma">equipped</span>}</p>
                      <p className="text-xs text-muted">{row.item.description}</p>
                      <p className="mt-1 text-xs uppercase tracking-wider text-cyan-dim">{row.item.rarity} {row.item.kind}{row.item.slot ? ` · ${row.item.slot}` : ""}</p>
                    </div>
                    <ItemButtons characterId={sheet.id} inventoryId={row.id} kind={row.item.kind} equipped={row.equipped} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card className="self-start">
          <div className="flex items-center justify-between">
            <CardTitle>Omnitrix</CardTitle>
            <Link href="/aliens" className="text-xs text-muted hover:text-ink">Alien database →</Link>
          </div>
          <div className="mt-4 grid gap-4">
            {sheet.aliens.map((a) => (
              <div key={a.alien.id} className="rounded-lg border p-4" style={{ borderColor: a.active ? a.alien.colour : "var(--color-line)", opacity: a.unlocked ? 1 : 0.65 }}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <AlienBadge name={a.alien.name} colour={a.alien.colour} />
                    <p className="mt-2 text-xs uppercase tracking-wider text-muted">{a.alien.role} · {a.alien.energy.transform} energy to transform · {a.alien.restrictions.maxRounds} rounds max</p>
                  </div>
                  {a.unlocked ? (
                    a.active ? <span className="text-xs text-plasma">Active</span> : <TransformButton characterId={sheet.id} alienId={a.alien.id} disabled={!a.canTransform} reason={a.blockedBy ? BLOCKED[a.blockedBy] ?? null : null} />
                  ) : sheet.unlockable.includes(a.alien.id) ? (
                    <UnlockButton characterId={sheet.id} alienId={a.alien.id} />
                  ) : (
                    <span className="text-xs text-muted">Unlocks at level {a.alien.unlock.characterLevel}</span>
                  )}
                </div>
                <ul className="mt-3 grid gap-1 text-sm">
                  {a.alien.abilities.map((ab) => (
                    <li key={ab.id} className="flex justify-between gap-3">
                      <span className={ab.unlockLevel > Math.max(1, a.level) ? "text-muted line-through" : ""}>{ab.name}</span>
                      <span className="font-mono text-xs text-muted">{ab.dice ?? "no roll"} · {ab.energyCost}⚡{ab.cooldown ? ` · cd ${ab.cooldown}` : ""}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
