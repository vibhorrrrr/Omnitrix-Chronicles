import type { Metadata } from "next";
import { UpcomingCard } from "@/components/dashboard/upcoming-card";
import { Card, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Dashboard" };

const UPCOMING = [
  { title: "Characters", phase: 2, description: "Create characters, manage stats and view character sheets." },
  { title: "Alien collection", phase: 2, description: "Unlock alien DNA and manage your transformations." },
  { title: "Campaigns", phase: 4, description: "Browse, join and play campaigns with your party." },
  { title: "Game Master tools", phase: 5, description: "Run encounters, quests and narration for your table." },
];

export default async function DashboardPage() {
  const user = await requireUser();
  return (
    <div className="space-y-8">
      <header>
        <p className="font-display text-xs uppercase tracking-[0.35em] text-plasma">Command deck</p>
        <h1 className="mt-2 font-display text-3xl font-bold">Welcome, {user.username}</h1>
      </header>

      <Card>
        <CardTitle>Profile</CardTitle>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-muted">Username</dt>
            <dd className="mt-1 font-semibold">{user.username}</dd>
          </div>
          <div>
            <dt className="text-muted">Email</dt>
            <dd className="mt-1 font-semibold break-all">{user.email}</dd>
          </div>
          <div>
            <dt className="text-muted">Role</dt>
            <dd className="mt-1 font-semibold">{user.role === "ADMIN" ? "Administrator" : "Player"}</dd>
          </div>
        </dl>
      </Card>

      <section aria-label="Coming soon" className="grid gap-4 sm:grid-cols-2">
        {UPCOMING.map((item) => (
          <UpcomingCard key={item.title} {...item} />
        ))}
      </section>
    </div>
  );
}
