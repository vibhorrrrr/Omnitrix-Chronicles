import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";

const PILLARS = [
  { title: "Transform", body: "Collect alien DNA, unlock forms and choose the right transformation for every encounter." },
  { title: "Roll", body: "Server-side dice decide skill checks, initiative and damage, and every roll is visible to the whole party." },
  { title: "Tell the story", body: "A Game Master narrates, spawns enemies and shapes a campaign you play together." },
];

export default function LandingPage() {
  return (
    <div className="py-16 sm:py-24">
      <section className="max-w-3xl">
        <p className="font-display text-xs uppercase tracking-[0.35em] text-plasma">Online tabletop RPG · Open source</p>
        <h1 className="mt-4 font-display text-4xl font-bold leading-tight sm:text-6xl">
          Roll the dice.
          <br />
          <span className="text-cyan">Become the alien.</span>
        </h1>
        <p className="mt-6 max-w-xl text-lg text-muted">
          Omnitrix Chronicles is a browser-based, turn-based RPG where your party explores campaigns, fights enemies and
          unlocks alien transformations. A Game Master runs the story; the server resolves every rule.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/register" className={buttonVariants({ size: "lg" })}>
            Start your chronicle
          </Link>
          <Link href="/login" className={buttonVariants({ variant: "secondary", size: "lg" })}>
            I have an account
          </Link>
        </div>
      </section>

      <section className="mt-20 grid gap-4 sm:grid-cols-3" aria-label="Core features">
        {PILLARS.map((p) => (
          <Card key={p.title}>
            <CardTitle>{p.title}</CardTitle>
            <CardDescription className="mt-3 text-ink/80">{p.body}</CardDescription>
          </Card>
        ))}
      </section>
    </div>
  );
}
