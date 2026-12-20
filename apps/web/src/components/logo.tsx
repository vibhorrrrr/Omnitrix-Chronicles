import Link from "next/link";
import { cn } from "@/lib/utils";

const C = 16;
const pt = (r: number, deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return `${(C + r * Math.cos(a)).toFixed(2)} ${(C + r * Math.sin(a)).toFixed(2)}`;
};
const HEX = Array.from({ length: 6 }, (_, i) => pt(3.6, i * 60 + 30)).join(" L ");
/** Iris blades: each runs from the dial ring to the far corner of the core hexagon. */
const BLADES = Array.from({ length: 6 }, (_, i) => `M ${pt(9.5, i * 60)} L ${pt(3.6, i * 60 + 90)}`).join(" ");
const TICKS = Array.from({ length: 12 }, (_, i) => `M ${pt(11.6, i * 30)} L ${pt(i % 3 === 0 ? 13.6 : 12.6, i * 30)}`).join(" ");

/** Original emblem: a chamfered scanner housing around an iris aperture with a lit core. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-8 shrink-0", className)} fill="none">
      <path d="M9 1.5 H23 L30.5 9 V23 L23 30.5 H9 L1.5 23 V9 Z" className="fill-void stroke-line" strokeWidth="1" />
      <path d={TICKS} className="stroke-muted" strokeWidth="0.8" strokeLinecap="square" />
      <circle cx={C} cy={C} r="9.5" className="stroke-phosphor/40" strokeWidth="1" />
      <path d={BLADES} className="stroke-phosphor/70" strokeWidth="0.9" strokeLinecap="round" />
      <path d={`M ${HEX} Z`} className="fill-phosphor" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="group flex min-w-0 items-center gap-2.5" aria-label="Omnitrix Chronicles home">
      <LogoMark className="transition-transform duration-500 group-hover:rotate-30" />
      <span className="flex min-w-0 flex-col leading-none">
        <span className="font-display text-sm font-bold uppercase tracking-[0.22em] text-ink">Omnitrix</span>
        <span className="readout mt-1 text-[0.625rem] tracking-[0.3em] text-muted">Chronicles</span>
      </span>
    </Link>
  );
}
