import {
  BobinaSaldoSobra,
  OpBobinaCortada,
  OrdemProducao,
  ParsedPcpOpRow,
  PcpReplaceScope,
  PcpStateSnapshot,
} from "@/types/pcp";
import { WasteRecord } from "@/types/waste";

const PCP_SYNC_CHANNEL = "residuobag_f1_pcp_sync_v1";
const PCP_STORAGE_PING_KEY = "residuobag_f1_pcp_ping";

function toSnapshot(json: Record<string, unknown>): PcpStateSnapshot {
  return {
    ops: ((json.ops as OrdemProducao[]) || []),
    bobinaCuts: ((json.bobinaCuts as OpBobinaCortada[]) || []),
    bobinaSaldos: ((json.bobinaSaldos as Record<string, BobinaSaldoSobra>) || {}),
    localWasteRecords: ((json.localWasteRecords as WasteRecord[]) || []),
    lastPublishedAt: (json.lastPublishedAt as string | null) || null,
    lastPublishedProgramDate:
      (json.lastPublishedProgramDate as string | null) || null,
    sourceFileName: (json.sourceFileName as string | null) || null,
    storageMode:
      json.storageMode === "supabase" ? "supabase" : "local_api",
  };
}

function broadcastPcpChange(): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new CustomEvent("pcp-ops-updated"));
    localStorage.setItem(PCP_STORAGE_PING_KEY, String(Date.now()));
    if ("BroadcastChannel" in window) {
      const bc = new BroadcastChannel(PCP_SYNC_CHANNEL);
      bc.postMessage({ type: "pcp-updated", ts: Date.now() });
      bc.close();
    }
  } catch {
    // Silencioso caso storage esteja bloqueado
  }
}

export function subscribePcpChanges(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  const handleLocal = () => onChange();
  const handleStorage = (e: StorageEvent) => {
    if (!e.key || e.key === PCP_STORAGE_PING_KEY) {
      onChange();
    }
  };

  window.addEventListener("pcp-ops-updated", handleLocal);
  window.addEventListener("storage", handleStorage);

  let bc: BroadcastChannel | null = null;
  if ("BroadcastChannel" in window) {
    bc = new BroadcastChannel(PCP_SYNC_CHANNEL);
    bc.onmessage = () => onChange();
  }

  return () => {
    window.removeEventListener("pcp-ops-updated", handleLocal);
    window.removeEventListener("storage", handleStorage);
    if (bc) bc.close();
  };
}

export async function fetchPcpState(machineId?: string): Promise<PcpStateSnapshot> {
  const qs = machineId ? `?machineId=${encodeURIComponent(machineId)}` : "";
  const res = await fetch(`/api/pcp/ops${qs}`, { cache: "no-store" });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || "Falha ao buscar OPs do PCP.");
  }
  return toSnapshot(json);
}

export async function publishPcpOpsBatch(
  rows: ParsedPcpOpRow[],
  sourceFileName: string,
  programDate: string,
  replaceScope: PcpReplaceScope = "same_day"
): Promise<PcpStateSnapshot> {
  const res = await fetch("/api/pcp/ops", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "publish_batch",
      rows,
      sourceFileName,
      programDate,
      replaceScope,
    }),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || "Falha ao publicar programacao PCP.");
  }
  broadcastPcpChange();
  return toSnapshot(json);
}

export async function selectActiveOpForMachine(
  opId: string,
  machineId: string
): Promise<PcpStateSnapshot> {
  const res = await fetch("/api/pcp/ops", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "select_op",
      opId,
      machineId,
    }),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || "Falha ao selecionar OP ativa.");
  }
  broadcastPcpChange();
  return toSnapshot(json);
}

export async function recordBobinaCutForOp(params: {
  opId: string;
  machineId: string;
  bobinaNumero: string;
  quantidadePecasCortadas: number;
  falhaTecelagem: number;
  falhaCorte: number;
  emenda: number;
  pesoRealBobinaKg?: number | null;
  metrosBobinaDw?: number | null;
  codigoTearDw?: string | null;
  teveSobra?: boolean;
  pesoRealDevolucaoKg?: number | null;
}): Promise<{
  snapshot: PcpStateSnapshot;
  updatedOp: OrdemProducao | null;
  cutRecord: OpBobinaCortada;
}> {
  const res = await fetch("/api/pcp/ops", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "record_bobina_cut",
      ...params,
    }),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || "Falha ao registrar pecas cortadas da bobina.");
  }
  broadcastPcpChange();
  return {
    snapshot: toSnapshot(json),
    updatedOp: json.updatedOp || null,
    cutRecord: json.cutRecord,
  };
}

export async function setOpPaleteSimulado(
  opId: string,
  pesoRealPaletesKg: number | null,
  totalPaletesPesados?: number
): Promise<{
  snapshot: PcpStateSnapshot;
  updatedOp: OrdemProducao | null;
}> {
  const res = await fetch("/api/pcp/ops", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "set_op_palete_simulado",
      opId,
      pesoRealPaletesKg,
      totalPaletesPesados,
    }),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || "Falha ao atualizar peso simulado de paletes.");
  }
  broadcastPcpChange();
  return {
    snapshot: toSnapshot(json),
    updatedOp: json.updatedOp || null,
  };
}

export async function finishOrdemProducao(opId: string): Promise<{
  snapshot: PcpStateSnapshot;
  updatedOp: OrdemProducao | null;
}> {
  const res = await fetch("/api/pcp/ops", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "finish_op",
      opId,
    }),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || "Falha ao finalizar OP.");
  }
  broadcastPcpChange();
  return {
    snapshot: toSnapshot(json),
    updatedOp: json.updatedOp || null,
  };
}

export async function clearPcpProgramDate(programDate: string): Promise<PcpStateSnapshot> {
  const res = await fetch("/api/pcp/ops", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "clear_day", programDate }),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || "Falha ao limpar programacao do dia.");
  }
  broadcastPcpChange();
  return toSnapshot(json);
}

export async function clearAllPcpTestData(): Promise<PcpStateSnapshot> {
  const res = await fetch("/api/pcp/ops", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "clear_all" }),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || "Falha ao limpar programacao.");
  }
  broadcastPcpChange();
  return toSnapshot(json);
}
