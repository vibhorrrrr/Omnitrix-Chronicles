import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPrisma } from "@omnitrix/database";
import { ALIENS, ITEMS } from "@omnitrix/content";
import { Battle, EncounterPicker } from "@/components/game/battle";
import { requireUser } from "@/server/auth/session";
import { getCharacterSheet } from "@/server/game/characters";
import { activeEncounter, availableEncounters, getEncounterView } from "@/server/game/combat";

export const metadata: Metadata = { title: "Combat" };

export default async function CombatPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const prisma = getPrisma();
  const sheet = await getCharacterSheet(prisma, user.id, id);
  if (!sheet) notFound();
  const active = await activeEncounter(prisma, user.id, id);
  const latest = active ?? (await prisma.encounter.findFirst({ where: { characterId: id }, orderBy: { updatedAt: "desc" } }));
  const view = latest ? await getEncounterView(prisma, user.id, latest.id) : null;
  const items = Object.fromEntries(ITEMS.map((i) => [i.id, i.name]));
  return (
    <div className="space-y-6">
      <Link href={`/characters/${id}`} className="text-sm text-muted hover:text-ink">← {sheet.name}</Link>
      <header>
        <p className="font-display text-xs uppercase tracking-[0.35em] text-plasma">Combat</p>
        <h1 className="mt-2 font-display text-3xl font-bold">{active ? "Fight in progress" : "Choose an encounter"}</h1>
        <p className="mt-1 text-sm text-muted">Every roll is made on the server with a secure random generator and shown in the log.</p>
      </header>
      {active && view ? <Battle characterId={id} id={view.id} state={view.state} aliens={ALIENS} items={items} /> : (
        <>
          <EncounterPicker characterId={id} encounters={availableEncounters(sheet.level)} />
          {view && <details className="text-sm text-muted"><summary className="cursor-pointer">Last fight: {view.status}</summary><div className="mt-4"><Battle characterId={id} id={view.id} state={view.state} aliens={ALIENS} items={items} /></div></details>}
        </>
      )}
    </div>
  );
}
