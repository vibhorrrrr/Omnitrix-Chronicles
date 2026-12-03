import "server-only";
import { redirect } from "next/navigation";
import { getPrisma } from "@omnitrix/database";
import type { PublicUser } from "@omnitrix/shared-types";
import { auth } from "@/auth";
import { toPublicUser } from "./users";

/**
 * Resolves the signed-in user from the session AND the database, so deleted
 * accounts lose access immediately. Redirects to /login when unauthenticated.
 */
export async function requireUser(): Promise<PublicUser> {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) redirect("/login");
  const user = await getPrisma().user.findUnique({ where: { id } });
  if (!user) redirect("/login");
  return toPublicUser(user);
}
