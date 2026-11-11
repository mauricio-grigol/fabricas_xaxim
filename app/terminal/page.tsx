"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { QrCode, ShieldAlert, Scissors, Layers, Check, Tablet, Edit3, Ban } from "lucide-react";
import { BarcodeScannerModal } from "@/components/terminal/barcode-scanner-modal";
import { EditBobinaModal } from "@/components/terminal/edit-bobina-modal";
import { CancelBobinaModal } from "@/components/terminal/cancel-bobina-modal";
import { BobinaTransitionModal, BobinaTransitionData } from "@/components/terminal/bobina-transition-modal";
import { BobinaWarningModal } from "@/components/terminal/bobina-warning-modal";
import { CalculatorCounterCard } from "@/components/terminal/calculator-counter-card";
import { PwaInstallButton } from "@/components/pwa/pwa-install-button";
import { DEFAULT_MACHINES, WasteType } from "@/types/waste";
import { WasteRecordInput } from "@/lib/validation/waste";
import { createBatchWasteRecords, checkBobinaInSupabase } from "@/lib/supabase/waste-service";
import { cn, filterBobinaCode, normalizeManualBobinaInput, validateAndFilterBobinaRaw, validateBobinaCode } from "@/lib/utils";
import { playPokaYokeBeep } from "@/lib/audio-feedback";

const STORAGE_MACHINE_KEY = "f1_tablet_machine_id";
const STORAGE_BOBINA_KEY = "f1_tablet_active_bobina";
const STORAGE_PENDING_COUNTS_KEY = "f1_tablet_pending_counts";

export default function TabletTerminalPage() {
  const [selectedMachineId, setSelectedMachineId] = useState<string>("m1");
  const [activeBobina, setActiveBobina] = useState<string>("");
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [warningBobina, setWarningBobina] = useState<string | null>(null);
  const [warningAction, setWarningAction] = useState<"next_bobina" | "correct_active">("next_bobina");
  const [transitionData, setTransitionData] = useState<BobinaTransitionData | null>(null);
  const [isCommitting, setIsCommitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; isError?: boolean } | null>(null);
  const [counts, setCounts] = useState<Record<WasteType, number>>({
    falha_tecelagem: 0,
    falha_corte: 0,
    emenda: 0,
  });

  // Trava rigorosamente qualquer rolagem de tela no modo tablet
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

  // Carrega estado inicial persistido da sessão do tablet
  useEffect(() => {
    const savedMachine = localStorage.getItem(STORAGE_MACHINE_KEY) || "m1";
    const savedBobina = localStorage.getItem(STORAGE_BOBINA_KEY) || "";
    // Garante que apenas máquinas ativas sejam selecionadas
    const validMachine = DEFAULT_MACHINES.find((m) => m.id === savedMachine && m.isActive)?.id || "m1";
    setSelectedMachineId(validMachine);
    if (validMachine !== savedMachine) {
      localStorage.setItem(STORAGE_MACHINE_KEY, validMachine);
    }

    // Sanitiza Poka-Yoke caso o localStorage contenha 13 dígitos brutos
    const cleanSaved = normalizeManualBobinaInput(savedBobina).normalized;
    if (cleanSaved !== savedBobina) {
      localStorage.setItem(STORAGE_BOBINA_KEY, cleanSaved);
    }
    setActiveBobina(cleanSaved);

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
      const cleanBobina = normalizeManualBobinaInput(currentBobina).normalized;

      // Salva no banco de dados apenas se houver pecas apontadas e bobina identificada
      if (total > 0 && cleanBobina) {
        setIsCommitting(true);
        try {
          const toSave: WasteRecordInput[] = [];
          if (currentCounts.falha_tecelagem > 0) {
            toSave.push({
              machineId: targetMachineId,
              wasteType: "falha_tecelagem",
              quantity: currentCounts.falha_tecelagem,
              bobinaNumero: cleanBobina,
              notes: `Lote automático Bobina ${cleanBobina}`,
            });
          }
          if (currentCounts.falha_corte > 0) {
            toSave.push({
              machineId: targetMachineId,
              wasteType: "falha_corte",
              quantity: currentCounts.falha_corte,
              bobinaNumero: cleanBobina,
              notes: `Lote automático Bobina ${cleanBobina}`,
            });
          }
          if (currentCounts.emenda > 0) {
            toSave.push({
              machineId: targetMachineId,
              wasteType: "emenda",
              quantity: currentCounts.emenda,
              bobinaNumero: cleanBobina,
              notes: `Lote automático Bobina ${cleanBobina}`,
            });
          }

          await createBatchWasteRecords(toSave);
        } catch (err) {
          console.error("Erro ao salvar lote da bobina:", err);
          setToastMessage({ text: "Erro ao gravar dados no banco de dados.", isError: true });
          setTimeout(() => setToastMessage(null), 3500);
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
      }
    },
    []
  );

  // Troca de maquina: se houver pecas pendentes, salva antes de mudar
  const handleSelectMachine = async (id: string) => {
    const target = DEFAULT_MACHINES.find((m) => m.id === id);
    if (!target || !target.isActive) return;
    if (id === selectedMachineId) return;
    const total = counts.falha_tecelagem + counts.falha_corte + counts.emenda;
    if (total > 0 && activeBobina) {
      await commitBobinaSession(selectedMachineId, activeBobina, counts);
    }
    setSelectedMachineId(id);
    localStorage.setItem(STORAGE_MACHINE_KEY, id);
  };

  // Efetiva a transição para a nova bobina: grava o lote anterior no banco e abre o pop-up
  const proceedWithBobina = useCallback(
    async (validBobina: string) => {
      // Se for exatamente a mesma bobina já ativa
      if (validBobina === activeBobina) {
        setToastMessage({ text: `A Bobina ${validBobina} já é a bobina ativa atual.` });
        setTimeout(() => setToastMessage(null), 3000);
        setIsScannerOpen(false);
        return;
      }

      const prevBobina = activeBobina;
      const prevCounts = { ...counts };
      const prevTotal =
        prevCounts.falha_tecelagem +
        prevCounts.falha_corte +
        prevCounts.emenda;

      // Executa o salvamento no banco e atualiza a bobina ativa
      await commitBobinaSession(selectedMachineId, activeBobina, counts, validBobina);
      setIsScannerOpen(false);
      setWarningBobina(null);

      // Abre o Pop-up com as informações da bobina salva e da nova bobina
      setTransitionData({
        previousBobina: prevBobina,
        previousTotal: prevTotal,
        previousBreakdown: prevCounts,
        newBobina: validBobina,
      });
    },
    [activeBobina, commitBobinaSession, counts, selectedMachineId]
  );

  // Sucesso de leitura/digitação de nova bobina: Trava de seguranca Poka-Yoke no Supabase
  const handleScanSuccess = useCallback(
    async (code: string) => {
      const raw = code.trim();
      if (!raw) return;
      // Normalização com Poka-Yoke: se vierem 13 dígitos da etiqueta bruta, descarta o verificador
      const cleanCode = normalizeManualBobinaInput(raw).normalized;

      // Validação de Poka-Yoke do código da bobina
      const validation = validateBobinaCode(cleanCode);
      if (!validation.isValid) {
        playPokaYokeBeep("error");
        setToastMessage({
          text: `Poka-Yoke: ${validation.errorMessage || "Leitura errada"}`,
          isError: true,
        });
        setTimeout(() => setToastMessage(null), 4500);
        return;
      }

      const validBobina = validation.cleanFilteredCode;

      // Se for exatamente a mesma bobina já ativa
      if (validBobina === activeBobina) {
        setToastMessage({ text: `A Bobina ${validBobina} já é a bobina ativa atual.` });
        setTimeout(() => setToastMessage(null), 3000);
        setIsScannerOpen(false);
        return;
      }

      // Trava de segurança: Verifica se a etiqueta existe no Supabase (dw_teares_bobinas) antes de salvar
      const check = await checkBobinaInSupabase(validBobina);
      if (!check.exists) {
        // Suspende o avanço e solicita confirmação explícita do operador
        setIsScannerOpen(false);
        setWarningAction("next_bobina");
        setWarningBobina(validBobina);
        return;
      }

      // Se a etiqueta existe no banco, prossegue diretamente
      await proceedWithBobina(validBobina);
    },
    [activeBobina, proceedWithBobina]
  );

  // Confirmação do operador na trava de segurança (registra mesmo não existindo no DW)
  const handleConfirmWarning = async () => {
    if (!warningBobina) return;
    const code = warningBobina;
    setWarningBobina(null);

    if (warningAction === "correct_active") {
      setActiveBobina(code);
      localStorage.setItem(STORAGE_BOBINA_KEY, code);
      setToastMessage({ text: `Código corrigido para: ${code} (confirmado pelo operador)` });
      setTimeout(() => setToastMessage(null), 3500);
    } else {
      await proceedWithBobina(code);
    }
  };

  // Cancelamento do operador na trava de segurança (volta para corrigir o código)
  const handleCancelWarning = () => {
    setWarningBobina(null);
    if (warningAction === "correct_active") {
      setIsEditModalOpen(true);
    } else {
      setIsScannerOpen(true);
    }
  };

  // Correção do código da bobina sem perder as contagens acumuladas com checagem no banco
  const handleSaveCorrectedBobina = async (newCode: string) => {
    const clean = normalizeManualBobinaInput(newCode).normalized;
    if (!clean) return;

    // Trava de segurança no banco
    const check = await checkBobinaInSupabase(clean);
    if (!check.exists) {
      setIsEditModalOpen(false);
      setWarningAction("correct_active");
      setWarningBobina(clean);
      return;
    }

    setActiveBobina(clean);
    localStorage.setItem(STORAGE_BOBINA_KEY, clean);
    setToastMessage({ text: `Código da bobina corrigido para: ${clean} (contagem mantida)` });
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Cancelamento e descarte do lote atual confirmado pelo operador
  const handleConfirmCancel = () => {
    const zeroCounts: Record<WasteType, number> = {
      falha_tecelagem: 0,
      falha_corte: 0,
      emenda: 0,
    };
    setCounts(zeroCounts);
    localStorage.removeItem(STORAGE_PENDING_COUNTS_KEY);

    setActiveBobina("");
    localStorage.removeItem(STORAGE_BOBINA_KEY);

    setIsCancelModalOpen(false);
    setToastMessage({ text: "Apontamento cancelado. As informações foram descartadas." });
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Listener para leitores oticos de codigo de barras USB/Bluetooth direto na tela
  useEffect(() => {
    let buffer = "";
    let lastKeyTime = Date.now();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        isScannerOpen ||
        isEditModalOpen ||
        isCancelModalOpen ||
        Boolean(warningBobina) ||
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
          const rawBuffer = buffer.trim();
          buffer = "";

          // Poka-Yoke na leitura ótica direta: 13 dígitos brutos iniciando com 1000
          const validation = validateAndFilterBobinaRaw(rawBuffer);
          if (!validation.isValid) {
            playPokaYokeBeep("error");
            setToastMessage({
              text: `Poka-Yoke: ${validation.errorMessage || "Leitura errada"}`,
              isError: true,
            });
            setTimeout(() => setToastMessage(null), 4500);
            return;
          }

          playPokaYokeBeep("success");
          handleScanSuccess(validation.cleanFilteredCode);
        }
      } else if (e.key.length === 1) {
        buffer += e.key;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [handleScanSuccess, isScannerOpen, isEditModalOpen, isCancelModalOpen, warningBobina]);

  // Incremento local (bloqueado sem bobina ativa)
  const handleIncrement = (wasteType: WasteType) => {
    if (!activeBobina || !activeBobina.trim()) {
      setIsScannerOpen(true);
      playPokaYokeBeep("error");
      setToastMessage({ text: "Bipe ou informe a bobina antes de apontar peças!", isError: true });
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
    <div className="fixed inset-0 w-full h-full overflow-hidden flex flex-col p-1.5 sm:p-2 gap-1.5 select-none bg-slate-100/90">
      {/* Barra Unificada Superior Compacta (Header + Maquinas + Bobina + App) */}
      <header className="chrome-card bg-white px-2.5 sm:px-3 py-1 sm:py-1.5 flex flex-wrap items-center justify-between gap-1.5 shrink-0 border border-slate-200/90 shadow-sm">
        {/* Esquerda: Identificador F1 + Link de Retorno ao Dashboard */}
        <Link
          href="/"
          className="flex items-center gap-2 shrink-0 group cursor-pointer"
          title="Voltar ao Painel Geral"
        >
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-2xl glossy-pill-blue flex items-center justify-center text-white shadow-xs shrink-0 group-hover:scale-105 transition-transform">
            <Tablet className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="font-heading font-black text-xs sm:text-sm text-slate-950 leading-none">
                Terminal F1
              </span>
            </div>
            <span className="block text-[9px] sm:text-[10px] font-bold text-slate-600 leading-tight mt-0.5 whitespace-nowrap">
              Desenvolvido por <strong className="text-slate-950 font-black">Mauricio Grigol</strong>
            </span>
          </div>
        </Link>

        {/* Centro: Maquinas no Estilo Cápsulas Glossy */}
        <div className="flex items-center gap-1 shrink-0">
          {DEFAULT_MACHINES.map((m) => {
            const isSelected = m.id === selectedMachineId;
            const isDisabled = !m.isActive;
            return (
              <button
                key={m.id}
                type="button"
                disabled={isDisabled}
                onClick={() => !isDisabled && handleSelectMachine(m.id)}
                title={isDisabled ? `${m.name} (Desabilitada temporariamente)` : m.name}
                className={cn(
                  "glossy-pill px-2.5 sm:px-3 py-1 text-center transition-all font-heading font-black text-xs whitespace-nowrap shadow-xs",
                  isDisabled
                    ? "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed opacity-40 shadow-none pointer-events-none"
                    : isSelected
                    ? "glossy-pill-blue cursor-pointer"
                    : "glossy-pill-white text-slate-900 hover:text-slate-950 cursor-pointer"
                )}
              >
                <span className="hidden xl:inline">{m.name}</span>
                <span className="xl:hidden">{m.name.replace("Máquina ", "Máq. ")}</span>
                {isDisabled && (
                  <span className="hidden 2xl:inline text-[9px] text-slate-400 font-bold ml-1">
                    (Inativa)
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Direita: Bobina Ativa + Botoes de Acao + App + Total */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {activeBobina ? (
            <div className="flex items-center gap-1 sm:gap-1.5">
              {/* Botao de Visualizacao e Correcao da Bobina */}
              <button
                type="button"
                onClick={() => setIsEditModalOpen(true)}
                className="glossy-pill glossy-pill-white flex items-center gap-1 px-2.5 py-1 text-slate-950 transition-colors cursor-pointer shadow-xs group shrink-0 border border-slate-300"
                title="Clique para corrigir o código da bobina se digitado ou captado errado"
              >
                <QrCode className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                <span className="font-mono font-black text-xs max-w-[70px] sm:max-w-[95px] truncate text-slate-950">
                  {activeBobina}
                </span>
                <span className="flex items-center gap-0.5 text-[9px] uppercase font-black text-sky-900 bg-sky-100 px-1 py-0.5 rounded-full group-hover:bg-sky-200 shrink-0">
                  <Edit3 className="w-2.5 h-2.5 stroke-[2.5]" />
                  <span className="hidden lg:inline">Corrigir</span>
                </span>
              </button>

              {/* Botão Cancelar Bobina / Lote */}
              <button
                type="button"
                onClick={() => setIsCancelModalOpen(true)}
                className="glossy-pill glossy-pill-white flex items-center gap-1 px-2.5 py-1 text-rose-800 border-rose-200 hover:border-rose-300 cursor-pointer text-xs font-black transition-colors shadow-xs shrink-0 whitespace-nowrap"
                title="Cancelar e descartar dados desta bobina"
              >
                <Ban className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                <span>Cancelar</span>
              </button>

              {/* Botão de Trocar/Bipar Nova Bobina (Cápsula Âmbar Glossy) */}
              <button
                type="button"
                onClick={() => setIsScannerOpen(true)}
                className="glossy-pill glossy-pill-amber flex items-center gap-1 px-2.5 sm:px-3 py-1 cursor-pointer text-xs font-black transition-colors shadow-xs shrink-0 whitespace-nowrap"
                title="Bipar ou informar nova bobina (salva a atual automaticamente no banco)"
              >
                <QrCode className="w-3.5 h-3.5 text-slate-950 shrink-0" />
                <span>Nova Bobina</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsScannerOpen(true)}
              className="glossy-pill glossy-pill-amber flex items-center gap-1.5 px-3.5 py-1.5 text-slate-950 font-black transition-all cursor-pointer shadow-sm text-xs shrink-0 whitespace-nowrap"
              title="Bipar código da nova bobina para iniciar contagem"
            >
              <QrCode className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Bipar Bobina</span>
            </button>
          )}

          {/* Botao de Baixar App do Modo Tablet */}
          <PwaInstallButton mode="terminal" />

          <div className="hidden xl:flex items-center px-3 py-1 rounded-full glossy-pill glossy-pill-navy text-xs font-mono font-black text-white shadow-xs shrink-0">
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

      {/* Feedback Toast Flutuante de Acao com Poka-Yoke */}
      {toastMessage && (
        <div
          className={cn(
            "fixed top-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2.5 rounded-2xl font-heading font-black text-xs sm:text-sm shadow-2xl flex items-center gap-2.5 border-2 animate-in fade-in slide-in-from-top-3 duration-200 pointer-events-none max-w-[92vw]",
            toastMessage.isError
              ? "bg-rose-700 text-white border-rose-900 shadow-rose-900/40"
              : "bg-slate-900 text-white border-slate-700"
          )}
        >
          {toastMessage.isError ? (
            <ShieldAlert className="w-5 h-5 stroke-[2.5] text-rose-200 shrink-0" />
          ) : (
            <Check className="w-5 h-5 stroke-[3] text-emerald-400 shrink-0" />
          )}
          <span>{toastMessage.text}</span>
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

      {/* Pop-up de Transição e Confirmação de Salvamento da Bobina */}
      <BobinaTransitionModal
        data={transitionData}
        onClose={() => setTransitionData(null)}
      />

      {/* Modal de Confirmação de Cancelamento do Lote */}
      <CancelBobinaModal
        isOpen={isCancelModalOpen}
        bobinaNumero={activeBobina}
        totalCounts={totalBobina}
        breakdown={counts}
        onClose={() => setIsCancelModalOpen(false)}
        onConfirmCancel={handleConfirmCancel}
      />

      {/* Trava de Segurança Poka-Yoke: Aviso de Etiqueta Não Encontrada no Banco */}
      <BobinaWarningModal
        isOpen={Boolean(warningBobina)}
        bobinaCode={warningBobina || ""}
        onConfirm={handleConfirmWarning}
        onCancel={handleCancelWarning}
      />
    </div>
  );
}
