import type { ReactNode } from "react";
import { requireUser } from "@/server/auth/session";

/** Every route in this group requires an authenticated user. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  await requireUser();
  return <div className="py-10">{children}</div>;
}
