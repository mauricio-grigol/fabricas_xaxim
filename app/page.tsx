"use client";

import React, { useState, useEffect, useCallback } from "react";
import { AppHeader } from "@/components/navigation/app-header";
import { KpiSummary } from "@/components/dashboard/kpi-summary";
import { AnalyticsCharts } from "@/components/dashboard/analytics-charts";
import { WasteHistoryTable } from "@/components/dashboard/waste-history-table";
import { MachineSelector } from "@/components/waste/machine-selector";
import { WasteEntryForm } from "@/components/waste/waste-entry-form";
import { SupabaseConfigModal } from "@/components/waste/supabase-config-modal";
import { DEFAULT_MACHINES, WasteRecord, WasteType } from "@/types/waste";
import {
  fetchWasteRecords,
  createWasteRecord,
  deleteWasteRecord,
} from "@/lib/supabase/waste-service";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";

export default function DashboardPage() {
  const [machines] = useState(DEFAULT_MACHINES);
  const [selectedMachineId, setSelectedMachineId] = useState<string>("m1");
  const [records, setRecords] = useState<WasteRecord[]>([]);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [isCloud, setIsCloud] = useState(false);

  const loadData = useCallback(async () => {
    const data = await fetchWasteRecords();
    setRecords(data);
    setIsCloud(isSupabaseConfigured());
  }, []);

  useEffect(() => {
    loadData();

    // Supabase Realtime Subscription se conectado
    const client = getSupabaseClient();
    if (client && isSupabaseConfigured()) {
      const channel = client
        .channel("realtime-waste-records")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "waste_records" },
          () => {
            loadData();
          }
        )
        .subscribe();

      return () => {
        client.removeChannel(channel);
      };
    }
  }, [loadData]);

  const selectedMachine =
    machines.find((m) => m.id === selectedMachineId) || machines[0];

  const handleCreateRecord = async (data: {
    machineId: string;
    wasteType: WasteType;
    quantity: number;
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

  return (
    <div className="min-h-screen flex flex-col justify-between">
      <AppHeader
        isCloudConnected={isCloud}
        onOpenConfig={() => setIsConfigModalOpen(true)}
      />

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8 flex-1">
        {/* Seletor Rapido de Maquina */}
        <section className="glow-card p-4 sm:p-5">
          <MachineSelector
            machines={machines}
            selectedMachineId={selectedMachineId}
            onSelectMachine={setSelectedMachineId}
          />
        </section>

        {/* Totalizadores e KPIs Operacionais */}
        <section>
          <KpiSummary records={records} isRealtimeActive={true} />
        </section>

        {/* Grade de Entrada e Analise */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 w-full">
            <WasteEntryForm
              selectedMachine={selectedMachine}
              onSubmit={handleCreateRecord}
            />
          </div>
          <div className="lg:col-span-7 w-full">
            <AnalyticsCharts records={records} machines={machines} />
          </div>
        </section>

        {/* Tabela de Historico em Tempo Real */}
        <section>
          <WasteHistoryTable
            records={records}
            machines={machines}
            onDeleteRecord={handleDeleteRecord}
          />
        </section>
      </main>

      {/* Rodape Institucional */}
      <footer className="border-t border-slate-200/80 dark:border-slate-800/80 py-6 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span>ResíduoBag F1 • Sistema de Controle Industrial de Perdas</span>
          <div className="flex items-center gap-4">
            <a href="/legal/termos" className="hover:text-cyan-600 transition-colors">
              Termos de Uso
            </a>
            <a href="/legal/privacidade" className="hover:text-cyan-600 transition-colors">
              Política de Privacidade (LGPD)
            </a>
          </div>
        </div>
      </footer>

      <SupabaseConfigModal
        isOpen={isConfigModalOpen}
        onClose={() => setIsConfigModalOpen(false)}
        isCloudConnected={isCloud}
      />
    </div>
  );
}
