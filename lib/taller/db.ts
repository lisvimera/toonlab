import crypto from "node:crypto";
import { neon } from "@neondatabase/serverless";
import {
  InventoryItem,
  MATERIAL_CATEGORIES,
  MaterialCategory,
  MaterialItem,
  MaterialStatus,
  PendingProjectMaterial,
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

export function computeLineTotal(quantity: number, unitCost: number): number {
  const q = Math.max(0, Number.isFinite(quantity) ? quantity : 0);
  const u = Math.max(0, Number.isFinite(unitCost) ? unitCost : 0);
  return Math.round(q * u);
}

function mapMaterialRow(row: Record<string, unknown>): MaterialItem {
  const quantityNeeded = Number(row.quantity_needed ?? 1);
  const unitEstimatedCost = Number(
    row.unit_estimated_cost ?? row.estimated_cost ?? 0
  );
  const unitActualCost = Number(row.unit_actual_cost ?? row.actual_cost ?? 0);

  return {
    id: String(row.id),
    projectId: String(row.project_id),
    name: String(row.name),
    category: normalizeCategory(row.category),
    quantityNeeded,
    unit: String(row.unit ?? "und"),
    status: (row.status as MaterialStatus) ?? "por_comprar",
    unitEstimatedCost,
    unitActualCost,
    estimatedCost: Number(
      row.estimated_cost ?? computeLineTotal(quantityNeeded, unitEstimatedCost)
    ),
    actualCost: Number(
      row.actual_cost ?? computeLineTotal(quantityNeeded, unitActualCost)
    ),
    supplier: String(row.supplier ?? ""),
    inventoryItemId: row.inventory_item_id ? String(row.inventory_item_id) : null,
    notes: String(row.notes ?? ""),
    purchasedAt: toIsoDate(row.purchased_at),
    createdAt: toIsoTimestamp(row.created_at),
    updatedAt: toIsoTimestamp(row.updated_at),
  };
}

function mapInventoryRow(row: Record<string, unknown>): InventoryItem {
  return {
    id: String(row.id),
    name: String(row.name),
    category: normalizeCategory(row.category),
    quantityAvailable: Number(row.quantity_available ?? 0),
    neededToBuy: Number(row.needed_to_buy ?? 0),
    unit: String(row.unit ?? "und"),
    unitCost: Number(row.unit_cost ?? 0),
    supplier: String(row.supplier ?? ""),
    lastPurchasedAt: toIsoDate(row.last_purchased_at),
    notes: String(row.notes ?? ""),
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
    hourlyRate: Number(row.hourly_rate ?? 10000),
    profitMarginPct: Number(row.profit_margin_pct ?? 20),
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
          hourly_rate INTEGER NOT NULL DEFAULT 10000,
          profit_margin_pct NUMERIC(5,2) NOT NULL DEFAULT 20,
          start_date DATE,
          target_end_date DATE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`ALTER TABLE taller_projects ADD COLUMN IF NOT EXISTS hourly_rate INTEGER NOT NULL DEFAULT 10000`;
      await sql`ALTER TABLE taller_projects ADD COLUMN IF NOT EXISTS profit_margin_pct NUMERIC(5,2) NOT NULL DEFAULT 20`;

      await sql`
        CREATE TABLE IF NOT EXISTS taller_materials (
          id TEXT PRIMARY KEY,
          project_id TEXT NOT NULL REFERENCES taller_projects(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT 'Otro',
          quantity_needed NUMERIC(10,2) NOT NULL DEFAULT 1,
          unit TEXT NOT NULL DEFAULT 'und',
          status TEXT NOT NULL DEFAULT 'por_comprar',
          unit_estimated_cost INTEGER NOT NULL DEFAULT 0,
          unit_actual_cost INTEGER NOT NULL DEFAULT 0,
          estimated_cost INTEGER NOT NULL DEFAULT 0,
          actual_cost INTEGER NOT NULL DEFAULT 0,
          supplier TEXT NOT NULL DEFAULT '',
          inventory_item_id TEXT,
          notes TEXT NOT NULL DEFAULT '',
          purchased_at DATE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      // Migración idempotente para bases ya creadas en v1
      await sql`ALTER TABLE taller_materials ADD COLUMN IF NOT EXISTS unit_estimated_cost INTEGER`;
      await sql`ALTER TABLE taller_materials ADD COLUMN IF NOT EXISTS unit_actual_cost INTEGER`;
      await sql`ALTER TABLE taller_materials ADD COLUMN IF NOT EXISTS supplier TEXT NOT NULL DEFAULT ''`;
      await sql`ALTER TABLE taller_materials ADD COLUMN IF NOT EXISTS inventory_item_id TEXT`;

      await sql`
        UPDATE taller_materials
        SET
          unit_estimated_cost = COALESCE(unit_estimated_cost, estimated_cost),
          unit_actual_cost = COALESCE(unit_actual_cost, actual_cost),
          estimated_cost = ROUND(quantity_needed * COALESCE(unit_estimated_cost, estimated_cost))::int,
          actual_cost = ROUND(quantity_needed * COALESCE(unit_actual_cost, actual_cost))::int
        WHERE unit_estimated_cost IS NULL OR unit_actual_cost IS NULL
      `;

      await sql`ALTER TABLE taller_materials ALTER COLUMN unit_estimated_cost SET DEFAULT 0`;
      await sql`ALTER TABLE taller_materials ALTER COLUMN unit_actual_cost SET DEFAULT 0`;

      await sql`
        CREATE INDEX IF NOT EXISTS idx_taller_materials_project
        ON taller_materials(project_id)
      `;

      // Tabla de Bodega / Inventario
      await sql`
        CREATE TABLE IF NOT EXISTS taller_inventory (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT 'Otro',
          quantity_available NUMERIC(10,2) NOT NULL DEFAULT 0,
          needed_to_buy NUMERIC(10,2) NOT NULL DEFAULT 0,
          unit TEXT NOT NULL DEFAULT 'und',
          unit_cost INTEGER NOT NULL DEFAULT 0,
          supplier TEXT NOT NULL DEFAULT '',
          last_purchased_at DATE,
          notes TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`ALTER TABLE taller_inventory ADD COLUMN IF NOT EXISTS needed_to_buy NUMERIC(10,2) NOT NULL DEFAULT 0`;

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
            unitEst: number;
            unitAct: number;
            notes: string;
          }> = [
            { name: "Cúpula con base", category: "Estructura", qty: 1, unit: "und", status: "comprado", unitEst: 6000, unitAct: 6000, notes: "" },
            { name: "Luces LED", category: "Iluminación", qty: 1, unit: "und", status: "comprado", unitEst: 14000, unitAct: 14000, notes: "" },
            { name: "Pilas", category: "Iluminación", qty: 1, unit: "paquete", status: "comprado", unitEst: 3500, unitAct: 3500, notes: "" },
            { name: "Porcelanicrón", category: "Modelado", qty: 1, unit: "bloque", status: "comprado", unitEst: 7500, unitAct: 7500, notes: "" },
            { name: "Caja de empaque", category: "Empaque", qty: 1, unit: "und", status: "comprado", unitEst: 4500, unitAct: 4500, notes: "" },
            { name: "Moño", category: "Empaque", qty: 1, unit: "und", status: "comprado", unitEst: 1000, unitAct: 1000, notes: "" },
            { name: "Nieve / arena base", category: "Consumibles", qty: 1, unit: "porción", status: "por_comprar", unitEst: 2000, unitAct: 0, notes: "Completar costo real o marcar en taller" },
            { name: "Pegante, silicona y pinturas", category: "Pintura y Acabado", qty: 1, unit: "lote", status: "por_comprar", unitEst: 5000, unitAct: 0, notes: "Consumibles prorrateados" },
          ];

          for (const item of seedMaterials) {
            const estTotal = computeLineTotal(item.qty, item.unitEst);
            const actTotal = computeLineTotal(item.qty, item.unitAct);
            await sql`
              INSERT INTO taller_materials (
                id, project_id, name, category, quantity_needed, unit, status,
                unit_estimated_cost, unit_actual_cost, estimated_cost, actual_cost,
                notes, purchased_at
              ) VALUES (
                ${crypto.randomUUID()},
                ${projectId},
                ${item.name},
                ${item.category},
                ${item.qty},
                ${item.unit},
                ${item.status},
                ${item.unitEst},
                ${item.unitAct},
                ${estTotal},
                ${actTotal},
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
  hourlyRate?: number;
  profitMarginPct?: number;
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
      id, name, notes, status, target_budget, estimated_hours, hourly_rate, profit_margin_pct, start_date, target_end_date
    ) VALUES (
      ${id},
      ${input.name.trim()},
      ${(input.notes ?? "").trim()},
      ${input.status ?? "en_curso"},
      ${Math.max(0, Math.round(input.targetBudget ?? 0))},
      ${Math.max(0, Number(input.estimatedHours ?? 0))},
      ${Math.max(0, Math.round(input.hourlyRate ?? 10000))},
      ${Math.max(0, Number(input.profitMarginPct ?? 20))},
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
      const nextUnitEst =
        m.unitActualCost > 0 ? m.unitActualCost : m.unitEstimatedCost;
      const nextEstTotal = computeLineTotal(m.quantityNeeded, nextUnitEst);
      await sql`
        INSERT INTO taller_materials (
          id, project_id, name, category, quantity_needed, unit, status,
          unit_estimated_cost, unit_actual_cost, estimated_cost, actual_cost,
          supplier, inventory_item_id, notes, purchased_at
        ) VALUES (
          ${crypto.randomUUID()},
          ${id},
          ${m.name},
          ${m.category},
          ${m.quantityNeeded},
          ${m.unit},
          ${"por_comprar"},
          ${nextUnitEst},
          ${0},
          ${nextEstTotal},
          ${0},
          ${m.supplier},
          ${m.inventoryItemId},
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
    hourlyRate: number;
    profitMarginPct: number;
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
      hourly_rate = ${patch.hourlyRate !== undefined ? Math.max(0, Math.round(patch.hourlyRate)) : existing.hourlyRate},
      profit_margin_pct = ${patch.profitMarginPct !== undefined ? Math.max(0, Number(patch.profitMarginPct)) : existing.profitMarginPct},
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

export class InsufficientStockError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InsufficientStockError";
  }
}

export async function addMaterial(
  projectId: string,
  input: {
    name: string;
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
  }
): Promise<MaterialItem | null> {
  await ensureSchema();
  const sql = getSql();

  const projCheck = (await sql`
    SELECT id FROM taller_projects WHERE id = ${projectId}
  `) as Record<string, unknown>[];
  if (projCheck.length === 0) return null;

  const qty = Math.max(0.01, Number(input.quantityNeeded ?? 1));
  const unitEst = Math.max(0, Math.round(input.unitEstimatedCost ?? 0));
  const unitAct = Math.max(0, Math.round(input.unitActualCost ?? 0));
  const estTotal = computeLineTotal(qty, unitEst);
  const actTotal = computeLineTotal(qty, unitAct);
  const unitLabel = (input.unit ?? "und").trim() || "und";
  const category = normalizeCategory(input.category);
  const supplier = (input.supplier ?? "").trim();
  const status: MaterialStatus = input.status ?? "por_comprar";
  const purchasedAt =
    input.purchasedAt !== undefined
      ? input.purchasedAt
      : status === "comprado"
        ? new Date().toISOString().slice(0, 10)
        : null;

  let linkedInventoryId = input.inventoryItemId ?? null;

  // Descuento atómico si el material proviene de Bodega
  if (linkedInventoryId && input.deductFromInventory) {
    const invRows = (await sql`
      SELECT name, quantity_available, unit FROM taller_inventory WHERE id = ${linkedInventoryId}
    `) as Record<string, unknown>[];

    if (invRows.length === 0) {
      throw new InsufficientStockError(
        "El material seleccionado ya no existe en la bodega."
      );
    }

    const available = Number(invRows[0].quantity_available ?? 0);
    if (available < qty) {
      throw new InsufficientStockError(
        `Stock insuficiente en bodega para "${String(invRows[0].name)}": disponibles ${available} ${String(invRows[0].unit)}.`
      );
    }

    const updatedInv = (await sql`
      UPDATE taller_inventory
      SET quantity_available = quantity_available - ${qty}, updated_at = NOW()
      WHERE id = ${linkedInventoryId} AND quantity_available >= ${qty}
      RETURNING id
    `) as Record<string, unknown>[];

    if (updatedInv.length === 0) {
      throw new InsufficientStockError(
        "El stock en bodega cambió y ya no alcanza para esta cantidad."
      );
    }
  } else if (!linkedInventoryId && input.saveToInventory) {
    const newInvId = crypto.randomUUID();
    const stockToSave = Math.max(0, Number(input.inventoryStockQty ?? 0));
    const unitCostForInv = unitAct > 0 ? unitAct : unitEst;
    const today = new Date().toISOString().slice(0, 10);

    await sql`
      INSERT INTO taller_inventory (
        id, name, category, quantity_available, unit, unit_cost, supplier, last_purchased_at, notes
      ) VALUES (
        ${newInvId},
        ${input.name.trim()},
        ${category},
        ${stockToSave},
        ${unitLabel},
        ${unitCostForInv},
        ${supplier},
        ${status === "comprado" ? purchasedAt ?? today : null},
        ${(input.notes ?? "").trim()}
      )
    `;
    linkedInventoryId = newInvId;
  }

  const id = crypto.randomUUID();
  const rows = (await sql`
    INSERT INTO taller_materials (
      id, project_id, name, category, quantity_needed, unit, status,
      unit_estimated_cost, unit_actual_cost, estimated_cost, actual_cost,
      supplier, inventory_item_id, notes, purchased_at
    ) VALUES (
      ${id},
      ${projectId},
      ${input.name.trim()},
      ${category},
      ${qty},
      ${unitLabel},
      ${status},
      ${unitEst},
      ${unitAct},
      ${estTotal},
      ${actTotal},
      ${supplier},
      ${linkedInventoryId},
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
    unitEstimatedCost: number;
    unitActualCost: number;
    supplier: string;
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
  const nextQty =
    patch.quantityNeeded !== undefined
      ? Math.max(0.01, Number(patch.quantityNeeded))
      : existing.quantityNeeded;
  const nextUnitEst =
    patch.unitEstimatedCost !== undefined
      ? Math.max(0, Math.round(patch.unitEstimatedCost))
      : existing.unitEstimatedCost;
  const nextUnitAct =
    patch.unitActualCost !== undefined
      ? Math.max(0, Math.round(patch.unitActualCost))
      : existing.unitActualCost;

  const nextEstTotal = computeLineTotal(nextQty, nextUnitEst);
  const nextActTotal = computeLineTotal(nextQty, nextUnitAct);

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
      quantity_needed = ${nextQty},
      unit = ${patch.unit !== undefined ? patch.unit.trim() || "und" : existing.unit},
      status = ${nextStatus},
      unit_estimated_cost = ${nextUnitEst},
      unit_actual_cost = ${nextUnitAct},
      estimated_cost = ${nextEstTotal},
      actual_cost = ${nextActTotal},
      supplier = ${patch.supplier !== undefined ? patch.supplier.trim() : existing.supplier},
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

// ---------- Bodega / Inventario ----------

export async function listInventory(): Promise<InventoryItem[]> {
  await ensureSchema();
  const sql = getSql();
  const rows = (await sql`
    SELECT * FROM taller_inventory
    ORDER BY
      CASE WHEN needed_to_buy > 0 THEN 0 WHEN quantity_available > 0 THEN 1 ELSE 2 END,
      updated_at DESC
  `) as Record<string, unknown>[];
  return rows.map(mapInventoryRow);
}

export async function listPendingProjectMaterials(): Promise<PendingProjectMaterial[]> {
  await ensureSchema();
  const sql = getSql();
  const rows = (await sql`
    SELECT m.*, p.name AS project_name
    FROM taller_materials m
    INNER JOIN taller_projects p ON p.id = m.project_id
    WHERE m.status = 'por_comprar' AND p.status = 'en_curso'
    ORDER BY p.updated_at DESC, m.created_at ASC
  `) as Record<string, unknown>[];

  return rows.map((row) => ({
    ...mapMaterialRow(row),
    projectName: String(row.project_name ?? ""),
  }));
}

export async function createInventoryItem(input: {
  name: string;
  category?: MaterialCategory;
  quantityAvailable?: number;
  neededToBuy?: number;
  unit?: string;
  unitCost?: number;
  supplier?: string;
  lastPurchasedAt?: string | null;
  notes?: string;
}): Promise<InventoryItem> {
  await ensureSchema();
  const sql = getSql();
  const id = crypto.randomUUID();
  const today = new Date().toISOString().slice(0, 10);
  const qtyAvailable = Math.max(0, Number(input.quantityAvailable ?? 0));
  const neededToBuy = Math.max(0, Number(input.neededToBuy ?? 0));

  const rows = (await sql`
    INSERT INTO taller_inventory (
      id, name, category, quantity_available, needed_to_buy, unit, unit_cost, supplier, last_purchased_at, notes
    ) VALUES (
      ${id},
      ${input.name.trim()},
      ${normalizeCategory(input.category)},
      ${qtyAvailable},
      ${neededToBuy},
      ${(input.unit ?? "und").trim() || "und"},
      ${Math.max(0, Math.round(input.unitCost ?? 0))},
      ${(input.supplier ?? "").trim()},
      ${input.lastPurchasedAt === undefined ? (qtyAvailable > 0 ? today : null) : input.lastPurchasedAt},
      ${(input.notes ?? "").trim()}
    )
    RETURNING *
  `) as Record<string, unknown>[];

  return mapInventoryRow(rows[0]);
}

export async function updateInventoryItem(
  id: string,
  patch: Partial<{
    name: string;
    category: MaterialCategory;
    quantityAvailable: number;
    neededToBuy: number;
    unit: string;
    unitCost: number;
    supplier: string;
    lastPurchasedAt: string | null;
    notes: string;
  }>
): Promise<InventoryItem | null> {
  await ensureSchema();
  const sql = getSql();

  const existingRows = (await sql`
    SELECT * FROM taller_inventory WHERE id = ${id}
  `) as Record<string, unknown>[];
  if (existingRows.length === 0) return null;

  const existing = mapInventoryRow(existingRows[0]);

  const rows = (await sql`
    UPDATE taller_inventory
    SET
      name = ${patch.name !== undefined ? patch.name.trim() : existing.name},
      category = ${patch.category !== undefined ? normalizeCategory(patch.category) : existing.category},
      quantity_available = ${patch.quantityAvailable !== undefined ? Math.max(0, Number(patch.quantityAvailable)) : existing.quantityAvailable},
      needed_to_buy = ${patch.neededToBuy !== undefined ? Math.max(0, Number(patch.neededToBuy)) : existing.neededToBuy},
      unit = ${patch.unit !== undefined ? patch.unit.trim() || "und" : existing.unit},
      unit_cost = ${patch.unitCost !== undefined ? Math.max(0, Math.round(patch.unitCost)) : existing.unitCost},
      supplier = ${patch.supplier !== undefined ? patch.supplier.trim() : existing.supplier},
      last_purchased_at = ${patch.lastPurchasedAt !== undefined ? patch.lastPurchasedAt : existing.lastPurchasedAt},
      notes = ${patch.notes !== undefined ? patch.notes.trim() : existing.notes},
      updated_at = NOW()
    WHERE id = ${id}
    RETURNING *
  `) as Record<string, unknown>[];

  return mapInventoryRow(rows[0]);
}

export async function markInventoryPurchased(
  id: string,
  input: {
    boughtQty?: number;
    unitCost?: number;
    supplier?: string;
  }
): Promise<InventoryItem | null> {
  await ensureSchema();
  const sql = getSql();

  const existingRows = (await sql`
    SELECT * FROM taller_inventory WHERE id = ${id}
  `) as Record<string, unknown>[];
  if (existingRows.length === 0) return null;

  const existing = mapInventoryRow(existingRows[0]);
  const addedQty = Math.max(
    0,
    Number(input.boughtQty !== undefined ? input.boughtQty : existing.neededToBuy)
  );
  const nextAvailable =
    Math.round((existing.quantityAvailable + addedQty) * 100) / 100;
  const nextUnitCost =
    input.unitCost !== undefined
      ? Math.max(0, Math.round(input.unitCost))
      : existing.unitCost;
  const nextSupplier =
    input.supplier !== undefined ? input.supplier.trim() : existing.supplier;
  const today = new Date().toISOString().slice(0, 10);

  const rows = (await sql`
    UPDATE taller_inventory
    SET
      quantity_available = ${nextAvailable},
      needed_to_buy = 0,
      unit_cost = ${nextUnitCost},
      supplier = ${nextSupplier},
      last_purchased_at = ${today},
      updated_at = NOW()
    WHERE id = ${id}
    RETURNING *
  `) as Record<string, unknown>[];

  return mapInventoryRow(rows[0]);
}

export async function deleteInventoryItem(id: string): Promise<boolean> {
  await ensureSchema();
  const sql = getSql();
  const deleted = (await sql`
    DELETE FROM taller_inventory WHERE id = ${id} RETURNING id
  `) as Record<string, unknown>[];
  return deleted.length > 0;
}

export async function exportAllData(): Promise<{
  projects: ProjectWithMaterials[];
  inventory: InventoryItem[];
}> {
  await ensureSchema();
  const [summaries, inventory] = await Promise.all([
    listProjects(),
    listInventory(),
  ]);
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

  return {
    projects: summaries.map((proj) => ({
      ...proj,
      materials: byProject.get(proj.id) ?? [],
    })),
    inventory,
  };
}
