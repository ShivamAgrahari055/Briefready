import { NextRequest } from "next/server";
import { createProject, listProjects } from "@/lib/scopeguard/db";
import { ProjectCreateSchema, errorResponse, successResponse } from "@/lib/scopeguard/validation";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = ProjectCreateSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse(
        "Invalid project data.",
        400,
        "VALIDATION_ERROR"
      );
    }

    const project = await createProject(parsed.data);
    return successResponse(project, 201);
  } catch (error) {
    console.error("Create project error:", error);
    return errorResponse("Failed to create project.", 500, "SERVER_ERROR");
  }
}

export async function GET() {
  try {
    const projects = await listProjects();
    return successResponse(projects);
  } catch (error) {
    console.error("List projects error:", error);
    return errorResponse("Failed to list projects.", 500, "SERVER_ERROR");
  }
}
