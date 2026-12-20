"use client";

import type { CombatEvent, Fighter, RollRecord } from "@omnitrix/combat";
import type { Alien } from "@omnitrix/shared-types";
import { cn } from "@/lib/utils";
import { CHAMFER } from "./arena";
import { DiceTray, type DieView } from "./dice";
import { guessSides, sidesFromNotation } from "./dice-notation";

const D20_LABELS = new Set(["To hit", "Initiative", "Escape"]);

/** Best display guess for die sides. Display only: values always come from the server. */
function sidesFor(r: RollRecord, e: CombatEvent, actor: Fighter | undefined, aliens: Alien[]): number {
  if (D20_LABELS.has(r.label)) return 20;
  const fallback = Math.max(6, guessSides(r.dice));
  const form = actor?.form ? aliens.find((a) => a.id === actor.form!.alienId) : undefined;
  const ab = form?.abilities.find((a) => a.name === r.label || (r.label === "Damage" && a.kind === "attack" && e.text.includes(a.name)));
  const parsed = ab?.dice ? sidesFromNotation(ab.dice) : null;
  return parsed && r.dice.every((v) => v <= parsed) ? parsed : fallback;
}

const KIND_TAG: Partial<Record<CombatEvent["kind"], { label: string; cls: string }>> = {
  attack: { label: "atk", cls: "text-danger" },
  ability: { label: "abl", cls: "text-cyan" },
  defend: { label: "def", cls: "text-cyan" },
  transform: { label: "dna", cls: "text-[var(--color-phosphor,#7dff6a)]" },
  revert: { label: "dna", cls: "text-muted" },
  item: { label: "itm", cls: "text-[var(--color-amber,#ffb547)]" },
  escape: { label: "esc", cls: "text-[var(--color-amber,#ffb547)]" },
  flee: { label: "esc", cls: "text-[var(--color-amber,#ffb547)]" },
  downed: { label: "ko", cls: "text-danger" },
  initiative: { label: "ini", cls: "text-muted" },
  timeout: { label: "t/o", cls: "text-[var(--color-amber,#ffb547)]" },
};

/** Device readout of the fight. Rolls render as dice; only entries that arrived after mount animate. */
export function CombatLog({ log, fighters, aliens, animateFrom, className }: { log: CombatEvent[]; fighters: Fighter[]; aliens: Alien[]; animateFrom: number; className?: string }) {
  const byId = new Map(fighters.map((f) => [f.id, f]));
  const entries = log.map((e, i) => ({ e, i })).reverse();
  return (
    <section aria-label="Combat log" className={cn("flex flex-col border border-line bg-panel p-3", CHAMFER, className)}>
      <h2 className="flex items-center justify-between border-b border-line pb-2 font-mono text-[11px] uppercase tracking-[0.3em] text-[var(--color-phosphor,#7dff6a)]">
        <span>Combat log</span>
        <span className="text-muted">{log.length.toString().padStart(3, "0")}</span>
      </h2>
      <ol className="mt-2 min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1 text-sm" aria-live="polite" aria-relevant="additions">
        {entries.map(({ e, i }) => {
          const fresh = i >= animateFrom;
          if (e.kind === "round") {
            return <li key={i} className="flex items-center gap-2 pt-1 font-mono text-[10px] uppercase tracking-[0.3em] text-muted"><span className="h-px flex-1 bg-line" />{e.text}<span className="h-px flex-1 bg-line" /></li>;
          }
          if (e.kind === "end") {
            return <li key={i} className={cn("border border-[var(--color-phosphor,#7dff6a)]/50 bg-[var(--color-phosphor,#7dff6a)]/10 px-2 py-1.5 font-mono text-xs uppercase tracking-wider text-[var(--color-phosphor,#7dff6a)]", fresh && "animate-[bt-enter_300ms_ease-out]")}>{e.text}</li>;
          }
          const tag = KIND_TAG[e.kind];
          const actor = byId.get(e.actorId);
          return (
            <li key={i} className={cn("border-l-2 border-line bg-panel-raised/60 px-2 py-1.5", fresh && "animate-[bt-enter_300ms_ease-out]", e.rolls?.some((r) => r.critical === "success") && "border-l-[var(--color-amber,#ffb547)]")}>
              <div className="flex gap-2">
                {tag && <span className={cn("mt-0.5 shrink-0 font-mono text-[9px] uppercase tracking-widest", tag.cls)}>{tag.label}</span>}
                <span className="min-w-0 text-[13px] leading-relaxed text-ink">{e.text}</span>
              </div>
              {e.rolls?.length ? (
                <div className="mt-1.5 flex flex-wrap items-end gap-2">
                  {e.rolls.map((r, j) => {
                    const sides = sidesFor(r, e, actor, aliens);
                    const dice: DieView[] = r.dice.map((value) => ({ sides, value }));
                    return (
                      <div key={j} className="flex min-w-0 max-w-full flex-col gap-0.5">
                        <DiceTray dice={dice} bonus={r.modifier} total={r.total} critical={r.critical ?? null} animate={fresh} size="sm" label={r.label} />
                        {r.target != null && (
                          <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                            vs {r.target}{" "}
                            {r.label !== "Initiative" && <span className={r.critical === "success" || (r.critical !== "failure" && r.total >= r.target) ? "text-[var(--color-phosphor,#7dff6a)]" : "text-danger"}>
                              {r.critical === "success" || (r.critical !== "failure" && r.total >= r.target) ? "pass" : "fail"}
                            </span>}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
