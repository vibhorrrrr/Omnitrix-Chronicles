import Link from "next/link";
import { auth, signOut } from "@/auth";
import { Logo } from "@/components/logo";
import { Button, buttonVariants } from "@/components/ui/button";

export async function SiteHeader() {
  const session = await auth();

  async function signOutAction() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  return (
    <header className="border-b border-line/70 bg-void/70 backdrop-blur">
      {/* Phones: logo row, then a horizontally scrollable nav row. Wider: one 64px bar. */}
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:h-16 sm:flex-nowrap sm:py-0 sm:px-6">
        <Logo />
        <nav aria-label="Main" className="-mx-1 flex w-full items-center gap-1 overflow-x-auto px-1 sm:mx-0 sm:w-auto sm:gap-2 sm:overflow-visible sm:px-0">
          {session?.user ? (
            <>
              <Link href="/dashboard" className={buttonVariants({ variant: "ghost", size: "sm" })}>
                Dashboard
              </Link>
              <Link href="/characters" className={buttonVariants({ variant: "ghost", size: "sm" })}>
                Characters
              </Link>
              <Link href="/campaigns" className={buttonVariants({ variant: "ghost", size: "sm" })}>
                Campaigns
              </Link>
              <Link href="/aliens" className={buttonVariants({ variant: "ghost", size: "sm" })}>
                Aliens
              </Link>
              <form action={signOutAction} className="ml-auto shrink-0 sm:ml-0">
                <Button variant="secondary" size="sm" type="submit">
                  Sign out
                </Button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>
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
