import { WasteRecord } from "@/types/waste";

export type OpStatus = "aguardando" | "em_producao" | "concluida";

export type PcpReplaceScope = "same_day" | "merge" | "all";

export type TecidoTipo = "TUBULAR" | "PLANO";

export type MachineFamily = "cb" | "maq_auto" | "carrossel" | "flap" | "cv";

export type DangerIconType =
  | "eletrico"
  | "quente"
  | "convergencia"
  | "enrosco"
  | "esmagamento"
  | "queda"
  | "carga"
  | "info"
  | "pneumatico";

export interface OrdemProducao {
  id: string;
  machineId: string;
  machineCode: string;
  dataProgramacao: string;
  ordemSequencial: number;
  numeroOp: string;
  dataEnvio: string | null;
  fabrica: string | null;
  cliente: string | null;
  codigoComponente: string | null;
  componenteRaw: string;
  impressao: string | null;
  codigoTecido: string | null;
  tecidoDescricao: string | null;
  codigoLiberado: string | null;
  observacao: string | null;
  comprimentoCm: number | null;
  larguraCm: number | null;
  gramaturaGm2: number | null;
  tipoTecido: TecidoTipo | null;
  pesoTeoricoUnitarioG: number | null;
  pesoTeoricoTotalKg: number | null;
  quantidadeProgramada: number;
  quantidadeCortada: number;
  pesoRealPaletesKg?: number | null;
  totalPaletesPesados?: number;
  paletesFonte?: "dw" | "simulacao_local" | null;
  statusOp: OpStatus;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BobinaSaldoSobra {
  bobinaNumero: string;
  pesoOriginalDwKg: number | null;
  metrosOriginalDw: number | null;
  pesoSaldoRealKg: number;
  metrosSaldoEstimado: number | null;
  ultimaOpId: string;
  updatedAt: string;
}

export interface OpBobinaCortada {
  id: string;
  opId: string;
  machineId: string;
  bobinaNumero: string;
  quantidadePecasCortadas: number;
  falhaTecelagem: number;
  falhaCorte: number;
  emenda: number;
  pesoUnitarioG: number | null;
  pesoTeoricoBoasKg: number | null;
  pesoTeoricoResiduoKg: number | null;
  pesoTeoricoTotalKg: number | null;
  pesoRealBobinaKg: number | null;
  metrosBobinaDw: number | null;
  codigoTearDw: string | null;
  diferencaPesoKg: number | null;
  capacidadePecasBobina?: number | null;
  metrosConsumidos?: number | null;
  metrosSobraEsperada?: number | null;
  pesoSobraEsperadaKg?: number | null;
  teveSobra?: boolean;
  pesoRealDevolucaoKg?: number | null;
  pesoRealConsumidoKg?: number | null;
  pesoRealLiquidoPecasKg?: number | null;
  erroPesoBobinaKg?: number | null;
  erroPesoBobinaPct?: number | null;
  loggedAt: string;
}

export interface ParsedPcpOpRow {
  machineId: string;
  machineCode: string;
  sheetName: string;
  rowNumber: number;
  dataProgramacao: string;
  ordemSequencial: number;
  numeroOp: string;
  dataEnvio: string | null;
  fabrica: string | null;
  cliente: string | null;
  codigoComponente: string | null;
  componenteRaw: string;
  impressao: string | null;
  codigoTecido: string | null;
  tecidoDescricao: string | null;
  codigoLiberado: string | null;
  observacao: string | null;
  comprimentoCm: number | null;
  larguraCm: number | null;
  gramaturaGm2: number | null;
  tipoTecido: TecidoTipo | null;
  pesoTeoricoUnitarioG: number | null;
  pesoTeoricoTotalKg: number | null;
  quantidadeProgramada: number;
  initialStatus: OpStatus;
  warnings: string[];
}

export interface PcpParseResult {
  fileName: string;
  parsedAt: string;
  programDate: string;
  detectedFileDate: string | null;
  sheetsProcessed: string[];
  rows: ParsedPcpOpRow[];
  countsByMachine: Record<string, number>;
  warnings: string[];
}

export interface PcpStateSnapshot {
  ops: OrdemProducao[];
  bobinaCuts: OpBobinaCortada[];
  bobinaSaldos?: Record<string, BobinaSaldoSobra>;
  localWasteRecords: WasteRecord[];
  lastPublishedAt: string | null;
  lastPublishedProgramDate?: string | null;
  sourceFileName: string | null;
  storageMode: "supabase" | "local_api";
}

export interface MachineBaySpec {
  id: string;
  code: string;
  label: string;
  family: MachineFamily;
  sectorName: string;
  sheetName: string;
  isAvailable: boolean;
  position: [number, number, number];
  accentHex: string;
}

export interface ZoneBoxOrCyl {
  c: [number, number, number];
  t: [number, number, number] | number;
  cil?: number;
  cilX?: number;
  contorno?: boolean;
  bailarino?: boolean;
  noPalete?: boolean;
  naPilha?: boolean;
  sobPalete?: boolean;
}

export interface SafetyDangerPoint {
  id: string;
  titulo: string;
  nivel: "alto" | "medio";
  icone: DangerIconType;
  risco: string;
  efeito: string;
  medida: string;
  protecao: string;
  fotos: number[];
  ancora: [number, number, number];
  zona: ZoneBoxOrCyl[];
}

export interface EmergencyStopPoint {
  nome: string;
  pos: [number, number, number];
}

export interface IhmScreenLine {
  label: string;
  value: string | ((pilha: number, pilhaMax: number) => string | number);
}

export interface IhmScreenSpec {
  titulo: string;
  botoes?: string[];
  linhas?: IhmScreenLine[];
}

export type FactoryId = "f1" | "f2" | "f3";

export type SectorId = "tecelagem" | "extrusao" | "corte" | "laminacao";

export type SectorOperationalStatus = "operacional" | "em_expansao";

export interface FactorySectorSpec {
  id: SectorId;
  factoryId: FactoryId;
  name: string;
  shortName: string;
  status: SectorOperationalStatus;
  description: string;
  machinesLabel: string;
  accentColor: "sky" | "emerald" | "amber" | "violet";
  /** Posicao normalizada na planta baixa SVG (viewBox 0 0 1000 520) */
  floorplanRect: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  routeTvSector?: "tecelagem" | "corte" | "laminacao";
  supports3dMachines?: boolean;
}

export interface FactoryUnitSpec {
  id: FactoryId;
  code: string;
  name: string;
  shortLabel: string;
  status: "operacional" | "vazia";
  summary: string;
  accentHex: string;
  position3D: [number, number, number];
  size3D: [number, number, number];
  rotationY?: number;
  silhouetteStyle?: "f1_matriz_complex" | "f2_twin_sacaria" | "f3_expansion_hall";
  dimensionsLabel: string;
}

export interface ItStepSpec {
  id: string;
  item: string;
  titulo: string;
  texto: string[];
  tela?: IhmScreenSpec;
  alerta?: string;
  ancora: [number, number, number];
  zona: ZoneBoxOrCyl[];
  extra?: "recuo" | "cadarco" | "gancho" | "cotaSensor" | "cotaPeca";
  fotosReais: [string, string][];
}

export interface CameraTourStop {
  titulo: string;
  pontos: string[];
  alvo: [number, number, number];
  off: [number, number, number];
  pausa: number;
  emergencia?: boolean;
  seguirTecido?: boolean;
}
