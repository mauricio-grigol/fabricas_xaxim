"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { ArrowLeft, QrCode, ShieldAlert, Scissors, Layers, RefreshCw, Check, Send } from "lucide-react";
import { BarcodeScannerModal } from "@/components/terminal/barcode-scanner-modal";
import { CalculatorCounterCard } from "@/components/terminal/calculator-counter-card";
import { DEFAULT_MACHINES, WasteType } from "@/types/waste";
import { WasteRecordInput } from "@/lib/validation/waste";
import { createBatchWasteRecords } from "@/lib/supabase/waste-service";
import { cn } from "@/lib/utils";

const STORAGE_MACHINE_KEY = "f1_tablet_machine_id";
const STORAGE_BOBINA_KEY = "f1_tablet_active_bobina";
const STORAGE_PENDING_COUNTS_KEY = "f1_tablet_pending_counts";

export default function TabletTerminalPage() {
  const [selectedMachineId, setSelectedMachineId] = useState<string>("m1");
  const [activeBobina, setActiveBobina] = useState<string>("");
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [counts, setCounts] = useState<Record<WasteType, number>>({
    falha_tecelagem: 0,
    falha_corte: 0,
    emenda: 0,
  });

  // Carrega estado inicial persistido da sessão do tablet
  useEffect(() => {
    const savedMachine = localStorage.getItem(STORAGE_MACHINE_KEY) || "m1";
    const savedBobina = localStorage.getItem(STORAGE_BOBINA_KEY) || "";
    setSelectedMachineId(savedMachine);
    setActiveBobina(savedBobina);

    // Restaura contadores em andamento caso a página tenha sido recarregada
    const pending = localStorage.getItem(STORAGE_PENDING_COUNTS_KEY);
    if (pending) {
      try {
        const parsed = JSON.parse(pending);
        if (parsed && typeof parsed === "object") {
          setCounts({
            falha_tecelagem: Number(parsed.falha_tecelagem) || 0,
            falha_corte: Number(parsed.falha_corte) || 0,
            emenda: Number(parsed.emenda) || 0,
          });
        }
      } catch {
        // Ignora erro de parse
      }
    }
  }, []);

  // Grava o lote acumulado no banco de dados e limpa a sessão para o próximo ciclo
  const commitBobinaSession = useCallback(
    async (
      targetMachineId: string,
      currentBobina: string,
      currentCounts: Record<WasteType, number>,
      nextBobinaCode?: string
    ) => {
      const total =
        currentCounts.falha_tecelagem +
        currentCounts.falha_corte +
        currentCounts.emenda;
      const cleanBobina = currentBobina.trim();

      // Salva no banco de dados apenas se houve peças apontadas
      if (total > 0) {
        setIsCommitting(true);
        try {
          const toSave: WasteRecordInput[] = [];
          if (currentCounts.falha_tecelagem > 0) {
            toSave.push({
              machineId: targetMachineId,
              wasteType: "falha_tecelagem",
              quantity: currentCounts.falha_tecelagem,
              bobinaNumero: cleanBobina || undefined,
              notes: cleanBobina ? `Lote finalizado Bobina ${cleanBobina}` : "Lote finalizado",
            });
          }
          if (currentCounts.falha_corte > 0) {
            toSave.push({
              machineId: targetMachineId,
              wasteType: "falha_corte",
              quantity: currentCounts.falha_corte,
              bobinaNumero: cleanBobina || undefined,
              notes: cleanBobina ? `Lote finalizado Bobina ${cleanBobina}` : "Lote finalizado",
            });
          }
          if (currentCounts.emenda > 0) {
            toSave.push({
              machineId: targetMachineId,
              wasteType: "emenda",
              quantity: currentCounts.emenda,
              bobinaNumero: cleanBobina || undefined,
              notes: cleanBobina ? `Lote finalizado Bobina ${cleanBobina}` : "Lote finalizado",
            });
          }

          await createBatchWasteRecords(toSave);
          setToastMessage(
            cleanBobina
              ? `Bobina ${cleanBobina} salva com sucesso (${total} pçs totalizadas)`
              : `Lote de ${total} peças salvo com sucesso!`
          );
        } catch (err) {
          console.error("Erro ao salvar lote da bobina:", err);
          setToastMessage("Erro ao gravar no banco. Tente novamente.");
        } finally {
          setIsCommitting(false);
        }
      }

      // Zera imediatamente os contadores locais da tela
      const zeroCounts: Record<WasteType, number> = {
        falha_tecelagem: 0,
        falha_corte: 0,
        emenda: 0,
      };
      setCounts(zeroCounts);
      localStorage.removeItem(STORAGE_PENDING_COUNTS_KEY);

      // Atualiza para a nova bobina se fornecida
      if (nextBobinaCode !== undefined) {
        setActiveBobina(nextBobinaCode);
        localStorage.setItem(STORAGE_BOBINA_KEY, nextBobinaCode);
        if (nextBobinaCode) {
          setToastMessage(`Nova bobina iniciada: ${nextBobinaCode} • Contagem zerada`);
        }
      }

      setTimeout(() => setToastMessage(null), 3500);
    },
    []
  );

  // Troca de maquina: se houver pecas pendentes, salva antes de mudar
  const handleSelectMachine = async (id: string) => {
    if (id === selectedMachineId) return;
    const total = counts.falha_tecelagem + counts.falha_corte + counts.emenda;
    if (total > 0) {
      await commitBobinaSession(selectedMachineId, activeBobina, counts);
    }
    setSelectedMachineId(id);
    localStorage.setItem(STORAGE_MACHINE_KEY, id);
  };

  // Sucesso de leitura/digitacao de nova bobina
  const handleScanSuccess = useCallback(
    async (code: string) => {
      const cleanCode = code.trim();
      if (!cleanCode) return;
      // Salva a bobina anterior com o total acumulado e inicializa a nova zerada
      await commitBobinaSession(selectedMachineId, activeBobina, counts, cleanCode);
      setIsScannerOpen(false);
    },
    [activeBobina, commitBobinaSession, counts, selectedMachineId]
  );

  // Concluir e iniciar nova bobina
  const handleClearBobina = async () => {
    await commitBobinaSession(selectedMachineId, activeBobina, counts, "");
    setIsScannerOpen(true);
  };

  // Listener para leitores oticos de codigo de barras USB/Bluetooth direto na tela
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

  // Incremento local (NÃO grava no banco a cada clique)
  const handleIncrement = (wasteType: WasteType) => {
    setCounts((prev) => {
      const next = { ...prev, [wasteType]: prev[wasteType] + 1 };
      localStorage.setItem(STORAGE_PENDING_COUNTS_KEY, JSON.stringify(next));
      return next;
    });
  };

  // Decremento local
  const handleDecrement = (wasteType: WasteType) => {
    setCounts((prev) => {
      if (prev[wasteType] <= 0) return prev;
      const next = { ...prev, [wasteType]: prev[wasteType] - 1 };
      localStorage.setItem(STORAGE_PENDING_COUNTS_KEY, JSON.stringify(next));
      return next;
    });
  };

  const totalBobina = counts.falha_tecelagem + counts.falha_corte + counts.emenda;

  return (
    <div className="h-screen max-h-screen w-screen overflow-hidden flex flex-col p-2.5 sm:p-4 gap-2.5 sm:gap-3 select-none bg-slate-100">
      {/* Barra Unificada Superior Compacta (Header + Maquinas + Bobina) */}
      <header className="bg-white rounded-2xl px-3 sm:px-5 py-2.5 flex items-center justify-between gap-3 shrink-0 border-2 border-slate-300 shadow-md">
        {/* Esquerda: Retorno e Titulo */}
        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            href="/"
            className="p-2.5 rounded-xl text-xs font-bold border-2 border-slate-300 hover:border-cyan-600 text-slate-800 bg-slate-50 hover:bg-slate-100 transition-colors shadow-sm"
            title="Voltar ao Dashboard"
          >
            <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
          </Link>
          <div className="hidden sm:flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 animate-pulse" />
            <span className="font-heading font-black text-sm sm:text-base text-slate-900">
              Terminal F1
            </span>
          </div>
        </div>

        {/* Centro: Maquinas Fixadas com Memoria */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {DEFAULT_MACHINES.map((m) => {
            const isSelected = m.id === selectedMachineId;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSelectMachine(m.id)}
                className={cn(
                  "px-3.5 sm:px-4 py-2 rounded-xl border-2 text-center transition-all cursor-pointer font-heading font-black text-xs sm:text-sm shadow-sm",
                  isSelected
                    ? "bg-cyan-600 text-white border-cyan-700 shadow-md ring-2 ring-cyan-400"
                    : "bg-slate-50 border-slate-300 text-slate-800 hover:border-slate-400 hover:bg-slate-100"
                )}
              >
                {m.name}
              </button>
            );
          })}
        </div>

        {/* Direita: Bobina Ativa + Botoes de Acao + Total */}
        <div className="flex items-center gap-2 shrink-0">
          {activeBobina ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsScannerOpen(true)}
                className="flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl border-2 border-sky-400 bg-sky-50 hover:bg-sky-100 text-sky-950 transition-colors cursor-pointer shadow-sm"
                title="Bipar ou alterar código da bobina"
              >
                <QrCode className="w-4 h-4 text-sky-700" />
                <span className="font-mono font-black text-xs sm:text-sm max-w-[130px] truncate">
                  {activeBobina}
                </span>
              </button>

              {/* Botao de Finalizar Bobina quando houver pecas acumuladas */}
              {totalBobina > 0 && (
                <button
                  type="button"
                  onClick={() => commitBobinaSession(selectedMachineId, activeBobina, counts)}
                  disabled={isCommitting}
                  className="flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl border-2 border-emerald-700 bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer text-xs sm:text-sm font-black transition-all shadow-md active:scale-95"
                  title="Salvar quantidade totalizada no banco e encerrar bobina"
                >
                  <Send className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span className="hidden md:inline">Salvar ({totalBobina} pçs)</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleClearBobina}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border-2 border-slate-800 bg-slate-800 hover:bg-slate-700 text-white cursor-pointer text-xs sm:text-sm font-bold transition-colors shadow-sm"
                title="Concluir esta bobina e iniciar nova"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Nova Bobina</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsScannerOpen(true)}
              className="flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl border-2 border-amber-600 bg-amber-500 hover:bg-amber-400 text-white font-black transition-all cursor-pointer shadow-md text-xs sm:text-sm"
              title="Bipar código da nova bobina para iniciar contagem"
            >
              <QrCode className="w-4 h-4 stroke-[2.5]" />
              <span>Bipar Nova Bobina</span>
            </button>
          )}

          <div className="hidden lg:flex items-center px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs sm:text-sm font-mono font-black text-white shadow-sm">
            {totalBobina} pçs
          </div>
        </div>
      </header>

      {/* Feedback Toast Flutuante de Acao */}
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
          isLoading={isCommitting}
        />

        <CalculatorCounterCard
          label="Falha de Corte"
          count={counts.falha_corte}
          colorTheme="amber"
          icon={Scissors}
          onIncrement={() => handleIncrement("falha_corte")}
          onDecrement={() => handleDecrement("falha_corte")}
          isLoading={isCommitting}
        />

        <CalculatorCounterCard
          label="Emenda de Bobina"
          count={counts.emenda}
          colorTheme="cyan"
          icon={Layers}
          onIncrement={() => handleIncrement("emenda")}
          onDecrement={() => handleDecrement("emenda")}
          isLoading={isCommitting}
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
