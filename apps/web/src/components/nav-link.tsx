"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Main-nav link that marks the section you are in (a route or any page under it). */
export function NavLink({ href, children }: { href: string; children: ReactNode }) {
  const path = usePathname();
  const active = path === href || path.startsWith(`${href}/`);
  return (
    <Link href={href} aria-current={active ? "page" : undefined}
      className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "relative", active && "text-phosphor after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:bg-phosphor after:shadow-[0_0_8px_var(--color-phosphor)]")}>
      {children}
    </Link>
  );
}
