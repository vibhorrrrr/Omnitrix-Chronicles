import Link from "next/link";
import { Panel } from "./panel";

export interface DiceRollSummary {
  id: string;
  campaign: { id: string; name: string };
  author: string | null;
  notation: string;
  total: number | null;
  label: string | null;
  at: Date;
}

const time = new Intl.DateTimeFormat("en", { month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });

export function DiceLog({ rolls, hasCampaigns }: { rolls: DiceRollSummary[]; hasCampaigns: boolean }) {
  return (
    <Panel title="Dice log" status="Last 5" className="lg:col-span-2">
      <div className="device-screen overflow-hidden">
        {rolls.length === 0 ? (
          <p className="readout p-4 text-muted">
            {hasCampaigns
              ? "No rolls yet. Open a campaign table and use the dice roller."
              : "Rolls from your campaigns will appear here."}
          </p>
        ) : (
          <ol className="divide-y divide-line/60">
            {rolls.map((r) => (
              <li key={r.id} className="grid grid-cols-[1fr_auto] items-center gap-x-3 px-3 py-2">
                <div className="min-w-0 readout">
                  <p className="truncate">
                    <span className="text-ink">{r.author ?? "Unknown"}</span>{" "}
                    <span className="text-muted">rolled</span> <span className="text-cyan">{r.notation}</span>
                    {r.label && <span className="text-muted"> · {r.label}</span>}
                  </p>
                  <p className="mt-0.5 truncate text-muted/80">
                    <Link href={`/campaigns/${r.campaign.id}`} className="hover:text-phosphor hover:underline">
                      {r.campaign.name}
                    </Link>{" "}
                    · <time dateTime={r.at.toISOString()}>{time.format(r.at)}</time>
                  </p>
                </div>
                <span className="font-mono text-xl font-semibold tabular-nums text-phosphor">{r.total ?? "–"}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </Panel>
  );
}
