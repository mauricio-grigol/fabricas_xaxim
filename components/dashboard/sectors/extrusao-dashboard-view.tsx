"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BarChart3,
  Calendar,
  Clock,
  Cpu,
  Search,
  Tablet,
  Trash2,
} from "lucide-react";
import {
  EXTRUSAO_CATEGORY_META,
  EXTRUSAO_STOP_REASONS,
  EXTRUSORAS_CATALOG,
} from "@/lib/pcp/extrusao-catalog";
import {
  computeElapsedSeconds,
  deleteExtrusaoStoppage,
  formatDurationClock,
  formatDurationCompact,
} from "@/lib/supabase/extrusao-service";
import { ExtrusaoStateSnapshot } from "@/types/extrusao";
import {
  cn,
  formatIsoDatePtBr,
  formatTimeExact,
  getLocalDateKey,
} from "@/lib/utils";

interface ExtrusaoDashboardViewProps {
  extrusaoState: ExtrusaoStateSnapshot;
  onRefreshState: () => void;
}

export function ExtrusaoDashboardView({
  extrusaoState,
  onRefreshState,
}: ExtrusaoDashboardViewProps) {
  const [dateFilter, setDateFilter] = useState<string>("all");
  const [machineFilter, setMachineFilter] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const { activeStoppages, stoppages } = extrusaoState;

  useEffect(() => {
    if (activeStoppages.length === 0) return;
    const tick = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [activeStoppages.length]);

  const todayIso = useMemo(() => getLocalDateKey(new Date()), []);

  const availableDates = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of stoppages) {
      map.set(s.programDate, (map.get(s.programDate) || 0) + 1);
    }
    return [...map.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([date, count]) => ({ date, count }));
  }, [stoppages]);

  const effectiveDateFilter =
    dateFilter !== "all" && availableDates.some((d) => d.date === dateFilter)
      ? dateFilter
      : "all";

  const filteredStoppages = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return stoppages.filter((s) => {
      if (effectiveDateFilter !== "all" && s.programDate !== effectiveDateFilter) {
        return false;
      }
      if (machineFilter !== "all" && s.machineId !== machineFilter) {
        return false;
      }
      if (q) {
        const matchReason = s.reasonLabel.toLowerCase().includes(q);
        const matchMachine = s.machineCode.toLowerCase().includes(q);
        if (!matchReason && !matchMachine) return false;
      }
      return true;
    });
  }, [stoppages, effectiveDateFilter, machineFilter, searchTerm]);

  const kpis = useMemo(() => {
    const totalCount = filteredStoppages.length;
    const totalSeconds = filteredStoppages.reduce(
      (sum, s) => sum + s.durationSeconds,
      0
    );
    const avgSeconds = totalCount > 0 ? Math.round(totalSeconds / totalCount) : 0;

    // Agrupamento Pareto por motivo de parada
    const byReasonMap = new Map<
      string,
      {
        reasonId: string;
        reasonLabel: string;
        category: keyof typeof EXTRUSAO_CATEGORY_META;
        count: number;
        totalSeconds: number;
      }
    >();

    for (const s of filteredStoppages) {
      const existing = byReasonMap.get(s.reasonId);
      if (existing) {
        existing.count += 1;
        existing.totalSeconds += s.durationSeconds;
      } else {
        byReasonMap.set(s.reasonId, {
          reasonId: s.reasonId,
          reasonLabel: s.reasonLabel,
          category: s.category,
          count: 1,
          totalSeconds: s.durationSeconds,
        });
      }
    }

    const paretoReasons = [...byReasonMap.values()].sort(
      (a, b) => b.totalSeconds - a.totalSeconds || b.count - a.count
    );

    const topReason = paretoReasons[0] || null;
    const stoppedMachinesNow = activeStoppages.length;
    const runningMachinesNow = Math.max(0, 8 - stoppedMachinesNow);

    return {
      totalCount,
      totalSeconds,
      avgSeconds,
      paretoReasons,
      topReason,
      stoppedMachinesNow,
      runningMachinesNow,
    };
  }, [filteredStoppages, activeStoppages.length]);

  const machineCards = useMemo(() => {
    return EXTRUSORAS_CATALOG.map((ext) => {
      const activeStop =
        activeStoppages.find((a) => a.machineId === ext.id) || null;
      const list = filteredStoppages.filter((s) => s.machineId === ext.id);
      const totalSeconds = list.reduce((sum, s) => sum + s.durationSeconds, 0);

      const reasonSums = new Map<string, { label: string; sec: number }>();
      for (const s of list) {
        const prev = reasonSums.get(s.reasonId);
        if (prev) prev.sec += s.durationSeconds;
        else reasonSums.set(s.reasonId, { label: s.reasonLabel, sec: s.durationSeconds });
      }
      const mainOffender =
        [...reasonSums.values()].sort((a, b) => b.sec - a.sec)[0] || null;

      return {
        ext,
        activeStop,
        count: list.length,
        totalSeconds,
        mainOffender,
      };
    });
  }, [activeStoppages, filteredStoppages]);

  const handleDelete = async (id: string) => {
    try {
      setDeletingId(id);
      await deleteExtrusaoStoppage(id);
      onRefreshState();
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Barra de Filtros do Dashboard de Extrusão */}
      <section className="chrome-card bg-white p-4 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-black text-slate-700 mr-1">
            <Calendar className="w-4 h-4 text-amber-600" />
            <span>Período:</span>
          </div>

          <button
            type="button"
            onClick={() => setDateFilter("all")}
            className={cn(
              "px-3 py-1.5 rounded-full text-xs font-black border cursor-pointer transition-colors",
              effectiveDateFilter === "all"
                ? "bg-slate-950 text-white border-slate-950"
                : "bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400"
            )}
          >
            Todas ({stoppages.length})
          </button>

          {availableDates.map((d) => (
            <button
              key={d.date}
              type="button"
              onClick={() => setDateFilter(d.date)}
              className={cn(
                "px-3 py-1.5 rounded-full text-xs font-black border cursor-pointer transition-colors",
                effectiveDateFilter === d.date
                  ? "bg-amber-600 text-white border-amber-700"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400"
              )}
            >
              {d.date === todayIso ? "Hoje" : formatIsoDatePtBr(d.date, true)} ({d.count})
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={machineFilter}
            onChange={(e) => setMachineFilter(e.target.value)}
            aria-label="Filtrar extrusora"
            className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-black text-slate-900 cursor-pointer"
          >
            <option value="all">Todas Extrusoras (1–8)</option>
            {EXTRUSORAS_CATALOG.map((ext) => (
              <option key={ext.id} value={ext.id}>
                Placa #{ext.numero} • {ext.label}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar motivo..."
              className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900 w-44 focus:outline-none focus:border-amber-500"
            />
          </div>

          <Link
            href="/terminal/extrusao"
            className="glossy-pill glossy-pill-amber px-3 py-1.5 text-xs font-black text-slate-950 gap-1.5"
          >
            <Tablet className="w-3.5 h-3.5" />
            <span>Modo Tablet</span>
          </Link>
        </div>
      </section>

      {/* Banner Ao Vivo caso haja cronômetro ativo no momento */}
      {activeStoppages.length > 0 && (
        <section className="chrome-card bg-rose-50 border-2 border-rose-400 p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-heading font-black text-sm text-rose-950">
              <Clock className="w-4 h-4 text-rose-600 animate-pulse" />
              <span>
                Cronômetros de Parada Ativos Agora ({activeStoppages.length})
              </span>
            </div>
            <span className="text-[11px] font-bold text-rose-800">
              Contagem em tempo real vinculada ao Modo Tablet
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {activeStoppages.map((act) => (
              <div
                key={act.id}
                className="rounded-xl bg-white border border-rose-300 px-3 py-2 flex items-center justify-between gap-2 shadow-xs"
              >
                <div className="min-w-0">
                  <div className="text-xs font-black text-slate-950 flex items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-slate-950 text-amber-400 text-[10px]">
                      #{act.machineNumber}
                    </span>
                    <span>{act.machineCode}</span>
                  </div>
                  <div className="text-[11px] font-bold text-rose-800 truncate mt-0.5">
                    {act.reasonLabel}
                  </div>
                </div>
                <span className="font-mono font-black text-sm text-rose-700 shrink-0">
                  {formatDurationClock(computeElapsedSeconds(act.startedAt, nowMs))}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4 KPIs Principais */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="chrome-card bg-white p-4 border border-slate-200 space-y-1">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Status das 8 Extrusoras</span>
            <Activity className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-heading font-black text-2xl text-slate-950">
            {kpis.runningMachinesNow}/8{" "}
            <span className="text-sm font-bold text-emerald-700">produzindo</span>
          </div>
          <div className="text-[11px] font-bold text-slate-600">
            {kpis.stoppedMachinesNow > 0
              ? `${kpis.stoppedMachinesNow} extrusora(s) com parada aberta agora`
              : "Todas as 8 extrusoras sem parada ativa no momento"}
          </div>
        </div>

        <div className="chrome-card bg-white p-4 border border-slate-200 space-y-1">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Paradas Salvas</span>
            <BarChart3 className="w-4 h-4 text-amber-600" />
          </div>
          <div className="font-heading font-black text-2xl text-slate-950">
            {kpis.totalCount}
          </div>
          <div className="text-[11px] font-bold text-slate-600">
            Duração média: {formatDurationCompact(kpis.avgSeconds)} por parada
          </div>
        </div>

        <div className="chrome-card bg-white p-4 border border-slate-200 space-y-1">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Tempo Total Parado</span>
            <Clock className="w-4 h-4 text-rose-600" />
          </div>
          <div className="font-heading font-black text-2xl font-mono text-rose-700">
            {formatDurationClock(kpis.totalSeconds)}
          </div>
          <div className="text-[11px] font-bold text-slate-600">
            {(kpis.totalSeconds / 60).toFixed(1)} min acumulados ({kpis.paretoReasons.length} motivo(s) usados)
          </div>
        </div>

        <div className="chrome-card bg-white p-4 border border-slate-200 space-y-1">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Maior Ofensor (Pareto)</span>
            <Cpu className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="font-heading font-black text-sm sm:text-base text-slate-950 leading-snug line-clamp-2">
            {kpis.topReason ? kpis.topReason.reasonLabel : "Sem paradas registradas"}
          </div>
          <div className="text-[11px] font-bold text-slate-600">
            {kpis.topReason && kpis.totalSeconds > 0
              ? `${formatDurationCompact(kpis.topReason.totalSeconds)} (${(
                  (kpis.topReason.totalSeconds / kpis.totalSeconds) *
                  100
                ).toFixed(0)}%) • ${kpis.topReason.count}x`
              : "Inicie e finalize uma parada no Modo Tablet"}
          </div>
        </div>
      </section>

      {/* Grid das 8 Extrusoras + Pareto de Paradas por Motivo */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Esquerda (7 cols): Pareto / Tempo de Parada por Motivo */}
        <section className="xl:col-span-7 chrome-card bg-white p-5 border border-slate-200 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-heading font-black text-base text-slate-950">
                Paradas de Máquina por Motivo
              </h3>
              <p className="text-xs font-bold text-slate-500">
                Consolidação automática dos tempos cronometrados nos 18 motivos oficiais do setor
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-black text-slate-700">
              {EXTRUSAO_STOP_REASONS.length} motivos catalogados
            </span>
          </div>

          {kpis.paretoReasons.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-slate-200 p-8 text-center space-y-2">
              <Clock className="w-8 h-8 text-slate-400 mx-auto" />
              <div className="font-heading font-black text-sm text-slate-800">
                Nenhuma parada finalizada para os filtros atuais
              </div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Selecione uma extrusora (1 a 8) no 3D ou abra o Modo Tablet da Extrusão, acione um motivo de parada para disparar o cronômetro e clique novamente para salvar o tempo aqui.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {kpis.paretoReasons.map((item, idx) => {
                const pct =
                  kpis.totalSeconds > 0
                    ? (item.totalSeconds / kpis.totalSeconds) * 100
                    : 0;
                const catMeta = EXTRUSAO_CATEGORY_META[item.category];
                return (
                  <div
                    key={item.reasonId}
                    className="p-3 rounded-xl bg-slate-50/80 border border-slate-200 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 h-6 rounded-lg bg-slate-900 text-white font-mono font-black text-[11px] grid place-items-center shrink-0">
                          {idx + 1}
                        </span>
                        <span className="font-heading font-black text-xs sm:text-sm text-slate-950 truncate">
                          {item.reasonLabel}
                        </span>
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-full text-[10px] font-black border shrink-0 hidden sm:inline-block",
                            catMeta.pillClass
                          )}
                        >
                          {catMeta.label}
                        </span>
                      </div>

                      <div className="flex items-center gap-2.5 text-xs font-mono shrink-0">
                        <span className="text-slate-600 font-bold">
                          {item.count}x
                        </span>
                        <span className="font-black text-slate-950">
                          {formatDurationClock(item.totalSeconds)}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-black text-[11px] text-slate-800">
                          {pct.toFixed(1)}%
                        </span>
                      </div>
                    </div>

                    <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.max(2, pct)}%`,
                          backgroundColor: catMeta.barColor,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Direita (5 cols): Frota das 8 Extrusoras (Placas 1 a 8) */}
        <section className="xl:col-span-5 chrome-card bg-white p-5 border border-slate-200 space-y-3">
          <div>
            <h3 className="font-heading font-black text-base text-slate-950">
              Extrusoras — Placas 1 a 8
            </h3>
            <p className="text-xs font-bold text-slate-500">
              Tempo parado e acesso rápido ao Modo Tablet por máquina
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2">
            {machineCards.map(({ ext, activeStop, count, totalSeconds, mainOffender }) => (
              <div
                key={ext.id}
                className={cn(
                  "rounded-xl border-2 p-2.5 flex items-center justify-between gap-2",
                  activeStop
                    ? "bg-rose-50 border-rose-400"
                    : "bg-slate-50/70 border-slate-200"
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-slate-950 text-amber-400 font-heading font-black text-sm grid place-items-center shrink-0">
                    {ext.numero}
                  </span>
                  <div className="min-w-0">
                    <div className="font-heading font-black text-xs text-slate-950 flex items-center gap-1.5">
                      <span>{ext.label}</span>
                      {activeStop && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white font-mono text-[9.5px] animate-pulse">
                          {formatDurationClock(
                            computeElapsedSeconds(activeStop.startedAt, nowMs)
                          )}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-bold text-slate-600 truncate">
                      {activeStop
                        ? `Parada: ${activeStop.reasonLabel}`
                        : mainOffender
                        ? `Ofensor: ${mainOffender.label}`
                        : "Sem paradas registradas"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right">
                    <div className="font-mono font-black text-xs text-slate-950">
                      {formatDurationClock(totalSeconds)}
                    </div>
                    <div className="text-[10px] font-bold text-slate-500">
                      {count} parada(s)
                    </div>
                  </div>
                  <Link
                    href={`/terminal/extrusao?extrusora=${ext.numero}`}
                    className="p-2 rounded-lg bg-white hover:bg-amber-50 border border-slate-300 text-slate-800"
                    title={`Abrir Modo Tablet da ${ext.label}`}
                  >
                    <Tablet className="w-3.5 h-3.5 text-amber-600" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Histórico Completo de Paradas Registradas */}
      <section className="chrome-card bg-white p-5 border border-slate-200 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-heading font-black text-base text-slate-950">
            Histórico Detalhado de Paradas Salvas ({filteredStoppages.length})
          </h3>
        </div>

        {filteredStoppages.length === 0 ? (
          <div className="text-xs font-bold text-slate-500 py-4">
            Nenhum registro salvo neste filtro.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b-2 border-slate-200 text-slate-500 uppercase text-[10px] font-black">
                  <th className="py-2 pr-3">Data</th>
                  <th className="py-2 px-3">Extrusora</th>
                  <th className="py-2 px-3">Motivo da Parada</th>
                  <th className="py-2 px-3">Categoria</th>
                  <th className="py-2 px-3">Início / Fim</th>
                  <th className="py-2 px-3">Tempo Salvo</th>
                  <th className="py-2 pl-3 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStoppages.slice(0, 50).map((s) => {
                  const catMeta = EXTRUSAO_CATEGORY_META[s.category];
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/90">
                      <td className="py-2.5 pr-3 font-mono font-bold text-slate-700 whitespace-nowrap">
                        {formatIsoDatePtBr(s.programDate, true)}
                      </td>
                      <td className="py-2.5 px-3 font-black text-slate-950 whitespace-nowrap">
                        Placa #{s.machineNumber} ({s.machineCode})
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-900">
                        {s.reasonLabel}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-full text-[10px] font-black border",
                            catMeta.pillClass
                          )}
                        >
                          {catMeta.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                        {formatTimeExact(s.startedAt)} → {formatTimeExact(s.endedAt)}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-black text-rose-700 whitespace-nowrap">
                        {formatDurationClock(s.durationSeconds)}
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        <button
                          type="button"
                          disabled={deletingId === s.id}
                          onClick={() => handleDelete(s.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                          title="Excluir registro"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
