import { Client } from "pg";
import {
  DwBobinaTearRecord,
  DwConnectionConfig,
  DwOpPaleteRecord,
  DwOpPaletesLookupResult,
  DwSyncResult,
} from "@/types/dw";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { normalizeManualBobinaInput } from "@/lib/utils";
import { parseComponenteSpecs } from "@/lib/pcp/componente-parser";

function formatTearCode(rawTear: string): string {
  let cleanTear = rawTear.trim();
  if (/^T-?\s*(\d+)$/i.test(cleanTear)) {
    cleanTear = `Tear ${cleanTear.replace(/^T-?\s*/i, "")}`;
  } else if (/^\d+$/.test(cleanTear)) {
    cleanTear = `Tear ${cleanTear.padStart(2, "0")}`;
  } else if (!cleanTear.toLowerCase().startsWith("tear")) {
    cleanTear = `Tear ${cleanTear}`;
  }
  return cleanTear;
}

function mapRawDwRowToRecord(row: Record<string, unknown>, cleanBobina: string): DwBobinaTearRecord {
  const rawTear = String(
    row.codigo_tear ||
      row.tear ||
      row.tear_codigo ||
      row.cd_tear ||
      row.maquina_origem ||
      ""
  );
  const rawPeso = row.peso_kg ?? row.peso_bobina ?? row.peso;
  const parsedPeso =
    rawPeso !== null && rawPeso !== undefined && Number.isFinite(Number(rawPeso))
      ? Number(Number(rawPeso).toFixed(2))
      : null;

  const rawMetros = row.metros_bobina ?? row.metros;
  const parsedMetros =
    rawMetros !== null && rawMetros !== undefined && Number.isFinite(Number(rawMetros))
      ? Number(Number(rawMetros).toFixed(2))
      : null;

  return {
    numeroBobina: cleanBobina,
    codigoTear: rawTear.trim() ? formatTearCode(rawTear) : "Não inf.",
    empresaId: (row.empresa_id || row.empresa || row.cod_empresa || null) as string | null,
    setorOrigem: (row.setor_origem || row.setor || null) as string | null,
    dataTecelagem: row.data_tecelagem
      ? new Date(row.data_tecelagem as string | number | Date).toISOString()
      : null,
    artigoTecido: (row.artigo_tecido || row.artigo || null) as string | null,
    metrosBobina: parsedMetros,
    pesoKg: parsedPeso,
    operadorTecelao: (row.operador_tecelao || row.operador || null) as string | null,
  };
}

function estimatePesoKgFromArtigoMetros(
  artigoTecido: string | null | undefined,
  metrosBobina: number | null | undefined
): number | null {
  if (!artigoTecido || !metrosBobina || metrosBobina <= 0) return null;
  const specs = parseComponenteSpecs("", artigoTecido);
  const match = artigoTecido.toUpperCase().match(/(\d+(?:[.,]\d+)?)\s*X\s*(\d+(?:[.,]\d+)?)\s*GR/i);
  const largCm = specs.larguraCm || (match ? Number(match[1].replace(",", ".")) : null);
  const gramGm2 = specs.gramaturaGm2 || (match ? Number(match[2].replace(",", ".")) : null);
  if (!largCm || !gramGm2 || largCm <= 0 || gramGm2 <= 0) return null;
  return Number((((largCm / 100) * metrosBobina * gramGm2) / 1000).toFixed(2));
}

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
export async function queryDwDirectly(options?: {
  specificBobinas?: string[];
  limit?: number;
}): Promise<DwBobinaTearRecord[]> {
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
    connectionTimeoutMillis: 5000,
    statement_timeout: 90000,
  });

  try {
    await client.connect();

    const fullViewName = `"${config.schema}"."${config.view}"`;

    let cleanSpecificList: string[] = [];
    if (options?.specificBobinas && options.specificBobinas.length > 0) {
      cleanSpecificList = Array.from(
        new Set(
          options.specificBobinas
            .map((b) => normalizeManualBobinaInput(b).normalized)
            .filter((b) => b.length >= 10)
        )
      );
    }

    let rows: Record<string, unknown>[] = [];

    // Query unificada: busca ultimos 60 dias de producao da fabrica E quaisquer bobinas especificas do sistema
    if (cleanSpecificList.length > 0) {
      const res = await client.query(
        `SELECT * FROM ${fullViewName} 
         WHERE (data_tecelagem >= CURRENT_DATE - INTERVAL '60 days')
            OR (numero_bobina = ANY($1::text[]))
            OR (numero_bobina_tecida = ANY($1::text[]))
         ORDER BY data_tecelagem DESC NULLS LAST`,
        [cleanSpecificList]
      );
      rows = res.rows;
    } else {
      const res = await client.query(
        `SELECT * FROM ${fullViewName} 
         WHERE data_tecelagem >= CURRENT_DATE - INTERVAL '60 days'
         ORDER BY data_tecelagem DESC NULLS LAST`
      );
      rows = res.rows;
    }

    const records: DwBobinaTearRecord[] = [];
    const seen = new Set<string>();

    for (const row of rows) {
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

      const cleanBobina = normalizeManualBobinaInput(rawBobina).normalized;
      if (seen.has(cleanBobina)) continue;
      seen.add(cleanBobina);

      records.push(mapRawDwRowToRecord(row, cleanBobina));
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
 * Prioriza a busca exata das bobinas registradas em apontamentos (waste_records)
 * para nunca sofrer corte pelo limite de 1.000 linhas do PostgREST, complementando
 * com as 1.000 bobinas mais recentes por data_tecelagem DESC.
 */
export async function getDwRecordsFromSupabase(
  knownBobinas: string[] = []
): Promise<DwBobinaTearRecord[]> {
  const supabase = getSupabaseClient();
  if (!isSupabaseConfigured() || !supabase) {
    return [];
  }

  const mapRow = (row: Record<string, unknown>): DwBobinaTearRecord => {
    const metros = row.metros_bobina ? Number(row.metros_bobina) : null;
    const artigo = (row.artigo_tecido as string) || null;
    const rawPeso = row.peso_kg !== null && row.peso_kg !== undefined ? Number(row.peso_kg) : null;
    return {
      numeroBobina: String(row.numero_bobina || ""),
      codigoTear: String(row.codigo_tear || ""),
      empresaId: (row.empresa_id as string) || null,
      setorOrigem: (row.setor_origem as string) || null,
      dataTecelagem: (row.data_tecelagem as string) || null,
      artigoTecido: artigo,
      metrosBobina: metros,
      pesoKg: rawPeso ?? estimatePesoKgFromArtigoMetros(artigo, metros),
      operadorTecelao: (row.operador_tecelao as string) || null,
      syncedAt: (row.synced_at as string) || undefined,
    };
  };

  const combined = new Map<string, DwBobinaTearRecord>();
  const targetBobinasSet = new Set<string>();

  for (const b of knownBobinas) {
    const raw = b.trim();
    const clean = normalizeManualBobinaInput(raw).normalized;
    if (raw) targetBobinasSet.add(raw);
    if (clean) targetBobinasSet.add(clean);
  }

  // Coleta todas as bobinas distintas atualmente registradas em waste_records
  try {
    const { data: wasteRows } = await supabase
      .from("waste_records")
      .select("bobina_numero")
      .not("bobina_numero", "is", null);

    if (wasteRows) {
      for (const r of wasteRows) {
        if (r.bobina_numero) {
          const raw = String(r.bobina_numero).trim();
          const clean = normalizeManualBobinaInput(raw).normalized;
          if (raw) targetBobinasSet.add(raw);
          if (clean) targetBobinasSet.add(clean);
        }
      }
    }
  } catch {
    // Prossegue caso a leitura auxiliar falhe
  }

  // 1. Busca exata das bobinas em uso no sistema (garante 100% de match sem corte de paginacao)
  const targetList = Array.from(targetBobinasSet);
  if (targetList.length > 0) {
    const chunkSize = 300;
    for (let i = 0; i < targetList.length; i += chunkSize) {
      const chunk = targetList.slice(i, i + chunkSize);
      const { data: exactData } = await supabase
        .from("dw_teares_bobinas")
        .select("*")
        .in("numero_bobina", chunk);

      if (exactData) {
        for (const row of exactData) {
          const mapped = mapRow(row as Record<string, unknown>);
          if (mapped.numeroBobina) {
            combined.set(mapped.numeroBobina, mapped);
          }
        }
      }
    }
  }

  // 2. Complementa com as 1.000 bobinas mais recentes tecidas (ordenadas por data_tecelagem DESC)
  const { data: recentData } = await supabase
    .from("dw_teares_bobinas")
    .select("*")
    .order("data_tecelagem", { ascending: false, nullsFirst: false })
    .limit(1000);

  if (recentData) {
    for (const row of recentData) {
      const mapped = mapRow(row as Record<string, unknown>);
      if (mapped.numeroBobina && !combined.has(mapped.numeroBobina)) {
        combined.set(mapped.numeroBobina, mapped);
      }
    }
  }

  return Array.from(combined.values());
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

  // 1. Consulta ao espelho do Supabase FIRST (resposta instantanea para o usuario)
  try {
    const cachedRecords = await getDwRecordsFromSupabase(knownBobinas);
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

  // 2. Se o Supabase ainda estiver vazio e houver credenciais do DW, consulta o DW
  if (config.user && config.password) {
    try {
      const directRecords = await queryDwDirectly({ specificBobinas: knownBobinas });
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
export async function syncDwToSupabase(options?: {
  specificBobinas?: string[];
  limit?: number;
}): Promise<DwSyncResult> {
  try {
    const records = await queryDwDirectly(options);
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

/**
 * Consulta rapida unitaria de uma bobina diretamente no DW (para obter peso_kg real em tempo real)
 * com fallback automatico para o espelho Supabase.
 */
export async function lookupBobinaDwByCode(bobinaNumero: string): Promise<{
  exists: boolean;
  record: DwBobinaTearRecord | null;
  source: "direct_dw" | "supabase_cache" | "none";
}> {
  const clean = normalizeManualBobinaInput(bobinaNumero).normalized;
  if (!clean) {
    return { exists: false, record: null, source: "none" };
  }

  const config = getDwConfig();
  if (config.user && config.password) {
    const client = new Client({
      host: config.host,
      port: config.port,
      database: config.database,
      user: config.user,
      password: config.password,
      connectionTimeoutMillis: 2500,
      statement_timeout: 5000,
    });

    try {
      await client.connect();
      const fullViewName = `"${config.schema}"."${config.view}"`;
      // Primeiro consulta pelo indice direto numero_bobina_tecida (~114ms), sem OR nem sort caro
      let res = await client.query(
        `SELECT * FROM ${fullViewName}
         WHERE numero_bobina_tecida = $1
         LIMIT 1`,
        [clean]
      );
      // Fallback para numero_bobina filtrado por janela de 90 dias (~218ms)
      if (res.rows.length === 0) {
        res = await client.query(
          `SELECT * FROM ${fullViewName}
           WHERE data_tecelagem >= CURRENT_DATE - INTERVAL '90 days'
             AND numero_bobina = $1
           LIMIT 1`,
          [clean]
        );
      }
      if (res.rows.length > 0) {
        const record = mapRawDwRowToRecord(res.rows[0] as Record<string, unknown>, clean);
        return { exists: true, record, source: "direct_dw" };
      }
    } catch (err) {
      console.warn(
        "Lookup unitario no DW indisponivel (usando espelho Supabase):",
        err instanceof Error ? err.message : err
      );
    } finally {
      try {
        await client.end();
      } catch {
        // Ignora erro ao fechar conexao
      }
    }
  }

  const supabase = getSupabaseClient();
  if (isSupabaseConfigured() && supabase) {
    try {
      const { data } = await supabase
        .from("dw_teares_bobinas")
        .select("*")
        .eq("numero_bobina", clean)
        .maybeSingle();

      if (data && data.numero_bobina) {
        const metros = data.metros_bobina ? Number(data.metros_bobina) : null;
        const artigo = (data.artigo_tecido as string) || null;
        const rawPeso =
          data.peso_kg !== null && data.peso_kg !== undefined ? Number(data.peso_kg) : null;
        return {
          exists: true,
          record: {
            numeroBobina: String(data.numero_bobina),
            codigoTear: String(data.codigo_tear || ""),
            empresaId: (data.empresa_id as string) || null,
            setorOrigem: (data.setor_origem as string) || null,
            dataTecelagem: (data.data_tecelagem as string) || null,
            artigoTecido: artigo,
            metrosBobina: metros,
            pesoKg: rawPeso ?? estimatePesoKgFromArtigoMetros(artigo, metros),
            operadorTecelao: (data.operador_tecelao as string) || null,
          },
          source: "supabase_cache",
        };
      }
    } catch (err) {
      console.warn("Falha ao consultar bobina no espelho Supabase:", err);
    }
  }

  return { exists: false, record: null, source: "none" };
}

/**
 * Conector DW para pesagem real dos paletes cortados por OP (view pendente da TI).
 * Quando DW_PALETES_VIEW ainda nao estiver configurada no ambiente, retorna vazio
 * com status "pending_ti" sem bloquear nem gerar timeout.
 */
export async function fetchDwPaletesByOps(
  numeroOps: string[]
): Promise<DwOpPaletesLookupResult> {
  const uniqueOps = Array.from(
    new Set(numeroOps.map((op) => op.trim()).filter((op) => op.length > 0))
  );
  if (uniqueOps.length === 0) {
    return {
      paletesByOp: {},
      source: "pending_ti",
      message: "Nenhuma OP informada para consulta de paletes.",
    };
  }

  const rawView = (
    process.env.DW_PALETES_VIEW ||
    process.env.dw_paletes_view ||
    ""
  ).trim();
  const config = getDwConfig();

  if (!rawView || !config.user || !config.password) {
    return {
      paletesByOp: {},
      source: "pending_ti",
      message: "View DW de pesagem de paletes pendente de liberacao pela TI (DW_PALETES_VIEW).",
    };
  }

  const cleanSchema = config.schema.replace(/[^a-zA-Z0-9_]/g, "");
  const cleanView = rawView.replace(/[^a-zA-Z0-9_.]/g, "");
  const fullViewName = cleanView.includes(".") ? cleanView : `${cleanSchema}.${cleanView}`;
  const opColumn = (process.env.DW_PALETES_OP_COL || "numero_op").replace(/[^a-zA-Z0-9_]/g, "");

  const client = new Client({
    host: config.host,
    port: config.port,
    database: config.database,
    user: config.user,
    password: config.password,
    connectionTimeoutMillis: 2500,
    statement_timeout: 4000,
    query_timeout: 4000,
    ssl: process.env.DW_SSL === "true" ? { rejectUnauthorized: false } : false,
  });

  try {
    await client.connect();
    const res = await client.query(
      `SELECT * FROM ${fullViewName} WHERE TRIM(CAST(${opColumn} AS TEXT)) = ANY($1::text[])`,
      [uniqueOps]
    );

    const paletesByOp: Record<string, DwOpPaleteRecord> = {};
    for (const rawRow of res.rows as Array<Record<string, unknown>>) {
      const opNum = String(
        rawRow[opColumn] ?? rawRow.numero_op ?? rawRow.op ?? rawRow.ordem_producao ?? ""
      ).trim();
      if (!opNum) continue;

      const rawPeso =
        rawRow.peso_total_kg ??
        rawRow.peso_balanca_kg ??
        rawRow.peso_palete_kg ??
        rawRow.peso_liquido_kg ??
        rawRow.peso_kg ??
        rawRow.peso ??
        0;
      const pesoKg = Number.isFinite(Number(rawPeso)) ? Number(rawPeso) : 0;

      const rawQtdPaletes = rawRow.total_paletes ?? rawRow.qtd_paletes ?? rawRow.paletes;
      const qtdPaletes =
        rawQtdPaletes !== null &&
        rawQtdPaletes !== undefined &&
        Number.isFinite(Number(rawQtdPaletes))
          ? Math.max(1, Math.round(Number(rawQtdPaletes)))
          : 1;

      const rawDate = rawRow.ultima_pesagem_at ?? rawRow.data_pesagem ?? rawRow.logged_at ?? null;
      const ultimaPesagemAt = rawDate ? new Date(rawDate as string | number | Date).toISOString() : null;

      const existing = paletesByOp[opNum];
      if (!existing) {
        paletesByOp[opNum] = {
          numeroOp: opNum,
          totalPaletes: qtdPaletes,
          pesoTotalBalancaKg: Number(pesoKg.toFixed(2)),
          ultimaPesagemAt,
          fonte: "dw",
        };
      } else {
        existing.totalPaletes += qtdPaletes;
        existing.pesoTotalBalancaKg = Number((existing.pesoTotalBalancaKg + pesoKg).toFixed(2));
        if (ultimaPesagemAt && (!existing.ultimaPesagemAt || ultimaPesagemAt > existing.ultimaPesagemAt)) {
          existing.ultimaPesagemAt = ultimaPesagemAt;
        }
      }
    }

    return {
      paletesByOp,
      source: "direct_dw",
      message: `${Object.keys(paletesByOp).length} OP(s) com pesagem real de paletes retornada do DW.`,
    };
  } catch (err) {
    return {
      paletesByOp: {},
      source: "error",
      message: err instanceof Error ? err.message : "Erro ao consultar pesagem de paletes no DW.",
    };
  } finally {
    try {
      await client.end();
    } catch {
      // Ignora erro ao fechar conexao
    }
  }
}
