-- Migration: add_assumption_history
-- Created: 2026-12-26
-- Adds AssumptionHistory model for tracking assumption status changes

-- CreateTable
CREATE TABLE "AssumptionHistory" (
    "id" TEXT NOT NULL,
    "assumptionId" TEXT NOT NULL,
    "previousStatus" TEXT,
    "newStatus" TEXT,
    "previousAssumptionText" TEXT,
    "newAssumptionText" TEXT,
    "previousResolutionNotes" TEXT,
    "newResolutionNotes" TEXT,
    "changeReason" TEXT,
    "changedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssumptionHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AssumptionHistory_assumptionId_idx" ON "AssumptionHistory"("assumptionId");

-- CreateIndex
CREATE INDEX "AssumptionHistory_createdAt_idx" ON "AssumptionHistory"("createdAt");

-- AddForeignKey
ALTER TABLE "AssumptionHistory" ADD CONSTRAINT "AssumptionHistory_assumptionId_fkey" FOREIGN KEY ("assumptionId") REFERENCES "Assumption"("id") ON DELETE CASCADE ON UPDATE CASCADE;
