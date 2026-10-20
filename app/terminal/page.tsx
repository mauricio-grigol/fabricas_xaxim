"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { ArrowLeft, QrCode, ShieldAlert, Scissors, Layers, RefreshCw, Check } from "lucide-react";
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
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [counts, setCounts] = useState<Record<WasteType, number>>({
    falha_tecelagem: 0,
    falha_corte: 0,
    emenda: 0,
  });

  const loadSessionCounts = useCallback(async (machineId: string, bobina: string) => {
    // Se não há bobina ativa selecionada, a contagem da sessão é estritamente 0
    if (!bobina || !bobina.trim()) {
      setCounts({
        falha_tecelagem: 0,
        falha_corte: 0,
        emenda: 0,
      });
      return;
    }

    const all = await fetchWasteRecords();
    const cleanBobina = bobina.trim().toLowerCase();
    const filtered = all.filter(
      (r) =>
        r.machineId === machineId &&
        r.bobinaNumero?.trim().toLowerCase() === cleanBobina
    );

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
    if (activeBobina) {
      setCounts({ falha_tecelagem: 0, falha_corte: 0, emenda: 0 });
      loadSessionCounts(id, activeBobina);
    }
  };

  const handleScanSuccess = useCallback((code: string) => {
    const cleanCode = code.trim();
    if (!cleanCode) return;

    // 1. Zera imediatamente os contadores visuais da tela para a nova bobina
    setCounts({
      falha_tecelagem: 0,
      falha_corte: 0,
      emenda: 0,
    });
    // 2. Define e persiste a nova bobina
    setActiveBobina(cleanCode);
    localStorage.setItem(STORAGE_BOBINA_KEY, cleanCode);

    // 3. Carrega registros caso esta mesma bobina específica já tenha tido apontamento prévio
    loadSessionCounts(selectedMachineId, cleanCode);

    // 4. Feedback visual temporário de contagem zerada e nova bobina iniciada
    setToastMessage(`Nova bobina iniciada: ${cleanCode} • Contagem zerada`);
    setTimeout(() => setToastMessage(null), 3500);
  }, [loadSessionCounts, selectedMachineId]);

  // Listener para leitores de código de barras USB/Bluetooth direto na tela
  useEffect(() => {
    let buffer = "";
    let lastKeyTime = Date.now();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      const currentTime = Date.now();
      if (currentTime - lastKeyTime > 120) {
        buffer = "";
      }
      lastKeyTime = currentTime;

      if (e.key === "Enter") {
        if (buffer.trim().length >= 3) {
          handleScanSuccess(buffer.trim());
          buffer = "";
        }
      } else if (e.key.length === 1) {
        buffer += e.key;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [handleScanSuccess]);

  const handleClearBobina = () => {
    // Zera contadores imediatamente ao concluir/trocar a bobina atual
    setCounts({
      falha_tecelagem: 0,
      falha_corte: 0,
      emenda: 0,
    });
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
      <header className="glass-panel rounded-2xl px-3 sm:px-4 py-2 flex items-center justify-between gap-3 shrink-0 border border-slate-200 bg-white/90 shadow-sm">
        {/* Esquerda: Retorno e Titulo */}
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/"
            className="p-2 rounded-xl text-xs font-semibold border border-slate-200 hover:border-cyan-500 text-slate-700 bg-white"
            title="Voltar ao Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="hidden sm:flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="font-heading font-black text-sm text-slate-900">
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
                    ? "bg-cyan-600 text-white border-cyan-600 shadow-md ring-2 ring-cyan-500"
                    : "bg-white border-slate-200 text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                )}
              >
                {m.name}
              </button>
            );
          })}
        </div>

        {/* Direita: Bobina Ativa + Botao Nova Bobina + Total */}
        <div className="flex items-center gap-2 shrink-0">
          {activeBobina ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsScannerOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-cyan-500/30 bg-cyan-50 hover:bg-cyan-100 text-cyan-800 transition-colors cursor-pointer"
                title="Alterar ou bipar código de bobina"
              >
                <QrCode className="w-4 h-4 text-cyan-600" />
                <span className="font-mono font-bold text-xs max-w-[120px] truncate">
                  {activeBobina}
                </span>
              </button>

              <button
                type="button"
                onClick={handleClearBobina}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer text-xs font-semibold transition-colors shadow-sm"
                title="Finalizar esta bobina e zerar contagem para a próxima"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Nova Bobina</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsScannerOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border-2 border-cyan-500 bg-cyan-50 hover:bg-cyan-100 text-cyan-800 font-bold transition-all cursor-pointer shadow-sm animate-pulse text-xs"
              title="Bipar código da nova bobina para iniciar contagem"
            >
              <QrCode className="w-4 h-4 text-cyan-600" />
              <span>Bipar Nova Bobina</span>
            </button>
          )}

          <div className="hidden lg:flex items-center px-2.5 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-mono font-bold text-slate-800">
            {totalBobina} pçs
          </div>
        </div>
      </header>

      {/* Feedback Toast Flutuante de Bobina Iniciada */}
      {toastMessage && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl bg-emerald-600 text-white font-heading font-bold text-xs shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-top-3 duration-200 pointer-events-none">
          <Check className="w-4 h-4 stroke-[3]" />
          <span>{toastMessage}</span>
        </div>
      )}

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
