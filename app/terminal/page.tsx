"use client";

import React, { useState, useEffect, useCallback } from "react";
import { QrCode, ShieldAlert, Scissors, Layers, RefreshCw, Check, Send, Tablet, Edit3 } from "lucide-react";
import { BarcodeScannerModal } from "@/components/terminal/barcode-scanner-modal";
import { EditBobinaModal } from "@/components/terminal/edit-bobina-modal";
import { CalculatorCounterCard } from "@/components/terminal/calculator-counter-card";
import { PwaInstallButton } from "@/components/pwa/pwa-install-button";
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
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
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

      // Salva no banco de dados apenas se houver pecas apontadas e bobina identificada
      if (total > 0) {
        if (!cleanBobina) {
          setToastMessage("Erro: Não é possível salvar sem o código da bobina!");
          setTimeout(() => setToastMessage(null), 3500);
          return;
        }

        setIsCommitting(true);
        try {
          const toSave: WasteRecordInput[] = [];
          if (currentCounts.falha_tecelagem > 0) {
            toSave.push({
              machineId: targetMachineId,
              wasteType: "falha_tecelagem",
              quantity: currentCounts.falha_tecelagem,
              bobinaNumero: cleanBobina,
              notes: `Lote finalizado Bobina ${cleanBobina}`,
            });
          }
          if (currentCounts.falha_corte > 0) {
            toSave.push({
              machineId: targetMachineId,
              wasteType: "falha_corte",
              quantity: currentCounts.falha_corte,
              bobinaNumero: cleanBobina,
              notes: `Lote finalizado Bobina ${cleanBobina}`,
            });
          }
          if (currentCounts.emenda > 0) {
            toSave.push({
              machineId: targetMachineId,
              wasteType: "emenda",
              quantity: currentCounts.emenda,
              bobinaNumero: cleanBobina,
              notes: `Lote finalizado Bobina ${cleanBobina}`,
            });
          }

          await createBatchWasteRecords(toSave);
          setToastMessage(
            `Bobina ${cleanBobina} salva com sucesso (${total} pçs totalizadas)`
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
    if (total > 0 && activeBobina) {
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

  // Correção do código da bobina sem perder as contagens acumuladas
  const handleSaveCorrectedBobina = (newCode: string) => {
    const clean = newCode.trim();
    if (!clean) return;
    setActiveBobina(clean);
    localStorage.setItem(STORAGE_BOBINA_KEY, clean);
    setToastMessage(`Código da bobina corrigido para: ${clean} (contagem mantida)`);
    setTimeout(() => setToastMessage(null), 3500);
  };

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

  // Incremento local (bloqueado sem bobina ativa)
  const handleIncrement = (wasteType: WasteType) => {
    if (!activeBobina || !activeBobina.trim()) {
      setIsScannerOpen(true);
      setToastMessage("Bipe ou informe a bobina antes de apontar peças!");
      setTimeout(() => setToastMessage(null), 3500);
      return;
    }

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
    <div className="min-h-[100dvh] h-[100dvh] w-screen overflow-y-auto overflow-x-hidden flex flex-col p-2 sm:p-3 lg:p-4 gap-2 sm:gap-2.5 select-none bg-slate-100 custom-scrollbar">
      {/* Barra Unificada Superior Compacta (Header + Maquinas + Bobina + PWA) */}
      <header className="bg-white rounded-2xl px-2.5 sm:px-4 py-1.5 sm:py-2 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2 shrink-0 border-2 border-slate-300 shadow-md">
        {/* Esquerda: Identificador F1 (Sem botão de voltar ao dashboard) */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-cyan-600 to-cyan-800 flex items-center justify-center text-white shadow-md border border-cyan-700 shrink-0">
            <Tablet className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-emerald-600 animate-pulse" />
              <span className="font-heading font-black text-xs sm:text-sm lg:text-base text-slate-900 leading-none">
                Terminal F1
              </span>
            </div>
            <span className="text-[9px] sm:text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              Modo Operador
            </span>
          </div>
        </div>

        {/* Centro: Maquinas Fixadas com Memoria */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {DEFAULT_MACHINES.map((m) => {
            const isSelected = m.id === selectedMachineId;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSelectMachine(m.id)}
                className={cn(
                  "px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl border-2 text-center transition-all cursor-pointer font-heading font-black text-xs sm:text-sm shadow-sm",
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

        {/* Direita: Bobina Ativa + Botoes de Acao + PWA + Total */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-wrap sm:flex-nowrap">
          {activeBobina ? (
            <div className="flex items-center gap-1.5 sm:gap-2">
              {/* Botao de Visualizacao e Correcao da Bobina */}
              <button
                type="button"
                onClick={() => setIsEditModalOpen(true)}
                className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl border-2 border-sky-400 bg-sky-50 hover:bg-sky-100 text-sky-950 transition-colors cursor-pointer shadow-sm group"
                title="Clique para corrigir o código da bobina se digitado ou captado errado"
              >
                <QrCode className="w-4 h-4 text-sky-700 shrink-0" />
                <span className="font-mono font-black text-xs sm:text-sm max-w-[100px] sm:max-w-[130px] truncate">
                  {activeBobina}
                </span>
                <span className="flex items-center gap-0.5 text-[9px] sm:text-[10px] uppercase font-extrabold text-sky-800 bg-sky-200/70 px-1 py-0.5 rounded-md ml-0.5 group-hover:bg-sky-200 shrink-0">
                  <Edit3 className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[2.5]" />
                  <span>Corrigir</span>
                </span>
              </button>

              {/* Botao de Finalizar Bobina quando houver pecas acumuladas */}
              {totalBobina > 0 && (
                <button
                  type="button"
                  onClick={() => commitBobinaSession(selectedMachineId, activeBobina, counts)}
                  disabled={isCommitting}
                  className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl border-2 border-emerald-700 bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer text-xs sm:text-sm font-black transition-all shadow-md active:scale-95 shrink-0"
                  title="Salvar quantidade totalizada no banco e encerrar bobina"
                >
                  <Send className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Salvar ({totalBobina})</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleClearBobina}
                className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl border-2 border-slate-800 bg-slate-800 hover:bg-slate-700 text-white cursor-pointer text-xs sm:text-sm font-bold transition-colors shadow-sm shrink-0"
                title="Concluir esta bobina e iniciar nova"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Nova</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsScannerOpen(true)}
              className="flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl border-2 border-amber-600 bg-amber-500 hover:bg-amber-400 text-white font-black transition-all cursor-pointer shadow-md text-xs sm:text-sm shrink-0"
              title="Bipar código da nova bobina para iniciar contagem"
            >
              <QrCode className="w-4 h-4 stroke-[2.5]" />
              <span>Bipar Bobina</span>
            </button>
          )}

          {/* Botao de Baixar App do Modo Tablet */}
          <PwaInstallButton mode="terminal" />

          <div className="hidden xl:flex items-center px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono font-black text-white shadow-sm shrink-0">
            {totalBobina} pçs
          </div>
        </div>
      </header>

      {/* Aviso de Bobina Obrigatoria caso nenhuma esteja ativa */}
      {!activeBobina && (
        <div className="bg-amber-100 border-2 border-amber-400 rounded-xl px-3 sm:px-4 py-1.5 sm:py-2 flex items-center justify-between gap-2 text-amber-950 shrink-0 shadow-sm animate-pulse">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-black truncate">
            <QrCode className="w-4 h-4 sm:w-5 sm:h-5 text-amber-800 shrink-0" />
            <span className="truncate">Nenhuma bobina identificada. Bipe ou digite a bobina acima para habilitar o lançamento.</span>
          </div>
          <button
            type="button"
            onClick={() => setIsScannerOpen(true)}
            className="px-3 sm:px-4 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-black text-xs shadow-md border border-amber-700 cursor-pointer active:scale-95 whitespace-nowrap shrink-0"
          >
            Bipar Bobina
          </button>
        </div>
      )}

      {/* Feedback Toast Flutuante de Acao */}
      {toastMessage && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl bg-slate-900 text-white font-heading font-black text-xs shadow-2xl flex items-center gap-2 border-2 border-slate-700 animate-in fade-in slide-in-from-top-3 duration-200 pointer-events-none">
          <Check className="w-4 h-4 stroke-[3] text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Os 3 Cards Gigantes de Falhas Ocupando 100% da Altura Restante (Sem Rolagem forçada) */}
      <main className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-3 gap-2 sm:gap-3 lg:gap-4 h-full pb-1">
        <CalculatorCounterCard
          label="Falha de Tecelagem"
          count={counts.falha_tecelagem}
          colorTheme="rose"
          icon={ShieldAlert}
          onIncrement={() => handleIncrement("falha_tecelagem")}
          onDecrement={() => handleDecrement("falha_tecelagem")}
          isLoading={isCommitting}
          isDisabled={!activeBobina}
        />

        <CalculatorCounterCard
          label="Falha de Corte"
          count={counts.falha_corte}
          colorTheme="amber"
          icon={Scissors}
          onIncrement={() => handleIncrement("falha_corte")}
          onDecrement={() => handleDecrement("falha_corte")}
          isLoading={isCommitting}
          isDisabled={!activeBobina}
        />

        <CalculatorCounterCard
          label="Emenda de Bobina"
          count={counts.emenda}
          colorTheme="cyan"
          icon={Layers}
          onIncrement={() => handleIncrement("emenda")}
          onDecrement={() => handleDecrement("emenda")}
          isLoading={isCommitting}
          isDisabled={!activeBobina}
        />
      </main>

      {/* Rodapé do Terminal Tablet com Assinatura */}
      <footer className="text-center py-1 text-[11px] font-bold text-slate-500 tracking-wider shrink-0 select-none">
        ResíduoBag F1 • Desenvolvido por <span className="text-slate-800 font-black">Mauricio Grigol</span>
      </footer>

      {/* Modal Scanner */}
      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScanSuccess={handleScanSuccess}
      />

      {/* Modal de Correção do Código da Bobina */}
      <EditBobinaModal
        isOpen={isEditModalOpen}
        currentBobina={activeBobina}
        onClose={() => setIsEditModalOpen(false)}
        onSave={handleSaveCorrectedBobina}
      />
    </div>
  );
}
