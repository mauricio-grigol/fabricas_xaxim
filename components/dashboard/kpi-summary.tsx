import React from "react";
import { Activity, Calendar, QrCode, ShieldAlert, CheckCircle2 } from "lucide-react";
import { MetricCard } from "@/components/ui/metric-card";
import { WasteRecord } from "@/types/waste";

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

  // Bobinas distintas apontadas hoje e no mês
  const todayBobinasCount = new Set(
    todayRecords.map((r) => r.bobinaNumero?.trim()).filter(Boolean)
  ).size;

  const monthBobinasCount = new Set(
    monthRecords.map((r) => r.bobinaNumero?.trim()).filter(Boolean)
  ).size;

  // Calculo do Poka-Yoke de Alerta de Tecelagem (> 3 falhas por bobina)
  const tecelagemPorBobina: Record<string, number> = {};
  records.forEach((r) => {
    const b = r.bobinaNumero?.trim();
    if (!b) return;
    if (r.wasteType === "falha_tecelagem") {
      tecelagemPorBobina[b] = (tecelagemPorBobina[b] || 0) + r.quantity;
    }
  });

  const criticalBobinasCount = Object.values(tecelagemPorBobina).filter(
    (qtd) => qtd > 3
  ).length;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 1. Perdas do Dia */}
      <MetricCard
        title="Perdas do Dia (Hoje)"
        value={`${todayTotal.toLocaleString("pt-BR")} peças`}
        subtitle="Volume de refugos hoje"
        icon={Activity}
        accentColor="cyan"
        trend={{
          value: "Monitoramento em tempo real",
          isNeutral: true,
        }}
      />

      {/* 2. Quantidade de Bobinas Monitoradas */}
      <MetricCard
        title="Bobinas Apontadas (Hoje)"
        value={`${todayBobinasCount} bobina(s)`}
        subtitle={`${monthBobinasCount} acumuladas no mês`}
        icon={QrCode}
        accentColor="cyan"
        trend={{
          value: `${todayRecords.length} lançamentos hoje`,
          isNeutral: true,
        }}
      />

      {/* 3. Alerta Crítico de Tecelagem (> 3) */}
      <MetricCard
        title="Alerta de Tecelagem (>3)"
        value={
          criticalBobinasCount === 0
            ? "Conforme"
            : `${criticalBobinasCount} bobina(s)`
        }
        subtitle={
          criticalBobinasCount === 0
            ? "Todas com ≤ 3 falhas de tecelagem"
            : "Ultrapassaram o teto de 3 peças"
        }
        icon={criticalBobinasCount === 0 ? CheckCircle2 : ShieldAlert}
        accentColor={criticalBobinasCount === 0 ? "emerald" : "rose"}
      />

      {/* 4. Total Acumulado do Mês */}
      <MetricCard
        title="Acumulado do Mês"
        value={`${monthTotal.toLocaleString("pt-BR")} peças`}
        subtitle={`Em ${monthBobinasCount} bobina(s) no mês`}
        icon={Calendar}
        accentColor="violet"
        trend={{
          value: "Mês contábil vigente",
          isNeutral: true,
        }}
      />
    </div>
  );
}
