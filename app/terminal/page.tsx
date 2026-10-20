"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { ArrowLeft, QrCode, ShieldAlert, Scissors, Layers, RefreshCw } from "lucide-react";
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

  const totalBobina = counts.falha_tecelagem + counts.falha_corte + counts.emenda;

  return (
    <div className="h-screen max-h-screen w-screen overflow-hidden flex flex-col p-2.5 sm:p-3.5 gap-2.5 sm:gap-3 select-none">
      {/* Barra Unificada Superior Compacta (Header + Maquinas + Bobina) */}
      <header className="glass-panel rounded-2xl px-3 sm:px-4 py-2 flex items-center justify-between gap-3 shrink-0 border border-slate-200/80 dark:border-slate-700/80">
        {/* Esquerda: Retorno e Titulo */}
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/"
            className="p-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:border-cyan-500 text-slate-700 dark:text-slate-200"
            title="Voltar ao Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="hidden sm:flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="font-heading font-black text-sm text-slate-900 dark:text-white">
              Terminal F1
            </span>
          </div>
        </div>

        {/* Centro: Maquinas Fixadas com Memoria */}
        <div className="flex items-center gap-1.5 shrink-0">
          {DEFAULT_MACHINES.map((m) => {
            const isSelected = m.id === selectedMachineId;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSelectMachine(m.id)}
                className={cn(
                  "px-3 py-1.5 rounded-xl border text-center transition-all cursor-pointer font-heading font-bold text-xs",
                  isSelected
                    ? "bg-cyan-500 text-white dark:text-slate-950 border-cyan-400 shadow-md ring-2 ring-cyan-400"
                    : "bg-white/60 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600"
                )}
              >
                {m.name}
              </button>
            );
          })}
        </div>

        {/* Direita: Bobina Ativa + Scanner + Total + Tema */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsScannerOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-cyan-500/30 dark:border-cyan-500/50 bg-cyan-500/10 dark:bg-cyan-500/20 hover:bg-cyan-500/20 text-cyan-800 dark:text-cyan-200 transition-colors cursor-pointer"
            title="Escanear ou alterar código de bobina"
          >
            <QrCode className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            <span className="font-mono font-bold text-xs max-w-[120px] truncate">
              {activeBobina ? activeBobina : "Bipar Bobina"}
            </span>
          </button>

          {activeBobina && (
            <button
              type="button"
              onClick={handleClearBobina}
              className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:text-rose-500 cursor-pointer text-xs"
              title="Trocar de Bobina"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          )}

          <div className="hidden lg:flex items-center px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-800 dark:text-slate-100">
            {totalBobina} pçs
          </div>

          <ThemeToggle />
        </div>
      </header>

      {/* Os 3 Cards Gigantes de Falhas Ocupando 100% da Altura Restante (Sem Rolagem) */}
      <main className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-3.5 h-full">
        <CalculatorCounterCard
          label="Falha de Tecelagem"
          count={counts.falha_tecelagem}
          colorTheme="rose"
          icon={ShieldAlert}
          onIncrement={() => handleIncrement("falha_tecelagem")}
          onDecrement={() => handleDecrement("falha_tecelagem")}
        />

        <CalculatorCounterCard
          label="Falha de Corte"
          count={counts.falha_corte}
          colorTheme="amber"
          icon={Scissors}
          onIncrement={() => handleIncrement("falha_corte")}
          onDecrement={() => handleDecrement("falha_corte")}
        />

        <CalculatorCounterCard
          label="Emenda de Bobina"
          count={counts.emenda}
          colorTheme="cyan"
          icon={Layers}
          onIncrement={() => handleIncrement("emenda")}
          onDecrement={() => handleDecrement("emenda")}
        />
      </main>

      {/* Modal Scanner */}
      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScanSuccess={handleScanSuccess}
      />
    </div>
  );
}
