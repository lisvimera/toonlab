import crypto from "node:crypto";
import { neon } from "@neondatabase/serverless";
import {
  MATERIAL_CATEGORIES,
  MaterialCategory,
  MaterialItem,
  MaterialStatus,
  ProjectStatus,
  ProjectSummary,
  ProjectWithMaterials,
} from "./types";

type SqlClient = ReturnType<typeof neon>;

let schemaInitPromise: Promise<void> | null = null;

function getSql(): SqlClient {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error("DATABASE_URL no está configurada en el servidor.");
  }
  return neon(url);
}

function toIsoDate(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const str = String(value);
  return str.length >= 10 ? str.slice(0, 10) : str;
}

function toIsoTimestamp(value: unknown): string {
  if (!value) return new Date().toISOString();
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function normalizeCategory(value: unknown): MaterialCategory {
  const str = String(value ?? "");
  return (MATERIAL_CATEGORIES as readonly string[]).includes(str)
    ? (str as MaterialCategory)
    : "Otro";
}

function mapMaterialRow(row: Record<string, unknown>): MaterialItem {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    name: String(row.name),
    category: normalizeCategory(row.category),
    quantityNeeded: Number(row.quantity_needed ?? 1),
    unit: String(row.unit ?? "und"),
    status: (row.status as MaterialStatus) ?? "por_comprar",
    estimatedCost: Number(row.estimated_cost ?? 0),
    actualCost: Number(row.actual_cost ?? 0),
    notes: String(row.notes ?? ""),
    purchasedAt: toIsoDate(row.purchased_at),
    createdAt: toIsoTimestamp(row.created_at),
    updatedAt: toIsoTimestamp(row.updated_at),
  };
}

function mapProjectSummaryRow(row: Record<string, unknown>): ProjectSummary {
  return {
    id: String(row.id),
    name: String(row.name),
    notes: String(row.notes ?? ""),
    status: (row.status as ProjectStatus) ?? "en_curso",
    targetBudget: Number(row.target_budget ?? 0),
    estimatedHours: Number(row.estimated_hours ?? 0),
    startDate: toIsoDate(row.start_date),
    targetEndDate: toIsoDate(row.target_end_date),
    createdAt: toIsoTimestamp(row.created_at),
    updatedAt: toIsoTimestamp(row.updated_at),
    totalItems: Number(row.total_items ?? 0),
    readyItems: Number(row.ready_items ?? 0),
    pendingItems: Number(row.pending_items ?? 0),
    totalEstimated: Number(row.total_estimated ?? 0),
    totalActual: Number(row.total_actual ?? 0),
  };
}

export async function ensureSchema(): Promise<void> {
  if (!schemaInitPromise) {
    schemaInitPromise = (async () => {
      const sql = getSql();

      await sql`
        CREATE TABLE IF NOT EXISTS taller_meta (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        )
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS taller_projects (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          notes TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL DEFAULT 'en_curso',
          target_budget INTEGER NOT NULL DEFAULT 0,
          estimated_hours NUMERIC(6,2) NOT NULL DEFAULT 0,
          start_date DATE,
          target_end_date DATE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS taller_materials (
          id TEXT PRIMARY KEY,
          project_id TEXT NOT NULL REFERENCES taller_projects(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT 'Otro',
          quantity_needed NUMERIC(10,2) NOT NULL DEFAULT 1,
          unit TEXT NOT NULL DEFAULT 'und',
          status TEXT NOT NULL DEFAULT 'por_comprar',
          estimated_cost INTEGER NOT NULL DEFAULT 0,
          actual_cost INTEGER NOT NULL DEFAULT 0,
          notes TEXT NOT NULL DEFAULT '',
          purchased_at DATE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        CREATE INDEX IF NOT EXISTS idx_taller_materials_project
        ON taller_materials(project_id)
      `;

      // Precarga inicial única del proyecto cúpula como referencia editable.
      const metaRows = (await sql`
        SELECT value FROM taller_meta WHERE key = 'initial_seed_v1'
      `) as Record<string, unknown>[];

      if (metaRows.length === 0) {
        const countRows = (await sql`
          SELECT COUNT(*)::int AS count FROM taller_projects
        `) as Record<string, unknown>[];
        const existingCount = Number(countRows[0]?.count ?? 0);

        if (existingCount === 0) {
          const projectId = crypto.randomUUID();
          const today = new Date().toISOString().slice(0, 10);
          const in30Days = new Date(Date.now() + 30 * 86400_000)
            .toISOString()
            .slice(0, 10);

          await sql`
            INSERT INTO taller_projects (
              id, name, notes, status, target_budget, estimated_hours, start_date, target_end_date
            ) VALUES (
              ${projectId},
              ${"Cúpula pareja perritos (Ejemplo)"},
              ${"Proyecto base cargado como referencia. Incluye los costos recordados ($36.500) y dos líneas pendientes para materiales que suelen pasarse por alto."},
              ${"en_curso"},
              ${50000},
              ${18},
              ${today},
              ${in30Days}
            )
          `;

          const seedMaterials: Array<{
            name: string;
            category: MaterialCategory;
            qty: number;
            unit: string;
            status: MaterialStatus;
            est: number;
            act: number;
            notes: string;
          }> = [
            { name: "Cúpula con base", category: "Estructura", qty: 1, unit: "und", status: "comprado", est: 6000, act: 6000, notes: "" },
            { name: "Luces LED", category: "Iluminación", qty: 1, unit: "und", status: "comprado", est: 14000, act: 14000, notes: "" },
            { name: "Pilas", category: "Iluminación", qty: 1, unit: "paquete", status: "comprado", est: 3500, act: 3500, notes: "" },
            { name: "Porcelanicrón", category: "Modelado", qty: 1, unit: "bloque", status: "comprado", est: 7500, act: 7500, notes: "" },
            { name: "Caja de empaque", category: "Empaque", qty: 1, unit: "und", status: "comprado", est: 4500, act: 4500, notes: "" },
            { name: "Moño", category: "Empaque", qty: 1, unit: "und", status: "comprado", est: 1000, act: 1000, notes: "" },
            { name: "Nieve / arena base", category: "Consumibles", qty: 1, unit: "porción", status: "por_comprar", est: 2000, act: 0, notes: "Completar costo real o marcar en taller" },
            { name: "Pegante, silicona y pinturas", category: "Pintura y Acabado", qty: 1, unit: "lote", status: "por_comprar", est: 5000, act: 0, notes: "Consumibles prorrateados" },
          ];

          for (const item of seedMaterials) {
            await sql`
              INSERT INTO taller_materials (
                id, project_id, name, category, quantity_needed, unit, status, estimated_cost, actual_cost, notes, purchased_at
              ) VALUES (
                ${crypto.randomUUID()},
                ${projectId},
                ${item.name},
                ${item.category},
                ${item.qty},
                ${item.unit},
                ${item.status},
                ${item.est},
                ${item.act},
                ${item.notes},
                ${item.status === "comprado" ? today : null}
              )
            `;
          }
        }

        await sql`
          INSERT INTO taller_meta (key, value)
          VALUES ('initial_seed_v1', 'done')
          ON CONFLICT (key) DO NOTHING
        `;
      }
    })().catch((err) => {
      schemaInitPromise = null;
      throw err;
    });
  }

  await schemaInitPromise;
}

export async function listProjects(): Promise<ProjectSummary[]> {
  await ensureSchema();
  const sql = getSql();

  const rows = (await sql`
    SELECT
      p.*,
      COUNT(m.id)::int AS total_items,
      COALESCE(SUM(CASE WHEN m.status IN ('comprado', 'en_taller') THEN 1 ELSE 0 END), 0)::int AS ready_items,
      COALESCE(SUM(CASE WHEN m.status = 'por_comprar' THEN 1 ELSE 0 END), 0)::int AS pending_items,
      COALESCE(SUM(m.estimated_cost), 0)::int AS total_estimated,
      COALESCE(SUM(m.actual_cost), 0)::int AS total_actual
    FROM taller_projects p
    LEFT JOIN taller_materials m ON m.project_id = p.id
    GROUP BY p.id
    ORDER BY
      CASE p.status WHEN 'en_curso' THEN 0 WHEN 'plantilla' THEN 1 ELSE 2 END,
      p.updated_at DESC
  `) as Record<string, unknown>[];

  return rows.map(mapProjectSummaryRow);
}

export async function getProjectById(id: string): Promise<ProjectWithMaterials | null> {
  await ensureSchema();
  const sql = getSql();

  const projRows = (await sql`
    SELECT
      p.*,
      COUNT(m.id)::int AS total_items,
      COALESCE(SUM(CASE WHEN m.status IN ('comprado', 'en_taller') THEN 1 ELSE 0 END), 0)::int AS ready_items,
      COALESCE(SUM(CASE WHEN m.status = 'por_comprar' THEN 1 ELSE 0 END), 0)::int AS pending_items,
      COALESCE(SUM(m.estimated_cost), 0)::int AS total_estimated,
      COALESCE(SUM(m.actual_cost), 0)::int AS total_actual
    FROM taller_projects p
    LEFT JOIN taller_materials m ON m.project_id = p.id
    WHERE p.id = ${id}
    GROUP BY p.id
  `) as Record<string, unknown>[];

  if (projRows.length === 0) return null;

  const matRows = (await sql`
    SELECT * FROM taller_materials
    WHERE project_id = ${id}
    ORDER BY
      CASE status WHEN 'por_comprar' THEN 0 WHEN 'en_taller' THEN 1 ELSE 2 END,
      created_at ASC
  `) as Record<string, unknown>[];

  return {
    ...mapProjectSummaryRow(projRows[0]),
    materials: matRows.map(mapMaterialRow),
  };
}

export async function createProject(input: {
  name: string;
  notes?: string;
  status?: ProjectStatus;
  targetBudget?: number;
  estimatedHours?: number;
  startDate?: string | null;
  targetEndDate?: string | null;
  cloneFromId?: string | null;
}): Promise<ProjectWithMaterials> {
  await ensureSchema();
  const sql = getSql();
  const id = crypto.randomUUID();
  const today = new Date().toISOString().slice(0, 10);
  const defaultEnd = new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10);

  await sql`
    INSERT INTO taller_projects (
      id, name, notes, status, target_budget, estimated_hours, start_date, target_end_date
    ) VALUES (
      ${id},
      ${input.name.trim()},
      ${(input.notes ?? "").trim()},
      ${input.status ?? "en_curso"},
      ${Math.max(0, Math.round(input.targetBudget ?? 0))},
      ${Math.max(0, Number(input.estimatedHours ?? 0))},
      ${input.startDate === undefined ? today : input.startDate},
      ${input.targetEndDate === undefined ? defaultEnd : input.targetEndDate}
    )
  `;

  if (input.cloneFromId) {
    const sourceMaterials = (await sql`
      SELECT * FROM taller_materials WHERE project_id = ${input.cloneFromId}
    `) as Record<string, unknown>[];

    for (const row of sourceMaterials) {
      const m = mapMaterialRow(row);
      const nextEstimate = m.actualCost > 0 ? m.actualCost : m.estimatedCost;
      await sql`
        INSERT INTO taller_materials (
          id, project_id, name, category, quantity_needed, unit, status, estimated_cost, actual_cost, notes, purchased_at
        ) VALUES (
          ${crypto.randomUUID()},
          ${id},
          ${m.name},
          ${m.category},
          ${m.quantityNeeded},
          ${m.unit},
          ${"por_comprar"},
          ${nextEstimate},
          ${0},
          ${m.notes},
          ${null}
        )
      `;
    }
  }

  const created = await getProjectById(id);
  if (!created) throw new Error("No se pudo recuperar el proyecto creado.");
  return created;
}

export async function updateProject(
  id: string,
  patch: Partial<{
    name: string;
    notes: string;
    status: ProjectStatus;
    targetBudget: number;
    estimatedHours: number;
    startDate: string | null;
    targetEndDate: string | null;
  }>
): Promise<ProjectWithMaterials | null> {
  await ensureSchema();
  const sql = getSql();
  const existing = await getProjectById(id);
  if (!existing) return null;

  await sql`
    UPDATE taller_projects
    SET
      name = ${patch.name !== undefined ? patch.name.trim() : existing.name},
      notes = ${patch.notes !== undefined ? patch.notes.trim() : existing.notes},
      status = ${patch.status ?? existing.status},
      target_budget = ${patch.targetBudget !== undefined ? Math.max(0, Math.round(patch.targetBudget)) : existing.targetBudget},
      estimated_hours = ${patch.estimatedHours !== undefined ? Math.max(0, Number(patch.estimatedHours)) : existing.estimatedHours},
      start_date = ${patch.startDate !== undefined ? patch.startDate : existing.startDate},
      target_end_date = ${patch.targetEndDate !== undefined ? patch.targetEndDate : existing.targetEndDate},
      updated_at = NOW()
    WHERE id = ${id}
  `;

  return getProjectById(id);
}

export async function deleteProject(id: string): Promise<boolean> {
  await ensureSchema();
  const sql = getSql();
  const deleted = (await sql`
    DELETE FROM taller_projects WHERE id = ${id} RETURNING id
  `) as Record<string, unknown>[];
  return deleted.length > 0;
}

export async function addMaterial(
  projectId: string,
  input: {
    name: string;
    category?: MaterialCategory;
    quantityNeeded?: number;
    unit?: string;
    status?: MaterialStatus;
    estimatedCost?: number;
    actualCost?: number;
    notes?: string;
    purchasedAt?: string | null;
  }
): Promise<MaterialItem | null> {
  await ensureSchema();
  const sql = getSql();

  const projCheck = (await sql`
    SELECT id FROM taller_projects WHERE id = ${projectId}
  `) as Record<string, unknown>[];
  if (projCheck.length === 0) return null;

  const id = crypto.randomUUID();
  const status: MaterialStatus = input.status ?? "por_comprar";
  const purchasedAt =
    input.purchasedAt !== undefined
      ? input.purchasedAt
      : status === "comprado"
        ? new Date().toISOString().slice(0, 10)
        : null;

  const rows = (await sql`
    INSERT INTO taller_materials (
      id, project_id, name, category, quantity_needed, unit, status, estimated_cost, actual_cost, notes, purchased_at
    ) VALUES (
      ${id},
      ${projectId},
      ${input.name.trim()},
      ${normalizeCategory(input.category)},
      ${Math.max(0.01, Number(input.quantityNeeded ?? 1))},
      ${(input.unit ?? "und").trim() || "und"},
      ${status},
      ${Math.max(0, Math.round(input.estimatedCost ?? 0))},
      ${Math.max(0, Math.round(input.actualCost ?? 0))},
      ${(input.notes ?? "").trim()},
      ${purchasedAt}
    )
    RETURNING *
  `) as Record<string, unknown>[];

  await sql`UPDATE taller_projects SET updated_at = NOW() WHERE id = ${projectId}`;
  return mapMaterialRow(rows[0]);
}

export async function updateMaterial(
  id: string,
  patch: Partial<{
    name: string;
    category: MaterialCategory;
    quantityNeeded: number;
    unit: string;
    status: MaterialStatus;
    estimatedCost: number;
    actualCost: number;
    notes: string;
    purchasedAt: string | null;
  }>
): Promise<MaterialItem | null> {
  await ensureSchema();
  const sql = getSql();

  const existingRows = (await sql`
    SELECT * FROM taller_materials WHERE id = ${id}
  `) as Record<string, unknown>[];
  if (existingRows.length === 0) return null;

  const existing = mapMaterialRow(existingRows[0]);
  const nextStatus = patch.status ?? existing.status;

  let nextPurchasedAt = existing.purchasedAt;
  if (patch.purchasedAt !== undefined) {
    nextPurchasedAt = patch.purchasedAt;
  } else if (nextStatus === "comprado" && !existing.purchasedAt) {
    nextPurchasedAt = new Date().toISOString().slice(0, 10);
  } else if (nextStatus === "por_comprar") {
    nextPurchasedAt = null;
  }

  const rows = (await sql`
    UPDATE taller_materials
    SET
      name = ${patch.name !== undefined ? patch.name.trim() : existing.name},
      category = ${patch.category !== undefined ? normalizeCategory(patch.category) : existing.category},
      quantity_needed = ${patch.quantityNeeded !== undefined ? Math.max(0.01, Number(patch.quantityNeeded)) : existing.quantityNeeded},
      unit = ${patch.unit !== undefined ? patch.unit.trim() || "und" : existing.unit},
      status = ${nextStatus},
      estimated_cost = ${patch.estimatedCost !== undefined ? Math.max(0, Math.round(patch.estimatedCost)) : existing.estimatedCost},
      actual_cost = ${patch.actualCost !== undefined ? Math.max(0, Math.round(patch.actualCost)) : existing.actualCost},
      notes = ${patch.notes !== undefined ? patch.notes.trim() : existing.notes},
      purchased_at = ${nextPurchasedAt},
      updated_at = NOW()
    WHERE id = ${id}
    RETURNING *
  `) as Record<string, unknown>[];

  await sql`UPDATE taller_projects SET updated_at = NOW() WHERE id = ${existing.projectId}`;
  return mapMaterialRow(rows[0]);
}

export async function deleteMaterial(id: string): Promise<boolean> {
  await ensureSchema();
  const sql = getSql();

  const deleted = (await sql`
    DELETE FROM taller_materials WHERE id = ${id} RETURNING project_id
  `) as Record<string, unknown>[];

  if (deleted.length === 0) return false;
  const projectId = String(deleted[0].project_id);
  await sql`UPDATE taller_projects SET updated_at = NOW() WHERE id = ${projectId}`;
  return true;
}

export async function exportAllData(): Promise<ProjectWithMaterials[]> {
  await ensureSchema();
  const summaries = await listProjects();
  const sql = getSql();
  const allMatRows = (await sql`
    SELECT * FROM taller_materials ORDER BY created_at ASC
  `) as Record<string, unknown>[];

  const byProject = new Map<string, MaterialItem[]>();
  for (const row of allMatRows) {
    const mat = mapMaterialRow(row);
    const list = byProject.get(mat.projectId) ?? [];
    list.push(mat);
    byProject.set(mat.projectId, list);
  }

  return summaries.map((proj) => ({
    ...proj,
    materials: byProject.get(proj.id) ?? [],
  }));
}
