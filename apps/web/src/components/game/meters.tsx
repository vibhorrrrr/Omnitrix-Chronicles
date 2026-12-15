import type { StatBlock } from "@omnitrix/shared-types";
import { STAT_KEYS } from "@omnitrix/shared-types";
import { cn } from "@/lib/utils";

const LABEL: Record<(typeof STAT_KEYS)[number], string> = { strength: "Strength", agility: "Agility", intelligence: "Intelligence", defence: "Defence", luck: "Luck" };

export function Meter({ label, value, max, tone }: { label: string; value: number; max: number; tone: "plasma" | "cyan" | "danger" }) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div>
      <div className="flex justify-between text-xs"><span className="text-muted">{label}</span><span className="font-mono">{value} / {max}</span></div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-panel-raised" role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
        <div className={cn("h-full rounded-full transition-[width] duration-500", tone === "plasma" ? "bg-plasma" : tone === "cyan" ? "bg-cyan" : "bg-danger")} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** Stat grid; when `compare` is given, shows the change from human form. */
export function StatGrid({ stats, compare, max = 12 }: { stats: StatBlock; compare?: StatBlock; max?: number }) {
  return (
    <dl className="grid gap-3">
      {STAT_KEYS.map((k) => {
        const delta = compare ? stats[k] - compare[k] : 0;
        return (
          <div key={k} className="grid grid-cols-[96px_1fr_44px] items-center gap-3 text-sm">
            <dt className="text-muted">{LABEL[k]}</dt>
            <dd className="h-1.5 overflow-hidden rounded-full bg-panel-raised"><div className="h-full rounded-full bg-cyan" style={{ width: `${Math.min(100, (stats[k] / max) * 100)}%` }} /></dd>
            <dd className="text-right font-mono">
              {stats[k]}
              {delta !== 0 && <span className={cn("ml-1 text-xs", delta > 0 ? "text-plasma" : "text-danger")}>{delta > 0 ? `+${delta}` : delta}</span>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export function AlienBadge({ name, colour, className }: { name: string; colour: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 rounded-full border px-2.5 py-0.5 text-xs font-semibold", className)} style={{ borderColor: `${colour}88`, color: colour, background: `${colour}14` }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: colour }} />
      {name}
    </span>
  );
}
