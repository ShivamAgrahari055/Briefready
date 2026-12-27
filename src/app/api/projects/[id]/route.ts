import { NextRequest } from "next/server";
import { getProject, deleteProject } from "@/lib/scopeguard/db";
import { errorResponse, successResponse } from "@/lib/scopeguard/validation";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const project = await getProject(id);

    if (!project) {
      return errorResponse("Project not found.", 404, "NOT_FOUND");
    }

    return successResponse(project);
  } catch (error) {
    console.error("Get project error:", error);
    return errorResponse("Failed to get project.", 500, "SERVER_ERROR");
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const project = await deleteProject(id);

    if (!project) {
      return errorResponse("Project not found.", 404, "NOT_FOUND");
    }

    return successResponse({ id, deleted: true });
  } catch (error) {
    console.error("Delete project error:", error);

    if (error instanceof Error) {
      if (error.message === "Project not found.") {
        return errorResponse(error.message, 404, "NOT_FOUND");
      }
    }

    return errorResponse("Failed to delete project.", 500, "SERVER_ERROR");
  }
}
