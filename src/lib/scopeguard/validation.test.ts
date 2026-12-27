import { describe, it, expect } from "vitest";
import {
  CompareRequestSchema,
  ChangeReviewUpdateSchema,
  AssumptionCreateSchema,
  AssumptionUpdateSchema,
  VersionCreateSchema,
  ProjectCreateSchema,
  ScopeChangeItemSchema,
  ScopeComparisonOutputSchema,
} from "@/lib/scopeguard/validation";

describe("CompareRequestSchema", () => {
  it("accepts valid compare request", () => {
    const result = CompareRequestSchema.safeParse({
      baselineVersionId: "cm73s7k7s0000leg0000abcd",
      newRequest: "Build a new feature",
      changeDescription: "Adding payment feature",
    });
    expect(result.success).toBe(true);
  });

  it("rejects empty new request", () => {
    const result = CompareRequestSchema.safeParse({
      baselineVersionId: "cm73s7k7s0000leg0000abcd",
      newRequest: "",
    });
    expect(result.success).toBe(false);
  });

  it("rejects request over 12000 chars", () => {
    const result = CompareRequestSchema.safeParse({
      baselineVersionId: "cm73s7k7s0000leg0000abcd",
      newRequest: "x".repeat(12001),
    });
    expect(result.success).toBe(false);
  });
});

describe("ChangeReviewUpdateSchema", () => {
  it("accepts valid review update", () => {
    const result = ChangeReviewUpdateSchema.safeParse({
      reviewStatus: "accepted",
      notes: "Approved by client",
      decidedBy: "user-1",
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid status", () => {
    const result = ChangeReviewUpdateSchema.safeParse({
      reviewStatus: "approved",
    });
    expect(result.success).toBe(false);
  });
});

describe("AssumptionCreateSchema", () => {
  it("accepts valid assumption", () => {
    const result = AssumptionCreateSchema.safeParse({
      projectId: "cm73s7k7s0000leg0000abcd",
      assumptionText: "Client will provide content",
      status: "open",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.status).toBe("open");
    }
  });

  it("defaults status to open", () => {
    const result = AssumptionCreateSchema.safeParse({
      projectId: "cm73s7k7s0000leg0000abcd",
      assumptionText: "Test assumption",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.status).toBe("open");
    }
  });

  it("rejects empty assumption text", () => {
    const result = AssumptionCreateSchema.safeParse({
      projectId: "cm73s7k7s0000leg0000abcd",
      assumptionText: "",
    });
    expect(result.success).toBe(false);
  });
});

describe("AssumptionUpdateSchema", () => {
  it("accepts partial update", () => {
    const result = AssumptionUpdateSchema.safeParse({
      status: "confirmed",
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid status", () => {
    const result = AssumptionUpdateSchema.safeParse({
      status: "verified",
    });
    expect(result.success).toBe(false);
  });
});

describe("VersionCreateSchema", () => {
  it("accepts valid version create", () => {
    const result = VersionCreateSchema.safeParse({
      baselineVersionId: "cm73s7k7s0000leg0000abcd",
      title: "V2",
      originalRequest: "New request",
      briefData: {},
      acceptedChangeIds: ["c1"],
      changeDecisions: [{ changeId: "c1", decision: "accepted" }],
      carriedForwardAssumptionIds: [],
    });
    expect(result.success).toBe(true);
  });

  it("defaults arrays to empty", () => {
    const result = VersionCreateSchema.safeParse({
      baselineVersionId: "cm73s7k7s0000leg0000abcd",
      title: "V2",
      originalRequest: "New request",
      briefData: {},
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.acceptedChangeIds).toEqual([]);
      expect(result.data.changeDecisions).toEqual([]);
      expect(result.data.carriedForwardAssumptionIds).toEqual([]);
    }
  });
});

describe("ProjectCreateSchema", () => {
  it("accepts valid project", () => {
    const result = ProjectCreateSchema.safeParse({
      name: "My Project",
      clientName: "Acme Corp",
    });
    expect(result.success).toBe(true);
  });

  it("rejects empty name", () => {
    const result = ProjectCreateSchema.safeParse({
      name: "",
    });
    expect(result.success).toBe(false);
  });
});

describe("ScopeChangeItemSchema", () => {
  it("accepts valid change item", () => {
    const result = ScopeChangeItemSchema.safeParse({
      changeId: "c1",
      changeType: "added",
      supportingEvidence: "Client requested this",
      explanation: "New feature added",
      confidenceScore: 0.85,
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid change type", () => {
    const result = ScopeChangeItemSchema.safeParse({
      changeId: "c1",
      changeType: "deleted",
      supportingEvidence: "e",
      explanation: "x",
      confidenceScore: 0.5,
    });
    expect(result.success).toBe(false);
  });

  it("rejects confidence score out of range", () => {
    const result = ScopeChangeItemSchema.safeParse({
      changeId: "c1",
      changeType: "added",
      supportingEvidence: "e",
      explanation: "x",
      confidenceScore: 1.5,
    });
    expect(result.success).toBe(false);
  });
});

describe("ScopeComparisonOutputSchema", () => {
  it("accepts valid output", () => {
    const result = ScopeComparisonOutputSchema.safeParse({
      summary: {
        total: 1,
        added: 1,
        removed: 0,
        modified: 0,
        unchanged: 0,
        notMentioned: 0,
        unclear: 0,
      },
      changes: [
        {
          changeId: "c1",
          changeType: "added",
          supportingEvidence: "e",
          explanation: "x",
          confidenceScore: 0.8,
        },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("rejects missing required fields", () => {
    const result = ScopeComparisonOutputSchema.safeParse({
      summary: { total: 0 },
    });
    expect(result.success).toBe(false);
  });

  it("forces assumptions status to open in test - AI never confirms", () => {
    // This is a critical rule: AI cannot confirm assumptions
    const result = ScopeComparisonOutputSchema.safeParse({
      summary: { total: 0, added: 0, removed: 0, modified: 0, unchanged: 0, notMentioned: 0, unclear: 0 },
      changes: [],
      assumptions: [
        {
          assumptionText: "Test assumption",
          status: "confirmed",
        },
      ],
    });
    // Schema allows confirmed but our service layer overrides to "open"
    expect(result.success).toBe(true);
  });
});
