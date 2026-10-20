"use client";

import React, { useState } from "react";
import { Trash2, Inbox, Clock, QrCode } from "lucide-react";
import { WasteRecord, WASTE_TYPES, Machine } from "@/types/waste";
import { cn } from "@/lib/utils";

interface WasteHistoryTableProps {
  records: WasteRecord[];
  machines: Machine[];
  onDeleteRecord: (id: string) => Promise<void>;
  className?: string;
}

export function WasteHistoryTable({
  records,
  machines,
  onDeleteRecord,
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

  // Obter lista unica de bobinas presentes nos registros
  const distinctBobinas = Array.from(
    new Set(records.map((r) => r.bobinaNumero).filter(Boolean) as string[])
  ).sort();

  const filtered = records.filter((r) => {
    // Filtro temporal
    if (periodFilter === "today" && r.loggedAt.split("T")[0] !== todayStr) return false;
    if (periodFilter === "month") {
      const d = new Date(r.loggedAt);
      if (d.getMonth() !== currentMonth || d.getFullYear() !== currentYear) return false;
    }
    // Filtro maquina
    if (machineFilter !== "all" && r.machineId !== machineFilter) return false;
    // Filtro dropdown bobina
    if (bobinaFilter !== "all" && r.bobinaNumero !== bobinaFilter) return false;
    // Filtro busca textual de bobina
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
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h3 className="font-heading font-bold text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Clock className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            <span>Histórico de Lançamentos em Tempo Real</span>
          </h3>
          <p className="text-xs text-slate-500">
            {filtered.length} registro(s) exibido(s) no recorte selecionado
          </p>
        </div>

        {/* Controles de Filtro: Periodo, Maquina e Bobina */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Filtro de Periodo */}
          <div className="flex rounded-lg border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-100/70 dark:bg-slate-900/70 text-xs">
            <button
              type="button"
              onClick={() => setPeriodFilter("today")}
              className={cn(
                "px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer",
                periodFilter === "today"
                  ? "bg-white dark:bg-slate-800 text-cyan-600 dark:text-cyan-400 shadow-sm"
                  : "text-slate-600 dark:text-slate-400"
              )}
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => setPeriodFilter("month")}
              className={cn(
                "px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer",
                periodFilter === "month"
                  ? "bg-white dark:bg-slate-800 text-cyan-600 dark:text-cyan-400 shadow-sm"
                  : "text-slate-600 dark:text-slate-400"
              )}
            >
              Mês
            </button>
            <button
              type="button"
              onClick={() => setPeriodFilter("all")}
              className={cn(
                "px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer",
                periodFilter === "all"
                  ? "bg-white dark:bg-slate-800 text-cyan-600 dark:text-cyan-400 shadow-sm"
                  : "text-slate-600 dark:text-slate-400"
              )}
            >
              Todos
            </button>
          </div>

          {/* Filtro de Maquina */}
          <select
            value={machineFilter}
            onChange={(e) => setMachineFilter(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
          >
            <option value="all">Todas as Máquinas</option>
            {machines.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>

          {/* Filtro Seletor de Bobina */}
          <div className="flex items-center gap-1.5">
            <select
              value={bobinaFilter}
              onChange={(e) => setBobinaFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
            >
              <option value="all">Todas as Bobinas</option>
              {distinctBobinas.map((b) => (
                <option key={b} value={b}>
                  Bobina: {b}
                </option>
              ))}
            </select>

            {/* Busca Manual / Leitor de Bobina */}
            <div className="relative">
              <input
                type="text"
                value={bobinaSearch}
                onChange={(e) => setBobinaSearch(e.target.value)}
                placeholder="Buscar Bobina..."
                className="text-xs pl-7 pr-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 w-32 focus:w-44 transition-all focus:outline-none focus:ring-1 focus:ring-cyan-500 font-mono"
              />
              <QrCode className="w-3.5 h-3.5 absolute left-2 top-2 text-slate-400 pointer-events-none" />
            </div>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-12 flex flex-col items-center justify-center text-center text-slate-500">
          <Inbox className="w-8 h-8 mb-2 stroke-1 text-slate-400" />
          <p className="text-sm font-medium">Nenhum lançamento encontrado</p>
          <span className="text-xs">Altere os filtros acima para ver outros registros</span>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase tracking-wider font-semibold">
                <th className="py-2.5 px-3">Horário</th>
                <th className="py-2.5 px-3">Máquina</th>
                <th className="py-2.5 px-3">Bobina</th>
                <th className="py-2.5 px-3">Tipo de Resíduo</th>
                <th className="py-2.5 px-3 text-right">Qtd</th>
                <th className="py-2.5 px-3">Observações</th>
                <th className="py-2.5 px-3 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-cyan-500/5 transition-colors">
                  <td className="py-2.5 px-3 font-mono text-slate-500">
                    {formatDate(item.loggedAt)}
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-slate-800 dark:text-slate-200">
                    {getMachineName(item.machineId)}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-400 font-bold">
                    {item.bobinaNumero || "-"}
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      {WASTE_TYPES[item.wasteType]?.label}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold font-heading text-slate-900 dark:text-slate-100">
                    {item.quantity}
                  </td>
                  <td className="py-2.5 px-3 text-slate-500 truncate max-w-[200px]">
                    {item.notes || "-"}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => onDeleteRecord(item.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      title="Excluir lançamento"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
