import Link from "next/link";
import { auth, signOut } from "@/auth";
import { Logo } from "@/components/logo";
import { Button, buttonVariants } from "@/components/ui/button";

const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/characters", label: "Characters" },
  { href: "/campaigns", label: "Campaigns" },
  { href: "/aliens", label: "Aliens" },
];

export async function SiteHeader() {
  const session = await auth();

  async function signOutAction() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  return (
    <header className="relative border-b border-line bg-void/90 shadow-[0_1px_0_rgb(0_0_0/0.8)]">
      {/* Phosphor seam along the device's top edge. */}
      <div aria-hidden className="h-px bg-gradient-to-r from-transparent via-phosphor/40 to-transparent" />
      {/* Phones: logo row, then a horizontally scrollable nav row. Wider: one 64px bar. */}
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:h-16 sm:flex-nowrap sm:px-6 sm:py-0">
        <div className="flex min-w-0 items-center gap-4">
          <Logo />
          <span className="readout hidden items-center gap-2 border-l border-line pl-4 text-muted md:flex">
            <span className="led animate-blink text-phosphor" aria-hidden />
            {session?.user ? "Link active" : "Standby"}
          </span>
        </div>
        <nav
          aria-label="Main"
          className="-mx-1 flex w-full items-center gap-1 overflow-x-auto px-1 sm:mx-0 sm:w-auto sm:overflow-visible sm:px-0"
        >
          {session?.user ? (
            <>
              {NAV.map((item) => (
                <Link key={item.href} href={item.href} className={buttonVariants({ variant: "ghost", size: "sm" })}>
                  {item.label}
                </Link>
              ))}
              <form action={signOutAction} className="ml-auto shrink-0 sm:ml-2">
                <Button variant="secondary" size="sm" type="submit">
                  Sign out
                </Button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className={`${buttonVariants({ variant: "ghost", size: "sm" })} ml-auto sm:ml-0`}>
                Log in
              </Link>
              <Link href="/register" className={buttonVariants({ size: "sm" })}>
                Create account
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
