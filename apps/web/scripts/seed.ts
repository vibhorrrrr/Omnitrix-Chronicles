/**
 * Seeds the database. Both parts are optional and safe to re-run.
 *   Admin account: SEED_ADMIN_EMAIL=... SEED_ADMIN_USERNAME=... SEED_ADMIN_PASSWORD=...
 *   Demo campaign: SEED_DEMO_PASSWORD=...  (creates demo_gm, demo_ben, demo_gwen and
 *                  the "Rust Bucket Summer" campaign from content/campaigns)
 * Values may also be placed in the root .env. Nothing is seeded when unset.
 *   --reset-demo   delete the demo accounts (and everything they own) first,
 *                  e.g. `npm run db:reset-demo`, to start the demo from scratch.
 */
import path from "node:path";
import { existsSync } from "node:fs";
import { getPrisma } from "@omnitrix/database";
import { getCampaignDef } from "@omnitrix/content";
import { ensureAdmin } from "../src/server/auth/admin";
import { DEMO_ACCOUNTS, resetDemo, seedDemoCampaign } from "../src/server/gm/demo";

const rootEnv = path.resolve(import.meta.dirname, "../../../.env");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

async function main(): Promise<void> {
  const { SEED_ADMIN_EMAIL: email, SEED_ADMIN_USERNAME: username, SEED_ADMIN_PASSWORD: password } = process.env;
  if (!email || !username || !password) {
    console.log("Seed: SEED_ADMIN_EMAIL / SEED_ADMIN_USERNAME / SEED_ADMIN_PASSWORD not set — skipping admin account.");
  } else {
    const { user, created } = await ensureAdmin(getPrisma(), { email, username, password });
    console.log(`Seed: admin ${user.email} ${created ? "created" : "already existed (role ensured)"}.`);
  }

  const demoPassword = process.env.SEED_DEMO_PASSWORD;
  if (!demoPassword) {
    console.log("Seed: SEED_DEMO_PASSWORD not set — skipping the demo campaign.");
    return;
  }
  if (process.argv.includes("--reset-demo")) console.log(`Seed: removed ${await resetDemo(getPrisma())} demo accounts and their campaign.`);
  const { created } = await seedDemoCampaign(getPrisma(), getCampaignDef("rust-bucket-summer")!, demoPassword);
  console.log(`Seed: demo campaign ${created ? "created" : "already existed"}. Sign in as ${DEMO_ACCOUNTS.map((a) => a.email).join(", ")}.`);
}

main()
  .catch((err: unknown) => {
    console.error("Seed failed:", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => getPrisma().$disconnect());
