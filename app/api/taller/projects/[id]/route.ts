import { deleteProject, getProjectById, updateProject } from "@/lib/taller/db";
import {
  handleApiError,
  jsonNoStore,
  parseJsonBody,
  requireTallerSession,
} from "@/lib/taller/api-helpers";
import { ProjectStatus } from "@/lib/taller/types";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: Request, context: RouteContext) {
  const authError = await requireTallerSession();
  if (authError) return authError;

  const { id } = await context.params;
  try {
    const project = await getProjectById(id);
    if (!project) return jsonNoStore({ error: "Proyecto no encontrado." }, 404);
    return jsonNoStore({ project });
  } catch (err) {
    return handleApiError(err, "Error consultando el proyecto.");
  }
}

export async function PATCH(req: Request, context: RouteContext) {
  const authError = await requireTallerSession();
  if (authError) return authError;

  const { id } = await context.params;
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
  }>(req);

  if (!body) return jsonNoStore({ error: "Cuerpo JSON inválido." }, 400);
  if (body.name !== undefined && body.name.trim().length < 2) {
    return jsonNoStore(
      { error: "El nombre del proyecto debe tener al menos 2 caracteres." },
      400
    );
  }

  try {
    const project = await updateProject(id, body);
    if (!project) return jsonNoStore({ error: "Proyecto no encontrado." }, 404);
    return jsonNoStore({ project });
  } catch (err) {
    return handleApiError(err, "No se pudo actualizar el proyecto.");
  }
}

export async function DELETE(_req: Request, context: RouteContext) {
  const authError = await requireTallerSession();
  if (authError) return authError;

  const { id } = await context.params;
  try {
    const deleted = await deleteProject(id);
    if (!deleted) return jsonNoStore({ error: "Proyecto no encontrado." }, 404);
    return jsonNoStore({ deleted: true });
  } catch (err) {
    return handleApiError(err, "No se pudo eliminar el proyecto.");
  }
}
