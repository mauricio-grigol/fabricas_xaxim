import React from "react";
import { Grid3X3, Layers } from "lucide-react";
import { WasteRecord, Machine, WasteType } from "@/types/waste";
import { cn } from "@/lib/utils";

interface WasteMatrixTableProps {
  records: WasteRecord[];
  machines: Machine[];
  className?: string;
}

export function WasteMatrixTable({ records, machines, className }: WasteMatrixTableProps) {
  const wasteTypes: WasteType[] = ["falha_tecelagem", "falha_corte", "emenda"];

  // Matriz [machineId][wasteType] = soma
  const matrix: Record<string, Record<WasteType, number>> = {};
  const machineTotals: Record<string, number> = {};
  const typeTotals: Record<WasteType, number> = {
    falha_tecelagem: 0,
    falha_corte: 0,
    emenda: 0,
  };
  let grandTotal = 0;

  machines.forEach((m) => {
    matrix[m.id] = { falha_tecelagem: 0, falha_corte: 0, emenda: 0 };
    machineTotals[m.id] = 0;
  });

  records.forEach((r) => {
    if (matrix[r.machineId] && matrix[r.machineId][r.wasteType] !== undefined) {
      matrix[r.machineId][r.wasteType] += r.quantity;
      machineTotals[r.machineId] += r.quantity;
      typeTotals[r.wasteType] += r.quantity;
      grandTotal += r.quantity;
    }
  });

  const getHeatmapColor = (val: number) => {
    if (val === 0) return "text-slate-400 dark:text-slate-500 bg-transparent";
    const ratio = val / (grandTotal || 1);
    if (ratio > 0.3)
      return "bg-rose-500/15 dark:bg-rose-500/25 text-rose-700 dark:text-rose-200 font-bold border border-rose-500/30 dark:border-rose-500/50 shadow-sm";
    if (ratio > 0.15)
      return "bg-amber-500/15 dark:bg-amber-500/25 text-amber-700 dark:text-amber-200 font-bold border border-amber-500/30 dark:border-amber-500/50 shadow-sm";
    return "bg-cyan-500/10 dark:bg-cyan-500/25 text-cyan-800 dark:text-cyan-200 font-medium border border-cyan-500/20 dark:border-cyan-500/40";
  };

  return (
    <div className={cn("glow-card p-5 sm:p-6 space-y-4", className)}>
      <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h3 className="font-heading font-bold text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Grid3X3 className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            <span>Matriz Cruzada: Postos de Trabalho x Defeitos</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Mapeamento térmico de peças perdidas por máquina e causa
          </p>
        </div>
        <span className="text-xs font-bold font-heading px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
          Total: {grandTotal.toLocaleString("pt-BR")} pçs
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-center text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-200 font-semibold uppercase tracking-wider">
              <th className="py-2.5 px-3 text-left">Posto / Máquina</th>
              <th className="py-2.5 px-3">Tecelagem</th>
              <th className="py-2.5 px-3">Corte</th>
              <th className="py-2.5 px-3">Emenda</th>
              <th className="py-2.5 px-3 text-right">Subtotal</th>
              <th className="py-2.5 px-3 text-right">Impacto (%)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
            {machines.map((m) => {
              const rowTotal = machineTotals[m.id] || 0;
              const pct = grandTotal > 0 ? Math.round((rowTotal / grandTotal) * 100) : 0;

              return (
                <tr key={m.id} className="hover:bg-cyan-500/5 dark:hover:bg-cyan-500/10 transition-colors">
                  <td className="py-3 px-3 text-left font-sans font-bold text-slate-900 dark:text-white">
                    {m.name} <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">({m.code})</span>
                  </td>
                  {wasteTypes.map((type) => {
                    const count = matrix[m.id]?.[type] || 0;
                    return (
                      <td key={type} className="py-3 px-3">
                        <span className={cn("px-2.5 py-1 rounded-md inline-block", getHeatmapColor(count))}>
                          {count}
                        </span>
                      </td>
                    );
                  })}
                  <td className="py-3 px-3 text-right font-bold font-heading text-slate-900 dark:text-white">
                    {rowTotal}
                  </td>
                  <td className="py-3 px-3 text-right font-sans text-slate-700 dark:text-slate-200 font-semibold">
                    {pct}%
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-200 dark:border-slate-700 font-bold bg-slate-50/50 dark:bg-slate-800/50">
              <td className="py-2.5 px-3 text-left font-sans text-slate-800 dark:text-slate-200">Total por Defeito</td>
              <td className="py-2.5 px-3 text-cyan-700 dark:text-cyan-300 font-bold">{typeTotals.falha_tecelagem}</td>
              <td className="py-2.5 px-3 text-amber-700 dark:text-amber-300 font-bold">{typeTotals.falha_corte}</td>
              <td className="py-2.5 px-3 text-violet-700 dark:text-violet-300 font-bold">{typeTotals.emenda}</td>
              <td className="py-2.5 px-3 text-right text-slate-900 dark:text-white font-heading">{grandTotal}</td>
              <td className="py-2.5 px-3 text-right font-sans text-slate-500 dark:text-slate-400">100%</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
