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
        "chrome-card p-5 sm:p-6 space-y-5",
        className
      )}
    >
      {/* Header do Grafico de Ranking */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-b from-rose-500 to-rose-600 text-white flex items-center justify-center shadow-md shadow-rose-500/25 border border-rose-400/50">
              <Trophy className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h3 className="font-heading font-black text-base sm:text-lg text-slate-950">
                Ranking de Teares por Incidência de Falhas
              </h3>
              <p className="text-xs text-slate-600 font-bold">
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
              "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black border shadow-xs",
              dwSource === "direct_dw"
                ? "bg-emerald-50 text-emerald-950 border-emerald-300"
                : dwSource === "supabase_cache"
                ? "bg-sky-50 text-sky-950 border-sky-300"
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
              className="glossy-pill glossy-pill-white p-2 cursor-pointer disabled:opacity-50"
              title="Recarregar dados do DW"
            >
              <RefreshCw className={cn("w-4 h-4", isRefreshing && "animate-spin")} />
            </button>
          )}

          {/* Seletor de Top Teares */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-full border border-slate-300">
            {[5, 10, 0].map((lim) => (
              <button
                key={lim}
                type="button"
                onClick={() => setTopLimit(lim)}
                className={cn(
                  "px-3 py-1 text-xs font-black rounded-full transition-all cursor-pointer",
                  topLimit === lim
                    ? "glossy-pill glossy-pill-navy text-white text-[11px]"
                    : "text-slate-700 hover:text-slate-950 text-[11px]"
                )}
              >
                {lim === 0 ? "Todos" : `Top ${lim}`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Barra de Filtros de Falha */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-black uppercase text-slate-700 mr-1 flex items-center gap-1">
          <Filter className="w-3.5 h-3.5 text-slate-800" />
          <span>Falha:</span>
        </span>

        <button
          type="button"
          onClick={() => setSelectedType("all")}
          className={cn(
            "glossy-pill text-xs px-3.5 py-1.5 cursor-pointer",
            selectedType === "all"
              ? "glossy-pill-navy text-white"
              : "glossy-pill-white text-slate-900"
          )}
        >
          Todas as Falhas
        </button>

        <button
          type="button"
          onClick={() => setSelectedType("falha_tecelagem")}
          className={cn(
            "glossy-pill text-xs px-3.5 py-1.5 cursor-pointer flex items-center gap-1.5",
            selectedType === "falha_tecelagem"
              ? "glossy-pill-red text-white"
              : "glossy-pill-white text-rose-800 border-rose-300"
          )}
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>Falha Tecelagem</span>
        </button>

        <button
          type="button"
          onClick={() => setSelectedType("falha_corte")}
          className={cn(
            "glossy-pill text-xs px-3.5 py-1.5 cursor-pointer flex items-center gap-1.5",
            selectedType === "falha_corte"
              ? "glossy-pill-amber text-slate-950 font-black"
              : "glossy-pill-white text-amber-900 border-amber-300"
          )}
        >
          <Scissors className="w-3.5 h-3.5" />
          <span>Falha Corte</span>
        </button>

        <button
          type="button"
          onClick={() => setSelectedType("emenda")}
          className={cn(
            "glossy-pill text-xs px-3.5 py-1.5 cursor-pointer flex items-center gap-1.5",
            selectedType === "emenda"
              ? "glossy-pill-blue text-white"
              : "glossy-pill-white text-sky-900 border-sky-300"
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
            const barGradient = isTop3
              ? "bg-gradient-to-r from-rose-500 to-rose-600 shadow-xs shadow-rose-500/20"
              : index < 6
              ? "bg-gradient-to-r from-amber-500 to-amber-600 shadow-xs shadow-amber-500/20"
              : "bg-gradient-to-r from-sky-500 to-sky-600 shadow-xs shadow-sky-500/20";

            return (
              <div
                key={item.tear}
                className="group p-3 sm:p-3.5 rounded-2xl border border-slate-200/90 bg-white hover:border-slate-300 transition-all shadow-xs space-y-2.5"
              >
                {/* Linha Superior: Nome do Tear, Posicao e Metricas */}
                <div className="flex items-center justify-between text-xs gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={cn(
                        "w-6 h-6 rounded-full flex items-center justify-center font-mono font-black text-xs shadow-xs",
                        index === 0
                          ? "glossy-pill glossy-pill-red text-white text-[11px]"
                          : index === 1
                          ? "glossy-pill glossy-pill-amber text-slate-950 font-black text-[11px]"
                          : index === 2
                          ? "glossy-pill glossy-pill-blue text-white text-[11px]"
                          : "glossy-pill glossy-pill-white text-slate-800 text-[11px]"
                      )}
                    >
                      {index + 1}º
                    </span>
                    <span className="font-heading font-black text-slate-950 text-sm sm:text-base">
                      {item.tear}
                    </span>
                    <span className="text-[11px] font-extrabold text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-full border border-slate-200">
                      {item.bobinasAfetadas} bobina(s)
                    </span>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                    <span className="text-[11px] font-bold text-slate-600 hidden md:inline">
                      Média:{" "}
                      <strong className="text-slate-950 font-mono font-black">
                        {item.mediaPorBobina}
                      </strong>{" "}
                      pç/bobina
                    </span>
                    <div className="font-mono font-black text-xs sm:text-sm text-slate-950 bg-slate-50 px-2.5 py-1 rounded-xl border border-slate-300 shadow-inner">
                      {currentVal} <span className="text-[10px] text-slate-600 font-sans">peças</span>
                    </div>
                  </div>
                </div>

                {/* Barra Horizontal Proporcional */}
                <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden border border-slate-200 shadow-inner">
                  <div
                    className={cn("h-full rounded-full transition-all duration-500", barGradient)}
                    style={{ width: `${percent}%` }}
                  />
                </div>

                {/* Sub-indicadores de Falhas detalhadas */}
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[10px] font-bold pt-0.5">
                  <span className="text-rose-950 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full">
                    Tecelagem: <strong>{item.falhasTecelagem}</strong>
                  </span>
                  <span className="text-amber-950 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
                    Corte: <strong>{item.falhasCorte}</strong>
                  </span>
                  <span className="text-sky-950 bg-sky-50 border border-sky-200 px-2.5 py-0.5 rounded-full">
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
