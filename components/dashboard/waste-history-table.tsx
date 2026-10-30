"use client";

import React, { useState } from "react";
import { Trash2, Inbox, Clock, QrCode, Layers } from "lucide-react";
import { WasteRecord, WASTE_TYPES, Machine } from "@/types/waste";
import { WasteHistoryChart } from "./waste-history-chart";
import { cn, isToday, isCurrentMonth } from "@/lib/utils";

interface WasteHistoryTableProps {
  records: WasteRecord[];
  machines: Machine[];
  onDeleteRecord: (id: string) => Promise<void>;
  onConsolidateRecords?: () => void;
  className?: string;
}

export function WasteHistoryTable({
  records,
  machines,
  onDeleteRecord,
  onConsolidateRecords,
  className,
}: WasteHistoryTableProps) {
  const [periodFilter, setPeriodFilter] = useState<"today" | "month" | "all">("today");
  const [machineFilter, setMachineFilter] = useState<string>("all");
  const [bobinaFilter, setBobinaFilter] = useState<string>("all");
  const [bobinaSearch, setBobinaSearch] = useState<string>("");

  const now = new Date();

  const distinctBobinas = Array.from(
    new Set(records.map((r) => r.bobinaNumero).filter(Boolean) as string[])
  ).sort();

  const filtered = records.filter((r) => {
    // Filtragem estrita no horário local: Hoje = 00:00:00 até 23:59:59
    if (periodFilter === "today" && !isToday(r.loggedAt, now)) return false;
    if (periodFilter === "month" && !isCurrentMonth(r.loggedAt, now)) return false;
    if (machineFilter !== "all" && r.machineId !== machineFilter) return false;
    if (bobinaFilter !== "all" && r.bobinaNumero !== bobinaFilter) return false;
    if (
      bobinaSearch.trim() &&
      !r.bobinaNumero?.toLowerCase().includes(bobinaSearch.trim().toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const getMachineName = (id: string) =>
    machines.find((m) => m.id === id)?.name || id;

  const formatDateTime = (iso: string) => {
    const d = new Date(iso);
    const timeStr = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    if (isToday(d, now)) {
      return timeStr;
    }
    const dateStr = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
    return `${dateStr} ${timeStr}`;
  };

  return (
    <div className={cn("chrome-card p-5 sm:p-6 space-y-4", className)}>
      {/* Cabecalho e Controles de Filtros */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h3 className="font-heading font-extrabold text-base text-slate-950 flex items-center gap-2">
            <Clock className="w-4 h-4 text-sky-600" />
            <span>Histórico de Lançamentos em Tempo Real</span>
          </h3>
          <p className="text-xs text-slate-600 font-bold">
            {filtered.length} registro(s) no filtro selecionado
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Periodo */}
          <div className="flex rounded-full border border-slate-300 p-1 bg-slate-100 text-xs">
            {(["today", "month", "all"] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriodFilter(p)}
                className={cn(
                  "px-3 py-1 rounded-full font-bold transition-colors cursor-pointer capitalize text-xs",
                  periodFilter === p
                    ? "glossy-pill glossy-pill-navy text-white text-[11px]"
                    : "text-slate-700 hover:text-slate-950 text-[11px]"
                )}
              >
                {p === "today" ? "Hoje" : p === "month" ? "Mês" : "Todos"}
              </button>
            ))}
          </div>

          {/* Maquina */}
          <select
            value={machineFilter}
            onChange={(e) => setMachineFilter(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-lg border-2 border-slate-300 bg-white text-slate-950 font-bold focus:outline-none focus:ring-1 focus:ring-cyan-500"
          >
            <option value="all">Todas as Máquinas</option>
            {machines.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>

          {/* Seletor Bobina */}
          <select
            value={bobinaFilter}
            onChange={(e) => setBobinaFilter(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-lg border-2 border-slate-300 bg-white text-slate-950 font-mono font-bold focus:outline-none focus:ring-1 focus:ring-cyan-500"
          >
            <option value="all">Todas as Bobinas</option>
            {distinctBobinas.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          {/* Busca Textual Bobina */}
          <div className="relative">
            <input
              type="text"
              value={bobinaSearch}
              onChange={(e) => setBobinaSearch(e.target.value)}
              placeholder="Buscar Bobina..."
              className="text-xs pl-7 pr-2.5 py-1.5 rounded-lg border-2 border-slate-300 bg-white text-slate-950 placeholder:text-slate-500 w-32 focus:w-40 transition-all font-mono font-bold focus:outline-none focus:ring-1 focus:ring-cyan-500"
            />
            <QrCode className="w-3.5 h-3.5 absolute left-2 top-2 text-slate-700 pointer-events-none" />
          </div>

          {/* Botao de Agrupamento de Lancamentos Fragmentados */}
          {onConsolidateRecords && (
            <button
              type="button"
              onClick={onConsolidateRecords}
              className="text-xs px-2.5 py-1.5 rounded-lg border-2 border-cyan-400 bg-cyan-50 text-cyan-900 hover:bg-cyan-100 font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95"
              title="Agrupar e totalizar apontamentos fragmentados"
            >
              <Layers className="w-3.5 h-3.5 text-cyan-600" />
              <span className="hidden sm:inline">Agrupar Histórico</span>
            </button>
          )}
        </div>
      </div>

      {/* Grade com Grafico Dinamico do Filtro e Tabela Limitada */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Painel Grafico do Recorte Filtrado */}
        <div className="lg:col-span-4 w-full">
          <WasteHistoryChart filteredRecords={filtered} />
        </div>

        {/* Tabela com Tamanho Limitado e Rolagem Interna */}
        <div className="lg:col-span-8 w-full border-2 border-slate-300 rounded-xl overflow-hidden bg-white shadow-sm">
          <div className="max-h-[300px] overflow-y-auto custom-scrollbar">
            {filtered.length === 0 ? (
              <div className="py-12 flex flex-col items-center justify-center text-center text-slate-500">
                <Inbox className="w-8 h-8 mb-2 stroke-1 text-slate-400" />
                <p className="text-sm font-bold text-slate-700">Nenhum lançamento no filtro</p>
                <span className="text-xs text-slate-500">Altere os filtros acima para ver outros registros</span>
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-100 backdrop-blur z-10 border-b-2 border-slate-300">
                  <tr className="text-slate-900 uppercase tracking-wider font-black text-[11px]">
                    <th className="py-2.5 px-3">Horário</th>
                    <th className="py-2.5 px-3">Máquina</th>
                    <th className="py-2.5 px-3">Bobina</th>
                    <th className="py-2.5 px-3">Tipo de Resíduo</th>
                    <th className="py-2.5 px-3 text-right">Qtd</th>
                    <th className="py-2.5 px-3">Observações</th>
                    <th className="py-2.5 px-3 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filtered.map((item) => (
                    <tr key={item.id} className="hover:bg-cyan-50/60 transition-colors">
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-800">
                        {formatDateTime(item.loggedAt)}
                      </td>
                      <td className="py-2.5 px-3 font-black text-slate-950">
                        {getMachineName(item.machineId)}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-cyan-800 font-extrabold">
                        {item.bobinaNumero || "-"}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-300">
                          {WASTE_TYPES[item.wasteType]?.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-black font-heading text-slate-950 text-sm">
                        {item.quantity}
                      </td>
                      <td className="py-2.5 px-3 text-slate-800 font-semibold truncate max-w-[140px]">
                        {item.notes || "-"}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteRecord(item.id)}
                          className="p-1 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Excluir lançamento"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div className="px-3 py-1.5 bg-slate-100 border-t-2 border-slate-300 flex justify-between items-center text-[10px] text-slate-700 font-semibold">
            <span>Visualização limitada com rolagem interna suave</span>
            <span className="font-black text-slate-950">Total: {filtered.length} registro(s)</span>
          </div>
        </div>
      </div>
    </div>
  );
}
