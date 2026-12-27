import { NextRequest } from "next/server";
import {
  listAssumptions,
  createAssumption,
} from "@/lib/scopeguard/db";
import {
  AssumptionCreateSchema,
  errorResponse,
  successResponse,
} from "@/lib/scopeguard/validation";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const assumptions = await listAssumptions(id);
    return successResponse(assumptions);
  } catch (error) {
    console.error("List assumptions error:", error);
    return errorResponse("Failed to list assumptions.", 500, "SERVER_ERROR");
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const body = await request.json();
    const parsed = AssumptionCreateSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse(
        "Invalid assumption data.",
        400,
        "VALIDATION_ERROR"
      );
    }

    const assumption = await createAssumption({
      ...parsed.data,
      projectId: id,
    });

    return successResponse(assumption, 201);
  } catch (error) {
    console.error("Create assumption error:", error);
    return errorResponse("Failed to create assumption.", 500, "SERVER_ERROR");
  }
}
