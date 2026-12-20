import Link from "next/link";
import type { ReactNode } from "react";
import { Card, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface PanelProps {
  title: string;
  /** Short status readout next to the title, e.g. "03 / 05". */
  status?: string;
  action?: { href: string; label: string };
  className?: string;
  children: ReactNode;
}

/** A dashboard module: bezel frame with a title row, readout status and an optional link. */
export function Panel({ title, status, action, className, children }: PanelProps) {
  return (
    <Card className={cn("flex min-w-0 flex-col gap-4 p-5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line pb-3">
        <div className="flex min-w-0 items-baseline gap-3">
          <CardTitle>{title}</CardTitle>
          {status && <span className="readout text-muted">{status}</span>}
        </div>
        {action && (
          <Link href={action.href} className="readout text-phosphor hover:underline">
            {action.label} &rsaquo;
          </Link>
        )}
      </div>
      {children}
    </Card>
  );
}

/** Empty-state body: one sentence and a single clear next action. */
export function EmptyState({ message, children }: { message: string; children: ReactNode }) {
  return (
    <div className="device-screen flex flex-col items-start gap-3 p-4">
      <p className="readout text-muted">
        <span className="text-amber">No signal</span> · {message}
      </p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
