export type WasteType = "falha_tecelagem" | "falha_corte" | "emenda";

export interface Machine {
  id: string;
  name: string;
  code: string;
  description: string;
  isActive: boolean;
}

export interface WasteRecord {
  id: string;
  machineId: string;
  wasteType: WasteType;
  quantity: number;
  bobinaNumero?: string | null;
  notes?: string | null;
  loggedAt: string;
  createdAt: string;
}

export interface WasteTypeMeta {
  id: WasteType;
  label: string;
  code: string;
  description: string;
  accentColor: "cyan" | "amber" | "rose";
}

export const WASTE_TYPES: Record<WasteType, WasteTypeMeta> = {
  falha_tecelagem: {
    id: "falha_tecelagem",
    label: "Falha de Tecelagem",
    code: "FT",
    description: "Desvios, repuxos e irregularidades na trama ou urdume",
    accentColor: "rose",
  },
  falha_corte: {
    id: "falha_corte",
    label: "Falha de Corte",
    code: "FC",
    description: "Inconformidade dimensional, rebarbas e desalinhamento",
    accentColor: "amber",
  },
  emenda: {
    id: "emenda",
    label: "Emenda",
    code: "EM",
    description: "Junções de bobina, descontinuidades e transições de tela",
    accentColor: "cyan",
  },
};

export const DEFAULT_MACHINES: Machine[] = [
  {
    id: "m1",
    name: "Máquina 01",
    code: "CB-01",
    description: "Corte de Big-Bag Automática CB-01",
    isActive: true,
  },
  {
    id: "m2",
    name: "Máquina 02",
    code: "CB-02",
    description: "Corte de Big-Bag Automática CB-02",
    isActive: true,
  },
  {
    id: "m3",
    name: "Máquina 03",
    code: "CB-03",
    description: "Corte de Big-Bag Automática CB-03",
    isActive: true,
  },
];
