import { db } from "@/lib/db";
import {
  Project,
  BriefVersion,
  ScopeChangeAnalysis,
  ScopeChange,
  Assumption,
  ChangeDecision,
  VersionChange,
  Prisma,
} from "@prisma/client";

// ============================================================
// Project queries
// ============================================================

export async function createProject(data: {
  name: string;
  clientName?: string | null;
  description?: string | null;
}) {
  return db.project.create({
    data: {
      name: data.name,
      clientName: data.clientName ?? null,
      description: data.description ?? null,
    },
  });
}

export async function deleteProject(id: string) {
  // Check if project exists
  const project = await db.project.findUnique({
    where: { id },
    include: {
      versions: true,
      assumptions: true,
      analyses: true,
    },
  });

  if (!project) {
    throw new Error("Project not found.");
  }

  // Delete the project - cascade deletes versions, assumptions, analyses due to onDelete: Cascade
  return db.project.delete({
    where: { id },
  });
}

export async function getProject(id: string) {
  return db.project.findUnique({
    where: { id },
    include: {
      versions: {
        orderBy: { versionNumber: "asc" },
        include: {
          analyses: {
            orderBy: { createdAt: "desc" },
            include: {
              changes: {
                orderBy: { changeId: "asc" },
                include: {
                  decisions: true,
                },
              },
            },
          },
          versionChanges: {
            include: {
              change: true,
            },
          },
          assumptions: {
            orderBy: { createdAt: "desc" },
          },
        },
      },
      assumptions: {
        orderBy: { createdAt: "desc" },
      },
    },
  });
}

export async function listProjects() {
  return db.project.findMany({
    orderBy: { updatedAt: "desc" },
    include: {
      versions: {
        orderBy: { versionNumber: "asc" },
        take: 5,
      },
      _count: {
        select: { versions: true, assumptions: true },
      },
    },
  });
}

// ============================================================
// BriefVersion queries
// ============================================================

export async function createBriefVersion(data: {
  projectId: string;
  versionNumber: number;
  title?: string;
  originalRequest: string;
  briefData: Record<string, unknown>;
  isApproved?: boolean;
}) {
  const existing = await db.briefVersion.findFirst({
    where: {
      projectId: data.projectId,
      versionNumber: data.versionNumber,
    },
  });

  if (existing) {
    throw new Error(`Version ${data.versionNumber} already exists for this project.`);
  }

  return db.briefVersion.create({
    data: {
      projectId: data.projectId,
      versionNumber: data.versionNumber,
      title: data.title ?? null,
      originalRequest: data.originalRequest,
      briefData: data.briefData as Prisma.InputJsonValue,
      isApproved: data.isApproved ?? false,
    },
  });
}

export async function getApprovedVersions(projectId: string) {
  return db.briefVersion.findMany({
    where: {
      projectId,
      isApproved: true,
    },
    orderBy: { versionNumber: "asc" },
    include: {
      analyses: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });
}

export async function getVersionById(id: string) {
  return db.briefVersion.findUnique({
    where: { id },
    include: {
      project: true,
      analyses: {
        orderBy: { createdAt: "desc" },
        include: {
          changes: {
            include: {
              decisions: true,
            },
          },
        },
      },
      versionChanges: {
        include: {
          change: true,
        },
      },
      assumptions: {
        orderBy: { createdAt: "desc" },
      },
    },
  });
}

export async function approveVersion(id: string) {
  return db.briefVersion.update({
    where: { id },
    data: {
      isApproved: true,
      approvedAt: new Date(),
    },
  });
}

export async function deleteVersion(projectId: string, versionId: string) {
  return db.$transaction(async (tx) => {
    const version = await tx.briefVersion.findUnique({
      where: { id: versionId },
      select: { id: true, projectId: true },
    });

    if (!version || version.projectId !== projectId) {
      throw new Error("Version not found.");
    }

    // Remove scope change analyses referencing this baseline version
    await tx.scopeChangeAnalysis.deleteMany({
      where: { baselineVersionId: versionId },
    });

    // Preserve project assumptions by unlinking sourceVersionId
    await tx.assumption.updateMany({
      where: { sourceVersionId: versionId },
      data: { sourceVersionId: null },
    });

    return tx.briefVersion.delete({
      where: { id: versionId },
    });
  });
}

// ============================================================
// ScopeChangeAnalysis queries
// ============================================================

export async function createScopeChangeAnalysis(data: {
  projectId: string;
  baselineVersionId: string;
  newRequest: string;
  changeDescription?: string;
  analysisData: Record<string, unknown>;
}) {
  return db.scopeChangeAnalysis.create({
    data: {
      projectId: data.projectId,
      baselineVersionId: data.baselineVersionId,
      newRequest: data.newRequest,
      changeDescription: data.changeDescription ?? null,
      analysisData: data.analysisData as Prisma.InputJsonValue,
      status: "completed",
    },
    include: {
      changes: {
        orderBy: { changeId: "asc" },
      },
    },
  });
}

export async function getAnalysisById(id: string) {
  return db.scopeChangeAnalysis.findUnique({
    where: { id },
    include: {
      project: true,
      baselineVersion: true,
      changes: {
        orderBy: { changeId: "asc" },
        include: {
          decisions: true,
        },
      },
    },
  });
}

export async function listAnalyses(projectId: string) {
  return db.scopeChangeAnalysis.findMany({
    where: { projectId },
    orderBy: { createdAt: "desc" },
    include: {
      baselineVersion: true,
      _count: {
        select: { changes: true },
      },
    },
  });
}

// ============================================================
// ScopeChange queries
// ============================================================

export async function createScopeChange(data: {
  analysisId: string;
  changeId: string;
  changeType: string;
  baselineRequirementId?: string;
  oldWording?: string;
  newWording?: string;
  supportingEvidence: string;
  explanation: string;
  confidenceScore: number;
  relatedRequirements: string[];
  affectedDeliverables: string[];
  potentialImpacts: string[];
  clarificationQuestion?: string;
  reviewStatus?: string;
}) {
  return db.scopeChange.create({
    data: {
      analysisId: data.analysisId,
      changeId: data.changeId,
      changeType: data.changeType,
      baselineRequirementId: data.baselineRequirementId ?? null,
      oldWording: data.oldWording ?? null,
      newWording: data.newWording ?? null,
      supportingEvidence: data.supportingEvidence,
      explanation: data.explanation,
      confidenceScore: data.confidenceScore,
      relatedRequirements: data.relatedRequirements as Prisma.InputJsonValue,
      affectedDeliverables: data.affectedDeliverables as Prisma.InputJsonValue,
      potentialImpacts: data.potentialImpacts as Prisma.InputJsonValue,
      clarificationQuestion: data.clarificationQuestion ?? null,
      reviewStatus: data.reviewStatus ?? "pending",
    },
  });
}

export async function updateScopeChangeReview(
  changeId: string,
  data: { reviewStatus: string; notes?: string; decidedBy?: string }
) {
  return db.$transaction(async (tx) => {
    const change = await tx.scopeChange.update({
      where: { id: changeId },
      data: {
        reviewStatus: data.reviewStatus,
        reviewedAt: new Date(),
      },
      include: {
        decisions: true,
      },
    });

    if (!change) {
      throw new Error("Change not found.");
    }

    if (data.decidedBy) {
      await tx.changeDecision.create({
        data: {
          changeId: change.id,
          decision: data.reviewStatus,
          decidedBy: data.decidedBy,
          notes: data.notes ?? null,
        },
      });
    }

    return change;
  });
}

// ============================================================
// Assumption queries
// ============================================================

export async function createAssumption(data: {
  projectId: string;
  sourceVersionId?: string;
  assumptionText: string;
  supportingEvidence?: string;
  reasonForClassification?: string;
  relatedRequirementId?: string;
  status?: string;
}) {
  return db.assumption.create({
    data: {
      projectId: data.projectId,
      sourceVersionId: data.sourceVersionId ?? null,
      assumptionText: data.assumptionText,
      supportingEvidence: data.supportingEvidence ?? null,
      reasonForClassification: data.reasonForClassification ?? null,
      relatedRequirementId: data.relatedRequirementId ?? null,
      status: data.status ?? "open",
    },
  });
}

export async function listAssumptions(projectId: string) {
  return db.assumption.findMany({
    where: { projectId },
    orderBy: { createdAt: "desc" },
  });
}

export async function updateAssumption(
  id: string,
  data: {
    assumptionText?: string;
    supportingEvidence?: string;
    reasonForClassification?: string;
    relatedRequirementId?: string;
    status?: string;
    resolutionNotes?: string;
  }
) {
  return db.assumption.update({
    where: { id },
    data: {
      assumptionText: data.assumptionText ?? undefined,
      supportingEvidence: data.supportingEvidence ?? undefined,
      reasonForClassification: data.reasonForClassification ?? undefined,
      relatedRequirementId: data.relatedRequirementId ?? undefined,
      status: data.status ?? undefined,
      resolutionNotes: data.resolutionNotes ?? undefined,
    },
  });
}

export async function updateAssumptionWithHistory(
  id: string,
  data: {
    assumptionText?: string;
    supportingEvidence?: string;
    reasonForClassification?: string;
    relatedRequirementId?: string;
    status?: string;
    resolutionNotes?: string;
  },
  changedBy?: string
) {
  return db.$transaction(async (tx) => {
    // Retrieve current assumption
    const current = await tx.assumption.findUnique({
      where: { id },
    });

    if (!current) {
      throw new Error("Assumption not found.");
    }

    // Determine what actually changed
    const changes: Array<{
      field: string;
      previousValue: unknown;
      newValue: unknown;
    }> = [];

    if (data.assumptionText !== undefined && data.assumptionText !== current.assumptionText) {
      changes.push({ field: "assumptionText", previousValue: current.assumptionText, newValue: data.assumptionText });
    }
    if (data.status !== undefined && data.status !== current.status) {
      changes.push({ field: "status", previousValue: current.status, newValue: data.status });
    }
    if (data.resolutionNotes !== undefined && data.resolutionNotes !== current.resolutionNotes) {
      changes.push({ field: "resolutionNotes", previousValue: current.resolutionNotes, newValue: data.resolutionNotes });
    }
    if (data.supportingEvidence !== undefined && data.supportingEvidence !== current.supportingEvidence) {
      changes.push({ field: "supportingEvidence", previousValue: current.supportingEvidence, newValue: data.supportingEvidence });
    }
    if (data.reasonForClassification !== undefined && data.reasonForClassification !== current.reasonForClassification) {
      changes.push({ field: "reasonForClassification", previousValue: current.reasonForClassification, newValue: data.reasonForClassification });
    }
    if (data.relatedRequirementId !== undefined && data.relatedRequirementId !== current.relatedRequirementId) {
      changes.push({ field: "relatedRequirementId", previousValue: current.relatedRequirementId, newValue: data.relatedRequirementId });
    }

    // If no actual changes, skip history record
    if (changes.length === 0) {
      return await tx.assumption.update({
        where: { id },
        data: {
          assumptionText: data.assumptionText ?? undefined,
          supportingEvidence: data.supportingEvidence ?? undefined,
          reasonForClassification: data.reasonForClassification ?? undefined,
          relatedRequirementId: data.relatedRequirementId ?? undefined,
          status: data.status ?? undefined,
          resolutionNotes: data.resolutionNotes ?? undefined,
        },
      });
    }

    // Build history record
    const statusChange = changes.find((c) => c.field === "status");
    const textChange = changes.find((c) => c.field === "assumptionText");
    const notesChange = changes.find((c) => c.field === "resolutionNotes");

    const changeReason = statusChange
      ? `Status changed from ${statusChange.previousValue} to ${statusChange.newValue}`
      : textChange
      ? "Assumption text updated"
      : notesChange
      ? "Resolution notes updated"
      : "Assumption updated";

    // Create history record and update assumption in one transaction
    const [, updated] = await Promise.all([
      tx.assumptionHistory.create({
        data: {
          assumptionId: id,
          previousStatus: statusChange?.previousValue as string | undefined,
          newStatus: statusChange?.newValue as string | undefined,
          previousAssumptionText: textChange?.previousValue as string | undefined,
          newAssumptionText: textChange?.newValue as string | undefined,
          previousResolutionNotes: notesChange?.previousValue as string | undefined,
          newResolutionNotes: notesChange?.newValue as string | undefined,
          changeReason,
          changedBy,
        },
      }),
      tx.assumption.update({
        where: { id },
        data: {
          assumptionText: data.assumptionText ?? undefined,
          supportingEvidence: data.supportingEvidence ?? undefined,
          reasonForClassification: data.reasonForClassification ?? undefined,
          relatedRequirementId: data.relatedRequirementId ?? undefined,
          status: data.status ?? undefined,
          resolutionNotes: data.resolutionNotes ?? undefined,
        },
      }),
    ]);

    return updated;
  });
}

// ============================================================
// VersionChange queries
// ============================================================

export async function createVersionChange(data: {
  versionId: string;
  changeId: string;
  action: string;
}) {
  return db.versionChange.create({
    data: {
      versionId: data.versionId,
      changeId: data.changeId,
      action: data.action,
    },
  });
}

export async function getVersionChanges(versionId: string) {
  return db.versionChange.findMany({
    where: { versionId },
    include: {
      change: true,
    },
    orderBy: { createdAt: "asc" },
  });
}

// ============================================================
// Transactional version creation
// ============================================================

export async function createNewVersionFromDecisions(data: {
  projectId: string;
  baselineVersionId?: string;
  title: string;
  originalRequest: string;
  briefData: Record<string, unknown>;
  acceptedChangeIds: string[];
  changeDecisions: Array<{
    changeId: string;
    decision: "accepted" | "rejected" | "needs_clarification";
    notes?: string;
    decidedBy?: string;
  }>;
  carriedForwardAssumptionIds: string[];
}) {
  return db.$transaction(async (tx) => {
    let baselineVersionNumber = 0;
    if (data.baselineVersionId) {
      const baseline = await tx.briefVersion.findUnique({
        where: { id: data.baselineVersionId },
      });

      if (!baseline) {
        throw new Error("Baseline version not found.");
      }
      baselineVersionNumber = baseline.versionNumber;
    }

    const lastVersion = await tx.briefVersion.findFirst({
      where: { projectId: data.projectId },
      orderBy: { versionNumber: "desc" },
    });

    const nextVersionNumber = (lastVersion?.versionNumber ?? 0) + 1;

    // Create the new version
    const newVersion = await tx.briefVersion.create({
      data: {
        projectId: data.projectId,
        versionNumber: nextVersionNumber,
        title: data.title,
        originalRequest: data.originalRequest,
        briefData: data.briefData as Prisma.InputJsonValue,
        isApproved: false,
      },
    });

    // Record version changes for accepted changes (verify ScopeChange exists to avoid FK rollback)
    for (const changeId of data.acceptedChangeIds) {
      const exists = await tx.scopeChange.findUnique({
        where: { id: changeId },
        select: { id: true },
      });
      if (exists) {
        await tx.versionChange.create({
          data: {
            versionId: newVersion.id,
            changeId,
            action: "added",
          },
        });
      }
    }

    // Create change decisions (verify ScopeChange exists)
    for (const decision of data.changeDecisions) {
      const exists = await tx.scopeChange.findUnique({
        where: { id: decision.changeId },
        select: { id: true },
      });
      if (exists) {
        await tx.changeDecision.create({
          data: {
            changeId: decision.changeId,
            decision: decision.decision,
            decidedBy: decision.decidedBy ?? null,
            notes: decision.notes ?? null,
          },
        });
      }
    }

    // Carry forward assumptions
    for (const assumptionId of data.carriedForwardAssumptionIds) {
      const assumption = await tx.assumption.findUnique({
        where: { id: assumptionId },
      });

      if (assumption) {
        await tx.assumption.create({
          data: {
            projectId: data.projectId,
            sourceVersionId: newVersion.id,
            assumptionText: assumption.assumptionText,
            supportingEvidence: assumption.supportingEvidence,
            reasonForClassification: assumption.reasonForClassification,
            relatedRequirementId: assumption.relatedRequirementId,
            status: "open",
            resolutionNotes: baselineVersionNumber
              ? `Carried forward from version ${baselineVersionNumber}`
              : "Carried forward",
          },
        });
      }
    }

    return newVersion;
  });
}

export type { Project, BriefVersion, ScopeChangeAnalysis, ScopeChange, Assumption, ChangeDecision, VersionChange };
