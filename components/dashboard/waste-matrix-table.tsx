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
    if (val === 0) return "text-slate-400 bg-slate-50 border border-slate-200";
    const ratio = val / (grandTotal || 1);
    if (ratio > 0.3)
      return "bg-rose-100 text-rose-900 font-extrabold border-2 border-rose-300 shadow-sm";
    if (ratio > 0.15)
      return "bg-amber-100 text-amber-950 font-extrabold border-2 border-amber-300 shadow-sm";
    return "bg-cyan-50 text-cyan-900 font-bold border-2 border-cyan-300";
  };

  return (
    <div className={cn("glow-card p-5 sm:p-6 space-y-4 bg-white border-2 border-slate-300 shadow-sm", className)}>
      <div className="flex items-center justify-between pb-3 border-b-2 border-slate-200">
        <div>
          <h3 className="font-heading font-extrabold text-base text-slate-900 flex items-center gap-2">
            <Grid3X3 className="w-4 h-4 text-cyan-700" />
            <span>Matriz Cruzada: Postos de Trabalho x Defeitos</span>
          </h3>
          <p className="text-xs text-slate-500 font-medium">
            Mapeamento térmico de peças perdidas por máquina e causa
          </p>
        </div>
        <span className="text-xs font-black font-heading px-3 py-1 rounded-lg bg-slate-100 border-2 border-slate-300 text-slate-800">
          Total: {grandTotal.toLocaleString("pt-BR")} pçs
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-center text-xs">
          <thead>
            <tr className="border-b-2 border-slate-200 text-slate-700 font-extrabold uppercase tracking-wider text-[11px]">
              <th className="py-2.5 px-3 text-left">Posto / Máquina</th>
              <th className="py-2.5 px-3">Tecelagem</th>
              <th className="py-2.5 px-3">Corte</th>
              <th className="py-2.5 px-3">Emenda</th>
              <th className="py-2.5 px-3 text-right">Subtotal</th>
              <th className="py-2.5 px-3 text-right">Impacto (%)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 font-mono">
            {machines.map((m) => {
              const rowTotal = machineTotals[m.id] || 0;
              const pct = grandTotal > 0 ? Math.round((rowTotal / grandTotal) * 100) : 0;

              return (
                <tr key={m.id} className="hover:bg-cyan-50/60 transition-colors">
                  <td className="py-3 px-3 text-left font-sans font-bold text-slate-900">
                    {m.name} <span className="text-[11px] font-medium text-slate-500">({m.code})</span>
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
                  <td className="py-3 px-3 text-right font-black font-heading text-slate-950 text-sm">
                    {rowTotal}
                  </td>
                  <td className="py-3 px-3 text-right font-sans text-slate-800 font-bold">
                    {pct}%
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-300 font-extrabold bg-slate-100">
              <td className="py-2.5 px-3 text-left font-sans text-slate-900">Total por Defeito</td>
              <td className="py-2.5 px-3 text-rose-800 font-black">{typeTotals.falha_tecelagem}</td>
              <td className="py-2.5 px-3 text-amber-900 font-black">{typeTotals.falha_corte}</td>
              <td className="py-2.5 px-3 text-cyan-800 font-black">{typeTotals.emenda}</td>
              <td className="py-2.5 px-3 text-right text-slate-950 font-heading font-black text-sm">{grandTotal}</td>
              <td className="py-2.5 px-3 text-right font-sans text-slate-600">100%</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
