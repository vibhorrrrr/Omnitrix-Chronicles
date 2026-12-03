import { Card, CardDescription, CardTitle } from "@/components/ui/card";

interface UpcomingCardProps {
  title: string;
  description: string;
  phase: number;
}

/** A dashboard area whose feature is not built yet. Shows honest status, no fake data. */
export function UpcomingCard({ title, description, phase }: UpcomingCardProps) {
  return (
    <Card className="opacity-80">
      <div className="flex items-start justify-between gap-3">
        <CardTitle>{title}</CardTitle>
        <span className="rounded-full border border-line px-2 py-0.5 text-[10px] uppercase tracking-widest text-muted">
          Phase {phase}
        </span>
      </div>
      <CardDescription>{description}</CardDescription>
    </Card>
  );
}
