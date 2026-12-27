import { NextRequest } from "next/server";
import { listAnalyses } from "@/lib/scopeguard/db";
import { errorResponse, successResponse } from "@/lib/scopeguard/validation";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const analyses = await listAnalyses(id);
    return successResponse(analyses);
  } catch (error) {
    console.error("List analyses error:", error);
    return errorResponse("Failed to list analyses.", 500, "SERVER_ERROR");
  }
}
