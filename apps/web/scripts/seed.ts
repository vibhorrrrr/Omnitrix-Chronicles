/**
 * Seeds the database. Currently: optional administrator account.
 *   SEED_ADMIN_EMAIL=... SEED_ADMIN_USERNAME=... SEED_ADMIN_PASSWORD=... npm run db:seed
 * Values may also be placed in the root .env. Nothing is seeded when unset.
 */
import path from "node:path";
import { existsSync } from "node:fs";
import { getPrisma } from "@omnitrix/database";
import { ensureAdmin } from "../src/server/auth/admin";

const rootEnv = path.resolve(import.meta.dirname, "../../../.env");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

async function main(): Promise<void> {
  const { SEED_ADMIN_EMAIL: email, SEED_ADMIN_USERNAME: username, SEED_ADMIN_PASSWORD: password } = process.env;
  if (!email || !username || !password) {
    console.log("Seed: SEED_ADMIN_EMAIL / SEED_ADMIN_USERNAME / SEED_ADMIN_PASSWORD not set — skipping admin account.");
    return;
  }
  const { user, created } = await ensureAdmin(getPrisma(), { email, username, password });
  console.log(`Seed: admin ${user.email} ${created ? "created" : "already existed (role ensured)"}.`);
}

main()
  .catch((err: unknown) => {
    console.error("Seed failed:", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => getPrisma().$disconnect());
