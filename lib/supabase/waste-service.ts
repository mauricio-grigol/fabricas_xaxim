import { WasteRecord } from "@/types/waste";
import { getSupabaseClient, isSupabaseConfigured } from "./client";
import { WasteRecordInput } from "../validation/waste";

const STORAGE_KEY = "residuo_bag_records_v1";

const SEED_RECORDS: WasteRecord[] = [
  {
    id: "rec-1",
    machineId: "m1",
    wasteType: "falha_tecelagem",
    quantity: 12,
    notes: "Fio rompido no tear 04",
    loggedAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
  {
    id: "rec-2",
    machineId: "m2",
    wasteType: "falha_corte",
    quantity: 8,
    notes: "Rebarba na guilhotina",
    loggedAt: new Date(Date.now() - 3600000 * 5).toISOString(),
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
  },
  {
    id: "rec-3",
    machineId: "m3",
    wasteType: "emenda",
    quantity: 15,
    notes: "Troca de bobina de polipropileno",
    loggedAt: new Date(Date.now() - 3600000 * 20).toISOString(),
    createdAt: new Date(Date.now() - 3600000 * 20).toISOString(),
  },
  {
    id: "rec-4",
    machineId: "m1",
    wasteType: "falha_corte",
    quantity: 6,
    notes: "Desalinhamento na dobra",
    loggedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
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
    console.warn("Supabase fetch failed, using local storage fallback", error);
    return getLocalRecords();
  }

  return data.map((row) => ({
    id: row.id,
    machineId: row.machine_id,
    wasteType: row.waste_type,
    quantity: row.quantity,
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
      notes: input.notes ?? null,
      loggedAt: timestamp,
      createdAt: new Date().toISOString(),
    };
    const current = getLocalRecords();
    const updated = [newRecord, ...current];
    saveLocalRecords(updated);
    return newRecord;
  }

  const { data, error } = await client
    .from("waste_records")
    .insert([
      {
        machine_id: input.machineId,
        waste_type: input.wasteType,
        quantity: input.quantity,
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
    notes: data.notes,
    loggedAt: data.logged_at,
    createdAt: data.created_at,
  };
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
