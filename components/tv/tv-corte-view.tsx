"use client";

import React, { useMemo, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  ClipboardList,
  Cpu,
  PackageCheck,
  Ruler,
  Scale,
} from "lucide-react";
import { OpBobinaCortada, OrdemProducao } from "@/types/pcp";
import { SECTOR_BAYS_CATALOG } from "@/lib/pcp/cb-safety-it-catalog";
import { computeClosedLoopMassBalance } from "@/lib/pcp/componente-parser";
import { WasteRecord } from "@/types/waste";
import {
  cn,
  formatIsoDatePtBr,
  formatTimeExact,
  getLocalDateKey,
  isToday,
} from "@/lib/utils";

interface TvCorteViewProps {
  ops: OrdemProducao[];
  bobinaCuts: OpBobinaCortada[];
  wasteRecords: WasteRecord[];
}

export function TvCorteView({ ops, bobinaCuts, wasteRecords }: TvCorteViewProps) {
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

  const filteredOps = useMemo(() => {
    if (effectiveDateFilter === "all") return ops;
    return ops.filter((o) => o.dataProgramacao === effectiveDateFilter);
  }, [ops, effectiveDateFilter]);

  const opLookup = useMemo(() => {
    const m = new Map<string, OrdemProducao>();
    ops.forEach((o) => m.set(o.id, o));
    return m;
  }, [ops]);

  const filteredOpIds = useMemo(() => new Set(filteredOps.map((o) => o.id)), [filteredOps]);

  const filteredCuts = useMemo(() => {
    if (effectiveDateFilter === "all") return bobinaCuts;
    return bobinaCuts.filter((c) => filteredOpIds.has(c.opId));
  }, [bobinaCuts, effectiveDateFilter, filteredOpIds]);

  const globalStats = useMemo(() => {
    const totalOps = filteredOps.length;
    const finishedOps = filteredOps.filter((o) => o.statusOp === "concluida").length;
    const activeOps = filteredOps.filter((o) => o.statusOp === "em_producao").length;
    const opsPct = totalOps > 0 ? (finishedOps / totalOps) * 100 : 0;

    const totalProg = filteredOps.reduce((s, o) => s + o.quantidadeProgramada, 0);
    const totalCut = filteredOps.reduce((s, o) => s + o.quantidadeCortada, 0);
    const qtyPct = totalProg > 0 ? Math.min(100, (totalCut / totalProg) * 100) : 0;

    const totalProgKg = filteredOps.reduce((s, o) => s + (o.pesoTeoricoTotalKg || 0), 0);
    const totalCutKg = filteredOps.reduce((s, o) => {
      if (!o.pesoTeoricoUnitarioG) return s;
      return s + (o.pesoTeoricoUnitarioG * o.quantidadeCortada) / 1000;
    }, 0);

    const totalCutsCount = filteredCuts.length;
    const totalCutPiecesFromBobinas = filteredCuts.reduce(
      (s, c) => s + c.quantidadePecasCortadas,
      0
    );

    const totalPaletesPesados = filteredOps.reduce(
      (s, o) => s + (o.totalPaletesPesados || 0),
      0
    );
    const totalPesoPaletesKg = filteredOps.reduce(
      (s, o) => s + (o.pesoRealPaletesKg && o.pesoRealPaletesKg > 0 ? o.pesoRealPaletesKg : 0),
      0
    );

    const globalMass = computeClosedLoopMassBalance({
      cuts: filteredCuts,
      pesoRealPaletesKg: totalPesoPaletesKg > 0 ? totalPesoPaletesKg : null,
    });

    // Quando apenas parte das OPs tem paletes pesados, compara balanca apenas com o liquido dessas mesmas OPs
    const opsComPalete = filteredOps.filter(
      (o) => o.pesoRealPaletesKg !== null && o.pesoRealPaletesKg !== undefined && o.pesoRealPaletesKg > 0
    );
    const erroFocusMass =
      opsComPalete.length > 0
        ? computeClosedLoopMassBalance({
            cuts: filteredCuts.filter((c) => opsComPalete.some((o) => o.id === c.opId)),
            pesoRealPaletesKg: opsComPalete.reduce(
              (s, o) => s + (o.pesoRealPaletesKg || 0),
              0
            ),
          })
        : globalMass;

    const ftToday = filteredCuts.reduce((s, c) => s + (c.falhaTecelagem || 0), 0) ||
      wasteRecords
        .filter((r) => isToday(r.loggedAt) && r.wasteType === "falha_tecelagem")
        .reduce((s, r) => s + r.quantity, 0);
    const fcToday = filteredCuts.reduce((s, c) => s + (c.falhaCorte || 0), 0) ||
      wasteRecords
        .filter((r) => isToday(r.loggedAt) && r.wasteType === "falha_corte")
        .reduce((s, r) => s + r.quantity, 0);
    const emToday = filteredCuts.reduce((s, c) => s + (c.emenda || 0), 0) ||
      wasteRecords
        .filter((r) => isToday(r.loggedAt) && r.wasteType === "emenda")
        .reduce((s, r) => s + r.quantity, 0);

    return {
      totalOps,
      finishedOps,
      activeOps,
      opsPct,
      totalProg,
      totalCut,
      qtyPct,
      totalProgKg,
      totalCutKg,
      totalCutsCount,
      totalCutPiecesFromBobinas,
      totalPaletesPesados,
      totalPesoPaletesKg,
      globalMass,
      erroFocusMass,
      fcToday,
      ftToday,
      emToday,
    };
  }, [filteredOps, filteredCuts, wasteRecords]);

  const activeBays = useMemo(
    () => SECTOR_BAYS_CATALOG.filter((b) => b.isAvailable),
    []
  );

  const latestCuts = useMemo(() => filteredCuts.slice(0, 6), [filteredCuts]);

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-1.5 overflow-hidden">
      {/* Seletor Compacto de Dias Programados (Zero Scroll) */}
      {availableDates.length > 0 && (
        <div className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-xl bg-white border border-slate-200 shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase text-slate-500 mr-0.5">
              <Calendar className="w-3 h-3 text-sky-600" />
              Programações PCP:
            </span>
            <button
              type="button"
              onClick={() => setDateFilter("all")}
              className={cn(
                "px-2.5 py-0.5 rounded-full text-[10px] font-black cursor-pointer transition-colors",
                effectiveDateFilter === "all"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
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
                  "px-2.5 py-0.5 rounded-full text-[10px] font-mono font-black cursor-pointer transition-colors",
                  effectiveDateFilter === d.date
                    ? "bg-sky-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                )}
              >
                {formatIsoDatePtBr(d.date)}
                {d.date === todayIso ? " (Hoje)" : ""} ({d.count})
              </button>
            ))}
          </div>
          <span className="hidden md:inline text-[10px] font-bold text-slate-500">
            Exibindo:{" "}
            <strong className="text-slate-900">
              {effectiveDateFilter === "all"
                ? "Todas as datas carregadas"
                : `Dia ${formatIsoDatePtBr(effectiveDateFilter)}`}
            </strong>
          </span>
        </div>
      )}

      {/* 1. Barra de KPIs Globais do Corte BB (4 Cards Estrategicos) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2 shrink-0">
        {/* Card 1: Execucao de OPs e Paletes Pesados */}
        <div className="chrome-card bg-white p-2 xl:p-2.5 border border-slate-200 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[10px] uppercase tracking-wider font-black text-slate-500 flex items-center gap-1">
              <ClipboardList className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              OPs Finalizadas
            </span>
            <div className="font-mono font-black text-lg xl:text-2xl text-slate-950 leading-tight mt-0.5">
              {globalStats.finishedOps}{" "}
              <span className="text-xs xl:text-sm text-slate-500 font-bold">
                / {globalStats.totalOps}
              </span>
            </div>
            <span className="text-[10px] font-bold text-sky-700 block truncate">
              {globalStats.totalPesoPaletesKg > 0
                ? `${globalStats.activeOps} em corte • Paletes: ${globalStats.totalPaletesPesados} (${globalStats.totalPesoPaletesKg.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} kg)`
                : `${globalStats.activeOps} máquinas cortando agora`}
            </span>
          </div>
          <div className="px-2.5 py-1 rounded-xl bg-sky-50 border border-sky-200 font-mono font-black text-base xl:text-lg text-sky-800 shrink-0">
            {globalStats.opsPct.toFixed(0)}%
          </div>
        </div>

        {/* Card 2: Volume de Pecas e Peso Teorico */}
        <div className="chrome-card bg-white p-2 xl:p-2.5 border border-slate-200 flex flex-col justify-between gap-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] uppercase tracking-wider font-black text-slate-500 flex items-center gap-1 truncate">
              <PackageCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              Progresso Geral Corte
            </span>
            <span className="font-mono font-black text-sm text-emerald-700 shrink-0">
              {globalStats.qtyPct.toFixed(1)}%
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-1.5 flex-wrap">
            <div className="font-mono font-black text-base xl:text-lg text-slate-950 leading-tight">
              {globalStats.totalCut.toLocaleString("pt-BR")}{" "}
              <span className="text-[11px] text-slate-500 font-bold">
                / {globalStats.totalProg.toLocaleString("pt-BR")} pçs
              </span>
            </div>
            {globalStats.totalProgKg > 0 && (
              <span className="font-mono font-black text-[10px] text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                {globalStats.totalCutKg.toLocaleString("pt-BR", {
                  maximumFractionDigits: 0,
                })}{" "}
                /{" "}
                {globalStats.totalProgKg.toLocaleString("pt-BR", {
                  maximumFractionDigits: 0,
                })}{" "}
                kg
              </span>
            )}
          </div>
          <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all duration-300"
              style={{ width: `${globalStats.qtyPct}%` }}
            />
          </div>
        </div>

        {/* Card 3: Balanco Fechado de Massa (DW Consumido - Residuo vs Balanca / Teorico) */}
        <div className="chrome-card bg-white p-2 xl:p-2.5 border border-slate-200 flex flex-col justify-between gap-0.5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] uppercase tracking-wider font-black text-slate-500 flex items-center gap-1 truncate">
              <Scale className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              Balanço Massa ({globalStats.totalCutsCount} bob.)
            </span>
            <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-[9.5px] font-mono font-black text-slate-700 shrink-0">
              {globalStats.globalMass.pesoDevolucoesKg > 0
                ? `Sobra: -${globalStats.globalMass.pesoDevolucoesKg.toFixed(0)}kg`
                : `Res: -${globalStats.globalMass.pesoResiduosKg.toFixed(1)}kg`}
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-2">
            <div>
              <span className="text-[9.5px] font-bold text-slate-500 block leading-none">
                Líq. Bobinas (DW - Res.)
              </span>
              <span className="font-mono font-black text-base xl:text-lg text-sky-900 leading-tight">
                {globalStats.globalMass.temDwConsumido
                  ? `${globalStats.globalMass.pesoLiquidoBobinasKg.toLocaleString("pt-BR", {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })} kg`
                  : "Aguard. DW"}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[9.5px] font-bold text-slate-500 block leading-none">
                {globalStats.totalPesoPaletesKg > 0
                  ? "Balança Paletes (DW)"
                  : "Teórico Boas"}
              </span>
              <span className="font-mono font-black text-base xl:text-lg text-slate-950 leading-tight">
                {globalStats.totalPesoPaletesKg > 0
                  ? `${globalStats.totalPesoPaletesKg.toLocaleString("pt-BR", {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })} kg`
                  : `${globalStats.globalMass.pesoTeoricoBoasKg.toLocaleString("pt-BR", {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })} kg`}
              </span>
            </div>
          </div>

          <div className="text-[10px] font-mono font-bold text-slate-600 flex items-center justify-between truncate">
            <span>
              Cons. DW: {globalStats.globalMass.pesoConsumidoDwKg.toFixed(1)} kg
            </span>
            <span>Res: -{globalStats.globalMass.pesoResiduosKg.toFixed(1)} kg</span>
          </div>
        </div>

        {/* Card 4: ERRO (Peso Virtual +/- 5%) + Residuos */}
        <div
          className={cn(
            "chrome-card p-2 xl:p-2.5 border flex flex-col justify-between gap-0.5",
            globalStats.erroFocusMass.erroFinalPct === null
              ? "bg-white border-slate-200"
              : Math.abs(globalStats.erroFocusMass.erroFinalPct) <= 5
              ? "bg-emerald-50/40 border-emerald-300"
              : Math.abs(globalStats.erroFocusMass.erroFinalPct) <= 8
              ? "bg-amber-50/60 border-amber-300"
              : "bg-rose-50/70 border-rose-400"
          )}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] uppercase tracking-wider font-black text-slate-600 truncate">
              Erro / Peso Virtual (±5%)
            </span>
            <span
              className={cn(
                "px-2 py-0.5 rounded-full text-[9.5px] font-mono font-black border shrink-0",
                globalStats.erroFocusMass.erroFinalPct === null
                  ? "bg-slate-100 text-slate-600 border-slate-200"
                  : Math.abs(globalStats.erroFocusMass.erroFinalPct) <= 5
                  ? "bg-emerald-600 text-white border-emerald-700"
                  : Math.abs(globalStats.erroFocusMass.erroFinalPct) <= 8
                  ? "bg-amber-500 text-slate-950 border-amber-600"
                  : "bg-rose-600 text-white border-rose-700"
              )}
            >
              {globalStats.erroFocusMass.erroFinalPct === null
                ? "SEM BASE"
                : Math.abs(globalStats.erroFocusMass.erroFinalPct) <= 5
                ? "OK <=5%"
                : Math.abs(globalStats.erroFocusMass.erroFinalPct) <= 8
                ? "ALERTA"
                : "CRÍTICO"}
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono font-black text-base xl:text-lg text-slate-950 leading-tight">
              {globalStats.erroFocusMass.erroFinalKg !== null
                ? `${globalStats.erroFocusMass.erroFinalKg >= 0 ? "+" : ""}${globalStats.erroFocusMass.erroFinalKg.toLocaleString("pt-BR", {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  })} kg`
                : "0,0 kg"}
            </span>
            <span
              className={cn(
                "font-mono font-black text-base xl:text-lg leading-tight",
                globalStats.erroFocusMass.erroFinalPct === null
                  ? "text-slate-500"
                  : Math.abs(globalStats.erroFocusMass.erroFinalPct) <= 5
                  ? "text-emerald-700"
                  : Math.abs(globalStats.erroFocusMass.erroFinalPct) <= 8
                  ? "text-amber-800"
                  : "text-rose-700"
              )}
            >
              {globalStats.erroFocusMass.erroFinalPct !== null
                ? `${globalStats.erroFocusMass.erroFinalPct >= 0 ? "+" : ""}${globalStats.erroFocusMass.erroFinalPct.toFixed(1)}%`
                : "—"}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1 pt-0.5 text-[9.5px] font-mono font-black text-center">
            <span className="rounded bg-rose-100/80 text-rose-900 px-1 py-0.5">
              FT: {globalStats.ftToday}
            </span>
            <span className="rounded bg-amber-100/80 text-amber-900 px-1 py-0.5">
              FC: {globalStats.fcToday}
            </span>
            <span className="rounded bg-sky-100/80 text-sky-900 px-1 py-0.5">
              EM: {globalStats.emToday}
            </span>
          </div>
        </div>
      </section>

      {/* 2. Painel das 3 Máquinas CB-01, CB-02 e CB-03 Ao Vivo */}
      <section className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-3 gap-2">
        {activeBays.map((bay) => {
          const mOps = filteredOps
            .filter((o) => o.machineId === bay.id)
            .sort(
              (a, b) =>
                a.dataProgramacao.localeCompare(b.dataProgramacao) ||
                a.ordemSequencial - b.ordemSequencial
            );
          const runningOp =
            mOps.find((o) => o.statusOp === "em_producao") ||
            null;
          const queuedOps = mOps
            .filter((o) => o.statusOp === "aguardando")
            .slice(0, 3);
          const doneCount = mOps.filter((o) => o.statusOp === "concluida").length;
          const totalMachineProg = mOps.reduce((s, o) => s + o.quantidadeProgramada, 0);
          const totalMachineCut = mOps.reduce((s, o) => s + o.quantidadeCortada, 0);
          const machineQtyPct =
            totalMachineProg > 0
              ? Math.min(100, (totalMachineCut / totalMachineProg) * 100)
              : 0;

          const activePct = runningOp
            ? Math.min(
                100,
                (runningOp.quantidadeCortada / Math.max(1, runningOp.quantidadeProgramada)) *
                  100
              )
            : 0;

          const machineCuts = filteredCuts.filter((c) => c.machineId === bay.id);
          const lastCut = machineCuts[0] || null;
          const runningOpMass = runningOp
            ? computeClosedLoopMassBalance({
                cuts: machineCuts.filter((c) => c.opId === runningOp.id),
                pesoRealPaletesKg: runningOp.pesoRealPaletesKg,
              })
            : null;

          return (
            <div
              key={bay.id}
              className={cn(
                "chrome-card bg-white p-2.5 xl:p-3.5 border-2 flex flex-col gap-2 min-h-0 overflow-hidden",
                runningOp?.statusOp === "em_producao"
                  ? "border-sky-400 shadow-md"
                  : "border-slate-200"
              )}
            >
              {/* Topo da Maquina */}
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-xl glossy-pill-blue text-white flex items-center justify-center font-mono font-black text-xs shadow-xs shrink-0">
                    {bay.code}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-heading font-black text-xs xl:text-sm text-slate-950 leading-none truncate">
                      {bay.label}
                    </h3>
                    <span className="text-[10px] font-bold text-slate-500 block mt-0.5 truncate">
                      {doneCount}/{mOps.length} OPs • {machineQtyPct.toFixed(0)}% da fila
                    </span>
                  </div>
                </div>

                <span
                  className={cn(
                    "px-2 py-0.5 rounded-full text-[9.5px] font-black shrink-0",
                    runningOp?.statusOp === "em_producao"
                      ? "bg-emerald-100 text-emerald-900 border border-emerald-300"
                      : "bg-slate-100 text-slate-600 border border-slate-200"
                  )}
                >
                  {runningOp?.statusOp === "em_producao"
                    ? "EM PRODUÇÃO"
                    : mOps.length > 0 && doneCount === mOps.length
                    ? "FILA CONCLUÍDA"
                    : "AGUARDANDO"}
                </span>
              </div>

              {/* OP Ativa da Maquina (shrink-0 impede que invada ou sobreponha vizinhos) */}
              <div className="shrink-0">
                {runningOp ? (
                  <div className="p-2.5 xl:p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-mono font-black text-sm xl:text-base text-sky-900 truncate">
                          OP {runningOp.numeroOp}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-indigo-100 border border-indigo-200 text-indigo-900 font-mono text-[9px] font-black shrink-0">
                          {formatIsoDatePtBr(runningOp.dataProgramacao, true)}
                        </span>
                      </div>
                      <span className="font-mono font-black text-sm xl:text-base text-slate-950 shrink-0">
                        {activePct.toFixed(1)}%
                      </span>
                    </div>

                    <div className="text-[11px] xl:text-xs font-black text-slate-900 truncate">
                      Cliente: {runningOp.cliente || "—"}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono font-bold text-slate-600">
                      {runningOp.larguraCm && runningOp.comprimentoCm && (
                        <span className="inline-flex items-center gap-1 bg-white px-1.5 py-0.5 rounded-md border border-slate-200 text-slate-900">
                          <Ruler className="w-3 h-3 text-sky-600" />
                          {runningOp.larguraCm}x{runningOp.comprimentoCm} cm
                        </span>
                      )}
                      {runningOp.gramaturaGm2 && (
                        <span>{runningOp.gramaturaGm2} g/m²</span>
                      )}
                      {runningOp.pesoTeoricoUnitarioG !== null && (
                        <span className="inline-flex items-center gap-1 bg-emerald-50 px-1.5 py-0.5 rounded-md border border-emerald-200 text-emerald-900 font-black">
                          {runningOp.pesoTeoricoUnitarioG.toLocaleString("pt-BR", {
                            maximumFractionDigits: 0,
                          })}
                          g/pç
                        </span>
                      )}
                      {runningOpMass && runningOpMass.temPaletePesado && (
                        <span className="inline-flex items-center gap-1 bg-sky-50 px-1.5 py-0.5 rounded-md border border-sky-200 text-sky-900 font-black">
                          Paletes: {runningOpMass.pesoRealPaletesKg?.toFixed(0)}kg
                        </span>
                      )}
                      {runningOpMass && runningOpMass.erroFinalPct !== null && (
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border font-black",
                            Math.abs(runningOpMass.erroFinalPct) <= 5
                              ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                              : Math.abs(runningOpMass.erroFinalPct) <= 8
                              ? "bg-amber-50 border-amber-300 text-amber-900"
                              : "bg-rose-50 border-rose-300 text-rose-900"
                          )}
                        >
                          Erro: {runningOpMass.erroFinalPct >= 0 ? "+" : ""}
                          {runningOpMass.erroFinalPct.toFixed(1)}%
                        </span>
                      )}
                    </div>

                    <div className="space-y-1 pt-0.5">
                      <div className="flex items-center justify-between text-[11px] xl:text-xs font-mono font-black gap-2">
                        <span className="text-slate-600 truncate">
                          {runningOp.pesoTeoricoUnitarioG !== null &&
                          runningOp.pesoTeoricoTotalKg !== null
                            ? `${((runningOp.pesoTeoricoUnitarioG * runningOp.quantidadeCortada) / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} / ${runningOp.pesoTeoricoTotalKg.toLocaleString("pt-BR", { maximumFractionDigits: 0 })} kg`
                            : "Cortado"}
                        </span>
                        <span className="text-slate-950 shrink-0">
                          {runningOp.quantidadeCortada.toLocaleString("pt-BR")} /{" "}
                          {runningOp.quantidadeProgramada.toLocaleString("pt-BR")} pçs
                        </span>
                      </div>
                      <div className="w-full h-2.5 xl:h-3 rounded-full bg-white border border-slate-300 overflow-hidden">
                        <div
                          className={cn(
                            "h-full transition-all duration-300",
                            activePct >= 100
                              ? "bg-emerald-500"
                              : "bg-gradient-to-r from-sky-500 to-sky-600"
                          )}
                          style={{ width: `${activePct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center text-xs font-bold text-slate-600">
                    <Cpu className="w-5 h-5 text-slate-400 mx-auto mb-1" />
                    {mOps.length === 0
                      ? `Nenhuma OP carregada para ${bay.code}`
                      : doneCount === mOps.length
                      ? `Todas as ${mOps.length} OPs concluídas na ${bay.code}`
                      : "Aguardando operador iniciar OP no tablet"}
                  </div>
                )}
              </div>

              {/* Ultima Bobina + Proximas OPs da Fila (absorve o espaco restante com overflow seguro) */}
              <div className="flex-1 min-h-0 flex flex-col gap-1.5 pt-1.5 border-t border-slate-200 overflow-hidden">
                {lastCut && (
                  <div className="flex items-center justify-between gap-1.5 text-[10px] font-mono font-black bg-emerald-50 border border-emerald-200 rounded-lg px-2 py-1 text-emerald-950 shrink-0">
                    <span className="truncate">
                      Bob. {lastCut.bobinaNumero} (+{lastCut.quantidadePecasCortadas}pç)
                      {lastCut.teveSobra &&
                      lastCut.pesoRealDevolucaoKg !== null &&
                      lastCut.pesoRealDevolucaoKg !== undefined
                        ? ` • Sobra: ${lastCut.pesoRealDevolucaoKg.toFixed(1)}kg`
                        : ""}
                    </span>
                    <span className="shrink-0">
                      {lastCut.pesoRealConsumidoKg !== null &&
                      lastCut.pesoRealConsumidoKg !== undefined
                        ? `Cons:${lastCut.pesoRealConsumidoKg.toFixed(1)}kg`
                        : lastCut.pesoTeoricoTotalKg !== null
                        ? `Calc:${lastCut.pesoTeoricoTotalKg.toFixed(1)}kg`
                        : `+${lastCut.quantidadePecasCortadas} pçs`}
                      {lastCut.erroPesoBobinaPct !== null &&
                      lastCut.erroPesoBobinaPct !== undefined
                        ? ` • Err ${lastCut.erroPesoBobinaPct >= 0 ? "+" : ""}${lastCut.erroPesoBobinaPct.toFixed(1)}%`
                        : ""}
                    </span>
                  </div>
                )}

                <div className="text-[10px] font-black uppercase text-slate-500 shrink-0">
                  Próximas na fila ({queuedOps.length}):
                </div>
                {queuedOps.length === 0 ? (
                  <div className="text-[10px] font-bold text-slate-400 italic">
                    Sem OPs pendentes seguintes
                  </div>
                ) : (
                  <div className="flex-1 min-h-0 overflow-hidden space-y-1">
                    {queuedOps.map((q) => (
                      <div
                        key={q.id}
                        className="flex items-center justify-between text-[10px] font-bold bg-slate-50 rounded-lg px-2 py-1 border border-slate-200/80"
                      >
                        <span className="font-mono font-black text-slate-800 truncate">
                          [{formatIsoDatePtBr(q.dataProgramacao, true)}] {q.numeroOp} •{" "}
                          {q.cliente || "—"}
                        </span>
                        <span className="font-mono text-slate-600 shrink-0 ml-1">
                          {q.quantidadeProgramada.toLocaleString("pt-BR")} pçs
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* 3. Faixa Inferior Compacta: Últimas Bobinas, Sobra e Erro (Peso Virtual +/- 5%) */}
      <section className="chrome-card bg-white p-2 xl:p-2.5 border border-slate-200 shrink-0">
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span className="font-heading font-black text-xs text-slate-950">
              Últimas Bobinas Registradas — Consumo Líquido, Sobra Real & Erro (±5%)
            </span>
          </div>
          <span className="text-[10px] font-bold text-slate-500">
            Atualização instantânea
          </span>
        </div>

        {latestCuts.length === 0 ? (
          <div className="text-[11px] font-bold text-slate-500 py-1">
            Aguardando apontamento de bobinas cortadas pelos operadores do turno.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {latestCuts.map((c) => {
              const op = opLookup.get(c.opId);
              const totalRes = c.falhaTecelagem + c.falhaCorte + c.emenda;
              const consDw =
                c.pesoRealConsumidoKg !== null && c.pesoRealConsumidoKg !== undefined
                  ? c.pesoRealConsumidoKg
                  : c.pesoRealBobinaKg;
              const erroPct =
                c.erroPesoBobinaPct !== null && c.erroPesoBobinaPct !== undefined
                  ? c.erroPesoBobinaPct
                  : c.pesoTeoricoTotalKg !== null &&
                    consDw !== null &&
                    consDw > 0
                  ? ((c.pesoTeoricoTotalKg - consDw) / consDw) * 100
                  : null;
              return (
                <div
                  key={c.id}
                  className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-[10px] space-y-0.5"
                >
                  <div className="flex items-center justify-between font-mono font-black gap-1">
                    <span className="text-sky-800 truncate">
                      {op?.machineCode || c.machineId}
                      {c.codigoTearDw ? ` • ${c.codigoTearDw}` : ""}
                    </span>
                    <span className="text-slate-500 shrink-0">
                      {formatTimeExact(c.loggedAt).slice(0, 5)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono font-black text-slate-950 truncate">
                      {c.bobinaNumero}
                    </span>
                    {c.teveSobra &&
                      c.pesoRealDevolucaoKg !== null &&
                      c.pesoRealDevolucaoKg !== undefined && (
                        <span className="px-1 rounded bg-amber-100 text-amber-950 font-mono font-black text-[9px] shrink-0">
                          Sobra {c.pesoRealDevolucaoKg.toFixed(1)}kg
                        </span>
                      )}
                  </div>
                  <div className="flex items-center justify-between font-bold text-emerald-800">
                    <span>+{c.quantidadePecasCortadas} pçs</span>
                    <span className="text-amber-800 font-mono">Res: {totalRes}</span>
                  </div>
                  <div
                    className={cn(
                      "flex items-center justify-between font-mono text-[9.5px] font-black pt-0.5 border-t border-slate-200/80",
                      erroPct === null
                        ? "text-slate-500"
                        : Math.abs(erroPct) <= 5
                        ? "text-emerald-800"
                        : Math.abs(erroPct) <= 8
                        ? "text-amber-800"
                        : "text-rose-700"
                    )}
                  >
                    <span className="truncate">
                      Cons:{consDw !== null ? `${consDw.toFixed(1)}kg` : "DW —"} | Calc:
                      {c.pesoTeoricoTotalKg !== null
                        ? `${c.pesoTeoricoTotalKg.toFixed(1)}kg`
                        : "—"}
                    </span>
                    <span className="shrink-0 ml-1">
                      {erroPct !== null
                        ? `${erroPct >= 0 ? "+" : ""}${erroPct.toFixed(1)}%`
                        : ""}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
