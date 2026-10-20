import React from "react";
import { Target, AlertCircle } from "lucide-react";
import { WasteRecord, Machine, WASTE_TYPES, WasteType } from "@/types/waste";

interface ParetoAnalysisProps {
  records: WasteRecord[];
  machines: Machine[];
  className?: string;
}

export function ParetoAnalysis({ records, machines }: ParetoAnalysisProps) {
  const total = records.reduce((sum, r) => sum + r.quantity, 0) || 1;

  // Agrupamento por Maquina + Tipo de Residuo
  const combos: Record<string, { machineName: string; wasteLabel: string; quantity: number }> = {};

  records.forEach((r) => {
    const key = `${r.machineId}-${r.wasteType}`;
    const mName = machines.find((m) => m.id === r.machineId)?.name || r.machineId;
    const wLabel = WASTE_TYPES[r.wasteType as WasteType]?.label || r.wasteType;

    if (!combos[key]) {
      combos[key] = { machineName: mName, wasteLabel: wLabel, quantity: 0 };
    }
    combos[key].quantity += r.quantity;
  });

  const sorted = Object.values(combos).sort((a, b) => b.quantity - a.quantity);

  let cumulative = 0;
  const paretoItems = sorted.slice(0, 4).map((item) => {
    cumulative += item.quantity;
    const share = Math.round((item.quantity / total) * 100);
    const cumShare = Math.round((cumulative / total) * 100);

    return {
      ...item,
      share,
      cumShare,
    };
  });

  const topDriver = paretoItems[0];

  return (
    <div className="glow-card p-5 sm:p-6 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="font-heading font-bold text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Target className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              <span>Priorização Estratégica (Curva de Pareto)</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Focos prioritários de intervenção corretiva</p>
          </div>
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-500/10 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/20 dark:border-rose-500/40">
            Regra 80/20
          </span>
        </div>

        {topDriver ? (
          <div className="space-y-3">
            <div className="p-3 rounded-xl border border-rose-500/25 dark:border-rose-500/40 bg-rose-500/5 dark:bg-rose-500/15 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-700 dark:text-slate-200">
                O maior ofensor fabril atual é <strong className="text-slate-900 dark:text-white">{topDriver.wasteLabel}</strong> na{" "}
                <strong className="text-slate-900 dark:text-white">{topDriver.machineName}</strong>, responsável por <strong className="text-rose-600 dark:text-rose-300">{topDriver.share}%</strong> das perdas totais apontadas.
              </div>
            </div>

            <div className="space-y-2 pt-1">
              {paretoItems.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-slate-200 dark:bg-slate-800 text-[10px] font-bold flex items-center justify-center text-slate-700 dark:text-slate-200">
                      {idx + 1}
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                      {item.machineName} • {item.wasteLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-slate-900 dark:text-white">{item.quantity} pçs</span>
                    <span className="text-[11px] font-bold text-rose-600 dark:text-rose-300 w-12 text-right">
                      {item.share}% ({item.cumShare}%)
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">Sem dados suficientes para cálculo de Pareto.</div>
        )}
      </div>

      <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex justify-between">
        <span>Valores entre parênteses indicam a concentração acumulada</span>
      </div>
    </div>
  );
}
