import React from "react";
import { Activity, Calendar, Award, AlertTriangle } from "lucide-react";
import { MetricCard } from "@/components/ui/metric-card";
import { WasteRecord, WASTE_TYPES, WasteType } from "@/types/waste";

interface KpiSummaryProps {
  records: WasteRecord[];
  isRealtimeActive: boolean;
}

export function KpiSummary({ records }: KpiSummaryProps) {
  const now = new Date();
  const todayStr = now.toISOString().split("T")[0];
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const todayRecords = records.filter(
    (r) => r.loggedAt.split("T")[0] === todayStr
  );
  const monthRecords = records.filter((r) => {
    const d = new Date(r.loggedAt);
    return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
  });

  const todayTotal = todayRecords.reduce((sum, r) => sum + r.quantity, 0);
  const monthTotal = monthRecords.reduce((sum, r) => sum + r.quantity, 0);

  // Maquina mais afetada no mes
  const machineTotals: Record<string, number> = {};
  records.forEach((r) => {
    machineTotals[r.machineId] = (machineTotals[r.machineId] || 0) + r.quantity;
  });

  const topMachineEntry = Object.entries(machineTotals).sort(
    (a, b) => b[1] - a[1]
  )[0];

  const topMachineName = topMachineEntry
    ? topMachineEntry[0] === "m1"
      ? "Máquina 01"
      : topMachineEntry[0] === "m2"
      ? "Máquina 02"
      : "Máquina 03"
    : "Sem dados";

  // Tipo de residuo predominante
  const typeTotals: Record<WasteType, number> = {
    falha_tecelagem: 0,
    falha_corte: 0,
    emenda: 0,
  };
  records.forEach((r) => {
    typeTotals[r.wasteType] = (typeTotals[r.wasteType] || 0) + r.quantity;
  });

  const topType = (Object.keys(typeTotals) as WasteType[]).sort(
    (a, b) => typeTotals[b] - typeTotals[a]
  )[0];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <MetricCard
        title="Perdas do Dia (Hoje)"
        value={`${todayTotal.toLocaleString("pt-BR")} peças`}
        subtitle={`${todayRecords.length} apontamento(s) hoje`}
        icon={Activity}
        accentColor="cyan"
        trend={{
          value: "Monitoramento ativo",
          isNeutral: true,
        }}
      />
      <MetricCard
        title="Acumulado do Mês"
        value={`${monthTotal.toLocaleString("pt-BR")} peças`}
        subtitle="Mês contábil vigente"
        icon={Calendar}
        accentColor="violet"
        trend={{
          value: `${monthRecords.length} lançamentos`,
          isNeutral: true,
        }}
      />
      <MetricCard
        title="Maior Concentração"
        value={topMachineName}
        subtitle={
          topMachineEntry
            ? `${topMachineEntry[1]} peças registradas`
            : "Aguardando dados"
        }
        icon={AlertTriangle}
        accentColor="amber"
      />
      <MetricCard
        title="Resíduo Crítico"
        value={topType ? WASTE_TYPES[topType].label : "N/D"}
        subtitle={
          topType
            ? `${typeTotals[topType]} peças (${
                records.length > 0
                  ? Math.round((typeTotals[topType] / (monthTotal || 1)) * 100)
                  : 0
              }%)`
            : "Nenhum apontamento"
        }
        icon={Award}
        accentColor="rose"
      />
    </div>
  );
}
