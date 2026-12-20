import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState, Panel } from "./panel";

export interface CampaignSummary {
  id: string;
  name: string;
  role: "GM" | "PLAYER" | undefined;
  members: number;
}

export function CampaignsPanel({ campaigns, invites }: { campaigns: CampaignSummary[]; invites: number }) {
  return (
    <Panel
      title="Campaigns"
      status={String(campaigns.length).padStart(2, "0")}
      action={campaigns.length > 0 ? { href: "/campaigns", label: "All campaigns" } : undefined}
    >
      {invites > 0 && (
        <Link
          href="/campaigns"
          className="readout flex items-center gap-2 rounded-[2px] border border-amber/50 bg-amber/10 px-3 py-2 text-amber hover:border-amber"
        >
          <span className="led animate-blink" aria-hidden />
          {invites} pending invite{invites === 1 ? "" : "s"} · Review
        </Link>
      )}
      {campaigns.length === 0 ? (
        <EmptyState message="Not linked to any campaign.">
          <Link href="/campaigns" className={buttonVariants({ size: "sm" })}>
            Create a campaign
          </Link>
          {invites === 0 && <span className="readout self-center text-muted">or ask a GM to invite you by username</span>}
        </EmptyState>
      ) : (
        <ul className="divide-y divide-line">
          {campaigns.map((c) => (
            <li key={c.id}>
              <Link
                href={`/campaigns/${c.id}`}
                className="group -mx-2 flex items-center justify-between gap-3 rounded-[2px] px-2 py-2.5 hover:bg-panel-raised"
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold group-hover:text-phosphor">{c.name}</span>
                  <span className="readout mt-0.5 block text-muted">
                    {c.members} member{c.members === 1 ? "" : "s"}
                  </span>
                </span>
                <span
                  className={`readout shrink-0 border px-1.5 py-0.5 ${c.role === "GM" ? "border-amber/50 text-amber" : "border-line text-cyan"}`}
                >
                  {c.role === "GM" ? "GM" : "Player"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
