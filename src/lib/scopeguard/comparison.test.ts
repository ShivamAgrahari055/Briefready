import { describe, it, expect } from "vitest";
import {
  findDeterministicMatches,
  findBestDeterministicMatch,
  validateChangeItem,
  recalculateSummary,
  findDuplicateChanges,
  jaccardSimilarity,
  containsEvidence,
  normalizeText,
} from "@/lib/scopeguard/comparison";
import { ScopeChangeItemSchema } from "@/lib/scopeguard/validation";

const baselineRequirements = [
  { id: "req-1", title: "E-commerce website", description: "Build an online store with product catalogue" },
  { id: "req-2", title: "Payment integration", description: "Integrate Stripe payment processing" },
  { id: "req-3", title: "Admin dashboard", description: "Provide admin dashboard for order management" },
];

describe("deterministic matching", () => {
  it("finds exact match for same wording", () => {
    const matches = findDeterministicMatches("Build an online store with product catalogue", baselineRequirements, 0.6);
    expect(matches[0].baselineRequirementId).toBe("req-1");
    expect(matches[0].matched).toBe(true);
    expect(matches[0].similarity).toBeGreaterThan(0.8);
  });

  it("returns empty when no matches above threshold", () => {
    const matches = findDeterministicMatches("completely unrelated quantum physics text", baselineRequirements, 0.6);
    expect(matches.filter((m) => m.matched)).toHaveLength(0);
  });

  it("finds best match", () => {
    const best = findBestDeterministicMatch("Payment processing integration", baselineRequirements, 0.3);
    expect(best?.baselineRequirementId).toBe("req-2");
  });

  it("returns match with matched=false when no match above threshold", () => {
    const best = findBestDeterministicMatch("xyz abc def", baselineRequirements, 0.9);
    expect(best).not.toBeNull();
    expect(best!.matched).toBe(false);
    expect(best!.similarity).toBe(0);
  });
});

describe("jaccard similarity", () => {
  it("returns 1 for identical text", () => {
    expect(jaccardSimilarity("hello world", "hello world")).toBe(1);
  });

  it("returns 0 for disjoint text", () => {
    expect(jaccardSimilarity("apple banana", "cat dog")).toBe(0);
  });

  it("handles empty strings", () => {
    expect(jaccardSimilarity("", "")).toBe(1);
    expect(jaccardSimilarity("", "hello")).toBe(0);
  });
});

describe("contains evidence", () => {
  it("detects exact evidence in text", () => {
    expect(containsEvidence("Build an e-commerce website with Stripe", "e-commerce website")).toBe(true);
  });

  it("is case insensitive", () => {
    expect(containsEvidence("E-COMMERCE WEBSITE", "e-commerce website")).toBe(true);
  });

  it("returns false for missing evidence", () => {
    expect(containsEvidence("Build a website", "payment processing")).toBe(false);
  });
});

describe("normalize text", () => {
  it("lowercases and removes punctuation", () => {
    expect(normalizeText("Hello, World!")).toBe("hello world");
  });

  it("collapses whitespace", () => {
    expect(normalizeText("  multiple    spaces  ")).toBe("multiple spaces");
  });
});

describe("validate change item", () => {
  const validChange = {
    changeId: "change-1",
    changeType: "added" as const,
    baselineRequirementId: null,
    oldWording: null,
    newWording: "New feature requested",
    supportingEvidence: "Client said add new feature",
    explanation: "Added new feature per client request",
    confidenceScore: 0.9,
    relatedRequirements: [],
    affectedDeliverables: [],
    potentialImpacts: [],
    clarificationQuestion: null,
    reviewStatus: "pending" as const,
  };

  it("validates a well-formed change item", () => {
    const result = validateChangeItem(validChange, baselineRequirements, []);
    expect(result.valid).toBe(true);
    expect(result.item).toBeDefined();
    expect(result.errors).toHaveLength(0);
  });

  it("rejects missing supporting evidence", () => {
    const invalid = { ...validChange, supportingEvidence: "" };
    const result = validateChangeItem(invalid, baselineRequirements, []);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it("rejects unknown baseline requirement ID", () => {
    const invalid = { ...validChange, changeType: "modified" as const, baselineRequirementId: "req-999", oldWording: "old", newWording: "new" };
    const result = validateChangeItem(invalid, baselineRequirements, []);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes("not found"))).toBe(true);
  });

  it("rejects out-of-range confidence score", () => {
    const invalid = { ...validChange, confidenceScore: 1.5 };
    const result = validateChangeItem(invalid, baselineRequirements, []);
    expect(result.valid).toBe(false);
  });
});

describe("recalculate summary", () => {
  it("counts changes by type correctly", () => {
    const changes = [
      { ...ScopeChangeItemSchema.parse({ changeId: "c1", changeType: "added", supportingEvidence: "e", explanation: "x", confidenceScore: 0.8 }) },
      { ...ScopeChangeItemSchema.parse({ changeId: "c2", changeType: "added", supportingEvidence: "e", explanation: "x", confidenceScore: 0.8 }) },
      { ...ScopeChangeItemSchema.parse({ changeId: "c3", changeType: "removed", supportingEvidence: "e", explanation: "x", confidenceScore: 0.8 }) },
      { ...ScopeChangeItemSchema.parse({ changeId: "c4", changeType: "modified", supportingEvidence: "e", explanation: "x", confidenceScore: 0.8 }) },
      { ...ScopeChangeItemSchema.parse({ changeId: "c5", changeType: "unchanged", supportingEvidence: "e", explanation: "x", confidenceScore: 0.8 }) },
      { ...ScopeChangeItemSchema.parse({ changeId: "c6", changeType: "not_mentioned", supportingEvidence: "e", explanation: "x", confidenceScore: 0.8 }) },
      { ...ScopeChangeItemSchema.parse({ changeId: "c7", changeType: "unclear", supportingEvidence: "e", explanation: "x", confidenceScore: 0.8 }) },
    ];

    const summary = recalculateSummary(changes);
    expect(summary.total).toBe(7);
    expect(summary.added).toBe(2);
    expect(summary.removed).toBe(1);
    expect(summary.modified).toBe(1);
    expect(summary.unchanged).toBe(1);
    expect(summary.notMentioned).toBe(1);
    expect(summary.unclear).toBe(1);
  });
});

describe("find duplicate changes", () => {
  it("detects duplicates based on normalized key", () => {
    const changes = [
      ScopeChangeItemSchema.parse({ changeId: "c1", changeType: "added", baselineRequirementId: null, oldWording: null, newWording: "New feature", supportingEvidence: "e", explanation: "x", confidenceScore: 0.8, relatedRequirements: [], affectedDeliverables: [], potentialImpacts: [], clarificationQuestion: null, reviewStatus: "pending" }),
      ScopeChangeItemSchema.parse({ changeId: "c2", changeType: "added", baselineRequirementId: null, oldWording: null, newWording: "New feature", supportingEvidence: "e", explanation: "x", confidenceScore: 0.8, relatedRequirements: [], affectedDeliverables: [], potentialImpacts: [], clarificationQuestion: null, reviewStatus: "pending" }),
    ];

    const duplicates = findDuplicateChanges(changes);
    expect(duplicates).toHaveLength(1);
    expect(duplicates[0].changeId).toBe("c2");
    expect(duplicates[0].duplicateOf).toBe("c1");
  });
});
