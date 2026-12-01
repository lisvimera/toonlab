"use client";

import { useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Edit3,
  Loader2,
  MapPin,
  Package,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  Wrench,
} from "lucide-react";
import {
  FORGOTTEN_MATERIAL_SUGGESTIONS,
  InventoryItem,
  MATERIAL_CATEGORIES,
  MaterialCategory,
  MaterialItem,
  MaterialStatus,
  ProjectStatus,
  ProjectWithMaterials,
} from "@/lib/taller/types";
import {
  computeLaborCost,
  computeProjectPricing,
  formatMoney,
  HOURLY_RATE_PRESETS,
  MARGIN_PRESETS,
  MATERIAL_STATUS_META,
  PROJECT_STATUS_META,
} from "@/lib/taller/format";

interface ProjectDetailProps {
  project: ProjectWithMaterials;
  inventory: InventoryItem[];
  onBack: () => void;
  onReload: () => Promise<void>;
  onClone: (project: ProjectWithMaterials) => void;
  onDeleted: () => void;
}

const STATUS_ORDER: MaterialStatus[] = ["por_comprar", "en_taller", "comprado"];

export function ProjectDetail({
  project,
  inventory,
  onBack,
  onReload,
  onClone,
  onDeleted,
}: ProjectDetailProps) {
  const [filterStatus, setFilterStatus] = useState<MaterialStatus | "todos">(
    "todos"
  );
  const [showAddForm, setShowAddForm] = useState(false);
  const [showChecklist, setShowChecklist] = useState(false);
  const [editingProject, setEditingProject] = useState(false);
  const [editingMaterialId, setEditingMaterialId] = useState<string | null>(
    null
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Estado formulario nuevo material
  const [selectedInvId, setSelectedInvId] = useState("");
  const [deductFromInv, setDeductFromInv] = useState(true);
  const [saveToInv, setSaveToInv] = useState(false);
  const [invStockToSave, setInvStockToSave] = useState("0");
  const [matName, setMatName] = useState("");
  const [matCategory, setMatCategory] =
    useState<MaterialCategory>("Consumibles");
  const [matQty, setMatQty] = useState("1");
  const [matUnit, setMatUnit] = useState("und");
  const [matStatus, setMatStatus] = useState<MaterialStatus>("por_comprar");
  const [matUnitEstCost, setMatUnitEstCost] = useState("");
  const [matUnitActCost, setMatUnitActCost] = useState("");
  const [matSupplier, setMatSupplier] = useState("");
  const [matNotes, setMatNotes] = useState("");

  // Estado edición proyecto
  const [projName, setProjName] = useState(project.name);
  const [projStatus, setProjStatus] = useState<ProjectStatus>(project.status);
  const [projBudget, setProjBudget] = useState(String(project.targetBudget));
  const [projHours, setProjHours] = useState(String(project.estimatedHours));
  const [projRate, setProjRate] = useState(String(project.hourlyRate));
  const [projMargin, setProjMargin] = useState(String(project.profitMarginPct));
  const [projEnd, setProjEnd] = useState(project.targetEndDate ?? "");
  const [projNotes, setProjNotes] = useState(project.notes);

  // Estado calculadora directa de Mano de obra y Margen
  const [laborHours, setLaborHours] = useState(String(project.estimatedHours));
  const [laborRate, setLaborRate] = useState(String(project.hourlyRate));
  const [laborMarginPct, setLaborMarginPct] = useState(
    String(project.profitMarginPct)
  );

  // Estado edición rápida de material
  const [editMatName, setEditMatName] = useState("");
  const [editMatCategory, setEditMatCategory] =
    useState<MaterialCategory>("Otro");
  const [editMatQty, setEditMatQty] = useState("1");
  const [editMatUnit, setEditMatUnit] = useState("und");
  const [editMatUnitEst, setEditMatUnitEst] = useState("0");
  const [editMatUnitAct, setEditMatUnitAct] = useState("0");
  const [editMatSupplier, setEditMatSupplier] = useState("");
  const [editMatNotes, setEditMatNotes] = useState("");

  const filteredMaterials = project.materials.filter((m) =>
    filterStatus === "todos" ? true : m.status === filterStatus
  );

  const budgetUsagePct =
    project.targetBudget > 0
      ? Math.min(
          100,
          Math.round((project.totalActual / project.targetBudget) * 100)
        )
      : 0;
  const overBudget =
    project.targetBudget > 0 && project.totalActual > project.targetBudget;

  const materialProgressPct =
    project.totalItems > 0
      ? Math.round((project.readyItems / project.totalItems) * 100)
      : 0;

  const existingNamesLower = new Set(
    project.materials.map((m) => m.name.toLowerCase())
  );

  const handleSelectInventory = (invId: string) => {
    setSelectedInvId(invId);
    if (!invId) {
      setDeductFromInv(false);
      return;
    }
    const found = inventory.find((i) => i.id === invId);
    if (!found) return;

    setMatName(found.name);
    setMatCategory(found.category);
    setMatUnit(found.unit);
    setMatUnitEstCost(String(found.unitCost));
    setMatUnitActCost(String(found.unitCost));
    setMatSupplier(found.supplier);
    setMatStatus("en_taller");
    setDeductFromInv(found.quantityAvailable > 0);
    setSaveToInv(false);
  };

  const resetAddForm = () => {
    setSelectedInvId("");
    setDeductFromInv(true);
    setSaveToInv(false);
    setInvStockToSave("0");
    setMatName("");
    setMatQty("1");
    setMatUnit("und");
    setMatStatus("por_comprar");
    setMatUnitEstCost("");
    setMatUnitActCost("");
    setMatSupplier("");
    setMatNotes("");
  };

  const handleAddMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matName.trim()) return;
    setError(null);
    setBusyId("add-material");

    try {
      const unitEstNum = Number(matUnitEstCost || 0);
      const unitActNum =
        (matStatus === "comprado" || matStatus === "en_taller") &&
        !matUnitActCost &&
        unitEstNum > 0
          ? unitEstNum
          : Number(matUnitActCost || 0);

      const res = await fetch(`/api/taller/projects/${project.id}/materials`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: matName,
          category: matCategory,
          quantityNeeded: Number(matQty || 1),
          unit: matUnit || "und",
          status: matStatus,
          unitEstimatedCost: unitEstNum,
          unitActualCost: unitActNum,
          supplier: matSupplier,
          inventoryItemId: selectedInvId || null,
          deductFromInventory: Boolean(selectedInvId && deductFromInv),
          saveToInventory: Boolean(!selectedInvId && saveToInv),
          inventoryStockQty: Number(invStockToSave || 0),
          notes: matNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo agregar.");

      resetAddForm();
      setShowAddForm(false);
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al agregar.");
    } finally {
      setBusyId(null);
    }
  };

  const handleAddChecklistItem = async (
    suggestion: (typeof FORGOTTEN_MATERIAL_SUGGESTIONS)[number]
  ) => {
    setError(null);
    setBusyId(`suggest-${suggestion.name}`);
    try {
      const res = await fetch(`/api/taller/projects/${project.id}/materials`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: suggestion.name,
          category: suggestion.category,
          quantityNeeded: 1,
          unit: suggestion.unit,
          status: "por_comprar",
          unitEstimatedCost: 0,
          unitActualCost: 0,
          notes: suggestion.notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo agregar.");
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al agregar.");
    } finally {
      setBusyId(null);
    }
  };

  const handleCycleMaterialStatus = async (mat: MaterialItem) => {
    const nextIdx =
      (STATUS_ORDER.indexOf(mat.status) + 1) % STATUS_ORDER.length;
    const nextStatus = STATUS_ORDER[nextIdx];
    const nextUnitActualCost =
      (nextStatus === "comprado" || nextStatus === "en_taller") &&
      mat.unitActualCost === 0 &&
      mat.unitEstimatedCost > 0
        ? mat.unitEstimatedCost
        : mat.unitActualCost;

    setBusyId(mat.id);
    setError(null);
    try {
      const res = await fetch(`/api/taller/materials/${mat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: nextStatus,
          unitActualCost: nextUnitActualCost,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo actualizar.");
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al actualizar.");
    } finally {
      setBusyId(null);
    }
  };

  const startEditMaterial = (mat: MaterialItem) => {
    setEditingMaterialId(mat.id);
    setEditMatName(mat.name);
    setEditMatCategory(mat.category);
    setEditMatQty(String(mat.quantityNeeded));
    setEditMatUnit(mat.unit);
    setEditMatUnitEst(String(mat.unitEstimatedCost));
    setEditMatUnitAct(String(mat.unitActualCost));
    setEditMatSupplier(mat.supplier);
    setEditMatNotes(mat.notes);
  };

  const handleSaveMaterialEdit = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/taller/materials/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editMatName,
          category: editMatCategory,
          quantityNeeded: Number(editMatQty || 1),
          unit: editMatUnit || "und",
          unitEstimatedCost: Number(editMatUnitEst || 0),
          unitActualCost: Number(editMatUnitAct || 0),
          supplier: editMatSupplier,
          notes: editMatNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo guardar.");
      setEditingMaterialId(null);
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al guardar.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteMaterial = async (mat: MaterialItem) => {
    if (!window.confirm(`¿Eliminar "${mat.name}" de este proyecto?`)) return;
    setBusyId(mat.id);
    setError(null);
    try {
      const res = await fetch(`/api/taller/materials/${mat.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("No se pudo eliminar.");
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al eliminar.");
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId("save-project");
    setError(null);
    try {
      const res = await fetch(`/api/taller/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: projName,
          status: projStatus,
          targetBudget: Number(projBudget || 0),
          estimatedHours: Number(projHours || 0),
          hourlyRate: Number(projRate || 0),
          profitMarginPct: Number(projMargin || 0),
          targetEndDate: projEnd || null,
          notes: projNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo actualizar.");
      setLaborHours(String(Number(projHours || 0)));
      setLaborRate(String(Number(projRate || 0)));
      setLaborMarginPct(String(Number(projMargin || 0)));
      setEditingProject(false);
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al guardar.");
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveLabor = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId("save-labor");
    setError(null);
    try {
      const nextHours = Math.max(0, Number(laborHours || 0));
      const nextRate = Math.max(0, Math.round(Number(laborRate || 0)));
      const nextMargin = Math.max(0, Number(laborMarginPct || 0));
      const res = await fetch(`/api/taller/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          estimatedHours: nextHours,
          hourlyRate: nextRate,
          profitMarginPct: nextMargin,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo guardar.");
      setProjHours(String(nextHours));
      setProjRate(String(nextRate));
      setProjMargin(String(nextMargin));
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al guardar.");
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickProjectStatus = async (nextStatus: ProjectStatus) => {
    setBusyId("toggle-status");
    setError(null);
    try {
      const res = await fetch(`/api/taller/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo cambiar el estado.");
      setProjStatus(nextStatus);
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cambiando estado.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteProject = async () => {
    if (
      !window.confirm(
        `¿Eliminar por completo "${project.name}" y todos sus materiales?`
      )
    ) {
      return;
    }
    setBusyId("delete-project");
    try {
      const res = await fetch(`/api/taller/projects/${project.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("No se pudo eliminar el proyecto.");
      onDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al eliminar.");
      setBusyId(null);
    }
  };

  const addQtyNum = Math.max(0, Number(matQty || 0));
  const addEstTotalPreview = Math.round(
    addQtyNum * Math.max(0, Number(matUnitEstCost || 0))
  );
  const addActTotalPreview = Math.round(
    addQtyNum * Math.max(0, Number(matUnitActCost || 0))
  );

  const editQtyNum = Math.max(0, Number(editMatQty || 0));
  const editEstTotalPreview = Math.round(
    editQtyNum * Math.max(0, Number(editMatUnitEst || 0))
  );
  const editActTotalPreview = Math.round(
    editQtyNum * Math.max(0, Number(editMatUnitAct || 0))
  );

  const selectedInventoryObj = selectedInvId
    ? inventory.find((i) => i.id === selectedInvId)
    : null;

  return (
    <div className="space-y-4">
      {/* Navegación superior */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3 py-2 text-xs font-medium text-white hover:bg-white/10"
        >
          <ArrowLeft className="w-4 h-4" />
          Proyectos
        </button>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            disabled={busyId === "toggle-status"}
            onClick={() =>
              void handleQuickProjectStatus(
                project.status === "finalizado" ? "en_curso" : "finalizado"
              )
            }
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
              project.status === "finalizado"
                ? "border-amber-400/35 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                : "border-sky-400/35 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25"
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {busyId === "toggle-status"
              ? "..."
              : project.status === "finalizado"
                ? "Reabrir"
                : "Marcar terminado"}
          </button>
          <button
            type="button"
            onClick={() => onClone(project)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#c8c3f2]/30 bg-[#c8c3f2]/10 px-3 py-2 text-xs font-medium text-[#c8c3f2] hover:bg-[#c8c3f2]/20"
          >
            <Copy className="w-3.5 h-3.5" />
            Usar de plantilla
          </button>
          <button
            type="button"
            onClick={() => setEditingProject((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3 py-2 text-xs font-medium text-white hover:bg-white/10"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Editar
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Cabecera de proyecto */}
      <div className="rounded-2xl border border-white/12 bg-[#222533] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-semibold text-white">
                {project.name}
              </h2>
              <span
                className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${PROJECT_STATUS_META[project.status].badgeClass}`}
              >
                {PROJECT_STATUS_META[project.status].label}
              </span>
            </div>
            {project.notes && (
              <p className="mt-1 text-xs text-[#b5b2c9] leading-relaxed">
                {project.notes}
              </p>
            )}
          </div>

          <div className="text-right text-[11px] text-[#b5b2c9] space-y-1">
            <button
              type="button"
              onClick={() => setEditingProject(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-white/14 bg-white/5 px-2.5 py-1 text-[11px] text-[#c8c3f2] hover:bg-white/10"
              title="Cambiar fecha de entrega"
            >
              {project.targetEndDate
                ? `Entrega: ${project.targetEndDate}`
                : "+ Definir fecha entrega"}
            </button>
            {project.estimatedHours > 0 && (
              <p>Tiempo est.: {project.estimatedHours} h</p>
            )}
          </div>
        </div>

        {/* Formulario edición proyecto */}
        {editingProject && (
          <form
            onSubmit={handleSaveProject}
            className="pt-3 border-t border-white/14 grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <div className="sm:col-span-2">
              <label className="block text-[11px] text-[#b5b2c9] mb-1">
                Nombre del proyecto
              </label>
              <input
                value={projName}
                onChange={(e) => setProjName(e.target.value)}
                required
                className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[#b5b2c9] mb-1">
                Estado
              </label>
              <select
                value={projStatus}
                onChange={(e) => setProjStatus(e.target.value as ProjectStatus)}
                className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2 text-sm text-white"
              >
                <option value="en_curso">En curso</option>
                <option value="finalizado">Terminado</option>
                <option value="plantilla">Plantilla</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-[#b5b2c9] mb-1">
                Presupuesto tope (COP)
              </label>
              <input
                type="number"
                min="0"
                step="500"
                value={projBudget}
                onChange={(e) => setProjBudget(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[#b5b2c9] mb-1">
                Horas trabajadas
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={projHours}
                onChange={(e) => setProjHours(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[#b5b2c9] mb-1">
                Valor por hora (COP)
              </label>
              <input
                type="number"
                min="0"
                step="500"
                value={projRate}
                onChange={(e) => setProjRate(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[#b5b2c9] mb-1">
                Margen taller / herramientas (%)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={projMargin}
                onChange={(e) => setProjMargin(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[#b5b2c9] mb-1">
                Fecha meta entrega
              </label>
              <input
                type="date"
                value={projEnd}
                onChange={(e) => setProjEnd(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2 text-sm text-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] text-[#b5b2c9] mb-1">
                Notas
              </label>
              <textarea
                rows={2}
                value={projNotes}
                onChange={(e) => setProjNotes(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2 text-sm text-white"
              />
            </div>

            <div className="sm:col-span-2 flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleDeleteProject}
                disabled={busyId === "delete-project"}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300 hover:bg-rose-500/20"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Eliminar proyecto
              </button>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingProject(false)}
                  className="rounded-xl border border-white/12 px-3 py-2 text-xs text-[#b5b2c9]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={busyId === "save-project"}
                  className="rounded-xl bg-[#c8c3f2] text-[#010103] font-semibold px-4 py-2 text-xs"
                >
                  {busyId === "save-project" ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Métricas unificadas: Materiales, Mano de obra + Margen, Total proyecto */}
        {(() => {
          const pricing = computeProjectPricing(
            project.totalActual,
            Number(laborHours || 0),
            Number(laborRate || 0),
            Number(laborMarginPct || 0)
          );
          const laborDirty =
            Number(laborHours || 0) !== project.estimatedHours ||
            Math.round(Number(laborRate || 0)) !== project.hourlyRate ||
            Number(laborMarginPct || 0) !== project.profitMarginPct;
          const pendingEstimate = Math.max(
            0,
            project.totalEstimated - project.totalActual
          );

          return (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="rounded-xl border border-white/14 bg-[#161822] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] text-[#b5b2c9]">Materiales</p>
                    <span className="text-[11px] text-[#b5b2c9]">
                      {project.readyItems} / {project.totalItems} listos
                    </span>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between gap-2">
                    <span
                      className={`text-lg font-semibold ${
                        overBudget ? "text-rose-300" : "text-white/90"
                      }`}
                    >
                      {formatMoney(project.totalActual)}
                    </span>
                    {project.targetBudget > 0 && (
                      <span className="text-[11px] text-[#b5b2c9]">
                        Tope {formatMoney(project.targetBudget)}
                      </span>
                    )}
                  </div>
                  {project.targetBudget > 0 ? (
                    <div className="mt-2 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          overBudget ? "bg-rose-400" : "bg-white/40"
                        }`}
                        style={{ width: `${budgetUsagePct}%` }}
                      />
                    </div>
                  ) : (
                    <div className="mt-2 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-white/40 transition-all"
                        style={{ width: `${materialProgressPct}%` }}
                      />
                    </div>
                  )}
                  {project.pendingItems > 0 && (
                    <p className="mt-1.5 text-[11px] text-rose-300">
                      {project.pendingItems} por comprar
                      {pendingEstimate > 0
                        ? ` (faltan est. ${formatMoney(pendingEstimate)})`
                        : ""}
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-white/14 bg-[#161822] p-3">
                  <p className="text-[11px] text-[#b5b2c9]">
                    Mano de obra + Margen
                  </p>
                  <div className="mt-1 flex items-baseline justify-between gap-2">
                    <span className="text-lg font-semibold text-white/90">
                      {formatMoney(pricing.laborCost + pricing.marginAmount)}
                    </span>
                    <span className="text-[11px] text-[#c8c3f2]">
                      +{Number(laborMarginPct || 0)}% taller
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] text-[#b5b2c9]">
                    M.O.: {formatMoney(pricing.laborCost)} · Margen:{" "}
                    {formatMoney(pricing.marginAmount)}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-400/50 bg-gradient-to-br from-emerald-500/20 via-[#1a2c25] to-[#222533] p-3.5 shadow-[0_0_24px_rgba(16,185,129,0.14)]">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-emerald-300">
                      Total proyecto
                    </p>
                    <span className="text-[10px] font-medium uppercase tracking-wider rounded-full bg-emerald-400/15 border border-emerald-400/30 px-2 py-0.5 text-emerald-200">
                      Estimado
                    </span>
                  </div>
                  <div className="mt-1.5">
                    <span className="text-2xl sm:text-[26px] font-bold tracking-tight text-emerald-300">
                      {formatMoney(pricing.suggestedTotal)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-emerald-100/70">
                    Materiales + Mano de obra + Margen
                  </p>
                </div>
              </div>

              {/* Sección directa de Mano de obra y Margen taller */}
              <form
                onSubmit={handleSaveLabor}
                className="rounded-xl border border-[#c8c3f2]/25 bg-[#161822] p-3.5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#c8c3f2]" />
                    <h3 className="text-xs sm:text-sm font-semibold text-white">
                      Mano de obra y Margen taller
                    </h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {HOURLY_RATE_PRESETS.map((preset) => {
                      const active = Number(laborRate || 0) === preset.rate;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setLaborRate(String(preset.rate))}
                          className={`rounded-full px-2.5 py-1 text-[11px] border transition ${
                            active
                              ? "bg-[#c8c3f2] text-[#010103] border-[#c8c3f2] font-semibold"
                              : "bg-white/5 text-[#b5b2c9] border-white/14 hover:text-white"
                          }`}
                        >
                          {preset.label} {formatMoney(preset.rate)}/h
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end">
                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[11px] text-[#b5b2c9] mb-1">
                      Horas dedicadas
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={laborHours}
                      onChange={(e) => setLaborHours(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2 text-sm text-white"
                    />
                  </div>

                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[11px] text-[#b5b2c9] mb-1">
                      Valor por hora (COP)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={laborRate}
                      onChange={(e) => setLaborRate(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2 text-sm text-white"
                    />
                  </div>

                  <div className="col-span-2 sm:col-span-2">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] text-[#b5b2c9]">
                        Margen taller (%)
                      </label>
                      <div className="flex gap-1">
                        {MARGIN_PRESETS.map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => setLaborMarginPct(String(pct))}
                            className={`rounded px-1.5 py-0.5 text-[10px] border transition ${
                              Number(laborMarginPct || 0) === pct
                                ? "bg-[#c8c3f2] text-[#010103] border-[#c8c3f2] font-semibold"
                                : "bg-white/5 text-[#b5b2c9] border-white/14 hover:text-white"
                            }`}
                          >
                            {pct}%
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={laborMarginPct}
                      onChange={(e) => setLaborMarginPct(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2 text-sm text-white"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/12 text-xs">
                  <span className="text-[#b5b2c9]">
                    {Number(laborHours || 0)} h ×{" "}
                    {formatMoney(Number(laborRate || 0))} ={" "}
                    <strong className="text-white">
                      {formatMoney(pricing.laborCost)}
                    </strong>{" "}
                    · Margen:{" "}
                    <strong className="text-white">
                      {formatMoney(pricing.marginAmount)}
                    </strong>
                  </span>
                  <button
                    type="submit"
                    disabled={busyId === "save-labor" || !laborDirty}
                    className="rounded-lg bg-[#c8c3f2] text-[#010103] font-semibold px-3.5 py-1.5 text-xs disabled:opacity-40"
                  >
                    {busyId === "save-labor" ? "Guardando..." : "Guardar cambios"}
                  </button>
                </div>

                {Number(laborRate || 0) > 0 && Number(laborRate || 0) < 8000 && (
                  <p className="text-[11px] text-amber-300">
                    Aviso: tarifa menor al mínimo sugerido ({"$"}8.000/h)
                  </p>
                )}
              </form>
            </>
          );
        })()}
      </div>

      {/* Acciones de materiales */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ["todos", `Todos (${project.totalItems})`],
              ["por_comprar", `Por comprar (${project.pendingItems})`],
              ["en_taller", "En taller"],
              ["comprado", "Comprado"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilterStatus(key)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium border transition ${
                filterStatus === key
                  ? "bg-[#c8c3f2] text-[#010103] border-[#c8c3f2]"
                  : "bg-white/5 text-[#b5b2c9] border-white/14 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => {
              setShowChecklist((v) => !v);
              setShowAddForm(false);
            }}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-xs font-medium text-white hover:bg-white/10"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#c8c3f2]" />
            Checklist ocultos
          </button>
          <button
            type="button"
            onClick={() => {
              setShowAddForm((v) => !v);
              setShowChecklist(false);
            }}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#c8c3f2] px-3.5 py-2.5 text-xs font-semibold text-[#010103] hover:bg-[#d8d4f7]"
          >
            <Plus className="w-4 h-4" />
            Agregar material
          </button>
        </div>
      </div>

      {/* Checklist de materiales olvidados */}
      {showChecklist && (
        <div className="rounded-2xl border border-[#c8c3f2]/30 bg-[#26293a] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Materiales frecuentes que suelen olvidarse
              </h3>
              <p className="text-xs text-[#b5b2c9]">
                Toca uno para agregarlo como &quot;Por comprar&quot; al proyecto.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowChecklist(false)}
              className="text-xs text-[#b5b2c9] hover:text-white"
            >
              Cerrar
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {FORGOTTEN_MATERIAL_SUGGESTIONS.map((item) => {
              const alreadyAdded = existingNamesLower.has(
                item.name.toLowerCase()
              );
              const isBusy = busyId === `suggest-${item.name}`;
              return (
                <button
                  key={item.name}
                  type="button"
                  disabled={alreadyAdded || isBusy}
                  onClick={() => handleAddChecklistItem(item)}
                  className="text-left rounded-xl border border-white/14 bg-[#161822] p-3 hover:border-[#c8c3f2]/40 disabled:opacity-45 transition flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-xs font-medium text-white">
                      {item.name}
                    </p>
                    <p className="text-[11px] text-[#b5b2c9]">
                      {item.category} · {item.notes}
                    </p>
                  </div>
                  <span className="text-[11px] text-[#c8c3f2] shrink-0">
                    {alreadyAdded ? "Agregado" : isBusy ? "..." : "+ Añadir"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Formulario agregar material */}
      {showAddForm && (
        <form
          onSubmit={handleAddMaterial}
          className="rounded-2xl border border-white/15 bg-[#222533] p-4 grid grid-cols-2 sm:grid-cols-6 gap-3"
        >
          {inventory.length > 0 && (
            <div className="col-span-2 sm:col-span-6 rounded-xl border border-[#c8c3f2]/25 bg-[#c8c3f2]/5 p-3 space-y-2">
              <label className="flex items-center gap-1.5 text-[11px] font-medium text-[#c8c3f2]">
                <Package className="w-3.5 h-3.5" />
                Traer desde Bodega (opcional)
              </label>
              <select
                value={selectedInvId}
                onChange={(e) => handleSelectInventory(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2 text-xs text-white"
              >
                <option value="">Escribir material nuevo manualmente...</option>
                {inventory.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.name} — {inv.quantityAvailable} {inv.unit} disp. ·{" "}
                    {formatMoney(inv.unitCost)} c/u
                    {inv.supplier ? ` · ${inv.supplier}` : ""}
                  </option>
                ))}
              </select>
              {selectedInventoryObj && (
                <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={deductFromInv}
                    onChange={(e) => setDeductFromInv(e.target.checked)}
                    className="rounded border-white/30 accent-[#c8c3f2]"
                  />
                  <span>
                    Descontar {matQty || 0} {matUnit} de Bodega (disponibles:{" "}
                    {selectedInventoryObj.quantityAvailable}{" "}
                    {selectedInventoryObj.unit})
                  </span>
                </label>
              )}
            </div>
          )}

          <div className="col-span-2 sm:col-span-3">
            <label className="block text-[11px] text-[#b5b2c9] mb-1">
              Material *
            </label>
            <input
              value={matName}
              onChange={(e) => setMatName(e.target.value)}
              placeholder="Ej. Moño, cúpula, luces, porcelanicrón"
              required
              className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2.5 text-sm text-white"
            />
          </div>

          <div className="col-span-2 sm:col-span-3">
            <label className="block text-[11px] text-[#b5b2c9] mb-1">
              Categoría
            </label>
            <select
              value={matCategory}
              onChange={(e) =>
                setMatCategory(e.target.value as MaterialCategory)
              }
              className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2.5 text-sm text-white"
            >
              {MATERIAL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-1 sm:col-span-1">
            <label className="block text-[11px] text-[#b5b2c9] mb-1">
              Cantidad
            </label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={matQty}
              onChange={(e) => setMatQty(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2.5 text-sm text-white"
            />
          </div>

          <div className="col-span-1 sm:col-span-1">
            <label className="block text-[11px] text-[#b5b2c9] mb-1">
              Unidad
            </label>
            <input
              value={matUnit}
              onChange={(e) => setMatUnit(e.target.value)}
              placeholder="und / g / ml"
              className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2.5 text-sm text-white"
            />
          </div>

          <div className="col-span-2 sm:col-span-2">
            <label className="block text-[11px] text-[#b5b2c9] mb-1">
              Estado
            </label>
            <select
              value={matStatus}
              onChange={(e) => setMatStatus(e.target.value as MaterialStatus)}
              className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2.5 text-sm text-white"
            >
              <option value="por_comprar">Por comprar</option>
              <option value="en_taller">Ya tengo en taller</option>
              <option value="comprado">Comprado</option>
            </select>
          </div>

          <div className="col-span-1 sm:col-span-1">
            <label className="block text-[11px] text-[#b5b2c9] mb-1">
              Unit. estimado
            </label>
            <input
              type="number"
              min="0"
              step="100"
              value={matUnitEstCost}
              onChange={(e) => setMatUnitEstCost(e.target.value)}
              placeholder="0"
              className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2.5 text-sm text-white"
            />
          </div>

          <div className="col-span-1 sm:col-span-1">
            <label className="block text-[11px] text-[#b5b2c9] mb-1">
              Unit. real
            </label>
            <input
              type="number"
              min="0"
              step="100"
              value={matUnitActCost}
              onChange={(e) => setMatUnitActCost(e.target.value)}
              placeholder="0"
              className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2.5 text-sm text-white"
            />
          </div>

          <div className="col-span-2 sm:col-span-3">
            <label className="block text-[11px] text-[#b5b2c9] mb-1">
              Dónde se compró (tienda / lugar)
            </label>
            <input
              value={matSupplier}
              onChange={(e) => setMatSupplier(e.target.value)}
              placeholder="Ej. Centro, Panamericana..."
              className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="col-span-2 sm:col-span-3">
            <label className="block text-[11px] text-[#b5b2c9] mb-1">
              Notas (marca o detalle)
            </label>
            <input
              value={matNotes}
              onChange={(e) => setMatNotes(e.target.value)}
              placeholder="Opcional"
              className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2 text-sm text-white"
            />
          </div>

          {!selectedInvId && (
            <div className="col-span-2 sm:col-span-6 rounded-xl border border-white/14 bg-[#161822]/80 p-2.5 flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs text-[#b5b2c9] cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveToInv}
                  onChange={(e) => setSaveToInv(e.target.checked)}
                  className="rounded border-white/30 accent-[#c8c3f2]"
                />
                <span>Guardar referencia en Bodega (precio y tienda)</span>
              </label>
              {saveToInv && (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-[#b5b2c9]">
                    Sobran en bodega:
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={invStockToSave}
                    onChange={(e) => setInvStockToSave(e.target.value)}
                    className="w-20 rounded-lg border border-white/15 bg-[#151721] px-2 py-1 text-xs text-white"
                  />
                </div>
              )}
            </div>
          )}

          {/* Vista previa del cálculo Cantidad × Unitario */}
          <div className="col-span-2 sm:col-span-6 rounded-xl border border-[#c8c3f2]/25 bg-[#c8c3f2]/5 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#c8c3f2]">
              Total real: <strong>{formatMoney(addActTotalPreview)}</strong> (
              {addQtyNum} {matUnit || "und"} ×{" "}
              {formatMoney(Number(matUnitActCost || 0))})
            </span>
            <span className="text-[#b5b2c9]">
              Total estimado: {formatMoney(addEstTotalPreview)}
            </span>
          </div>

          <div className="col-span-2 sm:col-span-6 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                resetAddForm();
                setShowAddForm(false);
              }}
              className="rounded-xl border border-white/12 px-3.5 py-2 text-xs text-[#b5b2c9]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={busyId === "add-material"}
              className="rounded-xl bg-[#c8c3f2] text-[#010103] font-semibold px-4 py-2 text-xs flex items-center gap-1.5"
            >
              {busyId === "add-material" && (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              )}
              Guardar material
            </button>
          </div>
        </form>
      )}

      {/* Lista de materiales */}
      <div className="space-y-2.5">
        {filteredMaterials.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-xs text-[#b5b2c9]">
            No hay materiales en esta vista. Usa &quot;Agregar material&quot; o
            el &quot;Checklist ocultos&quot;.
          </div>
        ) : (
          filteredMaterials.map((mat) => {
            const isEditing = editingMaterialId === mat.id;
            const isBusy = busyId === mat.id;
            const meta = MATERIAL_STATUS_META[mat.status];
            const activeUnit =
              mat.unitActualCost > 0
                ? mat.unitActualCost
                : mat.unitEstimatedCost;

            return (
              <div
                key={mat.id}
                className="rounded-2xl border border-white/14 bg-[#222533] p-3.5 sm:p-4 space-y-2.5"
              >
                {!isEditing ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-white">
                          {mat.name}
                        </span>
                        <span className="text-[11px] rounded-md bg-white/5 border border-white/14 px-2 py-0.5 text-[#b5b2c9]">
                          {mat.quantityNeeded} {mat.unit}
                        </span>
                        <span className="text-[11px] text-[#b5b2c9]">
                          · {mat.category}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#b5b2c9]">
                        {mat.quantityNeeded} {mat.unit} ×{" "}
                        {formatMoney(activeUnit)} c/u
                        {mat.supplier && (
                          <span className="inline-flex items-center gap-1 ml-2 text-[#c8c3f2]">
                            <MapPin className="w-3 h-3" />
                            {mat.supplier}
                          </span>
                        )}
                      </p>
                      {mat.notes && (
                        <p className="text-xs text-[#b5b2c9]">{mat.notes}</p>
                      )}
                      {mat.purchasedAt && mat.status === "comprado" && (
                        <p className="text-[11px] text-emerald-300/70">
                          Comprado el {mat.purchasedAt}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <div className="text-left sm:text-right">
                        <p className="text-sm font-semibold text-white">
                          {formatMoney(mat.actualCost)}
                        </p>
                        <p className="text-[11px] text-[#b5b2c9]">
                          Est: {formatMoney(mat.estimatedCost)}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleCycleMaterialStatus(mat)}
                        title="Toca para cambiar estado"
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition active:scale-95 ${meta.badgeClass}`}
                      >
                        {mat.status === "por_comprar" && (
                          <ShoppingBag className="w-3.5 h-3.5" />
                        )}
                        {mat.status === "en_taller" && (
                          <Wrench className="w-3.5 h-3.5" />
                        )}
                        {mat.status === "comprado" && (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        {isBusy ? "..." : meta.label}
                      </button>

                      <button
                        type="button"
                        onClick={() => startEditMaterial(mat)}
                        aria-label={`Editar ${mat.name}`}
                        className="p-2 rounded-lg border border-white/14 text-[#b5b2c9] hover:text-white hover:bg-white/5"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDeleteMaterial(mat)}
                        aria-label={`Eliminar ${mat.name}`}
                        className="p-2 rounded-lg border border-white/14 text-rose-300/80 hover:text-rose-200 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                    <div className="col-span-2 sm:col-span-3">
                      <label className="block text-[10px] text-[#b5b2c9] mb-1">
                        Nombre
                      </label>
                      <input
                        value={editMatName}
                        onChange={(e) => setEditMatName(e.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-[#151721] px-2.5 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-3">
                      <label className="block text-[10px] text-[#b5b2c9] mb-1">
                        Categoría
                      </label>
                      <select
                        value={editMatCategory}
                        onChange={(e) =>
                          setEditMatCategory(e.target.value as MaterialCategory)
                        }
                        className="w-full rounded-lg border border-white/15 bg-[#151721] px-2.5 py-2 text-xs text-white"
                      >
                        {MATERIAL_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#b5b2c9] mb-1">
                        Cantidad
                      </label>
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={editMatQty}
                        onChange={(e) => setEditMatQty(e.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-[#151721] px-2.5 py-2 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#b5b2c9] mb-1">
                        Unidad
                      </label>
                      <input
                        value={editMatUnit}
                        onChange={(e) => setEditMatUnit(e.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-[#151721] px-2.5 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="col-span-1 sm:col-span-2">
                      <label className="block text-[10px] text-[#b5b2c9] mb-1">
                        Valor unit. estimado
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="100"
                        value={editMatUnitEst}
                        onChange={(e) => setEditMatUnitEst(e.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-[#151721] px-2.5 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="col-span-1 sm:col-span-2">
                      <label className="block text-[10px] text-[#b5b2c9] mb-1">
                        Valor unit. real
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="100"
                        value={editMatUnitAct}
                        onChange={(e) => setEditMatUnitAct(e.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-[#151721] px-2.5 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-3">
                      <label className="block text-[10px] text-[#b5b2c9] mb-1">
                        Dónde se compró
                      </label>
                      <input
                        value={editMatSupplier}
                        onChange={(e) => setEditMatSupplier(e.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-[#151721] px-2.5 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-3">
                      <label className="block text-[10px] text-[#b5b2c9] mb-1">
                        Notas
                      </label>
                      <input
                        value={editMatNotes}
                        onChange={(e) => setEditMatNotes(e.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-[#151721] px-2.5 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-6 rounded-lg border border-[#c8c3f2]/20 bg-[#c8c3f2]/5 px-2.5 py-1.5 flex flex-wrap justify-between text-[11px]">
                      <span className="text-[#c8c3f2]">
                        Total real:{" "}
                        <strong>{formatMoney(editActTotalPreview)}</strong> (
                        {editQtyNum} ×{" "}
                        {formatMoney(Number(editMatUnitAct || 0))})
                      </span>
                      <span className="text-[#b5b2c9]">
                        Total est.: {formatMoney(editEstTotalPreview)}
                      </span>
                    </div>
                    <div className="col-span-2 sm:col-span-6 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingMaterialId(null)}
                        className="rounded-lg border border-white/12 px-3 py-1.5 text-xs text-[#b5b2c9]"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSaveMaterialEdit(mat.id)}
                        className="rounded-lg bg-[#c8c3f2] text-[#010103] font-semibold px-3.5 py-1.5 text-xs"
                      >
                        {isBusy ? "Guardando..." : "Guardar"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <p className="text-[11px] text-[#b5b2c9] flex items-center gap-1.5 pt-1">
        <ClipboardList className="w-3.5 h-3.5 shrink-0" />
        Toca el botón de estado de cualquier material para alternar entre Por
        comprar, En taller y Comprado.
      </p>
    </div>
  );
}
