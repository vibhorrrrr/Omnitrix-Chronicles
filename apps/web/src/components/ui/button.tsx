import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** Hardware keys: hard corners, display face, glow reserved for the primary (armed) key. */
export const buttonVariants = cva(
  [
    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[2px] border",
    "font-display text-sm font-semibold uppercase tracking-[0.12em]",
    "transition-[background-color,border-color,color,box-shadow,transform] duration-150 active:translate-y-px",
    "disabled:pointer-events-none disabled:opacity-45",
  ],
  {
    variants: {
      variant: {
        primary:
          "border-phosphor bg-phosphor text-void shadow-[0_0_0_1px_rgb(99_242_138/0.25),0_0_14px_-2px_rgb(99_242_138/0.45)] hover:bg-phosphor/85 hover:shadow-[0_0_0_1px_rgb(99_242_138/0.4),0_0_20px_-2px_rgb(99_242_138/0.6)]",
        secondary:
          "border-line bg-panel-raised text-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.04),0_1px_0_rgb(0_0_0/0.6)] hover:border-phosphor/60 hover:text-phosphor",
        ghost: "border-transparent text-muted hover:border-line hover:bg-panel-raised hover:text-ink",
        danger: "border-danger/60 bg-danger/10 text-danger hover:border-danger hover:bg-danger/20",
      },
      size: {
        sm: "h-8 px-3 text-xs",
        md: "h-10 px-4",
        lg: "h-12 px-6 text-base",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
