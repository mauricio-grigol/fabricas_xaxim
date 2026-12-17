import { FactoryId, FactorySectorSpec, FactoryUnitSpec, SectorId } from "@/types/pcp";

/**
 * Catalogo central da hierarquia Fabrica -> Planta Baixa -> Setores.
 * Arquitetura orientada a dados para permitir que novas plantas baixas e setores
 * sejam plugados sem duplicacao de telas ou perda de performance 3D.
 */
export const FACTORY_UNITS_CATALOG: FactoryUnitSpec[] = [
  {
    id: "f1",
    code: "FÁBRICA 1",
    name: "Fábrica 1",
    shortLabel: "Extrusão & Tecelagem",
    status: "operacional",
    summary: "Fiação/Extrusão de ráfia (expansão) e Tecelagem Big Bag em operação.",
    accentHex: "#0284c7",
    position3D: [-134, 0, 96],
    size3D: [98, 22, 50],
    rotationY: -0.54,
    silhouetteStyle: "f1_matriz_complex",
    dimensionsLabel: "Unidade 01 • Matriz BR-282",
  },
  {
    id: "f2",
    code: "FÁBRICA 2",
    name: "Fábrica 2",
    shortLabel: "Corte BB & Laminação",
    status: "operacional",
    summary: "Corte Big-Bag automatizado (CB-01..03) e área reservada de Laminação.",
    accentHex: "#059669",
    position3D: [-34, 0, -68],
    size3D: [142, 20, 72],
    rotationY: -0.61,
    silhouetteStyle: "f2_twin_sacaria",
    dimensionsLabel: "Unidade 02 • Quadra Central (R. Curitiba)",
  },
  {
    id: "f3",
    code: "FÁBRICA 3",
    name: "Fábrica 3",
    shortLabel: "Unidade Vazia (Expansão)",
    status: "vazia",
    summary: "Unidade ainda vazia • área preparada para futura implantação de linhas.",
    accentHex: "#64748b",
    position3D: [82, 0, -142],
    size3D: [118, 18, 72],
    rotationY: -0.61,
    silhouetteStyle: "f3_expansion_hall",
    dimensionsLabel: "Unidade 03 • Quadra Norte (Acima R. Curitiba)",
  },
];

export const FACTORY_SECTORS_CATALOG: FactorySectorSpec[] = [
  // FABRICA 1: Extrusao (8 linhas com placas 1-8, tablet e paradas) + Tecelagem Big Bag (operacional)
  {
    id: "extrusao",
    factoryId: "f1",
    name: "Setor de Extrusão",
    shortName: "Extrusão",
    status: "operacional",
    description:
      "8 linhas de extrusão de fitas de ráfia PP (placas 1 a 8), Modo Tablet com cronômetro por motivo de parada, instrução de segurança e dashboard ao vivo.",
    machinesLabel: "Extrusoras 1 a 8 • Modo Tablet e Paradas Ativo",
    accentColor: "amber",
    floorplanRect: { x: 55, y: 70, width: 410, height: 375 },
    supports3dMachines: true,
  },
  {
    id: "tecelagem",
    factoryId: "f1",
    name: "Tecelagem Big Bag",
    shortName: "Tecelagem Big Bag",
    status: "operacional",
    description:
      "Monitoramento em tempo real dos teares, bobinas tecidas no DW, desbobinamento 3D e histórico de defeitos.",
    machinesLabel: "Teares Circulares • Rastreio DW Ativo",
    accentColor: "sky",
    floorplanRect: { x: 525, y: 70, width: 420, height: 375 },
    routeTvSector: "tecelagem",
    supports3dMachines: false,
  },

  // FABRICA 2: Corte BB (operacional) + Laminacao (vaga reservada para expansao)
  {
    id: "corte",
    factoryId: "f2",
    name: "Setor de Corte BB",
    shortName: "Corte BB",
    status: "operacional",
    description:
      "Dashboard executivo de OPs, balanço fechado de massa (DW x Sobras x Paletes), erro (±5%) e galpão 3D CB-01..03.",
    machinesLabel: "CB-01, CB-02, CB-03 + Baias Futuras",
    accentColor: "emerald",
    floorplanRect: { x: 55, y: 70, width: 515, height: 375 },
    routeTvSector: "corte",
    supports3dMachines: true,
  },
  {
    id: "laminacao",
    factoryId: "f2",
    name: "Setor de Laminação",
    shortName: "Laminação",
    status: "em_expansao",
    description:
      "Vaga sinalizando futura expansão do setor de Laminação (controle de filme, aderência, consumo DW e modelo 3D).",
    machinesLabel: "Laminadoras • Vaga de Expansão",
    accentColor: "violet",
    floorplanRect: { x: 615, y: 70, width: 330, height: 375 },
    routeTvSector: "laminacao",
    supports3dMachines: false,
  },
];

export function getFactoryById(id: string | null | undefined): FactoryUnitSpec | null {
  if (!id) return null;
  return FACTORY_UNITS_CATALOG.find((f) => f.id === id) || null;
}

export function getSectorById(id: string | null | undefined): FactorySectorSpec | null {
  if (!id) return null;
  return FACTORY_SECTORS_CATALOG.find((s) => s.id === id) || null;
}

export function getSectorsForFactory(factoryId: FactoryId): FactorySectorSpec[] {
  return FACTORY_SECTORS_CATALOG.filter((s) => s.factoryId === factoryId);
}

export function resolveDefaultSectorForFactory(factoryId: FactoryId): SectorId | null {
  const sectors = getSectorsForFactory(factoryId);
  return sectors.find((s) => s.status === "operacional")?.id ?? sectors[0]?.id ?? null;
}
