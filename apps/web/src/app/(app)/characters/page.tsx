import type { Metadata } from "next";
import Link from "next/link";
import { getPrisma } from "@omnitrix/database";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/server/auth/session";
import { MAX_CHARACTERS_PER_USER, listCharacters } from "@/server/game/characters";

export const metadata: Metadata = { title: "Characters" };

export default async function CharactersPage() {
  const user = await requireUser();
  const characters = await listCharacters(getPrisma(), user.id);
  const full = characters.length >= MAX_CHARACTERS_PER_USER;
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-display text-xs uppercase tracking-[0.35em] text-plasma">Roster</p>
          <h1 className="mt-2 font-display text-3xl font-bold">Your characters</h1>
          <p className="mt-1 text-sm text-muted">{characters.length} of {MAX_CHARACTERS_PER_USER} slots used.</p>
        </div>
        {!full && <Link href="/characters/new" className={buttonVariants()}>New character</Link>}
      </header>
      {characters.length === 0 ? (
        <Card className="text-center">
          <p className="font-display text-lg">No heroes yet</p>
          <p className="mt-1 text-sm text-muted">Create a character, pick your starter DNA and go hero.</p>
          <Link href="/characters/new" className={buttonVariants({ className: "mt-4" })}>Create your first character</Link>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {characters.map((c) => (
            <Link key={c.id} href={`/characters/${c.id}`} className="group">
              <Card className="transition-colors group-hover:border-cyan/60">
                <div className="flex items-center gap-3">
                  <span className="grid h-12 w-12 place-items-center rounded-full border border-line bg-panel-raised font-display uppercase text-cyan">{c.avatar.slice(0, 2)}</span>
                  <div>
                    <p className="font-semibold">{c.name}</p>
                    <p className="text-sm text-muted">Level {c.level} · {c.aliens} aliens unlocked</p>
                  </div>
                </div>
                <p className="mt-4 text-xs text-muted">{c.activeAlien ? <>Currently transformed into <span className="text-plasma">{c.activeAlien}</span></> : "In human form"}</p>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
