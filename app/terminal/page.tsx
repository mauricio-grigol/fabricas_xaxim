"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { ArrowLeft, Cpu, QrCode, RefreshCw, CheckCircle2, ShieldAlert, Scissors, Layers } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { BarcodeScannerModal } from "@/components/terminal/barcode-scanner-modal";
import { CalculatorCounterCard } from "@/components/terminal/calculator-counter-card";
import { DEFAULT_MACHINES, WasteType } from "@/types/waste";
import { fetchWasteRecords, createWasteRecord, decrementLastWasteRecord } from "@/lib/supabase/waste-service";
import { cn } from "@/lib/utils";

const STORAGE_MACHINE_KEY = "f1_tablet_machine_id";
const STORAGE_BOBINA_KEY = "f1_tablet_active_bobina";

export default function TabletTerminalPage() {
  const [selectedMachineId, setSelectedMachineId] = useState<string>("m1");
  const [activeBobina, setActiveBobina] = useState<string>("");
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [counts, setCounts] = useState<Record<WasteType, number>>({
    falha_tecelagem: 0,
    falha_corte: 0,
    emenda: 0,
  });

  const loadSessionCounts = useCallback(async (machineId: string, bobina: string) => {
    const all = await fetchWasteRecords();
    const filtered = all.filter((r) => {
      const matchMachine = r.machineId === machineId;
      const matchBobina = bobina ? r.bobinaNumero === bobina : true;
      return matchMachine && matchBobina;
    });

    const newCounts: Record<WasteType, number> = {
      falha_tecelagem: 0,
      falha_corte: 0,
      emenda: 0,
    };
    filtered.forEach((r) => {
      if (newCounts[r.wasteType] !== undefined) {
        newCounts[r.wasteType] += r.quantity;
      }
    });
    setCounts(newCounts);
  }, []);

  useEffect(() => {
    const savedMachine = localStorage.getItem(STORAGE_MACHINE_KEY) || "m1";
    const savedBobina = localStorage.getItem(STORAGE_BOBINA_KEY) || "";
    setSelectedMachineId(savedMachine);
    setActiveBobina(savedBobina);
    loadSessionCounts(savedMachine, savedBobina);
  }, [loadSessionCounts]);

  const handleSelectMachine = (id: string) => {
    setSelectedMachineId(id);
    localStorage.setItem(STORAGE_MACHINE_KEY, id);
    loadSessionCounts(id, activeBobina);
  };

  const handleScanSuccess = (code: string) => {
    setActiveBobina(code);
    localStorage.setItem(STORAGE_BOBINA_KEY, code);
    loadSessionCounts(selectedMachineId, code);
  };

  const handleClearBobina = () => {
    setActiveBobina("");
    localStorage.removeItem(STORAGE_BOBINA_KEY);
    setIsScannerOpen(true);
  };

  const handleIncrement = async (wasteType: WasteType) => {
    setCounts((prev) => ({ ...prev, [wasteType]: prev[wasteType] + 1 }));
    await createWasteRecord({
      machineId: selectedMachineId,
      wasteType,
      quantity: 1,
      bobinaNumero: activeBobina || undefined,
    });
  };

  const handleDecrement = async (wasteType: WasteType) => {
    if (counts[wasteType] <= 0) return;
    setCounts((prev) => ({ ...prev, [wasteType]: Math.max(0, prev[wasteType] - 1) }));
    await decrementLastWasteRecord(selectedMachineId, wasteType, activeBobina || undefined);
  };

  const selectedMachine = DEFAULT_MACHINES.find((m) => m.id === selectedMachineId) || DEFAULT_MACHINES[0];
  const totalBobina = counts.falha_tecelagem + counts.falha_corte + counts.emenda;

  return (
    <div className="min-h-screen flex flex-col justify-between p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-5">
      {/* 1. Barra Superior do Tablet */}
      <header className="glow-card p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-start">
          <Link
            href="/"
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-800 hover:border-cyan-500 text-slate-700 dark:text-slate-300 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Dashboard</span>
          </Link>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <h1 className="font-heading font-extrabold text-base sm:text-lg text-slate-900 dark:text-white">
              Terminal Tablet <span className="text-cyan-600 dark:text-cyan-400">F1</span>
            </h1>
          </div>
          <ThemeToggle />
        </div>

        {/* 2. Selecao da Maquina Fixada */}
        <div className="flex items-center gap-2 w-full md:w-auto justify-center">
          {DEFAULT_MACHINES.map((m) => {
            const isSelected = m.id === selectedMachineId;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSelectMachine(m.id)}
                className={cn(
                  "flex-1 md:flex-none px-4 py-2.5 rounded-xl border text-center transition-all cursor-pointer font-heading font-bold text-xs sm:text-sm",
                  isSelected
                    ? "bg-cyan-500/15 border-cyan-500 text-cyan-950 dark:text-cyan-200 shadow-md ring-1 ring-cyan-500"
                    : "bg-white/60 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"
                )}
              >
                {m.name}
              </button>
            );
          })}
        </div>
      </header>

      {/* 3. Faixa de Leitura da Bobina */}
      <section className="glow-card p-4 flex flex-col sm:flex-row items-center justify-between gap-3 bg-gradient-to-r from-cyan-500/5 via-transparent to-transparent">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
            <QrCode className="w-6 h-6 stroke-[2.5]" />
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider font-bold text-slate-500">
              Etiqueta da Bobina em Produção
            </div>
            <div className="font-mono font-extrabold text-base sm:text-lg text-slate-900 dark:text-white">
              {activeBobina ? activeBobina : "Nenhuma bobina identificada"}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          {activeBobina && (
            <button
              type="button"
              onClick={handleClearBobina}
              className="flex-1 sm:flex-none px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Trocar Bobina
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsScannerOpen(true)}
            className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl font-heading font-bold text-xs sm:text-sm bg-cyan-600 hover:bg-cyan-500 text-white dark:bg-cyan-500 dark:hover:bg-cyan-400 dark:text-slate-950 shadow-md shadow-cyan-500/20 active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <QrCode className="w-4 h-4 stroke-[2.5]" />
            <span>{activeBobina ? "Bipar Nova Bobina" : "Escanear Etiqueta"}</span>
          </button>
        </div>
      </section>

      {/* 4. As 3 Falhas Estilo Calculadora Industrial (+ e -) */}
      <main className="grid grid-cols-1 lg:grid-cols-3 gap-5 flex-1">
        <CalculatorCounterCard
          label="Falha de Tecelagem"
          code="FT"
          count={counts.falha_tecelagem}
          colorTheme="rose"
          icon={ShieldAlert}
          onIncrement={() => handleIncrement("falha_tecelagem")}
          onDecrement={() => handleDecrement("falha_tecelagem")}
        />

        <CalculatorCounterCard
          label="Falha de Corte"
          code="FC"
          count={counts.falha_corte}
          colorTheme="amber"
          icon={Scissors}
          onIncrement={() => handleIncrement("falha_corte")}
          onDecrement={() => handleDecrement("falha_corte")}
        />

        <CalculatorCounterCard
          label="Emenda de Bobina"
          code="EM"
          count={counts.emenda}
          colorTheme="cyan"
          icon={Layers}
          onIncrement={() => handleIncrement("emenda")}
          onDecrement={() => handleDecrement("emenda")}
        />
      </main>

      {/* 5. Rodape do Tablet com Totalizador da Sessao */}
      <footer className="glow-card p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
          <span className="font-semibold">{selectedMachine.name}</span>
          <span>•</span>
          <span>{activeBobina ? `Bobina: ${activeBobina}` : "Lançamento Avulso"}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-slate-500 font-medium">Perdas Totais Registradas nesta Bobina:</span>
          <span className="font-heading font-extrabold text-base text-cyan-600 dark:text-cyan-400 px-3 py-1 rounded-lg bg-cyan-500/10 border border-cyan-500/20">
            {totalBobina} peças
          </span>
        </div>
      </footer>

      {/* Modal do Leitor de Codigo de Barras */}
      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScanSuccess={handleScanSuccess}
      />
    </div>
  );
}
