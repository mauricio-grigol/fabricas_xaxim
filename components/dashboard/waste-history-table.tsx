"use client";

import React, { useState } from "react";
import { Trash2, Inbox, Clock, QrCode, Layers } from "lucide-react";
import { WasteRecord, WASTE_TYPES, Machine } from "@/types/waste";
import { WasteHistoryChart } from "./waste-history-chart";
import { cn } from "@/lib/utils";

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
  const todayStr = now.toISOString().split("T")[0];
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const distinctBobinas = Array.from(
    new Set(records.map((r) => r.bobinaNumero).filter(Boolean) as string[])
  ).sort();

  const filtered = records.filter((r) => {
    if (periodFilter === "today" && r.loggedAt.split("T")[0] !== todayStr) return false;
    if (periodFilter === "month") {
      const d = new Date(r.loggedAt);
      if (d.getMonth() !== currentMonth || d.getFullYear() !== currentYear) return false;
    }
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

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  };

  return (
    <div className={cn("glow-card p-5 sm:p-6 space-y-4", className)}>
      {/* Cabecalho e Controles de Filtros */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h3 className="font-heading font-bold text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Clock className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            <span>Histórico de Lançamentos em Tempo Real</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {filtered.length} registro(s) no filtro selecionado
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Periodo */}
          <div className="flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-100/70 dark:bg-slate-800/80 text-xs">
            {(["today", "month", "all"] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriodFilter(p)}
                className={cn(
                  "px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer capitalize",
                  periodFilter === p
                    ? "bg-white dark:bg-cyan-500 text-cyan-700 dark:text-slate-950 font-bold shadow-sm"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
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
            className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500"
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
            className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-mono focus:outline-none focus:ring-1 focus:ring-cyan-500"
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
              className="text-xs pl-7 pr-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 w-32 focus:w-40 transition-all font-mono focus:outline-none focus:ring-1 focus:ring-cyan-500"
            />
            <QrCode className="w-3.5 h-3.5 absolute left-2 top-2 text-slate-400 dark:text-slate-400 pointer-events-none" />
          </div>

          {/* Botao de Agrupamento de Lancamentos Fragmentados */}
          {onConsolidateRecords && (
            <button
              type="button"
              onClick={onConsolidateRecords}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-cyan-500/30 bg-cyan-50 text-cyan-800 hover:bg-cyan-100 font-semibold transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95"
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
        <div className="lg:col-span-8 w-full border border-slate-200 dark:border-slate-700/80 rounded-xl overflow-hidden bg-white/40 dark:bg-slate-900/60 shadow-sm">
          <div className="max-h-[300px] overflow-y-auto custom-scrollbar">
            {filtered.length === 0 ? (
              <div className="py-12 flex flex-col items-center justify-center text-center text-slate-500 dark:text-slate-400">
                <Inbox className="w-8 h-8 mb-2 stroke-1 text-slate-400 dark:text-slate-500" />
                <p className="text-sm font-medium">Nenhum lançamento no filtro</p>
                <span className="text-xs text-slate-400 dark:text-slate-500">Altere os filtros acima para ver outros registros</span>
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-100/95 dark:bg-slate-800/95 backdrop-blur z-10 border-b border-slate-200 dark:border-slate-700">
                  <tr className="text-slate-600 dark:text-slate-200 uppercase tracking-wider font-semibold">
                    <th className="py-2.5 px-3">Horário</th>
                    <th className="py-2.5 px-3">Máquina</th>
                    <th className="py-2.5 px-3">Bobina</th>
                    <th className="py-2.5 px-3">Tipo de Resíduo</th>
                    <th className="py-2.5 px-3 text-right">Qtd</th>
                    <th className="py-2.5 px-3">Observações</th>
                    <th className="py-2.5 px-3 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filtered.map((item) => (
                    <tr key={item.id} className="hover:bg-cyan-500/5 dark:hover:bg-cyan-500/10 transition-colors">
                      <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300">
                        {formatDate(item.loggedAt)}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100">
                        {getMachineName(item.machineId)}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 dark:text-cyan-300 font-bold">
                        {item.bobinaNumero || "-"}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                          {WASTE_TYPES[item.wasteType]?.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold font-heading text-slate-900 dark:text-white">
                        {item.quantity}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 truncate max-w-[140px]">
                        {item.notes || "-"}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteRecord(item.id)}
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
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
          <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700/80 flex justify-between items-center text-[10px] text-slate-500 dark:text-slate-400">
            <span>Visualização limitada com rolagem interna suave</span>
            <span className="font-semibold text-slate-700 dark:text-slate-300">Total: {filtered.length} registro(s)</span>
          </div>
        </div>
      </div>
    </div>
  );
}
