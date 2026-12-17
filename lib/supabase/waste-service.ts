import { WasteRecord, WasteType } from "@/types/waste";
import { getSupabaseClient, isSupabaseConfigured } from "./client";
import { WasteRecordInput } from "../validation/waste";
import { normalizeManualBobinaInput, validateBobinaCode } from "../utils";

function normalizeAndAssertValidBobina(
  rawInput: string | undefined | null,
  notes?: string | null
): { cleanBobina: string; cleanNotes: string | null } {
  const rawBobina = rawInput?.trim() || "";
  if (!rawBobina) {
    throw new Error("O número da bobina é obrigatório para registrar resíduos.");
  }

  // Poka-Yoke de serviço: converte 13 digitos iniciando por 1000 em 12 digitos e bloqueia formatos invalidos
  const cleanBobina = normalizeManualBobinaInput(rawBobina).normalized;
  const validation = validateBobinaCode(cleanBobina);
  if (!validation.isValid) {
    throw new Error(
      `Poka-Yoke: ${
        validation.errorMessage ||
        "Código de bobina inválido. Deve iniciar por 1000 e conter 12 dígitos."
      }`
    );
  }

  const cleanNotes = notes ? notes.replace(rawBobina, cleanBobina) : null;
  return { cleanBobina: validation.cleanFilteredCode, cleanNotes };
}

const STORAGE_KEY = "residuo_bag_records_v1";

const SEED_RECORDS: WasteRecord[] = [];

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

function notifyRecordsChanged(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("waste-records-updated"));
  }
}

function saveLocalRecords(records: WasteRecord[]): void {
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    notifyRecordsChanged();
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
  const { cleanBobina, cleanNotes } = normalizeAndAssertValidBobina(
    input.bobinaNumero,
    input.notes
  );

  const client = getSupabaseClient();
  const timestamp = input.loggedAt || new Date().toISOString();

  if (!isSupabaseConfigured() || !client) {
    const newRecord: WasteRecord = {
      id: "rec-" + Math.random().toString(36).substring(2, 9),
      machineId: input.machineId,
      wasteType: input.wasteType,
      quantity: input.quantity,
      bobinaNumero: cleanBobina,
      notes: cleanNotes,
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
        bobina_numero: cleanBobina,
        notes: cleanNotes,
        logged_at: timestamp,
      },
    ])
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Erro ao salvar registro de resíduo");
  }

  notifyRecordsChanged();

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

  const sanitizedInputs = inputs.map((input) => ({
    input,
    ...normalizeAndAssertValidBobina(input.bobinaNumero, input.notes),
  }));

  const client = getSupabaseClient();
  const timestamp = new Date().toISOString();

  if (!isSupabaseConfigured() || !client) {
    const newRecords: WasteRecord[] = sanitizedInputs.map(
      ({ input, cleanBobina, cleanNotes }) => ({
        id: "rec-" + Math.random().toString(36).substring(2, 9),
        machineId: input.machineId,
        wasteType: input.wasteType,
        quantity: input.quantity,
        bobinaNumero: cleanBobina,
        notes: cleanNotes,
        loggedAt: input.loggedAt || timestamp,
        createdAt: timestamp,
      })
    );
    const current = getLocalRecords();
    saveLocalRecords([...newRecords, ...current]);
    return newRecords;
  }

  const rows = sanitizedInputs.map(({ input, cleanBobina, cleanNotes }) => ({
    machine_id: input.machineId,
    waste_type: input.wasteType,
    quantity: input.quantity,
    bobina_numero: cleanBobina,
    notes: cleanNotes,
    logged_at: input.loggedAt || timestamp,
  }));

  const { data, error } = await client
    .from("waste_records")
    .insert(rows)
    .select();

  if (error || !data) {
    throw new Error(error?.message || "Erro ao salvar lote de resíduos");
  }

  notifyRecordsChanged();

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
  if (!error) {
    notifyRecordsChanged();
  }
  return !error;
}

/**
 * Trava de seguranca Poka-Yoke:
 * Verifica previamente se a bobina existe na tabela espelho dw_teares_bobinas do Supabase.
 * Retorna se a bobina foi encontrada e os dados do tear/artigo.
 */
export async function checkBobinaInSupabase(bobinaNumero: string): Promise<{
  exists: boolean;
  codigoTear?: string;
  artigoTecido?: string;
  dataTecelagem?: string;
}> {
  const cleanCode = normalizeManualBobinaInput(bobinaNumero).normalized;
  if (!cleanCode) {
    return { exists: false };
  }

  const client = getSupabaseClient();
  if (!isSupabaseConfigured() || !client) {
    // Se o Supabase nao estiver configurado localmente, nao bloqueia a producao
    return { exists: true };
  }

  try {
    // Timeout de seguranca de 3 segundos para nunca travar o terminal em caso de lentidao de rede
    const queryPromise = client
      .from("dw_teares_bobinas")
      .select("numero_bobina, codigo_tear, artigo_tecido, data_tecelagem")
      .eq("numero_bobina", cleanCode)
      .maybeSingle();

    const timeoutPromise = new Promise<{ data: null; error: null }>((resolve) =>
      setTimeout(() => resolve({ data: null, error: null }), 3000)
    );

    const result = await Promise.race([queryPromise, timeoutPromise]);
    const row = result?.data;

    if (row && row.numero_bobina) {
      return {
        exists: true,
        codigoTear: row.codigo_tear,
        artigoTecido: row.artigo_tecido,
        dataTecelagem: row.data_tecelagem,
      };
    }

    return { exists: false };
  } catch (err) {
    console.warn("Aviso ao verificar bobina no Supabase:", err);
    // Em caso de falha transitória de conexão, não bloqueia a fábrica
    return { exists: true };
  }
}

