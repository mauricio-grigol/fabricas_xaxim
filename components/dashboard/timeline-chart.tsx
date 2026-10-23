"use client";

import React, { useState, useMemo } from "react";
import { TrendingDown, Calendar, MousePointerClick } from "lucide-react";
import { WasteRecord } from "@/types/waste";
import { cn, isToday, isSameDay, getLocalDateKey } from "@/lib/utils";

interface TimelineChartProps {
  records: WasteRecord[];
  className?: string;
}

export function TimelineChart({ records, className }: TimelineChartProps) {
  const weekdaysMap = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const monthsMap = [
    "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
    "Jul", "Ago", "Set", "Out", "Nov", "Dez"
  ];

  const now = new Date();
  const todayKey = getLocalDateKey(now);

  // Gera os últimos 14 dias com métricas completas no fuso local (00:00 às 23:59)
  const days = useMemo(() => {
    const list = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(now.getDate() - i);
      const dateStr = getLocalDateKey(d);
      const dayNum = String(d.getDate()).padStart(2, "0");
      const monthNum = String(d.getMonth() + 1).padStart(2, "0");
      const weekday = weekdaysMap[d.getDay()];
      const fullDateLabel = `${dayNum} de ${monthsMap[d.getMonth()]}`;

      // Compara estritamente a data local
      const dayRecords = records.filter((r) => isSameDay(r.loggedAt, d));
      const total = dayRecords.reduce((sum, r) => sum + r.quantity, 0);

      const breakdown = {
        falha_tecelagem: 0,
        falha_corte: 0,
        emenda: 0,
      };

      dayRecords.forEach((r) => {
        if (breakdown[r.wasteType] !== undefined) {
          breakdown[r.wasteType] += r.quantity;
        }
      });

      const bobinasCount = new Set(
        dayRecords.map((r) => r.bobinaNumero?.trim()).filter(Boolean)
      ).size;

      list.push({
        dateStr,
        label: `${dayNum}/${monthNum}`,
        dayNum,
        weekday,
        fullDateLabel,
        total,
        breakdown,
        bobinasCount,
        recordsCount: dayRecords.length,
        isToday: isToday(d, now),
      });
    }
    return list;
  }, [records, now]);

  // Dia ativo selecionado para inspeção (no celular ou desktop)
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);

  const activeDay = useMemo(() => {
    return days.find((d) => d.dateStr === selectedDate) || days[days.length - 1];
  }, [days, selectedDate]);

  const maxTotal = Math.max(...days.map((d) => d.total), 10);

  return (
    <div className={cn("glow-card p-5 sm:p-6 flex flex-col justify-between bg-white border-2 border-slate-300 shadow-sm", className)}>
      <div>
        {/* Cabeçalho do Gráfico */}
        <div className="flex items-center justify-between mb-3 pb-3 border-b-2 border-slate-200">
          <div>
            <h3 className="font-heading font-black text-base text-slate-950 flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-cyan-700" />
              <span>Evolução Temporal Diária (Últimos 14 Dias)</span>
            </h3>
            <p className="text-xs text-slate-700 font-bold">
              Tendência de perdas por data com inspeção interativa
            </p>
          </div>
          <span className="text-xs text-slate-800 font-bold flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-300">
            <Calendar className="w-3.5 h-3.5 text-cyan-700" />
            Visão Diária
          </span>
        </div>

        {/* Gráfico de Barras Tátil e Acessível */}
        <div className="h-44 pt-7 flex items-end justify-between gap-1 sm:gap-2">
          {days.map((day) => {
            const heightPercent = Math.max(
              Math.round((day.total / maxTotal) * 100),
              4
            );
            const isSelected = day.dateStr === selectedDate;
            const isToday = day.isToday;

            return (
              <button
                key={day.dateStr}
                type="button"
                onClick={() => setSelectedDate(day.dateStr)}
                className="flex-1 flex flex-col items-center gap-1 group relative h-full justify-end cursor-pointer focus:outline-none select-none transition-transform"
                aria-label={`Data ${day.label}: ${day.total} peças`}
              >
                {/* Tooltip Acima da Barra (Sempre visível no selecionado ou no hover do mouse) */}
                <div
                  className={cn(
                    "absolute -top-7 transition-all z-20 px-1.5 sm:px-2 py-0.5 rounded text-[10px] font-mono whitespace-nowrap shadow-md pointer-events-none",
                    isSelected
                      ? "opacity-100 bg-cyan-950 text-cyan-200 border-2 border-cyan-400 scale-105"
                      : "opacity-0 group-hover:opacity-100 bg-slate-900 text-white border border-slate-700"
                  )}
                >
                  {day.label}: {day.total} pçs
                </div>

                {/* Quantidade numérica direta acima da barra quando > 0 */}
                {day.total > 0 && (
                  <span
                    className={cn(
                      "text-[9px] font-mono font-bold mb-0.5 leading-none transition-colors",
                      isSelected
                        ? "text-cyan-950 font-black scale-110"
                        : isToday
                        ? "text-cyan-800 font-extrabold"
                        : "text-slate-600"
                    )}
                  >
                    {day.total}
                  </span>
                )}

                {/* Barra Vertical com Touch Target e Indicador Visual */}
                <div className="w-full flex justify-center h-full items-end">
                  <div
                    style={{ height: `${heightPercent}%` }}
                    className={cn(
                      "w-full max-w-[24px] rounded-t-md transition-all duration-200",
                      isSelected
                        ? "bg-gradient-to-t from-cyan-600 to-cyan-400 ring-2 ring-cyan-500 ring-offset-1 shadow-md shadow-cyan-500/30"
                        : isToday
                        ? "bg-gradient-to-t from-cyan-500 to-cyan-300 shadow-[0_0_10px_rgba(6,182,212,0.4)]"
                        : day.total > 0
                        ? "bg-gradient-to-t from-slate-400 to-slate-300 group-hover:from-cyan-600 group-hover:to-cyan-400"
                        : "bg-slate-200 group-hover:bg-slate-300"
                    )}
                  />
                </div>

                {/* Legenda do Dia do Mês */}
                <span
                  className={cn(
                    "text-[10px] font-mono transition-colors",
                    isSelected
                      ? "text-cyan-950 font-black bg-cyan-100 px-1 rounded border border-cyan-300 shadow-xs"
                      : isToday
                      ? "text-cyan-800 font-black"
                      : "text-slate-700 font-bold"
                  )}
                >
                  {day.dayNum}
                </span>
              </button>
            );
          })}
        </div>

        {/* Painel Interativo de Detalhes do Dia (Solução para Celular e Telas de Toque) */}
        <div className="mt-4 p-3 rounded-xl bg-slate-50 border-2 border-slate-200 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-cyan-100 text-cyan-900 border border-cyan-300 font-mono font-black text-xs shrink-0">
              {activeDay.label}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs sm:text-sm font-black text-slate-950">
                  {activeDay.isToday ? "Hoje" : activeDay.fullDateLabel}
                </span>
                <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-800 border border-slate-300">
                  {activeDay.weekday}
                </span>
              </div>
              <span className="text-[11px] text-slate-700 font-semibold block">
                {activeDay.bobinasCount > 0
                  ? `${activeDay.bobinasCount} bobina(s) · ${activeDay.recordsCount} lançamento(s)`
                  : "Nenhum apontamento nesta data"}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {/* Micro-pills das 3 falhas registradas na data */}
            <div className="flex items-center gap-1 sm:gap-1.5">
              <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-950 border border-rose-300 font-mono font-bold text-[11px]">
                Tec: {activeDay.breakdown.falha_tecelagem}
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-950 border border-amber-300 font-mono font-bold text-[11px]">
                Corte: {activeDay.breakdown.falha_corte}
              </span>
              <span className="px-2 py-0.5 rounded bg-cyan-100 text-cyan-950 border border-cyan-300 font-mono font-bold text-[11px]">
                Emd: {activeDay.breakdown.emenda}
              </span>
            </div>

            {/* Total de peças do dia */}
            <div className="text-right pl-2 sm:pl-3 border-l-2 border-slate-300">
              <span className="text-base sm:text-lg font-black font-mono text-slate-950 block leading-tight">
                {activeDay.total} pçs
              </span>
              <span className="text-[10px] text-slate-600 font-bold block uppercase tracking-wider">
                Total do dia
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Rodapé explicativo */}
      <div className="pt-3 border-t-2 border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-700 font-semibold mt-3">
        <div className="flex items-center gap-1.5">
          <MousePointerClick className="w-3.5 h-3.5 text-cyan-700 shrink-0" />
          <span>Toque ou clique em qualquer barra para inspecionar os detalhes do dia</span>
        </div>
        <span className="font-bold text-cyan-800 bg-cyan-50 px-2 py-0.5 rounded border border-cyan-200">
          Hoje em destaque
        </span>
      </div>
    </div>
  );
}
