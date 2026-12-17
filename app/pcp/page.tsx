"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Factory,
  FileSpreadsheet,
  Layers,
  Lock,
  RefreshCw,
  Ruler,
  Trash2,
  Upload,
} from "lucide-react";
import { OpBobinaCortada, OrdemProducao, PcpParseResult, PcpReplaceScope } from "@/types/pcp";
import { computeClosedLoopMassBalance } from "@/lib/pcp/componente-parser";
import {
  clearAllPcpTestData,
  clearPcpProgramDate,
  fetchPcpState,
  finishOrdemProducao,
  publishPcpOpsBatch,
  setOpPaleteSimulado,
  subscribePcpChanges,
} from "@/lib/supabase/pcp-service";
import { SECTOR_BAYS_CATALOG } from "@/lib/pcp/cb-safety-it-catalog";
import {
  addDaysIsoDate,
  cn,
  formatIsoDatePtBr,
  getLocalDateKey,
  isValidIsoDate,
} from "@/lib/utils";

export default function PcpAutomationPage() {
  const todayIso = useMemo(() => getLocalDateKey(new Date()), []);
  const tomorrowIso = useMemo(() => addDaysIsoDate(todayIso, 1), [todayIso]);

  const [ops, setOps] = useState<OrdemProducao[]>([]);
  const [bobinaCuts, setBobinaCuts] = useState<OpBobinaCortada[]>([]);
  const [paleteDrafts, setPaleteDrafts] = useState<Record<string, string>>({});
  const [savingPaleteOpId, setSavingPaleteOpId] = useState<string | null>(null);
  const [sourceFileName, setSourceFileName] = useState<string | null>(null);
  const [lastPublishedAt, setLastPublishedAt] = useState<string | null>(null);
  const [programDate, setProgramDate] = useState<string>(todayIso);
  const [previewResult, setPreviewResult] = useState<PcpParseResult | null>(null);
  const [replaceScope, setReplaceScope] = useState<PcpReplaceScope>("same_day");
  const [activeDateFilter, setActiveDateFilter] = useState<string>("all");
  const [activeTabMachine, setActiveTabMachine] = useState<string>("all");
  const [isParsing, setIsParsing] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  const loadState = useCallback(async () => {
    try {
      const snap = await fetchPcpState();
      setOps(snap.ops);
      setBobinaCuts(snap.bobinaCuts);
      setSourceFileName(snap.sourceFileName);
      setLastPublishedAt(snap.lastPublishedAt);
    } catch (err) {
      console.warn("Erro ao carregar estado PCP:", err);
    }
  }, []);

  useEffect(() => {
    const initialTimer = setTimeout(() => {
      void loadState();
    }, 0);
    const unsub = subscribePcpChanges(loadState);
    const interval = setInterval(loadState, 3000);
    return () => {
      clearTimeout(initialTimer);
      unsub();
      clearInterval(interval);
    };
  }, [loadState]);

  const notify = (text: string, isError = false) => {
    setStatusMsg({ text, isError });
    setTimeout(() => setStatusMsg(null), 5000);
  };

  const handleFileUpload = async (file: File) => {
    if (!isValidIsoDate(programDate)) {
      notify("Selecione uma Data da Programação válida antes de carregar o arquivo.", true);
      return;
    }
    setIsParsing(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("programDate", programDate);
      const res = await fetch("/api/pcp/parse-xlsx", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Erro ao ler planilha Excel.");
      }
      setPreviewResult(json.data as PcpParseResult);
      notify(
        `Planilha "${file.name}" extraída para ${formatIsoDatePtBr(programDate)}: ${(json.data as PcpParseResult).rows.length} OPs encontradas para CB-01, CB-02 e CB-03.`
      );
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : "Falha no upload do Excel.", true);
    } finally {
      setIsParsing(false);
    }
  };

  const handleLoadReferenceSpreadsheet = async () => {
    if (!isValidIsoDate(programDate)) {
      notify("Selecione uma Data da Programação válida antes de carregar a planilha.", true);
      return;
    }
    setIsParsing(true);
    try {
      const res = await fetch("/api/pcp/parse-xlsx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ useReferenceFile: true, programDate }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Falha ao ler planilha de referência local.");
      }
      const data = json.data as PcpParseResult;
      setPreviewResult(data);
      notify(
        `Planilha local "${data.fileName}" lida para ${formatIsoDatePtBr(programDate)}: ${data.rows.length} OPs extraídas (CB-01: ${data.countsByMachine.m1 || 0}, CB-02: ${data.countsByMachine.m2 || 0}, CB-03: ${data.countsByMachine.m3 || 0}).`
      );
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : "Erro ao carregar planilha modelo.", true);
    } finally {
      setIsParsing(false);
    }
  };

  const handlePublish = async () => {
    if (!previewResult || previewResult.rows.length === 0) return;
    if (!isValidIsoDate(programDate)) {
      notify("Informe uma Data da Programação válida antes de publicar.", true);
      return;
    }
    setIsPublishing(true);
    try {
      const datedRows = previewResult.rows.map((r) => ({
        ...r,
        dataProgramacao: programDate,
      }));
      const snap = await publishPcpOpsBatch(
        datedRows,
        previewResult.fileName,
        programDate,
        replaceScope
      );
      setOps(snap.ops);
      setBobinaCuts(snap.bobinaCuts);
      setSourceFileName(snap.sourceFileName);
      setLastPublishedAt(snap.lastPublishedAt);
      setActiveDateFilter(programDate);
      setPreviewResult(null);
      notify(
        `Programação do dia ${formatIsoDatePtBr(programDate)} publicada! As OPs já estão disponíveis nos Tablets após o Treinamento de Segurança.`
      );
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : "Erro ao publicar programação.", true);
    } finally {
      setIsPublishing(false);
    }
  };

  const handleClearDay = async (targetDate: string) => {
    const snap = await clearPcpProgramDate(targetDate);
    setOps(snap.ops);
    setBobinaCuts(snap.bobinaCuts);
    setActiveDateFilter("all");
    notify(`Programação do dia ${formatIsoDatePtBr(targetDate)} removida.`);
  };

  const handleClearAll = async () => {
    const snap = await clearAllPcpTestData();
    setOps(snap.ops);
    setBobinaCuts(snap.bobinaCuts);
    setSourceFileName(null);
    setLastPublishedAt(null);
    setActiveDateFilter("all");
    notify("Fila de testes local limpa.");
  };

  const handleForceFinishOp = async (opId: string) => {
    await finishOrdemProducao(opId);
    await loadState();
    notify("OP marcada como concluída.");
  };

  const handleSavePaleteSimulado = async (op: OrdemProducao, clear = false) => {
    const raw = (paleteDrafts[op.id] ?? "").trim().replace(",", ".");
    const parsedVal = clear ? null : Number(raw);
    if (!clear && (!raw || !Number.isFinite(parsedVal) || (parsedVal as number) <= 0)) {
      notify("Informe um peso de paletes valido (kg) maior que 0 para simular.", true);
      return;
    }
    try {
      setSavingPaleteOpId(op.id);
      const res = await setOpPaleteSimulado(op.id, parsedVal, 1);
      setOps(res.snapshot.ops);
      setBobinaCuts(res.snapshot.bobinaCuts);
      if (clear) {
        setPaleteDrafts((prev) => {
          const next = { ...prev };
          delete next[op.id];
          return next;
        });
      }
      notify(
        clear
          ? `Simulação de balança removida da OP ${op.numeroOp}.`
          : `Balança simulada (${(parsedVal as number).toFixed(1)} kg) salva na OP ${op.numeroOp}.`
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erro ao simular peso da balança.", true);
    } finally {
      setSavingPaleteOpId(null);
    }
  };

  // Datas disponíveis na fila publicada
  const availableProgramDates = useMemo(() => {
    const counts = new Map<string, number>();
    for (const o of ops) {
      counts.set(o.dataProgramacao, (counts.get(o.dataProgramacao) || 0) + 1);
    }
    return [...counts.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => ({ date, count }));
  }, [ops]);

  const effectiveDateFilter =
    activeDateFilter !== "all" && availableProgramDates.some((d) => d.date === activeDateFilter)
      ? activeDateFilter
      : "all";

  const opsByDate = useMemo(() => {
    if (effectiveDateFilter === "all") return ops;
    return ops.filter((o) => o.dataProgramacao === effectiveDateFilter);
  }, [ops, effectiveDateFilter]);

  // KPIs ao vivo do PCP (sobre a data selecionada ou todas)
  const liveKpis = useMemo(() => {
    const totalOps = opsByDate.length;
    const finishedOps = opsByDate.filter((o) => o.statusOp === "concluida").length;
    const activeOps = opsByDate.filter((o) => o.statusOp === "em_producao").length;
    const opsPct = totalOps > 0 ? (finishedOps / totalOps) * 100 : 0;

    const totalProg = opsByDate.reduce((s, o) => s + o.quantidadeProgramada, 0);
    const totalCut = opsByDate.reduce((s, o) => s + o.quantidadeCortada, 0);
    const piecesPct = totalProg > 0 ? Math.min(100, (totalCut / totalProg) * 100) : 0;

    const totalProgKg = opsByDate.reduce((s, o) => s + (o.pesoTeoricoTotalKg || 0), 0);
    const totalCutKg = opsByDate.reduce((s, o) => {
      if (!o.pesoTeoricoUnitarioG) return s;
      return s + (o.pesoTeoricoUnitarioG * o.quantidadeCortada) / 1000;
    }, 0);

    return {
      totalOps,
      finishedOps,
      activeOps,
      opsPct,
      totalProg,
      totalCut,
      piecesPct,
      totalProgKg,
      totalCutKg,
    };
  }, [opsByDate]);

  const filteredOps = useMemo(() => {
    const list =
      activeTabMachine === "all"
        ? opsByDate
        : opsByDate.filter((o) => o.machineId === activeTabMachine);
    return [...list].sort((a, b) => {
      if (a.dataProgramacao !== b.dataProgramacao) {
        return a.dataProgramacao.localeCompare(b.dataProgramacao);
      }
      if (a.machineCode !== b.machineCode) return a.machineCode.localeCompare(b.machineCode);
      return a.ordemSequencial - b.ordemSequencial;
    });
  }, [opsByDate, activeTabMachine]);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-950 p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Cabeçalho Exclusivo PCP */}
        <header className="chrome-card bg-white p-4 sm:p-6 border border-slate-200 flex flex-wrap items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl glossy-pill-navy text-white flex items-center justify-center shadow-md shrink-0">
              <FileSpreadsheet className="w-6 h-6 text-sky-400" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-heading font-black text-xl sm:text-2xl text-slate-950 leading-none">
                  Automação PCP — Programação de Corte Big-Bag
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-mono font-black">
                  <Lock className="w-3 h-3 text-amber-400" />
                  <span>ACESSO VIA LINK (/pcp)</span>
                </span>
              </div>
              <p className="text-xs sm:text-sm font-bold text-slate-600 mt-1">
                Carregue a planilha FGR 095 (.xlsx) para disponibilizar automaticamente as OPs de{" "}
                <strong className="text-slate-950">CB-01, CB-02 e CB-03</strong> nos tablets e acompanhar a execução ao vivo.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/terminal"
              className="glossy-pill glossy-pill-white px-4 py-2 text-xs font-black text-slate-900 border border-slate-300"
            >
              Abrir Modo Tablet (/terminal)
            </Link>
            <Link
              href="/tv"
              className="glossy-pill glossy-pill-blue px-4 py-2 text-xs font-black text-white"
            >
              Abrir Modo TV (/tv)
            </Link>
          </div>
        </header>

        {statusMsg && (
          <div
            className={cn(
              "chrome-card p-3.5 border-2 font-heading font-black text-xs sm:text-sm flex items-center gap-2.5",
              statusMsg.isError
                ? "bg-rose-50 border-rose-400 text-rose-950"
                : "bg-emerald-50 border-emerald-400 text-emerald-950"
            )}
          >
            {statusMsg.isError ? (
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            )}
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* Área de Upload e Extração Dinâmica Excel */}
        <section className="chrome-card bg-white p-5 sm:p-6 border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div>
              <h2 className="font-heading font-black text-base sm:text-lg text-slate-950">
                1. Carregar Planilha Excel da Programação (.xlsx)
              </h2>
              <p className="text-xs font-bold text-slate-600">
                Lê dinamicamente as abas <code>MAQ 01</code>, <code>MAQ 02</code> e <code>MAQ 03</code> extraindo OP, Cliente, Tecido, Dimensões e Meta.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                disabled={isParsing}
                onClick={handleLoadReferenceSpreadsheet}
                className="glossy-pill glossy-pill-amber px-4 py-2 text-xs font-black text-slate-950 gap-1.5 cursor-pointer shadow-xs"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>
                  {isParsing ? "Lendo..." : "Carregar Planilha Modelo Local (ref/)"}
                </span>
              </button>

              {ops.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="glossy-pill glossy-pill-white px-3.5 py-2 text-xs font-black text-rose-700 border border-rose-200 gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Limpar Fila Teste</span>
                </button>
              )}
            </div>
          </div>

          {/* Seletor Obrigatório da Data da Programação (Multi-dias) */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-sky-50/70 border border-sky-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl glossy-pill-blue text-white flex items-center justify-center shrink-0">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <label
                  htmlFor="pcp-program-date"
                  className="font-heading font-black text-xs sm:text-sm text-slate-950 block"
                >
                  Data desta Programação (Obrigatória)
                </label>
                <span className="text-[11px] font-bold text-slate-600 block">
                  Indique a qual dia pertence o arquivo abaixo para manter múltiplas diárias organizadas.
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setProgramDate(todayIso)}
                className={cn(
                  "glossy-pill px-3 py-1.5 text-xs font-black cursor-pointer",
                  programDate === todayIso
                    ? "glossy-pill-blue text-white"
                    : "glossy-pill-white text-slate-800 border border-slate-300"
                )}
              >
                Hoje ({formatIsoDatePtBr(todayIso, true)})
              </button>
              <button
                type="button"
                onClick={() => setProgramDate(tomorrowIso)}
                className={cn(
                  "glossy-pill px-3 py-1.5 text-xs font-black cursor-pointer",
                  programDate === tomorrowIso
                    ? "glossy-pill-blue text-white"
                    : "glossy-pill-white text-slate-800 border border-slate-300"
                )}
              >
                Amanhã ({formatIsoDatePtBr(tomorrowIso, true)})
              </button>
              <input
                id="pcp-program-date"
                type="date"
                value={programDate}
                onChange={(e) => setProgramDate(e.target.value)}
                className="px-3 py-1.5 rounded-xl border-2 border-sky-400 bg-white font-mono font-black text-xs sm:text-sm text-slate-950 shadow-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <label className="flex flex-col items-center justify-center p-6 sm:p-8 rounded-2xl border-2 border-dashed border-sky-300 bg-sky-50/40 hover:bg-sky-50/80 transition-colors cursor-pointer text-center gap-2">
            <input
              type="file"
              accept=".xlsx"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFileUpload(f);
                e.currentTarget.value = "";
              }}
            />
            <div className="w-12 h-12 rounded-2xl glossy-pill-blue text-white flex items-center justify-center shadow-md">
              <Upload className="w-6 h-6" />
            </div>
            <div className="font-heading font-black text-sm sm:text-base text-slate-950">
              Clique aqui para selecionar a planilha Excel (.xlsx) para o dia {formatIsoDatePtBr(programDate)}
            </div>
            <span className="text-xs font-bold text-slate-500">
              Formato suportado: FGR_095_Programação_Corte (.xlsx)
            </span>
          </label>

          {/* Pré-visualização antes de Publicar */}
          {previewResult && (
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border-2 border-sky-400 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full bg-sky-600 text-white text-[10px] font-black uppercase">
                      Pré-visualização ({previewResult.fileName})
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-100 border border-indigo-300 text-indigo-950 text-[10px] font-mono font-black">
                      <Calendar className="w-3 h-3 text-indigo-700" />
                      Programação: {formatIsoDatePtBr(programDate)}
                    </span>
                    {previewResult.detectedFileDate &&
                      previewResult.detectedFileDate !== programDate && (
                        <button
                          type="button"
                          onClick={() => setProgramDate(previewResult.detectedFileDate!)}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 hover:bg-amber-200 border border-amber-400 text-amber-950 text-[10px] font-black cursor-pointer transition-colors"
                        >
                          Arquivo indica {formatIsoDatePtBr(previewResult.detectedFileDate)} — Aplicar esta data
                        </button>
                      )}
                  </div>
                  <h3 className="font-heading font-black text-base text-slate-950">
                    {previewResult.rows.length} Ordens de Produção prontas para o dia{" "}
                    {formatIsoDatePtBr(programDate)}
                  </h3>
                  <p className="text-xs font-bold text-slate-600">
                    CB-01 (MAQ 01): {previewResult.countsByMachine.m1 || 0} • CB-02 (MAQ 02):{" "}
                    {previewResult.countsByMachine.m2 || 0} • CB-03 (MAQ 03):{" "}
                    {previewResult.countsByMachine.m3 || 0}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                  <select
                    aria-label="Modo de publicação da programação"
                    value={replaceScope}
                    onChange={(e) => setReplaceScope(e.target.value as PcpReplaceScope)}
                    className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-black text-slate-800 cursor-pointer"
                  >
                    <option value="same_day">
                      Atualizar apenas dia {formatIsoDatePtBr(programDate, true)} (mantém outros dias)
                    </option>
                    <option value="merge">
                      Mesclar sem remover OPs do dia {formatIsoDatePtBr(programDate, true)}
                    </option>
                    <option value="all">Substituir tudo (apaga outros dias)</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => setPreviewResult(null)}
                    className="glossy-pill glossy-pill-white px-3.5 py-2 text-xs font-black text-slate-700 border border-slate-300 cursor-pointer"
                  >
                    Descartar
                  </button>

                  <button
                    type="button"
                    disabled={isPublishing}
                    onClick={handlePublish}
                    className="glossy-pill glossy-pill-blue px-5 py-2.5 text-xs sm:text-sm font-black text-white gap-1.5 shadow-md cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {isPublishing
                        ? "Publicando..."
                        : `Publicar Dia ${formatIsoDatePtBr(programDate, true)}`}
                    </span>
                  </button>
                </div>
              </div>

              <div className="max-h-64 overflow-y-auto custom-scrollbar rounded-xl border border-slate-200 bg-white">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-100 sticky top-0 text-[10px] uppercase font-black text-slate-600">
                    <tr>
                      <th className="p-2.5">Máq.</th>
                      <th className="p-2.5">Data Prog.</th>
                      <th className="p-2.5">Seq.</th>
                      <th className="p-2.5">OP</th>
                      <th className="p-2.5">Envio</th>
                      <th className="p-2.5">Cliente</th>
                      <th className="p-2.5">Dimensões</th>
                      <th className="p-2.5 text-right">Peso Teórico</th>
                      <th className="p-2.5 text-right">Qtd. Prog.</th>
                      <th className="p-2.5">Status Planilha</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {previewResult.rows.map((r, idx) => (
                      <tr key={`${r.machineId}-${r.numeroOp}-${idx}`} className="hover:bg-slate-50">
                        <td className="p-2.5 font-mono font-black text-sky-800">{r.machineCode}</td>
                        <td className="p-2.5 font-mono font-bold text-indigo-800">
                          {formatIsoDatePtBr(programDate, true)}
                        </td>
                        <td className="p-2.5 font-mono text-slate-500">#{r.ordemSequencial}</td>
                        <td className="p-2.5 font-mono font-black text-slate-950">{r.numeroOp}</td>
                        <td className="p-2.5 font-mono text-slate-600">{r.dataEnvio || "—"}</td>
                        <td className="p-2.5 font-bold text-slate-900">{r.cliente || "—"}</td>
                        <td className="p-2.5 font-mono text-slate-700">
                          {r.larguraCm && r.comprimentoCm
                            ? `${r.larguraCm}x${r.comprimentoCm}cm • ${r.gramaturaGm2 || "?"}g`
                            : r.componenteRaw.slice(0, 26)}
                        </td>
                        <td className="p-2.5 text-right font-mono text-emerald-800 whitespace-nowrap">
                          {r.pesoTeoricoUnitarioG !== null && r.pesoTeoricoTotalKg !== null ? (
                            <span>
                              {r.pesoTeoricoUnitarioG.toLocaleString("pt-BR", {
                                maximumFractionDigits: 0,
                              })}
                              g/pç •{" "}
                              <strong>
                                {r.pesoTeoricoTotalKg.toLocaleString("pt-BR", {
                                  maximumFractionDigits: 1,
                                })}{" "}
                                kg
                              </strong>
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="p-2.5 text-right font-mono font-black text-slate-950">
                          {r.quantidadeProgramada.toLocaleString("pt-BR")}
                        </td>
                        <td className="p-2.5">
                          <span
                            className={cn(
                              "px-2 py-0.5 rounded-full text-[10px] font-black",
                              r.initialStatus === "em_producao"
                                ? "bg-sky-100 text-sky-900"
                                : "bg-slate-100 text-slate-700"
                            )}
                          >
                            {r.initialStatus === "em_producao" ? "Em Produção" : "Aguardando"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        {/* Indicadores de Execução Ao Vivo (crescendo conforme operadores apontam) */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="chrome-card bg-white p-4 border border-slate-200 flex items-center justify-between">
            <div>
              <span className="text-[11px] uppercase font-black text-slate-500 block">
                OPs Finalizadas vs. Total
              </span>
              <span className="font-mono font-black text-2xl text-slate-950">
                {liveKpis.finishedOps}{" "}
                <span className="text-base text-slate-500">/ {liveKpis.totalOps} OPs</span>
              </span>
              <span className="block text-[11px] font-bold text-sky-700 mt-0.5">
                {liveKpis.activeOps} em corte neste momento
              </span>
            </div>
            <div className="w-16 h-16 rounded-2xl bg-sky-50 border border-sky-200 flex flex-col items-center justify-center font-mono font-black text-sky-800">
              <span className="text-base">{liveKpis.opsPct.toFixed(0)}%</span>
              <span className="text-[9px] uppercase">OPs</span>
            </div>
          </div>

          <div className="chrome-card bg-white p-4 border border-slate-200 md:col-span-2 flex flex-col justify-center">
            <div className="flex items-center justify-between mb-2">
              <div>
                <span className="text-[11px] uppercase font-black text-slate-500 block">
                  Percentual Geral de Peças e Peso Teórico (Ao Vivo)
                </span>
                <div className="flex items-baseline gap-3 flex-wrap">
                  <span className="font-mono font-black text-xl text-slate-950">
                    {liveKpis.totalCut.toLocaleString("pt-BR")} /{" "}
                    {liveKpis.totalProg.toLocaleString("pt-BR")} peças
                  </span>
                  {liveKpis.totalProgKg > 0 && (
                    <span className="font-mono font-bold text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                      Peso:{" "}
                      {liveKpis.totalCutKg.toLocaleString("pt-BR", {
                        maximumFractionDigits: 1,
                      })}{" "}
                      /{" "}
                      {liveKpis.totalProgKg.toLocaleString("pt-BR", {
                        maximumFractionDigits: 1,
                      })}{" "}
                      kg
                    </span>
                  )}
                </div>
              </div>
              <span className="glossy-pill glossy-pill-blue px-3.5 py-1 text-sm font-mono font-black text-white">
                {liveKpis.piecesPct.toFixed(1)}%
              </span>
            </div>
            <div className="w-full h-3.5 rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all duration-300"
                style={{ width: `${liveKpis.piecesPct}%` }}
              />
            </div>
            {lastPublishedAt && (
              <span className="text-[10px] font-bold text-slate-500 mt-2">
                Última publicação: {new Date(lastPublishedAt).toLocaleString("pt-BR")} • Origem:{" "}
                {sourceFileName || "Planilha Excel"}
              </span>
            )}
          </div>
        </section>

        {/* Tabela Ao Vivo por Máquina */}
        <section className="chrome-card bg-white p-5 border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-sky-700" />
              <h2 className="font-heading font-black text-base sm:text-lg text-slate-950">
                2. Fila Publicada e Progresso Ao Vivo por Máquina
              </h2>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { id: "all", label: "Todas" },
                ...SECTOR_BAYS_CATALOG.filter((b) => b.isAvailable).map((b) => ({
                  id: b.id,
                  label: b.code,
                })),
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTabMachine(t.id)}
                  className={cn(
                    "glossy-pill px-3.5 py-1 text-xs font-black cursor-pointer",
                    activeTabMachine === t.id
                      ? "glossy-pill-blue text-white"
                      : "glossy-pill-white text-slate-800 border border-slate-300"
                  )}
                >
                  {t.label}
                </button>
              ))}

              <button
                type="button"
                onClick={loadState}
                className="glossy-pill glossy-pill-white px-2.5 py-1 text-xs font-black text-slate-700 border border-slate-300 cursor-pointer"
                title="Atualizar dados agora"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Filtro por Data de Programação (Multi-Dias) */}
          {availableProgramDates.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="inline-flex items-center gap-1 text-[11px] font-black uppercase text-slate-500 mr-1">
                  <Calendar className="w-3.5 h-3.5 text-sky-600" />
                  Dias Carregados:
                </span>
                <button
                  type="button"
                  onClick={() => setActiveDateFilter("all")}
                  className={cn(
                    "glossy-pill px-3 py-1 text-xs font-black cursor-pointer",
                    effectiveDateFilter === "all"
                      ? "glossy-pill-navy text-white"
                      : "glossy-pill-white text-slate-800 border border-slate-300"
                  )}
                >
                  Todos os Dias ({ops.length})
                </button>
                {availableProgramDates.map((d) => (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => setActiveDateFilter(d.date)}
                    className={cn(
                      "glossy-pill px-3 py-1 text-xs font-mono font-black cursor-pointer",
                      effectiveDateFilter === d.date
                        ? "glossy-pill-blue text-white"
                        : "glossy-pill-white text-slate-800 border border-slate-300"
                    )}
                  >
                    {formatIsoDatePtBr(d.date)} ({d.count})
                  </button>
                ))}
              </div>

              {effectiveDateFilter !== "all" && (
                <button
                  type="button"
                  onClick={() => handleClearDay(effectiveDateFilter)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-[11px] font-black cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Limpar dia {formatIsoDatePtBr(effectiveDateFilter, true)}</span>
                </button>
              )}
            </div>
          )}

          {filteredOps.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-slate-50 border border-slate-200 text-sm font-bold text-slate-600">
              Nenhuma OP publicada no sistema ainda. Use o botão acima para carregar a planilha modelo ou enviar o arquivo Excel.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {filteredOps.map((op) => {
                const pct = Math.min(
                  100,
                  (op.quantidadeCortada / Math.max(1, op.quantidadeProgramada)) * 100
                );
                const opCuts = bobinaCuts.filter((c) => c.opId === op.id);
                const massBalance = computeClosedLoopMassBalance({
                  cuts: opCuts,
                  pesoRealPaletesKg: op.pesoRealPaletesKg,
                });
                const draftVal =
                  paleteDrafts[op.id] !== undefined
                    ? paleteDrafts[op.id]
                    : op.pesoRealPaletesKg !== null && op.pesoRealPaletesKg !== undefined
                    ? String(op.pesoRealPaletesKg)
                    : "";
                return (
                  <div
                    key={op.id}
                    className={cn(
                      "p-4 rounded-2xl border-2 space-y-2 transition-all",
                      op.statusOp === "em_producao"
                        ? "border-sky-400 bg-sky-50/35"
                        : op.statusOp === "concluida"
                        ? "border-emerald-300 bg-emerald-50/25"
                        : "border-slate-200 bg-white"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="glossy-pill glossy-pill-navy px-2.5 py-0.5 text-[10px] font-mono text-white">
                          {op.machineCode}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-100 border border-indigo-300 text-indigo-950 text-[10px] font-mono font-black">
                          <Calendar className="w-3 h-3 text-indigo-700" />
                          Prog: {formatIsoDatePtBr(op.dataProgramacao)}
                        </span>
                        <span className="font-mono font-black text-sm text-slate-950">
                          OP {op.numeroOp}
                        </span>
                        {op.statusOp === "em_producao" && (
                          <span className="px-2 py-0.5 rounded-full bg-sky-600 text-white text-[10px] font-black">
                            EM PRODUÇÃO
                          </span>
                        )}
                        {op.statusOp === "concluida" && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black">
                            FINALIZADA
                          </span>
                        )}
                      </div>

                      {op.statusOp !== "concluida" && (
                        <button
                          type="button"
                          onClick={() => handleForceFinishOp(op.id)}
                          className="text-[10px] font-black text-slate-600 hover:text-emerald-700 underline cursor-pointer"
                        >
                          Finalizar manual
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-slate-700">
                      <span className="inline-flex items-center gap-1">
                        <Factory className="w-3.5 h-3.5 text-slate-500" />
                        {op.cliente || "—"} ({op.fabrica || "—"})
                      </span>
                      {op.larguraCm && op.comprimentoCm && (
                        <span className="inline-flex items-center gap-1 font-mono text-sky-900">
                          <Ruler className="w-3.5 h-3.5 text-sky-600" />
                          {op.larguraCm}x{op.comprimentoCm}cm
                        </span>
                      )}
                      {op.pesoTeoricoUnitarioG !== null && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 font-mono text-[11px] font-black text-emerald-900">
                          Unit.:{" "}
                          {op.pesoTeoricoUnitarioG.toLocaleString("pt-BR", {
                            maximumFractionDigits: 0,
                          })}
                          g • Total:{" "}
                          {(op.pesoTeoricoTotalKg || 0).toLocaleString("pt-BR", {
                            maximumFractionDigits: 1,
                          })}{" "}
                          kg
                        </span>
                      )}
                      {op.tipoTecido && (
                        <span className="inline-flex items-center gap-1 font-mono text-slate-500">
                          <Layers className="w-3.5 h-3.5" />
                          {op.tipoTecido}
                        </span>
                      )}
                    </div>

                    <div className="pt-1">
                      <div className="flex items-center justify-between text-xs font-mono font-black mb-1">
                        <span>
                          {op.quantidadeCortada.toLocaleString("pt-BR")} /{" "}
                          {op.quantidadeProgramada.toLocaleString("pt-BR")} peças
                        </span>
                        <span className={pct >= 100 ? "text-emerald-700" : "text-sky-800"}>
                          {pct.toFixed(1)}%
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={cn(
                            "h-full transition-all duration-300",
                            pct >= 100 ? "bg-emerald-500" : "bg-sky-600"
                          )}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {/* Balanco Massa DW + Paletes + Simulador Local (enquanto TI conclui DW de paletes) */}
                    {(opCuts.length > 0 || op.quantidadeCortada > 0 || op.pesoRealPaletesKg) && (
                      <div className="pt-2 border-t border-slate-200/80 space-y-1.5 text-[11px]">
                        <div className="flex flex-wrap items-center justify-between gap-2 font-mono font-bold text-slate-700">
                          <div className="flex flex-wrap items-center gap-2">
                            <span>
                              Cons. DW:{" "}
                              <strong className="text-slate-950">
                                {massBalance.pesoConsumidoDwKg.toFixed(1)} kg
                              </strong>
                            </span>
                            {massBalance.pesoDevolucoesKg > 0 && (
                              <span className="text-amber-800">
                                Devol.: -{massBalance.pesoDevolucoesKg.toFixed(1)} kg
                              </span>
                            )}
                            <span>
                              Res.:{" "}
                              <strong className="text-rose-800">
                                -{massBalance.pesoResiduosKg.toFixed(1)} kg
                              </strong>
                            </span>
                            <span>
                              Líq. DW:{" "}
                              <strong className="text-sky-900">
                                {massBalance.pesoLiquidoBobinasKg.toFixed(1)} kg
                              </strong>
                            </span>
                          </div>

                          {massBalance.erroFinalPct !== null && massBalance.erroFinalKg !== null && (
                            <span
                              className={cn(
                                "px-2 py-0.5 rounded font-black border",
                                Math.abs(massBalance.erroFinalPct) <= 5
                                  ? "bg-emerald-50 text-emerald-900 border-emerald-300"
                                  : Math.abs(massBalance.erroFinalPct) <= 8
                                  ? "bg-amber-50 text-amber-900 border-amber-300"
                                  : "bg-rose-50 text-rose-900 border-rose-300"
                              )}
                            >
                              Erro ({massBalance.temPaletePesado ? "Balança" : "Teórico"}):{" "}
                              {massBalance.erroFinalKg >= 0 ? "+" : ""}
                              {massBalance.erroFinalKg.toFixed(1)} kg (
                              {massBalance.erroFinalPct >= 0 ? "+" : ""}
                              {massBalance.erroFinalPct.toFixed(1)}%)
                            </span>
                          )}
                        </div>

                        {op.paletesFonte === "dw" ? (
                          <div className="text-[10.5px] font-mono font-black text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1">
                            Balança DW Oficial: {op.totalPaletesPesados || 1} palete(s) •{" "}
                            {(op.pesoRealPaletesKg || 0).toFixed(1)} kg
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                            <span className="text-[10px] font-black text-slate-600 uppercase">
                              Simular Balança Paletes (DW Pendente TI):
                            </span>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                step="0.1"
                                min="0"
                                value={draftVal}
                                onChange={(e) =>
                                  setPaleteDrafts((prev) => ({
                                    ...prev,
                                    [op.id]: e.target.value,
                                  }))
                                }
                                placeholder="kg na balança"
                                className="w-28 px-2 py-0.5 rounded border border-slate-300 bg-white font-mono text-xs font-black text-slate-900"
                              />
                              <button
                                type="button"
                                disabled={savingPaleteOpId === op.id}
                                onClick={() => void handleSavePaleteSimulado(op, false)}
                                className="px-2.5 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white font-black text-[10px] cursor-pointer disabled:opacity-50"
                              >
                                Aplicar
                              </button>
                              {op.pesoRealPaletesKg !== null &&
                                op.pesoRealPaletesKg !== undefined && (
                                  <button
                                    type="button"
                                    disabled={savingPaleteOpId === op.id}
                                    onClick={() => void handleSavePaleteSimulado(op, true)}
                                    className="px-2 py-0.5 rounded bg-slate-200 hover:bg-slate-300 text-slate-800 font-black text-[10px] cursor-pointer"
                                  >
                                    Limpar
                                  </button>
                                )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
