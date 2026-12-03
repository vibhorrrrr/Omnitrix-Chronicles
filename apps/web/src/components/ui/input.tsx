import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-10 w-full rounded-md border border-line bg-void/60 px-3 text-sm text-ink placeholder:text-muted/70",
        "focus:border-cyan focus:outline-none aria-invalid:border-danger",
        className,
      )}
      {...props}
    />
  );
}
