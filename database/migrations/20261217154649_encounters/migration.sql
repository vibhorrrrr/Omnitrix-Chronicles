-- CreateTable
CREATE TABLE "encounters" (
    "id" TEXT NOT NULL,
    "character_id" TEXT NOT NULL,
    "encounter_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "state" JSONB NOT NULL,
    "rewards_applied" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "encounters_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "encounters_character_id_status_idx" ON "encounters"("character_id", "status");

-- AddForeignKey
ALTER TABLE "encounters" ADD CONSTRAINT "encounters_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

