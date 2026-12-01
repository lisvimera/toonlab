"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Download,
  Edit3,
  FolderKanban,
  Loader2,
  MapPin,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import {
  InventoryItem,
  MATERIAL_CATEGORIES,
  MaterialCategory,
  PendingProjectMaterial,
} from "@/lib/taller/types";
import { formatMoney } from "@/lib/taller/format";

interface BodegaViewProps {
  items: InventoryItem[];
  pendingProjectMaterials: PendingProjectMaterial[];
  onReload: () => Promise<void>;
  onOpenProject: (projectId: string) => void;
}

export function BodegaView({
  items,
  pendingProjectMaterials,
  onReload,
  onOpenProject,
}: BodegaViewProps) {
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState<
    "todos" | "con_stock" | "por_comprar"
  >("todos");
  const [formMode, setFormMode] = useState<"none" | "stock" | "buy">("none");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [buyingInvId, setBuyingInvId] = useState<string | null>(null);
  const [buyingProjMatId, setBuyingProjMatId] = useState<string | null>(null);
  const [restockingInvId, setRestockingInvId] = useState<string | null>(null);
  const [restockQty, setRestockQty] = useState("1");
  const [restockZeroStock, setRestockZeroStock] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Formulario nuevo ítem (sirve tanto para stock en bodega como para anotar por comprar)
  const [name, setName] = useState("");
  const [category, setCategory] = useState<MaterialCategory>("Consumibles");
  const [qty, setQty] = useState("1");
  const [unit, setUnit] = useState("und");
  const [unitCost, setUnitCost] = useState("");
  const [supplier, setSupplier] = useState("");
  const [purchasedAt, setPurchasedAt] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [notes, setNotes] = useState("");

  // Formulario edición rápida
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState<MaterialCategory>("Otro");
  const [editQty, setEditQty] = useState("0");
  const [editNeeded, setEditNeeded] = useState("0");
  const [editUnit, setEditUnit] = useState("und");
  const [editUnitCost, setEditUnitCost] = useState("0");
  const [editSupplier, setEditSupplier] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editNotes, setEditNotes] = useState("");

  // Confirmación rápida "Ya lo compré" (Bodega o Proyecto)
  const [buyQty, setBuyQty] = useState("1");
  const [buyUnitCost, setBuyUnitCost] = useState("0");
  const [buySupplier, setBuySupplier] = useState("");

  const totalInventoryValue = items.reduce(
    (sum, item) => sum + Math.round(item.quantityAvailable * item.unitCost),
    0
  );
  const inStockCount = items.filter((i) => i.quantityAvailable > 0).length;
  const bodegaToBuy = items.filter((i) => i.neededToBuy > 0);
  const totalToBuyCount = bodegaToBuy.length + pendingProjectMaterials.length;

  const totalEstimatedShopping =
    bodegaToBuy.reduce(
      (sum, item) => sum + Math.round(item.neededToBuy * item.unitCost),
      0
    ) +
    pendingProjectMaterials.reduce((sum, mat) => sum + mat.estimatedCost, 0);

  const query = search.trim().toLowerCase();
  const matchesQuery = (
    itemName: string,
    itemSupplier: string,
    itemCategory: string
  ) => {
    if (!query) return true;
    return (
      itemName.toLowerCase().includes(query) ||
      itemSupplier.toLowerCase().includes(query) ||
      itemCategory.toLowerCase().includes(query)
    );
  };

  const filtered = items.filter((item) => {
    if (stockFilter === "con_stock" && item.quantityAvailable <= 0)
      return false;
    if (stockFilter === "por_comprar" && item.neededToBuy <= 0) return false;
    return matchesQuery(item.name, item.supplier, item.category);
  });

  const filteredPendingProjects = pendingProjectMaterials.filter((mat) =>
    matchesQuery(`${mat.name} ${mat.projectName}`, mat.supplier, mat.category)
  );

  const openForm = (mode: "stock" | "buy") => {
    setFormMode((prev) => (prev === mode ? "none" : mode));
    setName("");
    setQty("1");
    setUnit("und");
    setUnitCost("");
    setSupplier("");
    setNotes("");
    if (mode === "buy") {
      setStockFilter("por_comprar");
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setError(null);
    setBusyId("add-inv");

    const isBuyMode = formMode === "buy";

    try {
      const res = await fetch("/api/taller/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          category,
          quantityAvailable: isBuyMode ? 0 : Number(qty || 0),
          neededToBuy: isBuyMode ? Math.max(0.01, Number(qty || 1)) : 0,
          unit: unit || "und",
          unitCost: Number(unitCost || 0),
          supplier,
          lastPurchasedAt: isBuyMode ? null : purchasedAt || null,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo guardar.");

      setName("");
      setQty("1");
      setUnit("und");
      setUnitCost("");
      setSupplier("");
      setNotes("");
      setFormMode("none");
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error guardando ítem.");
    } finally {
      setBusyId(null);
    }
  };

  const handleStepQty = async (item: InventoryItem, delta: number) => {
    const nextQty = Math.max(
      0,
      Math.round((item.quantityAvailable + delta) * 100) / 100
    );
    setBusyId(item.id);
    setError(null);
    try {
      const res = await fetch(`/api/taller/inventory/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantityAvailable: nextQty }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo actualizar.");
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error ajustando stock.");
    } finally {
      setBusyId(null);
    }
  };

  const startQueueRestock = (item: InventoryItem) => {
    setBuyingInvId(null);
    setEditingId(null);
    setRestockingInvId((prev) => (prev === item.id ? null : item.id));
    setRestockQty(item.neededToBuy > 0 ? String(item.neededToBuy) : "1");
    setRestockZeroStock(false);
  };

  const handleQueueRestock = async (
    item: InventoryItem,
    amount: number,
    clearStock = false
  ) => {
    setBusyId(item.id);
    setError(null);
    try {
      const payload: { neededToBuy: number; quantityAvailable?: number } = {
        neededToBuy: amount,
      };
      if (clearStock) {
        payload.quantityAvailable = 0;
      }
      const res = await fetch(`/api/taller/inventory/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo actualizar.");
      setRestockingInvId(null);
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error actualizando lista.");
    } finally {
      setBusyId(null);
    }
  };

  const startConfirmInvPurchase = (item: InventoryItem) => {
    setBuyingProjMatId(null);
    setBuyingInvId(item.id);
    setBuyQty(String(item.neededToBuy > 0 ? item.neededToBuy : 1));
    setBuyUnitCost(String(item.unitCost));
    setBuySupplier(item.supplier);
  };

  const handleConfirmInvPurchase = async (item: InventoryItem) => {
    setBusyId(item.id);
    setError(null);
    try {
      const res = await fetch(`/api/taller/inventory/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          markPurchased: {
            boughtQty: Number(buyQty || 1),
            unitCost: Number(buyUnitCost || 0),
            supplier: buySupplier,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo confirmar.");
      setBuyingInvId(null);
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error confirmando compra.");
    } finally {
      setBusyId(null);
    }
  };

  const startConfirmProjectPurchase = (mat: PendingProjectMaterial) => {
    setBuyingInvId(null);
    setBuyingProjMatId(mat.id);
    setBuyQty(String(mat.quantityNeeded));
    setBuyUnitCost(
      String(
        mat.unitActualCost > 0 ? mat.unitActualCost : mat.unitEstimatedCost
      )
    );
    setBuySupplier(mat.supplier);
  };

  const handleConfirmProjectPurchase = async (mat: PendingProjectMaterial) => {
    setBusyId(mat.id);
    setError(null);
    try {
      const res = await fetch(`/api/taller/materials/${mat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "comprado",
          unitActualCost: Number(buyUnitCost || 0),
          supplier: buySupplier,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo actualizar.");
      setBuyingProjMatId(null);
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error marcando comprado.");
    } finally {
      setBusyId(null);
    }
  };

  const startEdit = (item: InventoryItem) => {
    setEditingId(item.id);
    setEditName(item.name);
    setEditCategory(item.category);
    setEditQty(String(item.quantityAvailable));
    setEditNeeded(String(item.neededToBuy));
    setEditUnit(item.unit);
    setEditUnitCost(String(item.unitCost));
    setEditSupplier(item.supplier);
    setEditDate(item.lastPurchasedAt ?? "");
    setEditNotes(item.notes);
  };

  const handleSaveEdit = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/taller/inventory/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName,
          category: editCategory,
          quantityAvailable: Number(editQty || 0),
          neededToBuy: Number(editNeeded || 0),
          unit: editUnit || "und",
          unitCost: Number(editUnitCost || 0),
          supplier: editSupplier,
          lastPurchasedAt: editDate || null,
          notes: editNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo guardar.");
      setEditingId(null);
      await onReload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al guardar.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: InventoryItem) => {
    if (!window.confirm(`¿Eliminar "${item.name}" de la bodega?`)) return;
    setBusyId(item.id);
    setError(null);
    try {
      const res = await fetch(`/api/taller/inventory/${item.id}`, {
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

  const addPreviewTotal = Math.round(
    Math.max(0, Number(qty || 0)) * Math.max(0, Number(unitCost || 0))
  );

  const renderInventoryCard = (item: InventoryItem) => {
    const isEditing = editingId === item.id;
    const isBuying = buyingInvId === item.id;
    const isRestocking = restockingInvId === item.id;
    const isBusy = busyId === item.id;
    const lineTotal = Math.round(item.quantityAvailable * item.unitCost);
    const outOfStock = item.quantityAvailable <= 0;

    return (
      <div
        key={item.id}
        className="rounded-2xl border border-white/14 bg-[#222533] p-3.5 sm:p-4 space-y-2.5"
      >
        {!isEditing ? (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-medium text-white">
                    {item.name}
                  </span>
                  <span
                    className={`text-[11px] rounded-full border px-2.5 py-0.5 font-medium ${outOfStock
                        ? "bg-rose-500/15 text-rose-300 border-rose-400/30"
                        : "bg-emerald-500/15 text-emerald-300 border-emerald-400/30"
                      }`}
                  >
                    {outOfStock
                      ? "Agotado (0)"
                      : `${item.quantityAvailable} ${item.unit} disp.`}
                  </span>
                  {item.neededToBuy > 0 && (
                    <span className="text-[11px] rounded-full border px-2.5 py-0.5 font-medium bg-amber-500/15 text-amber-300 border-amber-400/30">
                      Falta comprar: {item.neededToBuy} {item.unit}
                    </span>
                  )}
                  <span className="text-[11px] text-[#b5b2c9]">
                    · {item.category}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#b5b2c9]">
                  {item.supplier && (
                    <span className="inline-flex items-center gap-1 text-[#c8c3f2]">
                      <MapPin className="w-3 h-3" />
                      {item.supplier}
                    </span>
                  )}
                  {item.lastPurchasedAt && (
                    <span>Compra: {item.lastPurchasedAt}</span>
                  )}
                </div>

                {item.notes && (
                  <p className="text-xs text-[#b5b2c9]">{item.notes}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
                <div className="text-left sm:text-right mr-1">
                  <p className="text-sm font-semibold text-white">
                    {formatMoney(item.unitCost)}{" "}
                    <span className="text-[11px] font-normal text-[#b5b2c9]">
                      c/u
                    </span>
                  </p>
                  <p className="text-[11px] text-[#b5b2c9]">
                    {stockFilter === "por_comprar"
                      ? `Est: ${formatMoney(Math.round(item.neededToBuy * item.unitCost))}`
                      : `Stock: ${formatMoney(lineTotal)}`}
                  </p>
                </div>

                {stockFilter === "por_comprar" ? (
                  <>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => startConfirmInvPurchase(item)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/35 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/30"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Ya lo compré
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleQueueRestock(item, 0)}
                      className="rounded-xl border border-white/12 px-2.5 py-1.5 text-[11px] text-[#b5b2c9] hover:text-white"
                      title="Quitar de lista por comprar"
                    >
                      Quitar
                    </button>
                  </>
                ) : (
                  <>
                    <div className="inline-flex items-center rounded-xl border border-white/12 bg-[#161822]">
                      <button
                        type="button"
                        disabled={isBusy || outOfStock}
                        onClick={() => handleStepQty(item, -1)}
                        aria-label="Restar 1"
                        className="p-2 text-[#b5b2c9] hover:text-white disabled:opacity-35"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2 text-xs font-medium text-white min-w-[2.2rem] text-center">
                        {item.quantityAvailable}
                      </span>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStepQty(item, 1)}
                        aria-label="Sumar 1"
                        className="p-2 text-[#b5b2c9] hover:text-white"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => startQueueRestock(item)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
                        outOfStock
                          ? "border-amber-400/45 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30"
                          : "border-amber-400/25 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
                      }`}
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      {item.neededToBuy > 0 ? "Ajustar compra" : "+ Por comprar"}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => startEdit(item)}
                  aria-label={`Editar ${item.name}`}
                  className="p-2 rounded-lg border border-white/14 text-[#b5b2c9] hover:text-white hover:bg-white/5"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleDelete(item)}
                  aria-label={`Eliminar ${item.name}`}
                  className="p-2 rounded-lg border border-white/14 text-rose-300/80 hover:text-rose-200 hover:bg-rose-500/10"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {isRestocking && (
              <div className="pt-2.5 border-t border-white/14 flex flex-wrap items-end justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-3">
                  <div>
                    <label className="block text-[10px] text-[#b5b2c9] mb-1">
                      Cantidad a comprar ({item.unit})
                    </label>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={restockQty}
                      onChange={(e) => setRestockQty(e.target.value)}
                      className="w-28 rounded-lg border border-white/15 bg-[#151721] px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  {item.quantityAvailable > 0 && (
                    <label className="flex items-center gap-2 text-xs text-[#b5b2c9] cursor-pointer pt-4">
                      <input
                        type="checkbox"
                        checked={restockZeroStock}
                        onChange={(e) => setRestockZeroStock(e.target.checked)}
                        className="rounded border-white/30 accent-amber-300"
                      />
                      <span>Se acabó (dejar stock en 0)</span>
                    </label>
                  )}
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setRestockingInvId(null)}
                    className="rounded-lg border border-white/12 px-3 py-1.5 text-xs text-[#b5b2c9]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      handleQueueRestock(
                        item,
                        Math.max(0.01, Number(restockQty || 1)),
                        restockZeroStock
                      )
                    }
                    className="rounded-lg bg-amber-300 text-[#010103] font-semibold px-3.5 py-1.5 text-xs"
                  >
                    {isBusy ? "Guardando..." : "Pasar a Por comprar"}
                  </button>
                </div>
              </div>
            )}

            {isBuying && (
              <div className="pt-2.5 border-t border-white/14 grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="block text-[10px] text-[#b5b2c9] mb-1">
                    Cantidad comprada
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={buyQty}
                    onChange={(e) => setBuyQty(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#151721] px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#b5b2c9] mb-1">
                    Costo unit. real
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="100"
                    value={buyUnitCost}
                    onChange={(e) => setBuyUnitCost(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#151721] px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[10px] text-[#b5b2c9] mb-1">
                    Dónde se compró
                  </label>
                  <input
                    value={buySupplier}
                    onChange={(e) => setBuySupplier(e.target.value)}
                    placeholder="Tienda o lugar"
                    className="w-full rounded-lg border border-white/15 bg-[#151721] px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div className="col-span-2 sm:col-span-4 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setBuyingInvId(null)}
                    className="rounded-lg border border-white/12 px-3 py-1.5 text-xs text-[#b5b2c9]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleConfirmInvPurchase(item)}
                    className="rounded-lg bg-emerald-400 text-[#010103] font-semibold px-3.5 py-1.5 text-xs"
                  >
                    {isBusy ? "Guardando..." : "Sumar a Bodega"}
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
            <div className="col-span-2 sm:col-span-3">
              <label className="block text-[10px] text-[#b5b2c9] mb-1">
                Material
              </label>
              <input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#151721] px-2.5 py-2 text-xs text-white"
              />
            </div>
            <div className="col-span-2 sm:col-span-3">
              <label className="block text-[10px] text-[#b5b2c9] mb-1">
                Categoría
              </label>
              <select
                value={editCategory}
                onChange={(e) =>
                  setEditCategory(e.target.value as MaterialCategory)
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
                Disponible
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={editQty}
                onChange={(e) => setEditQty(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#151721] px-2.5 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] text-[#b5b2c9] mb-1">
                Por comprar
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={editNeeded}
                onChange={(e) => setEditNeeded(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#151721] px-2.5 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] text-[#b5b2c9] mb-1">
                Unidad
              </label>
              <input
                value={editUnit}
                onChange={(e) => setEditUnit(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#151721] px-2.5 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] text-[#b5b2c9] mb-1">
                Costo unitario
              </label>
              <input
                type="number"
                min="0"
                step="100"
                value={editUnitCost}
                onChange={(e) => setEditUnitCost(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#151721] px-2.5 py-2 text-xs text-white"
              />
            </div>
            <div className="col-span-2 sm:col-span-2">
              <label className="block text-[10px] text-[#b5b2c9] mb-1">
                Última compra
              </label>
              <input
                type="date"
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#151721] px-2.5 py-2 text-xs text-white"
              />
            </div>
            <div className="col-span-2 sm:col-span-3">
              <label className="block text-[10px] text-[#b5b2c9] mb-1">
                Dónde se compró
              </label>
              <input
                value={editSupplier}
                onChange={(e) => setEditSupplier(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#151721] px-2.5 py-2 text-xs text-white"
              />
            </div>
            <div className="col-span-2 sm:col-span-3">
              <label className="block text-[10px] text-[#b5b2c9] mb-1">
                Notas
              </label>
              <input
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#151721] px-2.5 py-2 text-xs text-white"
              />
            </div>
            <div className="col-span-2 sm:col-span-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="rounded-lg border border-white/12 px-3 py-1.5 text-xs text-[#b5b2c9]"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleSaveEdit(item.id)}
                className="rounded-lg bg-[#c8c3f2] text-[#010103] font-semibold px-3.5 py-1.5 text-xs"
              >
                {isBusy ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Bodega del taller
          </h2>
          <p className="text-xs text-[#b5b2c9]">
            Controla qué tienes, dónde lo compraste y qué te hace falta por
            comprar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <a
            href="/api/taller/export?format=inventory-csv"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3 py-2.5 text-xs text-white hover:bg-white/10"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </a>
          <button
            type="button"
            onClick={() => openForm("buy")}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            Anotar por comprar
          </button>
          <button
            type="button"
            onClick={() => openForm("stock")}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#c8c3f2] px-4 py-2.5 text-xs font-semibold text-[#010103] hover:bg-[#d8d4f7]"
          >
            <Plus className="w-4 h-4" />
            Registrar stock
          </button>
        </div>
      </div>

      {/* Métricas de bodega */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-white/14 bg-[#222533] p-3">
          <p className="text-[11px] text-[#b5b2c9]">Con stock</p>
          <p className="text-base sm:text-lg font-semibold text-emerald-300 mt-0.5">
            {inStockCount}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setStockFilter("por_comprar")}
          className="text-left rounded-xl border border-amber-400/25 bg-[#222533] p-3 hover:border-amber-400/50 transition"
        >
          <p className="text-[11px] text-amber-300">Por comprar</p>
          <p className="text-base sm:text-lg font-semibold text-white mt-0.5">
            {totalToBuyCount}
          </p>
        </button>
        <div className="rounded-xl border border-white/14 bg-[#222533] p-3">
          <p className="text-[11px] text-[#b5b2c9]">Valor en bodega</p>
          <p className="text-base sm:text-lg font-semibold text-[#c8c3f2] mt-0.5">
            {formatMoney(totalInventoryValue)}
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Formulario agregar (stock o por comprar) */}
      {formMode !== "none" && (
        <form
          onSubmit={handleAdd}
          className={`rounded-2xl border p-4 grid grid-cols-2 sm:grid-cols-6 gap-3 bg-[#222533] ${formMode === "buy"
              ? "border-amber-400/35"
              : "border-[#c8c3f2]/30"
            }`}
        >
          <div className="col-span-2 sm:col-span-6 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">
              {formMode === "buy"
                ? "Anotar material que falta por comprar"
                : "Registrar material comprado en bodega"}
            </h3>
            <button
              type="button"
              onClick={() => setFormMode("none")}
              className="text-xs text-[#b5b2c9] hover:text-white"
            >
              Cerrar
            </button>
          </div>

          <div className="col-span-2 sm:col-span-3">
            <label className="block text-[11px] text-[#b5b2c9] mb-1">
              Material *
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Pistola de silicona, porcelanicrón, moños"
              required
              className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2.5 text-sm text-white"
            />
          </div>

          <div className="col-span-2 sm:col-span-3">
            <label className="block text-[11px] text-[#b5b2c9] mb-1">
              Categoría
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as MaterialCategory)}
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
              {formMode === "buy" ? "Cant. a comprar" : "Cant. comprada"}
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2.5 text-sm text-white"
            />
          </div>

          <div className="col-span-1 sm:col-span-1">
            <label className="block text-[11px] text-[#b5b2c9] mb-1">
              Unidad
            </label>
            <input
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="und / g / ml"
              className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2.5 text-sm text-white"
            />
          </div>

          <div className="col-span-2 sm:col-span-2">
            <label className="block text-[11px] text-[#b5b2c9] mb-1">
              {formMode === "buy"
                ? "Costo unit. estimado"
                : "Costo unitario (COP)"}
            </label>
            <input
              type="number"
              min="0"
              step="100"
              value={unitCost}
              onChange={(e) => setUnitCost(e.target.value)}
              placeholder="Ej. 1000"
              className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2.5 text-sm text-white"
            />
          </div>

          {formMode === "stock" && (
            <div className="col-span-2 sm:col-span-2">
              <label className="block text-[11px] text-[#b5b2c9] mb-1">
                Fecha de compra
              </label>
              <input
                type="date"
                value={purchasedAt}
                onChange={(e) => setPurchasedAt(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2.5 text-sm text-white"
              />
            </div>
          )}

          <div
            className={`col-span-2 ${formMode === "buy" ? "sm:col-span-2" : "sm:col-span-3"}`}
          >
            <label className="block text-[11px] text-[#b5b2c9] mb-1">
              {formMode === "buy"
                ? "Dónde comprarlo (tienda)"
                : "Dónde se compró (tienda / lugar)"}
            </label>
            <input
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              placeholder="Ej. Panamericana, Centro local 12"
              className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2.5 text-sm text-white"
            />
          </div>

          <div
            className={`col-span-2 ${formMode === "buy" ? "sm:col-span-6" : "sm:col-span-3"}`}
          >
            <label className="block text-[11px] text-[#b5b2c9] mb-1">
              Notas (referencia, color, tamaño)
            </label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Opcional"
              className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2.5 text-sm text-white"
            />
          </div>

          <div className="col-span-2 sm:col-span-6 flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-xs text-[#c8c3f2]">
              {formMode === "buy"
                ? "Estimado compra: "
                : "Total inventario: "}
              <span className="font-semibold">
                {formatMoney(addPreviewTotal)}
              </span>
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setFormMode("none")}
                className="rounded-xl border border-white/12 px-3.5 py-2 text-xs text-[#b5b2c9]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busyId === "add-inv"}
                className={`rounded-xl font-semibold px-4 py-2 text-xs flex items-center gap-1.5 ${formMode === "buy"
                    ? "bg-amber-300 text-[#010103]"
                    : "bg-[#c8c3f2] text-[#010103]"
                  }`}
              >
                {busyId === "add-inv" && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                {formMode === "buy"
                  ? "Agregar a Por comprar"
                  : "Guardar en bodega"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Buscador y filtros */}
      <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#b5b2c9] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar material, proyecto o tienda..."
            className="w-full rounded-xl border border-white/12 bg-[#222533] pl-9 pr-3 py-2 text-xs text-white placeholder:text-white/35"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ["todos", "Todos"],
              ["con_stock", "Con stock"],
              ["por_comprar", `Por comprar (${totalToBuyCount})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStockFilter(key)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium border transition ${stockFilter === key
                  ? key === "por_comprar"
                    ? "bg-amber-300 text-[#010103] border-amber-300"
                    : "bg-[#c8c3f2] text-[#010103] border-[#c8c3f2]"
                  : "bg-white/5 text-[#b5b2c9] border-white/14 hover:text-white"
                }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Vista unificada "Por comprar" */}
      {stockFilter === "por_comprar" ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-amber-200 font-medium">
              Lista unificada de compras ({totalToBuyCount} ítems)
            </span>
            <span className="text-white font-semibold">
              Estimado total: {formatMoney(totalEstimatedShopping)}
            </span>
          </div>

          {/* Bloque A: Lista de Bodega */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#b5b2c9]">
              Para la Bodega / Reposición ({filtered.length})
            </h3>
            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 p-5 text-center text-xs text-[#b5b2c9]">
                No tienes compras pendientes en Bodega. Usa &quot;Anotar por
                comprar&quot; o el botón &quot;+ Por comprar&quot; en cualquier
                material.
              </div>
            ) : (
              filtered.map(renderInventoryCard)
            )}
          </div>

          {/* Bloque B: Faltantes de Proyectos activos */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#b5b2c9]">
              Faltantes en Proyectos en curso ({filteredPendingProjects.length})
            </h3>
            {filteredPendingProjects.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 p-5 text-center text-xs text-[#b5b2c9]">
                Tus proyectos en curso no tienen materiales pendientes por
                comprar.
              </div>
            ) : (
              filteredPendingProjects.map((mat) => {
                const isBuying = buyingProjMatId === mat.id;
                const isBusy = busyId === mat.id;
                return (
                  <div
                    key={mat.id}
                    className="rounded-2xl border border-white/14 bg-[#222533] p-3.5 sm:p-4 space-y-2.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium text-white">
                            {mat.name}
                          </span>
                          <span className="text-[11px] rounded-md bg-white/5 border border-white/14 px-2 py-0.5 text-[#b5b2c9]">
                            {mat.quantityNeeded} {mat.unit}
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenProject(mat.projectId)}
                            className="inline-flex items-center gap-1 text-[11px] rounded-full bg-[#c8c3f2]/15 border border-[#c8c3f2]/30 px-2.5 py-0.5 text-[#c8c3f2] hover:bg-[#c8c3f2]/25"
                          >
                            <FolderKanban className="w-3 h-3" />
                            {mat.projectName}
                          </button>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 text-[11px] text-[#b5b2c9]">
                          <span>
                            Est:{" "}
                            {formatMoney(
                              mat.unitEstimatedCost
                            )}{" "}
                            c/u
                          </span>
                          {mat.supplier && (
                            <span className="inline-flex items-center gap-1 text-[#c8c3f2]">
                              <MapPin className="w-3 h-3" />
                              {mat.supplier}
                            </span>
                          )}
                        </div>
                        {mat.notes && (
                          <p className="text-xs text-[#b5b2c9]">{mat.notes}</p>
                        )}
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <div className="text-left sm:text-right">
                          <p className="text-sm font-semibold text-white">
                            {formatMoney(mat.estimatedCost)}
                          </p>
                          <p className="text-[10px] text-[#b5b2c9]">
                            Total est.
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => startConfirmProjectPurchase(mat)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/35 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/30"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Marcar comprado
                        </button>
                      </div>
                    </div>

                    {isBuying && (
                      <div className="pt-2.5 border-t border-white/14 grid grid-cols-2 sm:grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[10px] text-[#b5b2c9] mb-1">
                            Valor unit. real ({mat.quantityNeeded} {mat.unit})
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="100"
                            value={buyUnitCost}
                            onChange={(e) => setBuyUnitCost(e.target.value)}
                            className="w-full rounded-lg border border-white/15 bg-[#151721] px-2.5 py-1.5 text-xs text-white"
                          />
                        </div>
                        <div className="col-span-1 sm:col-span-2">
                          <label className="block text-[10px] text-[#b5b2c9] mb-1">
                            Dónde se compró
                          </label>
                          <input
                            value={buySupplier}
                            onChange={(e) => setBuySupplier(e.target.value)}
                            placeholder="Tienda o lugar"
                            className="w-full rounded-lg border border-white/15 bg-[#151721] px-2.5 py-1.5 text-xs text-white"
                          />
                        </div>
                        <div className="col-span-2 sm:col-span-3 flex items-center justify-between gap-2">
                          <span className="text-[11px] text-[#c8c3f2]">
                            Total:{" "}
                            {formatMoney(
                              Math.round(
                                Number(buyQty || 1) * Number(buyUnitCost || 0)
                              )
                            )}
                          </span>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setBuyingProjMatId(null)}
                              className="rounded-lg border border-white/12 px-3 py-1.5 text-xs text-[#b5b2c9]"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleConfirmProjectPurchase(mat)}
                              className="rounded-lg bg-emerald-400 text-[#010103] font-semibold px-3.5 py-1.5 text-xs"
                            >
                              {isBusy ? "Guardando..." : "Confirmar compra"}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-xs text-[#b5b2c9] space-y-1">
          <Package className="w-6 h-6 mx-auto text-[#c8c3f2]/60" />
          <p>
            {items.length === 0
              ? 'Tu bodega está vacía. Usa "Registrar stock" o "Anotar por comprar".'
              : "No hay materiales que coincidan con esta vista."}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">{filtered.map(renderInventoryCard)}</div>
      )}
    </div>
  );
}
