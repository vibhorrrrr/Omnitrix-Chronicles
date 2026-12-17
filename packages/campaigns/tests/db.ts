import { execSync } from "node:child_process";
import path from "node:path";
import { config } from "dotenv";
import { createPrismaClient, type PrismaClient } from "@omnitrix/database";

config({ path: path.resolve(import.meta.dirname, "../../../.env"), quiet: true });

export function getTestDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("TEST_DATABASE_URL is not set. Copy .env.example to .env and run `npm run db:up`.");
  if (url === process.env.DATABASE_URL) throw new Error("TEST_DATABASE_URL must differ from DATABASE_URL");
  return url;
}

export function migrateTestDatabase(): void {
  execSync("npx prisma migrate deploy", {
    cwd: path.resolve(import.meta.dirname, "../../../database"),
    env: { ...process.env, DATABASE_URL: getTestDatabaseUrl() },
    stdio: "pipe",
  });
}

export const createTestPrisma = (): PrismaClient => createPrismaClient(getTestDatabaseUrl());

export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "login_attempts", "campaign_encounters", "campaign_quests", "campaign_npcs", "campaign_events", "campaign_invites", "campaign_members", "campaigns", "encounters", "inventory_items", "character_aliens", "characters", "users" RESTART IDENTITY CASCADE',
  );
}

/** Minimal user row for tests (the password hash is never checked here). */
export async function makeUser(prisma: PrismaClient, username: string) {
  return prisma.user.create({ data: { email: `${username}@example.com`, username, usernameLower: username.toLowerCase(), passwordHash: "x" } });
}
