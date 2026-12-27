import { NextRequest } from "next/server";
import { updateScopeChangeReview } from "@/lib/scopeguard/db";
import {
  ChangeReviewUpdateSchema,
  errorResponse,
  successResponse,
} from "@/lib/scopeguard/validation";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ changeId: string }> }
) {
  const { changeId } = await params;
  try {
    const body = await request.json();
    const parsed = ChangeReviewUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse(
        "Invalid review update data.",
        400,
        "VALIDATION_ERROR"
      );
    }

    const { reviewStatus, notes, decidedBy } = parsed.data;

    const change = await updateScopeChangeReview(changeId, {
      reviewStatus,
      notes,
      decidedBy,
    });

    if (!change) {
      return errorResponse("Change not found.", 404, "NOT_FOUND");
    }

    return successResponse(change);
  } catch (error) {
    console.error("Update change review error:", error);
    return errorResponse("Failed to update change review.", 500, "SERVER_ERROR");
  }
}
