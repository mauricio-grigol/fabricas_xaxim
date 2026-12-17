"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  ClipboardList,
  Cpu,
  Layers,
  PackageCheck,
  QrCode,
  Scale,
  Scissors,
  Search,
  ShieldAlert,
} from "lucide-react";
import { OpBobinaCortada, OrdemProducao } from "@/types/pcp";
import { WasteRecord } from "@/types/waste";
import { SECTOR_BAYS_CATALOG } from "@/lib/pcp/cb-safety-it-catalog";
import { computeClosedLoopMassBalance } from "@/lib/pcp/componente-parser";
import { cn, formatIsoDatePtBr, formatTimeExact, getLocalDateKey } from "@/lib/utils";

interface CorteDashboardViewProps {
  ops: OrdemProducao[];
  bobinaCuts: OpBobinaCortada[];
  localWasteRecords: WasteRecord[];
}

export function CorteDashboardView({
  ops,
  bobinaCuts,
  localWasteRecords,
}: CorteDashboardViewProps) {
  const [dateFilter, setDateFilter] = useState<string>("all");
  const [machineFilter, setMachineFilter] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const todayIso = useMemo(() => getLocalDateKey(new Date()), []);

  const availableDates = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of ops) {
      map.set(o.dataProgramacao, (map.get(o.dataProgramacao) || 0) + 1);
    }
    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => ({ date, count }));
  }, [ops]);

  const effectiveDateFilter =
    dateFilter !== "all" && availableDates.some((d) => d.date === dateFilter)
      ? dateFilter
      : "all";

  const filteredOps = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return ops.filter((o) => {
      if (effectiveDateFilter !== "all" && o.dataProgramacao !== effectiveDateFilter) {
        return false;
      }
      if (machineFilter !== "all" && o.machineId !== machineFilter) {
        return false;
      }
      if (q) {
        const matchOp = o.numeroOp.toLowerCase().includes(q);
        const matchClient = (o.cliente || "").toLowerCase().includes(q);
        const matchComp = o.componenteRaw.toLowerCase().includes(q);
        const hasCutMatch = bobinaCuts.some(
          (c) => c.opId === o.id && c.bobinaNumero.toLowerCase().includes(q)
        );
        if (!matchOp && !matchClient && !matchComp && !hasCutMatch) return false;
      }
      return true;
    });
  }, [ops, bobinaCuts, effectiveDateFilter, machineFilter, searchTerm]);

  const filteredOpIds = useMemo(() => new Set(filteredOps.map((o) => o.id)), [filteredOps]);

  const opLookup = useMemo(() => {
    const m = new Map<string, OrdemProducao>();
    ops.forEach((o) => m.set(o.id, o));
    return m;
  }, [ops]);

  const filteredCuts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return bobinaCuts.filter((c) => {
      if (effectiveDateFilter !== "all" && !filteredOpIds.has(c.opId)) return false;
      if (machineFilter !== "all" && c.machineId !== machineFilter) return false;
      if (q) {
        const parentOp = opLookup.get(c.opId);
        const matchBob = c.bobinaNumero.toLowerCase().includes(q);
        const matchOp = parentOp?.numeroOp.toLowerCase().includes(q);
        const matchCli = (parentOp?.cliente || "").toLowerCase().includes(q);
        if (!matchBob && !matchOp && !matchCli) return false;
      }
      return true;
    });
  }, [bobinaCuts, effectiveDateFilter, filteredOpIds, machineFilter, searchTerm, opLookup]);

  const kpis = useMemo(() => {
    const totalOps = filteredOps.length;
    const finishedOps = filteredOps.filter((o) => o.statusOp === "concluida").length;
    const activeOps = filteredOps.filter((o) => o.statusOp === "em_producao").length;
    const opsPct = totalOps > 0 ? (finishedOps / totalOps) * 100 : 0;

    const totalProg = filteredOps.reduce((s, o) => s + o.quantidadeProgramada, 0);
    const totalCut = filteredOps.reduce((s, o) => s + o.quantidadeCortada, 0);
    const piecesPct = totalProg > 0 ? Math.min(100, (totalCut / totalProg) * 100) : 0;

    const totalProgKg = filteredOps.reduce((s, o) => s + (o.pesoTeoricoTotalKg || 0), 0);
    const totalCutKg = filteredOps.reduce((s, o) => {
      if (!o.pesoTeoricoUnitarioG) return s;
      return s + (o.pesoTeoricoUnitarioG * o.quantidadeCortada) / 1000;
    }, 0);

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

    const opsComPalete = filteredOps.filter(
      (o) =>
        o.pesoRealPaletesKg !== null &&
        o.pesoRealPaletesKg !== undefined &&
        o.pesoRealPaletesKg > 0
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

    const ftTotal = filteredCuts.reduce((s, c) => s + (c.falhaTecelagem || 0), 0);
    const fcTotal = filteredCuts.reduce((s, c) => s + (c.falhaCorte || 0), 0);
    const emTotal = filteredCuts.reduce((s, c) => s + (c.emenda || 0), 0);
    const totalResPcs = ftTotal + fcTotal + emTotal;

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
      totalPaletesPesados,
      totalPesoPaletesKg,
      globalMass,
      erroFocusMass,
      ftTotal,
      fcTotal,
      emTotal,
      totalResPcs,
      wasteLogCount: localWasteRecords.length,
    };
  }, [filteredOps, filteredCuts, localWasteRecords.length]);

  const activeBays = useMemo(
    () => SECTOR_BAYS_CATALOG.filter((b) => b.isAvailable),
    []
  );

  return (
    <div className="space-y-5">
      {/* 1. Filtros Analiticos do Setor Corte BB */}
      <section className="chrome-card bg-white p-3 sm:p-4 border border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-black text-slate-700">
            <Calendar className="w-4 h-4 text-sky-600" />
            <span>Data:</span>
          </div>
          <select
            value={effectiveDateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="text-xs px-3 py-1.5 rounded-full border-2 border-slate-300 bg-white text-slate-950 font-mono font-black focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            <option value="all">Todas as datas ({ops.length} OPs)</option>
            {availableDates.map((d) => (
              <option key={d.date} value={d.date}>
                {formatIsoDatePtBr(d.date)}
                {d.date === todayIso ? " (Hoje)" : ""} ({d.count})
              </option>
            ))}
          </select>

          <select
            value={machineFilter}
            onChange={(e) => setMachineFilter(e.target.value)}
            className="text-xs px-3 py-1.5 rounded-full border-2 border-slate-300 bg-white text-slate-950 font-mono font-black focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            <option value="all">Todas as Máquinas (CB-01..03)</option>
            {activeBays.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} — {b.label}
              </option>
            ))}
          </select>
        </div>

        <div className="relative min-w-[220px] flex-1 sm:flex-initial sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filtrar OP, cliente ou bobina..."
            className="w-full pl-8 pr-3 py-1.5 text-xs font-mono font-bold rounded-full border-2 border-slate-300 bg-white text-slate-950 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>
      </section>

      {/* 2. 6 KPIs Executivos do Setor de Corte BB */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {/* Card 1: Execucao de OPs */}
            <div className="chrome-card bg-white p-4 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase font-black text-slate-500 flex items-center gap-1.5">
                  <ClipboardList className="w-4 h-4 text-sky-600" />
                  Execução de OPs
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-sky-50 border border-sky-200 font-mono font-black text-xs text-sky-800">
                  {kpis.opsPct.toFixed(0)}%
                </span>
              </div>
              <div className="font-mono font-black text-2xl text-slate-950">
                {kpis.finishedOps}{" "}
                <span className="text-sm font-bold text-slate-500">
                  / {kpis.totalOps} concluídas
                </span>
              </div>
              <div className="text-xs font-bold text-sky-700">
                {kpis.activeOps} em corte no momento •{" "}
                {Math.max(0, kpis.totalOps - kpis.finishedOps - kpis.activeOps)} aguardando fila
              </div>
            </div>

            {/* Card 2: Volume & Peso Teorico */}
            <div className="chrome-card bg-white p-4 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase font-black text-slate-500 flex items-center gap-1.5">
                  <PackageCheck className="w-4 h-4 text-emerald-600" />
                  Volume de Corte & Peso Teórico
                </span>
                <span className="font-mono font-black text-xs text-emerald-700">
                  {kpis.piecesPct.toFixed(1)}%
                </span>
              </div>
              <div className="font-mono font-black text-2xl text-slate-950">
                {kpis.totalCut.toLocaleString("pt-BR")}{" "}
                <span className="text-sm font-bold text-slate-500">
                  / {kpis.totalProg.toLocaleString("pt-BR")} pçs
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-sky-500 to-emerald-500"
                  style={{ width: `${kpis.piecesPct}%` }}
                />
              </div>
              <div className="text-xs font-mono font-bold text-slate-600">
                Teórico: {kpis.totalCutKg.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg de{" "}
                {kpis.totalProgKg.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg prog.
              </div>
            </div>

            {/* Card 3: Entrada Liquida de Bobinas (DW - Sobras - Residuos) */}
            <div className="chrome-card bg-white p-4 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase font-black text-slate-500 flex items-center gap-1.5">
                  <QrCode className="w-4 h-4 text-amber-600" />
                  Consumo Líquido DW ({filteredCuts.length} bob.)
                </span>
                {kpis.globalMass.pesoDevolucoesKg > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 font-mono font-black text-[10px] text-amber-900">
                    Sobras: -{kpis.globalMass.pesoDevolucoesKg.toFixed(1)} kg
                  </span>
                )}
              </div>
              <div className="font-mono font-black text-2xl text-sky-900">
                {kpis.globalMass.temDwConsumido
                  ? `${kpis.globalMass.pesoLiquidoBobinasKg.toLocaleString("pt-BR", {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })} kg`
                  : "Aguard. DW"}
              </div>
              <div className="text-xs font-mono font-bold text-slate-600">
                Bruto DW: {kpis.globalMass.pesoEntradaBrutoDwKg.toFixed(1)} kg • Cons.:{" "}
                {kpis.globalMass.pesoConsumidoDwKg.toFixed(1)} kg • Res.: -
                {kpis.globalMass.pesoResiduosKg.toFixed(1)} kg
              </div>
            </div>

            {/* Card 4: Balanca de Paletes Cortados (DW) */}
            <div className="chrome-card bg-white p-4 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase font-black text-slate-500 flex items-center gap-1.5">
                  <Scale className="w-4 h-4 text-indigo-600" />
                  Balança de Paletes (DW / Sim.)
                </span>
                <span className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 font-mono font-black text-[10px] text-indigo-900">
                  {kpis.totalPaletesPesados} palete(s)
                </span>
              </div>
              <div className="font-mono font-black text-2xl text-slate-950">
                {kpis.totalPesoPaletesKg > 0
                  ? `${kpis.totalPesoPaletesKg.toLocaleString("pt-BR", {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })} kg`
                  : "Aguard. DW TI"}
              </div>
              <div className="text-xs font-bold text-slate-600">
                {kpis.totalPesoPaletesKg > 0
                  ? "Peso real pesado dos paletes batendo contra o líquido DW."
                  : "Comparando provisoriamente contra o Teórico Cortado (aguardando view DW de paletes)."}
              </div>
            </div>

            {/* Card 5: Indicador Estrategico de ERRO / Peso Virtual (±5%) */}
            <div
              className={cn(
                "chrome-card p-4 border-2 space-y-2",
                kpis.erroFocusMass.erroFinalPct === null
                  ? "bg-white border-slate-200"
                  : Math.abs(kpis.erroFocusMass.erroFinalPct) <= 5
                  ? "bg-emerald-50/40 border-emerald-300"
                  : Math.abs(kpis.erroFocusMass.erroFinalPct) <= 8
                  ? "bg-amber-50/60 border-amber-300"
                  : "bg-rose-50/70 border-rose-400"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase font-black text-slate-700">
                  Erro / Peso Virtual (±5%)
                </span>
                <span
                  className={cn(
                    "px-2.5 py-0.5 rounded-full font-mono font-black text-[10px]",
                    kpis.erroFocusMass.erroFinalPct === null
                      ? "bg-slate-200 text-slate-700"
                      : Math.abs(kpis.erroFocusMass.erroFinalPct) <= 5
                      ? "bg-emerald-600 text-white"
                      : Math.abs(kpis.erroFocusMass.erroFinalPct) <= 8
                      ? "bg-amber-500 text-slate-950"
                      : "bg-rose-600 text-white"
                  )}
                >
                  {kpis.erroFocusMass.erroFinalPct === null
                    ? "SEM BASE"
                    : Math.abs(kpis.erroFocusMass.erroFinalPct) <= 5
                    ? "DENTRO (±5%)"
                    : Math.abs(kpis.erroFocusMass.erroFinalPct) <= 8
                    ? "ALERTA (>5%)"
                    : "CRÍTICO (>8%)"}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-mono font-black text-2xl text-slate-950">
                  {kpis.erroFocusMass.erroFinalKg !== null
                    ? `${kpis.erroFocusMass.erroFinalKg >= 0 ? "+" : ""}${kpis.erroFocusMass.erroFinalKg.toFixed(1)} kg`
                    : "0,0 kg"}
                </span>
                <span className="font-mono font-black text-lg text-slate-900">
                  {kpis.erroFocusMass.erroFinalPct !== null
                    ? `${kpis.erroFocusMass.erroFinalPct >= 0 ? "+" : ""}${kpis.erroFocusMass.erroFinalPct.toFixed(1)}%`
                    : "—"}
                </span>
              </div>
              <div className="text-xs font-bold text-slate-600">
                Diferença não materializada entre entrada DW, sobras, resíduos e saída final.
              </div>
            </div>

            {/* Card 6: Residuos no Corte */}
            <div className="chrome-card bg-white p-4 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase font-black text-slate-500">
                  Resíduos Apontados no Corte
                </span>
                <span className="font-mono font-black text-xs text-rose-700">
                  {kpis.totalResPcs} pçs ({kpis.globalMass.pesoResiduosKg.toFixed(1)} kg)
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-2 text-center">
                  <span className="text-[10px] font-black text-rose-700 flex items-center justify-center gap-1">
                    <ShieldAlert className="w-3 h-3" /> FT
                  </span>
                  <span className="font-mono font-black text-lg text-rose-950">
                    {kpis.ftTotal}
                  </span>
                </div>
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-2 text-center">
                  <span className="text-[10px] font-black text-amber-700 flex items-center justify-center gap-1">
                    <Scissors className="w-3 h-3" /> FC
                  </span>
                  <span className="font-mono font-black text-lg text-amber-950">
                    {kpis.fcTotal}
                  </span>
                </div>
                <div className="rounded-xl bg-sky-50 border border-sky-200 p-2 text-center">
                  <span className="text-[10px] font-black text-sky-700 flex items-center justify-center gap-1">
                    <Layers className="w-3 h-3" /> EM
                  </span>
                  <span className="font-mono font-black text-lg text-sky-950">
                    {kpis.emTotal}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* 3. Painel por Maquina (CB-01, CB-02, CB-03) */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {activeBays.map((bay) => {
              const mOps = filteredOps.filter((o) => o.machineId === bay.id);
              const mCuts = filteredCuts.filter((c) => c.machineId === bay.id);
              const runningOp = mOps.find((o) => o.statusOp === "em_producao") || null;
              const done = mOps.filter((o) => o.statusOp === "concluida").length;
              const totalP = mOps.reduce((s, o) => s + o.quantidadeProgramada, 0);
              const totalC = mOps.reduce((s, o) => s + o.quantidadeCortada, 0);
              const pct = totalP > 0 ? Math.min(100, (totalC / totalP) * 100) : 0;
              const mPaleteKg = mOps.reduce(
                (s, o) => s + (o.pesoRealPaletesKg && o.pesoRealPaletesKg > 0 ? o.pesoRealPaletesKg : 0),
                0
              );
              const mMass = computeClosedLoopMassBalance({
                cuts: mCuts,
                pesoRealPaletesKg: mPaleteKg > 0 ? mPaleteKg : null,
              });

              return (
                <div
                  key={bay.id}
                  className={cn(
                    "chrome-card bg-white p-4 border-2 space-y-3",
                    runningOp ? "border-sky-400" : "border-slate-200"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl glossy-pill-blue text-white flex items-center justify-center font-mono font-black text-xs">
                        {bay.code}
                      </div>
                      <div>
                        <h3 className="font-heading font-black text-sm text-slate-950">
                          {bay.label}
                        </h3>
                        <span className="text-[11px] font-bold text-slate-500">
                          {done}/{mOps.length} OPs • {totalC.toLocaleString("pt-BR")} /{" "}
                          {totalP.toLocaleString("pt-BR")} pçs
                        </span>
                      </div>
                    </div>
                    <span className="font-mono font-black text-sm text-sky-800">
                      {pct.toFixed(0)}%
                    </span>
                  </div>

                  {runningOp ? (
                    <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-xs space-y-1">
                      <div className="flex items-center justify-between font-mono font-black text-sky-950">
                        <span>OP Ativa: {runningOp.numeroOp}</span>
                        <span>
                          {runningOp.quantidadeCortada}/{runningOp.quantidadeProgramada}
                        </span>
                      </div>
                      <div className="text-[11px] font-bold text-slate-700 truncate">
                        {runningOp.cliente || "—"} • {runningOp.larguraCm}x
                        {runningOp.comprimentoCm}cm
                      </div>
                    </div>
                  ) : (
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-xs font-bold text-slate-500 flex items-center gap-2">
                      <Cpu className="w-4 h-4 text-slate-400" />
                      <span>Aguardando operador iniciar OP no tablet</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[11px] font-mono font-bold text-slate-700 pt-1 border-t border-slate-200">
                    <span>Líq. DW: {mMass.pesoLiquidoBobinasKg.toFixed(1)} kg</span>
                    <span
                      className={cn(
                        "font-black",
                        mMass.erroFinalPct === null
                          ? "text-slate-500"
                          : Math.abs(mMass.erroFinalPct) <= 5
                          ? "text-emerald-700"
                          : "text-rose-700"
                      )}
                    >
                      {mMass.erroFinalPct !== null
                        ? `Erro: ${mMass.erroFinalPct >= 0 ? "+" : ""}${mMass.erroFinalPct.toFixed(1)}%`
                        : `${mCuts.length} bobinas`}
                    </span>
                  </div>
                </div>
              );
            })}
          </section>

          {/* 4. Tabela Analitica de OPs + Rastreio de Bobinas & Sobras */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* OPs */}
            <div className="lg:col-span-7 chrome-card bg-white p-4 sm:p-5 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-black text-sm sm:text-base text-slate-950 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-sky-600" />
                  <span>Ordens de Produção & Fechamento de Massa ({filteredOps.length})</span>
                </h3>
              </div>

              {filteredOps.length === 0 ? (
                <div className="p-6 text-center rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-500">
                  Nenhuma OP encontrada nos filtros selecionados. Carregue a programação em <Link href="/pcp" className="text-sky-700 underline">/pcp</Link>.
                </div>
              ) : (
                <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="sticky top-0 bg-slate-100 text-[10px] font-black uppercase text-slate-600">
                      <tr>
                        <th className="p-2">Máq / OP</th>
                        <th className="p-2">Progresso</th>
                        <th className="p-2 text-right">Líq. DW</th>
                        <th className="p-2 text-right">Balança</th>
                        <th className="p-2 text-right">Erro</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-mono">
                      {filteredOps.map((op) => {
                        const opCuts = bobinaCuts.filter((c) => c.opId === op.id);
                        const opMass = computeClosedLoopMassBalance({
                          cuts: opCuts,
                          pesoRealPaletesKg: op.pesoRealPaletesKg,
                        });
                        const pct = Math.min(
                          100,
                          (op.quantidadeCortada / Math.max(1, op.quantidadeProgramada)) * 100
                        );
                        return (
                          <tr key={op.id} className="hover:bg-slate-50">
                            <td className="p-2">
                              <div className="font-black text-slate-950">
                                {op.machineCode} • {op.numeroOp}
                              </div>
                              <div className="font-sans text-[10.5px] font-bold text-slate-500 truncate max-w-[180px]">
                                {formatIsoDatePtBr(op.dataProgramacao, true)} • {op.cliente || "—"}
                              </div>
                            </td>
                            <td className="p-2">
                              <div className="font-black text-slate-900">
                                {op.quantidadeCortada}/{op.quantidadeProgramada} ({pct.toFixed(0)}%)
                              </div>
                              <div className="w-24 h-1.5 rounded-full bg-slate-200 overflow-hidden mt-1">
                                <div
                                  className={cn(
                                    "h-full",
                                    op.statusOp === "concluida"
                                      ? "bg-emerald-500"
                                      : op.statusOp === "em_producao"
                                      ? "bg-sky-600"
                                      : "bg-slate-400"
                                  )}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </td>
                            <td className="p-2 text-right font-bold text-sky-900">
                              {opMass.temDwConsumido
                                ? `${opMass.pesoLiquidoBobinasKg.toFixed(1)} kg`
                                : "—"}
                            </td>
                            <td className="p-2 text-right font-bold text-slate-900">
                              {opMass.temPaletePesado
                                ? `${opMass.pesoRealPaletesKg?.toFixed(1)} kg`
                                : "—"}
                            </td>
                            <td className="p-2 text-right">
                              {opMass.erroFinalPct !== null ? (
                                <span
                                  className={cn(
                                    "px-1.5 py-0.5 rounded font-black text-[10.5px]",
                                    Math.abs(opMass.erroFinalPct) <= 5
                                      ? "bg-emerald-100 text-emerald-900"
                                      : Math.abs(opMass.erroFinalPct) <= 8
                                      ? "bg-amber-100 text-amber-900"
                                      : "bg-rose-100 text-rose-900"
                                  )}
                                >
                                  {opMass.erroFinalPct >= 0 ? "+" : ""}
                                  {opMass.erroFinalPct.toFixed(1)}%
                                </span>
                              ) : (
                                "—"
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Rastreio de Bobinas Cortadas, Sobras e Devolucoes */}
            <div className="lg:col-span-5 chrome-card bg-white p-4 sm:p-5 border border-slate-200 space-y-3">
              <h3 className="font-heading font-black text-sm sm:text-base text-slate-950 flex items-center gap-2">
                <QrCode className="w-4 h-4 text-emerald-600" />
                <span>Bobinas Cortadas, Sobras & Erro ({filteredCuts.length})</span>
              </h3>

              {filteredCuts.length === 0 ? (
                <div className="p-6 text-center rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-500">
                  Nenhuma bobina registrada no Corte BB ainda.
                </div>
              ) : (
                <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                  {filteredCuts.slice(0, 20).map((c) => {
                    const op = opLookup.get(c.opId);
                    const totalRes = c.falhaTecelagem + c.falhaCorte + c.emenda;
                    const consDw = c.pesoRealConsumidoKg ?? c.pesoRealBobinaKg;
                    return (
                      <div
                        key={c.id}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between font-mono font-black">
                          <span className="text-sky-900">
                            {op?.machineCode || c.machineId} • {c.bobinaNumero}
                          </span>
                          <span className="text-[10.5px] text-slate-500">
                            {formatTimeExact(c.loggedAt).slice(0, 5)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                          <span>
                            OP {op?.numeroOp || "—"} • +{c.quantidadePecasCortadas} pçs | Res:{" "}
                            {totalRes}
                          </span>
                          {c.teveSobra &&
                            c.pesoRealDevolucaoKg !== null &&
                            c.pesoRealDevolucaoKg !== undefined && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-950 font-mono text-[10px]">
                                Sobra: {c.pesoRealDevolucaoKg.toFixed(1)} kg
                              </span>
                            )}
                        </div>
                        <div className="flex items-center justify-between text-[10.5px] font-mono font-black pt-1 border-t border-slate-200/70">
                          <span className="text-slate-600">
                            Cons.: {consDw !== null ? `${consDw.toFixed(1)} kg` : "—"} | Calc.:{" "}
                            {c.pesoTeoricoTotalKg !== null
                              ? `${c.pesoTeoricoTotalKg.toFixed(1)} kg`
                              : "—"}
                          </span>
                          {c.erroPesoBobinaPct !== null &&
                            c.erroPesoBobinaPct !== undefined && (
                              <span
                                className={cn(
                                  Math.abs(c.erroPesoBobinaPct) <= 5
                                    ? "text-emerald-700"
                                    : Math.abs(c.erroPesoBobinaPct) <= 8
                                    ? "text-amber-700"
                                    : "text-rose-700"
                                )}
                              >
                                Erro: {c.erroPesoBobinaPct >= 0 ? "+" : ""}
                                {c.erroPesoBobinaPct.toFixed(1)}%
                              </span>
                            )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
    </div>
  );
}
