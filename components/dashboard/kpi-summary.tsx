import React from "react";
import { Activity, Calendar, QrCode, ShieldAlert, CheckCircle2 } from "lucide-react";
import { MetricCard } from "@/components/ui/metric-card";
import { WasteRecord, WasteType } from "@/types/waste";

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

  // Calculo dos totais por tipo de falha (acumulado geral / filtrado)
  const totalsByWasteType: Record<WasteType, number> = {
    falha_tecelagem: 0,
    falha_corte: 0,
    emenda: 0,
  };

  records.forEach((r) => {
    if (totalsByWasteType[r.wasteType] !== undefined) {
      totalsByWasteType[r.wasteType] += r.quantity;
    }
  });

  // Calculo dos totais de hoje por tipo de falha
  const todayTotalsByWasteType: Record<WasteType, number> = {
    falha_tecelagem: 0,
    falha_corte: 0,
    emenda: 0,
  };

  todayRecords.forEach((r) => {
    if (todayTotalsByWasteType[r.wasteType] !== undefined) {
      todayTotalsByWasteType[r.wasteType] += r.quantity;
    }
  });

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
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
      {/* 1. Perdas do Dia */}
      <MetricCard
        title="Perdas do Dia (Hoje)"
        value={`${todayTotal.toLocaleString("pt-BR")} peças`}
        subtitle="Volume de refugos hoje"
        icon={Activity}
        accentColor="cyan"
        trend={{
          value: `${todayRecords.length} lançamentos hoje`,
          isNeutral: true,
        }}
      />

      {/* 2. Quantidade de Bobinas & Totais das 3 Falhas */}
      <MetricCard
        title="Bobinas & Totais por Falha"
        value={
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold font-heading text-slate-950">
              {todayBobinasCount}
            </span>
            <span className="text-xs font-bold text-slate-600">hoje</span>
            <span className="text-slate-300 font-bold">|</span>
            <span className="text-xl sm:text-2xl font-black font-heading text-cyan-800">
              {monthBobinasCount}
            </span>
            <span className="text-xs font-bold text-slate-600">no mês</span>
          </div>
        }
        icon={QrCode}
        accentColor="cyan"
      >
        <div className="pt-2.5 border-t border-slate-200 mt-2">
          <div className="text-[10px] font-black uppercase tracking-wider text-slate-700 mb-1.5 flex items-center justify-between">
            <span>Totais das 3 Falhas:</span>
            <span className="text-slate-500 font-mono font-bold">
              {todayRecords.length} lançamentos hoje
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {/* 1. Falha de Tecelagem */}
            <div className="bg-rose-50 border border-rose-200 rounded-lg p-1.5 flex flex-col justify-between">
              <span className="text-[10px] font-black text-rose-800 uppercase leading-tight truncate">
                Tecelagem
              </span>
              <span className="text-xs sm:text-sm font-mono font-black text-rose-950 mt-0.5">
                {totalsByWasteType.falha_tecelagem} pçs
              </span>
              <span className="text-[9px] text-rose-700 font-bold mt-0.5">
                {todayTotalsByWasteType.falha_tecelagem} hoje
              </span>
            </div>

            {/* 2. Falha de Corte */}
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-1.5 flex flex-col justify-between">
              <span className="text-[10px] font-black text-amber-800 uppercase leading-tight truncate">
                Corte
              </span>
              <span className="text-xs sm:text-sm font-mono font-black text-amber-950 mt-0.5">
                {totalsByWasteType.falha_corte} pçs
              </span>
              <span className="text-[9px] text-amber-700 font-bold mt-0.5">
                {todayTotalsByWasteType.falha_corte} hoje
              </span>
            </div>

            {/* 3. Emenda */}
            <div className="bg-cyan-50 border border-cyan-200 rounded-lg p-1.5 flex flex-col justify-between">
              <span className="text-[10px] font-black text-cyan-800 uppercase leading-tight truncate">
                Emenda
              </span>
              <span className="text-xs sm:text-sm font-mono font-black text-cyan-950 mt-0.5">
                {totalsByWasteType.emenda} pçs
              </span>
              <span className="text-[9px] text-cyan-700 font-bold mt-0.5">
                {todayTotalsByWasteType.emenda} hoje
              </span>
            </div>
          </div>
        </div>
      </MetricCard>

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
        trend={{
          value: criticalBobinasCount === 0 ? "Tolerância atendida" : "Ação requerida",
          isPositive: criticalBobinasCount === 0,
        }}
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
