import { NextRequest } from "next/server";
import { deleteVersion } from "@/lib/scopeguard/db";
import { errorResponse, successResponse } from "@/lib/scopeguard/validation";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; versionId: string }> }
) {
  const { id, versionId } = await params;
  try {
    await deleteVersion(id, versionId);
    return successResponse({ deleted: true });
  } catch (error) {
    console.error("Delete version error:", error);
    return errorResponse(
      error instanceof Error ? error.message : "Failed to delete version.",
      400,
      "SERVER_ERROR"
    );
  }
}
