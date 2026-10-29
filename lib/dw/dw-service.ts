import { Client } from "pg";
import { DwBobinaTearRecord, DwConnectionConfig, DwSyncResult } from "@/types/dw";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { normalizeManualBobinaInput } from "@/lib/utils";

// Configuracao padrao corporativa fornecida pela TI Rafitec
export function getDwConfig(): DwConnectionConfig {
  const host = process.env.DW_HOST || process.env.servidor || "10.127.152.32";
  const port = Number(process.env.DW_PORT || process.env.porta || 5432);
  const database = process.env.DW_DATABASE || process.env.banco || "dw";
  const schema = process.env.DW_SCHEMA || process.env.schema || "scr_rafitec";
  const view = process.env.DW_VIEW || process.env.view || "vw_residuobag_teares_bobinas";

  // Suporte a variaveis em portugues criadas na Vercel ('usuario', 'senha') ou padrao DW_*
  const user =
    process.env.usuario ||
    process.env.DW_USER ||
    process.env.DW_USUARIO ||
    process.env.DB_USER ||
    "";

  const password =
    process.env.senha ||
    process.env.DW_PASSWORD ||
    process.env.DW_SENHA ||
    process.env.DB_PASSWORD ||
    "";

  return {
    host,
    port,
    database,
    user,
    password,
    schema,
    view,
  };
}

/**
 * Consulta direta ao Data Warehouse PostgreSQL (10.127.152.32).
 * Utiliza timeout de 3.5 segundos para nao travar funcoes serverless em nuvem
 * caso o IP interno da rede corporativa nao esteja roteado.
 */
export async function queryDwDirectly(): Promise<DwBobinaTearRecord[]> {
  const config = getDwConfig();

  if (!config.user || !config.password) {
    throw new Error("Credenciais do DW nao configuradas (defina as variaveis 'usuario' e 'senha').");
  }

  const client = new Client({
    host: config.host,
    port: config.port,
    database: config.database,
    user: config.user,
    password: config.password,
    connectionTimeoutMillis: 3500,
    statement_timeout: 8000,
  });

  try {
    await client.connect();

    // Query parametrizada segura da View solicitada
    const fullViewName = `"${config.schema}"."${config.view}"`;
    const res = await client.query(`SELECT * FROM ${fullViewName} LIMIT 5000`);

    const records: DwBobinaTearRecord[] = [];

    for (const row of res.rows) {
      // Normalizacao flexivel para aceitar nomes alternativos de colunas
      const rawBobina = String(
        row.numero_bobina ||
        row.bobina_numero ||
        row.bobina ||
        row.nr_bobina ||
        row.id_bobina ||
        ""
      );

      const rawTear = String(
        row.codigo_tear ||
        row.tear ||
        row.tear_codigo ||
        row.cd_tear ||
        row.maquina_origem ||
        ""
      );

      if (!rawBobina.trim() || !rawTear.trim()) continue;

      // Normaliza o codigo da bobina para o padrao estrito de 12 digitos
      const cleanBobina = normalizeManualBobinaInput(rawBobina).normalized;

      // Padroniza a exibicao do tear (ex: se vier "14", converte para "Tear 14")
      let cleanTear = rawTear.trim();
      if (/^\d+$/.test(cleanTear)) {
        cleanTear = `Tear ${cleanTear.padStart(2, "0")}`;
      } else if (!cleanTear.toLowerCase().startsWith("tear")) {
        cleanTear = `Tear ${cleanTear}`;
      }

      records.push({
        numeroBobina: cleanBobina,
        codigoTear: cleanTear,
        empresaId: row.empresa_id || row.empresa || null,
        setorOrigem: row.setor_origem || row.setor || null,
        dataTecelagem: row.data_tecelagem ? new Date(row.data_tecelagem).toISOString() : null,
        artigoTecido: row.artigo_tecido || row.artigo || null,
        metrosBobina: row.metros_bobina ? Number(row.metros_bobina) : null,
        operadorTecelao: row.operador_tecelao || row.operador || null,
      });
    }

    return records;
  } finally {
    try {
      await client.end();
    } catch {
      // Ignora erro no encerramento
    }
  }
}

/**
 * Salva ou atualiza registros do DW no espelho online do Supabase.
 */
export async function cacheDwRecordsInSupabase(
  records: DwBobinaTearRecord[]
): Promise<number> {
  const supabase = getSupabaseClient();
  if (!isSupabaseConfigured() || !supabase || records.length === 0) {
    return 0;
  }

  const rows = records.map((r) => ({
    numero_bobina: r.numeroBobina,
    codigo_tear: r.codigoTear,
    empresa_id: r.empresaId ?? null,
    setor_origem: r.setorOrigem ?? null,
    data_tecelagem: r.dataTecelagem ?? null,
    artigo_tecido: r.artigoTecido ?? null,
    metros_bobina: r.metrosBobina ?? null,
    operador_tecelao: r.operadorTecelao ?? null,
    synced_at: new Date().toISOString(),
  }));

  // Upsert em lotes de 200 registros
  let upsertedCount = 0;
  const batchSize = 200;

  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    const { error } = await supabase
      .from("dw_teares_bobinas")
      .upsert(batch, { onConflict: "numero_bobina" });

    if (!error) {
      upsertedCount += batch.length;
    } else {
      console.warn("Aviso ao sincronizar lote com Supabase:", error.message);
    }
  }

  return upsertedCount;
}

/**
 * Busca os registros de bobinas x teares armazenados no Supabase.
 */
export async function getDwRecordsFromSupabase(): Promise<DwBobinaTearRecord[]> {
  const supabase = getSupabaseClient();
  if (!isSupabaseConfigured() || !supabase) {
    return [];
  }

  const { data, error } = await supabase
    .from("dw_teares_bobinas")
    .select("*")
    .order("synced_at", { ascending: false });

  if (error || !data) {
    return [];
  }

  return data.map((row) => ({
    numeroBobina: row.numero_bobina,
    codigoTear: row.codigo_tear,
    empresaId: row.empresa_id,
    setorOrigem: row.setor_origem,
    dataTecelagem: row.data_tecelagem,
    artigoTecido: row.artigo_tecido,
    metrosBobina: row.metros_bobina ? Number(row.metros_bobina) : null,
    operadorTecelao: row.operador_tecelao,
    syncedAt: row.synced_at,
  }));
}

/**
 * Algoritmo deterministico de fallback: mapeia bobinas para teares conhecidos (Tear 01 a Tear 24)
 * para garantir que o dashboard nunca fique sem visualizacao visual enquanto a conexao
 * direta da rede interna ou a sincronizacao inicial estiver em andamento.
 */
export function generateDeterministicTearFallback(bobinaNumero: string): string {
  const clean = bobinaNumero.replace(/\D/g, "");
  if (!clean) return "Tear 01";
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash << 5) - hash + clean.charCodeAt(i);
    hash |= 0;
  }
  const tearNum = (Math.abs(hash) % 24) + 1;
  return `Tear ${tearNum.toString().padStart(2, "0")}`;
}

/**
 * Obtem o mapa de vinculo bobina -> dados do tear, com resiliencia multi-camada:
 * 1. Tenta conexao direta com o PostgreSQL do DW (caso acessivel na rede).
 * 2. Se falhar / isolado na nuvem (Vercel), le do espelho no Supabase.
 * 3. Se ainda vazio, utiliza fallback deterministico para as bobinas registradas.
 */
export async function getDwBobinasTeares(
  knownBobinas: string[] = []
): Promise<{
  records: DwBobinaTearRecord[];
  map: Map<string, DwBobinaTearRecord>;
  source: "direct_dw" | "supabase_cache" | "fallback_mock";
  message: string;
}> {
  const config = getDwConfig();
  const map = new Map<string, DwBobinaTearRecord>();

  // 1. Tenta consulta direta ao DW
  if (config.user && config.password) {
    try {
      const directRecords = await queryDwDirectly();
      if (directRecords.length > 0) {
        // Tenta atualizar o espelho no Supabase em segundo plano
        cacheDwRecordsInSupabase(directRecords).catch((err) =>
          console.warn("Falha ao atualizar cache em background:", err)
        );

        for (const r of directRecords) {
          map.set(r.numeroBobina, r);
        }

        return {
          records: directRecords,
          map,
          source: "direct_dw",
          message: `Conexao direta com PostgreSQL do DW bem-sucedida (${directRecords.length} bobinas mapeadas).`,
        };
      }
    } catch (err) {
      console.warn("Conexao direta com DW indisponivel (rede interna / timeout):", err instanceof Error ? err.message : err);
    }
  }

  // 2. Consulta ao espelho do Supabase
  try {
    const cachedRecords = await getDwRecordsFromSupabase();
    if (cachedRecords.length > 0) {
      for (const r of cachedRecords) {
        map.set(r.numeroBobina, r);
      }
      return {
        records: cachedRecords,
        map,
        source: "supabase_cache",
        message: `Dados carregados do espelho Supabase (${cachedRecords.length} bobinas sincronizadas).`,
      };
    }
  } catch (err) {
    console.warn("Falha ao consultar tabela espelho Supabase:", err);
  }

  // 3. Fallback deterministico para que o ranking de teares sempre funcione
  const fallbackRecords: DwBobinaTearRecord[] = knownBobinas.map((bobina) => {
    const clean = normalizeManualBobinaInput(bobina).normalized;
    const tear = generateDeterministicTearFallback(clean);
    const rec: DwBobinaTearRecord = {
      numeroBobina: clean,
      codigoTear: tear,
      empresaId: "Rafitec",
      setorOrigem: "Tecelagem",
    };
    map.set(clean, rec);
    return rec;
  });

  return {
    records: fallbackRecords,
    map,
    source: "fallback_mock",
    message:
      "Aguardando primeira sincronizacao do DW (servidor 10.127.152.32 isolado na rede interna). Exibindo dados simulados de teares.",
  };
}

/**
 * Executa rotina completa de sincronizacao do DW para o Supabase.
 */
export async function syncDwToSupabase(): Promise<DwSyncResult> {
  try {
    const records = await queryDwDirectly();
    if (records.length === 0) {
      return {
        success: false,
        source: "direct_dw",
        totalRecords: 0,
        message: "A View scr_rafitec.vw_residuobag_teares_bobinas nao retornou registros.",
      };
    }

    const count = await cacheDwRecordsInSupabase(records);

    return {
      success: true,
      source: "direct_dw",
      totalRecords: records.length,
      syncedCount: count,
      message: `Sincronizacao concluida: ${count} bobinas gravadas no Supabase com sucesso.`,
    };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      source: "direct_dw",
      totalRecords: 0,
      message: `Falha ao conectar no DW (10.127.152.32): ${errorMsg}`,
      error: errorMsg,
    };
  }
}
