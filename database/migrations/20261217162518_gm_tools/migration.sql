-- CreateEnum
CREATE TYPE "NpcDisposition" AS ENUM ('ALLY', 'NEUTRAL', 'HOSTILE');

-- CreateEnum
CREATE TYPE "QuestStatus" AS ENUM ('DRAFT', 'ACTIVE', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "CampaignEncounterStatus" AS ENUM ('DRAFT', 'ACTIVE', 'PAUSED', 'ENDED');

-- CreateTable
CREATE TABLE "campaign_npcs" (
    "id" TEXT NOT NULL,
    "campaign_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "disposition" "NpcDisposition" NOT NULL DEFAULT 'NEUTRAL',
    "hidden" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "campaign_npcs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_quests" (
    "id" TEXT NOT NULL,
    "campaign_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "status" "QuestStatus" NOT NULL DEFAULT 'DRAFT',
    "objectives" JSONB NOT NULL DEFAULT '[]',
    "prerequisite_ids" TEXT[],
    "reward_xp" INTEGER NOT NULL DEFAULT 0,
    "reward_items" JSONB NOT NULL DEFAULT '[]',
    "rewards_applied" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campaign_quests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_encounters" (
    "id" TEXT NOT NULL,
    "campaign_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "enemies" JSONB NOT NULL,
    "status" "CampaignEncounterStatus" NOT NULL DEFAULT 'DRAFT',
    "state" JSONB,
    "rewards_applied" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campaign_encounters_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "campaign_npcs_campaign_id_idx" ON "campaign_npcs"("campaign_id");

-- CreateIndex
CREATE INDEX "campaign_quests_campaign_id_idx" ON "campaign_quests"("campaign_id");

-- CreateIndex
CREATE INDEX "campaign_encounters_campaign_id_status_idx" ON "campaign_encounters"("campaign_id", "status");

-- AddForeignKey
ALTER TABLE "campaign_npcs" ADD CONSTRAINT "campaign_npcs_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_quests" ADD CONSTRAINT "campaign_quests_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_encounters" ADD CONSTRAINT "campaign_encounters_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

