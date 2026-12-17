import { createPrismaClient, type PrismaClient } from "@omnitrix/database";
import { getTestDatabaseUrl } from "./env";

export function createTestPrisma(): PrismaClient {
  return createPrismaClient(getTestDatabaseUrl());
}

export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "login_attempts", "campaign_encounters", "campaign_quests", "campaign_npcs", "campaign_events", "campaign_invites", "campaign_members", "campaigns", "encounters", "inventory_items", "character_aliens", "characters", "users" RESTART IDENTITY CASCADE');
}
