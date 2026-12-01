import { createProject, listProjects } from "@/lib/taller/db";
import {
  handleApiError,
  jsonNoStore,
  parseJsonBody,
  requireTallerSession,
} from "@/lib/taller/api-helpers";
import { ProjectStatus } from "@/lib/taller/types";

export async function GET() {
  const authError = await requireTallerSession();
  if (authError) return authError;

  try {
    const projects = await listProjects();
    return jsonNoStore({ projects });
  } catch (err) {
    return handleApiError(err, "Error cargando proyectos.");
  }
}

export async function POST(req: Request) {
  const authError = await requireTallerSession();
  if (authError) return authError;

  const body = await parseJsonBody<{
    name?: string;
    notes?: string;
    status?: ProjectStatus;
    targetBudget?: number;
    estimatedHours?: number;
    hourlyRate?: number;
    profitMarginPct?: number;
    startDate?: string | null;
    targetEndDate?: string | null;
    cloneFromId?: string | null;
  }>(req);

  if (!body || typeof body.name !== "string" || body.name.trim().length < 2) {
    return jsonNoStore(
      { error: "El nombre del proyecto debe tener al menos 2 caracteres." },
      400
    );
  }

  try {
    const project = await createProject({
      name: body.name,
      notes: body.notes,
      status: body.status,
      targetBudget: body.targetBudget,
      estimatedHours: body.estimatedHours,
      hourlyRate: body.hourlyRate,
      profitMarginPct: body.profitMarginPct,
      startDate: body.startDate,
      targetEndDate: body.targetEndDate,
      cloneFromId: body.cloneFromId,
    });
    return jsonNoStore({ project }, 201);
  } catch (err) {
    return handleApiError(err, "No se pudo crear el proyecto.");
  }
}
