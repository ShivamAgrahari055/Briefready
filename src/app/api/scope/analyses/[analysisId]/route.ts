import { NextRequest } from "next/server";
import { getAnalysisById } from "@/lib/scopeguard/db";
import { errorResponse, successResponse } from "@/lib/scopeguard/validation";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ analysisId: string }> }
) {
  const { analysisId } = await params;
  try {
    const analysis = await getAnalysisById(analysisId);

    if (!analysis) {
      return errorResponse("Analysis not found.", 404, "NOT_FOUND");
    }

    return successResponse(analysis);
  } catch (error) {
    console.error("Get analysis error:", error);
    return errorResponse("Failed to get analysis.", 500, "SERVER_ERROR");
  }
}
