import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** A device panel: recessed bezel frame with corner ticks (see `.bezel` in globals.css). */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("bezel p-6", className)} {...props} />;
}

export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2
      className={cn("font-display text-sm font-semibold uppercase tracking-[0.18em] text-cyan", className)}
      {...props}
    />
  );
}

export function CardDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("mt-1 text-sm text-muted", className)} {...props} />;
}
