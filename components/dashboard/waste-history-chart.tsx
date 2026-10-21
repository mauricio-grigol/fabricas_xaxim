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
    <div className="p-4 rounded-xl border-2 border-slate-300 bg-white flex flex-col justify-between space-y-3 shadow-sm">
      <div className="flex items-center justify-between pb-2 border-b-2 border-slate-200">
        <div className="flex items-center gap-2">
          <BarChart2 className="w-4 h-4 text-cyan-600" />
          <span className="font-heading font-extrabold text-xs text-slate-900 uppercase tracking-wider">
            Distribuição do Filtro
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-700 font-mono font-bold">
            {filteredRecords.length} logs
          </span>
          <span className="text-xs font-heading font-black px-2 py-0.5 rounded-lg bg-cyan-100 text-cyan-800 border border-cyan-300">
            {totalQuantity} pçs
          </span>
        </div>
      </div>

      {totalQuantity === 0 ? (
        <div className="py-6 text-center text-xs text-slate-600 font-bold">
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
                  <span className="flex items-center gap-1.5 font-bold text-slate-800 text-[11px]">
                    <Icon className="w-3.5 h-3.5 text-slate-600" />
                    {meta.label}
                  </span>
                  <span className="font-mono font-black text-slate-950 text-[11px]">
                    {count} pçs ({pct}%)
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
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
