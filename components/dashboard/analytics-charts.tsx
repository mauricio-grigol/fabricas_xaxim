import React from "react";
import { Cpu, Layers, Scissors, ShieldAlert } from "lucide-react";
import { WasteRecord, WASTE_TYPES, WasteType, Machine } from "@/types/waste";

interface AnalyticsChartsProps {
  records: WasteRecord[];
  machines: Machine[];
}

export function AnalyticsCharts({ records, machines }: AnalyticsChartsProps) {
  const totalQuantity = records.reduce((sum, r) => sum + r.quantity, 0) || 1;

  // Totais por maquina
  const machineData = machines.map((machine) => {
    const machineRecords = records.filter((r) => r.machineId === machine.id);
    const quantity = machineRecords.reduce((sum, r) => sum + r.quantity, 0);
    const percentage = Math.round((quantity / totalQuantity) * 100);

    return {
      id: machine.id,
      name: machine.name,
      code: machine.code,
      quantity,
      percentage,
      count: machineRecords.length,
    };
  });

  // Totais por residuo
  const wasteKeys: WasteType[] = ["falha_tecelagem", "falha_corte", "emenda"];
  const typeIcons: Record<WasteType, React.ElementType> = {
    falha_tecelagem: ShieldAlert,
    falha_corte: Scissors,
    emenda: Layers,
  };

  const wasteData = wasteKeys.map((key) => {
    const typeRecords = records.filter((r) => r.wasteType === key);
    const quantity = typeRecords.reduce((sum, r) => sum + r.quantity, 0);
    const percentage = Math.round((quantity / totalQuantity) * 100);

    return {
      id: key,
      label: WASTE_TYPES[key].label,
      quantity,
      percentage,
      color: WASTE_TYPES[key].accentColor,
    };
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Distribuicao por Maquina */}
      <div className="glow-card p-5 sm:p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-heading font-bold text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Cpu className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              <span>Desempenho por Máquina (3 Postos)</span>
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Total: {records.reduce((s, r) => s + r.quantity, 0)} peças
            </span>
          </div>

          <div className="space-y-4">
            {machineData.map((m) => (
              <div key={m.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {m.name} ({m.code})
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500 dark:text-slate-400 text-[11px]">{m.count} logs</span>
                    <span className="font-bold font-heading text-slate-900 dark:text-white">
                      {m.quantity} peças ({m.percentage}%)
                    </span>
                  </div>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-600 to-cyan-400 transition-all duration-500 rounded-full"
                    style={{ width: `${Math.max(m.percentage, 3)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Distribuicao por Tipo de Residuo */}
      <div className="glow-card p-5 sm:p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-heading font-bold text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Layers className="w-4 h-4 text-violet-600 dark:text-violet-400" />
              <span>Incidência por Categoria de Defeito</span>
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">3 Categorias</span>
          </div>

          <div className="space-y-4">
            {wasteData.map((w) => {
              const Icon = typeIcons[w.id];
              const barGradient =
                w.id === "falha_tecelagem"
                  ? "from-rose-600 to-rose-400"
                  : w.id === "falha_corte"
                  ? "from-amber-600 to-amber-400"
                  : "from-cyan-600 to-cyan-400";

              return (
                <div key={w.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <Icon className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                      {w.label}
                    </span>
                    <span className="font-bold font-heading text-slate-900 dark:text-white">
                      {w.quantity} peças ({w.percentage}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full bg-gradient-to-r ${barGradient} transition-all duration-500 rounded-full`}
                      style={{ width: `${Math.max(w.percentage, 3)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
