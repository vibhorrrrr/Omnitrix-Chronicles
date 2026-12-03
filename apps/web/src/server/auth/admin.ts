import type { PrismaClient } from "@omnitrix/database";
import { registerInputSchema, type PublicUser } from "@omnitrix/shared-types";
import { hashPassword } from "./password";
import { toPublicUser } from "./users";

/**
 * Idempotently ensures an administrator account exists.
 * Creates it if missing; otherwise promotes the existing account (password unchanged).
 */
export async function ensureAdmin(prisma: PrismaClient, rawInput: unknown): Promise<{ user: PublicUser; created: boolean }> {
  const { email, username, password } = registerInputSchema.parse(rawInput);
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    const user = await prisma.user.update({ where: { id: existing.id }, data: { role: "ADMIN" } });
    return { user: toPublicUser(user), created: false };
  }
  const user = await prisma.user.create({
    data: { email, username, usernameLower: username.toLowerCase(), passwordHash: await hashPassword(password), role: "ADMIN" },
  });
  return { user: toPublicUser(user), created: true };
}
