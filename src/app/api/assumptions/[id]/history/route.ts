import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { errorResponse, successResponse } from "@/lib/scopeguard/validation";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    // Verify the assumption exists
    const assumption = await db.assumption.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!assumption) {
      return errorResponse("Assumption not found.", 404, "NOT_FOUND");
    }

    // Retrieve history records, newest first
    const history = await db.assumptionHistory.findMany({
      where: { assumptionId: id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        previousStatus: true,
        newStatus: true,
        previousAssumptionText: true,
        newAssumptionText: true,
        previousResolutionNotes: true,
        newResolutionNotes: true,
        changeReason: true,
        changedBy: true,
        createdAt: true,
      },
    });

    return successResponse(history);
  } catch (error) {
    console.error("Get assumption history error:", error);
    return errorResponse("Failed to get assumption history.", 500, "SERVER_ERROR");
  }
}
