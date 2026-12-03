import Link from "next/link";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="Omnitrix Chronicles home">
      <span aria-hidden className="grid size-8 place-items-center rounded-full border-2 border-plasma bg-void">
        <span className="size-3 rotate-45 bg-plasma" />
      </span>
      <span className="font-display text-sm font-bold uppercase tracking-[0.25em]">
        Omnitrix <span className="text-cyan">Chronicles</span>
      </span>
    </Link>
  );
}
