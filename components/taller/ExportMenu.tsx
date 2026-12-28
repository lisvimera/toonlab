"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Download, FileSpreadsheet, HardDriveDownload } from "lucide-react";

const EXPORT_OPTIONS = [
  {
    href: "/api/taller/export?format=csv",
    label: "Proyectos (CSV / Excel)",
    description: "Tabla de proyectos y materiales",
    icon: FileSpreadsheet,
  },
  {
    href: "/api/taller/export?format=inventory-csv",
    label: "Bodega (CSV / Excel)",
    description: "Inventario y compras pendientes",
    icon: FileSpreadsheet,
  },
  {
    href: "/api/taller/export?format=json",
    label: "Respaldo completo (JSON)",
    description: "Copia de seguridad total",
    icon: HardDriveDownload,
  },
] as const;

export function ExportMenu() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        title="Exportar datos o descargar respaldo"
        className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-2.5 sm:px-3 py-1.5 text-xs text-white hover:bg-white/10 transition"
      >
        <Download className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Exportar</span>
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-60 rounded-xl border border-white/15 bg-[#161822] p-1.5 shadow-2xl z-30"
        >
          {EXPORT_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            return (
              <a
                key={opt.href}
                href={opt.href}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-start gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-white/10 transition"
              >
                <Icon className="w-4 h-4 text-[#c8c3f2] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-medium text-white">
                    {opt.label}
                  </div>
                  <div className="text-[11px] text-[#b5b2c9]">
                    {opt.description}
                  </div>
                </div>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
