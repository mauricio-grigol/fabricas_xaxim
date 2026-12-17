export type ExtrusoraId =
  | "ext-01"
  | "ext-02"
  | "ext-03"
  | "ext-04"
  | "ext-05"
  | "ext-06"
  | "ext-07"
  | "ext-08";

export interface ExtrusoraMachineSpec {
  id: ExtrusoraId;
  numero: number;
  code: string;
  label: string;
  shortLabel: string;
  bayZMeters: number;
  accentHex: string;
}

export type ExtrusaoStopCategory =
  | "manutencao"
  | "processo"
  | "setup"
  | "material"
  | "energia"
  | "operacional";

export interface ExtrusaoStopReasonSpec {
  id: string;
  code: number;
  label: string;
  category: ExtrusaoStopCategory;
  categoryLabel: string;
}

export interface ExtrusaoActiveStoppage {
  id: string;
  machineId: ExtrusoraId;
  machineNumber: number;
  machineCode: string;
  reasonId: string;
  reasonLabel: string;
  category: ExtrusaoStopCategory;
  startedAt: string;
}

export interface ExtrusaoStoppageRecord {
  id: string;
  machineId: ExtrusoraId;
  machineNumber: number;
  machineCode: string;
  reasonId: string;
  reasonLabel: string;
  category: ExtrusaoStopCategory;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
  programDate: string;
}

export interface ExtrusaoStateSnapshot {
  activeStoppages: ExtrusaoActiveStoppage[];
  stoppages: ExtrusaoStoppageRecord[];
  storageMode: "local_api";
}

export interface ExtrusaoSafetySection {
  id: string;
  station: string;
  riskLevel: "alto" | "medio";
  title: string;
  hazard: string;
  ppeRequired: string[];
  mandatoryProcedure: string;
}
