"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Download,
  FolderKanban,
  Loader2,
  LogOut,
  Package,
  Plus,
} from "lucide-react";
import {
  InventoryItem,
  PendingProjectMaterial,
  ProjectStatus,
  ProjectSummary,
  ProjectWithMaterials,
} from "@/lib/taller/types";
import {
  computeProjectPricing,
  formatMoney,
  PROJECT_STATUS_META,
} from "@/lib/taller/format";
import { TallerLogin } from "./TallerLogin";
import { ProjectDetail } from "./ProjectDetail";
import { BodegaView } from "./BodegaView";

interface AuthState {
  loading: boolean;
  authenticated: boolean;
  authConfigured: boolean;
  dbConfigured: boolean;
}

export function TallerApp() {
  const [auth, setAuth] = useState<AuthState>({
    loading: true,
    authenticated: false,
    authConfigured: true,
    dbConfigured: true,
  });

  const [activeTab, setActiveTab] = useState<"proyectos" | "bodega">(
    "proyectos"
  );
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [pendingProjectMaterials, setPendingProjectMaterials] = useState<
    PendingProjectMaterial[]
  >([]);
  const [activeProject, setActiveProject] =
    useState<ProjectWithMaterials | null>(null);
  const [statusFilter, setStatusFilter] = useState<"todos" | ProjectStatus>(
    "todos"
  );
  const [statusBusyId, setStatusBusyId] = useState<string | null>(null);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modal crear / clonar proyecto
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [newStatus, setNewStatus] = useState<ProjectStatus>("en_curso");
  const [newBudget, setNewBudget] = useState("");
  const [newHours, setNewHours] = useState("");
  const [newHourlyRate, setNewHourlyRate] = useState("10000");
  const [newMarginPct, setNewMarginPct] = useState("20");
  const [newTargetEndDate, setNewTargetEndDate] = useState(() =>
    new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10)
  );
  const [cloneFromId, setCloneFromId] = useState<string>("");
  const [creating, setCreating] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoadingProjects(true);
    setError(null);
    try {
      const res = await fetch("/api/taller/projects", { cache: "no-store" });
      if (res.status === 401) {
        setAuth((prev) => ({ ...prev, authenticated: false }));
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudieron cargar.");
      setProjects(data.projects ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cargando datos.");
    } finally {
      setLoadingProjects(false);
    }
  }, []);

  const loadInventory = useCallback(async () => {
    try {
      const res = await fetch("/api/taller/inventory", { cache: "no-store" });
      if (res.status === 401) {
        setAuth((prev) => ({ ...prev, authenticated: false }));
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error cargando bodega.");
      setInventory(data.items ?? []);
      setPendingProjectMaterials(data.pendingProjectMaterials ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cargando bodega.");
    }
  }, []);

  const loadProjectDetail = useCallback(async (id: string) => {
    setLoadingProjects(true);
    setError(null);
    try {
      const res = await fetch(`/api/taller/projects/${id}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        setAuth((prev) => ({ ...prev, authenticated: false }));
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Proyecto no encontrado.");
      setActiveProject(data.project);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cargando detalle.");
    } finally {
      setLoadingProjects(false);
    }
  }, []);

  const checkSession = useCallback(async () => {
    try {
      const res = await fetch("/api/taller/auth", { cache: "no-store" });
      const data = await res.json();
      setAuth({
        loading: false,
        authenticated: Boolean(data.authenticated),
        authConfigured: Boolean(data.authConfigured),
        dbConfigured: Boolean(data.dbConfigured),
      });
      if (data.authenticated) {
        await Promise.all([loadProjects(), loadInventory()]);
      }
    } catch {
      setAuth({
        loading: false,
        authenticated: false,
        authConfigured: false,
        dbConfigured: false,
      });
    }
  }, [loadProjects, loadInventory]);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  const handleLogout = async () => {
    await fetch("/api/taller/auth", { method: "DELETE" });
    setActiveProject(null);
    setProjects([]);
    setInventory([]);
    setPendingProjectMaterials([]);
    setAuth((prev) => ({ ...prev, authenticated: false }));
  };

  const openCloneModal = (source: ProjectSummary) => {
    setActiveTab("proyectos");
    setCloneFromId(source.id);
    setNewName(`${source.name} (Copia)`);
    setNewNotes(source.notes);
    setNewStatus("en_curso");
    setNewBudget(source.targetBudget > 0 ? String(source.targetBudget) : "");
    setNewHours(source.estimatedHours > 0 ? String(source.estimatedHours) : "");
    setNewHourlyRate(String(source.hourlyRate || 10000));
    setNewMarginPct(String(source.profitMarginPct ?? 20));
    setActiveProject(null);
    setShowCreateForm(true);
  };

  const handleQuickToggleStatus = async (proj: ProjectSummary) => {
    const nextStatus: ProjectStatus =
      proj.status === "finalizado" ? "en_curso" : "finalizado";
    setStatusBusyId(proj.id);
    setError(null);
    try {
      const res = await fetch(`/api/taller/projects/${proj.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo cambiar estado.");
      await Promise.all([loadProjects(), loadInventory()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cambiando estado.");
    } finally {
      setStatusBusyId(null);
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newName.trim().length < 2) return;
    setCreating(true);
    setError(null);

    try {
      const res = await fetch("/api/taller/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          notes: newNotes,
          status: newStatus,
          targetBudget: Number(newBudget || 0),
          estimatedHours: Number(newHours || 0),
          hourlyRate: Number(newHourlyRate || 10000),
          profitMarginPct: Number(newMarginPct || 0),
          targetEndDate: newTargetEndDate || null,
          cloneFromId: cloneFromId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo crear.");

      setShowCreateForm(false);
      setNewName("");
      setNewNotes("");
      setNewBudget("");
      setNewHours("");
      setNewHourlyRate("10000");
      setNewMarginPct("20");
      setNewTargetEndDate(
        new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10)
      );
      setCloneFromId("");
      setActiveProject(data.project);
      await loadProjects();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al crear.");
    } finally {
      setCreating(false);
    }
  };

  if (auth.loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#181a24] text-[#b5b2c9]">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  if (!auth.authenticated) {
    return (
      <TallerLogin
        authConfigured={auth.authConfigured}
        dbConfigured={auth.dbConfigured}
        onSuccess={() => {
          void checkSession();
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#181a24] text-[#f4f4f8] pb-14">
      <header className="sticky top-0 z-20">
        {/* Barra superior negra con LNA centrado igual a la portada */}
        <div className="bg-black border-b border-white/10">
          <div className="max-w-4xl mx-auto px-4 h-[56px] sm:h-[68px] grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <div className="min-w-0 flex items-center">
              <span className="hidden sm:inline-block text-xs font-medium tracking-wide text-[#b5b2c9] truncate">
                Central de Materiales
              </span>
            </div>

            <div className="flex items-center justify-center">
              <svg
                viewBox="0 0 260 90"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                role="img"
                aria-label="LNA Artes Plásticas"
                className="w-[104px] sm:w-[128px] h-auto"
              >
                <text
                  x="130"
                  y="61"
                  textAnchor="middle"
                  fill="white"
                  fontFamily="Arial, sans-serif"
                  fontWeight="700"
                  fontSize="64"
                  letterSpacing="-3"
                >
                  LNA
                </text>
                <text
                  x="130"
                  y="83"
                  textAnchor="middle"
                  fill="#b9bbc6"
                  fontFamily="Arial, sans-serif"
                  fontSize="9"
                  letterSpacing="3"
                >
                  ARTES PLÁSTICAS
                </text>
              </svg>
            </div>

            <div className="flex items-center justify-end gap-1.5 sm:gap-2">
              <a
                href="/api/taller/export?format=csv"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white hover:bg-white/10"
              >
                <Download className="w-3.5 h-3.5" />
                CSV
              </a>
              <a
                href="/api/taller/export?format=json"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-2.5 sm:px-3 py-1.5 text-xs text-white hover:bg-white/10"
                title="Descargar respaldo completo"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Respaldo</span>
              </a>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-[#b5b2c9] hover:text-white"
                title="Cerrar sesión"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Sub-barra de navegación Proyectos / Bodega */}
        <div className="border-b border-white/14 bg-[#181a24]/95 backdrop-blur-md">
          <div className="max-w-4xl mx-auto px-4 py-2.5 flex items-center justify-between gap-2">
            <div className="flex flex-1 sm:flex-none gap-2">
              <button
                type="button"
                onClick={() => setActiveTab("proyectos")}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold border transition ${
                  activeTab === "proyectos"
                    ? "bg-[#c8c3f2] text-[#010103] border-[#c8c3f2]"
                    : "bg-white/5 text-[#b5b2c9] border-white/14 hover:text-white"
                }`}
              >
                <FolderKanban className="w-3.5 h-3.5" />
                Proyectos ({projects.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("bodega");
                  void loadInventory();
                }}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold border transition ${
                  activeTab === "bodega"
                    ? "bg-[#c8c3f2] text-[#010103] border-[#c8c3f2]"
                    : "bg-white/5 text-[#b5b2c9] border-white/14 hover:text-white"
                }`}
              >
                <Package className="w-3.5 h-3.5" />
                Bodega ({inventory.length})
              </button>
            </div>
            <span className="sm:hidden text-[11px] font-medium text-[#b5b2c9] shrink-0">
              Central de Materiales
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-5 space-y-5">
        {error && (
          <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {activeTab === "bodega" ? (
          <BodegaView
            items={inventory}
            pendingProjectMaterials={pendingProjectMaterials}
            onReload={async () => {
              await Promise.all([loadInventory(), loadProjects()]);
            }}
            onOpenProject={(projectId) => {
              setActiveTab("proyectos");
              void loadProjectDetail(projectId);
            }}
          />
        ) : activeProject ? (
          <ProjectDetail
            project={activeProject}
            inventory={inventory}
            onBack={() => {
              setActiveProject(null);
              void loadProjects();
            }}
            onReload={async () => {
              await Promise.all([
                loadProjectDetail(activeProject.id),
                loadProjects(),
                loadInventory(),
              ]);
            }}
            onClone={(p) => openCloneModal(p)}
            onDeleted={() => {
              setActiveProject(null);
              void loadProjects();
            }}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Proyectos de manualidades
                </h2>
                <p className="text-xs text-[#b5b2c9]">
                  Planifica los materiales necesarios antes de comprar y usa
                  proyectos pasados como plantilla.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setCloneFromId("");
                  setNewName("");
                  setNewNotes("");
                  setNewBudget("");
                  setNewHours("");
                  setNewHourlyRate("10000");
                  setNewMarginPct("20");
                  setShowCreateForm((v) => !v);
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#c8c3f2] px-4 py-2.5 text-xs font-semibold text-[#010103] hover:bg-[#d8d4f7]"
              >
                <Plus className="w-4 h-4" />
                Nuevo proyecto
              </button>
            </div>

            {showCreateForm && (
              <form
                onSubmit={handleCreateProject}
                className="rounded-2xl border border-[#c8c3f2]/30 bg-[#222533] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-[#b5b2c9] mb-1">
                    Nombre del proyecto *
                  </label>
                  <input
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Ej. Cúpula pareja gatos, diorama escritorio..."
                    required
                    className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2.5 text-sm text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-[#b5b2c9] mb-1">
                    Copiar materiales desde (plantilla)
                  </label>
                  <select
                    value={cloneFromId}
                    onChange={(e) => setCloneFromId(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2.5 text-sm text-white"
                  >
                    <option value="">Proyecto en blanco</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.totalItems} materiales)
                      </option>
                    ))}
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
                    value={newBudget}
                    onChange={(e) => setNewBudget(e.target.value)}
                    placeholder="Ej. 50000"
                    className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2.5 text-sm text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-[#b5b2c9] mb-1">
                    Tipo / Estado
                  </label>
                  <select
                    value={newStatus}
                    onChange={(e) =>
                      setNewStatus(e.target.value as ProjectStatus)
                    }
                    className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2.5 text-sm text-white"
                  >
                    <option value="en_curso">En curso</option>
                    <option value="finalizado">Terminado</option>
                    <option value="plantilla">Guardar solo como plantilla</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-[#b5b2c9] mb-1">
                    Horas estimadas de trabajo
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={newHours}
                    onChange={(e) => setNewHours(e.target.value)}
                    placeholder="Ej. 20"
                    className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2.5 text-sm text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-[#b5b2c9] mb-1">
                    Valor por hora mano de obra (COP)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    value={newHourlyRate}
                    onChange={(e) => setNewHourlyRate(e.target.value)}
                    placeholder="Ej. 10000"
                    className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2.5 text-sm text-white"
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
                    value={newMarginPct}
                    onChange={(e) => setNewMarginPct(e.target.value)}
                    placeholder="Ej. 20"
                    className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2.5 text-sm text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-[#b5b2c9] mb-1">
                    Fecha de entrega
                  </label>
                  <input
                    type="date"
                    value={newTargetEndDate}
                    onChange={(e) => setNewTargetEndDate(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2.5 text-sm text-white"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-[#b5b2c9] mb-1">
                    Notas o medidas clave
                  </label>
                  <textarea
                    rows={2}
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    placeholder="Detalles para recordar en futuros proyectos"
                    className="w-full rounded-xl border border-white/15 bg-[#151721] px-3 py-2 text-sm text-white"
                  />
                </div>

                <div className="sm:col-span-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateForm(false)}
                    className="rounded-xl border border-white/12 px-3.5 py-2 text-xs text-[#b5b2c9]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={creating}
                    className="rounded-xl bg-[#c8c3f2] text-[#010103] font-semibold px-4 py-2 text-xs flex items-center gap-1.5"
                  >
                    {creating && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    Crear proyecto
                  </button>
                </div>
              </form>
            )}

            {/* Filtros por estado de proyecto */}
            {projects.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ["todos", `Todos (${projects.length})`],
                    [
                      "en_curso",
                      `En curso (${projects.filter((p) => p.status === "en_curso").length})`,
                    ],
                    [
                      "finalizado",
                      `Terminados (${projects.filter((p) => p.status === "finalizado").length})`,
                    ],
                    [
                      "plantilla",
                      `Plantillas (${projects.filter((p) => p.status === "plantilla").length})`,
                    ],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatusFilter(key)}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium border transition ${
                      statusFilter === key
                        ? "bg-[#c8c3f2] text-[#010103] border-[#c8c3f2]"
                        : "bg-white/5 text-[#b5b2c9] border-white/14 hover:text-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {loadingProjects && projects.length === 0 ? (
              <div className="py-12 flex justify-center text-[#b5b2c9]">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            ) : projects.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-xs text-[#b5b2c9]">
                Aún no tienes proyectos. Crea el primero con el botón superior.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {projects
                  .filter((p) =>
                    statusFilter === "todos" ? true : p.status === statusFilter
                  )
                  .map((proj) => {
                  const meta = PROJECT_STATUS_META[proj.status];
                  const matPct =
                    proj.totalItems > 0
                      ? Math.round((proj.readyItems / proj.totalItems) * 100)
                      : 0;
                  const overBudget =
                    proj.targetBudget > 0 &&
                    proj.totalActual > proj.targetBudget;

                  const pricing = computeProjectPricing(
                    proj.totalActual,
                    proj.estimatedHours,
                    proj.hourlyRate,
                    proj.profitMarginPct
                  );

                  return (
                    <div
                      key={proj.id}
                      className="rounded-2xl border border-white/12 bg-[#222533] p-4 flex flex-col justify-between gap-4 hover:border-white/25 transition"
                    >
                      <button
                        type="button"
                        onClick={() => void loadProjectDetail(proj.id)}
                        className="text-left space-y-2.5 w-full"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-semibold text-white">
                            {proj.name}
                          </h3>
                          <span
                            className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border shrink-0 ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                        </div>

                        {proj.notes && (
                          <p className="text-xs text-[#b5b2c9] line-clamp-2">
                            {proj.notes}
                          </p>
                        )}

                        <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                          <div className="rounded-xl bg-[#161822] border border-white/12 p-2.5">
                            <p className="text-[10px] text-[#b5b2c9]">
                              Materiales listos
                            </p>
                            <p className="font-semibold text-white mt-0.5">
                              {proj.readyItems} / {proj.totalItems} ({matPct}%)
                            </p>
                            <p className="text-[10px] text-[#b5b2c9] mt-0.5">
                              M.O.: {formatMoney(pricing.laborCost)} · +
                              {proj.profitMarginPct}%
                            </p>
                          </div>
                          <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/30 p-2.5 flex flex-col justify-center">
                            <p className="text-[10px] font-medium text-emerald-200/80">
                              Total proyecto
                            </p>
                            <p
                              className={`text-base font-bold mt-0.5 ${
                                overBudget ? "text-rose-300" : "text-emerald-300"
                              }`}
                            >
                              {formatMoney(pricing.suggestedTotal)}
                            </p>
                            <p className="text-[10px] text-emerald-100/60">
                              Estimado
                            </p>
                          </div>
                        </div>
                      </button>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/12 pt-3 text-xs">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            disabled={statusBusyId === proj.id}
                            onClick={() => void handleQuickToggleStatus(proj)}
                            className={`inline-flex items-center gap-1 font-medium transition ${
                              proj.status === "finalizado"
                                ? "text-amber-300 hover:text-amber-200"
                                : "text-sky-300 hover:text-sky-200"
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {statusBusyId === proj.id
                              ? "..."
                              : proj.status === "finalizado"
                                ? "Reabrir"
                                : "Marcar terminado"}
                          </button>
                          <button
                            type="button"
                            onClick={() => openCloneModal(proj)}
                            className="inline-flex items-center gap-1 text-[#c8c3f2] hover:underline"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            Plantilla
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => void loadProjectDetail(proj.id)}
                          className="text-white font-medium hover:text-[#c8c3f2]"
                        >
                          Abrir lista →
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="sm:hidden flex justify-center pt-2">
              <a
                href="/api/taller/export?format=csv"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-4 py-2 text-xs text-[#b5b2c9]"
              >
                <Download className="w-3.5 h-3.5" />
                Exportar tabla Excel (CSV)
              </a>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
