import { createInventoryItem, listInventory } from "@/lib/taller/db";
import {
  handleApiError,
  jsonNoStore,
  parseJsonBody,
  requireTallerSession,
} from "@/lib/taller/api-helpers";
import { MaterialCategory } from "@/lib/taller/types";

export async function GET() {
  const authError = await requireTallerSession();
  if (authError) return authError;

  try {
    const items = await listInventory();
    return jsonNoStore({ items });
  } catch (err) {
    return handleApiError(err, "Error cargando la bodega.");
  }
}

export async function POST(req: Request) {
  const authError = await requireTallerSession();
  if (authError) return authError;

  const body = await parseJsonBody<{
    name?: string;
    category?: MaterialCategory;
    quantityAvailable?: number;
    unit?: string;
    unitCost?: number;
    supplier?: string;
    lastPurchasedAt?: string | null;
    notes?: string;
  }>(req);

  if (!body || typeof body.name !== "string" || body.name.trim().length < 1) {
    return jsonNoStore(
      { error: "El nombre del material es obligatorio." },
      400
    );
  }

  try {
    const item = await createInventoryItem({
      name: body.name,
      category: body.category,
      quantityAvailable: body.quantityAvailable,
      unit: body.unit,
      unitCost: body.unitCost,
      supplier: body.supplier,
      lastPurchasedAt: body.lastPurchasedAt,
      notes: body.notes,
    });
    return jsonNoStore({ item }, 201);
  } catch (err) {
    return handleApiError(err, "No se pudo guardar en bodega.");
  }
}
