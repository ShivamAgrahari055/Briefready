import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import { withGeminiRetry } from "@/lib/scopeguard/gemini-retry";
import { ScopeComparisonOutputSchema } from "@/lib/scopeguard/validation";
import {
  validateChangeItem,
  recalculateSummary,
  findDuplicateChanges,
} from "@/lib/scopeguard/comparison";

const ZOD_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    summary: {
      type: Type.OBJECT,
      properties: {
        total: { type: Type.NUMBER },
        added: { type: Type.NUMBER },
        removed: { type: Type.NUMBER },
        modified: { type: Type.NUMBER },
        unchanged: { type: Type.NUMBER },
        notMentioned: { type: Type.NUMBER },
        unclear: { type: Type.NUMBER },
      },
      required: ["total", "added", "removed", "modified", "unchanged", "notMentioned", "unclear"],
    },
    changes: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          changeId: { type: Type.STRING },
          changeType: {
            type: Type.STRING,
            enum: ["added", "removed", "modified", "unchanged", "not_mentioned", "unclear"],
          },
          baselineRequirementId: { type: Type.STRING },
          oldWording: { type: Type.STRING },
          newWording: { type: Type.STRING },
          supportingEvidence: { type: Type.STRING },
          explanation: { type: Type.STRING },
          confidenceScore: { type: Type.NUMBER },
          relatedRequirements: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          affectedDeliverables: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          potentialImpacts: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          clarificationQuestion: { type: Type.STRING },
          reviewStatus: {
            type: Type.STRING,
            enum: ["pending", "accepted", "rejected", "needs_clarification"],
          },
        },
        required: [
          "changeId",
          "changeType",
          "supportingEvidence",
          "explanation",
          "confidenceScore",
        ],
      },
    },
    assumptions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          assumptionText: { type: Type.STRING },
          supportingEvidence: { type: Type.STRING },
          reasonForClassification: { type: Type.STRING },
          relatedRequirementId: { type: Type.STRING },
          status: {
            type: Type.STRING,
            enum: ["open", "confirmed", "rejected", "superseded"],
          },
        },
        required: ["assumptionText"],
      },
    },
  },
  required: ["summary", "changes"],
};

function buildPrompt(inputs: {
  baselineRequirements: Array<{ id: string; title: string; description: string }>;
  baselineDeliverables: string[];
  baselineAssumptions: string[];
  originalRequest: string;
  newRequest: string;
}): string {
  return `
You are BriefReady ScopeGuard, a senior business analyst and requirements engineer.

Your task is to compare a NEW client request against a PREVIOUSLY APPROVED project brief
and identify every scope change between them.

INPUTS YOU RECEIVE:
- Approved baseline brief (requirements, deliverables, assumptions)
- Original client request (the one that produced the baseline)
- New client request (the proposed change)

OUTPUT CATEGORIES (classify every baseline requirement into exactly one):
1. "added" - New requirement in the new request that has no counterpart in baseline.
2. "removed" - Baseline requirement explicitly removed by the client in the new request.
   Requires supporting evidence of explicit removal. Absence alone is NOT removal.
3. "modified" - Baseline requirement changed in scope, wording, or intent.
4. "unchanged" - Baseline requirement still present with same meaning in new request.
5. "not_mentioned" - Baseline requirement not addressed in the new request.
6. "unclear" - New request contains ambiguous or contradictory language.

CRITICAL CLASSIFICATION RULES:
- Compare SEMANTIC meaning, not just wording. A paraphrase is NOT automatically new.
- Do not mark requirements "removed" merely because they are absent from the new message.
- Explicit removal requires supporting evidence from the new request.
- Distinguish added functionality from modifications to existing functionality.
- Preserve the relationship between old and new requirement IDs using baselineRequirementId.
- Support one-to-many: one baseline requirement may map to multiple new requirements.
- Identify ambiguous instructions as "unclear".
- Do NOT invent client approvals, budgets, deadlines, or requirements.
- Every classification MUST include supportingEvidence quoted from the requests.
- Never automatically approve a detected change.
- Never automatically confirm an assumption.

FIELD REQUIREMENTS:
- changeId: unique identifier (e.g., "change-1", "change-2")
- changeType: one of the six categories above
- baselineRequirementId: the ID from the baseline this maps to (null for pure additions)
- oldWording: baseline requirement wording (null for pure additions)
- newWording: new request wording (null for pure removals)
- supportingEvidence: exact quote from the original or new request
- explanation: plain-language explanation of the change
- confidenceScore: 0.0 to 1.0
- relatedRequirements: array of related baseline requirement IDs
- affectedDeliverables: array of deliverable names affected
- potentialImpacts: array of potential project impacts
- clarificationQuestion: question to ask client if unclear (null if not needed)
- reviewStatus: always "pending" (AI never approves or rejects)

ASSUMPTIONS:
- Identify assumptions implied by the new request that are NOT explicitly stated.
- Each assumption: assumptionText, supportingEvidence, reasonForClassification,
  relatedRequirementId, status (always "open" - AI never confirms assumptions).
- AI must NEVER mark an assumption as "confirmed". Only users can confirm.

OUTPUT VALIDATION:
- Every change must have supportingEvidence.
- Every change must have a confidenceScore between 0 and 1.
- Review status must always be "pending".
- Assumptions must always have status "open".
- Do not invent IDs, budgets, dates, or client approvals.

BASELINE REQUIREMENTS:
${JSON.stringify(inputs.baselineRequirements, null, 2)}

BASELINE DELIVERABLES:
${JSON.stringify(inputs.baselineDeliverables, null, 2)}

BASELINE ASSUMPTIONS:
${JSON.stringify(inputs.baselineAssumptions, null, 2)}

ORIGINAL CLIENT REQUEST:
${inputs.originalRequest}

NEW CLIENT REQUEST:
${inputs.newRequest}
`;
}

export async function compareScope(
  apiKey: string,
  inputs: {
    baselineRequirements: Array<{ id: string; title: string; description: string }>;
    baselineDeliverables: string[];
    baselineAssumptions: string[];
    originalRequest: string;
    newRequest: string;
  }
) {
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const ai = new GoogleGenAI({ apiKey });

  const prompt = buildPrompt(inputs);

  const result = await withGeminiRetry(() =>
    ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: ZOD_RESPONSE_SCHEMA,
        temperature: 0.3,
      },
    })
  );

  const rawText = result.text;
  if (!rawText) {
    throw new Error("Gemini returned an empty response.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error("Gemini returned invalid JSON.");
  }

  // Validate with Zod
  const validated = ScopeComparisonOutputSchema.safeParse(parsed);
  if (!validated.success) {
    const zerr = validated.error as z.ZodError;
    throw new Error(
      `Gemini output failed validation: ${zerr.issues.map((e) => e.message).join(", ")}`
    );
  }

  const output = validated.data;

  // Deterministic validation against baseline
  const validatedChanges: z.infer<typeof ScopeComparisonOutputSchema>["changes"] = [];
  for (const change of output.changes) {
    const validation = validateChangeItem(
      change,
      inputs.baselineRequirements,
      inputs.baselineDeliverables
    );

    if (!validation.valid) {
      continue;
    }

    if (validation.item) {
      validatedChanges.push(validation.item);
    }
  }

  // Reject duplicate changes
  const duplicates = findDuplicateChanges(validatedChanges);
  if (duplicates.length > 0) {
    const duplicateIds = duplicates.map((d) => d.changeId).join(", ");
    throw new Error(`Duplicate changes detected: ${duplicateIds}`);
  }

  // Recalculate summary counts deterministically (do not trust AI counts)
  const summary = recalculateSummary(validatedChanges);

  // Build assumptions - AI never confirms assumptions
  const assumptions = output.assumptions.map((a) => ({
    ...a,
    status: "open" as const, // Override: AI cannot confirm
  }));

  return {
    summary,
    changes: validatedChanges,
    assumptions,
  };
}

export { ScopeComparisonOutputSchema };
