import { NextResponse } from "next/server";
import { computeLineTotal, exportAllData } from "@/lib/taller/db";
import { handleApiError, requireTallerSession } from "@/lib/taller/api-helpers";

function csvCell(value: unknown): string {
  const str = String(value ?? "");
  // Protege contra inyección de fórmulas al abrir el CSV en Excel/Sheets.
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET(req: Request) {
  const authError = await requireTallerSession();
  if (authError) return authError;

  const { searchParams } = new URL(req.url);
  const format = searchParams.get("format") ?? "json";
  const dateTag = new Date().toISOString().slice(0, 10);

  try {
    const { projects, inventory } = await exportAllData();

    if (format === "inventory-csv") {
      const headers = [
        "Material",
        "Categoría",
        "Disponible",
        "Por comprar",
        "Unidad",
        "Costo Unitario",
        "Valor Total Stock",
        "Dónde se compró",
        "Última Compra",
        "Notas",
      ];
      const lines = [headers.map(csvCell).join(",")];
      for (const item of inventory) {
        lines.push(
          [
            item.name,
            item.category,
            item.quantityAvailable,
            item.neededToBuy,
            item.unit,
            item.unitCost,
            computeLineTotal(item.quantityAvailable, item.unitCost),
            item.supplier,
            item.lastPurchasedAt ?? "",
            item.notes,
          ]
            .map(csvCell)
            .join(",")
        );
      }

      return new NextResponse(`\uFEFF${lines.join("\r\n")}`, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="toonlab-bodega-${dateTag}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    if (format === "csv") {
      const headers = [
        "Proyecto",
        "Estado Proyecto",
        "Presupuesto Tope",
        "Horas",
        "Valor Hora",
        "Mano de Obra",
        "Margen %",
        "Valor Margen",
        "Total Sugerido",
        "Material",
        "Categoría",
        "Cantidad Necesaria",
        "Unidad",
        "Estado Material",
        "Valor Unit. Estimado",
        "Total Estimado",
        "Valor Unit. Real",
        "Total Real",
        "Dónde se compró",
        "Fecha Compra",
        "Notas",
      ];

      const lines = [headers.map(csvCell).join(",")];
      for (const proj of projects) {
        const laborCost = computeLineTotal(
          proj.estimatedHours,
          proj.hourlyRate
        );
        const baseCost = proj.totalActual + laborCost;
        const marginAmount = Math.round(
          baseCost * (Math.max(0, proj.profitMarginPct) / 100)
        );
        const suggestedTotal = baseCost + marginAmount;

        if (proj.materials.length === 0) {
          lines.push(
            [
              proj.name,
              proj.status,
              proj.targetBudget,
              proj.estimatedHours,
              proj.hourlyRate,
              laborCost,
              proj.profitMarginPct,
              marginAmount,
              suggestedTotal,
              "",
              "",
              "",
              "",
              "",
              "",
              "",
              "",
              "",
              "",
              "",
              proj.notes,
            ]
              .map(csvCell)
              .join(",")
          );
          continue;
        }
        for (const mat of proj.materials) {
          lines.push(
            [
              proj.name,
              proj.status,
              proj.targetBudget,
              proj.estimatedHours,
              proj.hourlyRate,
              laborCost,
              proj.profitMarginPct,
              marginAmount,
              suggestedTotal,
              mat.name,
              mat.category,
              mat.quantityNeeded,
              mat.unit,
              mat.status,
              mat.unitEstimatedCost,
              mat.estimatedCost,
              mat.unitActualCost,
              mat.actualCost,
              mat.supplier,
              mat.purchasedAt ?? "",
              mat.notes,
            ]
              .map(csvCell)
              .join(",")
          );
        }
      }

      return new NextResponse(`\uFEFF${lines.join("\r\n")}`, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="toonlab-presupuestos-${dateTag}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const payload = JSON.stringify(
      { exportedAt: new Date().toISOString(), projects, inventory },
      null,
      2
    );
    return new NextResponse(payload, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="toonlab-respaldo-${dateTag}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return handleApiError(err, "No se pudo exportar el respaldo.");
  }
}
