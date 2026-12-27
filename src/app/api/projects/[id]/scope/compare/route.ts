import { NextRequest } from "next/server";
import { getVersionById, createScopeChangeAnalysis, getProject, getAnalysisById } from "@/lib/scopeguard/db";
import { compareScope } from "@/lib/scopeguard/gemini";
import {
  CompareRequestSchema,
  errorResponse,
  successResponse,
} from "@/lib/scopeguard/validation";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const body = await request.json();
    const parsed = CompareRequestSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse(
        "Invalid compare request.",
        400,
        "VALIDATION_ERROR"
      );
    }

    const { baselineVersionId, newRequest, changeDescription } = parsed.data;

    // Verify project exists
    const project = await getProject(id);
    if (!project) {
      return errorResponse("Project not found.", 404, "NOT_FOUND");
    }

    // Verify baseline version exists and is approved
    const baseline = await getVersionById(baselineVersionId);
    if (!baseline) {
      return errorResponse("Baseline version not found.", 404, "NOT_FOUND");
    }

    if (baseline.projectId !== id) {
      return errorResponse("Baseline version does not belong to this project.", 400, "INVALID_BASELINE");
    }

    if (!baseline.isApproved) {
      return errorResponse("Baseline version must be approved before comparison.", 400, "BASELINE_NOT_APPROVED");
    }

    // Extract baseline data from briefData
    const briefData = baseline.briefData as Record<string, unknown>;
    const requirements: Array<{ id: string; title: string; description: string }> =
      (briefData.requirements as Array<{ id: string; title: string; description: string }>) ?? [];
    const deliverables: string[] = (briefData.deliverables as string[]) ?? [];
    const assumptions: string[] = (briefData.assumptions as string[]) ?? [];

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return errorResponse("Gemini API key not configured.", 500, "MISSING_API_KEY");
    }

    // Run Gemini comparison
    const result = await compareScope(apiKey, {
      baselineRequirements: requirements,
      baselineDeliverables: deliverables,
      baselineAssumptions: assumptions,
      originalRequest: baseline.originalRequest,
      newRequest,
    });

    // Persist analysis
    const analysis = await createScopeChangeAnalysis({
      projectId: id,
      baselineVersionId,
      newRequest,
      changeDescription: changeDescription ?? undefined,
      analysisData: {
        summary: result.summary,
        changes: result.changes,
        assumptions: result.assumptions,
      },
    });

    // Persist individual changes
    for (const change of result.changes) {
      await import("@/lib/scopeguard/db").then(({ createScopeChange }) =>
        createScopeChange({
          analysisId: analysis.id,
          changeId: change.changeId,
          changeType: change.changeType,
          baselineRequirementId: change.baselineRequirementId ?? undefined,
          oldWording: change.oldWording ?? undefined,
          newWording: change.newWording ?? undefined,
          supportingEvidence: change.supportingEvidence,
          explanation: change.explanation,
          confidenceScore: change.confidenceScore,
          relatedRequirements: change.relatedRequirements,
          affectedDeliverables: change.affectedDeliverables,
          potentialImpacts: change.potentialImpacts,
          clarificationQuestion: change.clarificationQuestion ?? undefined,
          reviewStatus: change.reviewStatus,
        })
      );
    }

    // Persist AI-suggested assumptions as open assumptions
    for (const assumption of result.assumptions) {
      await import("@/lib/scopeguard/db").then(({ createAssumption }) =>
        createAssumption({
          projectId: id,
          sourceVersionId: baselineVersionId,
          assumptionText: assumption.assumptionText,
          supportingEvidence: assumption.supportingEvidence ?? undefined,
          reasonForClassification: assumption.reasonForClassification ?? undefined,
          relatedRequirementId: assumption.relatedRequirementId ?? undefined,
          status: "open",
        })
      );
    }

    const fullAnalysis = await getAnalysisById(analysis.id);
    return successResponse(fullAnalysis, 201);
  } catch (error) {
    console.error("Scope compare error:", error);

    if (error instanceof Error) {
      if (error.message.includes("Gemini API key")) {
        return errorResponse(error.message, 500, "MISSING_API_KEY");
      }
      if (error.message.includes("validation")) {
        return errorResponse(error.message, 400, "VALIDATION_ERROR");
      }
      if (error.message.includes("not found")) {
        return errorResponse(error.message, 404, "NOT_FOUND");
      }
      if (error.message.includes("Gemini returned") || error.message.includes("invalid JSON")) {
        return errorResponse("AI analysis failed. Please try again.", 502, "AI_ERROR");
      }
    }

    return errorResponse("Scope comparison failed.", 500, "SERVER_ERROR");
  }
}
