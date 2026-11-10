"use client";

import React from "react";
import { Activity, Calendar, QrCode, Target, Clock, ShieldAlert } from "lucide-react";
import { WasteRecord, WasteType } from "@/types/waste";
import { isToday, isCurrentMonth, getShiftInfo, getCurrentShift } from "@/lib/utils";

interface TvKpiBarProps {
  records: WasteRecord[];
}

export function TvKpiBar({ records }: TvKpiBarProps) {
  const now = new Date();

  const todayRecords = records.filter((r) => isToday(r.loggedAt, now));
  const monthRecords = records.filter((r) => isCurrentMonth(r.loggedAt, now));

  const todayTotal = todayRecords.reduce((sum, r) => sum + r.quantity, 0);
  const monthTotal = monthRecords.reduce((sum, r) => sum + r.quantity, 0);

  const todayBobinasCount = new Set(
    todayRecords.map((r) => r.bobinaNumero?.trim()).filter(Boolean)
  ).size;

  const monthBobinasCount = new Set(
    monthRecords.map((r) => r.bobinaNumero?.trim()).filter(Boolean)
  ).size;

  // Totais hoje por tipo
  const todayByType: Record<WasteType, number> = {
    falha_tecelagem: 0,
    falha_corte: 0,
    emenda: 0,
  };
  todayRecords.forEach((r) => {
    if (todayByType[r.wasteType] !== undefined) {
      todayByType[r.wasteType] += r.quantity;
    }
  });

  // Turnos de hoje
  const t1Records = todayRecords.filter((r) => getShiftInfo(r.loggedAt).id === "T1");
  const t2Records = todayRecords.filter((r) => getShiftInfo(r.loggedAt).id === "T2");
  const t1Total = t1Records.reduce((sum, r) => sum + r.quantity, 0);
  const t2Total = t2Records.reduce((sum, r) => sum + r.quantity, 0);

  // Média de tecelagem e meta de 3
  const targetRecords = monthBobinasCount > 0 ? monthRecords : todayRecords;
  const totalBobinasMeta = monthBobinasCount > 0 ? monthBobinasCount : todayBobinasCount;
  const totalTecelagemMeta = targetRecords
    .filter((r) => r.wasteType === "falha_tecelagem")
    .reduce((sum, r) => sum + r.quantity, 0);

  const mediaTecelagemPorBobina =
    totalBobinasMeta > 0 ? totalTecelagemMeta / totalBobinasMeta : 0;
  const META_TECELAGEM = 3.0;
  const isWithinMeta = mediaTecelagemPorBobina <= META_TECELAGEM;

  return (
    <div className="grid grid-cols-2 md:grid-cols-6 gap-2 shrink-0">
      {/* 1. Perdas do Dia */}
      <div className="chrome-card bg-white p-2.5 flex flex-col justify-between border border-slate-200/90 shadow-2xs">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-black uppercase text-slate-600 truncate">
            Perdas Hoje
          </span>
          <div className="w-5 h-5 rounded-full bg-cyan-100 text-cyan-800 flex items-center justify-center">
            <Activity className="w-3 h-3 stroke-[2.5]" />
          </div>
        </div>
        <div className="mt-1 flex items-baseline justify-between">
          <span className="text-xl sm:text-2xl font-heading font-black text-slate-950 leading-none">
            {todayTotal}
          </span>
          <span className="text-[10px] font-bold text-slate-500">defeitos</span>
        </div>
        <div className="flex items-center gap-1 mt-1 text-[9px] font-bold text-slate-600">
          <span className="text-rose-700">T:{todayByType.falha_tecelagem}</span>
          <span>•</span>
          <span className="text-amber-700">C:{todayByType.falha_corte}</span>
          <span>•</span>
          <span className="text-sky-700">E:{todayByType.emenda}</span>
        </div>
      </div>

      {/* 2. Acumulado do Mês */}
      <div className="chrome-card bg-white p-2.5 flex flex-col justify-between border border-slate-200/90 shadow-2xs">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-black uppercase text-slate-600 truncate">
            Acumulado Mês
          </span>
          <div className="w-5 h-5 rounded-full bg-violet-100 text-violet-800 flex items-center justify-center">
            <Calendar className="w-3 h-3 stroke-[2.5]" />
          </div>
        </div>
        <div className="mt-1 flex items-baseline justify-between">
          <span className="text-xl sm:text-2xl font-heading font-black text-slate-950 leading-none">
            {monthTotal}
          </span>
          <span className="text-[10px] font-bold text-slate-500">defeitos</span>
        </div>
        <div className="text-[9px] font-bold text-slate-600 mt-1 truncate">
          {monthBobinasCount} bobinas no mês
        </div>
      </div>

      {/* 3. Turno 1 (05:00 - 14:48) */}
      <div className="chrome-card bg-white p-2.5 flex flex-col justify-between border border-slate-200/90 shadow-2xs">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-black uppercase text-slate-600 truncate">
            Turno 1 (T1)
          </span>
          <div className="w-5 h-5 rounded-full bg-amber-100 text-amber-800 flex items-center justify-center">
            <Clock className="w-3 h-3 stroke-[2.5]" />
          </div>
        </div>
        <div className="mt-1 flex items-baseline justify-between">
          <span className="text-xl sm:text-2xl font-heading font-black text-amber-950 leading-none">
            {t1Total}
          </span>
          <span className="text-[10px] font-bold text-amber-700">pçs hoje</span>
        </div>
        <div className="text-[9px] font-bold text-slate-600 mt-1">05:00 às 14:48</div>
      </div>

      {/* 4. Turno 2 (14:49 - 00:16) */}
      <div className="chrome-card bg-white p-2.5 flex flex-col justify-between border border-slate-200/90 shadow-2xs">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-black uppercase text-slate-600 truncate">
            Turno 2 (T2)
          </span>
          <div className="w-5 h-5 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center">
            <Clock className="w-3 h-3 stroke-[2.5]" />
          </div>
        </div>
        <div className="mt-1 flex items-baseline justify-between">
          <span className="text-xl sm:text-2xl font-heading font-black text-blue-950 leading-none">
            {t2Total}
          </span>
          <span className="text-[10px] font-bold text-blue-700">pçs hoje</span>
        </div>
        <div className="text-[9px] font-bold text-slate-600 mt-1">14:49 às 00:16</div>
      </div>

      {/* 5. Média Tecelagem x Meta 3 */}
      <div className="chrome-card bg-white p-2.5 flex flex-col justify-between border border-slate-200/90 shadow-2xs">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-black uppercase text-slate-600 truncate">
            Média / Bobina
          </span>
          <div
            className={`w-5 h-5 rounded-full flex items-center justify-center ${
              isWithinMeta
                ? "bg-emerald-100 text-emerald-800"
                : "bg-rose-100 text-rose-800"
            }`}
          >
            <Target className="w-3 h-3 stroke-[2.5]" />
          </div>
        </div>
        <div className="mt-1 flex items-baseline justify-between">
          <span
            className={`text-xl sm:text-2xl font-heading font-black leading-none ${
              isWithinMeta ? "text-emerald-950" : "text-rose-950"
            }`}
          >
            {mediaTecelagemPorBobina.toFixed(1)}
          </span>
          <span
            className={`text-[9px] font-black px-1.5 py-0.5 rounded-full uppercase ${
              isWithinMeta
                ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                : "bg-rose-100 text-rose-800 border border-rose-300"
            }`}
          >
            Meta ≤ 3.0
          </span>
        </div>
        <div className="text-[9px] font-bold text-slate-600 mt-1 truncate">
          {isWithinMeta ? "Dentro da meta" : "Acima da tolerância"}
        </div>
      </div>

      {/* 6. Bobinas Hoje */}
      <div className="chrome-card bg-white p-2.5 flex flex-col justify-between border border-slate-200/90 shadow-2xs">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-black uppercase text-slate-600 truncate">
            Bobinas Hoje
          </span>
          <div className="w-5 h-5 rounded-full bg-sky-100 text-sky-800 flex items-center justify-center">
            <QrCode className="w-3 h-3 stroke-[2.5]" />
          </div>
        </div>
        <div className="mt-1 flex items-baseline justify-between">
          <span className="text-xl sm:text-2xl font-heading font-black text-slate-950 leading-none">
            {todayBobinasCount}
          </span>
          <span className="text-[10px] font-bold text-slate-500">bobinas</span>
        </div>
        <div className="text-[9px] font-bold text-slate-600 mt-1 truncate">
          Produção monitorada
        </div>
      </div>
    </div>
  );
}
