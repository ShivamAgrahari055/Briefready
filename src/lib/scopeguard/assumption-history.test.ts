import { describe, it, expect, vi, beforeEach } from "vitest";
import { AssumptionUpdateSchema } from "@/lib/scopeguard/validation";

// Mock the Prisma client
const mockAssumptionUpdate = vi.fn();
const mockAssumptionHistoryCreate = vi.fn();
const mockAssumptionFindUnique = vi.fn();

vi.mock("@/lib/db", () => ({
  db: {
    assumption: {
      findUnique: mockAssumptionFindUnique,
      update: mockAssumptionUpdate,
    },
    assumptionHistory: {
      create: mockAssumptionHistoryCreate,
    },
    $transaction: vi.fn(async (callback) => {
      return callback({
        assumption: {
          findUnique: mockAssumptionFindUnique,
          update: mockAssumptionUpdate,
        },
        assumptionHistory: {
          create: mockAssumptionHistoryCreate,
        },
      });
    }),
  },
}));

describe("AssumptionUpdateSchema", () => {
  it("accepts valid status update", () => {
    const result = AssumptionUpdateSchema.safeParse({
      status: "confirmed",
      resolutionNotes: "Confirmed by client.",
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid status", () => {
    const result = AssumptionUpdateSchema.safeParse({
      status: "verified",
    });
    expect(result.success).toBe(false);
  });

  it("accepts partial update with only text", () => {
    const result = AssumptionUpdateSchema.safeParse({
      assumptionText: "Updated assumption text.",
    });
    expect(result.success).toBe(true);
  });

  it("accepts empty update object", () => {
    const result = AssumptionUpdateSchema.safeParse({});
    expect(result.success).toBe(true);
  });
});

describe("updateAssumptionWithHistory", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates history record when status changes", async () => {
    const { updateAssumptionWithHistory } = await import("@/lib/scopeguard/db");

    mockAssumptionFindUnique.mockResolvedValue({
      id: "assumption-1",
      assumptionText: "Client will provide content.",
      status: "open",
      resolutionNotes: null,
    });

    mockAssumptionUpdate.mockResolvedValue({
      id: "assumption-1",
      assumptionText: "Client will provide content.",
      status: "confirmed",
      resolutionNotes: "Confirmed by user.",
    });

    mockAssumptionHistoryCreate.mockResolvedValue({
      id: "history-1",
      assumptionId: "assumption-1",
      previousStatus: "open",
      newStatus: "confirmed",
      previousResolutionNotes: null,
      changeReason: "Status changed from open to confirmed",
      createdAt: new Date(),
    });

    await updateAssumptionWithHistory("assumption-1", {
      status: "confirmed",
      resolutionNotes: "Confirmed by user.",
    }, "user-1");

    expect(mockAssumptionHistoryCreate).toHaveBeenCalledWith({
      data: {
        assumptionId: "assumption-1",
        previousStatus: "open",
        newStatus: "confirmed",
        previousAssumptionText: undefined,
        newAssumptionText: undefined,
        previousResolutionNotes: null,
        newResolutionNotes: "Confirmed by user.",
        changeReason: "Status changed from open to confirmed",
        changedBy: "user-1",
      },
    });
    await updateAssumptionWithHistory("assumption-1", {
      status: "confirmed",
      resolutionNotes: "Confirmed by user.",
    }, "user-1");
  });

  it("creates history record when assumption text changes", async () => {
    const { updateAssumptionWithHistory } = await import("@/lib/scopeguard/db");

    mockAssumptionFindUnique.mockResolvedValue({
      id: "assumption-1",
      assumptionText: "Old text.",
      status: "open",
      resolutionNotes: null,
    });

    mockAssumptionUpdate.mockResolvedValue({
      id: "assumption-1",
      assumptionText: "New text.",
      status: "open",
      resolutionNotes: null,
    });

    mockAssumptionHistoryCreate.mockResolvedValue({
      id: "history-1",
      assumptionId: "assumption-1",
      previousAssumptionText: "Old text.",
      newAssumptionText: "New text.",
      changeReason: "Assumption text updated",
      createdAt: new Date(),
    });

    const result = await updateAssumptionWithHistory("assumption-1", {
      assumptionText: "New text.",
    });

    expect(mockAssumptionHistoryCreate).toHaveBeenCalled();
    const createCall = mockAssumptionHistoryCreate.mock.calls[0][0];
    expect(createCall.data.previousAssumptionText).toBe("Old text.");
    expect(createCall.data.newAssumptionText).toBe("New text.");
    expect(result.assumptionText).toBe("New text.");
  });

  it("does NOT create history record for no-op update", async () => {
    const { updateAssumptionWithHistory } = await import("@/lib/scopeguard/db");

    mockAssumptionFindUnique.mockResolvedValue({
      id: "assumption-1",
      assumptionText: "Same text.",
      status: "open",
      resolutionNotes: null,
    });

    mockAssumptionUpdate.mockResolvedValue({
      id: "assumption-1",
      assumptionText: "Same text.",
      status: "open",
      resolutionNotes: null,
    });

    await updateAssumptionWithHistory("assumption-1", {
      assumptionText: "Same text.",
    });

    expect(mockAssumptionHistoryCreate).not.toHaveBeenCalled();
  });

  it("creates history record when resolution notes change", async () => {
    const { updateAssumptionWithHistory } = await import("@/lib/scopeguard/db");

    mockAssumptionFindUnique.mockResolvedValue({
      id: "assumption-1",
      assumptionText: "Test assumption.",
      status: "open",
      resolutionNotes: null,
    });

    mockAssumptionUpdate.mockResolvedValue({
      id: "assumption-1",
      assumptionText: "Test assumption.",
      status: "open",
      resolutionNotes: "Updated notes.",
    });

    mockAssumptionHistoryCreate.mockResolvedValue({
      id: "history-1",
      assumptionId: "assumption-1",
      previousResolutionNotes: null,
      newResolutionNotes: "Updated notes.",
      changeReason: "Resolution notes updated",
      createdAt: new Date(),
    });

    await updateAssumptionWithHistory("assumption-1", {
      resolutionNotes: "Updated notes.",
    });

    expect(mockAssumptionHistoryCreate).toHaveBeenCalled();
    const createCall = mockAssumptionHistoryCreate.mock.calls[0][0];
    expect(createCall.data.previousResolutionNotes).toBeNull();
    expect(createCall.data.newResolutionNotes).toBe("Updated notes.");
  });

  it("throws error when assumption not found", async () => {
    const { updateAssumptionWithHistory } = await import("@/lib/scopeguard/db");

    mockAssumptionFindUnique.mockResolvedValue(null);

    await expect(
      updateAssumptionWithHistory("nonexistent", { status: "confirmed" })
    ).rejects.toThrow("Assumption not found.");

    expect(mockAssumptionHistoryCreate).not.toHaveBeenCalled();
  });
});
