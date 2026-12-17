"use client";

import React from "react";
import { QrCode, X } from "lucide-react";
import { Machine, WasteRecord } from "@/types/waste";
import { DwBobinaTearRecord } from "@/types/dw";
import { KpiSummary } from "@/components/dashboard/kpi-summary";
import { BobinaUnwindingAnimation } from "@/components/dashboard/bobina-unwinding-animation";
import { BobinaOverviewPanel } from "@/components/dashboard/bobina-overview-panel";
import { WasteMatrixTable } from "@/components/dashboard/waste-matrix-table";
import { TimelineChart } from "@/components/dashboard/timeline-chart";
import { WasteTrendLineChart } from "@/components/dashboard/waste-trend-line-chart";
import { TearRankingChart } from "@/components/dashboard/tear-ranking-chart";
import { RealtimeFeedBoard } from "@/components/dashboard/realtime-feed-board";

interface TecelagemDashboardViewProps {
  records: WasteRecord[];
  machines: Machine[];
  dwMap: Map<string, DwBobinaTearRecord>;
  dwSource: "direct_dw" | "supabase_cache" | "fallback_mock";
  dwMessage: string;
  selectedBobina: string;
  onSelectBobina: (bobina: string) => void;
  onDeleteRecord: (id: string) => Promise<void>;
  onRefreshDw: () => Promise<void> | void;
}

export function TecelagemDashboardView({
  records,
  machines,
  dwMap,
  dwSource,
  dwMessage,
  selectedBobina,
  onSelectBobina,
  onDeleteRecord,
  onRefreshDw,
}: TecelagemDashboardViewProps) {
  const distinctBobinas = Array.from(
    new Set(records.map((r) => r.bobinaNumero).filter(Boolean) as string[])
  ).sort();

  const displayedRecords =
    selectedBobina === "all"
      ? records
      : records.filter((r) => r.bobinaNumero === selectedBobina);

  return (
    <div className="space-y-5">
      {/* Barra de Filtro Global de Bobina */}
      <section className="chrome-card p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs font-black text-slate-950">
          <div className="w-7 h-7 rounded-lg bg-sky-100 text-sky-800 border border-sky-300 flex items-center justify-center shrink-0">
            <QrCode className="w-4 h-4" />
          </div>
          <span>Filtro Geral por Bobina (Tecelagem Big Bag):</span>
          <select
            value={selectedBobina}
            onChange={(e) => onSelectBobina(e.target.value)}
            className="text-xs px-3 py-1.5 rounded-full border-2 border-slate-300 bg-white text-slate-950 font-mono font-black focus:outline-none focus:ring-2 focus:ring-sky-500 shadow-xs"
          >
            <option value="all">Todas as Bobinas ({distinctBobinas.length} bobinas)</option>
            {distinctBobinas.map((b) => (
              <option key={b} value={b}>
                Bobina: {b}
              </option>
            ))}
          </select>
        </div>

        {selectedBobina !== "all" && (
          <button
            type="button"
            onClick={() => onSelectBobina("all")}
            className="glossy-pill glossy-pill-red px-3 py-1 text-xs gap-1.5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5 stroke-[3]" />
            <span>Limpar Filtro ({selectedBobina})</span>
          </button>
        )}
      </section>

      {/* Totalizadores e KPIs Principais */}
      <section>
        <KpiSummary records={displayedRecords} isRealtimeActive={true} />
      </section>

      {/* Animação de Desbobinamento: Falhas a cada 1000 metros */}
      <section>
        <BobinaUnwindingAnimation records={displayedRecords} dwMap={dwMap} />
      </section>

      {/* Painel Executivo: Quantidade de Bobinas com Visão Expandida de Falhas */}
      <section>
        <BobinaOverviewPanel
          records={displayedRecords}
          machines={machines}
          dwMap={dwMap}
          onDeleteRecord={onDeleteRecord}
          selectedBobinaFilter={selectedBobina}
          onFilterByBobina={onSelectBobina}
        />
      </section>

      {/* Nivel Operacional: Matriz Postos x Defeitos & Evolucao Diaria */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-6 w-full flex">
          <WasteMatrixTable records={displayedRecords} machines={machines} className="w-full" />
        </div>
        <div className="lg:col-span-6 w-full flex">
          <TimelineChart records={displayedRecords} className="w-full" />
        </div>
      </section>

      {/* Nivel Estrategico: Evolucao Temporal em Linha */}
      <section>
        <WasteTrendLineChart records={displayedRecords} />
      </section>

      {/* Rastreabilidade da Tecelagem: Ranking de Teares */}
      <section>
        <TearRankingChart
          wasteRecords={displayedRecords}
          dwMap={dwMap}
          dwSource={dwSource}
          dwMessage={dwMessage}
          onRefreshDw={async () => {
            await onRefreshDw();
          }}
        />
      </section>

      {/* Quadro de Acompanhamento em Tempo Real */}
      <section>
        <RealtimeFeedBoard
          records={displayedRecords}
          machines={machines}
          dwMap={dwMap}
          onDeleteRecord={onDeleteRecord}
          onFilterByBobina={onSelectBobina}
        />
      </section>
    </div>
  );
}
