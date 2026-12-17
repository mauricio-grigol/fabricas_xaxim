import {
  ExtrusaoActiveStoppage,
  ExtrusaoStateSnapshot,
  ExtrusaoStoppageRecord,
  ExtrusoraId,
} from "@/types/extrusao";

const EXTRUSAO_SYNC_CHANNEL = "rafitec_extrusao_paradas_sync_v1";
const EXTRUSAO_PING_KEY = "rafitec_extrusao_paradas_ping";

function toSnapshot(json: Record<string, unknown>): ExtrusaoStateSnapshot {
  return {
    activeStoppages: (json.activeStoppages as ExtrusaoActiveStoppage[]) || [],
    stoppages: (json.stoppages as ExtrusaoStoppageRecord[]) || [],
    storageMode: "local_api",
  };
}

function broadcastExtrusaoChange(): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new CustomEvent("extrusao-paradas-updated"));
    localStorage.setItem(EXTRUSAO_PING_KEY, String(Date.now()));
    if ("BroadcastChannel" in window) {
      const bc = new BroadcastChannel(EXTRUSAO_SYNC_CHANNEL);
      bc.postMessage({ type: "extrusao-paradas-updated", ts: Date.now() });
      bc.close();
    }
  } catch {
    // Silencioso em navegadores sem storage
  }
}

export function subscribeExtrusaoChanges(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  const handleLocal = () => onChange();
  const handleStorage = (e: StorageEvent) => {
    if (!e.key || e.key === EXTRUSAO_PING_KEY) {
      onChange();
    }
  };

  window.addEventListener("extrusao-paradas-updated", handleLocal);
  window.addEventListener("storage", handleStorage);

  let bc: BroadcastChannel | null = null;
  if ("BroadcastChannel" in window) {
    bc = new BroadcastChannel(EXTRUSAO_SYNC_CHANNEL);
    bc.onmessage = () => onChange();
  }

  return () => {
    window.removeEventListener("extrusao-paradas-updated", handleLocal);
    window.removeEventListener("storage", handleStorage);
    if (bc) bc.close();
  };
}

export async function fetchExtrusaoState(
  machineId?: ExtrusoraId
): Promise<ExtrusaoStateSnapshot> {
  const qs = machineId ? `?machineId=${encodeURIComponent(machineId)}` : "";
  const res = await fetch(`/api/extrusao/paradas${qs}`, { cache: "no-store" });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || "Falha ao carregar paradas de extrusão.");
  }
  return toSnapshot(json);
}

export async function toggleExtrusaoStoppage(
  machineId: ExtrusoraId,
  reasonId: string
): Promise<{
  snapshot: ExtrusaoStateSnapshot;
  event: "started" | "stopped";
  active: ExtrusaoActiveStoppage | null;
  savedRecord: ExtrusaoStoppageRecord | null;
}> {
  const res = await fetch("/api/extrusao/paradas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "toggle",
      machineId,
      reasonId,
    }),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || "Falha ao acionar cronômetro de parada.");
  }
  broadcastExtrusaoChange();
  return {
    snapshot: toSnapshot(json),
    event: json.event === "stopped" ? "stopped" : "started",
    active: (json.active as ExtrusaoActiveStoppage | null) || null,
    savedRecord: (json.savedRecord as ExtrusaoStoppageRecord | null) || null,
  };
}

export async function stopExtrusaoStoppage(
  machineId: ExtrusoraId,
  reasonId?: string | null
): Promise<{
  snapshot: ExtrusaoStateSnapshot;
  savedRecord: ExtrusaoStoppageRecord | null;
}> {
  const res = await fetch("/api/extrusao/paradas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "stop",
      machineId,
      reasonId: reasonId || null,
    }),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || "Falha ao encerrar parada.");
  }
  broadcastExtrusaoChange();
  return {
    snapshot: toSnapshot(json),
    savedRecord: (json.savedRecord as ExtrusaoStoppageRecord | null) || null,
  };
}

export async function cancelExtrusaoStoppage(
  machineId: ExtrusoraId
): Promise<ExtrusaoStateSnapshot> {
  const res = await fetch("/api/extrusao/paradas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "cancel_active",
      machineId,
    }),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || "Falha ao cancelar cronômetro ativo.");
  }
  broadcastExtrusaoChange();
  return toSnapshot(json);
}

export async function deleteExtrusaoStoppage(
  id: string
): Promise<ExtrusaoStateSnapshot> {
  const res = await fetch("/api/extrusao/paradas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "delete_record",
      id,
    }),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || "Falha ao remover registro de parada.");
  }
  broadcastExtrusaoChange();
  return toSnapshot(json);
}

export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, "0");
  const ss = String(secs).padStart(2, "0");
  if (hrs > 0) {
    return `${String(hrs).padStart(2, "0")}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function formatDurationCompact(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  if (safe < 60) return `${safe}s`;
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, "0")}m`;
  }
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}

export function computeElapsedSeconds(startedAtIso: string, nowMs = Date.now()): number {
  const startMs = Date.parse(startedAtIso);
  if (!Number.isFinite(startMs)) return 0;
  return Math.max(0, Math.floor((nowMs - startMs) / 1000));
}
