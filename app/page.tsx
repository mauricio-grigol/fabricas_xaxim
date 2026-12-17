"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import dynamic from "next/dynamic";
import { Plus } from "lucide-react";
import { AppHeader } from "@/components/navigation/app-header";
import { SectorToolbar } from "@/components/dashboard/sectors/sector-toolbar";
import { TecelagemDashboardView } from "@/components/dashboard/sectors/tecelagem-dashboard-view";
import { CorteDashboardView } from "@/components/dashboard/sectors/corte-dashboard-view";
import { ExtrusaoDashboardView } from "@/components/dashboard/sectors/extrusao-dashboard-view";
import { ExpansionSectorDashboardView } from "@/components/dashboard/sectors/expansion-sector-view";
import { WasteEntryModal } from "@/components/waste/waste-entry-modal";
import { PowerBiModal } from "@/components/dashboard/powerbi-modal";
import { SupabaseConfigModal } from "@/components/waste/supabase-config-modal";
import { DEFAULT_MACHINES, WasteRecord, WasteType } from "@/types/waste";
import { DwBobinaTearRecord } from "@/types/dw";
import {
  FactoryId,
  OpBobinaCortada,
  OrdemProducao,
  SectorId,
} from "@/types/pcp";
import { getSectorById } from "@/lib/pcp/plant-hierarchy-catalog";
import {
  fetchWasteRecords,
  createWasteRecord,
  deleteWasteRecord,
} from "@/lib/supabase/waste-service";
import { fetchPcpState, subscribePcpChanges } from "@/lib/supabase/pcp-service";
import {
  fetchExtrusaoState,
  subscribeExtrusaoChanges,
} from "@/lib/supabase/extrusao-service";
import { resolveExtrusoraSpec } from "@/lib/pcp/extrusao-catalog";
import { ExtrusaoStateSnapshot } from "@/types/extrusao";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { normalizeManualBobinaInput } from "@/lib/utils";

const CampusFabricas3D = dynamic(
  () =>
    import("@/components/factory/campus-fabricas-3d").then(
      (mod) => mod.CampusFabricas3D
    ),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[100dvh] bg-[#dce6f2] text-slate-800 font-mono text-xs flex items-center justify-center">
        Carregando Complexo Industrial 3D (3 Fábricas)...
      </div>
    ),
  }
);

const SetorTecelagem3D = dynamic(
  () =>
    import("@/components/dashboard/sectors/setor-tecelagem-3d").then(
      (mod) => mod.SetorTecelagem3D
    ),
  {
    ssr: false,
    loading: () => (
      <div className="h-[540px] rounded-2xl bg-[#141b22] text-sky-300 font-mono text-xs flex items-center justify-center border border-slate-700">
        Carregando Galpão 3D da Tecelagem Big Bag...
      </div>
    ),
  }
);

const SetorCorte3D = dynamic(
  () =>
    import("@/components/terminal/setor-corte-3d").then(
      (mod) => mod.SetorCorte3D
    ),
  {
    ssr: false,
    loading: () => (
      <div className="h-[600px] rounded-2xl bg-[#141b22] text-sky-300 font-mono text-xs flex items-center justify-center border border-slate-700">
        Carregando Galpão 3D do Setor de Corte BB...
      </div>
    ),
  }
);

const SetorExtrusao3D = dynamic(
  () =>
    import("@/components/dashboard/sectors/setor-extrusao-3d").then(
      (mod) => mod.SetorExtrusao3D
    ),
  {
    ssr: false,
    loading: () => (
      <div className="h-[580px] rounded-2xl bg-[#111827] text-amber-300 font-mono text-xs flex items-center justify-center border border-slate-700">
        Carregando Linhas de Extrusão 3D...
      </div>
    ),
  }
);

const SetorExpansao3D = dynamic(
  () =>
    import("@/components/dashboard/sectors/setor-expansao-3d").then(
      (mod) => mod.SetorExpansao3D
    ),
  {
    ssr: false,
    loading: () => (
      <div className="h-[540px] rounded-2xl bg-[#111827] text-amber-300 font-mono text-xs flex items-center justify-center border border-slate-700">
        Carregando Estrutura 3D em Expansão...
      </div>
    ),
  }
);

export default function DashboardPage() {
  const [machines] = useState(DEFAULT_MACHINES);
  const [selectedFactoryId, setSelectedFactoryId] = useState<FactoryId | null>(null);
  const [selectedSectorId, setSelectedSectorId] = useState<SectorId | null>(null);
  const [sectorViewMode, setSectorViewMode] = useState<"3d" | "dashboard">("3d");
  const [selectedCorteMachine3d, setSelectedCorteMachine3d] = useState<string | null>("m1");
  const [selectedExtruder3d, setSelectedExtruder3d] = useState<number | null>(null);

  const [records, setRecords] = useState<WasteRecord[]>([]);
  const [pcpOps, setPcpOps] = useState<OrdemProducao[]>([]);
  const [pcpCuts, setPcpCuts] = useState<OpBobinaCortada[]>([]);
  const [pcpLocalWaste, setPcpLocalWaste] = useState<WasteRecord[]>([]);
  const [extrusaoState, setExtrusaoState] = useState<ExtrusaoStateSnapshot>({
    activeStoppages: [],
    stoppages: [],
    storageMode: "local_api",
  });

  const [selectedBobina, setSelectedBobina] = useState<string>("all");
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [isPowerBiModalOpen, setIsPowerBiModalOpen] = useState(false);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [isCloud, setIsCloud] = useState(false);
  const [dwMap, setDwMap] = useState<Map<string, DwBobinaTearRecord>>(new Map());
  const [dwSource, setDwSource] = useState<"direct_dw" | "supabase_cache" | "fallback_mock">(
    "fallback_mock"
  );
  const [dwMessage, setDwMessage] = useState<string>("");

  const lastBobinasHashRef = useRef<string>("");
  const isFetchingDwRef = useRef<boolean>(false);
  const lastDwFetchTimeRef = useRef<number>(0);

  // Restaura navegacao inicial via URL (?fabrica=f1&setor=tecelagem&visao=dashboard) sem recarregar pagina
  useEffect(() => {
    const syncTimer = setTimeout(() => {
      if (typeof window === "undefined") return;
      const params = new URLSearchParams(window.location.search);
      const sec = getSectorById(params.get("setor"));
      const visao = params.get("visao");
      const extParam = params.get("extrusora");

      if (sec) {
        setSelectedFactoryId(sec.factoryId);
        setSelectedSectorId(sec.id);
      } else {
        setSelectedFactoryId(null);
        setSelectedSectorId(null);
      }
      if (extParam) {
        setSelectedExtruder3d(resolveExtrusoraSpec(extParam).numero);
      }
      if (visao === "dashboard") {
        setSectorViewMode("dashboard");
      } else {
        setSectorViewMode("3d");
      }
    }, 0);
    return () => clearTimeout(syncTimer);
  }, []);

  const syncUrlParams = useCallback(
    (fab: FactoryId | null, sec: SectorId | null, mode?: "3d" | "dashboard") => {
      if (typeof window === "undefined") return;
      const params = new URLSearchParams();
      if (fab && sec) {
        params.set("fabrica", fab);
        params.set("setor", sec);
        if (mode === "dashboard") params.set("visao", "dashboard");
      }
      const qs = params.toString();
      const targetUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
      window.history.replaceState(null, "", targetUrl);
    },
    []
  );

  const navigateToCampus = useCallback(() => {
    setSelectedFactoryId(null);
    setSelectedSectorId(null);
    setSectorViewMode("3d");
    syncUrlParams(null, null, "3d");
  }, [syncUrlParams]);

  const navigateToSector = useCallback(
    (factoryId: FactoryId, sectorId: SectorId) => {
      setSelectedFactoryId(factoryId);
      setSelectedSectorId(sectorId);
      setSectorViewMode("3d");
      syncUrlParams(factoryId, sectorId, "3d");
    },
    [syncUrlParams]
  );

  const handleCampusFactorySelect = useCallback(
    (
      factoryId: FactoryId,
      initialSectorId: SectorId,
      initialExtruder?: number | null
    ) => {
      setSelectedExtruder3d(initialExtruder ?? null);
      navigateToSector(factoryId, initialSectorId);
    },
    [navigateToSector]
  );

  const handleSectorViewModeChange = useCallback(
    (nextMode: "3d" | "dashboard") => {
      setSectorViewMode(nextMode);
      syncUrlParams(selectedFactoryId, selectedSectorId, nextMode);
    },
    [selectedFactoryId, selectedSectorId, syncUrlParams]
  );

  const loadDwData = useCallback(async (currentRecords: WasteRecord[], force = false) => {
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

  const loadPcpData = useCallback(async () => {
    try {
      const snap = await fetchPcpState();
      setPcpOps(snap.ops);
      setPcpCuts(snap.bobinaCuts);
      setPcpLocalWaste(snap.localWasteRecords || []);
    } catch (err) {
      console.warn("Aviso ao carregar dados Corte BB na Home:", err);
    }
  }, []);

  const loadExtrusaoData = useCallback(async () => {
    try {
      const snap = await fetchExtrusaoState();
      setExtrusaoState(snap);
    } catch (err) {
      console.warn("Aviso ao carregar paradas da Extrusão na Home:", err);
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
    setIsCloud(isSupabaseConfigured());
    void loadDwData(data);
    void loadPcpData();
    void loadExtrusaoData();
  }, [loadDwData, loadPcpData, loadExtrusaoData]);

  useEffect(() => {
    const initTimer = setTimeout(() => {
      void loadData();
    }, 0);

    const handleLocalUpdate = () => {
      void loadData();
    };
    window.addEventListener("waste-records-updated", handleLocalUpdate);

    const unsubPcp = subscribePcpChanges(loadPcpData);
    const unsubExtrusao = subscribeExtrusaoChanges(loadExtrusaoData);

    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key === "residuo_bag_records_v1") {
        void loadData();
      }
    };
    window.addEventListener("storage", handleStorage);

    let channel: ReturnType<NonNullable<ReturnType<typeof getSupabaseClient>>["channel"]> | null =
      null;
    const client = getSupabaseClient();
    if (client && isSupabaseConfigured()) {
      channel = client
        .channel("realtime-waste-records")
        .on("postgres_changes", { event: "*", schema: "public", table: "waste_records" }, () => {
          void loadData();
        })
        .subscribe();
    }

    const interval = setInterval(() => {
      void loadData();
    }, 3000);

    return () => {
      clearTimeout(initTimer);
      unsubPcp();
      unsubExtrusao();
      window.removeEventListener("waste-records-updated", handleLocalUpdate);
      window.removeEventListener("storage", handleStorage);
      clearInterval(interval);
      if (client && channel) {
        client.removeChannel(channel);
      }
    };
  }, [loadData, loadPcpData, loadExtrusaoData]);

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

  const activeSectorSpec = getSectorById(selectedSectorId);

  return (
    <div className="min-h-screen flex flex-col justify-between">
      {/* HOME PRINCIPAL: CANVAS 3D EXPANDIDO DAS 3 FABRICAS E SEUS SETORES INTERNOS */}
      {(!selectedSectorId || !activeSectorSpec) && (
        <main className="w-full h-[100dvh]">
          <CampusFabricas3D onSelectFactory={handleCampusFactorySelect} />
        </main>
      )}

      {/* DENTRO DE UM SETOR: CABECALHO GLOBAL + SETOR 3D / DASHBOARD + RODAPE */}
      {selectedSectorId && activeSectorSpec && (
        <>
          <AppHeader
            isCloudConnected={isCloud}
            selectedFactoryId={selectedFactoryId}
            selectedSectorId={selectedSectorId}
            onNavigateCampus={navigateToCampus}
            onNavigateSector={navigateToSector}
            onOpenConfig={() => setIsConfigModalOpen(true)}
          />

          <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 flex-1">
            <div className="space-y-5">
              <SectorToolbar
                sector={activeSectorSpec}
                activeView={sectorViewMode}
                onChangeView={handleSectorViewModeChange}
                onBackToCampus={navigateToCampus}
                onOpenPowerBiModal={
                  selectedSectorId === "tecelagem" ? () => setIsPowerBiModalOpen(true) : undefined
                }
                onOpenEntryModal={
                  selectedSectorId === "tecelagem" ? () => setIsEntryModalOpen(true) : undefined
                }
              />

              {/* VISAO PRIMARIA: SETOR 3D (somente 1 cena WebGL ativa por vez) */}
              {sectorViewMode === "3d" && (
                <>
                  {selectedSectorId === "tecelagem" && (
                    <SetorTecelagem3D
                      records={records}
                      dwMap={dwMap}
                      onOpenDashboard={() => handleSectorViewModeChange("dashboard")}
                    />
                  )}

                  {selectedSectorId === "corte" && (
                    <div className="h-[600px] flex flex-col">
                      <SetorCorte3D
                        mode="supervisor"
                        ops={pcpOps}
                        bobinaCuts={pcpCuts}
                        selectedMachineId={selectedCorteMachine3d}
                        safetyCompletedMap={{}}
                        onSelectMachine={(id) => setSelectedCorteMachine3d(id || null)}
                        onConfirmMachine={() => {}}
                      />
                    </div>
                  )}

                  {selectedSectorId === "extrusao" && (
                    <SetorExtrusao3D
                      initialExtruder={selectedExtruder3d}
                      onOpenDashboard={() => handleSectorViewModeChange("dashboard")}
                    />
                  )}
                  {selectedSectorId !== "extrusao" &&
                    activeSectorSpec.status === "em_expansao" && (
                      <SetorExpansao3D
                        sector={activeSectorSpec}
                        onOpenDashboard={() => handleSectorViewModeChange("dashboard")}
                      />
                    )}
                </>
              )}

              {/* VISAO ANALITICA SOB DEMANDA: DASHBOARD (0% GPU) */}
              {sectorViewMode === "dashboard" && (
                <>
                  {selectedSectorId === "tecelagem" && (
                    <TecelagemDashboardView
                      records={records}
                      machines={machines}
                      dwMap={dwMap}
                      dwSource={dwSource}
                      dwMessage={dwMessage}
                      selectedBobina={selectedBobina}
                      onSelectBobina={setSelectedBobina}
                      onDeleteRecord={handleDeleteRecord}
                      onRefreshDw={() => loadDwData(records, true)}
                    />
                  )}

                  {selectedSectorId === "corte" && (
                    <CorteDashboardView
                      ops={pcpOps}
                      bobinaCuts={pcpCuts}
                      localWasteRecords={pcpLocalWaste}
                    />
                  )}

                  {selectedSectorId === "extrusao" && (
                    <ExtrusaoDashboardView
                      extrusaoState={extrusaoState}
                      onRefreshState={loadExtrusaoData}
                    />
                  )}

                  {selectedSectorId !== "extrusao" &&
                    activeSectorSpec.status === "em_expansao" && (
                      <ExpansionSectorDashboardView
                        sector={activeSectorSpec}
                        onBackToCampus={navigateToCampus}
                      />
                    )}
                </>
              )}
            </div>
          </main>

          {/* Floating Action Button (Mobile apenas na Tecelagem) */}
          {selectedSectorId === "tecelagem" && (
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
          )}

          {/* Rodape Institucional */}
          <footer className="border-t border-slate-200 py-5 text-center text-xs text-slate-500">
            <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2">
                <span className="font-semibold text-slate-700">Rafitec • Complexo Industrial</span>
                <span className="hidden sm:inline text-slate-300">•</span>
                <span>
                  Desenvolvido por <strong className="text-slate-900 font-black">Mauricio Grigol</strong>
                </span>
              </div>
              <div className="flex items-center gap-4 text-slate-500 font-medium">
                <a href="/legal/termos" className="hover:text-cyan-600 transition-colors">
                  Termos de Uso
                </a>
                <a href="/legal/privacidade" className="hover:text-cyan-600 transition-colors">
                  Privacidade LGPD
                </a>
              </div>
            </div>
          </footer>
        </>
      )}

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
