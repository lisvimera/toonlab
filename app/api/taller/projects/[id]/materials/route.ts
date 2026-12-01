import { addMaterial, InsufficientStockError } from "@/lib/taller/db";
import {
  handleApiError,
  jsonNoStore,
  parseJsonBody,
  requireTallerSession,
} from "@/lib/taller/api-helpers";
import { MaterialCategory, MaterialStatus } from "@/lib/taller/types";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(req: Request, context: RouteContext) {
  const authError = await requireTallerSession();
  if (authError) return authError;

  const { id: projectId } = await context.params;
  const body = await parseJsonBody<{
    name?: string;
    category?: MaterialCategory;
    quantityNeeded?: number;
    unit?: string;
    status?: MaterialStatus;
    unitEstimatedCost?: number;
    unitActualCost?: number;
    supplier?: string;
    inventoryItemId?: string | null;
    deductFromInventory?: boolean;
    saveToInventory?: boolean;
    inventoryStockQty?: number;
    notes?: string;
    purchasedAt?: string | null;
  }>(req);

  if (!body || typeof body.name !== "string" || body.name.trim().length < 1) {
    return jsonNoStore(
      { error: "El nombre del material es obligatorio." },
      400
    );
  }

  try {
    const material = await addMaterial(projectId, {
      name: body.name,
      category: body.category,
      quantityNeeded: body.quantityNeeded,
      unit: body.unit,
      status: body.status,
      unitEstimatedCost: body.unitEstimatedCost,
      unitActualCost: body.unitActualCost,
      supplier: body.supplier,
      inventoryItemId: body.inventoryItemId,
      deductFromInventory: body.deductFromInventory,
      saveToInventory: body.saveToInventory,
      inventoryStockQty: body.inventoryStockQty,
      notes: body.notes,
      purchasedAt: body.purchasedAt,
    });
    if (!material) {
      return jsonNoStore({ error: "Proyecto no encontrado." }, 404);
    }
    return jsonNoStore({ material }, 201);
  } catch (err) {
    if (err instanceof InsufficientStockError) {
      return jsonNoStore({ error: err.message }, 409);
    }
    return handleApiError(err, "No se pudo agregar el material.");
  }
}
