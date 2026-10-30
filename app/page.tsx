"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { Plus, QrCode, X, Tablet } from "lucide-react";
import { AppHeader } from "@/components/navigation/app-header";
import { KpiSummary } from "@/components/dashboard/kpi-summary";
import { BobinaOverviewPanel } from "@/components/dashboard/bobina-overview-panel";
import { WasteMatrixTable } from "@/components/dashboard/waste-matrix-table";
import { TimelineChart } from "@/components/dashboard/timeline-chart";
import { WasteTrendLineChart } from "@/components/dashboard/waste-trend-line-chart";
import { TearRankingChart } from "@/components/dashboard/tear-ranking-chart";
import { RealtimeFeedBoard } from "@/components/dashboard/realtime-feed-board";
import { WasteEntryModal } from "@/components/waste/waste-entry-modal";
import { PowerBiModal } from "@/components/dashboard/powerbi-modal";
import { SupabaseConfigModal } from "@/components/waste/supabase-config-modal";
import { DEFAULT_MACHINES, WasteRecord, WasteType } from "@/types/waste";
import { DwBobinaTearRecord } from "@/types/dw";
import { fetchWasteRecords, createWasteRecord, deleteWasteRecord } from "@/lib/supabase/waste-service";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { normalizeManualBobinaInput } from "@/lib/utils";

export default function DashboardPage() {
  const [machines] = useState(DEFAULT_MACHINES);
  const [records, setRecords] = useState<WasteRecord[]>([]);
  const [selectedBobina, setSelectedBobina] = useState<string>("all");
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [isPowerBiModalOpen, setIsPowerBiModalOpen] = useState(false);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [isCloud, setIsCloud] = useState(false);
  const [dwMap, setDwMap] = useState<Map<string, DwBobinaTearRecord>>(new Map());
  const [dwSource, setDwSource] = useState<"direct_dw" | "supabase_cache" | "fallback_mock">("fallback_mock");
  const [dwMessage, setDwMessage] = useState<string>("");

  const lastBobinasHashRef = useRef<string>("");
  const isFetchingDwRef = useRef<boolean>(false);
  const lastDwFetchTimeRef = useRef<number>(0);

  const loadDwData = useCallback(async (currentRecords: WasteRecord[], force = false) => {
    const bobinasList = Array.from(
      new Set(currentRecords.map((r) => r.bobinaNumero?.trim()).filter(Boolean))
    );
    const hash = bobinasList.sort().join("|");
    const now = Date.now();

    // Se o hash é idêntico, não foi forçado e faz menos de 25 segundos desde a última busca, evita chamada repetitiva
    if (!force && hash === lastBobinasHashRef.current && lastBobinasHashRef.current !== "" && now - lastDwFetchTimeRef.current < 25000) {
      return;
    }
    if (isFetchingDwRef.current) return;
    isFetchingDwRef.current = true;
    lastDwFetchTimeRef.current = now;

    try {
      const queryParam = bobinasList.slice(0, 150).join(",");
      const url = queryParam ? `/api/dw/teares?bobinas=${encodeURIComponent(queryParam)}` : "/api/dw/teares";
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
          setDwSource(json.source);
          setDwMessage(json.message);
          lastBobinasHashRef.current = hash;
        }
      }
    } catch (err) {
      console.warn("Falha ao carregar DW teares:", err);
    } finally {
      isFetchingDwRef.current = false;
    }
  }, []);

  const loadData = useCallback(async () => {
    const data = await fetchWasteRecords();
    setRecords(data);
    setIsCloud(isSupabaseConfigured());
    loadDwData(data);
  }, [loadDwData]);

  useEffect(() => {
    loadData();

    // 1. Escuta eventos customizados de atualização na mesma aba
    const handleLocalUpdate = () => {
      loadData();
    };
    window.addEventListener("waste-records-updated", handleLocalUpdate);

    // 2. Escuta eventos do localStorage entre abas e terminais no mesmo navegador
    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key === "residuo_bag_records_v1") {
        loadData();
      }
    };
    window.addEventListener("storage", handleStorage);

    // 3. Supabase Realtime: Sincronização instantânea na nuvem multi-dispositivos
    let channel: ReturnType<NonNullable<ReturnType<typeof getSupabaseClient>>["channel"]> | null = null;
    const client = getSupabaseClient();
    if (client && isSupabaseConfigured()) {
      channel = client
        .channel("realtime-waste-records")
        .on("postgres_changes", { event: "*", schema: "public", table: "waste_records" }, () => {
          loadData();
        })
        .subscribe();
    }

    // 4. Polling heartbeat periódico a cada 3 segundos como redundância garantida
    const interval = setInterval(() => {
      loadData();
    }, 3000);

    return () => {
      window.removeEventListener("waste-records-updated", handleLocalUpdate);
      window.removeEventListener("storage", handleStorage);
      clearInterval(interval);
      if (client && channel) {
        client.removeChannel(channel);
      }
    };
  }, [loadData]);

  const handleCreateRecord = async (data: {
    machineId: string;
    wasteType: WasteType;
    quantity: number;
    bobinaNumero: string;
    notes?: string;
  }) => {
    const created = await createWasteRecord(data);
    setRecords((prev) => [created, ...prev]);
  };

  const handleDeleteRecord = async (id: string) => {
    const success = await deleteWasteRecord(id);
    if (success) {
      setRecords((prev) => prev.filter((r) => r.id !== id));
    }
  };

  const distinctBobinas = Array.from(
    new Set(records.map((r) => r.bobinaNumero).filter(Boolean) as string[])
  ).sort();

  const displayedRecords =
    selectedBobina === "all"
      ? records
      : records.filter((r) => r.bobinaNumero === selectedBobina);

  return (
    <div className="min-h-screen flex flex-col justify-between">
      <AppHeader
        isCloudConnected={isCloud}
        onOpenConfig={() => setIsConfigModalOpen(true)}
        onOpenEntryModal={() => setIsEntryModalOpen(true)}
        onOpenPowerBiModal={() => setIsPowerBiModalOpen(true)}
      />

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5 flex-1">
        {/* Banner de Acesso Direto ao Modo Tablet em Linha de Producao */}
        <div className="bg-cyan-700 text-white px-4 py-2.5 rounded-2xl flex flex-wrap items-center justify-between gap-2 shadow-md border-2 border-cyan-800">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm font-black">
            <Tablet className="w-5 h-5 text-cyan-200 shrink-0" />
            <span>Usando o tablet na fábrica? Abra o Terminal de Apontamentos sem distrações.</span>
          </div>
          <Link
            href="/terminal"
            className="px-3.5 py-1.5 rounded-xl bg-white text-cyan-900 font-heading font-black text-xs shadow-sm hover:bg-cyan-50 transition-all cursor-pointer active:scale-95"
          >
            Abrir Modo Tablet
          </Link>
        </div>

        {/* Barra de Filtro Global de Bobina */}
        <section className="glow-card p-3.5 flex flex-wrap items-center justify-between gap-3 bg-white border-2 border-slate-300 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <QrCode className="w-4 h-4 text-cyan-700" />
            <span>Filtro Geral por Bobina:</span>
            <select
              value={selectedBobina}
              onChange={(e) => setSelectedBobina(e.target.value)}
              className="text-xs px-3 py-1.5 rounded-lg border-2 border-slate-300 bg-white text-slate-900 font-mono font-bold focus:outline-none focus:ring-1 focus:ring-cyan-500"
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
              onClick={() => setSelectedBobina("all")}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold bg-rose-50 text-rose-700 border-2 border-rose-300 hover:bg-rose-100 cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>Limpar Filtro ({selectedBobina})</span>
            </button>
          )}
        </section>

        {/* Totalizadores e KPIs Principais */}
        <section>
          <KpiSummary records={displayedRecords} isRealtimeActive={true} />
        </section>

        {/* Painel Executivo: Quantidade de Bobinas com Visão Expandida de Falhas */}
        <section>
          <BobinaOverviewPanel
            records={displayedRecords}
            machines={machines}
            dwMap={dwMap}
            onDeleteRecord={handleDeleteRecord}
            selectedBobinaFilter={selectedBobina}
            onFilterByBobina={(b) => setSelectedBobina(b)}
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

        {/* Nivel Estrategico: Evolucao Temporal em Linha (Diario, Mensal e Anual com Meta em 3 Defeitos) */}
        <section>
          <WasteTrendLineChart records={displayedRecords} />
        </section>

        {/* Rastreabilidade da Tecelagem: Ranking de Teares (Ordem Decrescente de Falhas) */}
        <section>
          <TearRankingChart
            wasteRecords={displayedRecords}
            dwMap={dwMap}
            dwSource={dwSource}
            dwMessage={dwMessage}
            onRefreshDw={() => loadDwData(records)}
          />
        </section>

        {/* Quadro de Acompanhamento em Tempo Real (Lançamento por Lançamento) */}
        <section>
          <RealtimeFeedBoard
            records={displayedRecords}
            machines={machines}
            dwMap={dwMap}
            onDeleteRecord={handleDeleteRecord}
            onFilterByBobina={(b) => setSelectedBobina(b)}
          />
        </section>
      </main>

      {/* Floating Action Button (Mobile) */}
      <div className="sm:hidden fixed bottom-6 right-6 z-40">
        <button
          type="button"
          onClick={() => setIsEntryModalOpen(true)}
          className="w-14 h-14 rounded-full bg-cyan-600 text-white shadow-xl shadow-cyan-500/30 flex items-center justify-center cursor-pointer active:scale-95"
          aria-label="Novo Apontamento"
        >
          <Plus className="w-6 h-6 stroke-[3]" />
        </button>
      </div>

      {/* Rodape Institucional com Assinatura */}
      <footer className="border-t border-slate-200 py-5 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2">
            <span className="font-semibold text-slate-700">ResíduoBag F1</span>
            <span className="hidden sm:inline text-slate-300">•</span>
            <span>Desenvolvido por <strong className="text-slate-900 font-black">Mauricio Grigol</strong></span>
          </div>
          <div className="flex items-center gap-4 text-slate-500 font-medium">
            <a href="/legal/termos" className="hover:text-cyan-600 transition-colors">Termos de Uso</a>
            <a href="/legal/privacidade" className="hover:text-cyan-600 transition-colors">Privacidade LGPD</a>
          </div>
        </div>
      </footer>

      {/* Modais Operacionais */}
      <WasteEntryModal
        isOpen={isEntryModalOpen}
        onClose={() => setIsEntryModalOpen(false)}
        machines={machines}
        onSubmit={handleCreateRecord}
      />
      <PowerBiModal
        isOpen={isPowerBiModalOpen}
        onClose={() => setIsPowerBiModalOpen(false)}
      />
      <SupabaseConfigModal
        isOpen={isConfigModalOpen}
        onClose={() => setIsConfigModalOpen(false)}
        isCloudConnected={isCloud}
      />
    </div>
  );
}
