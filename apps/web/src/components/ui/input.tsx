import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-10 w-full min-w-0 rounded-[2px] border border-line bg-void px-3 text-sm text-ink placeholder:text-muted/60",
        "shadow-[inset_0_2px_6px_rgb(0_0_0/0.7)] transition-[border-color,box-shadow] duration-150",
        "hover:border-muted/50 focus-visible:border-phosphor focus-visible:outline-none",
        "focus-visible:shadow-[inset_0_2px_6px_rgb(0_0_0/0.7),0_0_0_1px_var(--color-phosphor),0_0_12px_-4px_rgb(99_242_138/0.6)]",
        "disabled:opacity-50 aria-invalid:border-danger",
        className,
      )}
      {...props}
    />
  );
}
