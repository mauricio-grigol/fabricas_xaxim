import { WasteRecord, WasteType } from "@/types/waste";
import { getSupabaseClient, isSupabaseConfigured } from "./client";
import { WasteRecordInput } from "../validation/waste";

const STORAGE_KEY = "residuo_bag_records_v1";

const SEED_RECORDS: WasteRecord[] = [
  {
    id: "rec-1",
    machineId: "m1",
    wasteType: "falha_tecelagem",
    quantity: 12,
    bobinaNumero: "BOB-2026-101",
    notes: "Fio rompido no tear 04",
    loggedAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
  {
    id: "rec-2",
    machineId: "m2",
    wasteType: "falha_corte",
    quantity: 8,
    bobinaNumero: "BOB-2026-102",
    notes: "Rebarba na guilhotina",
    loggedAt: new Date(Date.now() - 3600000 * 5).toISOString(),
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
  },
  {
    id: "rec-3",
    machineId: "m3",
    wasteType: "emenda",
    quantity: 15,
    bobinaNumero: "BOB-2026-103",
    notes: "Troca de bobina de polipropileno",
    loggedAt: new Date(Date.now() - 3600000 * 20).toISOString(),
    createdAt: new Date(Date.now() - 3600000 * 20).toISOString(),
  },
];

function getLocalRecords(): WasteRecord[] {
  if (typeof window === "undefined") return SEED_RECORDS;
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_RECORDS));
    return SEED_RECORDS;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return SEED_RECORDS;
  }
}

function saveLocalRecords(records: WasteRecord[]): void {
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  }
}

export async function fetchWasteRecords(): Promise<WasteRecord[]> {
  const client = getSupabaseClient();
  if (!isSupabaseConfigured() || !client) {
    return getLocalRecords();
  }

  const { data, error } = await client
    .from("waste_records")
    .select("*")
    .order("logged_at", { ascending: false });

  if (error || !data) {
    console.warn("Supabase fetch fallback to local", error);
    return getLocalRecords();
  }

  return data.map((row) => ({
    id: row.id,
    machineId: row.machine_id,
    wasteType: row.waste_type,
    quantity: row.quantity,
    bobinaNumero: row.bobina_numero ?? null,
    notes: row.notes,
    loggedAt: row.logged_at,
    createdAt: row.created_at,
  }));
}

export async function createWasteRecord(
  input: WasteRecordInput
): Promise<WasteRecord> {
  const client = getSupabaseClient();
  const timestamp = input.loggedAt || new Date().toISOString();

  if (!isSupabaseConfigured() || !client) {
    const newRecord: WasteRecord = {
      id: "rec-" + Math.random().toString(36).substring(2, 9),
      machineId: input.machineId,
      wasteType: input.wasteType,
      quantity: input.quantity,
      bobinaNumero: input.bobinaNumero ?? null,
      notes: input.notes ?? null,
      loggedAt: timestamp,
      createdAt: new Date().toISOString(),
    };
    const current = getLocalRecords();
    saveLocalRecords([newRecord, ...current]);
    return newRecord;
  }

  const { data, error } = await client
    .from("waste_records")
    .insert([
      {
        machine_id: input.machineId,
        waste_type: input.wasteType,
        quantity: input.quantity,
        bobina_numero: input.bobinaNumero ?? null,
        notes: input.notes ?? null,
        logged_at: timestamp,
      },
    ])
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Erro ao salvar registro de resíduo");
  }

  return {
    id: data.id,
    machineId: data.machine_id,
    wasteType: data.waste_type,
    quantity: data.quantity,
    bobinaNumero: data.bobina_numero,
    notes: data.notes,
    loggedAt: data.logged_at,
    createdAt: data.created_at,
  };
}

export async function createBatchWasteRecords(
  inputs: WasteRecordInput[]
): Promise<WasteRecord[]> {
  if (inputs.length === 0) return [];

  const client = getSupabaseClient();
  const timestamp = new Date().toISOString();

  if (!isSupabaseConfigured() || !client) {
    const newRecords: WasteRecord[] = inputs.map((input) => ({
      id: "rec-" + Math.random().toString(36).substring(2, 9),
      machineId: input.machineId,
      wasteType: input.wasteType,
      quantity: input.quantity,
      bobinaNumero: input.bobinaNumero ?? null,
      notes: input.notes ?? null,
      loggedAt: input.loggedAt || timestamp,
      createdAt: timestamp,
    }));
    const current = getLocalRecords();
    saveLocalRecords([...newRecords, ...current]);
    return newRecords;
  }

  const rows = inputs.map((input) => ({
    machine_id: input.machineId,
    waste_type: input.wasteType,
    quantity: input.quantity,
    bobina_numero: input.bobinaNumero ?? null,
    notes: input.notes ?? null,
    logged_at: input.loggedAt || timestamp,
  }));

  const { data, error } = await client
    .from("waste_records")
    .insert(rows)
    .select();

  if (error || !data) {
    throw new Error(error?.message || "Erro ao salvar lote de resíduos");
  }

  return data.map((row) => ({
    id: row.id,
    machineId: row.machine_id,
    wasteType: row.waste_type,
    quantity: row.quantity,
    bobinaNumero: row.bobina_numero,
    notes: row.notes,
    loggedAt: row.logged_at,
    createdAt: row.created_at,
  }));
}

export function consolidateLocalRecords(): { beforeCount: number; afterCount: number } {
  if (typeof window === "undefined") return { beforeCount: 0, afterCount: 0 };
  const records = getLocalRecords();
  const beforeCount = records.length;

  const map: Record<string, WasteRecord> = {};

  records.forEach((r) => {
    const bobinaKey = r.bobinaNumero ? r.bobinaNumero.trim().toLowerCase() : "sem-bobina";
    const dateKey = r.loggedAt ? r.loggedAt.slice(0, 13) : "sem-data";
    const groupKey = `${r.machineId}-${r.wasteType}-${bobinaKey}-${dateKey}`;

    if (!map[groupKey]) {
      map[groupKey] = { ...r };
    } else {
      map[groupKey].quantity += r.quantity;
      if (!map[groupKey].notes && r.notes) {
        map[groupKey].notes = r.notes;
      }
    }
  });

  const consolidated = Object.values(map).sort(
    (a, b) => new Date(b.loggedAt).getTime() - new Date(a.loggedAt).getTime()
  );

  saveLocalRecords(consolidated);
  return { beforeCount, afterCount: consolidated.length };
}

export async function decrementLastWasteRecord(
  machineId: string,
  wasteType: WasteType,
  bobinaNumero?: string | null
): Promise<boolean> {
  const client = getSupabaseClient();

  if (!isSupabaseConfigured() || !client) {
    const records = getLocalRecords();
    const idx = records.findIndex((r) => {
      const matchMachine = r.machineId === machineId;
      const matchType = r.wasteType === wasteType;
      const matchBobina = bobinaNumero ? r.bobinaNumero === bobinaNumero : true;
      return matchMachine && matchType && matchBobina;
    });

    if (idx === -1) return false;

    if (records[idx].quantity > 1) {
      records[idx].quantity -= 1;
    } else {
      records.splice(idx, 1);
    }
    saveLocalRecords([...records]);
    return true;
  }

  // No Supabase: buscar o registro mais recente correspondente
  let query = client
    .from("waste_records")
    .select("*")
    .eq("machine_id", machineId)
    .eq("waste_type", wasteType)
    .order("logged_at", { ascending: false })
    .limit(1);

  if (bobinaNumero) {
    query = query.eq("bobina_numero", bobinaNumero);
  }

  const { data, error } = await query;
  if (error || !data || data.length === 0) return false;

  const target = data[0];
  if (target.quantity > 1) {
    const { error: updErr } = await client
      .from("waste_records")
      .update({ quantity: target.quantity - 1 })
      .eq("id", target.id);
    return !updErr;
  } else {
    const { error: delErr } = await client
      .from("waste_records")
      .delete()
      .eq("id", target.id);
    return !delErr;
  }
}

export async function deleteWasteRecord(id: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!isSupabaseConfigured() || !client) {
    const current = getLocalRecords();
    const filtered = current.filter((r) => r.id !== id);
    saveLocalRecords(filtered);
    return true;
  }

  const { error } = await client.from("waste_records").delete().eq("id", id);
  return !error;
}
