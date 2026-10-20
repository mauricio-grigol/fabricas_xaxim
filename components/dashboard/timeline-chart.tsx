import React from "react";
import { TrendingDown, Calendar } from "lucide-react";
import { WasteRecord } from "@/types/waste";
import { cn } from "@/lib/utils";

interface TimelineChartProps {
  records: WasteRecord[];
  className?: string;
}

export function TimelineChart({ records, className }: TimelineChartProps) {
  // Ultimos 14 dias
  const days: { dateStr: string; label: string; total: number }[] = [];
  const now = new Date();

  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(now.getDate() - i);
    const dateStr = d.toISOString().split("T")[0];
    const dayNum = String(d.getDate()).padStart(2, "0");
    const monthNum = String(d.getMonth() + 1).padStart(2, "0");

    const dayRecords = records.filter((r) => r.loggedAt.split("T")[0] === dateStr);
    const total = dayRecords.reduce((sum, r) => sum + r.quantity, 0);

    days.push({
      dateStr,
      label: `${dayNum}/${monthNum}`,
      total,
    });
  }

  const maxTotal = Math.max(...days.map((d) => d.total), 10);

  return (
    <div className={cn("glow-card p-5 sm:p-6 flex flex-col justify-between", className)}>
      <div>
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="font-heading font-bold text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              <span>Evolução Temporal Diária (Últimos 14 Dias)</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Tendência de volume de perdas operacionais por data</p>
          </div>
          <span className="text-xs text-slate-600 dark:text-slate-300 font-medium flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            Visão Diária
          </span>
        </div>

        {/* Grafico de Barras SVG / Flex */}
        <div className="h-44 pt-6 flex items-end justify-between gap-1.5 sm:gap-2">
          {days.map((day) => {
            const heightPercent = Math.max(Math.round((day.total / maxTotal) * 100), 4);
            const isToday = day.dateStr === now.toISOString().split("T")[0];

            return (
              <div
                key={day.dateStr}
                className="flex-1 flex flex-col items-center gap-1.5 group relative h-full justify-end"
              >
                {/* Tooltip Hover */}
                <div className="absolute -top-7 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20 px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-mono whitespace-nowrap shadow-md border border-slate-700">
                  {day.label}: {day.total} pçs
                </div>

                {/* Barra */}
                <div className="w-full flex justify-center h-full items-end">
                  <div
                    style={{ height: `${heightPercent}%` }}
                    className={cn(
                      "w-full max-w-[24px] rounded-t-md transition-all duration-300",
                      isToday
                        ? "bg-gradient-to-t from-cyan-600 to-cyan-400 shadow-[0_0_14px_rgba(6,182,212,0.6)] ring-1 ring-cyan-300/50"
                        : day.total > 0
                        ? "bg-gradient-to-t from-slate-400 to-slate-300 dark:from-slate-600 dark:to-cyan-600 group-hover:from-cyan-600 group-hover:to-cyan-400"
                        : "bg-slate-200 dark:bg-slate-800"
                    )}
                  />
                </div>

                {/* Legenda do Dia */}
                <span
                  className={cn(
                    "text-[10px] font-mono",
                    isToday
                      ? "text-cyan-600 dark:text-cyan-300 font-bold"
                      : "text-slate-500 dark:text-slate-300"
                  )}
                >
                  {day.label.split("/")[0]}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
        <span>Dias sem apontamento são computados com zero</span>
        <span className="font-semibold text-cyan-600 dark:text-cyan-400">Dia atual em destaque</span>
      </div>
    </div>
  );
}
