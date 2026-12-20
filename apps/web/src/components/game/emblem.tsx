import { cn } from "@/lib/utils";

/** FNV-1a: stable, cheap string hash so every name gets the same emblem everywhere. */
export function hashName(name: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function initials(name: string): string {
  const words = name.trim().split(/[\s-]+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return (words[0]![0]! + words[1]![0]!).toUpperCase();
}

/** Regular polygon points on a 100x100 canvas. */
function polygon(sides: number, r: number, rotation: number): string {
  const pts: string[] = [];
  for (let i = 0; i < sides; i++) {
    const a = ((Math.PI * 2) / sides) * i + rotation;
    pts.push(`${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(" ");
}

/** Hue for an emblem without an explicit colour: enemies sit in the red/amber band, others in green/cyan. */
function hashColour(h: number, hostile: boolean): string {
  const hue = hostile ? (350 + (h % 50)) % 360 : 110 + (h % 80);
  return `hsl(${hue} 85% 62%)`;
}

/**
 * Original generated emblem: a geometric badge (shape, inner ring and tick marks
 * picked from the name hash) with the fighter's initials.
 */
export function Emblem({ name, colour, hostile = false, size = 48, className, dimmed = false }: { name: string; colour?: string; hostile?: boolean; size?: number; className?: string; dimmed?: boolean }) {
  const h = hashName(name);
  const sides = [6, 8, 4, 5, 6, 8][h % 6]!;
  const rot = sides === 4 ? Math.PI / 4 : sides === 5 ? -Math.PI / 2 : sides === 6 ? Math.PI / 6 : Math.PI / 8;
  const ticks = 3 + ((h >>> 3) % 4);
  const tickOffset = ((h >>> 7) % 360) * (Math.PI / 180);
  const ringStyle = (h >>> 11) % 3;
  const c = colour ?? hashColour(h, hostile);
  const text = initials(name);

  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className={cn("shrink-0", dimmed && "opacity-40 grayscale", className)}>
      <polygon points={polygon(sides, 47, rot)} fill="rgb(7 11 22 / 0.9)" stroke={c} strokeWidth={3} strokeLinejoin="miter" />
      <polygon points={polygon(sides, 39, rot)} fill="none" stroke={c} strokeOpacity={0.35} strokeWidth={1.5} />
      {ringStyle === 0 && <circle cx={50} cy={50} r={30} fill="none" stroke={c} strokeOpacity={0.5} strokeWidth={1.5} strokeDasharray="4 3" />}
      {ringStyle === 1 && <polygon points={polygon(3, 32, tickOffset)} fill={c} fillOpacity={0.12} stroke={c} strokeOpacity={0.45} strokeWidth={1.5} />}
      {ringStyle === 2 && <rect x={24} y={24} width={52} height={52} fill="none" stroke={c} strokeOpacity={0.4} strokeWidth={1.5} transform={`rotate(${(h >>> 5) % 90} 50 50)`} />}
      {Array.from({ length: ticks }, (_, i) => {
        const a = tickOffset + ((Math.PI * 2) / ticks) * i;
        return <line key={i} x1={50 + 34 * Math.cos(a)} y1={50 + 34 * Math.sin(a)} x2={50 + 40 * Math.cos(a)} y2={50 + 40 * Math.sin(a)} stroke={c} strokeWidth={3} />;
      })}
      <text x={50} y={51} textAnchor="middle" dominantBaseline="central" fill={c} fontSize={text.length > 1 ? 26 : 32} fontWeight={700} fontFamily="var(--font-mono, ui-monospace, monospace)" letterSpacing={1}>
        {text}
      </text>
    </svg>
  );
}
