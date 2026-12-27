-- Migration: init
-- Created: 2026-12-26
-- Initial schema for BriefReady ScopeGuard
-- This migration was created for an existing database that was previously
-- initialized via `prisma db push`. It is marked as already applied.

-- CreateTable
CREATE TABLE "Project" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "clientName" TEXT,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BriefVersion" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "title" TEXT,
    "originalRequest" TEXT NOT NULL,
    "briefData" JSONB NOT NULL DEFAULT '{}',
    "approvedAt" TIMESTAMP(3),
    "isApproved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BriefVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScopeChangeAnalysis" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "baselineVersionId" TEXT NOT NULL,
    "newRequest" TEXT NOT NULL,
    "changeDescription" TEXT,
    "analysisData" JSONB NOT NULL DEFAULT '{}',
    "status" TEXT NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ScopeChangeAnalysis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScopeChange" (
    "id" TEXT NOT NULL,
    "analysisId" TEXT NOT NULL,
    "changeId" TEXT NOT NULL,
    "changeType" TEXT NOT NULL,
    "baselineRequirementId" TEXT,
    "oldWording" TEXT,
    "newWording" TEXT,
    "supportingEvidence" TEXT NOT NULL,
    "explanation" TEXT NOT NULL,
    "confidenceScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "relatedRequirements" JSONB NOT NULL DEFAULT '[]',
    "affectedDeliverables" JSONB NOT NULL DEFAULT '[]',
    "potentialImpacts" JSONB NOT NULL DEFAULT '[]',
    "clarificationQuestion" TEXT,
    "reviewStatus" TEXT NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "reviewedAt" TIMESTAMP(3),

    CONSTRAINT "ScopeChange_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Assumption" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "sourceVersionId" TEXT,
    "assumptionText" TEXT NOT NULL,
    "supportingEvidence" TEXT,
    "reasonForClassification" TEXT,
    "relatedRequirementId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'open',
    "resolutionNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Assumption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChangeDecision" (
    "id" TEXT NOT NULL,
    "changeId" TEXT NOT NULL,
    "decision" TEXT NOT NULL,
    "decidedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedBy" TEXT,
    "notes" TEXT,

    CONSTRAINT "ChangeDecision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VersionChange" (
    "id" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "changeId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VersionChange_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BriefVersion_projectId_idx" ON "BriefVersion"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "BriefVersion_projectId_versionNumber_key" ON "BriefVersion"("projectId", "versionNumber");

-- CreateIndex
CREATE INDEX "ScopeChangeAnalysis_projectId_idx" ON "ScopeChangeAnalysis"("projectId");

-- CreateIndex
CREATE INDEX "ScopeChangeAnalysis_baselineVersionId_idx" ON "ScopeChangeAnalysis"("baselineVersionId");

-- CreateIndex
CREATE INDEX "ScopeChange_analysisId_idx" ON "ScopeChange"("analysisId");

-- CreateIndex
CREATE INDEX "ScopeChange_changeType_idx" ON "ScopeChange"("changeType");

-- CreateIndex
CREATE INDEX "ScopeChange_reviewStatus_idx" ON "ScopeChange"("reviewStatus");

-- CreateIndex
CREATE INDEX "Assumption_projectId_idx" ON "Assumption"("projectId");

-- CreateIndex
CREATE INDEX "Assumption_status_idx" ON "Assumption"("status");

-- CreateIndex
CREATE INDEX "ChangeDecision_changeId_idx" ON "ChangeDecision"("changeId");

-- CreateIndex
CREATE INDEX "VersionChange_versionId_idx" ON "VersionChange"("versionId");

-- CreateIndex
CREATE INDEX "VersionChange_changeId_idx" ON "VersionChange"("changeId");

-- AddForeignKey
ALTER TABLE "BriefVersion" ADD CONSTRAINT "BriefVersion_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScopeChangeAnalysis" ADD CONSTRAINT "ScopeChangeAnalysis_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScopeChangeAnalysis" ADD CONSTRAINT "ScopeChangeAnalysis_baselineVersionId_fkey" FOREIGN KEY ("baselineVersionId") REFERENCES "BriefVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScopeChange" ADD CONSTRAINT "ScopeChange_analysisId_fkey" FOREIGN KEY ("analysisId") REFERENCES "ScopeChangeAnalysis"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Assumption" ADD CONSTRAINT "Assumption_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Assumption" ADD CONSTRAINT "Assumption_sourceVersionId_fkey" FOREIGN KEY ("sourceVersionId") REFERENCES "BriefVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChangeDecision" ADD CONSTRAINT "ChangeDecision_changeId_fkey" FOREIGN KEY ("changeId") REFERENCES "ScopeChange"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VersionChange" ADD CONSTRAINT "VersionChange_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "BriefVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VersionChange" ADD CONSTRAINT "VersionChange_changeId_fkey" FOREIGN KEY ("changeId") REFERENCES "ScopeChange"("id") ON DELETE CASCADE ON UPDATE CASCADE;
