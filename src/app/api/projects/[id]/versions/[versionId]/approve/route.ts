import { NextRequest } from "next/server";
import { approveVersion } from "@/lib/scopeguard/db";
import { errorResponse, successResponse } from "@/lib/scopeguard/validation";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; versionId: string }> }
) {
  const { versionId } = await params;
  try {
    const version = await approveVersion(versionId);

    if (!version) {
      return errorResponse("Version not found.", 404, "NOT_FOUND");
    }

    return successResponse(version);
  } catch (error) {
    console.error("Approve version error:", error);
    return errorResponse("Failed to approve version.", 500, "SERVER_ERROR");
  }
}
