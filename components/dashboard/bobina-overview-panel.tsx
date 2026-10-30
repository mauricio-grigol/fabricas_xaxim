"use client";

import React, { useState, useMemo } from "react";
import {
  QrCode,
  ChevronDown,
  ChevronUp,
  ShieldAlert,
  Scissors,
  Layers,
  Cpu,
  Clock,
  Trash2,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Factory,
  Calendar,
} from "lucide-react";
import { WasteRecord, Machine, WasteType, WASTE_TYPES } from "@/types/waste";
import { getShiftInfo, ShiftId, normalizeManualBobinaInput } from "@/lib/utils";
import { DwBobinaTearRecord } from "@/types/dw";

interface BobinaOverviewPanelProps {
  records: WasteRecord[];
  machines: Machine[];
  dwMap?: Map<string, DwBobinaTearRecord>;
  onDeleteRecord?: (id: string) => Promise<void>;
  selectedBobinaFilter?: string;
  onFilterByBobina?: (bobinaNumero: string) => void;
}

interface BobinaAggregate {
  bobinaNumero: string;
  machineId: string;
  machineName: string;
  totalQuantity: number;
  breakdown: Record<WasteType, number>;
  records: WasteRecord[];
  isCriticalTecelagem: boolean;
  firstLoggedAt: string;
  lastLoggedAt: string;
  shifts: ShiftId[];
}

export function BobinaOverviewPanel({
  records,
  machines,
  dwMap,
  onDeleteRecord,
  selectedBobinaFilter,
  onFilterByBobina,
}: BobinaOverviewPanelProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState<"critical" | "quantity" | "recent">("recent");
  const [expandedBobinas, setExpandedBobinas] = useState<Record<string, boolean>>({});

  const getMachineName = (id: string) =>
    machines.find((m) => m.id === id)?.name || id;

  // Agrega todos os registros por bobina
  const bobinasData = useMemo(() => {
    const map: Record<string, BobinaAggregate> = {};

    records.forEach((r) => {
      const bobina = r.bobinaNumero?.trim();
      if (!bobina) return;

      if (!map[bobina]) {
        map[bobina] = {
          bobinaNumero: bobina,
          machineId: r.machineId,
          machineName: getMachineName(r.machineId),
          totalQuantity: 0,
          breakdown: {
            falha_tecelagem: 0,
            falha_corte: 0,
            emenda: 0,
          },
          records: [],
          isCriticalTecelagem: false,
          firstLoggedAt: r.loggedAt,
          lastLoggedAt: r.loggedAt,
          shifts: [],
        };
      }

      const shift = getShiftInfo(r.loggedAt);
      if (!map[bobina].shifts.includes(shift.id)) {
        map[bobina].shifts.push(shift.id);
      }

      map[bobina].totalQuantity += r.quantity;
      if (map[bobina].breakdown[r.wasteType] !== undefined) {
        map[bobina].breakdown[r.wasteType] += r.quantity;
      }
      map[bobina].records.push(r);

      if (new Date(r.loggedAt) > new Date(map[bobina].lastLoggedAt)) {
        map[bobina].lastLoggedAt = r.loggedAt;
        map[bobina].machineId = r.machineId;
        map[bobina].machineName = getMachineName(r.machineId);
      }
      if (new Date(r.loggedAt) < new Date(map[bobina].firstLoggedAt)) {
        map[bobina].firstLoggedAt = r.loggedAt;
      }
    });

    // Identifica criticidade de tecelagem (> 3 falhas)
    Object.values(map).forEach((b) => {
      b.isCriticalTecelagem = b.breakdown.falha_tecelagem > 3;
      // Ordena registros internos da bobina por data decrescente
      b.records.sort((x, y) => new Date(y.loggedAt).getTime() - new Date(x.loggedAt).getTime());
    });

    return Object.values(map);
  }, [records, machines]);

  // Filtra por termo de busca
  const filteredBobinas = useMemo(() => {
    return bobinasData
      .filter((b) => {
        if (!searchTerm.trim()) return true;
        const term = searchTerm.trim().toLowerCase();
        return (
          b.bobinaNumero.toLowerCase().includes(term) ||
          b.machineName.toLowerCase().includes(term)
        );
      })
      .sort((a, b) => {
        if (sortBy === "critical") {
          // Prioriza as críticas primeiro, depois maior tecelagem
          if (a.isCriticalTecelagem && !b.isCriticalTecelagem) return -1;
          if (!a.isCriticalTecelagem && b.isCriticalTecelagem) return 1;
          return b.breakdown.falha_tecelagem - a.breakdown.falha_tecelagem || b.totalQuantity - a.totalQuantity;
        }
        if (sortBy === "quantity") {
          return b.totalQuantity - a.totalQuantity;
        }
        // recent
        return new Date(b.lastLoggedAt).getTime() - new Date(a.lastLoggedAt).getTime();
      });
  }, [bobinasData, searchTerm, sortBy]);

  const toggleExpand = (bobinaNumero: string) => {
    setExpandedBobinas((prev) => ({
      ...prev,
      [bobinaNumero]: !prev[bobinaNumero],
    }));
  };

  const criticalCount = bobinasData.filter((b) => b.isCriticalTecelagem).length;
  const totalPecas = bobinasData.reduce((sum, b) => sum + b.totalQuantity, 0);

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  };

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  };

  return (
    <div className="chrome-card p-4 sm:p-5 lg:p-6 space-y-4 bg-white border border-slate-200/90 shadow-sm">
      {/* Header do Painel */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full glossy-pill-blue flex items-center justify-center text-white shrink-0 shadow-xs">
              <QrCode className="w-4 h-4 stroke-[2.5]" />
            </div>
            <h3 className="font-heading font-black text-base sm:text-lg text-slate-950">
              Gestão e Desempenho por Bobina
            </h3>
            <span className="glossy-pill glossy-pill-white px-2.5 py-0.5 text-xs font-mono font-black border border-slate-300">
              {bobinasData.length} bobina(s)
            </span>
          </div>
          <p className="text-xs text-slate-700 font-bold mt-1">
            Clique na bobina para expandir e auditar todas as falhas discriminadas.
          </p>
        </div>

        {/* Controles de Busca e Ordenacao */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Busca Textual */}
          <div className="relative">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar bobina ou máquina..."
              className="text-xs pl-8 pr-3 py-1.5 rounded-full border-2 border-slate-300 bg-white text-slate-950 placeholder:text-slate-500 w-44 sm:w-56 font-mono font-black focus:outline-none focus:ring-2 focus:ring-sky-500 shadow-2xs"
            />
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-500 pointer-events-none" />
          </div>

          {/* Ordenacao no Formato de Pílulas */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-full border border-slate-300 text-xs">
            <button
              type="button"
              onClick={() => setSortBy("critical")}
              className={`px-3 py-1 rounded-full text-xs font-black transition-all cursor-pointer ${
                sortBy === "critical"
                  ? "glossy-pill glossy-pill-red"
                  : "text-slate-700 hover:text-slate-950"
              }`}
            >
              Críticas (&gt;3 Tec.)
            </button>
            <button
              type="button"
              onClick={() => setSortBy("quantity")}
              className={`px-3 py-1 rounded-full text-xs font-black transition-all cursor-pointer ${
                sortBy === "quantity"
                  ? "glossy-pill glossy-pill-blue"
                  : "text-slate-700 hover:text-slate-950"
              }`}
            >
              Maior Volume
            </button>
            <button
              type="button"
              onClick={() => setSortBy("recent")}
              className={`px-3 py-1 rounded-full text-xs font-black transition-all cursor-pointer ${
                sortBy === "recent"
                  ? "glossy-pill glossy-pill-navy"
                  : "text-slate-700 hover:text-slate-950"
              }`}
            >
              Mais Recentes
            </button>
          </div>
        </div>
      </div>

      {/* Resumo Rápido Superior */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs font-bold">
        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/90 flex items-center justify-between shadow-2xs">
          <span className="text-slate-700 font-black">Total de Bobinas:</span>
          <span className="font-mono font-black text-slate-950 text-sm">{bobinasData.length}</span>
        </div>
        <div className="p-3 rounded-2xl bg-rose-50/70 border border-rose-200 flex items-center justify-between text-rose-950 shadow-2xs">
          <span className="flex items-center gap-1.5 font-black">
            <AlertTriangle className="w-4 h-4 text-rose-600 stroke-[2.5]" />
            <span>Bobinas em Alerta (&gt;3 Tec.):</span>
          </span>
          <span className="font-mono font-black text-rose-950 text-sm">{criticalCount}</span>
        </div>
        <div className="p-3 rounded-2xl bg-sky-50/70 border border-sky-200 flex items-center justify-between text-sky-950 shadow-2xs">
          <span className="text-sky-950 font-black">Total de Peças Defeituosas:</span>
          <span className="font-mono font-black text-sky-950 text-sm">{totalPecas} pçs</span>
        </div>
      </div>

      {/* Lista Executiva de Bobinas com Expansao e Limite de Altura com Barra de Rolagem */}
      {filteredBobinas.length === 0 ? (
        <div className="py-10 text-center text-slate-600 font-bold border-2 border-dashed border-slate-200 rounded-2xl">
          Nenhuma bobina encontrada no filtro selecionado.
        </div>
      ) : (
        <div className="max-h-[460px] sm:max-h-[500px] overflow-y-auto custom-scrollbar pr-1.5 sm:pr-2 space-y-2.5">
          {filteredBobinas.map((b) => {
            const isExpanded = Boolean(expandedBobinas[b.bobinaNumero]);
            const isCritical = b.isCriticalTecelagem;
            const cleanBobina = normalizeManualBobinaInput(b.bobinaNumero).normalized;
            const dwInfo = dwMap?.get(b.bobinaNumero) || (cleanBobina ? dwMap?.get(cleanBobina) : undefined);

            return (
              <div
                key={b.bobinaNumero}
                className={`rounded-2xl border transition-all overflow-hidden ${
                  isCritical
                    ? "border-rose-400 bg-rose-50/25 shadow-xs"
                    : "border-slate-200 bg-white hover:border-slate-300 shadow-2xs"
                }`}
              >
                {/* Cabecalho da Bobina (Linha Clicavel de Resumo) */}
                <div
                  onClick={() => toggleExpand(b.bobinaNumero)}
                  className="p-3.5 sm:p-4 cursor-pointer hover:bg-slate-50/80 select-none transition-colors"
                >
                  {/* LAYOUT DESKTOP / TABLET (sm:flex) */}
                  <div className="hidden sm:flex items-center justify-between gap-4">
                    {/* Lado Esquerdo: Identificação e Metadados */}
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border ${
                          isCritical
                            ? "glossy-pill-red text-white border-rose-600 animate-pulse"
                            : "bg-slate-100 text-slate-800 border-slate-300"
                        }`}
                      >
                        {isCritical ? (
                          <ShieldAlert className="w-5 h-5 stroke-[2.5]" />
                        ) : (
                          <QrCode className="w-5 h-5 text-sky-700 stroke-[2.5]" />
                        )}
                      </div>

                      <div className="space-y-1 min-w-0">
                        {/* Linha 1: Bobina + Tear + Alerta */}
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-black text-base text-slate-950">
                            {b.bobinaNumero}
                          </span>

                          {dwInfo?.codigoTear ? (
                            <span
                              className="glossy-pill glossy-pill-blue px-2.5 py-0.5 text-[11px] font-mono font-black gap-1 text-white shadow-xs"
                              title="Tear de origem rastreado no Data Warehouse"
                            >
                              <Factory className="w-3 h-3 text-sky-100" />
                              {dwInfo.codigoTear}
                            </span>
                          ) : (
                            <span
                              className="glossy-pill glossy-pill-white px-2.5 py-0.5 text-[10px] text-sky-800 font-extrabold border border-sky-200"
                              title="Tear pendente de sincronização com o DW"
                            >
                              Tear pendente DW
                            </span>
                          )}

                          {isCritical && (
                            <span className="glossy-pill glossy-pill-red px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider shadow-xs animate-pulse">
                              Alerta Tecelagem (&gt;3)
                            </span>
                          )}
                        </div>

                        {/* Linha 2: Metadados Limpos e Estruturados */}
                        <div className="flex items-center gap-2 text-xs text-slate-700 font-bold flex-wrap">
                          <span className="inline-flex items-center gap-1 text-slate-950 font-black">
                            <Cpu className="w-3.5 h-3.5 text-sky-700" />
                            {b.machineName}
                          </span>
                          <span className="text-slate-300">|</span>
                          <span className="text-slate-600 font-medium">
                            Último reg: <strong className="text-slate-900 font-mono font-black">{formatTime(b.lastLoggedAt)}</strong> ({formatDate(b.lastLoggedAt)})
                          </span>

                          {dwInfo?.dataTecelagem && (
                            <>
                              <span className="text-slate-300">|</span>
                              <span
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-900 border border-slate-200 font-mono text-[11px] font-black"
                                title="Data e hora em que a bobina foi tecida no tear"
                              >
                                <Calendar className="w-3 h-3 text-sky-600" />
                                Tecelagem: {formatDate(dwInfo.dataTecelagem)} {formatTime(dwInfo.dataTecelagem)}
                              </span>
                            </>
                          )}

                          {b.shifts.includes("T1") && (
                            <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-950 border border-sky-300 font-mono text-[10px] font-black">
                              Turno 1
                            </span>
                          )}
                          {b.shifts.includes("T2") && (
                            <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-950 border border-indigo-300 font-mono text-[10px] font-black">
                              Turno 2
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Lado Direito: Placar das 3 Falhas + Totalizador + Botão Expandir */}
                    <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                      {/* Badge Tecelagem */}
                      <div
                        className={`px-3 py-1 rounded-full flex items-center gap-1.5 text-xs font-black ${
                          b.breakdown.falha_tecelagem > 3
                            ? "glossy-pill glossy-pill-red shadow-xs"
                            : b.breakdown.falha_tecelagem > 0
                            ? "bg-rose-100 text-rose-950 border border-rose-300"
                            : "bg-slate-100 text-slate-400 border border-slate-200"
                        }`}
                        title="Falhas de Tecelagem"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>{b.breakdown.falha_tecelagem} tec</span>
                      </div>

                      {/* Badge Corte */}
                      <div
                        className={`px-3 py-1 rounded-full flex items-center gap-1.5 text-xs font-black ${
                          b.breakdown.falha_corte > 0
                            ? "bg-amber-100 text-amber-950 border border-amber-300"
                            : "bg-slate-100 text-slate-400 border border-slate-200"
                        }`}
                        title="Falhas de Corte"
                      >
                        <Scissors className="w-3.5 h-3.5 text-amber-800" />
                        <span>{b.breakdown.falha_corte} corte</span>
                      </div>

                      {/* Badge Emenda */}
                      <div
                        className={`px-3 py-1 rounded-full flex items-center gap-1.5 text-xs font-black ${
                          b.breakdown.emenda > 0
                            ? "bg-sky-100 text-sky-950 border border-sky-300"
                            : "bg-slate-100 text-slate-400 border border-slate-200"
                        }`}
                        title="Emendas de Bobina"
                      >
                        <Layers className="w-3.5 h-3.5 text-sky-700" />
                        <span>{b.breakdown.emenda} emenda</span>
                      </div>

                      {/* Separador Vertical */}
                      <div className="h-6 w-px bg-slate-200" />

                      {/* Total Geral da Bobina */}
                      <div className="glossy-pill glossy-pill-navy px-3.5 py-1.5 font-mono font-black text-xs sm:text-sm text-white shadow-xs">
                        {b.totalQuantity} pçs
                      </div>

                      {/* Toggle Icon */}
                      <div
                        className="p-1 rounded-full text-slate-500 hover:text-slate-950 hover:bg-slate-100 transition-colors"
                        title={isExpanded ? "Recolher detalhes" : "Expandir detalhes"}
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-5 h-5 stroke-[2.5]" />
                        ) : (
                          <ChevronDown className="w-5 h-5 stroke-[2.5]" />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* LAYOUT MOBILE (block sm:hidden) - ESTRUTURA EM 3 CAMADAS LIMPAS */}
                  <div className="block sm:hidden space-y-2.5">
                    {/* Camada 1: Identificação (Bobina + Tear) e Totalizador */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 border ${
                            isCritical
                              ? "glossy-pill-red text-white border-rose-600 animate-pulse"
                              : "bg-slate-100 text-slate-800 border-slate-300"
                          }`}
                        >
                          {isCritical ? (
                            <ShieldAlert className="w-4 h-4 stroke-[2.5]" />
                          ) : (
                            <QrCode className="w-4 h-4 text-sky-700 stroke-[2.5]" />
                          )}
                        </div>

                        <span className="font-mono font-black text-sm text-slate-950 truncate">
                          {b.bobinaNumero}
                        </span>

                        {dwInfo?.codigoTear ? (
                          <span
                            className="glossy-pill glossy-pill-blue px-2 py-0.5 text-[10px] font-mono font-black gap-1 text-white shadow-xs shrink-0"
                            title="Tear de origem rastreado no Data Warehouse"
                          >
                            <Factory className="w-2.5 h-2.5 text-sky-100" />
                            {dwInfo.codigoTear}
                          </span>
                        ) : (
                          <span
                            className="glossy-pill glossy-pill-white px-2 py-0.5 text-[9px] text-sky-800 font-extrabold border border-sky-200 shrink-0"
                            title="Tear pendente de sincronização com o DW"
                          >
                            Tear DW
                          </span>
                        )}
                      </div>

                      {/* Totalizador + Seta na extrema direita */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="glossy-pill glossy-pill-navy px-2.5 py-1 font-mono font-black text-xs text-white shadow-xs">
                          {b.totalQuantity} pçs
                        </div>
                        <div className="text-slate-500 p-0.5">
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4 stroke-[2.5]" />
                          ) : (
                            <ChevronDown className="w-4 h-4 stroke-[2.5]" />
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Faixa de Alerta Crítico (se > 3 falhas de tecelagem) */}
                    {isCritical && (
                      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 text-xs font-black shadow-xs">
                        <ShieldAlert className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                        <span>Alerta: {b.breakdown.falha_tecelagem} falhas tecelagem (&gt; meta 3)</span>
                      </div>
                    )}

                    {/* Camada 2: Placar Símétrico em Grid de 3 Colunas (Nunca vaza da tela) */}
                    <div className="grid grid-cols-3 gap-1.5 text-center">
                      {/* Tecelagem */}
                      <div
                        className={`p-1.5 rounded-xl border flex flex-col items-center justify-center transition-all ${
                          b.breakdown.falha_tecelagem > 3
                            ? "glossy-pill glossy-pill-red text-white"
                            : b.breakdown.falha_tecelagem > 0
                            ? "bg-rose-50 text-rose-950 border-rose-200"
                            : "bg-slate-50 text-slate-400 border-slate-200"
                        }`}
                      >
                        <span className="text-[10px] font-black uppercase flex items-center gap-1">
                          <ShieldAlert className="w-3 h-3" />
                          Tecelagem
                        </span>
                        <span className="font-mono font-black text-xs sm:text-sm mt-0.5">
                          {b.breakdown.falha_tecelagem} pçs
                        </span>
                      </div>

                      {/* Corte */}
                      <div
                        className={`p-1.5 rounded-xl border flex flex-col items-center justify-center transition-all ${
                          b.breakdown.falha_corte > 0
                            ? "bg-amber-50 text-amber-950 border-amber-300"
                            : "bg-slate-50 text-slate-400 border-slate-200"
                        }`}
                      >
                        <span className="text-[10px] font-black uppercase flex items-center gap-1">
                          <Scissors className="w-3 h-3 text-amber-700" />
                          Corte
                        </span>
                        <span className="font-mono font-black text-xs sm:text-sm mt-0.5">
                          {b.breakdown.falha_corte} pçs
                        </span>
                      </div>

                      {/* Emenda */}
                      <div
                        className={`p-1.5 rounded-xl border flex flex-col items-center justify-center transition-all ${
                          b.breakdown.emenda > 0
                            ? "bg-sky-50 text-sky-950 border-sky-300"
                            : "bg-slate-50 text-slate-400 border-slate-200"
                        }`}
                      >
                        <span className="text-[10px] font-black uppercase flex items-center gap-1">
                          <Layers className="w-3 h-3 text-sky-700" />
                          Emenda
                        </span>
                        <span className="font-mono font-black text-xs sm:text-sm mt-0.5">
                          {b.breakdown.emenda} pçs
                        </span>
                      </div>
                    </div>

                    {/* Camada 3: Metadados Operacionais Limpos (Rodapé) */}
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-700 font-bold pt-1 border-t border-slate-100">
                      <span className="inline-flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-md text-slate-900 border border-slate-200 font-black">
                        <Cpu className="w-3 h-3 text-sky-700" />
                        {b.machineName}
                      </span>

                      {b.shifts.includes("T1") && (
                        <span className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-950 border border-sky-300 font-mono text-[10px] font-black">
                          Turno 1
                        </span>
                      )}
                      {b.shifts.includes("T2") && (
                        <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-950 border border-indigo-300 font-mono text-[10px] font-black">
                          Turno 2
                        </span>
                      )}

                      <span className="text-slate-500 font-mono text-[10px]">
                        Último: {formatTime(b.lastLoggedAt)}
                      </span>

                      {dwInfo?.dataTecelagem && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-900 border border-slate-200 font-mono text-[10px] font-bold">
                          <Calendar className="w-2.5 h-2.5 text-sky-600" />
                          Tec: {formatDate(dwInfo.dataTecelagem)} {formatTime(dwInfo.dataTecelagem)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Corpo Expandido da Bobina com Auditoria Completa */}
                {isExpanded && (
                  <div className="border-t-2 border-slate-200 bg-slate-50/70 p-4 space-y-3.5 animate-in fade-in duration-150">
                    {/* Ficha Tecnica Rastreada no Data Warehouse */}
                    {dwInfo && (
                      <div className="p-3.5 rounded-xl bg-indigo-50/90 border-2 border-indigo-200 flex flex-wrap items-center justify-between gap-3 text-xs shadow-xs">
                        <div className="flex items-center gap-2.5">
                          <div className="p-2 rounded-lg bg-indigo-700 text-white shrink-0 shadow-xs">
                            <Factory className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="font-black text-indigo-950 flex items-center gap-2">
                              <span>Tear de Origem: {dwInfo.codigoTear}</span>
                              {dwInfo.empresaId && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-200 text-indigo-900 font-mono font-bold">
                                  {dwInfo.empresaId}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-indigo-800 font-medium mt-0.5 max-w-xl">
                              {dwInfo.artigoTecido || "Artigo de Tecido padrão"}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs font-mono font-bold text-indigo-950">
                          {dwInfo.dataTecelagem && (
                            <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-lg border border-indigo-200 shadow-2xs">
                              <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                              <span>Fabricação: {formatDate(dwInfo.dataTecelagem)} {formatTime(dwInfo.dataTecelagem)}</span>
                            </div>
                          )}
                          {dwInfo.metrosBobina && (
                            <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-lg border border-indigo-200 shadow-2xs">
                              <Layers className="w-3.5 h-3.5 text-indigo-600" />
                              <span>{dwInfo.metrosBobina.toLocaleString("pt-BR")} m</span>
                            </div>
                          )}
                          {dwInfo.setorOrigem && (
                            <span className="text-slate-600 text-[11px] font-sans font-medium">
                              Setor: {dwInfo.setorOrigem}
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Barra de Proporcao Cromatica dos Defeitos */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                        <span>Distribuição de Perdas nesta Bobina:</span>
                        <span className="font-mono">{b.totalQuantity} peças totais</span>
                      </div>
                      <div className="w-full h-3 rounded-full bg-slate-200 overflow-hidden flex border border-slate-300">
                        {b.breakdown.falha_tecelagem > 0 && (
                          <div
                            style={{
                              width: `${(b.breakdown.falha_tecelagem / b.totalQuantity) * 100}%`,
                            }}
                            className="bg-rose-600 h-full transition-all"
                            title={`Tecelagem: ${b.breakdown.falha_tecelagem} pçs`}
                          />
                        )}
                        {b.breakdown.falha_corte > 0 && (
                          <div
                            style={{
                              width: `${(b.breakdown.falha_corte / b.totalQuantity) * 100}%`,
                            }}
                            className="bg-amber-500 h-full transition-all"
                            title={`Corte: ${b.breakdown.falha_corte} pçs`}
                          />
                        )}
                        {b.breakdown.emenda > 0 && (
                          <div
                            style={{
                              width: `${(b.breakdown.emenda / b.totalQuantity) * 100}%`,
                            }}
                            className="bg-cyan-600 h-full transition-all"
                            title={`Emenda: ${b.breakdown.emenda} pçs`}
                          />
                        )}
                      </div>
                    </div>

                    {/* Tabela com Lançamentos Individuais da Bobina */}
                    <div className="rounded-xl border-2 border-slate-300 overflow-hidden bg-white shadow-xs">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-100 border-b-2 border-slate-200 text-slate-900 uppercase tracking-wider font-black text-[10px]">
                          <tr>
                            <th className="py-2 px-3">Horário</th>
                            <th className="py-2 px-3">Turno</th>
                            <th className="py-2 px-3">Posto / Máquina</th>
                            <th className="py-2 px-3">Defeito</th>
                            <th className="py-2 px-3 text-right">Qtd</th>
                            <th className="py-2 px-3">Observações do Operador</th>
                            {onDeleteRecord && <th className="py-2 px-3 text-right">Ação</th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {b.records.map((rec) => {
                            const shift = getShiftInfo(rec.loggedAt);

                            return (
                              <tr key={rec.id} className="hover:bg-slate-50 transition-colors">
                                <td className="py-2 px-3 font-mono font-bold text-slate-800">
                                  {formatTime(rec.loggedAt)} ({formatDate(rec.loggedAt)})
                                </td>
                                <td className="py-2 px-3">
                                  {shift.id === "T1" ? (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-100 text-cyan-900 border border-cyan-300 font-mono">
                                      Turno 1
                                    </span>
                                  ) : shift.id === "T2" ? (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-100 text-violet-900 border border-violet-300 font-mono">
                                      Turno 2
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-300 font-mono">
                                      Fora
                                    </span>
                                  )}
                                </td>
                                <td className="py-2 px-3 font-bold text-slate-900">
                                  {getMachineName(rec.machineId)}
                                </td>
                              <td className="py-2 px-3">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black border ${
                                    rec.wasteType === "falha_tecelagem"
                                      ? "bg-rose-100 text-rose-900 border-rose-300"
                                      : rec.wasteType === "falha_corte"
                                      ? "bg-amber-100 text-amber-950 border-amber-300"
                                      : "bg-cyan-100 text-cyan-950 border-cyan-300"
                                  }`}
                                >
                                  {WASTE_TYPES[rec.wasteType]?.label}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-black text-sm text-slate-950">
                                {rec.quantity}
                              </td>
                              <td className="py-2 px-3 text-slate-800 font-medium truncate max-w-[200px]">
                                {rec.notes || "-"}
                              </td>
                              {onDeleteRecord && (
                                <td className="py-2 px-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() => onDeleteRecord(rec.id)}
                                    className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                    title="Excluir este registro"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Indicador de Rolagem quando houver muitas bobinas */}
      {filteredBobinas.length > 4 && (
        <div className="pt-1 text-center text-[11px] font-bold text-slate-500 flex items-center justify-center gap-1.5 border-t border-slate-100">
          <span>Mostrando todas as {filteredBobinas.length} bobinas</span>
          <span>•</span>
          <span className="text-slate-400 font-medium">Utilize a barra de rolagem lateral para navegar</span>
        </div>
      )}
    </div>
  );
}
