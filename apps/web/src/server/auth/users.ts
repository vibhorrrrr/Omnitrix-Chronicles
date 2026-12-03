import { Prisma, type PrismaClient, type User } from "@omnitrix/database";
import {
  loginInputSchema,
  registerInputSchema,
  type PublicUser,
} from "@omnitrix/shared-types";
import { getDummyHash, hashPassword, verifyPassword } from "./password";

export type RegisterErrorCode = "VALIDATION" | "EMAIL_TAKEN" | "USERNAME_TAKEN";

export type RegisterResult =
  | { ok: true; user: PublicUser }
  | { ok: false; code: RegisterErrorCode; fieldErrors: Record<string, string[]> };

export function toPublicUser(user: User): PublicUser {
  return { id: user.id, email: user.email, username: user.username, role: user.role };
}

/** Validates input server-side and creates a user. Never trusts client validation. */
export async function registerUser(prisma: PrismaClient, rawInput: unknown): Promise<RegisterResult> {
  const parsed = registerInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      (fieldErrors[key] ??= []).push(issue.message);
    }
    return { ok: false, code: "VALIDATION", fieldErrors };
  }
  const { email, username, password } = parsed.data;
  const usernameLower = username.toLowerCase();

  const existing = await prisma.user.findFirst({
    where: { OR: [{ email }, { usernameLower }] },
    select: { email: true },
  });
  if (existing) return conflict(existing.email === email ? "EMAIL_TAKEN" : "USERNAME_TAKEN");

  const passwordHash = await hashPassword(password);
  try {
    const user = await prisma.user.create({
      data: { email, username, usernameLower, passwordHash },
    });
    return { ok: true, user: toPublicUser(user) };
  } catch (err) {
    // Unique constraint race between the check above and the insert.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      const target = JSON.stringify(err.meta ?? {});
      return conflict(target.includes("email") ? "EMAIL_TAKEN" : "USERNAME_TAKEN");
    }
    throw err;
  }
}

function conflict(code: "EMAIL_TAKEN" | "USERNAME_TAKEN"): RegisterResult {
  return code === "EMAIL_TAKEN"
    ? { ok: false, code, fieldErrors: { email: ["An account with this email already exists"] } }
    : { ok: false, code, fieldErrors: { username: ["This username is taken"] } };
}

/** Returns the user for valid credentials, otherwise null. Constant-ish time for unknown emails. */
export async function authenticateUser(prisma: PrismaClient, rawInput: unknown): Promise<PublicUser | null> {
  const parsed = loginInputSchema.safeParse(rawInput);
  if (!parsed.success) return null;

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (!user) {
    await verifyPassword(parsed.data.password, await getDummyHash());
    return null;
  }
  const valid = await verifyPassword(parsed.data.password, user.passwordHash);
  return valid ? toPublicUser(user) : null;
}
