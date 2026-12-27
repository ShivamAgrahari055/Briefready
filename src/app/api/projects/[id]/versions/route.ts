import { NextRequest } from "next/server";
import {
  getApprovedVersions,
  createNewVersionFromDecisions,
} from "@/lib/scopeguard/db";
import {
  VersionCreateSchema,
  errorResponse,
  successResponse,
} from "@/lib/scopeguard/validation";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const versions = await getApprovedVersions(id);
    return successResponse(versions);
  } catch (error) {
    console.error("List versions error:", error);
    return errorResponse("Failed to list versions.", 500, "SERVER_ERROR");
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const body = await request.json();
    const parsed = VersionCreateSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse(
        "Invalid version data.",
        400,
        "VALIDATION_ERROR"
      );
    }

    const data = parsed.data;

    // Use transactional version creation that records decisions,
    // version changes, and carries forward assumptions
    const version = await createNewVersionFromDecisions({
      projectId: id,
      baselineVersionId: data.baselineVersionId,
      title: data.title,
      originalRequest: data.originalRequest,
      briefData: data.briefData,
      acceptedChangeIds: data.acceptedChangeIds,
      changeDecisions: data.changeDecisions,
      carriedForwardAssumptionIds: data.carriedForwardAssumptionIds,
    });

    return successResponse(version, 201);
  } catch (error) {
    console.error("Create version error:", error);
    return errorResponse(
      error instanceof Error ? error.message : "Failed to create version.",
      400,
      "SERVER_ERROR"
    );
  }
}
