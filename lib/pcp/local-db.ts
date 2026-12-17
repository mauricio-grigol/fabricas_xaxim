import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { randomUUID } from "node:crypto";
import {
  BobinaSaldoSobra,
  OpBobinaCortada,
  OrdemProducao,
  ParsedPcpOpRow,
  PcpReplaceScope,
} from "@/types/pcp";
import { WasteRecord, WasteType } from "@/types/waste";
import {
  computeBobinaMassBalance,
  computeTheoreticalUnitWeightG,
  computeTheoreticalWeightKg,
} from "@/lib/pcp/componente-parser";
import { getLocalDateKey, isValidIsoDate } from "@/lib/utils";

export interface LocalPcpStore {
  ops: OrdemProducao[];
  bobinaCuts: OpBobinaCortada[];
  bobinaSaldos: Record<string, BobinaSaldoSobra>;
  localWasteRecords: WasteRecord[];
  lastPublishedAt: string | null;
  lastPublishedProgramDate: string | null;
  sourceFileName: string | null;
}

const STORE_PATH = path.join(os.tmpdir(), "residuobag-f1-pcp-local-test-v1.json");

function makeOpKey(params: {
  machineId: string;
  dataProgramacao: string;
  numeroOp: string;
  componenteRaw: string;
  dataEnvio: string | null;
}): string {
  return [
    params.machineId,
    params.dataProgramacao,
    params.numeroOp,
    params.componenteRaw,
    params.dataEnvio || "",
  ].join("::");
}

function normalizeOp(op: OrdemProducao, fallbackDate: string): OrdemProducao {
  const fromCreated = op.createdAt ? getLocalDateKey(op.createdAt) : fallbackDate;
  const resolvedDate = isValidIsoDate(op.dataProgramacao)
    ? op.dataProgramacao
    : isValidIsoDate(fromCreated)
    ? fromCreated
    : fallbackDate;

  const pesoUnitG =
    op.pesoTeoricoUnitarioG !== undefined
      ? op.pesoTeoricoUnitarioG
      : computeTheoreticalUnitWeightG(op.larguraCm, op.comprimentoCm, op.gramaturaGm2);
  const pesoTotalKg =
    op.pesoTeoricoTotalKg !== undefined
      ? op.pesoTeoricoTotalKg
      : computeTheoreticalWeightKg(pesoUnitG, op.quantidadeProgramada);

  return {
    ...op,
    dataProgramacao: resolvedDate,
    pesoTeoricoUnitarioG: pesoUnitG,
    pesoTeoricoTotalKg: pesoTotalKg,
    pesoRealPaletesKg:
      op.pesoRealPaletesKg !== undefined ? op.pesoRealPaletesKg : null,
    totalPaletesPesados:
      typeof op.totalPaletesPesados === "number" ? op.totalPaletesPesados : 0,
    paletesFonte: op.paletesFonte ?? null,
  };
}

function readStore(): LocalPcpStore {
  const today = getLocalDateKey(new Date());
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return {
        ops: [],
        bobinaCuts: [],
        bobinaSaldos: {},
        localWasteRecords: [],
        lastPublishedAt: null,
        lastPublishedProgramDate: null,
        sourceFileName: null,
      };
    }
    const raw = fs.readFileSync(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalPcpStore>;
    const rawOps = Array.isArray(parsed.ops) ? parsed.ops : [];
    return {
      ops: rawOps.map((o) => normalizeOp(o, today)),
      bobinaCuts: Array.isArray(parsed.bobinaCuts) ? parsed.bobinaCuts : [],
      bobinaSaldos:
        parsed.bobinaSaldos && typeof parsed.bobinaSaldos === "object"
          ? (parsed.bobinaSaldos as Record<string, BobinaSaldoSobra>)
          : {},
      localWasteRecords: Array.isArray(parsed.localWasteRecords)
        ? parsed.localWasteRecords
        : [],
      lastPublishedAt: parsed.lastPublishedAt || null,
      lastPublishedProgramDate: parsed.lastPublishedProgramDate || null,
      sourceFileName: parsed.sourceFileName || null,
    };
  } catch {
    return {
      ops: [],
      bobinaCuts: [],
      bobinaSaldos: {},
      localWasteRecords: [],
      lastPublishedAt: null,
      lastPublishedProgramDate: null,
      sourceFileName: null,
    };
  }
}

function writeStore(store: LocalPcpStore): void {
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), "utf8");
}

export function getLocalPcpStore(): LocalPcpStore {
  return readStore();
}

export function publishPcpBatchLocal(
  rows: ParsedPcpOpRow[],
  sourceFileName: string,
  programDate?: string | null,
  replaceScope: PcpReplaceScope = "same_day"
): LocalPcpStore {
  const store = readStore();
  const now = new Date().toISOString();
  const resolvedDate = isValidIsoDate(programDate)
    ? programDate
    : rows[0]?.dataProgramacao && isValidIsoDate(rows[0].dataProgramacao)
    ? rows[0].dataProgramacao
    : getLocalDateKey(new Date());

  if (replaceScope === "all") {
    store.ops = [];
    store.bobinaCuts = [];
    store.bobinaSaldos = {};
  } else if (replaceScope === "same_day") {
    const incomingKeys = new Set(
      rows.map((row) =>
        makeOpKey({
          machineId: row.machineId,
          dataProgramacao: isValidIsoDate(row.dataProgramacao)
            ? row.dataProgramacao
            : resolvedDate,
          numeroOp: row.numeroOp,
          componenteRaw: row.componenteRaw,
          dataEnvio: row.dataEnvio,
        })
      )
    );
    store.ops = store.ops.filter((o) => {
      if (o.dataProgramacao !== resolvedDate) return true;
      if (o.statusOp !== "aguardando" || o.quantidadeCortada > 0) return true;
      return incomingKeys.has(
        makeOpKey({
          machineId: o.machineId,
          dataProgramacao: o.dataProgramacao,
          numeroOp: o.numeroOp,
          componenteRaw: o.componenteRaw,
          dataEnvio: o.dataEnvio,
        })
      );
    });
  }

  for (const row of rows) {
    const rowDate = resolvedDate;
    const rowKey = makeOpKey({
      machineId: row.machineId,
      dataProgramacao: rowDate,
      numeroOp: row.numeroOp,
      componenteRaw: row.componenteRaw,
      dataEnvio: row.dataEnvio,
    });
    const existing = store.ops.find(
      (o) =>
        makeOpKey({
          machineId: o.machineId,
          dataProgramacao: o.dataProgramacao,
          numeroOp: o.numeroOp,
          componenteRaw: o.componenteRaw,
          dataEnvio: o.dataEnvio,
        }) === rowKey
    );

    if (existing) {
      // Preserva quantidadeCortada e status caso ja tenha sido concluida ou iniciada no tablet
      existing.dataProgramacao = rowDate;
      existing.ordemSequencial = row.ordemSequencial;
      existing.dataEnvio = row.dataEnvio;
      existing.fabrica = row.fabrica;
      existing.cliente = row.cliente;
      existing.codigoComponente = row.codigoComponente;
      existing.impressao = row.impressao;
      existing.codigoTecido = row.codigoTecido;
      existing.tecidoDescricao = row.tecidoDescricao;
      existing.codigoLiberado = row.codigoLiberado;
      existing.observacao = row.observacao;
      existing.comprimentoCm = row.comprimentoCm;
      existing.larguraCm = row.larguraCm;
      existing.gramaturaGm2 = row.gramaturaGm2;
      existing.tipoTecido = row.tipoTecido;
      existing.pesoTeoricoUnitarioG =
        row.pesoTeoricoUnitarioG ??
        computeTheoreticalUnitWeightG(row.larguraCm, row.comprimentoCm, row.gramaturaGm2);
      existing.pesoTeoricoTotalKg =
        row.pesoTeoricoTotalKg ??
        computeTheoreticalWeightKg(existing.pesoTeoricoUnitarioG, row.quantidadeProgramada);
      existing.quantidadeProgramada = row.quantidadeProgramada;
      existing.updatedAt = now;
    } else {
      // Nenhuma OP inicia em "em_producao" automaticamente ao carregar planilha: apenas quando o operador escolher no tablet
      const statusOp = row.initialStatus === "concluida" ? "concluida" : "aguardando";

      const pesoUnitG =
        row.pesoTeoricoUnitarioG ??
        computeTheoreticalUnitWeightG(row.larguraCm, row.comprimentoCm, row.gramaturaGm2);
      const pesoTotalKg =
        row.pesoTeoricoTotalKg ??
        computeTheoreticalWeightKg(pesoUnitG, row.quantidadeProgramada);

      store.ops.push({
        id: randomUUID(),
        machineId: row.machineId,
        machineCode: row.machineCode,
        dataProgramacao: rowDate,
        ordemSequencial: row.ordemSequencial,
        numeroOp: row.numeroOp,
        dataEnvio: row.dataEnvio,
        fabrica: row.fabrica,
        cliente: row.cliente,
        codigoComponente: row.codigoComponente,
        componenteRaw: row.componenteRaw,
        impressao: row.impressao,
        codigoTecido: row.codigoTecido,
        tecidoDescricao: row.tecidoDescricao,
        codigoLiberado: row.codigoLiberado,
        observacao: row.observacao,
        comprimentoCm: row.comprimentoCm,
        larguraCm: row.larguraCm,
        gramaturaGm2: row.gramaturaGm2,
        tipoTecido: row.tipoTecido,
        pesoTeoricoUnitarioG: pesoUnitG,
        pesoTeoricoTotalKg: pesoTotalKg,
        quantidadeProgramada: row.quantidadeProgramada,
        quantidadeCortada: 0,
        pesoRealPaletesKg: null,
        totalPaletesPesados: 0,
        paletesFonte: null,
        statusOp,
        startedAt: null,
        finishedAt: statusOp === "concluida" ? now : null,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  store.lastPublishedAt = now;
  store.lastPublishedProgramDate = resolvedDate;
  store.sourceFileName = sourceFileName;
  writeStore(store);
  return store;
}

export function selectActiveOpLocal(opId: string, machineId: string): LocalPcpStore {
  const store = readStore();
  const now = new Date().toISOString();

  for (const op of store.ops) {
    if (op.machineId !== machineId) continue;
    if (op.id === opId) {
      op.statusOp = "em_producao";
      op.startedAt = op.startedAt || now;
      op.finishedAt = null;
      op.updatedAt = now;
    } else if (op.statusOp === "em_producao") {
      // Ao trocar manualmente para outra OP: se a anterior ja bateu a meta, conclui; senao apenas pausa
      if (op.quantidadeCortada >= op.quantidadeProgramada) {
        op.statusOp = "concluida";
        op.finishedAt = now;
      } else {
        op.statusOp = "aguardando";
      }
      op.updatedAt = now;
    }
  }

  writeStore(store);
  return store;
}

export function recordBobinaCutLocal(params: {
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
}): { store: LocalPcpStore; updatedOp: OrdemProducao | null; cutRecord: OpBobinaCortada } {
  const store = readStore();
  const now = new Date().toISOString();

  const pecasBoas = Math.max(0, Math.round(params.quantidadePecasCortadas));
  const falhaTec = Math.max(0, Math.round(params.falhaTecelagem));
  const falhaCorte = Math.max(0, Math.round(params.falhaCorte));
  const emenda = Math.max(0, Math.round(params.emenda));
  const pecasResiduo = falhaTec + falhaCorte + emenda;

  const targetOp = store.ops.find((o) => o.id === params.opId) || null;
  const pesoUnitarioG =
    targetOp?.pesoTeoricoUnitarioG ??
    (targetOp
      ? computeTheoreticalUnitWeightG(
          targetOp.larguraCm,
          targetOp.comprimentoCm,
          targetOp.gramaturaGm2
        )
      : null);

  const rawPesoDw =
    params.pesoRealBobinaKg !== undefined &&
    params.pesoRealBobinaKg !== null &&
    Number.isFinite(Number(params.pesoRealBobinaKg))
      ? Number(Number(params.pesoRealBobinaKg).toFixed(2))
      : null;

  const rawMetrosDw =
    params.metrosBobinaDw !== undefined &&
    params.metrosBobinaDw !== null &&
    Number.isFinite(Number(params.metrosBobinaDw))
      ? Number(Number(params.metrosBobinaDw).toFixed(2))
      : null;

  // Se houver saldo real de sobra anterior desta bobina, usa o saldo como entrada atual (evita dupla contagem DW)
  const priorSaldo = store.bobinaSaldos?.[params.bobinaNumero] || null;
  const pesoEntradaUsed =
    priorSaldo && priorSaldo.pesoSaldoRealKg > 0 ? priorSaldo.pesoSaldoRealKg : rawPesoDw;
  const metrosEntradaUsed =
    priorSaldo &&
    priorSaldo.metrosSaldoEstimado !== null &&
    priorSaldo.metrosSaldoEstimado > 0
      ? priorSaldo.metrosSaldoEstimado
      : rawMetrosDw;

  const balance = computeBobinaMassBalance({
    comprimentoCm: targetOp?.comprimentoCm ?? null,
    pesoUnitarioG,
    pesoEntradaKg: pesoEntradaUsed,
    metrosEntrada: metrosEntradaUsed,
    quantidadeBoas: pecasBoas,
    quantidadeResiduos: pecasResiduo,
    teveSobra: Boolean(params.teveSobra),
    pesoRealDevolucaoKg:
      params.pesoRealDevolucaoKg !== undefined &&
      params.pesoRealDevolucaoKg !== null &&
      Number.isFinite(Number(params.pesoRealDevolucaoKg))
        ? Number(params.pesoRealDevolucaoKg)
        : null,
  });

  const cutRecord: OpBobinaCortada = {
    id: randomUUID(),
    opId: params.opId,
    machineId: params.machineId,
    bobinaNumero: params.bobinaNumero,
    quantidadePecasCortadas: pecasBoas,
    falhaTecelagem: falhaTec,
    falhaCorte,
    emenda,
    pesoUnitarioG,
    pesoTeoricoBoasKg: balance.pesoTeoricoBoasKg,
    pesoTeoricoResiduoKg: balance.pesoTeoricoResiduoKg,
    pesoTeoricoTotalKg: balance.pesoTeoricoTotalKg,
    pesoRealBobinaKg: pesoEntradaUsed,
    metrosBobinaDw: metrosEntradaUsed,
    codigoTearDw: params.codigoTearDw || null,
    diferencaPesoKg: balance.diferencaPesoKg,
    capacidadePecasBobina: balance.capacidadePecasBobina,
    metrosConsumidos: balance.metrosConsumidos,
    metrosSobraEsperada: balance.metrosSobraEsperada,
    pesoSobraEsperadaKg: balance.pesoSobraEsperadaKg,
    teveSobra: balance.teveSobra,
    pesoRealDevolucaoKg: balance.pesoRealDevolucaoKg,
    pesoRealConsumidoKg: balance.pesoRealConsumidoKg,
    pesoRealLiquidoPecasKg: balance.pesoRealLiquidoPecasKg,
    erroPesoBobinaKg: balance.erroPesoBobinaKg,
    erroPesoBobinaPct: balance.erroPesoBobinaPct,
    loggedAt: now,
  };

  store.bobinaCuts.unshift(cutRecord);

  // Atualiza estoque/saldo de sobra real da bobina para reutilizacao em outra OP
  if (!store.bobinaSaldos) {
    store.bobinaSaldos = {};
  }
  if (
    balance.teveSobra &&
    balance.pesoRealDevolucaoKg !== null &&
    balance.pesoRealDevolucaoKg > 0
  ) {
    store.bobinaSaldos[params.bobinaNumero] = {
      bobinaNumero: params.bobinaNumero,
      pesoOriginalDwKg: priorSaldo?.pesoOriginalDwKg ?? rawPesoDw,
      metrosOriginalDw: priorSaldo?.metrosOriginalDw ?? rawMetrosDw,
      pesoSaldoRealKg: balance.pesoRealDevolucaoKg,
      metrosSaldoEstimado: balance.metrosSobraEsperada,
      ultimaOpId: params.opId,
      updatedAt: now,
    };
  } else {
    delete store.bobinaSaldos[params.bobinaNumero];
  }

  // Sandbox local: grava os residuos da simulacao apenas no arquivo local (sem tocar no Supabase)
  const wasteEntries: Array<[WasteType, number]> = [
    ["falha_tecelagem", falhaTec],
    ["falha_corte", falhaCorte],
    ["emenda", emenda],
  ];
  for (const [wasteType, quantity] of wasteEntries) {
    if (quantity <= 0) continue;
    store.localWasteRecords.unshift({
      id: randomUUID(),
      machineId: params.machineId,
      wasteType,
      quantity,
      bobinaNumero: params.bobinaNumero,
      notes: targetOp
        ? `Simulação Local • OP ${targetOp.numeroOp} • Bobina ${params.bobinaNumero}`
        : `Simulação Local • Bobina ${params.bobinaNumero}`,
      loggedAt: now,
      createdAt: now,
    });
  }

  if (targetOp) {
    targetOp.quantidadeCortada += cutRecord.quantidadePecasCortadas;
    if (targetOp.statusOp === "aguardando") {
      targetOp.statusOp = "em_producao";
      targetOp.startedAt = targetOp.startedAt || now;
    }
    targetOp.updatedAt = now;
  }

  writeStore(store);
  return { store, updatedOp: targetOp, cutRecord };
}

export function finishOpLocal(opId: string): { store: LocalPcpStore; updatedOp: OrdemProducao | null } {
  const store = readStore();
  const now = new Date().toISOString();
  const targetOp = store.ops.find((o) => o.id === opId) || null;

  if (targetOp) {
    targetOp.statusOp = "concluida";
    targetOp.finishedAt = now;
    targetOp.updatedAt = now;
  }

  writeStore(store);
  return { store, updatedOp: targetOp };
}

export function setOpPaleteSimuladoLocal(params: {
  opId: string;
  pesoRealPaletesKg: number | null;
  totalPaletesPesados?: number;
}): { store: LocalPcpStore; updatedOp: OrdemProducao | null } {
  const store = readStore();
  const now = new Date().toISOString();
  const targetOp = store.ops.find((o) => o.id === params.opId) || null;

  if (targetOp) {
    const validPeso =
      params.pesoRealPaletesKg !== null &&
      Number.isFinite(params.pesoRealPaletesKg) &&
      params.pesoRealPaletesKg > 0
        ? Number(params.pesoRealPaletesKg.toFixed(2))
        : null;
    targetOp.pesoRealPaletesKg = validPeso;
    targetOp.totalPaletesPesados =
      validPeso !== null
        ? Math.max(1, Math.round(params.totalPaletesPesados ?? (targetOp.totalPaletesPesados || 1)))
        : 0;
    targetOp.paletesFonte = validPeso !== null ? "simulacao_local" : null;
    targetOp.updatedAt = now;
  }

  writeStore(store);
  return { store, updatedOp: targetOp };
}

export function clearDayPcpLocal(programDate: string): LocalPcpStore {
  const store = readStore();
  const removedIds = new Set(
    store.ops.filter((o) => o.dataProgramacao === programDate).map((o) => o.id)
  );
  const removedCutsKeys = new Set(
    store.bobinaCuts
      .filter((c) => removedIds.has(c.opId))
      .map((c) => `${c.machineId}::${c.bobinaNumero}`)
  );
  store.ops = store.ops.filter((o) => o.dataProgramacao !== programDate);
  store.bobinaCuts = store.bobinaCuts.filter((c) => !removedIds.has(c.opId));
  if (store.bobinaSaldos) {
    for (const [bobNum, saldo] of Object.entries(store.bobinaSaldos)) {
      if (removedIds.has(saldo.ultimaOpId)) {
        delete store.bobinaSaldos[bobNum];
      }
    }
  }
  const remainingCutKeys = new Set(
    store.bobinaCuts.map((c) => `${c.machineId}::${c.bobinaNumero}`)
  );
  store.localWasteRecords = store.localWasteRecords.filter(
    (w) =>
      !removedCutsKeys.has(`${w.machineId}::${w.bobinaNumero || ""}`) ||
      remainingCutKeys.has(`${w.machineId}::${w.bobinaNumero || ""}`)
  );
  writeStore(store);
  return store;
}

export function clearLocalPcpStore(): LocalPcpStore {
  const empty: LocalPcpStore = {
    ops: [],
    bobinaCuts: [],
    bobinaSaldos: {},
    localWasteRecords: [],
    lastPublishedAt: null,
    lastPublishedProgramDate: null,
    sourceFileName: null,
  };
  writeStore(empty);
  return empty;
}
