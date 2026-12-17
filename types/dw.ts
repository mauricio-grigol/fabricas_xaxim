export interface DwBobinaTearRecord {
  numeroBobina: string;
  codigoTear: string;
  empresaId?: string | null;
  setorOrigem?: string | null;
  dataTecelagem?: string | null;
  artigoTecido?: string | null;
  metrosBobina?: number | null;
  pesoKg?: number | null;
  operadorTecelao?: string | null;
  syncedAt?: string | null;
}

export interface TearRankingItem {
  tear: string;
  totalFalhas: number;
  falhasTecelagem: number;
  falhasCorte: number;
  falhasEmenda: number;
  bobinasAfetadas: number;
  mediaPorBobina: number;
}

export interface DwConnectionConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password?: string;
  schema: string;
  view: string;
}

export interface DwSyncResult {
  success: boolean;
  source: "direct_dw" | "supabase_cache" | "fallback_mock";
  totalRecords: number;
  syncedCount?: number;
  message: string;
  error?: string | null;
}

export interface DwOpPaleteRecord {
  numeroOp: string;
  totalPaletes: number;
  pesoTotalBalancaKg: number;
  ultimaPesagemAt?: string | null;
  fonte?: "dw" | "simulacao_local";
}

export interface DwOpPaletesLookupResult {
  paletesByOp: Record<string, DwOpPaleteRecord>;
  source: "direct_dw" | "pending_ti" | "error";
  message: string;
}
