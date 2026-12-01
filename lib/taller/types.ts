export type ProjectStatus = "en_curso" | "finalizado" | "plantilla";

export type MaterialStatus = "por_comprar" | "en_taller" | "comprado";

export const MATERIAL_CATEGORIES = [
  "Estructura",
  "Iluminación",
  "Modelado",
  "Pintura y Acabado",
  "Consumibles",
  "Empaque",
  "Transporte",
  "Otro",
] as const;

export type MaterialCategory = (typeof MATERIAL_CATEGORIES)[number];

export interface MaterialItem {
  id: string;
  projectId: string;
  name: string;
  category: MaterialCategory;
  quantityNeeded: number;
  unit: string;
  status: MaterialStatus;
  unitEstimatedCost: number;
  unitActualCost: number;
  estimatedCost: number;
  actualCost: number;
  supplier: string;
  inventoryItemId: string | null;
  notes: string;
  purchasedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: MaterialCategory;
  quantityAvailable: number;
  neededToBuy: number;
  unit: string;
  unitCost: number;
  supplier: string;
  lastPurchasedAt: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface PendingProjectMaterial extends MaterialItem {
  projectName: string;
}

export interface ProjectSummary {
  id: string;
  name: string;
  notes: string;
  status: ProjectStatus;
  targetBudget: number;
  estimatedHours: number;
  hourlyRate: number;
  profitMarginPct: number;
  startDate: string | null;
  targetEndDate: string | null;
  createdAt: string;
  updatedAt: string;
  totalItems: number;
  readyItems: number;
  pendingItems: number;
  totalEstimated: number;
  totalActual: number;
}

export interface ProjectWithMaterials extends ProjectSummary {
  materials: MaterialItem[];
}

export interface ChecklistSuggestion {
  name: string;
  category: MaterialCategory;
  unit: string;
  notes: string;
}

export const FORGOTTEN_MATERIAL_SUGGESTIONS: ChecklistSuggestion[] = [
  {
    name: "Silicona caliente / pegante",
    category: "Consumibles",
    unit: "barras",
    notes: "Prorrateo o barras usadas en el montaje",
  },
  {
    name: "Barniz o sellador protector",
    category: "Pintura y Acabado",
    unit: "porción",
    notes: "Fracción estimada del frasco",
  },
  {
    name: "Pinturas acrílicas / pigmentos",
    category: "Pintura y Acabado",
    unit: "porción",
    notes: "Colores y detalles finales",
  },
  {
    name: "Alambre / palillos de soporte",
    category: "Estructura",
    unit: "und",
    notes: "Estructura interna de figuras",
  },
  {
    name: "Base decorativa (arena, musgo, nieve)",
    category: "Consumibles",
    unit: "porción",
    notes: "Relleno o piso de la escena",
  },
  {
    name: "Papel seda / relleno de caja",
    category: "Empaque",
    unit: "pliego",
    notes: "Protección para entrega",
  },
  {
    name: "Tarjeta / etiqueta de marca",
    category: "Empaque",
    unit: "und",
    notes: "Presentación final",
  },
  {
    name: "Domicilio / transporte de materiales",
    category: "Transporte",
    unit: "viaje",
    notes: "Envíos o pasajes de compra",
  },
];
