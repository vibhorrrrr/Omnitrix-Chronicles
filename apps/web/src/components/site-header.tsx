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
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-2">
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
              <form action={signOutAction}>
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
