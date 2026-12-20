import type { StatBlock } from "@omnitrix/shared-types";
import { STAT_KEYS } from "@omnitrix/shared-types";
import { cn } from "@/lib/utils";

const LABEL: Record<(typeof STAT_KEYS)[number], string> = { strength: "Strength", agility: "Agility", intelligence: "Intelligence", defence: "Defence", luck: "Luck" };

const METER_FILL: Record<MeterTone, string> = {
  plasma: "bg-plasma",
  cyan: "bg-cyan",
  danger: "bg-danger",
  phosphor: "bg-[var(--color-phosphor,#7dff6a)]",
  amber: "bg-[var(--color-amber,#ffb547)]",
};

export type MeterTone = "plasma" | "cyan" | "danger" | "phosphor" | "amber";

/** Hard-edged device gauge. `compact` drops to a thin bar with the value inline (combat contacts). */
export function Meter({ label, value, max, tone, compact = false }: { label: string; value: number; max: number; tone: MeterTone; compact?: boolean }) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  const low = pct > 0 && pct <= 25;
  return (
    <div>
      <div className={cn("flex justify-between", compact ? "text-[10px] uppercase tracking-wider" : "text-xs")}>
        <span className="text-muted">{label}</span>
        <span className={cn("font-mono tabular-nums", low && "text-danger")}>{value}{compact ? "" : " "}/{compact ? "" : " "}{max}</span>
      </div>
      <div className={cn("relative overflow-hidden border border-line bg-void/70", compact ? "mt-0.5 h-1.5" : "mt-1 h-2")} role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
        <div className={cn("h-full transition-[width] duration-500 ease-out", METER_FILL[tone])} style={{ width: `${pct}%` }} />
        {/* segment ticks */}
        <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0,transparent_calc(10%-1px),rgb(7_11_22/0.7)_calc(10%-1px),rgb(7_11_22/0.7)_10%)]" />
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
