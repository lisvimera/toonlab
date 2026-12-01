import {
  deleteInventoryItem,
  markInventoryPurchased,
  updateInventoryItem,
} from "@/lib/taller/db";
import {
  handleApiError,
  jsonNoStore,
  parseJsonBody,
  requireTallerSession,
} from "@/lib/taller/api-helpers";
import { MaterialCategory } from "@/lib/taller/types";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, context: RouteContext) {
  const authError = await requireTallerSession();
  if (authError) return authError;

  const { id } = await context.params;
  const body = await parseJsonBody<{
    name?: string;
    category?: MaterialCategory;
    quantityAvailable?: number;
    neededToBuy?: number;
    unit?: string;
    unitCost?: number;
    supplier?: string;
    lastPurchasedAt?: string | null;
    notes?: string;
    markPurchased?: {
      boughtQty?: number;
      unitCost?: number;
      supplier?: string;
    };
  }>(req);

  if (!body) return jsonNoStore({ error: "Cuerpo JSON inválido." }, 400);
  if (body.name !== undefined && body.name.trim().length < 1) {
    return jsonNoStore(
      { error: "El nombre del material no puede estar vacío." },
      400
    );
  }

  try {
    const item = body.markPurchased
      ? await markInventoryPurchased(id, body.markPurchased)
      : await updateInventoryItem(id, body);

    if (!item) {
      return jsonNoStore({ error: "Material no encontrado en bodega." }, 404);
    }
    return jsonNoStore({ item });
  } catch (err) {
    return handleApiError(err, "No se pudo actualizar el material en bodega.");
  }
}

export async function DELETE(_req: Request, context: RouteContext) {
  const authError = await requireTallerSession();
  if (authError) return authError;

  const { id } = await context.params;
  try {
    const deleted = await deleteInventoryItem(id);
    if (!deleted) {
      return jsonNoStore({ error: "Material no encontrado en bodega." }, 404);
    }
    return jsonNoStore({ deleted: true });
  } catch (err) {
    return handleApiError(err, "No se pudo eliminar de bodega.");
  }
}
