import { MaterialStatus, ProjectStatus } from "./types";

const copFormatter = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

export function formatMoney(amount: number): string {
  return copFormatter.format(Math.round(Number.isFinite(amount) ? amount : 0));
}

export function computeLaborCost(hours: number, hourlyRate: number): number {
  const h = Math.max(0, Number.isFinite(hours) ? hours : 0);
  const r = Math.max(0, Number.isFinite(hourlyRate) ? hourlyRate : 0);
  return Math.round(h * r);
}

export function computeProjectPricing(
  materialsCost: number,
  hours: number,
  hourlyRate: number,
  marginPct: number
): {
  laborCost: number;
  baseCost: number;
  marginAmount: number;
  suggestedTotal: number;
} {
  const mats = Math.max(0, Number.isFinite(materialsCost) ? materialsCost : 0);
  const laborCost = computeLaborCost(hours, hourlyRate);
  const baseCost = Math.round(mats + laborCost);
  const pct = Math.max(0, Number.isFinite(marginPct) ? marginPct : 0);
  const marginAmount = Math.round(baseCost * (pct / 100));
  return {
    laborCost,
    baseCost,
    marginAmount,
    suggestedTotal: baseCost + marginAmount,
  };
}

export const HOURLY_RATE_PRESETS = [
  { label: "Inicial", rate: 10000 },
  { label: "Intermedio", rate: 15000 },
  { label: "Avanzado", rate: 22000 },
] as const;

export const MARGIN_PRESETS = [10, 15, 20, 25] as const;

export const PROJECT_STATUS_META: Record<
  ProjectStatus,
  { label: string; badgeClass: string }
> = {
  en_curso: {
    label: "En curso",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-400/30",
  },
  finalizado: {
    label: "Terminado",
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
