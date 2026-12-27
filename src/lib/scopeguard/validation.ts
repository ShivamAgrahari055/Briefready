import { z } from "zod";

// ============================================================
// Compare request validation
// ============================================================

export const CompareRequestSchema = z.object({
  baselineVersionId: z.string().cuid(),
  newRequest: z.string().min(1).max(12000),
  changeDescription: z.string().optional(),
});

export type CompareRequest = z.infer<typeof CompareRequestSchema>;

// ============================================================
// Change review update validation
// ============================================================

export const ChangeReviewUpdateSchema = z.object({
  reviewStatus: z.enum(["pending", "accepted", "rejected", "needs_clarification"]),
  notes: z.string().optional(),
  decidedBy: z.string().optional(),
});

export type ChangeReviewUpdate = z.infer<typeof ChangeReviewUpdateSchema>;

// ============================================================
// Assumption create/update validation
// ============================================================

export const AssumptionCreateSchema = z.object({
  projectId: z.string().cuid(),
  sourceVersionId: z.string().cuid().optional(),
  assumptionText: z.string().min(1),
  supportingEvidence: z.string().optional(),
  reasonForClassification: z.string().optional(),
  relatedRequirementId: z.string().optional(),
  status: z.enum(["open", "confirmed", "rejected", "superseded"]).default("open"),
});

export type AssumptionCreate = z.infer<typeof AssumptionCreateSchema>;

export const AssumptionUpdateSchema = z.object({
  assumptionText: z.string().min(1).optional(),
  supportingEvidence: z.string().optional(),
  reasonForClassification: z.string().optional(),
  relatedRequirementId: z.string().optional(),
  status: z.enum(["open", "confirmed", "rejected", "superseded"]).optional(),
  resolutionNotes: z.string().optional(),
});

export type AssumptionUpdate = z.infer<typeof AssumptionUpdateSchema>;

// ============================================================
// Version creation validation
// ============================================================

export const VersionCreateSchema = z.object({
  baselineVersionId: z.string().cuid().optional(),
  title: z.string().min(1),
  originalRequest: z.string().min(1),
  briefData: z.record(z.string(), z.unknown()),
  acceptedChangeIds: z.array(z.string()).default([]),
  changeDecisions: z.array(
    z.object({
      changeId: z.string(),
      decision: z.enum(["accepted", "rejected", "needs_clarification"]),
      notes: z.string().optional(),
      decidedBy: z.string().optional(),
    })
  ).default([]),
  carriedForwardAssumptionIds: z.array(z.string()).default([]),
});

export type VersionCreate = z.infer<typeof VersionCreateSchema>;

// ============================================================
// Project creation validation
// ============================================================

export const ProjectCreateSchema = z.object({
  name: z.string().min(1),
  clientName: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
});

export type ProjectCreate = z.infer<typeof ProjectCreateSchema>;

// ============================================================
// Gemini comparison output schema
// ============================================================

export const ScopeChangeItemSchema = z.object({
  changeId: z.string(),
  changeType: z.enum([
    "added",
    "removed",
    "modified",
    "unchanged",
    "not_mentioned",
    "unclear",
  ]),
  baselineRequirementId: z.string().optional().nullable(),
  oldWording: z.string().optional().nullable(),
  newWording: z.string().optional().nullable(),
  supportingEvidence: z.string().min(1),
  explanation: z.string().min(1),
  confidenceScore: z.number().min(0).max(1),
  relatedRequirements: z.array(z.string()).default([]),
  affectedDeliverables: z.array(z.string()).default([]),
  potentialImpacts: z.array(z.string()).default([]),
  clarificationQuestion: z.string().optional().nullable(),
  reviewStatus: z.enum(["pending", "accepted", "rejected", "needs_clarification"]).default("pending"),
});

export type ScopeChangeItem = z.infer<typeof ScopeChangeItemSchema>;

export const ScopeComparisonOutputSchema = z.object({
  summary: z.object({
    total: z.number().int().nonnegative(),
    added: z.number().int().nonnegative(),
    removed: z.number().int().nonnegative(),
    modified: z.number().int().nonnegative(),
    unchanged: z.number().int().nonnegative(),
    notMentioned: z.number().int().nonnegative(),
    unclear: z.number().int().nonnegative(),
  }),
  changes: z.array(ScopeChangeItemSchema),
  assumptions: z.array(
    z.object({
      assumptionText: z.string().min(1),
      supportingEvidence: z.string().optional(),
      reasonForClassification: z.string().optional(),
      relatedRequirementId: z.string().optional().nullable(),
      status: z.enum(["open", "confirmed", "rejected", "superseded"]).default("open"),
    })
  ).default([]),
});

export type ScopeComparisonOutput = z.infer<typeof ScopeComparisonOutputSchema>;

// ============================================================
// API response envelopes
// ============================================================

export function successResponse<T>(data: T, status = 200) {
  return Response.json(
    { success: true, data },
    { status }
  );
}

export function errorResponse(
  message: string,
  status = 400,
  code?: string
) {
  return Response.json(
    { success: false, error: message, code },
    { status }
  );
}
