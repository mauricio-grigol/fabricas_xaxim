"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  Radio,
  Search,
  Filter,
  Trash2,
  Clock,
  Layers,
  Sparkles,
  QrCode,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  X,
  RefreshCw,
  ExternalLink,
  Factory,
} from "lucide-react";
import { WasteRecord, Machine, WasteType, WASTE_TYPES, DEFAULT_MACHINES } from "@/types/waste";
import { DwBobinaTearRecord } from "@/types/dw";
import {
  cn,
  isToday,
  getShiftInfo,
  formatTimeExact,
  formatDateExact,
  formatRelativeTime,
  normalizeManualBobinaInput,
} from "@/lib/utils";

interface RealtimeFeedBoardProps {
  records: WasteRecord[];
  machines?: Machine[];
  dwMap?: Map<string, DwBobinaTearRecord>;
  onDeleteRecord?: (id: string) => Promise<void> | void;
  onFilterByBobina?: (bobina: string) => void;
  className?: string;
}

export type PeriodFilter = "today" | "24h" | "all";
export type ShiftFilter = "all" | "T1" | "T2" | "EXT";

export function RealtimeFeedBoard({
  records,
  machines = DEFAULT_MACHINES,
  dwMap,
  onDeleteRecord,
  onFilterByBobina,
  className,
}: RealtimeFeedBoardProps) {
  // Filtros interativos para liderança
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMachine, setSelectedMachine] = useState<string>("all");
  const [selectedWasteType, setSelectedWasteType] = useState<string>("all");
  const [selectedShift, setSelectedShift] = useState<ShiftFilter>("all");
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodFilter>("today");
  const [limitCount, setLimitCount] = useState<number>(30);

  // Estado para exclusão segura (confirmação de estorno)
  const [deletingRecord, setDeletingRecord] = useState<WasteRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Relógio interno para atualização em tempo real das mensagens "Há X min"
  const [now, setNow] = useState<Date>(new Date());
  const [lastSyncTime, setLastSyncTime] = useState<string>(formatTimeExact(new Date()));

  // ID do lançamento mais recente para efeito visual de destaque
  const [flashRecordId, setFlashRecordId] = useState<string | null>(null);
  const prevTopRecordIdRef = useRef<string | null>(null);

  // Atualiza o relógio a cada 5 segundos para manter as tags "Há 1 min", "Agora mesmo" sempre vivas
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  // Monitora a chegada de novos registros para disparar o flash do novo lançamento
  useEffect(() => {
    if (records.length > 0) {
      const topId = records[0].id;
      setLastSyncTime(formatTimeExact(new Date()));

      if (prevTopRecordIdRef.current && prevTopRecordIdRef.current !== topId) {
        setFlashRecordId(topId);
        const timeout = setTimeout(() => {
          setFlashRecordId(null);
        }, 3500);
        prevTopRecordIdRef.current = topId;
        return () => clearTimeout(timeout);
      }
      prevTopRecordIdRef.current = topId;
    }
  }, [records]);

  // Mapa de máquinas para resolução rápida de nomes
  const machinesMap = useMemo(() => {
    const map: Record<string, string> = {};
    machines.forEach((m) => {
      map[m.id] = m.name;
    });
    return map;
  }, [machines]);

  // Resumo de hoje para os 4 micro-cards de topo
  const todayStats = useMemo(() => {
    const todayList = records.filter((r) => isToday(r.loggedAt));
    const totalPieces = todayList.reduce((acc, r) => acc + r.quantity, 0);
    const tecelagem = todayList
      .filter((r) => r.wasteType === "falha_tecelagem")
      .reduce((acc, r) => acc + r.quantity, 0);
    const corte = todayList
      .filter((r) => r.wasteType === "falha_corte")
      .reduce((acc, r) => acc + r.quantity, 0);
    const emenda = todayList
      .filter((r) => r.wasteType === "emenda")
      .reduce((acc, r) => acc + r.quantity, 0);

    const bobinasSet = new Set(
      todayList.map((r) => r.bobinaNumero?.trim()).filter(Boolean)
    );

    const latest = records[0] || null;

    return {
      entriesCount: todayList.length,
      totalPieces,
      tecelagem,
      corte,
      emenda,
      bobinasCount: bobinasSet.size,
      latest,
    };
  }, [records]);

  // Registros filtrados com base nos controles da liderança
  const filteredRecords = useMemo(() => {
    const nowTime = now.getTime();
    const cleanSearch = searchQuery.trim().toLowerCase();

    const filtered = records.filter((r) => {
      // 1. Filtro de Período
      if (selectedPeriod === "today" && !isToday(r.loggedAt)) {
        return false;
      }
      if (selectedPeriod === "24h") {
        const itemTime = new Date(r.loggedAt).getTime();
        if (isNaN(itemTime) || nowTime - itemTime > 24 * 60 * 60 * 1000) {
          return false;
        }
      }

      // 2. Filtro de Máquina
      if (selectedMachine !== "all" && r.machineId !== selectedMachine) {
        return false;
      }

      // 3. Filtro de Tipo de Falha
      if (selectedWasteType !== "all" && r.wasteType !== selectedWasteType) {
        return false;
      }

      // 4. Filtro de Turno Operacional
      if (selectedShift !== "all") {
        const shift = getShiftInfo(r.loggedAt);
        if (shift.id !== selectedShift) {
          return false;
        }
      }

      // 5. Busca Textual por Bobina ou Observação
      if (cleanSearch) {
        const matchBobina = r.bobinaNumero?.toLowerCase().includes(cleanSearch);
        const matchNotes = r.notes?.toLowerCase().includes(cleanSearch);
        const matchMachine = machinesMap[r.machineId]?.toLowerCase().includes(cleanSearch);
        if (!matchBobina && !matchNotes && !matchMachine) {
          return false;
        }
      }

      return true;
    });

    if (limitCount === 0) return filtered;
    return filtered.slice(0, limitCount);
  }, [
    records,
    now,
    selectedPeriod,
    selectedMachine,
    selectedWasteType,
    selectedShift,
    searchQuery,
    machinesMap,
    limitCount,
  ]);

  // Manipulador de confirmação de estorno
  const handleConfirmDelete = async () => {
    if (!deletingRecord || !onDeleteRecord) return;
    try {
      setIsDeleting(true);
      await onDeleteRecord(deletingRecord.id);
      setDeletingRecord(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      className={cn(
        "chrome-card p-5 sm:p-6 space-y-4",
        className
      )}
    >
      {/* 1. Cabeçalho Principal com Indicador de Tempo Real */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b-2 border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <div className="relative p-2 rounded-xl bg-emerald-100 text-emerald-950 border border-emerald-300 shrink-0">
              <Radio className="w-5 h-5 stroke-[2.5]" />
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-600"></span>
              </span>
            </div>
            <div>
              <h3 className="font-heading font-black text-base sm:text-lg text-slate-950 flex flex-wrap items-center gap-2">
                <span>Acompanhamento em Tempo Real</span>
                <span className="text-xs px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 border border-slate-300 font-mono font-bold">
                  Lançamento por Lançamento
                </span>
              </h3>
              <p className="text-xs text-slate-600 font-bold mt-0.5">
                Visão pontual para a liderança fabril · Atualização automática instantânea a cada registro.
              </p>
            </div>
          </div>
        </div>

        {/* Status da Conexão em Tempo Real */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-50 text-emerald-950 border-2 border-emerald-300 font-mono font-black text-xs shadow-2xs">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 animate-pulse"></span>
            <span>AO VIVO · AUTO-REFRESH</span>
          </span>
          <span className="text-xs font-mono font-bold text-slate-600 px-2.5 py-1 rounded-xl bg-slate-100 border border-slate-300">
            Sincronizado: {lastSyncTime}
          </span>
        </div>
      </div>

      {/* 2. Micro-Cards de Indicadores Instantâneos de Hoje */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {/* Lançamentos do Dia */}
        <div className="p-3 rounded-xl bg-slate-50 border-2 border-slate-200 flex flex-col justify-between">
          <span className="text-[10px] font-black uppercase text-slate-600">
            Lançamentos de Hoje
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-xl sm:text-2xl font-mono font-black text-slate-950">
              {todayStats.entriesCount}
            </span>
            <span className="text-xs font-bold text-slate-600">apontamentos</span>
          </div>
        </div>

        {/* Peças Refugadas do Dia */}
        <div className="p-3 rounded-xl bg-slate-50 border-2 border-slate-200 flex flex-col justify-between">
          <span className="text-[10px] font-black uppercase text-slate-600">
            Peças Descartadas Hoje
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-xl sm:text-2xl font-mono font-black text-slate-950">
              {todayStats.totalPieces}
            </span>
            <span className="text-xs font-bold text-slate-600">peças</span>
          </div>
          <div className="text-[10px] font-mono font-bold text-slate-500 mt-0.5">
            <span className="text-rose-800">{todayStats.tecelagem} tec</span> ·{" "}
            <span className="text-amber-800">{todayStats.corte} cor</span> ·{" "}
            <span className="text-cyan-800">{todayStats.emenda} eme</span>
          </div>
        </div>

        {/* Bobinas do Dia */}
        <div className="p-3 rounded-xl bg-slate-50 border-2 border-slate-200 flex flex-col justify-between">
          <span className="text-[10px] font-black uppercase text-slate-600">
            Bobinas Movimentadas
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-xl sm:text-2xl font-mono font-black text-slate-950">
              {todayStats.bobinasCount}
            </span>
            <span className="text-xs font-bold text-slate-600">bobinas únicas</span>
          </div>
        </div>

        {/* Último Registro */}
        <div className="p-3 rounded-xl bg-slate-50 border-2 border-slate-200 flex flex-col justify-between">
          <span className="text-[10px] font-black uppercase text-slate-600">
            Último Registro Fabril
          </span>
          {todayStats.latest ? (
            <div className="mt-1">
              <span className="text-sm sm:text-base font-mono font-black text-emerald-950 block truncate">
                {formatRelativeTime(todayStats.latest.loggedAt, now)}
              </span>
              <span className="text-[10px] font-mono font-bold text-slate-500">
                {formatTimeExact(todayStats.latest.loggedAt)} · Bobina {todayStats.latest.bobinaNumero || "--"}
              </span>
            </div>
          ) : (
            <span className="text-xs font-bold text-slate-400 mt-1">Nenhum registro hoje</span>
          )}
        </div>
      </div>

      {/* 3. Barra de Filtros Interativos para a Liderança */}
      <div className="p-3 rounded-xl bg-slate-50 border-2 border-slate-200 space-y-2.5">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
          {/* Campo de Busca Rápida */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pesquisar por bobina (ex: 1000...) ou observação..."
              className="w-full text-xs font-bold text-slate-900 bg-white border-2 border-slate-300 rounded-lg pl-9 pr-8 py-1.5 focus:outline-none focus:ring-2 focus:ring-cyan-600"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filtro de Janela Temporal: Hoje | 24 Horas | Todos */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-full border border-slate-300 text-xs font-bold shrink-0">
            <button
              type="button"
              onClick={() => setSelectedPeriod("today")}
              className={cn(
                "px-3 py-1 rounded-full transition-all cursor-pointer text-xs font-black",
                selectedPeriod === "today"
                  ? "glossy-pill glossy-pill-navy text-white text-[11px]"
                  : "text-slate-700 hover:text-slate-950 text-[11px]"
              )}
            >
              Hoje (Ao Vivo)
            </button>
            <button
              type="button"
              onClick={() => setSelectedPeriod("24h")}
              className={cn(
                "px-3 py-1 rounded-full transition-all cursor-pointer text-xs font-black",
                selectedPeriod === "24h"
                  ? "glossy-pill glossy-pill-navy text-white text-[11px]"
                  : "text-slate-700 hover:text-slate-950 text-[11px]"
              )}
            >
              Últimas 24h
            </button>
            <button
              type="button"
              onClick={() => setSelectedPeriod("all")}
              className={cn(
                "px-3 py-1 rounded-full transition-all cursor-pointer text-xs font-black",
                selectedPeriod === "all"
                  ? "glossy-pill glossy-pill-navy text-white text-[11px]"
                  : "text-slate-700 hover:text-slate-950 text-[11px]"
              )}
            >
              Histórico Completo
            </button>
          </div>
        </div>

        {/* Linha Secundária: Filtros por Máquina, Tipo e Turno */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-600 font-bold mr-1 flex items-center gap-1">
              <Filter className="w-3.5 h-3.5" />
              <span>Filtros:</span>
            </span>

            {/* Seletor de Máquina */}
            <select
              value={selectedMachine}
              onChange={(e) => setSelectedMachine(e.target.value)}
              className="text-xs font-bold text-slate-800 bg-white border-2 border-slate-300 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-cyan-600"
            >
              <option value="all">Todas as Máquinas</option>
              {machines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>

            {/* Seletor de Tipo de Defeito */}
            <select
              value={selectedWasteType}
              onChange={(e) => setSelectedWasteType(e.target.value)}
              className="text-xs font-bold text-slate-800 bg-white border-2 border-slate-300 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-cyan-600"
            >
              <option value="all">Todos os Defeitos</option>
              <option value="falha_tecelagem">Falha de Tecelagem</option>
              <option value="falha_corte">Falha de Corte</option>
              <option value="emenda">Emenda</option>
            </select>

            {/* Seletor de Turno */}
            <select
              value={selectedShift}
              onChange={(e) => setSelectedShift(e.target.value as ShiftFilter)}
              className="text-xs font-bold text-slate-800 bg-white border-2 border-slate-300 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-cyan-600"
            >
              <option value="all">Todos os Turnos</option>
              <option value="T1">Turno 1 (05:00 - 14:48)</option>
              <option value="T2">Turno 2 (14:49 - 00:16)</option>
              <option value="EXT">Fora de Turno</option>
            </select>
          </div>

          {/* Seletor de Limite de Exibição */}
          <div className="flex items-center gap-1.5 text-slate-600 font-bold">
            <span>Exibir:</span>
            <select
              value={limitCount}
              onChange={(e) => setLimitCount(Number(e.target.value))}
              className="text-xs font-bold text-slate-800 bg-white border-2 border-slate-300 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-cyan-600"
            >
              <option value={15}>15 mais recentes</option>
              <option value={30}>30 mais recentes</option>
              <option value={50}>50 mais recentes</option>
              <option value={0}>Todos os registros</option>
            </select>
          </div>
        </div>
      </div>

      {/* 4. Lista de Lançamentos em Tempo Real (Lançamento por Lançamento) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-bold text-slate-600 px-1">
          <span>Feed de Lançamentos ({filteredRecords.length} exibidos):</span>
          <span>Ordenado por mais recente</span>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="p-8 rounded-xl border-2 border-dashed border-slate-300 text-center space-y-2 bg-slate-50/50">
            <div className="inline-flex p-3 rounded-full bg-emerald-100 text-emerald-800 mb-1">
              <Radio className="w-6 h-6 stroke-[2.5] animate-pulse" />
            </div>
            <p className="font-heading font-black text-sm text-slate-900">
              Nenhum lançamento encontrado para os filtros selecionados
            </p>
            <p className="text-xs text-slate-600 max-w-md mx-auto font-medium">
              Aguardando novos lançamentos em tempo real. Assim que o operador apontar qualquer defeito no tablet ou no terminal, o registro surgirá aqui instantaneamente.
            </p>
          </div>
        ) : (
          <div className="max-h-[540px] overflow-y-auto custom-scrollbar space-y-2 pr-1">
            {filteredRecords.map((record, index) => {
              const shift = getShiftInfo(record.loggedAt);
              const isFlash = flashRecordId === record.id;
              const isRecentFirst = index === 0;
              const diffSec = Math.floor(
                (now.getTime() - new Date(record.loggedAt).getTime()) / 1000
              );
              const isJustNow = diffSec >= 0 && diffSec < 60;

              return (
                <div
                  key={record.id}
                  className={cn(
                    "p-3 sm:p-3.5 rounded-xl border-2 transition-all duration-300 flex flex-col md:flex-row md:items-center justify-between gap-3",
                    isFlash || (isRecentFirst && isJustNow)
                      ? "bg-emerald-50/80 border-emerald-400 shadow-sm ring-2 ring-emerald-300/60"
                      : "bg-white border-slate-200 hover:border-slate-300 shadow-2xs"
                  )}
                >
                  {/* Bloco 1: Horário, Turno e Indicador de Tempo */}
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="p-2 rounded-xl bg-slate-100 text-slate-900 border border-slate-300 font-mono font-black text-xs shrink-0 flex flex-col items-center justify-center min-w-[56px]">
                      <span>{formatTimeExact(record.loggedAt)}</span>
                      <span className="text-[9px] text-slate-500 font-bold">
                        {isToday(record.loggedAt) ? "Hoje" : formatDateExact(record.loggedAt).slice(0, 5)}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {/* Turno Operacional */}
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-md font-mono font-black text-[10px] border",
                            shift.isTurno1
                              ? "bg-indigo-50 text-indigo-950 border-indigo-300"
                              : shift.isTurno2
                              ? "bg-purple-50 text-purple-950 border-purple-300"
                              : "bg-slate-100 text-slate-700 border-slate-300"
                          )}
                        >
                          {shift.name} ({shift.range})
                        </span>

                        {/* Tempo Relativo */}
                        <span className="text-[11px] font-bold text-slate-500 font-mono">
                          {formatRelativeTime(record.loggedAt, now)}
                        </span>

                        {/* Tag de Novo Lançamento */}
                        {(isFlash || (isRecentFirst && isJustNow)) && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white font-mono font-black text-[9px] uppercase tracking-wider animate-pulse">
                            Novo
                          </span>
                        )}
                      </div>

                      {/* Bobina e Máquina */}
                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-800">
                        {record.bobinaNumero ? (
                          (() => {
                            const cleanBobina = normalizeManualBobinaInput(record.bobinaNumero).normalized;
                            const dwInfo = dwMap?.get(record.bobinaNumero) || (cleanBobina ? dwMap?.get(cleanBobina) : undefined);

                            return (
                              <div className="inline-flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onFilterByBobina && onFilterByBobina(record.bobinaNumero!)}
                                  className="inline-flex items-center gap-1 font-mono font-black text-cyan-900 hover:text-cyan-700 hover:underline cursor-pointer"
                                  title="Filtrar painel por esta bobina"
                                >
                                  <QrCode className="w-3.5 h-3.5 text-cyan-700" />
                                  <span>Bobina: {record.bobinaNumero}</span>
                                </button>
                                {dwInfo?.codigoTear && (
                                  <span
                                    className="px-1.5 py-0.5 rounded-md bg-indigo-700 text-white font-mono text-[10px] font-black shadow-xs flex items-center gap-1"
                                    title="Tear de origem rastreado no DW"
                                  >
                                    <Factory className="w-3 h-3 text-indigo-200" />
                                    {dwInfo.codigoTear}
                                  </span>
                                )}
                                {dwInfo?.dataTecelagem && (
                                  <span
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-900 border border-indigo-200 font-mono text-[10px] font-bold"
                                    title="Data de Fabricação (Tecelagem) no tear"
                                  >
                                    <Calendar className="w-2.5 h-2.5 text-indigo-600" />
                                    Fab: {formatDateExact(dwInfo.dataTecelagem)}
                                  </span>
                                )}
                              </div>
                            );
                          })()
                        ) : (
                          <span className="text-slate-400 font-mono">Sem bobina</span>
                        )}
                        <span>•</span>
                        <span className="text-slate-700">
                          {machinesMap[record.machineId] || record.machineId}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Bloco 2: Tipo de Defeito, Quantidade e Ação de Estorno */}
                  <div className="flex items-center justify-between md:justify-end gap-3 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100">
                    {/* Badge do Tipo de Resíduo */}
                    <div>
                      {record.wasteType === "falha_tecelagem" && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-50 text-rose-950 border-2 border-rose-300 font-bold text-xs">
                          <span className="w-2.5 h-2.5 rounded-full bg-rose-600"></span>
                          <span>Tecelagem</span>
                        </span>
                      )}
                      {record.wasteType === "falha_corte" && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-50 text-amber-950 border-2 border-amber-300 font-bold text-xs">
                          <span className="w-2.5 h-2.5 rounded-full bg-amber-600"></span>
                          <span>Corte</span>
                        </span>
                      )}
                      {record.wasteType === "emenda" && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-cyan-50 text-cyan-950 border-2 border-cyan-300 font-bold text-xs">
                          <span className="w-2.5 h-2.5 rounded-full bg-cyan-600"></span>
                          <span>Emenda</span>
                        </span>
                      )}
                    </div>

                    {/* Quantidade de Peças do Lançamento */}
                    <div className="px-3 py-1 rounded-lg bg-slate-100 border-2 border-slate-300 text-right min-w-[70px]">
                      <span className="text-sm sm:text-base font-mono font-black text-slate-950">
                        +{record.quantity}
                      </span>
                      <span className="text-[10px] text-slate-600 font-bold block leading-none">
                        {record.quantity === 1 ? "peça" : "peças"}
                      </span>
                    </div>

                    {/* Botão de Estorno para Liderança */}
                    {onDeleteRecord && (
                      <button
                        type="button"
                        onClick={() => setDeletingRecord(record)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Estornar lançamento pontual"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 5. Modal de Confirmação de Estorno da Liderança */}
      {deletingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border-2 border-slate-300 space-y-4 animate-in fade-in-0 zoom-in-95">
            <div className="flex items-center gap-3 text-rose-700">
              <div className="p-2.5 rounded-xl bg-rose-100 text-rose-800 border border-rose-300">
                <AlertTriangle className="w-6 h-6 stroke-[2.5]" />
              </div>
              <div>
                <h4 className="font-heading font-black text-base text-slate-950">
                  Confirmar Estorno do Lançamento
                </h4>
                <p className="text-xs text-slate-600 font-bold">
                  Ação exclusiva da liderança fabril
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-700 font-medium">
              Você tem certeza de que deseja estornar este lançamento pontual? O volume correspondente será subtraído imediatamente do dashboard e dos totalizadores.
            </p>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono space-y-1">
              <div>
                <span className="font-bold text-slate-500">Horário: </span>
                <span className="font-black text-slate-900">
                  {formatTimeExact(deletingRecord.loggedAt)} ({formatDateExact(deletingRecord.loggedAt)})
                </span>
              </div>
              <div>
                <span className="font-bold text-slate-500">Bobina: </span>
                <span className="font-black text-slate-900">{deletingRecord.bobinaNumero || "--"}</span>
              </div>
              <div>
                <span className="font-bold text-slate-500">Máquina: </span>
                <span className="font-black text-slate-900">
                  {machinesMap[deletingRecord.machineId] || deletingRecord.machineId}
                </span>
              </div>
              <div>
                <span className="font-bold text-slate-500">Refugo: </span>
                <span className="font-black text-slate-900">
                  +{deletingRecord.quantity} peças de {WASTE_TYPES[deletingRecord.wasteType]?.label || deletingRecord.wasteType}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setDeletingRecord(null)}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl border-2 border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-black shadow-sm cursor-pointer disabled:opacity-50"
              >
                {isDeleting ? "Estornando..." : "Confirmar Estorno"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
