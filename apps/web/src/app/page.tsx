import Link from "next/link";
import { LogoMark } from "@/components/logo";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";

const PILLARS = [
  { title: "Transform", body: "Collect alien DNA, unlock forms and choose the right transformation for every encounter." },
  { title: "Roll", body: "Server-side dice decide skill checks, initiative and damage, and every roll is visible to the whole party." },
  { title: "Tell the story", body: "A Game Master narrates, spawns enemies and shapes a campaign you play together." },
];

/** Decorative scanner face for the hero. Purely visual; hidden from assistive tech. */
function ScannerFace() {
  return (
    <div aria-hidden className="bezel p-3 sm:p-4">
      <div className="mb-3 flex items-center justify-between readout text-muted">
        <span className="flex items-center gap-2">
          <span className="led animate-blink text-phosphor" />
          Scan mode
        </span>
        <span>DNA · Field unit</span>
      </div>
      <div className="device-screen relative aspect-[4/3] overflow-hidden">
        {/* Sweep line */}
        <div className="absolute inset-x-0 top-0 h-1/4 animate-scan bg-gradient-to-b from-transparent via-phosphor/10 to-transparent" />
        {/* Reticle */}
        <div className="absolute inset-0 grid place-items-center">
          <div className="relative grid size-40 place-items-center sm:size-48">
            <div className="absolute inset-0 rounded-full border border-phosphor/25" />
            <div className="absolute inset-4 rounded-full border border-dashed border-phosphor/20" />
            <div className="absolute inset-x-0 top-1/2 h-px bg-phosphor/15" />
            <div className="absolute inset-y-0 left-1/2 w-px bg-phosphor/15" />
            <LogoMark className="size-16 sm:size-20" />
          </div>
        </div>
        <div className="absolute bottom-2 left-3 right-3 flex justify-between readout text-phosphor/70">
          <span>Sample: awaiting</span>
          <span className="text-amber/80">Energy</span>
        </div>
        <div className="absolute left-3 top-2 readout text-cyan/70">Aperture open</div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {["DNA", "Dice", "Party"].map((k) => (
          <span key={k} className="readout rounded-[2px] border border-line bg-void py-1.5 text-center text-muted">
            {k}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="py-12 sm:py-20">
      <section className="grid items-center gap-10 lg:grid-cols-[1.15fr_1fr]">
        <div className="min-w-0">
          <p className="readout text-phosphor">Online tabletop RPG · Open source</p>
          <h1 className="mt-4 font-display text-4xl font-bold uppercase leading-[1.05] tracking-wide sm:text-6xl">
            Roll the dice.
            <br />
            <span className="text-phosphor">Become the alien.</span>
          </h1>
          <p className="mt-6 max-w-xl text-base text-muted sm:text-lg">
            Omnitrix Chronicles is a browser-based, turn-based RPG where your party explores campaigns, fights enemies
            and unlocks alien transformations. A Game Master runs the story; the server resolves every rule.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/register" className={buttonVariants({ size: "lg" })}>
              Start your chronicle
            </Link>
            <Link href="/login" className={buttonVariants({ variant: "secondary", size: "lg" })}>
              I have an account
            </Link>
          </div>
        </div>
        <ScannerFace />
      </section>

      <section className="mt-16 grid gap-4 sm:mt-20 md:grid-cols-3" aria-label="Core features">
        {PILLARS.map((p, i) => (
          <Card key={p.title}>
            <p className="readout text-muted">Module {String(i + 1).padStart(2, "0")}</p>
            <CardTitle className="mt-2">{p.title}</CardTitle>
            <CardDescription className="mt-3 text-ink/80">{p.body}</CardDescription>
          </Card>
        ))}
      </section>
    </div>
  );
}
