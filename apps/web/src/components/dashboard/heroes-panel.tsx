import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState, Panel } from "./panel";

export interface HeroSummary {
  id: string;
  name: string;
  level: number;
  activeAlien: string | null;
  aliens: number;
}

export function HeroesPanel({ heroes, max }: { heroes: HeroSummary[]; max: number }) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    <Panel
      title="Heroes"
      status={`${pad(heroes.length)} / ${pad(max)}`}
      action={heroes.length > 0 ? { href: "/characters", label: "Roster" } : undefined}
    >
      {heroes.length === 0 ? (
        <EmptyState message="No heroes registered on this device.">
          <Link href="/characters/new" className={buttonVariants({ size: "sm" })}>
            Create a hero
          </Link>
        </EmptyState>
      ) : (
        <ul className="divide-y divide-line">
          {heroes.map((h) => (
            <li key={h.id}>
              <Link
                href={`/characters/${h.id}`}
                className="group -mx-2 flex items-center justify-between gap-3 rounded-[2px] px-2 py-2.5 hover:bg-panel-raised"
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold group-hover:text-phosphor">{h.name}</span>
                  <span className="readout mt-0.5 block truncate text-muted">
                    {h.activeAlien ? (
                      <>
                        Form <span className="text-phosphor">{h.activeAlien}</span>
                      </>
                    ) : (
                      "Human form"
                    )}{" "}
                    · {h.aliens} DNA
                  </span>
                </span>
                <span className="readout shrink-0 border border-line px-1.5 py-0.5 text-cyan">Lv {pad(h.level)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
