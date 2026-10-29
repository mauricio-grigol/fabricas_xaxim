"use client";

import React, { useState, useMemo } from "react";
import {
  Trophy,
  Filter,
  Layers,
  Scissors,
  ShieldAlert,
  Database,
  RefreshCw,
  Info,
  SlidersHorizontal,
} from "lucide-react";
import { WasteRecord, WasteType, WASTE_TYPES } from "@/types/waste";
import { DwBobinaTearRecord, TearRankingItem } from "@/types/dw";
import { cn, normalizeManualBobinaInput } from "@/lib/utils";

interface TearRankingChartProps {
  wasteRecords: WasteRecord[];
  dwMap: Map<string, DwBobinaTearRecord>;
  dwSource?: "direct_dw" | "supabase_cache" | "fallback_mock";
  dwMessage?: string;
  onRefreshDw?: () => Promise<void>;
  className?: string;
}

export function TearRankingChart({
  wasteRecords,
  dwMap,
  dwSource = "fallback_mock",
  dwMessage,
  onRefreshDw,
  className,
}: TearRankingChartProps) {
  const [selectedType, setSelectedType] = useState<WasteType | "all">("all");
  const [topLimit, setTopLimit] = useState<number>(10);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Calcula agregacao de perdas por tear cruzando com as bobinas
  const rankingData = useMemo(() => {
    const statsByTear = new Map<
      string,
      {
        tear: string;
        falhasTecelagem: number;
        falhasCorte: number;
        falhasEmenda: number;
        totalFalhas: number;
        bobinasSet: Set<string>;
      }
    >();

    for (const record of wasteRecords) {
      if (!record.bobinaNumero) continue;

      const cleanBobina = record.bobinaNumero.trim();
      const normalizedBobina = normalizeManualBobinaInput(cleanBobina).normalized;
      const dwInfo = dwMap.get(cleanBobina) || (normalizedBobina ? dwMap.get(normalizedBobina) : undefined);
      const tearName = dwInfo?.codigoTear || "Tear Nao Identificado";

      let entry = statsByTear.get(tearName);
      if (!entry) {
        entry = {
          tear: tearName,
          falhasTecelagem: 0,
          falhasCorte: 0,
          falhasEmenda: 0,
          totalFalhas: 0,
          bobinasSet: new Set<string>(),
        };
        statsByTear.set(tearName, entry);
      }

      entry.bobinasSet.add(cleanBobina);
      entry.totalFalhas += record.quantity;

      if (record.wasteType === "falha_tecelagem") {
        entry.falhasTecelagem += record.quantity;
      } else if (record.wasteType === "falha_corte") {
        entry.falhasCorte += record.quantity;
      } else if (record.wasteType === "emenda") {
        entry.falhasEmenda += record.quantity;
      }
    }

    const items: TearRankingItem[] = Array.from(statsByTear.values()).map((e) => {
      const bobinasCount = Math.max(1, e.bobinasSet.size);
      return {
        tear: e.tear,
        totalFalhas: e.totalFalhas,
        falhasTecelagem: e.falhasTecelagem,
        falhasCorte: e.falhasCorte,
        falhasEmenda: e.falhasEmenda,
        bobinasAfetadas: e.bobinasSet.size,
        mediaPorBobina: Number((e.totalFalhas / bobinasCount).toFixed(2)),
      };
    });

    // Ordenacao estritamente decrescente baseada no filtro selecionado
    items.sort((a, b) => {
      if (selectedType === "falha_tecelagem") {
        return b.falhasTecelagem - a.falhasTecelagem;
      }
      if (selectedType === "falha_corte") {
        return b.falhasCorte - a.falhasCorte;
      }
      if (selectedType === "emenda") {
        return b.falhasEmenda - a.falhasEmenda;
      }
      return b.totalFalhas - a.totalFalhas;
    });

    return items;
  }, [wasteRecords, dwMap, selectedType]);

  const displayedRanking = useMemo(() => {
    if (topLimit <= 0) return rankingData;
    return rankingData.slice(0, topLimit);
  }, [rankingData, topLimit]);

  const maxVal = useMemo(() => {
    if (displayedRanking.length === 0) return 1;
    return Math.max(
      1,
      ...displayedRanking.map((item) => {
        if (selectedType === "falha_tecelagem") return item.falhasTecelagem;
        if (selectedType === "falha_corte") return item.falhasCorte;
        if (selectedType === "emenda") return item.falhasEmenda;
        return item.totalFalhas;
      })
    );
  }, [displayedRanking, selectedType]);

  const handleRefresh = async () => {
    if (!onRefreshDw || isRefreshing) return;
    try {
      setIsRefreshing(true);
      await onRefreshDw();
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div
      className={cn(
        "glow-card p-5 sm:p-6 bg-white border-2 border-slate-300 rounded-2xl shadow-sm space-y-5",
        className
      )}
    >
      {/* Header do Grafico de Ranking */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b-2 border-slate-200">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-rose-100 text-rose-800 border-2 border-rose-300">
              <Trophy className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h3 className="font-heading font-black text-base sm:text-lg text-slate-950">
                Ranking de Teares por Incidência de Falhas
              </h3>
              <p className="text-xs text-slate-700 font-bold">
                Ordem decrescente de perdas geradas na Tecelagem por tear de origem (Rastreabilidade DW)
              </p>
            </div>
          </div>
        </div>

        {/* Status do DW e Controles */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Badge da Origem dos Dados */}
          <div
            className={cn(
              "flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-black border-2",
              dwSource === "direct_dw"
                ? "bg-emerald-50 text-emerald-900 border-emerald-300"
                : dwSource === "supabase_cache"
                ? "bg-cyan-50 text-cyan-950 border-cyan-300"
                : "bg-amber-50 text-amber-950 border-amber-300"
            )}
            title={dwMessage}
          >
            <Database className="w-3.5 h-3.5 shrink-0" />
            <span>
              {dwSource === "direct_dw"
                ? "DW Conectado (10.127.152.32)"
                : dwSource === "supabase_cache"
                ? "Espelho DW (Supabase)"
                : "DW Simulado"}
            </span>
          </div>

          {onRefreshDw && (
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="p-1.5 rounded-xl border-2 border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 hover:text-slate-950 cursor-pointer disabled:opacity-50 transition-colors"
              title="Recarregar dados do DW"
            >
              <RefreshCw className={cn("w-4 h-4", isRefreshing && "animate-spin")} />
            </button>
          )}

          {/* Seletor de Top Teares */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-300">
            {[5, 10, 0].map((lim) => (
              <button
                key={lim}
                type="button"
                onClick={() => setTopLimit(lim)}
                className={cn(
                  "px-2 py-0.5 text-xs font-black rounded-lg transition-all cursor-pointer",
                  topLimit === lim
                    ? "bg-white text-slate-950 shadow-sm border border-slate-300"
                    : "text-slate-600 hover:text-slate-950"
                )}
              >
                {lim === 0 ? "Todos" : `Top ${lim}`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Barra de Filtros de Falha */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-black uppercase text-slate-600 mr-1 flex items-center gap-1">
          <Filter className="w-3.5 h-3.5 text-slate-700" />
          <span>Falha:</span>
        </span>

        <button
          type="button"
          onClick={() => setSelectedType("all")}
          className={cn(
            "px-3 py-1 rounded-xl text-xs font-black border-2 transition-all cursor-pointer",
            selectedType === "all"
              ? "bg-slate-900 text-white border-slate-900 shadow-sm"
              : "bg-white text-slate-800 border-slate-300 hover:border-slate-400"
          )}
        >
          Todas as Falhas
        </button>

        <button
          type="button"
          onClick={() => setSelectedType("falha_tecelagem")}
          className={cn(
            "px-3 py-1 rounded-xl text-xs font-black border-2 transition-all cursor-pointer flex items-center gap-1.5",
            selectedType === "falha_tecelagem"
              ? "bg-rose-600 text-white border-rose-700 shadow-sm"
              : "bg-white text-rose-800 border-rose-300 hover:border-rose-400"
          )}
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>Falha Tecelagem</span>
        </button>

        <button
          type="button"
          onClick={() => setSelectedType("falha_corte")}
          className={cn(
            "px-3 py-1 rounded-xl text-xs font-black border-2 transition-all cursor-pointer flex items-center gap-1.5",
            selectedType === "falha_corte"
              ? "bg-amber-600 text-white border-amber-700 shadow-sm"
              : "bg-white text-amber-900 border-amber-300 hover:border-amber-400"
          )}
        >
          <Scissors className="w-3.5 h-3.5" />
          <span>Falha Corte</span>
        </button>

        <button
          type="button"
          onClick={() => setSelectedType("emenda")}
          className={cn(
            "px-3 py-1 rounded-xl text-xs font-black border-2 transition-all cursor-pointer flex items-center gap-1.5",
            selectedType === "emenda"
              ? "bg-violet-600 text-white border-violet-700 shadow-sm"
              : "bg-white text-violet-900 border-violet-300 hover:border-violet-400"
          )}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Emendas</span>
        </button>
      </div>

      {/* Lista de Barras Decrescentes do Ranking */}
      {displayedRanking.length === 0 ? (
        <div className="p-8 text-center bg-slate-50 border-2 border-dashed border-slate-300 rounded-2xl space-y-2">
          <Info className="w-6 h-6 text-slate-400 mx-auto" />
          <p className="text-xs font-black text-slate-800">
            Nenhum apontamento com vínculo de tear registrado no período selecionado.
          </p>
        </div>
      ) : (
        <div className="space-y-3 pt-1">
          {displayedRanking.map((item, index) => {
            const currentVal =
              selectedType === "falha_tecelagem"
                ? item.falhasTecelagem
                : selectedType === "falha_corte"
                ? item.falhasCorte
                : selectedType === "emenda"
                ? item.falhasEmenda
                : item.totalFalhas;

            const percent = Math.min(100, Math.max(6, Math.round((currentVal / maxVal) * 100)));

            // Gradiente e cores de alerta (Top 3 ganham destaque)
            const isTop3 = index < 3;
            const barColor = isTop3
              ? "bg-rose-500 border-rose-600"
              : index < 6
              ? "bg-amber-500 border-amber-600"
              : "bg-cyan-600 border-cyan-700";

            return (
              <div
                key={item.tear}
                className="group p-3 rounded-xl border-2 border-slate-200 bg-slate-50/60 hover:bg-slate-50 hover:border-slate-300 transition-all space-y-2"
              >
                {/* Linha Superior: Nome do Tear, Posicao e Metricas */}
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "w-6 h-6 rounded-lg flex items-center justify-center font-mono font-black text-xs border",
                        index === 0
                          ? "bg-rose-600 text-white border-rose-700 shadow-sm"
                          : index === 1
                          ? "bg-rose-500 text-white border-rose-600"
                          : index === 2
                          ? "bg-rose-400 text-white border-rose-500"
                          : "bg-slate-200 text-slate-800 border-slate-300"
                      )}
                    >
                      {index + 1}º
                    </span>
                    <span className="font-heading font-black text-slate-950 text-sm">
                      {item.tear}
                    </span>
                    <span className="text-[11px] font-bold text-slate-600 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                      {item.bobinasAfetadas} bobina(s)
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-[11px] font-bold text-slate-600 hidden sm:inline">
                      Média:{" "}
                      <strong className="text-slate-900 font-mono font-black">
                        {item.mediaPorBobina}
                      </strong>{" "}
                      pç/bobina
                    </span>
                    <div className="font-mono font-black text-sm text-slate-950 bg-white px-2.5 py-1 rounded-lg border-2 border-slate-300 shadow-sm">
                      {currentVal} <span className="text-[10px] text-slate-600 font-sans">peças</span>
                    </div>
                  </div>
                </div>

                {/* Barra Horizontal Proporcional */}
                <div className="w-full bg-slate-200 h-3 rounded-full overflow-hidden border border-slate-300/80">
                  <div
                    className={cn("h-full rounded-full transition-all duration-500", barColor)}
                    style={{ width: `${percent}%` }}
                  />
                </div>

                {/* Sub-indicadores de Falhas detalhadas */}
                <div className="flex items-center gap-2 text-[10px] font-bold pt-0.5">
                  <span className="text-rose-950 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md">
                    Tecelagem: <strong>{item.falhasTecelagem}</strong>
                  </span>
                  <span className="text-amber-950 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                    Corte: <strong>{item.falhasCorte}</strong>
                  </span>
                  <span className="text-violet-950 bg-violet-50 border border-violet-200 px-2 py-0.5 rounded-md">
                    Emenda: <strong>{item.falhasEmenda}</strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
