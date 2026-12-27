import { z } from "zod";
import { ScopeChangeItemSchema } from "@/lib/scopeguard/validation";

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(value: string): Set<string> {
  return new Set(normalizeText(value).split(/\s+/).filter(Boolean));
}

function jaccardSimilarity(a: string, b: string): number {
  const setA = tokenize(a);
  const setB = tokenize(b);
  if (setA.size === 0 && setB.size === 0) return 1;
  if (setA.size === 0 || setB.size === 0) return 0;

  const intersection = new Set([...setA].filter((x) => setB.has(x)));
  const union = new Set([...setA, ...setB]);
  return intersection.size / union.size;
}

function containsEvidence(text: string, evidence: string): boolean {
  const normalized = normalizeText(text);
  const normalizedEvidence = normalizeText(evidence);
  return normalized.includes(normalizedEvidence);
}

interface Requirement {
  id: string;
  title: string;
  description: string;
}

interface DeterministicMatch {
  baselineRequirementId: string;
  similarity: number;
  matched: boolean;
}

export function findDeterministicMatches(
  newWording: string,
  baselineRequirements: Requirement[],
  threshold: number = 0.6
): DeterministicMatch[] {
  const results: DeterministicMatch[] = [];

  for (const req of baselineRequirements) {
    const titleSimilarity = jaccardSimilarity(newWording, req.title);
    const descSimilarity = jaccardSimilarity(newWording, req.description);
    const combinedSimilarity = Math.max(titleSimilarity, descSimilarity);

    results.push({
      baselineRequirementId: req.id,
      similarity: combinedSimilarity,
      matched: combinedSimilarity >= threshold,
    });
  }

  return results.sort((a, b) => b.similarity - a.similarity);
}

export function findBestDeterministicMatch(
  newWording: string,
  baselineRequirements: Requirement[],
  threshold: number = 0.6
): DeterministicMatch | null {
  const matches = findDeterministicMatches(newWording, baselineRequirements, threshold);
  return matches.length > 0 ? matches[0] : null;
}

export function validateChangeItem(
  item: unknown,
  baselineRequirements: Requirement[],
  allDeliverables: string[]
): { valid: boolean; item?: z.infer<typeof ScopeChangeItemSchema>; errors: string[] } {
  const parsed = ScopeChangeItemSchema.safeParse(item);
  if (!parsed.success) {
    const zerr = parsed.error as z.ZodError;
    return { valid: false, errors: zerr.issues.map((e) => e.message) };
  }

  const change = parsed.data;
  const errors: string[] = [];

  // Validate baseline requirement ID against baseline
  if (change.baselineRequirementId) {
    const exists = baselineRequirements.some((r) => r.id === change.baselineRequirementId);
    if (!exists) {
      errors.push(`Baseline requirement ID "${change.baselineRequirementId}" not found in baseline.`);
    }
  }

  // Validate evidence is non-empty
  if (!change.supportingEvidence || change.supportingEvidence.trim().length === 0) {
    errors.push("Supporting evidence is required for every change.");
  }

  // Validate deliverable references
  for (const deliverable of change.affectedDeliverables) {
    if (!allDeliverables.includes(deliverable)) {
      errors.push(`Deliverable "${deliverable}" not found in baseline deliverables.`);
    }
  }

  // Recalculate confidence bounds
  if (change.confidenceScore < 0 || change.confidenceScore > 1) {
    errors.push("Confidence score must be between 0 and 1.");
  }

  return {
    valid: errors.length === 0,
    item: errors.length === 0 ? change : undefined,
    errors,
  };
}

export function recalculateSummary(
  changes: z.infer<typeof ScopeChangeItemSchema>[]
) {
  const summary = {
    total: changes.length,
    added: 0,
    removed: 0,
    modified: 0,
    unchanged: 0,
    notMentioned: 0,
    unclear: 0,
  };

  for (const change of changes) {
    switch (change.changeType) {
      case "added":
        summary.added++;
        break;
      case "removed":
        summary.removed++;
        break;
      case "modified":
        summary.modified++;
        break;
      case "unchanged":
        summary.unchanged++;
        break;
      case "not_mentioned":
        summary.notMentioned++;
        break;
      case "unclear":
        summary.unclear++;
        break;
    }
  }

  return summary;
}

export function findDuplicateChanges(
  changes: z.infer<typeof ScopeChangeItemSchema>[]
): { changeId: string; duplicateOf: string }[] {
  const seen = new Map<string, string>();
  const duplicates: { changeId: string; duplicateOf: string }[] = [];

  for (const change of changes) {
    const key = normalizeText(
      `${change.changeType}|${change.baselineRequirementId ?? ""}|${change.oldWording ?? ""}|${change.newWording ?? ""}`
    );

    if (seen.has(key)) {
      duplicates.push({ changeId: change.changeId, duplicateOf: seen.get(key)! });
    } else {
      seen.set(key, change.changeId);
    }
  }

  return duplicates;
}

export { normalizeText, jaccardSimilarity, containsEvidence, tokenize };
