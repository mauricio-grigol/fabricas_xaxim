"use client";

import React from "react";
import { BarChart2, ShieldAlert, Scissors, Layers } from "lucide-react";
import { WasteRecord, WASTE_TYPES, WasteType } from "@/types/waste";

interface WasteHistoryChartProps {
  filteredRecords: WasteRecord[];
}

export function WasteHistoryChart({ filteredRecords }: WasteHistoryChartProps) {
  const totalQuantity =
    filteredRecords.reduce((sum, r) => sum + r.quantity, 0) || 0;

  const typeTotals: Record<WasteType, number> = {
    falha_tecelagem: 0,
    falha_corte: 0,
    emenda: 0,
  };

  filteredRecords.forEach((r) => {
    if (typeTotals[r.wasteType] !== undefined) {
      typeTotals[r.wasteType] += r.quantity;
    }
  });

  const typesList: WasteType[] = ["falha_tecelagem", "falha_corte", "emenda"];
  const typeIcons: Record<WasteType, React.ElementType> = {
    falha_tecelagem: ShieldAlert,
    falha_corte: Scissors,
    emenda: Layers,
  };

  const gradients: Record<WasteType, string> = {
    falha_tecelagem: "from-rose-600 to-rose-400",
    falha_corte: "from-amber-600 to-amber-400",
    emenda: "from-cyan-600 to-cyan-400",
  };

  return (
    <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white/40 dark:bg-slate-900/60 flex flex-col justify-between space-y-3">
      <div className="flex items-center justify-between pb-2 border-b border-slate-200/80 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <BarChart2 className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
          <span className="font-heading font-bold text-xs text-slate-800 dark:text-slate-100 uppercase tracking-wider">
            Distribuição do Filtro
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-500 dark:text-slate-300 font-mono">
            {filteredRecords.length} logs
          </span>
          <span className="text-xs font-heading font-extrabold px-2 py-0.5 rounded-lg bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30">
            {totalQuantity} pçs
          </span>
        </div>
      </div>

      {totalQuantity === 0 ? (
        <div className="py-6 text-center text-xs text-slate-400 dark:text-slate-400">
          Nenhuma peça encontrada no filtro atual
        </div>
      ) : (
        <div className="space-y-2.5">
          {typesList.map((typeKey) => {
            const count = typeTotals[typeKey];
            const pct =
              totalQuantity > 0 ? Math.round((count / totalQuantity) * 100) : 0;
            const meta = WASTE_TYPES[typeKey];
            const Icon = typeIcons[typeKey];

            return (
              <div key={typeKey} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200 text-[11px]">
                    <Icon className="w-3.5 h-3.5 text-slate-400 dark:text-slate-300" />
                    {meta.label}
                  </span>
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-100 text-[11px]">
                    {count} pçs ({pct}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    style={{ width: `${Math.max(pct, count > 0 ? 4 : 0)}%` }}
                    className={`h-full rounded-full bg-gradient-to-r ${gradients[typeKey]} transition-all duration-300`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
