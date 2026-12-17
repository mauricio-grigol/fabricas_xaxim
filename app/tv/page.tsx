"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import {
  Tv,
  Maximize2,
  Minimize2,
  ArrowLeft,
  Clock,
} from "lucide-react";
import { DEFAULT_MACHINES, WasteRecord } from "@/types/waste";
import { DwBobinaTearRecord } from "@/types/dw";
import { OpBobinaCortada, OrdemProducao } from "@/types/pcp";
import { fetchWasteRecords } from "@/lib/supabase/waste-service";
import { fetchPcpState, subscribePcpChanges } from "@/lib/supabase/pcp-service";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { cn, normalizeManualBobinaInput } from "@/lib/utils";
import { TvKpiBar } from "@/components/tv/tv-kpi-bar";
import { BobinaUnwindingAnimation } from "@/components/dashboard/bobina-unwinding-animation";
import { TvBobinaGrid } from "@/components/tv/tv-bobina-grid";
import { TvCorteView } from "@/components/tv/tv-corte-view";

type TvSectorMode = "tecelagem" | "corte" | "laminacao";
const STORAGE_TV_SECTOR_KEY = "f1_tv_sector_mode";

export default function TvModePage() {
  const [sectorMode, setSectorMode] = useState<TvSectorMode>("tecelagem");
  const [machines] = useState(DEFAULT_MACHINES);
  const [records, setRecords] = useState<WasteRecord[]>([]);
  const [dwMap, setDwMap] = useState<Map<string, DwBobinaTearRecord>>(new Map());
  const [pcpOps, setPcpOps] = useState<OrdemProducao[]>([]);
  const [pcpCuts, setPcpCuts] = useState<OpBobinaCortada[]>([]);
  const [pcpLocalWaste, setPcpLocalWaste] = useState<WasteRecord[]>([]);
  const [currentTime, setCurrentTime] = useState<string>("");
  const [currentDate, setCurrentDate] = useState<string>("");
  const [isFullscreen, setIsFullscreen] = useState(false);

  const lastBobinasHashRef = useRef<string>("");
  const isFetchingDwRef = useRef<boolean>(false);
  const lastDwFetchTimeRef = useRef<number>(0);

  // Trava rigorosa de tela sem qualquer barra de rolagem
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    const prevHeight = document.body.style.height;
    document.body.style.overflow = "hidden";
    document.body.style.height = "100%";
    document.documentElement.style.overflow = "hidden";
    document.documentElement.style.height = "100%";
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.height = prevHeight;
      document.documentElement.style.overflow = "";
      document.documentElement.style.height = "";
    };
  }, []);

  // Relógio digital em tempo real
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString("pt-BR", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
      setCurrentDate(
        now.toLocaleDateString("pt-BR", {
          weekday: "short",
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        })
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  // Monitoramento do estado de tela cheia nativa
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  // Carregamento de dados DW
  const loadDwData = useCallback(
    async (currentRecords: WasteRecord[], force = false) => {
      const bobinasList = Array.from(
        new Set(currentRecords.map((r) => r.bobinaNumero?.trim()).filter(Boolean))
      );
      const hash = bobinasList.sort().join("|");
      const now = Date.now();

      if (
        !force &&
        hash === lastBobinasHashRef.current &&
        lastBobinasHashRef.current !== "" &&
        now - lastDwFetchTimeRef.current < 25000
      ) {
        return;
      }
      if (isFetchingDwRef.current) return;
      isFetchingDwRef.current = true;
      lastDwFetchTimeRef.current = now;

      try {
        const queryParam = bobinasList.slice(0, 150).join(",");
        const url = queryParam
          ? `/api/dw/teares?bobinas=${encodeURIComponent(queryParam)}`
          : "/api/dw/teares";
        const res = await fetch(url);
        if (res.ok) {
          const json = await res.json();
          if (json.success && Array.isArray(json.records)) {
            const newMap = new Map<string, DwBobinaTearRecord>();
            for (const rec of json.records) {
              if (rec.numeroBobina) {
                newMap.set(rec.numeroBobina, rec);
                const clean = normalizeManualBobinaInput(rec.numeroBobina).normalized;
                if (clean) newMap.set(clean, rec);
              }
            }
            setDwMap(newMap);
            lastBobinasHashRef.current = hash;
          }
        }
      } catch (err) {
        console.warn("Falha ao carregar DW teares no Modo TV:", err);
      } finally {
        isFetchingDwRef.current = false;
      }
    },
    []
  );

  const loadPcpData = useCallback(async () => {
    try {
      const snap = await fetchPcpState();
      setPcpOps(snap.ops);
      setPcpCuts(snap.bobinaCuts);
      setPcpLocalWaste(snap.localWasteRecords || []);
    } catch (err) {
      console.warn("Falha ao carregar dados Corte BB no Modo TV:", err);
    }
  }, []);

  const loadData = useCallback(async () => {
    const data = await fetchWasteRecords();
    setRecords((prev) => {
      if (
        prev.length === data.length &&
        prev.length > 0 &&
        prev[0]?.id === data[0]?.id &&
        prev[0]?.createdAt === data[0]?.createdAt &&
        prev[prev.length - 1]?.id === data[data.length - 1]?.id &&
        prev[prev.length - 1]?.createdAt === data[data.length - 1]?.createdAt
      ) {
        return prev;
      }
      return data;
    });
    loadDwData(data);
    loadPcpData();
  }, [loadDwData, loadPcpData]);

  // Carrega setor salvo no navegador da TV (ou via ?setor=...)
  useEffect(() => {
    const timer = setTimeout(() => {
      const urlSetor =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("setor")
          : null;
      const candidate = urlSetor || localStorage.getItem(STORAGE_TV_SECTOR_KEY);
      if (
        candidate === "tecelagem" ||
        candidate === "corte" ||
        candidate === "laminacao"
      ) {
        setSectorMode(candidate);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const handleChangeSector = (mode: TvSectorMode) => {
    setSectorMode(mode);
    localStorage.setItem(STORAGE_TV_SECTOR_KEY, mode);
  };

  // Sincronização em tempo real multi-dispositivos
  useEffect(() => {
    const initTimer = setTimeout(() => {
      void loadData();
    }, 0);

    const unsubPcp = subscribePcpChanges(loadPcpData);
    const handleLocalUpdate = () => loadData();
    window.addEventListener("waste-records-updated", handleLocalUpdate);

    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key === "residuo_bag_records_v1") {
        loadData();
      }
    };
    window.addEventListener("storage", handleStorage);

    let channel: ReturnType<NonNullable<ReturnType<typeof getSupabaseClient>>["channel"]> | null =
      null;
    const client = getSupabaseClient();
    if (client && isSupabaseConfigured()) {
      channel = client
        .channel("realtime-tv-records")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "waste_records" },
          () => {
            loadData();
          }
        )
        .subscribe();
    }

    const interval = setInterval(() => {
      loadData();
    }, 3000);

    return () => {
      clearTimeout(initTimer);
      unsubPcp();
      window.removeEventListener("waste-records-updated", handleLocalUpdate);
      window.removeEventListener("storage", handleStorage);
      clearInterval(interval);
      if (client && channel) {
        client.removeChannel(channel);
      }
    };
  }, [loadData, loadPcpData]);

  return (
    <div className="fixed inset-0 w-full h-full overflow-hidden flex flex-col p-2 sm:p-2.5 gap-2 select-none bg-slate-100/95 text-slate-950 font-sans">
      {/* 1. Barra Superior Compacta do Modo TV */}
      <header className="chrome-card bg-white px-3 py-1.5 flex items-center justify-between gap-2 shrink-0 border border-slate-200 shadow-xs">
        {/* Esquerda: Identificação do Modo TV + Relógio */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-xl glossy-pill-navy flex items-center justify-center text-white shadow-xs shrink-0">
            <Tv className="w-4 h-4 text-sky-400 stroke-[2.5]" />
          </div>

          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-heading font-black text-xs sm:text-sm text-slate-950 leading-none">
                Rafitec
              </span>
              <span className="glossy-pill glossy-pill-white px-2 py-0.5 text-[9px] font-mono font-black border border-slate-300">
                MODO TV
              </span>
            </div>
            <div className="flex items-center gap-2 text-[10px] font-bold text-slate-600 mt-0.5">
              <span>
                {sectorMode === "tecelagem"
                  ? "Fábrica 1 • Tecelagem Big Bag"
                  : sectorMode === "corte"
                  ? "Fábrica 2 • Corte BB (CB-01..03 Ao Vivo)"
                  : "Fábrica 2 • Laminação (Vaga em Expansão)"}
              </span>
            </div>
          </div>
        </div>

        {/* Centro: Seletor de Setor + Relógio Fabril */}
        <div className="flex items-center gap-2 flex-wrap justify-center">
          <div className="flex items-center gap-1 p-1 rounded-full bg-slate-100 border border-slate-200 shadow-inner">
            <button
              type="button"
              onClick={() => handleChangeSector("tecelagem")}
              className={cn(
                "glossy-pill px-3 py-1 text-[11px] font-black cursor-pointer",
                sectorMode === "tecelagem"
                  ? "glossy-pill-blue text-white"
                  : "bg-transparent text-slate-700 hover:text-slate-950"
              )}
            >
              Tecelagem Big Bag
            </button>
            <button
              type="button"
              onClick={() => handleChangeSector("corte")}
              className={cn(
                "glossy-pill px-3 py-1 text-[11px] font-black cursor-pointer",
                sectorMode === "corte"
                  ? "glossy-pill-blue text-white"
                  : "bg-transparent text-slate-700 hover:text-slate-950"
              )}
            >
              Corte BB
            </button>
            <button
              type="button"
              onClick={() => handleChangeSector("laminacao")}
              className={cn(
                "glossy-pill px-3 py-1 text-[11px] font-black cursor-pointer",
                sectorMode === "laminacao"
                  ? "glossy-pill-blue text-white"
                  : "bg-transparent text-slate-700 hover:text-slate-950"
              )}
            >
              Laminação (Expansão)
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-2 px-3 py-1 rounded-full bg-slate-50 border border-slate-200 font-mono shadow-2xs">
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-xs font-black text-slate-900 tracking-wider">
              {currentTime}
            </span>
            <span className="text-slate-300">•</span>
            <span className="text-[10px] font-bold text-slate-600 uppercase">
              {currentDate}
            </span>
          </div>
        </div>

        {/* Direita: Status Tempo Real + Botão Tela Cheia + Voltar */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300 text-[10px] font-black">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>AO VIVO</span>
          </div>

          {/* Botão Alternar Tela Cheia */}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="glossy-pill glossy-pill-white px-2.5 py-1 text-slate-900 text-xs font-black gap-1 cursor-pointer border border-slate-300 shadow-xs"
            title={isFullscreen ? "Sair da Tela Cheia" : "Expandir em Tela Cheia"}
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5 text-slate-700" />
                <span className="hidden xl:inline">Restaurar</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5 text-slate-700" />
                <span className="hidden xl:inline">Tela Cheia</span>
              </>
            )}
          </button>

          {/* Botão Sair do Modo TV / Voltar ao Painel Geral */}
          <Link
            href="/"
            className="glossy-pill glossy-pill-blue px-3 py-1 text-white text-xs font-black gap-1 cursor-pointer shadow-xs"
            title="Voltar ao Painel Completo"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Painel</span>
          </Link>
        </div>
      </header>

      {sectorMode === "tecelagem" ? (
        <>
          {/* 2. Cards com Indicadores (KPIs do Dia, Mês, Turnos e Médias) */}
          <section className="shrink-0">
            <TvKpiBar records={records} />
          </section>

          {/* 3. Animação Mecânica de Desbobinamento com Indicador "1 falha a cada X metros" */}
          <section className="shrink-0">
            <BobinaUnwindingAnimation records={records} dwMap={dwMap} isTvMode={true} />
          </section>

          {/* 4. Gestão e Desempenho por Bobina: Limitado aos Últimos 10 Lançamentos em Grade Sem Rolagem */}
          <main className="flex-1 min-h-0 flex flex-col">
            <TvBobinaGrid records={records} machines={machines} dwMap={dwMap} />
          </main>
        </>
      ) : sectorMode === "corte" ? (
        <TvCorteView ops={pcpOps} bobinaCuts={pcpCuts} wasteRecords={pcpLocalWaste} />
      ) : (
        <main className="flex-1 min-h-0 flex items-center justify-center">
          <div className="chrome-card bg-white p-8 sm:p-10 max-w-2xl w-full border-2 border-dashed border-violet-300 text-center space-y-3">
            <span className="inline-block px-3 py-1 rounded-full bg-violet-100 border border-violet-300 text-violet-950 text-xs font-black uppercase tracking-wider">
              Setor em Expansão • Vaga Reservada (Fábrica 2)
            </span>
            <h2 className="font-heading font-black text-2xl sm:text-3xl text-slate-950">
              Modo TV — Setor de Laminação
            </h2>
            <p className="text-sm font-bold text-slate-600">
              Tela reservada para acompanhamento em tempo real das Laminadoras (consumo de bobinas cruas do DW vs. filme PP/PE, gramatura e perdas).
            </p>
          </div>
        </main>
      )}

      {/* 5. Rodapé Sutil do Modo TV */}
      <footer className="shrink-0 px-2 flex items-center justify-between text-[9px] font-bold text-slate-500">
        <div className="flex items-center gap-1.5">
          <span>Rafitec</span>
          <span>•</span>
          <span>Painel TV Chão de Fábrica</span>
          <span>•</span>
          <span>Atualização instantânea via Supabase Realtime</span>
        </div>
        <div>
          <span>Desenvolvido por <strong className="text-slate-800 font-black">Mauricio Grigol</strong></span>
        </div>
      </footer>
    </div>
  );
}
