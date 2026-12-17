"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Factory,
  Layers,
  Play,
  Ruler,
  ShieldCheck,
} from "lucide-react";
import { OrdemProducao } from "@/types/pcp";
import { cn, formatIsoDatePtBr, getLocalDateKey } from "@/lib/utils";

interface OpSelectionScreenProps {
  machineId: string;
  machineCode: string;
  ops: OrdemProducao[];
  onSelectOp: (op: OrdemProducao) => void;
  onBackToSector: () => void;
  onOpenSafety: () => void;
  onOpenIt: () => void;
}

export function OpSelectionScreen({
  machineCode,
  ops,
  onSelectOp,
  onBackToSector,
  onOpenSafety,
  onOpenIt,
}: OpSelectionScreenProps) {
  const [dateFilter, setDateFilter] = useState<string>("all");
  const todayIso = useMemo(() => getLocalDateKey(new Date()), []);

  const availableDates = useMemo(() => {
    const counts = new Map<string, number>();
    for (const o of ops) {
      counts.set(o.dataProgramacao, (counts.get(o.dataProgramacao) || 0) + 1);
    }
    return [...counts.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => ({ date, count }));
  }, [ops]);

  const effectiveDateFilter =
    dateFilter !== "all" && availableDates.some((d) => d.date === dateFilter)
      ? dateFilter
      : "all";

  const opsFiltered = useMemo(() => {
    if (effectiveDateFilter === "all") return ops;
    return ops.filter((o) => o.dataProgramacao === effectiveDateFilter);
  }, [ops, effectiveDateFilter]);

  const stats = useMemo(() => {
    const totalOps = opsFiltered.length;
    const finishedOps = opsFiltered.filter((o) => o.statusOp === "concluida").length;
    const opsPct = totalOps > 0 ? (finishedOps / totalOps) * 100 : 0;
    const totalProg = opsFiltered.reduce((s, o) => s + o.quantidadeProgramada, 0);
    const totalCut = opsFiltered.reduce((s, o) => s + o.quantidadeCortada, 0);
    const qtyPct = totalProg > 0 ? Math.min(100, (totalCut / totalProg) * 100) : 0;
    return { totalOps, finishedOps, opsPct, totalProg, totalCut, qtyPct };
  }, [opsFiltered]);

  const sortedOps = useMemo(() => {
    const rank = { em_producao: 0, aguardando: 1, concluida: 2 };
    return [...opsFiltered].sort((a, b) => {
      if (rank[a.statusOp] !== rank[b.statusOp]) {
        return rank[a.statusOp] - rank[b.statusOp];
      }
      if (a.dataProgramacao !== b.dataProgramacao) {
        return a.dataProgramacao.localeCompare(b.dataProgramacao);
      }
      return a.ordemSequencial - b.ordemSequencial;
    });
  }, [opsFiltered]);

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden">
      {/* Barra Superior de Ações & Resumo da Máquina */}
      <div className="chrome-card bg-white p-3 sm:p-4 border border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl glossy-pill-blue text-white flex items-center justify-center font-mono font-black text-sm shrink-0 shadow-md">
            {machineCode}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-heading font-black text-base sm:text-lg text-slate-950 leading-none">
                Seleção de Ordem de Produção (OP)
              </h2>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300 text-[10px] font-black">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Segurança 3D Liberada</span>
              </span>
            </div>
            <p className="text-xs font-bold text-slate-600 mt-1">
              Escolha a OP programada pelo PCP para liberar a tela de apontamento de bobinas e peças cortadas.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={onOpenIt}
            className="glossy-pill glossy-pill-amber px-3 py-1.5 text-xs font-black text-slate-950 gap-1.5 cursor-pointer shadow-xs"
          >
            <BookOpen className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>IT 027 06 (3D)</span>
          </button>

          <button
            type="button"
            onClick={onOpenSafety}
            className="glossy-pill glossy-pill-white px-3 py-1.5 text-xs font-black text-slate-900 border border-slate-300 gap-1 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Rever Segurança</span>
          </button>

          <button
            type="button"
            onClick={onBackToSector}
            className="glossy-pill glossy-pill-white px-3 py-1.5 text-xs font-black text-slate-900 border border-slate-300 gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-slate-700" />
            <span>Setor 3D</span>
          </button>
        </div>
      </div>

      {/* KPIs Ao Vivo da Máquina */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 shrink-0">
        <div className="chrome-card bg-white px-4 py-2.5 border border-slate-200 flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase tracking-wider font-black text-slate-500 block">
              OPs Finalizadas ({machineCode})
            </span>
            <span className="font-mono font-black text-lg sm:text-xl text-slate-950">
              {stats.finishedOps} <span className="text-sm text-slate-500">/ {stats.totalOps} OPs</span>
            </span>
          </div>
          <span className="glossy-pill glossy-pill-blue px-3 py-1 text-xs font-mono font-black text-white">
            {stats.opsPct.toFixed(1)}%
          </span>
        </div>

        <div className="chrome-card bg-white px-4 py-2.5 border border-slate-200 sm:col-span-2 flex flex-col justify-center">
          <div className="flex items-center justify-between text-xs font-black mb-1.5">
            <span className="uppercase tracking-wider text-slate-600 text-[10px]">
              Volume Total Cortado da Programação ({machineCode})
            </span>
            <span className="font-mono text-slate-950">
              {stats.totalCut.toLocaleString("pt-BR")} / {stats.totalProg.toLocaleString("pt-BR")} peças ({stats.qtyPct.toFixed(1)}%)
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all duration-300"
              style={{ width: `${stats.qtyPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Filtro por Data de Programação (Multi-dias carregados pelo PCP) */}
      {availableDates.length > 0 && (
        <div className="chrome-card bg-white px-3 py-2 border border-slate-200 flex items-center gap-1.5 flex-wrap shrink-0">
          <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase text-slate-500 mr-1">
            <Calendar className="w-3.5 h-3.5 text-sky-600" />
            Programação:
          </span>
          <button
            type="button"
            onClick={() => setDateFilter("all")}
            className={cn(
              "glossy-pill px-3 py-1 text-[11px] font-black cursor-pointer",
              effectiveDateFilter === "all"
                ? "glossy-pill-navy text-white"
                : "glossy-pill-white text-slate-800 border border-slate-300"
            )}
          >
            Todos os Dias ({ops.length})
          </button>
          {availableDates.map((d) => (
            <button
              key={d.date}
              type="button"
              onClick={() => setDateFilter(d.date)}
              className={cn(
                "glossy-pill px-3 py-1 text-[11px] font-mono font-black cursor-pointer",
                effectiveDateFilter === d.date
                  ? "glossy-pill-blue text-white"
                  : "glossy-pill-white text-slate-800 border border-slate-300"
              )}
            >
              {formatIsoDatePtBr(d.date)}
              {d.date === todayIso ? " (Hoje)" : ""} ({d.count})
            </button>
          ))}
        </div>
      )}

      {/* Lista Rolável Interna das OPs (mantendo tela principal sem barra global) */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 space-y-2">
        {sortedOps.length === 0 ? (
          <div className="chrome-card bg-white p-8 text-center border-2 border-dashed border-slate-300 space-y-2">
            <ClipboardList className="w-10 h-10 text-slate-400 mx-auto" />
            <h3 className="font-heading font-black text-base text-slate-900">
              Nenhuma OP programada para {machineCode}
            </h3>
            <p className="text-xs font-medium text-slate-600 max-w-md mx-auto">
              Solicite ao PCP para carregar a planilha de programação no link dedicado (`/pcp`) e as OPs aparecerão aqui instantaneamente.
            </p>
          </div>
        ) : (
          sortedOps.map((op) => {
            const pct = Math.min(
              100,
              (op.quantidadeCortada / Math.max(1, op.quantidadeProgramada)) * 100
            );
            const isRunning = op.statusOp === "em_producao";
            const isDone = op.statusOp === "concluida";

            return (
              <div
                key={op.id}
                className={cn(
                  "chrome-card bg-white p-3.5 sm:p-4 border-2 transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-3",
                  isRunning
                    ? "border-sky-500 bg-sky-50/40 shadow-md ring-1 ring-sky-400/40"
                    : isDone
                    ? "border-emerald-200 bg-emerald-50/25 opacity-85"
                    : "border-slate-200 hover:border-slate-300"
                )}
              >
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-black text-xs px-2 py-0.5 rounded-md bg-slate-900 text-white">
                      #{op.ordemSequencial}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-100 border border-indigo-300 text-indigo-950 text-[10px] font-mono font-black">
                      <Calendar className="w-3 h-3 text-indigo-700" />
                      Prog: {formatIsoDatePtBr(op.dataProgramacao)}
                    </span>
                    <span className="font-mono font-black text-sm sm:text-base text-slate-950">
                      OP {op.numeroOp}
                    </span>
                    {isRunning && (
                      <span className="glossy-pill glossy-pill-blue px-2.5 py-0.5 text-[10px] font-black text-white">
                        EM PRODUÇÃO
                      </span>
                    )}
                    {isDone && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 text-[10px] font-black">
                        <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                        <span>CONCLUÍDA</span>
                      </span>
                    )}
                    {op.dataEnvio && (
                      <span className="text-[11px] font-mono font-bold text-slate-500">
                        Envio: {op.dataEnvio}
                      </span>
                    )}
                    {op.fabrica && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10px] font-black text-slate-700">
                        <Factory className="w-3 h-3 text-slate-500" />
                        {op.fabrica}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-slate-800">
                    <span>
                      Cliente: <strong className="text-slate-950">{op.cliente || "Não informado"}</strong>
                    </span>
                    {op.comprimentoCm && op.larguraCm && (
                      <span className="inline-flex items-center gap-1 text-sky-900 bg-sky-100/70 px-2 py-0.5 rounded-md font-mono text-[11px] font-black">
                        <Ruler className="w-3 h-3 text-sky-700" />
                        {op.larguraCm} x {op.comprimentoCm} cm
                        {op.gramaturaGm2 ? ` • ${op.gramaturaGm2} g/m²` : ""}
                      </span>
                    )}
                    {op.pesoTeoricoUnitarioG !== null && (
                      <span className="inline-flex items-center gap-1 text-emerald-900 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md font-mono text-[11px] font-black">
                        Peso:{" "}
                        {op.pesoTeoricoUnitarioG.toLocaleString("pt-BR", {
                          maximumFractionDigits: 0,
                        })}{" "}
                        g/pç
                        {op.pesoTeoricoTotalKg !== null
                          ? ` • OP: ${op.pesoTeoricoTotalKg.toLocaleString("pt-BR", {
                              maximumFractionDigits: 1,
                            })} kg`
                          : ""}
                      </span>
                    )}
                    {op.tipoTecido && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-slate-600">
                        <Layers className="w-3 h-3 text-slate-500" />
                        {op.tipoTecido}
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] font-medium text-slate-600 truncate">
                    {op.componenteRaw} {op.tecidoDescricao ? `• ${op.tecidoDescricao}` : ""}
                  </p>

                  {op.observacao && (
                    <p className="text-[11px] font-bold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1 inline-block">
                      Obs: {op.observacao}
                    </p>
                  )}

                  {/* Progresso ao Vivo da OP */}
                  <div className="pt-1">
                    <div className="flex items-center justify-between text-[11px] font-mono font-black mb-1">
                      <span className="text-slate-600">
                        Cortado:{" "}
                        <strong className="text-slate-950">
                          {op.quantidadeCortada.toLocaleString("pt-BR")}
                        </strong>{" "}
                        / {op.quantidadeProgramada.toLocaleString("pt-BR")} pçs
                      </span>
                      <span className={pct >= 100 ? "text-emerald-700" : "text-sky-800"}>
                        {pct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className={cn(
                          "h-full transition-all duration-300",
                          pct >= 100 ? "bg-emerald-500" : "bg-sky-600"
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="shrink-0 flex items-center">
                  <button
                    type="button"
                    onClick={() => onSelectOp(op)}
                    className={cn(
                      "glossy-pill w-full lg:w-auto px-5 py-3 text-xs sm:text-sm font-black gap-2 cursor-pointer shadow-sm",
                      isRunning
                        ? "glossy-pill-blue text-white"
                        : isDone
                        ? "glossy-pill-white text-slate-800 border border-slate-300"
                        : "glossy-pill-amber text-slate-950"
                    )}
                  >
                    <Play className="w-4 h-4 stroke-[2.5]" />
                    <span>
                      {isRunning
                        ? "Continuar OP"
                        : isDone
                        ? "Reabrir OP"
                        : "Iniciar esta OP"}
                    </span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
