import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { randomUUID } from "node:crypto";
import {
  ExtrusaoActiveStoppage,
  ExtrusaoStoppageRecord,
} from "@/types/extrusao";
import {
  getExtrusaoReasonById,
  resolveExtrusoraSpec,
} from "@/lib/pcp/extrusao-catalog";
import { getLocalDateKey } from "@/lib/utils";

export interface ExtrusaoParadasStore {
  activeStoppages: ExtrusaoActiveStoppage[];
  stoppages: ExtrusaoStoppageRecord[];
}

const STORE_PATH = path.join(os.tmpdir(), "rafitec-extrusao-paradas-v1.json");

function readStore(): ExtrusaoParadasStore {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return { activeStoppages: [], stoppages: [] };
    }
    const raw = fs.readFileSync(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<ExtrusaoParadasStore>;
    return {
      activeStoppages: Array.isArray(parsed.activeStoppages)
        ? parsed.activeStoppages
        : [],
      stoppages: Array.isArray(parsed.stoppages) ? parsed.stoppages : [],
    };
  } catch {
    return { activeStoppages: [], stoppages: [] };
  }
}

function writeStore(store: ExtrusaoParadasStore): void {
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), "utf8");
}

export function getExtrusaoParadasStore(): ExtrusaoParadasStore {
  return readStore();
}

function finalizeActiveEntry(
  active: ExtrusaoActiveStoppage,
  endedIso: string
): ExtrusaoStoppageRecord {
  const startMs = Date.parse(active.startedAt);
  const endMs = Date.parse(endedIso);
  const diffSec = Number.isFinite(startMs) && Number.isFinite(endMs)
    ? Math.max(1, Math.round((endMs - startMs) / 1000))
    : 1;
  const programDate = Number.isFinite(startMs)
    ? getLocalDateKey(new Date(startMs))
    : getLocalDateKey(new Date());

  return {
    id: randomUUID(),
    machineId: active.machineId,
    machineNumber: active.machineNumber,
    machineCode: active.machineCode,
    reasonId: active.reasonId,
    reasonLabel: active.reasonLabel,
    category: active.category,
    startedAt: active.startedAt,
    endedAt: endedIso,
    durationSeconds: diffSec,
    programDate,
  };
}

export function startExtrusaoStoppageLocal(
  machineRaw: string | number,
  reasonId: string
): {
  store: ExtrusaoParadasStore;
  active: ExtrusaoActiveStoppage;
  autoSavedPrevious: ExtrusaoStoppageRecord | null;
} {
  const machine = resolveExtrusoraSpec(machineRaw);
  const reason = getExtrusaoReasonById(reasonId);
  if (!reason) {
    throw new Error(`Motivo de parada desconhecido: ${reasonId}`);
  }

  const store = readStore();
  const existingIdx = store.activeStoppages.findIndex(
    (s) => s.machineId === machine.id
  );
  if (existingIdx >= 0) {
    const existing = store.activeStoppages[existingIdx];
    if (existing.reasonId === reason.id) {
      return { store, active: existing, autoSavedPrevious: null };
    }
    // Fecha e contabiliza a parada anterior desta extrusora antes de iniciar o novo motivo
    const nowIso = new Date().toISOString();
    const closed = finalizeActiveEntry(existing, nowIso);
    store.stoppages.unshift(closed);
    store.activeStoppages.splice(existingIdx, 1);

    const started: ExtrusaoActiveStoppage = {
      id: randomUUID(),
      machineId: machine.id,
      machineNumber: machine.numero,
      machineCode: machine.code,
      reasonId: reason.id,
      reasonLabel: reason.label,
      category: reason.category,
      startedAt: nowIso,
    };
    store.activeStoppages.push(started);
    writeStore(store);
    return { store, active: started, autoSavedPrevious: closed };
  }

  const started: ExtrusaoActiveStoppage = {
    id: randomUUID(),
    machineId: machine.id,
    machineNumber: machine.numero,
    machineCode: machine.code,
    reasonId: reason.id,
    reasonLabel: reason.label,
    category: reason.category,
    startedAt: new Date().toISOString(),
  };
  store.activeStoppages.push(started);
  writeStore(store);
  return { store, active: started, autoSavedPrevious: null };
}

export function stopExtrusaoStoppageLocal(
  machineRaw: string | number,
  reasonId?: string | null
): {
  store: ExtrusaoParadasStore;
  savedRecord: ExtrusaoStoppageRecord | null;
} {
  const machine = resolveExtrusoraSpec(machineRaw);
  const store = readStore();
  const idx = store.activeStoppages.findIndex(
    (s) => s.machineId === machine.id && (!reasonId || s.reasonId === reasonId)
  );
  if (idx < 0) {
    return { store, savedRecord: null };
  }

  const active = store.activeStoppages[idx];
  const savedRecord = finalizeActiveEntry(active, new Date().toISOString());
  store.activeStoppages.splice(idx, 1);
  store.stoppages.unshift(savedRecord);
  writeStore(store);
  return { store, savedRecord };
}

export function toggleExtrusaoStoppageLocal(
  machineRaw: string | number,
  reasonId: string
): {
  store: ExtrusaoParadasStore;
  event: "started" | "stopped";
  active: ExtrusaoActiveStoppage | null;
  savedRecord: ExtrusaoStoppageRecord | null;
} {
  const machine = resolveExtrusoraSpec(machineRaw);
  const store = readStore();
  const runningSame = store.activeStoppages.find(
    (s) => s.machineId === machine.id && s.reasonId === reasonId
  );
  if (runningSame) {
    const res = stopExtrusaoStoppageLocal(machine.id, reasonId);
    return {
      store: res.store,
      event: "stopped",
      active: null,
      savedRecord: res.savedRecord,
    };
  }
  const res = startExtrusaoStoppageLocal(machine.id, reasonId);
  return {
    store: res.store,
    event: "started",
    active: res.active,
    savedRecord: res.autoSavedPrevious,
  };
}

export function cancelExtrusaoActiveStoppageLocal(
  machineRaw: string | number
): ExtrusaoParadasStore {
  const machine = resolveExtrusoraSpec(machineRaw);
  const store = readStore();
  store.activeStoppages = store.activeStoppages.filter(
    (s) => s.machineId !== machine.id
  );
  writeStore(store);
  return store;
}

export function deleteExtrusaoStoppageLocal(stoppageId: string): ExtrusaoParadasStore {
  const store = readStore();
  store.stoppages = store.stoppages.filter((s) => s.id !== stoppageId);
  writeStore(store);
  return store;
}
