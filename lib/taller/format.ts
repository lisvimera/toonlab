import { MaterialStatus, ProjectStatus } from "./types";

const copFormatter = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

export function formatMoney(amount: number): string {
  return copFormatter.format(Math.round(Number.isFinite(amount) ? amount : 0));
}

export const PROJECT_STATUS_META: Record<
  ProjectStatus,
  { label: string; badgeClass: string }
> = {
  en_curso: {
    label: "En curso",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-400/30",
  },
  finalizado: {
    label: "Finalizado",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
  },
  plantilla: {
    label: "Plantilla",
    badgeClass: "bg-[#c8c3f2]/15 text-[#c8c3f2] border-[#c8c3f2]/35",
  },
};

export const MATERIAL_STATUS_META: Record<
  MaterialStatus,
  { label: string; badgeClass: string }
> = {
  por_comprar: {
    label: "Por comprar",
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-400/30",
  },
  en_taller: {
    label: "En taller",
    badgeClass: "bg-[#c8c3f2]/15 text-[#c8c3f2] border-[#c8c3f2]/35",
  },
  comprado: {
    label: "Comprado",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
  },
};
