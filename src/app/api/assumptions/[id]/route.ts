import { NextRequest } from "next/server";
import { updateAssumptionWithHistory } from "@/lib/scopeguard/db";
import {
  AssumptionUpdateSchema,
  errorResponse,
  successResponse,
} from "@/lib/scopeguard/validation";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const body = await request.json();
    const parsed = AssumptionUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse(
        "Invalid assumption update data.",
        400,
        "VALIDATION_ERROR"
      );
    }

    const assumption = await updateAssumptionWithHistory(id, parsed.data);

    if (!assumption) {
      return errorResponse("Assumption not found.", 404, "NOT_FOUND");
    }

    return successResponse(assumption);
  } catch (error) {
    console.error("Update assumption error:", error);
    return errorResponse("Failed to update assumption.", 500, "SERVER_ERROR");
  }
}
