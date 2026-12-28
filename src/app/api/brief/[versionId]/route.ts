import { NextRequest } from "next/server";
import { approveVersion, getVersionById } from "@/lib/scopeguard/db";
import { errorResponse, successResponse } from "@/lib/scopeguard/validation";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ versionId: string }> }
) {
  const { versionId } = await params;
  try {
    const version = await getVersionById(versionId);
    if (!version) {
      return errorResponse("Brief version not found.", 404, "NOT_FOUND");
    }

    return successResponse({
      id: version.id,
      versionNumber: version.versionNumber,
      title: version.title,
      originalRequest: version.originalRequest,
      briefData: version.briefData,
      isApproved: version.isApproved,
      approvedAt: version.approvedAt,
      createdAt: version.createdAt,
      project: {
        id: version.project.id,
        name: version.project.name,
        clientName: version.project.clientName,
      },
    });
  } catch (error) {
    console.error("Get shareable brief error:", error);
    return errorResponse("Failed to load brief.", 500, "SERVER_ERROR");
  }
}

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ versionId: string }> }
) {
  const { versionId } = await params;
  try {
    const existing = await getVersionById(versionId);
    if (!existing) {
      return errorResponse("Brief version not found.", 404, "NOT_FOUND");
    }

    const updated = await approveVersion(versionId);
    return successResponse({
      id: updated.id,
      isApproved: updated.isApproved,
      approvedAt: updated.approvedAt,
    });
  } catch (error) {
    console.error("Client sign-off error:", error);
    return errorResponse("Failed to sign off brief.", 500, "SERVER_ERROR");
  }
}
