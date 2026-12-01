import { NextResponse } from "next/server";
import { exportAllData } from "@/lib/taller/db";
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
  const format = searchParams.get("format") === "csv" ? "csv" : "json";
  const dateTag = new Date().toISOString().slice(0, 10);

  try {
    const projects = await exportAllData();

    if (format === "csv") {
      const headers = [
        "Proyecto",
        "Estado Proyecto",
        "Presupuesto Tope",
        "Material",
        "Categoría",
        "Cantidad Necesaria",
        "Unidad",
        "Estado Material",
        "Costo Estimado",
        "Costo Real",
        "Fecha Compra",
        "Notas",
      ];

      const lines = [headers.map(csvCell).join(",")];
      for (const proj of projects) {
        if (proj.materials.length === 0) {
          lines.push(
            [
              proj.name,
              proj.status,
              proj.targetBudget,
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
              mat.name,
              mat.category,
              mat.quantityNeeded,
              mat.unit,
              mat.status,
              mat.estimatedCost,
              mat.actualCost,
              mat.purchasedAt ?? "",
              mat.notes,
            ]
              .map(csvCell)
              .join(",")
          );
        }
      }

      // BOM UTF-8 para que Excel abra tildes correctamente.
      const csvContent = `\uFEFF${lines.join("\r\n")}`;
      return new NextResponse(csvContent, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="toonlab-presupuestos-${dateTag}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const payload = JSON.stringify(
      { exportedAt: new Date().toISOString(), projects },
      null,
      2
    );
    return new NextResponse(payload, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="toonlab-presupuestos-${dateTag}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return handleApiError(err, "No se pudo exportar el respaldo.");
  }
}
