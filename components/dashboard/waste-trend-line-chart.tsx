"use client";

import React, { useState, useMemo } from "react";
import {
  TrendingUp,
  Calendar,
  Layers,
  ShieldAlert,
  Scissors,
  Link2,
  Target,
  BarChart3,
  Check,
  Eye,
  EyeOff,
} from "lucide-react";
import { WasteRecord, WasteType } from "@/types/waste";
import { cn, isToday, isSameDay, getLocalDateKey } from "@/lib/utils";

export type TrendPeriod = "daily" | "monthly" | "yearly";
export type DailyRange = 14 | 30;
export type MetricMode = "average" | "total";

interface WasteTrendLineChartProps {
  records: WasteRecord[];
  className?: string;
}

interface TrendPoint {
  key: string;
  label: string;
  shortLabel: string;
  fullDateLabel: string;
  weekday?: string;
  falha_tecelagem: number;
  falha_corte: number;
  emenda: number;
  total: number;
  bobinasCount: number;
  meta: number;
  isToday?: boolean;
}

export function WasteTrendLineChart({ records, className }: WasteTrendLineChartProps) {
  const [period, setPeriod] = useState<TrendPeriod>("daily");
  const [dailyRange, setDailyRange] = useState<DailyRange>(14);
  const [metricMode, setMetricMode] = useState<MetricMode>("average");

  // Filtros de visibilidade das linhas do gráfico
  const [showTecelagem, setShowTecelagem] = useState<boolean>(true);
  const [showCorte, setShowCorte] = useState<boolean>(true);
  const [showEmenda, setShowEmenda] = useState<boolean>(true);
  const [showMeta, setShowMeta] = useState<boolean>(true);
  const [showTotal, setShowTotal] = useState<boolean>(false);

  // Fator multiplicador de meta por bobina: 3 defeitos por bobina
  const META_FACTOR = 3;

  const weekdaysMap = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const monthsShort = [
    "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
    "Jul", "Ago", "Set", "Out", "Nov", "Dez",
  ];
  const monthsFull = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
  ];

  const now = new Date();
  const currentYear = now.getFullYear();

  // 1. Agregação dos dados conforme o período selecionado
  const trendData = useMemo<TrendPoint[]>(() => {
    // --- VISÃO DIÁRIA ---
    if (period === "daily") {
      const list: TrendPoint[] = [];
      const numDays = dailyRange;

      for (let i = numDays - 1; i >= 0; i--) {
        const d = new Date();
        d.setDate(now.getDate() - i);

        const key = getLocalDateKey(d);
        const dayNum = String(d.getDate()).padStart(2, "0");
        const monthNum = String(d.getMonth() + 1).padStart(2, "0");
        const weekday = weekdaysMap[d.getDay()];
        const fullDateLabel = `${dayNum} de ${monthsFull[d.getMonth()]} de ${d.getFullYear()}`;

        // Filtra estritamente os registros do dia
        const dayRecords = records.filter((r) => isSameDay(r.loggedAt, d));

        let tecelagem = 0;
        let corte = 0;
        let emenda = 0;

        dayRecords.forEach((r) => {
          if (r.wasteType === "falha_tecelagem") tecelagem += r.quantity;
          else if (r.wasteType === "falha_corte") corte += r.quantity;
          else if (r.wasteType === "emenda") emenda += r.quantity;
        });

        const bobinasCount = new Set(
          dayRecords.map((r) => r.bobinaNumero?.trim()).filter(Boolean)
        ).size;

        list.push({
          key,
          label: `${dayNum}/${monthNum}`,
          shortLabel: dayNum,
          fullDateLabel,
          weekday,
          falha_tecelagem: tecelagem,
          falha_corte: corte,
          emenda,
          total: tecelagem + corte + emenda,
          bobinasCount,
          meta: bobinasCount * META_FACTOR,
          isToday: isToday(d, now),
        });
      }
      return list;
    }

    // --- VISÃO MENSAL (12 Meses do Ano Vigente) ---
    if (period === "monthly") {
      const list: TrendPoint[] = [];

      for (let m = 0; m < 12; m++) {
        const key = `${currentYear}-${String(m + 1).padStart(2, "0")}`;
        const label = monthsShort[m];
        const fullDateLabel = `${monthsFull[m]} de ${currentYear}`;

        const monthRecords = records.filter((r) => {
          const d = new Date(r.loggedAt);
          return d.getFullYear() === currentYear && d.getMonth() === m;
        });

        let tecelagem = 0;
        let corte = 0;
        let emenda = 0;

        monthRecords.forEach((r) => {
          if (r.wasteType === "falha_tecelagem") tecelagem += r.quantity;
          else if (r.wasteType === "falha_corte") corte += r.quantity;
          else if (r.wasteType === "emenda") emenda += r.quantity;
        });

        const bobinasCount = new Set(
          monthRecords.map((r) => r.bobinaNumero?.trim()).filter(Boolean)
        ).size;

        list.push({
          key,
          label,
          shortLabel: label,
          fullDateLabel,
          falha_tecelagem: tecelagem,
          falha_corte: corte,
          emenda,
          total: tecelagem + corte + emenda,
          bobinasCount,
          meta: bobinasCount * META_FACTOR,
          isToday: m === now.getMonth(),
        });
      }
      return list;
    }

    // --- VISÃO ANUAL (Histórico Ano a Ano) ---
    // Identifica anos presentes nos registros ou gera os últimos 3 anos
    const yearsSet = new Set<number>();
    yearsSet.add(currentYear);
    yearsSet.add(currentYear - 1);
    yearsSet.add(currentYear - 2);

    records.forEach((r) => {
      const d = new Date(r.loggedAt);
      if (!isNaN(d.getTime())) {
        yearsSet.add(d.getFullYear());
      }
    });

    const sortedYears = Array.from(yearsSet).sort((a, b) => a - b);
    return sortedYears.map((yr) => {
      const key = String(yr);
      const label = String(yr);
      const fullDateLabel = `Ano de ${yr}`;

      const yearRecords = records.filter((r) => {
        const d = new Date(r.loggedAt);
        return d.getFullYear() === yr;
      });

      let tecelagem = 0;
      let corte = 0;
      let emenda = 0;

      yearRecords.forEach((r) => {
        if (r.wasteType === "falha_tecelagem") tecelagem += r.quantity;
        else if (r.wasteType === "falha_corte") corte += r.quantity;
        else if (r.wasteType === "emenda") emenda += r.quantity;
      });

      const bobinasCount = new Set(
        yearRecords.map((r) => r.bobinaNumero?.trim()).filter(Boolean)
      ).size;

      return {
        key,
        label,
        shortLabel: label,
        fullDateLabel,
        falha_tecelagem: tecelagem,
        falha_corte: corte,
        emenda,
        total: tecelagem + corte + emenda,
        bobinasCount,
        meta: bobinasCount * META_FACTOR,
        isToday: yr === currentYear,
      };
    });
  }, [records, period, dailyRange, currentYear]);

  // Ponto selecionado para inspeção detalhada
  const [selectedKey, setSelectedKey] = useState<string>("");

  const activePoint = useMemo(() => {
    if (selectedKey) {
      const found = trendData.find((p) => p.key === selectedKey);
      if (found) return found;
    }
    // Por padrão seleciona o último ponto da série (ex: hoje ou mês atual)
    return trendData[trendData.length - 1] || null;
  }, [trendData, selectedKey]);

  // Cálculos de Escala do Gráfico SVG
  const svgWidth = 840;
  const svgHeight = 280;
  const paddingLeft = 45;
  const paddingRight = 25;
  const paddingTop = 25;
  const paddingBottom = 40;

  const chartWidth = svgWidth - paddingLeft - paddingRight;
  const chartHeight = svgHeight - paddingTop - paddingBottom;

  // Retorna o valor numérico para cada métrica dependendo do modo ativo (Média por Bobina ou Volume em Peças)
  const getPointValue = (
    p: TrendPoint,
    key: "falha_tecelagem" | "falha_corte" | "emenda" | "total" | "meta"
  ): number => {
    if (metricMode === "average") {
      if (key === "meta") return META_FACTOR; // Linha contínua em 3.0 por bobina
      if (p.bobinasCount === 0) return 0;
      return Number((p[key] / p.bobinasCount).toFixed(2));
    }
    return p[key];
  };

  // Determina o valor máximo a ser desenhado considerando as linhas ativas e a meta
  const maxDataValue = useMemo(() => {
    if (metricMode === "average") {
      let max = 4.0;
      trendData.forEach((p) => {
        if (p.bobinasCount > 0) {
          if (showTecelagem) max = Math.max(max, p.falha_tecelagem / p.bobinasCount);
          if (showCorte) max = Math.max(max, p.falha_corte / p.bobinasCount);
          if (showEmenda) max = Math.max(max, p.emenda / p.bobinasCount);
          if (showTotal) max = Math.max(max, p.total / p.bobinasCount);
        }
        if (showMeta) max = Math.max(max, META_FACTOR);
      });
      return Math.max(5, Math.ceil(max * 1.25));
    } else {
      let max = 6;
      trendData.forEach((p) => {
        if (showTecelagem && p.falha_tecelagem > max) max = p.falha_tecelagem;
        if (showCorte && p.falha_corte > max) max = p.falha_corte;
        if (showEmenda && p.emenda > max) max = p.emenda;
        if (showTotal && p.total > max) max = p.total;
        if (showMeta && p.meta > max) max = p.meta;
      });
      return Math.max(6, Math.ceil(max * 1.25));
    }
  }, [trendData, metricMode, showTecelagem, showCorte, showEmenda, showTotal, showMeta]);

  // Funções de Projeção de Coordenadas
  const getX = (index: number) => {
    if (trendData.length <= 1) return paddingLeft + chartWidth / 2;
    return paddingLeft + (index / (trendData.length - 1)) * chartWidth;
  };

  const getY = (val: number) => {
    const clamped = Math.max(0, val);
    return paddingTop + chartHeight - (clamped / maxDataValue) * chartHeight;
  };

  // Gera caminhos SVG para cada linha respeitando a métrica selecionada
  const generatePath = (key: keyof Pick<TrendPoint, "falha_tecelagem" | "falha_corte" | "emenda" | "total" | "meta">) => {
    if (trendData.length === 0) return "";
    return trendData
      .map((p, i) => `${i === 0 ? "M" : "L"} ${getX(i).toFixed(1)},${getY(getPointValue(p, key)).toFixed(1)}`)
      .join(" ");
  };

  const generateAreaPath = (key: keyof Pick<TrendPoint, "falha_tecelagem" | "falha_corte" | "emenda" | "total">) => {
    if (trendData.length === 0) return "";
    const linePath = generatePath(key);
    const lastX = getX(trendData.length - 1).toFixed(1);
    const firstX = getX(0).toFixed(1);
    const bottomY = (paddingTop + chartHeight).toFixed(1);
    return `${linePath} L ${lastX},${bottomY} L ${firstX},${bottomY} Z`;
  };

  // Grade horizontal (4 divisões)
  const yTicks = useMemo(() => {
    const ticks = [];
    const count = 4;
    for (let i = 0; i <= count; i++) {
      const rawVal = (maxDataValue / count) * i;
      const val = metricMode === "average" ? Number(rawVal.toFixed(1)) : Math.round(rawVal);
      ticks.push({
        val,
        display: metricMode === "average" ? val.toFixed(1) : String(val),
        y: getY(val),
      });
    }
    return ticks;
  }, [maxDataValue, metricMode]);

  // Totais e Médias do Período para os Resumos Rápidos
  const periodTotals = useMemo(() => {
    const sumTecelagem = trendData.reduce((acc, p) => acc + p.falha_tecelagem, 0);
    const sumCorte = trendData.reduce((acc, p) => acc + p.falha_corte, 0);
    const sumEmenda = trendData.reduce((acc, p) => acc + p.emenda, 0);
    const sumTotal = sumTecelagem + sumCorte + sumEmenda;
    const sumBobinas = trendData.reduce((acc, p) => acc + p.bobinasCount, 0);
    const avgTecelagem = sumBobinas > 0 ? (sumTecelagem / sumBobinas).toFixed(2) : "0.00";
    const avgCorte = sumBobinas > 0 ? (sumCorte / sumBobinas).toFixed(2) : "0.00";
    const avgEmenda = sumBobinas > 0 ? (sumEmenda / sumBobinas).toFixed(2) : "0.00";
    const avgTotal = sumBobinas > 0 ? (sumTotal / sumBobinas).toFixed(2) : "0.00";
    return {
      sumTecelagem,
      sumCorte,
      sumEmenda,
      sumTotal,
      sumBobinas,
      avgTecelagem,
      avgCorte,
      avgEmenda,
      avgTotal,
    };
  }, [trendData]);

  return (
    <div className={cn("glow-card p-5 sm:p-6 space-y-4 bg-white border-2 border-slate-300 shadow-sm", className)}>
      {/* 1. Cabeçalho do Card com Controles de Granularidade */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b-2 border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-cyan-100 text-cyan-800 border border-cyan-300">
              <TrendingUp className="w-4 h-4 stroke-[2.5]" />
            </div>
            <h3 className="font-heading font-black text-base sm:text-lg text-slate-950">
              Evolução Temporal dos Defeitos (Gráfico de Linha)
            </h3>
            <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-800 border border-slate-300 font-mono font-black text-xs">
              {period === "daily" ? `${dailyRange} dias` : period === "monthly" ? "12 meses" : "Histórico anual"}
            </span>
          </div>
          <p className="text-xs text-slate-600 font-bold mt-0.5">
            Acompanhe a curva de perdas por tempo com linha contínua de meta em 3 defeitos por bobina.
          </p>
        </div>

        {/* Controles de Modo e Granularidade Temporal */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Seletor de Modo: Média por Bobina (Meta = 3.0) vs Volume em Peças */}
          <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border-2 border-slate-300 text-xs font-bold">
            <button
              type="button"
              onClick={() => setMetricMode("average")}
              className={cn(
                "px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1.5",
                metricMode === "average"
                  ? "bg-rose-700 text-white font-black shadow-xs"
                  : "text-slate-700 hover:text-slate-950"
              )}
              title="Exibe defeitos como taxa média por bobina com linha de meta contínua em 3.0"
            >
              <Target className="w-3.5 h-3.5" />
              <span>Média / Bobina (Meta = 3.0)</span>
            </button>
            <button
              type="button"
              onClick={() => setMetricMode("total")}
              className={cn(
                "px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1.5",
                metricMode === "total"
                  ? "bg-slate-900 text-white font-black shadow-xs"
                  : "text-slate-700 hover:text-slate-950"
              )}
              title="Exibe quantidade bruta de peças com meta proporcional (bobinas × 3)"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Volume em Peças</span>
            </button>
          </div>

          {/* Sub-filtro de dias quando Diário está ativo */}
          {period === "daily" && (
            <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border-2 border-slate-300 text-xs font-bold">
              <button
                type="button"
                onClick={() => setDailyRange(14)}
                className={cn(
                  "px-2.5 py-1 rounded-lg transition-all cursor-pointer",
                  dailyRange === 14
                    ? "bg-cyan-700 text-white font-black shadow-xs"
                    : "text-slate-700 hover:text-slate-950"
                )}
              >
                14 Dias
              </button>
              <button
                type="button"
                onClick={() => setDailyRange(30)}
                className={cn(
                  "px-2.5 py-1 rounded-lg transition-all cursor-pointer",
                  dailyRange === 30
                    ? "bg-cyan-700 text-white font-black shadow-xs"
                    : "text-slate-700 hover:text-slate-950"
                )}
              >
                30 Dias
              </button>
            </div>
          )}

          {/* Seletor Principal de Período */}
          <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border-2 border-slate-300 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setPeriod("daily");
                setSelectedKey("");
              }}
              className={cn(
                "px-3 py-1 rounded-lg transition-all cursor-pointer",
                period === "daily"
                  ? "bg-slate-900 text-white font-black shadow-xs"
                  : "text-slate-700 hover:text-slate-950"
              )}
            >
              Diário
            </button>
            <button
              type="button"
              onClick={() => {
                setPeriod("monthly");
                setSelectedKey("");
              }}
              className={cn(
                "px-3 py-1 rounded-lg transition-all cursor-pointer",
                period === "monthly"
                  ? "bg-slate-900 text-white font-black shadow-xs"
                  : "text-slate-700 hover:text-slate-950"
              )}
            >
              Mensal
            </button>
            <button
              type="button"
              onClick={() => {
                setPeriod("yearly");
                setSelectedKey("");
              }}
              className={cn(
                "px-3 py-1 rounded-lg transition-all cursor-pointer",
                period === "yearly"
                  ? "bg-slate-900 text-white font-black shadow-xs"
                  : "text-slate-700 hover:text-slate-950"
              )}
            >
              Anual
            </button>
          </div>
        </div>
      </div>

      {/* 2. Barra de Filtros Interativos das Linhas (Liga/Desliga de Defeitos e Meta) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-xl bg-slate-50 border-2 border-slate-200">
        <div className="flex items-center gap-1.5 text-xs font-black text-slate-800">
          <Layers className="w-4 h-4 text-slate-600" />
          <span>Linhas no Gráfico:</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Toggle Tecelagem */}
          <button
            type="button"
            onClick={() => setShowTecelagem(!showTecelagem)}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1 rounded-lg border-2 font-bold transition-all cursor-pointer",
              showTecelagem
                ? "bg-rose-50 text-rose-950 border-rose-400 shadow-xs"
                : "bg-white text-slate-400 border-slate-300 opacity-60 hover:opacity-100"
            )}
            title="Ligar ou desligar linha de Tecelagem"
          >
            <span
              className={cn(
                "w-3 h-3 rounded-full flex items-center justify-center border",
                showTecelagem ? "bg-rose-600 border-rose-700 text-white" : "bg-slate-200 border-slate-400"
              )}
            >
              {showTecelagem && <Check className="w-2.5 h-2.5 stroke-[3]" />}
            </span>
            <span>Tecelagem</span>
            <span className="font-mono text-[11px] font-black ml-0.5 text-rose-800">
              {metricMode === "average" ? `(${periodTotals.avgTecelagem}/bob)` : `(${periodTotals.sumTecelagem} pçs)`}
            </span>
          </button>

          {/* Toggle Corte */}
          <button
            type="button"
            onClick={() => setShowCorte(!showCorte)}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1 rounded-lg border-2 font-bold transition-all cursor-pointer",
              showCorte
                ? "bg-amber-50 text-amber-950 border-amber-400 shadow-xs"
                : "bg-white text-slate-400 border-slate-300 opacity-60 hover:opacity-100"
            )}
            title="Ligar ou desligar linha de Corte"
          >
            <span
              className={cn(
                "w-3 h-3 rounded-full flex items-center justify-center border",
                showCorte ? "bg-amber-600 border-amber-700 text-white" : "bg-slate-200 border-slate-400"
              )}
            >
              {showCorte && <Check className="w-2.5 h-2.5 stroke-[3]" />}
            </span>
            <span>Corte</span>
            <span className="font-mono text-[11px] font-black ml-0.5 text-amber-800">
              {metricMode === "average" ? `(${periodTotals.avgCorte}/bob)` : `(${periodTotals.sumCorte} pçs)`}
            </span>
          </button>

          {/* Toggle Emenda */}
          <button
            type="button"
            onClick={() => setShowEmenda(!showEmenda)}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1 rounded-lg border-2 font-bold transition-all cursor-pointer",
              showEmenda
                ? "bg-cyan-50 text-cyan-950 border-cyan-400 shadow-xs"
                : "bg-white text-slate-400 border-slate-300 opacity-60 hover:opacity-100"
            )}
            title="Ligar ou desligar linha de Emenda"
          >
            <span
              className={cn(
                "w-3 h-3 rounded-full flex items-center justify-center border",
                showEmenda ? "bg-cyan-600 border-cyan-700 text-white" : "bg-slate-200 border-slate-400"
              )}
            >
              {showEmenda && <Check className="w-2.5 h-2.5 stroke-[3]" />}
            </span>
            <span>Emenda</span>
            <span className="font-mono text-[11px] font-black ml-0.5 text-cyan-800">
              {metricMode === "average" ? `(${periodTotals.avgEmenda}/bob)` : `(${periodTotals.sumEmenda} pçs)`}
            </span>
          </button>

          {/* Toggle Meta (Linha Contínua) */}
          <button
            type="button"
            onClick={() => setShowMeta(!showMeta)}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1 rounded-lg border-2 font-bold transition-all cursor-pointer",
              showMeta
                ? "bg-rose-100/70 text-rose-900 border-rose-400 shadow-xs"
                : "bg-white text-slate-400 border-slate-300 opacity-60 hover:opacity-100"
            )}
            title="Ligar ou desligar linha contínua de Meta"
          >
            <span
              className={cn(
                "w-3 h-3 rounded-full flex items-center justify-center border",
                showMeta ? "bg-rose-700 border-rose-800 text-white" : "bg-slate-200 border-slate-400"
              )}
            >
              {showMeta && <Check className="w-2.5 h-2.5 stroke-[3]" />}
            </span>
            <Target className="w-3.5 h-3.5 text-rose-700" />
            <span>{metricMode === "average" ? "Meta Contínua (3.0/bobina)" : "Meta (Bobinas × 3)"}</span>
          </button>

          {/* Toggle Total Geral */}
          <button
            type="button"
            onClick={() => setShowTotal(!showTotal)}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1 rounded-lg border-2 font-bold transition-all cursor-pointer",
              showTotal
                ? "bg-slate-200 text-slate-950 border-slate-400 shadow-xs"
                : "bg-white text-slate-400 border-slate-300 opacity-60 hover:opacity-100"
            )}
            title="Ligar ou desligar linha de Total Geral"
          >
            <span
              className={cn(
                "w-3 h-3 rounded-full flex items-center justify-center border",
                showTotal ? "bg-slate-800 border-slate-900 text-white" : "bg-slate-200 border-slate-400"
              )}
            >
              {showTotal && <Check className="w-2.5 h-2.5 stroke-[3]" />}
            </span>
            <span>Total Geral</span>
          </button>
        </div>
      </div>

      {/* 3. Área do Gráfico de Linha SVG */}
      <div className="relative pt-2">
        <div className="w-full overflow-x-auto custom-scrollbar pb-2">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full min-w-[680px] h-64 sm:h-72 md:h-80 select-none overflow-visible"
          >
            <defs>
              {/* Gradientes sutis para preenchimento de área sob a curva */}
              <linearGradient id="area-tecelagem" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#e11d48" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#e11d48" stopOpacity="0.00" />
              </linearGradient>
              <linearGradient id="area-corte" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#d97706" stopOpacity="0.20" />
                <stop offset="100%" stopColor="#d97706" stopOpacity="0.00" />
              </linearGradient>
              <linearGradient id="area-emenda" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0891b2" stopOpacity="0.20" />
                <stop offset="100%" stopColor="#0891b2" stopOpacity="0.00" />
              </linearGradient>
              <linearGradient id="area-total" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#334155" stopOpacity="0.15" />
                <stop offset="100%" stopColor="#334155" stopOpacity="0.00" />
              </linearGradient>
            </defs>

            {/* Linhas Horizontais da Grade e Eixo Y */}
            {yTicks.map((tick) => (
              <g key={tick.val}>
                <line
                  x1={paddingLeft}
                  y1={tick.y}
                  x2={paddingLeft + chartWidth}
                  y2={tick.y}
                  stroke="#cbd5e1"
                  strokeDasharray="4 4"
                  strokeWidth="1"
                />
                <text
                  x={paddingLeft - 8}
                  y={tick.y + 3}
                  textAnchor="end"
                  fill="#64748b"
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  {tick.val}
                </text>
              </g>
            ))}

            {/* LINHA DE META CONTÍNUA (3.0 POR BOBINA OU PROPORCIONAL AO VOLUME) */}
            {showMeta && (
              <g>
                {metricMode === "average" ? (
                  <>
                    {/* Linha Contínua Reta Horizontal em 3.0 cruzando todo o gráfico */}
                    <line
                      x1={paddingLeft}
                      y1={getY(META_FACTOR)}
                      x2={paddingLeft + chartWidth}
                      y2={getY(META_FACTOR)}
                      stroke="#e11d48"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      opacity="0.95"
                    />
                    {/* Badge Indicador de Meta Contínua */}
                    <g
                      transform={`translate(${paddingLeft + chartWidth - 116}, ${Math.max(
                        paddingTop + 2,
                        Math.min(paddingTop + chartHeight - 20, getY(META_FACTOR) - 12)
                      )})`}
                    >
                      <rect
                        x="0"
                        y="0"
                        width="114"
                        height="18"
                        rx="4"
                        fill="#ffe4e6"
                        stroke="#e11d48"
                        strokeWidth="1.2"
                      />
                      <text
                        x="57"
                        y="12.5"
                        textAnchor="middle"
                        fill="#9f1239"
                        fontSize="9"
                        fontFamily="monospace"
                        fontWeight="900"
                      >
                        META FIXA: 3.0 / BOB
                      </text>
                    </g>
                  </>
                ) : (
                  <>
                    {/* Linha Contínua Sólida no Volume em Peças */}
                    <path
                      d={generatePath("meta")}
                      fill="none"
                      stroke="#e11d48"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity="0.95"
                    />
                    {/* Marcadores discretos da meta em cada ponto */}
                    {trendData.map((p, i) => {
                      const x = getX(i);
                      const y = getY(p.meta);
                      return (
                        <circle
                          key={`meta-dot-${p.key}`}
                          cx={x}
                          cy={y}
                          r={3}
                          fill="#ffe4e6"
                          stroke="#e11d48"
                          strokeWidth={1.5}
                        />
                      );
                    })}
                  </>
                )}
              </g>
            )}

            {/* CURVAS E ÁREAS: EMENDA (Ciano) */}
            {showEmenda && (
              <g>
                <path d={generateAreaPath("emenda")} fill="url(#area-emenda)" />
                <path
                  d={generatePath("emenda")}
                  fill="none"
                  stroke="#0891b2"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            )}

            {/* CURVAS E ÁREAS: CORTE (Âmbar) */}
            {showCorte && (
              <g>
                <path d={generateAreaPath("falha_corte")} fill="url(#area-corte)" />
                <path
                  d={generatePath("falha_corte")}
                  fill="none"
                  stroke="#d97706"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            )}

            {/* CURVAS E ÁREAS: TECELAGEM (Rose) */}
            {showTecelagem && (
              <g>
                <path d={generateAreaPath("falha_tecelagem")} fill="url(#area-tecelagem)" />
                <path
                  d={generatePath("falha_tecelagem")}
                  fill="none"
                  stroke="#e11d48"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            )}

            {/* CURVAS E ÁREAS: TOTAL GERAL (Slate) */}
            {showTotal && (
              <g>
                <path d={generateAreaPath("total")} fill="url(#area-total)" />
                <path
                  d={generatePath("total")}
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="2.5"
                  strokeDasharray="4 2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            )}

            {/* CURSOR VERTICAL NO PONTO SELECIONADO */}
            {activePoint && (
              <g>
                {trendData.map((p, i) => {
                  if (p.key !== activePoint.key) return null;
                  const x = getX(i);
                  return (
                    <g key={`cursor-${p.key}`}>
                      <line
                        x1={x}
                        y1={paddingTop}
                        x2={x}
                        y2={paddingTop + chartHeight}
                        stroke="#0f172a"
                        strokeWidth="1.5"
                        strokeDasharray="3 3"
                        opacity="0.75"
                      />
                    </g>
                  );
                })}
              </g>
            )}

            {/* PONTOS (DOTS) INTERATIVOS EM CADA MARCO TEMPORAL */}
            {trendData.map((p, i) => {
              const x = getX(i);
              const isSelected = activePoint?.key === p.key;

              // Renderiza rótulo do Eixo X (a cada 2 ou 3 dias se houver 30 dias para não sobrepor)
              const showLabel =
                period !== "daily" ||
                dailyRange === 14 ||
                i % 2 === 0 ||
                i === trendData.length - 1;

              return (
                <g
                  key={p.key}
                  onClick={() => setSelectedKey(p.key)}
                  className="cursor-pointer group"
                >
                  {/* Zona de clique invisível ampla */}
                  <rect
                    x={x - (chartWidth / trendData.length) / 2}
                    y={paddingTop}
                    width={chartWidth / trendData.length}
                    height={chartHeight}
                    fill="transparent"
                  />

                  {/* Ponto Emenda */}
                  {showEmenda && (
                    <circle
                      cx={x}
                      cy={getY(getPointValue(p, "emenda"))}
                      r={isSelected ? 6 : 3.5}
                      fill="#0891b2"
                      stroke="#ffffff"
                      strokeWidth={isSelected ? 2.5 : 1.5}
                      className="transition-all duration-200"
                    />
                  )}

                  {/* Ponto Corte */}
                  {showCorte && (
                    <circle
                      cx={x}
                      cy={getY(getPointValue(p, "falha_corte"))}
                      r={isSelected ? 6 : 3.5}
                      fill="#d97706"
                      stroke="#ffffff"
                      strokeWidth={isSelected ? 2.5 : 1.5}
                      className="transition-all duration-200"
                    />
                  )}

                  {/* Ponto Tecelagem */}
                  {showTecelagem && (
                    <circle
                      cx={x}
                      cy={getY(getPointValue(p, "falha_tecelagem"))}
                      r={isSelected ? 7 : 4}
                      fill="#e11d48"
                      stroke="#ffffff"
                      strokeWidth={isSelected ? 2.8 : 1.8}
                      className="transition-all duration-200"
                    />
                  )}

                  {/* Ponto Total */}
                  {showTotal && (
                    <circle
                      cx={x}
                      cy={getY(getPointValue(p, "total"))}
                      r={isSelected ? 5 : 3}
                      fill="#1e293b"
                      stroke="#ffffff"
                      strokeWidth={1.5}
                    />
                  )}

                  {/* Rótulo do Eixo X */}
                  {showLabel && (
                    <text
                      x={x}
                      y={paddingTop + chartHeight + 18}
                      textAnchor="middle"
                      fill={isSelected ? "#020617" : "#64748b"}
                      fontSize={isSelected ? "11" : "10"}
                      fontWeight={isSelected ? "900" : "bold"}
                      fontFamily="monospace"
                    >
                      {p.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* 4. Painel Interativo de Toque: Inspeção Detalhada do Ponto Selecionado */}
      {activePoint && (() => {
        const avgTec = activePoint.bobinasCount > 0 ? (activePoint.falha_tecelagem / activePoint.bobinasCount).toFixed(2) : "0.00";
        const avgCor = activePoint.bobinasCount > 0 ? (activePoint.falha_corte / activePoint.bobinasCount).toFixed(2) : "0.00";
        const avgEme = activePoint.bobinasCount > 0 ? (activePoint.emenda / activePoint.bobinasCount).toFixed(2) : "0.00";
        const avgTot = activePoint.bobinasCount > 0 ? (activePoint.total / activePoint.bobinasCount).toFixed(2) : "0.00";
        const isWithinMeta = activePoint.bobinasCount > 0
          ? Number(avgTec) <= META_FACTOR
          : activePoint.falha_tecelagem === 0;

        return (
          <div className="p-3.5 sm:p-4 rounded-xl bg-slate-50 border-2 border-slate-200 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            {/* Identificação do Ponto Temporal */}
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-cyan-100 text-cyan-950 border border-cyan-300 font-mono font-black text-xs shrink-0 flex flex-col items-center justify-center min-w-[50px]">
                <span>{activePoint.label}</span>
                {activePoint.weekday && (
                  <span className="text-[9px] uppercase font-bold text-cyan-800">{activePoint.weekday}</span>
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm sm:text-base font-black text-slate-950">
                    {activePoint.fullDateLabel}
                  </span>
                  {activePoint.isToday && (
                    <span className="text-[10px] uppercase font-black px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-300">
                      Hoje
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700 font-bold mt-0.5">
                  <span>{activePoint.bobinasCount} bobina(s) registradas</span>
                  <span>•</span>
                  <span className="text-rose-800 font-mono">
                    {metricMode === "average" ? "Meta: 3.00 def./bobina" : `Meta: ${activePoint.meta} falhas (${activePoint.bobinasCount} × 3)`}
                  </span>
                  <span>•</span>
                  {/* Status em relação à Meta de Tecelagem */}
                  <span
                    className={cn(
                      "px-1.5 py-0.5 rounded text-[10px] font-black border",
                      isWithinMeta
                        ? "bg-emerald-100 text-emerald-900 border-emerald-300"
                        : "bg-rose-100 text-rose-900 border-rose-300"
                    )}
                  >
                    {metricMode === "average"
                      ? isWithinMeta
                        ? `Tecelagem dentro da Meta (${avgTec} ≤ 3.0 / bobina)`
                        : `Tecelagem Acima da Meta (${avgTec} > 3.0 / bobina)`
                      : activePoint.falha_tecelagem <= activePoint.meta
                      ? `Tecelagem dentro da Meta (${activePoint.falha_tecelagem} ≤ ${activePoint.meta})`
                      : `Tecelagem Acima da Meta (+${activePoint.falha_tecelagem - activePoint.meta})`}
                  </span>
                </div>
              </div>
            </div>

            {/* Cards com as Quantidades Exatas no Ponto Selecionado */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {/* Tecelagem */}
              <div className="bg-rose-50 border border-rose-200 rounded-lg p-2 flex flex-col justify-between">
                <span className="text-[10px] font-black text-rose-800 uppercase leading-tight">
                  Tecelagem
                </span>
                <span className="text-sm font-mono font-black text-rose-950 mt-0.5">
                  {metricMode === "average" ? `${avgTec} /bob` : `${activePoint.falha_tecelagem} pçs`}
                </span>
                {metricMode === "average" && (
                  <span className="text-[10px] text-rose-700 font-semibold font-mono">
                    {activePoint.falha_tecelagem} peças
                  </span>
                )}
              </div>

              {/* Corte */}
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-2 flex flex-col justify-between">
                <span className="text-[10px] font-black text-amber-800 uppercase leading-tight">
                  Corte
                </span>
                <span className="text-sm font-mono font-black text-amber-950 mt-0.5">
                  {metricMode === "average" ? `${avgCor} /bob` : `${activePoint.falha_corte} pçs`}
                </span>
                {metricMode === "average" && (
                  <span className="text-[10px] text-amber-700 font-semibold font-mono">
                    {activePoint.falha_corte} peças
                  </span>
                )}
              </div>

              {/* Emenda */}
              <div className="bg-cyan-50 border border-cyan-200 rounded-lg p-2 flex flex-col justify-between">
                <span className="text-[10px] font-black text-cyan-800 uppercase leading-tight">
                  Emenda
                </span>
                <span className="text-sm font-mono font-black text-cyan-950 mt-0.5">
                  {metricMode === "average" ? `${avgEme} /bob` : `${activePoint.emenda} pçs`}
                </span>
                {metricMode === "average" && (
                  <span className="text-[10px] text-cyan-700 font-semibold font-mono">
                    {activePoint.emenda} peças
                  </span>
                )}
              </div>

              {/* Meta */}
              <div className="bg-rose-100/70 border border-rose-300 rounded-lg p-2 flex flex-col justify-between">
                <span className="text-[10px] font-black text-rose-900 uppercase leading-tight">
                  {metricMode === "average" ? "Meta Fixa" : `Meta (${activePoint.bobinasCount} × 3)`}
                </span>
                <span className="text-sm font-mono font-black text-rose-950 mt-0.5">
                  {metricMode === "average" ? "3.00 /bob" : `${activePoint.meta} pçs`}
                </span>
                {metricMode === "average" && (
                  <span className="text-[10px] text-rose-700 font-semibold font-mono">
                    {activePoint.meta} pçs total
                  </span>
                )}
              </div>

              {/* Total Geral */}
              <div className="bg-slate-100 border border-slate-300 rounded-lg p-2 flex flex-col justify-between col-span-2 sm:col-span-1">
                <span className="text-[10px] font-black text-slate-800 uppercase leading-tight">
                  Total Geral
                </span>
                <span className="text-sm font-mono font-black text-slate-950 mt-0.5">
                  {metricMode === "average" ? `${avgTot} /bob` : `${activePoint.total} pçs`}
                </span>
                {metricMode === "average" && (
                  <span className="text-[10px] text-slate-600 font-semibold font-mono">
                    {activePoint.total} peças
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
