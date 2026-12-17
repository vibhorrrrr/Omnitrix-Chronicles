import { createPrismaClient, type PrismaClient } from "@omnitrix/database";
import { getTestDatabaseUrl } from "./env";

export function createTestPrisma(): PrismaClient {
  return createPrismaClient(getTestDatabaseUrl());
}

export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "encounters", "inventory_items", "character_aliens", "characters", "users" RESTART IDENTITY CASCADE');
}
