"use client";

import { useState } from "react";
import {
  Download,
  Edit3,
  Loader2,
  MapPin,
  Minus,
  Package,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import {
  InventoryItem,
  MATERIAL_CATEGORIES,
  MaterialCategory,
} from "@/lib/taller/types";
import { formatMoney } from "@/lib/taller/format";

interface BodegaViewProps {
  items: InventoryItem[];
  onReload: () => Promise<void>;
}

export function BodegaView({ items, onReload }: BodegaViewProps) {
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState<
    "todos" | "con_stock" | "agotados"
  >("todos");
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Formulario nuevo ítem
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
  const [editUnit, setEditUnit] = useState("und");
  const [editUnitCost, setEditUnitCost] = useState("0");
  const [editSupplier, setEditSupplier] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editNotes, setEditNotes] = useState("");

  const totalInventoryValue = items.reduce(
    (sum, item) => sum + Math.round(item.quantityAvailable * item.unitCost),
    0
  );
  const inStockCount = items.filter((i) => i.quantityAvailable > 0).length;

  const query = search.trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (stockFilter === "con_stock" && item.quantityAvailable <= 0)
      return false;
    if (stockFilter === "agotados" && item.quantityAvailable > 0) return false;
    if (!query) return true;
    return (
      item.name.toLowerCase().includes(query) ||
      item.supplier.toLowerCase().includes(query) ||
      item.category.toLowerCase().includes(query)
    );
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setError(null);
    setBusyId("add-inv");

    try {
      const res = await fetch("/api/taller/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          category,
          quantityAvailable: Number(qty || 0),
          unit: unit || "und",
          unitCost: Number(unitCost || 0),
          supplier,
          lastPurchasedAt: purchasedAt || null,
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
      setShowAddForm(false);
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

  const startEdit = (item: InventoryItem) => {
    setEditingId(item.id);
    setEditName(item.name);
    setEditCategory(item.category);
    setEditQty(String(item.quantityAvailable));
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Bodega del taller
          </h2>
          <p className="text-xs text-[#9d98b4]">
            Registra qué materiales tienes disponibles, su costo unitario y en
            qué tienda los compraste.
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <a
            href="/api/taller/export?format=inventory-csv"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3 py-2.5 text-xs text-white hover:bg-white/10"
          >
            <Download className="w-3.5 h-3.5" />
            CSV Bodega
          </a>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#c8c3f2] px-4 py-2.5 text-xs font-semibold text-[#010103] hover:bg-[#d8d4f7]"
          >
            <Plus className="w-4 h-4" />
            Registrar en bodega
          </button>
        </div>
      </div>

      {/* Métricas de bodega */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-white/10 bg-[#0e0d14] p-3">
          <p className="text-[11px] text-[#9d98b4]">Materiales</p>
          <p className="text-base sm:text-lg font-semibold text-white mt-0.5">
            {items.length}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0e0d14] p-3">
          <p className="text-[11px] text-[#9d98b4]">Con stock</p>
          <p className="text-base sm:text-lg font-semibold text-emerald-300 mt-0.5">
            {inStockCount}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0e0d14] p-3">
          <p className="text-[11px] text-[#9d98b4]">Valor en bodega</p>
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

      {/* Formulario agregar a bodega */}
      {showAddForm && (
        <form
          onSubmit={handleAdd}
          className="rounded-2xl border border-[#c8c3f2]/30 bg-[#0e0d14] p-4 grid grid-cols-2 sm:grid-cols-6 gap-3"
        >
          <div className="col-span-2 sm:col-span-3">
            <label className="block text-[11px] text-[#9d98b4] mb-1">
              Material *
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Moño satinado, porcelanicrón, silicona"
              required
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
            />
          </div>

          <div className="col-span-2 sm:col-span-3">
            <label className="block text-[11px] text-[#9d98b4] mb-1">
              Categoría
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as MaterialCategory)}
              className="w-full rounded-xl border border-white/15 bg-black/70 px-3 py-2.5 text-sm text-white"
            >
              {MATERIAL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-1 sm:col-span-1">
            <label className="block text-[11px] text-[#9d98b4] mb-1">
              Cant. comprada
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
            />
          </div>

          <div className="col-span-1 sm:col-span-1">
            <label className="block text-[11px] text-[#9d98b4] mb-1">
              Unidad
            </label>
            <input
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="und / g / ml"
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
            />
          </div>

          <div className="col-span-2 sm:col-span-2">
            <label className="block text-[11px] text-[#9d98b4] mb-1">
              Costo unitario (COP)
            </label>
            <input
              type="number"
              min="0"
              step="100"
              value={unitCost}
              onChange={(e) => setUnitCost(e.target.value)}
              placeholder="Ej. 1000"
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
            />
          </div>

          <div className="col-span-2 sm:col-span-2">
            <label className="block text-[11px] text-[#9d98b4] mb-1">
              Fecha de compra
            </label>
            <input
              type="date"
              value={purchasedAt}
              onChange={(e) => setPurchasedAt(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
            />
          </div>

          <div className="col-span-2 sm:col-span-3">
            <label className="block text-[11px] text-[#9d98b4] mb-1">
              Dónde se compró (tienda / lugar)
            </label>
            <input
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              placeholder="Ej. Panamericana, Centro local 12, MercadoLibre"
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
            />
          </div>

          <div className="col-span-2 sm:col-span-3">
            <label className="block text-[11px] text-[#9d98b4] mb-1">
              Notas (referencia, color, tamaño)
            </label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Opcional"
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
            />
          </div>

          <div className="col-span-2 sm:col-span-6 flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-xs text-[#c8c3f2]">
              Total inventario:{" "}
              <span className="font-semibold">
                {formatMoney(addPreviewTotal)}
              </span>
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="rounded-xl border border-white/12 px-3.5 py-2 text-xs text-[#9d98b4]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busyId === "add-inv"}
                className="rounded-xl bg-[#c8c3f2] text-[#010103] font-semibold px-4 py-2 text-xs flex items-center gap-1.5"
              >
                {busyId === "add-inv" && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                Guardar en bodega
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Buscador y filtros */}
      <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#9d98b4] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar material o dónde se compró..."
            className="w-full rounded-xl border border-white/12 bg-[#0e0d14] pl-9 pr-3 py-2 text-xs text-white placeholder:text-white/35"
          />
        </div>
        <div className="flex items-center gap-1.5">
          {(
            [
              ["todos", "Todos"],
              ["con_stock", "Con stock"],
              ["agotados", "Agotados"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStockFilter(key)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium border transition ${
                stockFilter === key
                  ? "bg-[#c8c3f2] text-[#010103] border-[#c8c3f2]"
                  : "bg-white/5 text-[#9d98b4] border-white/10 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Lista de inventario */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-xs text-[#9d98b4] space-y-1">
          <Package className="w-6 h-6 mx-auto text-[#c8c3f2]/60" />
          <p>
            {items.length === 0
              ? 'Tu bodega está vacía. Usa "Registrar en bodega" para empezar tu inventario.'
              : "No hay materiales que coincidan con la búsqueda."}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => {
            const isEditing = editingId === item.id;
            const isBusy = busyId === item.id;
            const lineTotal = Math.round(
              item.quantityAvailable * item.unitCost
            );
            const outOfStock = item.quantityAvailable <= 0;

            return (
              <div
                key={item.id}
                className="rounded-2xl border border-white/10 bg-[#0e0d14] p-3.5 sm:p-4"
              >
                {!isEditing ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-white">
                          {item.name}
                        </span>
                        <span
                          className={`text-[11px] rounded-full border px-2.5 py-0.5 font-medium ${
                            outOfStock
                              ? "bg-rose-500/15 text-rose-300 border-rose-400/30"
                              : "bg-emerald-500/15 text-emerald-300 border-emerald-400/30"
                          }`}
                        >
                          {outOfStock
                            ? "Agotado (0)"
                            : `${item.quantityAvailable} ${item.unit} disp.`}
                        </span>
                        <span className="text-[11px] text-[#9d98b4]">
                          · {item.category}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#9d98b4]">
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
                        <p className="text-xs text-[#9d98b4]">{item.notes}</p>
                      )}
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                      <div className="text-left sm:text-right mr-1">
                        <p className="text-sm font-semibold text-white">
                          {formatMoney(item.unitCost)}{" "}
                          <span className="text-[11px] font-normal text-[#9d98b4]">
                            c/u
                          </span>
                        </p>
                        <p className="text-[11px] text-[#9d98b4]">
                          Stock: {formatMoney(lineTotal)}
                        </p>
                      </div>

                      <div className="inline-flex items-center rounded-xl border border-white/12 bg-black/40">
                        <button
                          type="button"
                          disabled={isBusy || outOfStock}
                          onClick={() => handleStepQty(item, -1)}
                          aria-label="Restar 1"
                          className="p-2 text-[#9d98b4] hover:text-white disabled:opacity-35"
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
                          className="p-2 text-[#9d98b4] hover:text-white"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        aria-label={`Editar ${item.name}`}
                        className="p-2 rounded-lg border border-white/10 text-[#9d98b4] hover:text-white hover:bg-white/5"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(item)}
                        aria-label={`Eliminar ${item.name}`}
                        className="p-2 rounded-lg border border-white/10 text-rose-300/80 hover:text-rose-200 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                    <div className="col-span-2 sm:col-span-3">
                      <label className="block text-[10px] text-[#9d98b4] mb-1">
                        Material
                      </label>
                      <input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-black/50 px-2.5 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-3">
                      <label className="block text-[10px] text-[#9d98b4] mb-1">
                        Categoría
                      </label>
                      <select
                        value={editCategory}
                        onChange={(e) =>
                          setEditCategory(e.target.value as MaterialCategory)
                        }
                        className="w-full rounded-lg border border-white/15 bg-black/70 px-2.5 py-2 text-xs text-white"
                      >
                        {MATERIAL_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#9d98b4] mb-1">
                        Disponible
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={editQty}
                        onChange={(e) => setEditQty(e.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-black/50 px-2.5 py-2 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#9d98b4] mb-1">
                        Unidad
                      </label>
                      <input
                        value={editUnit}
                        onChange={(e) => setEditUnit(e.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-black/50 px-2.5 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="col-span-1 sm:col-span-2">
                      <label className="block text-[10px] text-[#9d98b4] mb-1">
                        Costo unitario
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="100"
                        value={editUnitCost}
                        onChange={(e) => setEditUnitCost(e.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-black/50 px-2.5 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="col-span-1 sm:col-span-2">
                      <label className="block text-[10px] text-[#9d98b4] mb-1">
                        Última compra
                      </label>
                      <input
                        type="date"
                        value={editDate}
                        onChange={(e) => setEditDate(e.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-black/50 px-2.5 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-3">
                      <label className="block text-[10px] text-[#9d98b4] mb-1">
                        Dónde se compró
                      </label>
                      <input
                        value={editSupplier}
                        onChange={(e) => setEditSupplier(e.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-black/50 px-2.5 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-3">
                      <label className="block text-[10px] text-[#9d98b4] mb-1">
                        Notas
                      </label>
                      <input
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-black/50 px-2.5 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-6 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-white/12 px-3 py-1.5 text-xs text-[#9d98b4]"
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
          })}
        </div>
      )}
    </div>
  );
}
