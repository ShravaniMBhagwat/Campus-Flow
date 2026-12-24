-- AlterTable
ALTER TABLE "ActivityLog" ADD COLUMN     "correctionEventId" TEXT,
ADD COLUMN     "referenceNumber" TEXT;

-- AlterTable
ALTER TABLE "JourneyStage" ADD COLUMN     "becamePendingAt" TIMESTAMPTZ,
ADD COLUMN     "referenceNumber" TEXT;

-- AlterTable
ALTER TABLE "Stage" ADD COLUMN     "referenceLabel" TEXT,
ADD COLUMN     "requiresReference" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "ActivityLog_correctionEventId_idx" ON "ActivityLog"("correctionEventId");


-- Backfill becamePendingAt for any already-PENDING JourneyStage rows using their Journey.createdAt
UPDATE "JourneyStage" js
SET "becamePendingAt" = j."createdAt"
FROM "Journey" j
WHERE js."journeyId" = j."id"
  AND js."status" = 'PENDING'
  AND js."becamePendingAt" IS NULL;
