import { deleteMaterial, updateMaterial } from "@/lib/taller/db";
import {
  handleApiError,
  jsonNoStore,
  parseJsonBody,
  requireTallerSession,
} from "@/lib/taller/api-helpers";
import { MaterialCategory, MaterialStatus } from "@/lib/taller/types";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, context: RouteContext) {
  const authError = await requireTallerSession();
  if (authError) return authError;

  const { id } = await context.params;
  const body = await parseJsonBody<{
    name?: string;
    category?: MaterialCategory;
    quantityNeeded?: number;
    unit?: string;
    status?: MaterialStatus;
    unitEstimatedCost?: number;
    unitActualCost?: number;
    supplier?: string;
    notes?: string;
    purchasedAt?: string | null;
  }>(req);

  if (!body) return jsonNoStore({ error: "Cuerpo JSON inválido." }, 400);
  if (body.name !== undefined && body.name.trim().length < 1) {
    return jsonNoStore(
      { error: "El nombre del material no puede estar vacío." },
      400
    );
  }

  try {
    const material = await updateMaterial(id, body);
    if (!material) {
      return jsonNoStore({ error: "Material no encontrado." }, 404);
    }
    return jsonNoStore({ material });
  } catch (err) {
    return handleApiError(err, "No se pudo actualizar el material.");
  }
}

export async function DELETE(_req: Request, context: RouteContext) {
  const authError = await requireTallerSession();
  if (authError) return authError;

  const { id } = await context.params;
  try {
    const deleted = await deleteMaterial(id);
    if (!deleted) {
      return jsonNoStore({ error: "Material no encontrado." }, 404);
    }
    return jsonNoStore({ deleted: true });
  } catch (err) {
    return handleApiError(err, "No se pudo eliminar el material.");
  }
}
