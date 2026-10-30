"use client";

import React from "react";
import { Activity, Calendar, QrCode, Target, Clock } from "lucide-react";
import { MetricCard } from "@/components/ui/metric-card";
import { WasteRecord, WasteType } from "@/types/waste";
import { cn, isToday, isCurrentMonth, getShiftInfo, getCurrentShift } from "@/lib/utils";

interface KpiSummaryProps {
  records: WasteRecord[];
  isRealtimeActive: boolean;
}

export function KpiSummary({ records }: KpiSummaryProps) {
  const now = new Date();

  // Filtragem estrita: Hoje = 00:00:00 até 23:59:59 no horário local
  const todayRecords = records.filter((r) => isToday(r.loggedAt, now));
  const monthRecords = records.filter((r) => isCurrentMonth(r.loggedAt, now));

  const todayTotal = todayRecords.reduce((sum, r) => sum + r.quantity, 0);
  const monthTotal = monthRecords.reduce((sum, r) => sum + r.quantity, 0);

  // Bobinas distintas apontadas hoje e no mês
  const todayBobinasCount = new Set(
    todayRecords.map((r) => r.bobinaNumero?.trim()).filter(Boolean)
  ).size;

  const monthBobinasCount = new Set(
    monthRecords.map((r) => r.bobinaNumero?.trim()).filter(Boolean)
  ).size;

  // Totais do dia por tipo de falha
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

  // Totais do mês por tipo de falha
  const monthTotalsByWasteType: Record<WasteType, number> = {
    falha_tecelagem: 0,
    falha_corte: 0,
    emenda: 0,
  };
  monthRecords.forEach((r) => {
    if (monthTotalsByWasteType[r.wasteType] !== undefined) {
      monthTotalsByWasteType[r.wasteType] += r.quantity;
    }
  });

  // Partição dos registros de hoje por turno operacional da fábrica:
  // - Turno 1: 05:00 às 14:48
  // - Turno 2: 14:49 às 00:16
  const t1Records = todayRecords.filter((r) => getShiftInfo(r.loggedAt).id === "T1");
  const t2Records = todayRecords.filter((r) => getShiftInfo(r.loggedAt).id === "T2");

  const t1BobinasCount = new Set(
    t1Records.map((r) => r.bobinaNumero?.trim()).filter(Boolean)
  ).size;

  const t2BobinasCount = new Set(
    t2Records.map((r) => r.bobinaNumero?.trim()).filter(Boolean)
  ).size;

  const t1Total = t1Records.reduce((sum, r) => sum + r.quantity, 0);
  const t2Total = t2Records.reduce((sum, r) => sum + r.quantity, 0);

  const t1TotalsByWasteType: Record<WasteType, number> = {
    falha_tecelagem: 0,
    falha_corte: 0,
    emenda: 0,
  };
  t1Records.forEach((r) => {
    if (t1TotalsByWasteType[r.wasteType] !== undefined) {
      t1TotalsByWasteType[r.wasteType] += r.quantity;
    }
  });

  const t2TotalsByWasteType: Record<WasteType, number> = {
    falha_tecelagem: 0,
    falha_corte: 0,
    emenda: 0,
  };
  t2Records.forEach((r) => {
    if (t2TotalsByWasteType[r.wasteType] !== undefined) {
      t2TotalsByWasteType[r.wasteType] += r.quantity;
    }
  });

  // Partição dos registros do MÊS por turno operacional da fábrica:
  // - Turno 1: 05:00 às 14:48
  // - Turno 2: 14:49 às 00:16
  const monthT1Records = monthRecords.filter((r) => getShiftInfo(r.loggedAt).id === "T1");
  const monthT2Records = monthRecords.filter((r) => getShiftInfo(r.loggedAt).id === "T2");

  const monthT1BobinasCount = new Set(
    monthT1Records.map((r) => r.bobinaNumero?.trim()).filter(Boolean)
  ).size;

  const monthT2BobinasCount = new Set(
    monthT2Records.map((r) => r.bobinaNumero?.trim()).filter(Boolean)
  ).size;

  const monthT1Total = monthT1Records.reduce((sum, r) => sum + r.quantity, 0);
  const monthT2Total = monthT2Records.reduce((sum, r) => sum + r.quantity, 0);

  const monthT1TotalsByWasteType: Record<WasteType, number> = {
    falha_tecelagem: 0,
    falha_corte: 0,
    emenda: 0,
  };
  monthT1Records.forEach((r) => {
    if (monthT1TotalsByWasteType[r.wasteType] !== undefined) {
      monthT1TotalsByWasteType[r.wasteType] += r.quantity;
    }
  });

  const monthT2TotalsByWasteType: Record<WasteType, number> = {
    falha_tecelagem: 0,
    falha_corte: 0,
    emenda: 0,
  };
  monthT2Records.forEach((r) => {
    if (monthT2TotalsByWasteType[r.wasteType] !== undefined) {
      monthT2TotalsByWasteType[r.wasteType] += r.quantity;
    }
  });

  const currentShift = getCurrentShift();

  // Card 4: Calculo da Media Ponderada e Meta de 3 falhas de tecelagem por bobina
  const targetRecords = monthBobinasCount > 0 ? monthRecords : todayRecords;
  const totalBobinasMeta = monthBobinasCount > 0 ? monthBobinasCount : todayBobinasCount;
  const totalTecelagemMeta = targetRecords
    .filter((r) => r.wasteType === "falha_tecelagem")
    .reduce((sum, r) => sum + r.quantity, 0);

  const mediaTecelagemPorBobina = totalBobinasMeta > 0 ? totalTecelagemMeta / totalBobinasMeta : 0;
  const META_TECELAGEM = 3.0;
  const isWithinMeta = mediaTecelagemPorBobina <= META_TECELAGEM;
  const diffFromMeta = mediaTecelagemPorBobina - META_TECELAGEM;

  // Calculo de bobinas que ultrapassaram a meta de 3 falhas de tecelagem no período
  const bobinaTecelagemCount: Record<string, number> = {};
  targetRecords.forEach((r) => {
    if (r.wasteType === "falha_tecelagem") {
      const b = r.bobinaNumero?.trim();
      if (b) {
        bobinaTecelagemCount[b] = (bobinaTecelagemCount[b] || 0) + r.quantity;
      }
    }
  });
  const bobinasAcimaDaMeta = Object.values(bobinaTecelagemCount).filter(
    (qtd) => qtd > META_TECELAGEM
  ).length;

  // Escala para o minigráfico (bullet chart)
  const maxScale = Math.max(6, Math.ceil(Math.max(mediaTecelagemPorBobina, META_TECELAGEM) * 1.25));
  const metaPercent = Math.min(100, Math.round((META_TECELAGEM / maxScale) * 100));
  const mediaPercent = Math.min(100, Math.round((mediaTecelagemPorBobina / maxScale) * 100));

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-4 items-stretch">
      {/* 1. PERDAS DO DIA (HOJE) + TOTAL DE CADA RESÍDUO HOJE */}
      <MetricCard
        title="Perdas do Dia (Hoje)"
        value={`${todayTotal.toLocaleString("pt-BR")} defeitos`}
        icon={Activity}
        accentColor="cyan"
        subtitle="Volume de refugos hoje"
      >
        <div className="pt-2.5 border-t border-slate-200 mt-2">
          <div className="text-[10px] font-black uppercase tracking-wider text-slate-700 mb-1.5 flex items-center justify-between">
            <span>Resíduos de Hoje:</span>
            <span className="text-slate-500 font-mono font-bold">
              Total: {todayTotal} pçs
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {/* Tecelagem Hoje */}
            <div className="bg-rose-50 border border-rose-200 rounded-lg p-1.5 flex flex-col justify-between">
              <span className="text-[10px] font-black text-rose-800 uppercase leading-tight truncate">
                Tecelagem
              </span>
              <span className="text-xs sm:text-sm font-mono font-black text-rose-950 mt-0.5">
                {todayTotalsByWasteType.falha_tecelagem} pçs
              </span>
              <span className="text-[9px] text-rose-700 font-bold mt-0.5">
                {todayTotal > 0
                  ? Math.round((todayTotalsByWasteType.falha_tecelagem / todayTotal) * 100)
                  : 0}
                % do dia
              </span>
            </div>

            {/* Corte Hoje */}
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-1.5 flex flex-col justify-between">
              <span className="text-[10px] font-black text-amber-800 uppercase leading-tight truncate">
                Corte
              </span>
              <span className="text-xs sm:text-sm font-mono font-black text-amber-950 mt-0.5">
                {todayTotalsByWasteType.falha_corte} pçs
              </span>
              <span className="text-[9px] text-amber-700 font-bold mt-0.5">
                {todayTotal > 0
                  ? Math.round((todayTotalsByWasteType.falha_corte / todayTotal) * 100)
                  : 0}
                % do dia
              </span>
            </div>

            {/* Emenda Hoje */}
            <div className="bg-cyan-50 border border-cyan-200 rounded-lg p-1.5 flex flex-col justify-between">
              <span className="text-[10px] font-black text-cyan-800 uppercase leading-tight truncate">
                Emenda
              </span>
              <span className="text-xs sm:text-sm font-mono font-black text-cyan-950 mt-0.5">
                {todayTotalsByWasteType.emenda} pçs
              </span>
              <span className="text-[9px] text-cyan-700 font-bold mt-0.5">
                {todayTotal > 0
                  ? Math.round((todayTotalsByWasteType.emenda / todayTotal) * 100)
                  : 0}
                % do dia
              </span>
            </div>
          </div>
        </div>
      </MetricCard>

      {/* 2. ACUMULADO DO MÊS + TOTAL DE CADA RESÍDUO NO MÊS */}
      <MetricCard
        title="Acumulado do Mês"
        value={`${monthTotal.toLocaleString("pt-BR")} defeitos`}
        icon={Calendar}
        accentColor="violet"
        subtitle="Mês contábil vigente"
      >
        <div className="pt-2.5 border-t border-slate-200 mt-2">
          <div className="text-[10px] font-black uppercase tracking-wider text-slate-700 mb-1.5 flex items-center justify-between">
            <span>Resíduos do Mês:</span>
            <span className="text-slate-500 font-mono font-bold">
              Total: {monthTotal} pçs
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {/* Tecelagem Mês */}
            <div className="bg-rose-50 border border-rose-200 rounded-lg p-1.5 flex flex-col justify-between">
              <span className="text-[10px] font-black text-rose-800 uppercase leading-tight truncate">
                Tecelagem
              </span>
              <span className="text-xs sm:text-sm font-mono font-black text-rose-950 mt-0.5">
                {monthTotalsByWasteType.falha_tecelagem} pçs
              </span>
              <span className="text-[9px] text-rose-700 font-bold mt-0.5">
                {monthTotal > 0
                  ? Math.round((monthTotalsByWasteType.falha_tecelagem / monthTotal) * 100)
                  : 0}
                % do mês
              </span>
            </div>

            {/* Corte Mês */}
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-1.5 flex flex-col justify-between">
              <span className="text-[10px] font-black text-amber-800 uppercase leading-tight truncate">
                Corte
              </span>
              <span className="text-xs sm:text-sm font-mono font-black text-amber-950 mt-0.5">
                {monthTotalsByWasteType.falha_corte} pçs
              </span>
              <span className="text-[9px] text-amber-700 font-bold mt-0.5">
                {monthTotal > 0
                  ? Math.round((monthTotalsByWasteType.falha_corte / monthTotal) * 100)
                  : 0}
                % do mês
              </span>
            </div>

            {/* Emenda Mês */}
            <div className="bg-cyan-50 border border-cyan-200 rounded-lg p-1.5 flex flex-col justify-between">
              <span className="text-[10px] font-black text-cyan-800 uppercase leading-tight truncate">
                Emenda
              </span>
              <span className="text-xs sm:text-sm font-mono font-black text-cyan-950 mt-0.5">
                {monthTotalsByWasteType.emenda} pçs
              </span>
              <span className="text-[9px] text-cyan-700 font-bold mt-0.5">
                {monthTotal > 0
                  ? Math.round((monthTotalsByWasteType.emenda / monthTotal) * 100)
                  : 0}
                % do mês
              </span>
            </div>
          </div>
        </div>
      </MetricCard>

      {/* 3. TOTAL DE BOBINAS (DIVIDIDO AO MEIO: DIA & MÊS) */}
      <MetricCard
        title="Total de Bobinas"
        value={
          <div className="grid grid-cols-2 divide-x-2 divide-slate-200 py-3 my-auto">
            {/* Lado Esquerdo: Total de Bobinas do Dia */}
            <div className="pr-4 flex flex-col justify-center">
              <span className="text-xs font-black uppercase tracking-wider text-slate-700 block">
                No Dia (Hoje)
              </span>
              <div className="text-4xl font-extrabold font-heading text-slate-950 mt-1">
                {todayBobinasCount}
              </div>
              <span className="text-xs text-cyan-800 font-extrabold block mt-1">
                bobina(s) hoje
              </span>
            </div>

            {/* Lado Direito: Total de Bobinas do Mês */}
            <div className="pl-4 flex flex-col justify-center">
              <span className="text-xs font-black uppercase tracking-wider text-slate-700 block">
                No Mês
              </span>
              <div className="text-4xl font-extrabold font-heading text-slate-950 mt-1">
                {monthBobinasCount}
              </div>
              <span className="text-xs text-violet-800 font-extrabold block mt-1">
                bobinas no mês
              </span>
            </div>
          </div>
        }
        icon={QrCode}
        accentColor="cyan"
      />

      {/* 4. TOTAL DE BOBINAS, TOTAL DE RESÍDUO DE TECELAGEM, MÉDIA POR BOBINA & MINIGRÁFICO COM META (3 FALHAS) */}
      <MetricCard
        title="Média & Meta de Tecelagem"
        value={
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold font-heading text-slate-950">
              {mediaTecelagemPorBobina.toFixed(1)}
            </span>
            <span className="text-xs font-bold text-slate-600">tec / bobina</span>
          </div>
        }
        icon={Target}
        accentColor={isWithinMeta ? "emerald" : "rose"}
      >
        {/* Totais de Suporte (Total de Bobinas e Total de Resíduo de Tecelagem) */}
        <div className="flex items-center gap-2 text-xs text-slate-700 font-bold pb-2">
          <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-300 font-mono text-[11px]">
            {totalBobinasMeta} bobinas
          </span>
          <span className="text-slate-400">·</span>
          <span className="bg-rose-50 text-rose-950 px-2 py-0.5 rounded border border-rose-300 font-mono text-[11px]">
            {totalTecelagemMeta} pçs tecelagem
          </span>
        </div>

        {/* Minigráfico de Meta (Setada em 3 falhas de tecelagem por bobina e média ponderada) */}
        <div className="pt-2.5 border-t border-slate-200 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider">
            <span className="text-slate-700">Meta: ≤ 3.0 Tec./Bobina</span>
            <span
              className={cn(
                "px-1.5 py-0.5 rounded font-black border text-[10px]",
                isWithinMeta
                  ? "bg-emerald-100 text-emerald-900 border-emerald-300"
                  : "bg-rose-100 text-rose-900 border-rose-300"
              )}
            >
              {isWithinMeta
                ? "Dentro da Meta"
                : `Acima (+${diffFromMeta.toFixed(1)})`}
            </span>
          </div>

          {/* Bullet Bar com Marcador da Meta (3.0) e Barra de Média */}
          <div className="relative pt-3 pb-1">
            {/* Trilho de Fundo */}
            <div className="h-3.5 bg-slate-100 rounded-full border border-slate-300 relative overflow-hidden flex">
              {/* Faixa Segura da Meta (0 a 3.0) */}
              <div
                style={{ width: `${metaPercent}%` }}
                className="h-full bg-emerald-100/60 border-r border-dashed border-slate-400 shrink-0"
              />
              {/* Barra de Progresso Real da Média Ponderada de Tecelagem */}
              <div
                style={{ width: `${mediaPercent}%` }}
                className={cn(
                  "absolute top-0 bottom-0 left-0 rounded-full transition-all duration-300",
                  isWithinMeta
                    ? "bg-gradient-to-r from-emerald-500 to-emerald-400"
                    : "bg-gradient-to-r from-amber-500 via-rose-500 to-rose-600"
                )}
              />
            </div>

            {/* Marcador Vertical da Meta de 3.0 */}
            <div
              style={{ left: `${metaPercent}%` }}
              className="absolute top-0 bottom-1 w-0.5 bg-slate-900 z-10 -translate-x-1/2 pointer-events-none"
            >
              <span className="absolute -top-3.5 -translate-x-1/2 text-[9px] font-mono font-black text-slate-800 bg-white px-1 rounded shadow-xs border border-slate-300">
                3.0
              </span>
            </div>
          </div>

          {/* Legenda dos Limites do Gráfico */}
          <div className="flex items-center justify-between text-[10px] text-slate-600 font-bold px-0.5">
            <span>0</span>
            <span className="text-slate-800 font-extrabold">Meta: 3.0</span>
            <span className="font-mono">{maxScale.toFixed(1)}</span>
          </div>

          {/* Resumo de Bobinas em Desvio no Período */}
          <div className="flex items-center justify-between text-[10px] text-slate-700 font-semibold pt-1 border-t border-slate-100">
            <span>Bobinas &gt; 3 tecelagem:</span>
            <span
              className={cn(
                "font-bold font-mono",
                bobinasAcimaDaMeta > 0 ? "text-rose-700" : "text-emerald-700"
              )}
            >
              {bobinasAcimaDaMeta} de {totalBobinasMeta} ({totalBobinasMeta > 0 ? Math.round((bobinasAcimaDaMeta / totalBobinasMeta) * 100) : 0}%)
            </span>
          </div>
        </div>
      </MetricCard>

      {/* 5. TURNOS OPERACIONAIS (HOJE) (TOTAL BOBINAS POR TURNO E RESÍDUOS POR TIPO) */}
      <MetricCard
        title="Turnos Operacionais (Hoje)"
        value={
          <div className="grid grid-cols-2 divide-x-2 divide-slate-200">
            {/* Turno 1: 05:00 - 14:48 */}
            <div className="pr-2.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-800">
                  Turno 1
                </span>
                <span className="text-[8px] font-mono font-bold text-slate-500">
                  05:00-14:48
                </span>
              </div>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-2xl font-extrabold font-heading text-slate-950">
                  {t1BobinasCount}
                </span>
                <span className="text-[10px] font-bold text-slate-600">bobinas</span>
              </div>
              <span className="text-xs font-mono font-black text-cyan-800 block mt-0.5">
                {t1Total} peças
              </span>
            </div>

            {/* Turno 2: 14:49 - 00:16 */}
            <div className="pl-2.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-800">
                  Turno 2
                </span>
                <span className="text-[8px] font-mono font-bold text-slate-500">
                  14:49-00:16
                </span>
              </div>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-2xl font-extrabold font-heading text-slate-950">
                  {t2BobinasCount}
                </span>
                <span className="text-[10px] font-bold text-slate-600">bobinas</span>
              </div>
              <span className="text-xs font-mono font-black text-violet-800 block mt-0.5">
                {t2Total} peças
              </span>
            </div>
          </div>
        }
        icon={Clock}
        accentColor="cyan"
      >
        <div className="pt-2 border-t border-slate-200 mt-2 space-y-1.5">
          {/* Resíduos do Turno 1 por tipo */}
          <div>
            <div className="flex items-center justify-between text-[9px] font-black uppercase text-slate-700 mb-0.5">
              <span>Resíduos Turno 1:</span>
              <span className="font-mono text-cyan-900 font-bold">{t1Total} pçs</span>
            </div>
            <div className="grid grid-cols-3 gap-1 text-center">
              <span className="px-1 py-0.5 rounded bg-rose-50 text-rose-950 border border-rose-200 font-mono text-[9px] font-bold truncate">
                Tec: {t1TotalsByWasteType.falha_tecelagem}
              </span>
              <span className="px-1 py-0.5 rounded bg-amber-50 text-amber-950 border border-amber-200 font-mono text-[9px] font-bold truncate">
                Cor: {t1TotalsByWasteType.falha_corte}
              </span>
              <span className="px-1 py-0.5 rounded bg-cyan-50 text-cyan-950 border border-cyan-200 font-mono text-[9px] font-bold truncate">
                Emd: {t1TotalsByWasteType.emenda}
              </span>
            </div>
          </div>

          {/* Resíduos do Turno 2 por tipo */}
          <div className="pt-1 border-t border-slate-100">
            <div className="flex items-center justify-between text-[9px] font-black uppercase text-slate-700 mb-0.5">
              <span>Resíduos Turno 2:</span>
              <span className="font-mono text-violet-900 font-bold">{t2Total} pçs</span>
            </div>
            <div className="grid grid-cols-3 gap-1 text-center">
              <span className="px-1 py-0.5 rounded bg-rose-50 text-rose-950 border border-rose-200 font-mono text-[9px] font-bold truncate">
                Tec: {t2TotalsByWasteType.falha_tecelagem}
              </span>
              <span className="px-1 py-0.5 rounded bg-amber-50 text-amber-950 border border-amber-200 font-mono text-[9px] font-bold truncate">
                Cor: {t2TotalsByWasteType.falha_corte}
              </span>
              <span className="px-1 py-0.5 rounded bg-cyan-50 text-cyan-950 border border-cyan-200 font-mono text-[9px] font-bold truncate">
                Emd: {t2TotalsByWasteType.emenda}
              </span>
            </div>
          </div>

          {/* Status do Turno Atual */}
          <div className="pt-1 border-t border-slate-100 flex items-center justify-between text-[10px]">
            <span className="text-slate-600 font-bold">Turno Atual:</span>
            <span className="px-1.5 py-0.5 rounded font-black font-mono text-[9px] bg-slate-100 text-slate-900 border border-slate-300">
              {currentShift.name} ({currentShift.range})
            </span>
          </div>
        </div>
      </MetricCard>

      {/* 6. TURNOS OPERACIONAIS (MÊS) (TOTAL BOBINAS POR TURNO E RESÍDUOS POR TIPO NO MÊS) */}
      <MetricCard
        title="Turnos Operacionais (Mês)"
        value={
          <div className="grid grid-cols-2 divide-x-2 divide-slate-200">
            {/* Turno 1: 05:00 - 14:48 (Mês) */}
            <div className="pr-2.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-800">
                  Turno 1
                </span>
                <span className="text-[8px] font-mono font-bold text-slate-500">
                  05:00-14:48
                </span>
              </div>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-2xl font-extrabold font-heading text-slate-950">
                  {monthT1BobinasCount}
                </span>
                <span className="text-[10px] font-bold text-slate-600">bobinas</span>
              </div>
              <span className="text-xs font-mono font-black text-cyan-800 block mt-0.5">
                {monthT1Total} peças
              </span>
            </div>

            {/* Turno 2: 14:49 - 00:16 (Mês) */}
            <div className="pl-2.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-800">
                  Turno 2
                </span>
                <span className="text-[8px] font-mono font-bold text-slate-500">
                  14:49-00:16
                </span>
              </div>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-2xl font-extrabold font-heading text-slate-950">
                  {monthT2BobinasCount}
                </span>
                <span className="text-[10px] font-bold text-slate-600">bobinas</span>
              </div>
              <span className="text-xs font-mono font-black text-violet-800 block mt-0.5">
                {monthT2Total} peças
              </span>
            </div>
          </div>
        }
        icon={Clock}
        accentColor="violet"
      >
        <div className="pt-2 border-t border-slate-200 mt-2 space-y-1.5">
          {/* Resíduos do Turno 1 no Mês por tipo */}
          <div>
            <div className="flex items-center justify-between text-[9px] font-black uppercase text-slate-700 mb-0.5">
              <span>Resíduos Turno 1 (Mês):</span>
              <span className="font-mono text-cyan-900 font-bold">{monthT1Total} pçs</span>
            </div>
            <div className="grid grid-cols-3 gap-1 text-center">
              <span className="px-1 py-0.5 rounded bg-rose-50 text-rose-950 border border-rose-200 font-mono text-[9px] font-bold truncate">
                Tec: {monthT1TotalsByWasteType.falha_tecelagem}
              </span>
              <span className="px-1 py-0.5 rounded bg-amber-50 text-amber-950 border border-amber-200 font-mono text-[9px] font-bold truncate">
                Cor: {monthT1TotalsByWasteType.falha_corte}
              </span>
              <span className="px-1 py-0.5 rounded bg-cyan-50 text-cyan-950 border border-cyan-200 font-mono text-[9px] font-bold truncate">
                Emd: {monthT1TotalsByWasteType.emenda}
              </span>
            </div>
          </div>

          {/* Resíduos do Turno 2 no Mês por tipo */}
          <div className="pt-1 border-t border-slate-100">
            <div className="flex items-center justify-between text-[9px] font-black uppercase text-slate-700 mb-0.5">
              <span>Resíduos Turno 2 (Mês):</span>
              <span className="font-mono text-violet-900 font-bold">{monthT2Total} pçs</span>
            </div>
            <div className="grid grid-cols-3 gap-1 text-center">
              <span className="px-1 py-0.5 rounded bg-rose-50 text-rose-950 border border-rose-200 font-mono text-[9px] font-bold truncate">
                Tec: {monthT2TotalsByWasteType.falha_tecelagem}
              </span>
              <span className="px-1 py-0.5 rounded bg-amber-50 text-amber-950 border border-amber-200 font-mono text-[9px] font-bold truncate">
                Cor: {monthT2TotalsByWasteType.falha_corte}
              </span>
              <span className="px-1 py-0.5 rounded bg-cyan-50 text-cyan-950 border border-cyan-200 font-mono text-[9px] font-bold truncate">
                Emd: {monthT2TotalsByWasteType.emenda}
              </span>
            </div>
          </div>

          {/* Proporção T1 vs T2 no Mês */}
          <div className="pt-1 border-t border-slate-100 flex items-center justify-between text-[10px]">
            <span className="text-slate-600 font-bold">Distribuição Mês:</span>
            <span className="px-1.5 py-0.5 rounded font-black font-mono text-[9px] bg-slate-100 text-slate-900 border border-slate-300">
              T1: {monthTotal > 0 ? Math.round((monthT1Total / monthTotal) * 100) : 0}% · T2: {monthTotal > 0 ? Math.round((monthT2Total / monthTotal) * 100) : 0}%
            </span>
          </div>
        </div>
      </MetricCard>
    </div>
  );
}
