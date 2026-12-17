"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowLeft,
  Ban,
  BookOpen,
  Check,
  ClipboardList,
  Edit3,
  Layers,
  PackageCheck,
  QrCode,
  Scissors,
  ShieldAlert,
  ShieldCheck,
  Tablet,
  X,
} from "lucide-react";
import { BarcodeScannerModal } from "@/components/terminal/barcode-scanner-modal";
import { EditBobinaModal } from "@/components/terminal/edit-bobina-modal";
import { CancelBobinaModal } from "@/components/terminal/cancel-bobina-modal";
import {
  BobinaTransitionData,
  BobinaTransitionModal,
} from "@/components/terminal/bobina-transition-modal";
import { BobinaWarningModal } from "@/components/terminal/bobina-warning-modal";
import { CalculatorCounterCard } from "@/components/terminal/calculator-counter-card";
import { OpSelectionScreen } from "@/components/terminal/op-selection-screen";
import {
  BobinaCutConfirmPayload,
  BobinaCutQuantityModal,
} from "@/components/terminal/bobina-cut-quantity-modal";
import { OpTargetReachedModal } from "@/components/terminal/op-target-reached-modal";
import { PwaInstallButton } from "@/components/pwa/pwa-install-button";
import { SECTOR_BAYS_CATALOG } from "@/lib/pcp/cb-safety-it-catalog";
import { computeBobinaCapacityPieces } from "@/lib/pcp/componente-parser";
import {
  fetchPcpState,
  finishOrdemProducao,
  recordBobinaCutForOp,
  selectActiveOpForMachine,
  subscribePcpChanges,
} from "@/lib/supabase/pcp-service";
import { createBatchWasteRecords, checkBobinaInSupabase } from "@/lib/supabase/waste-service";
import { BobinaSaldoSobra, OrdemProducao } from "@/types/pcp";
import { DEFAULT_MACHINES, WasteType } from "@/types/waste";
import { WasteRecordInput } from "@/lib/validation/waste";
import {
  cn,
  formatIsoDatePtBr,
  getCurrentShift,
  getLocalDateKey,
  normalizeManualBobinaInput,
  validateAndFilterBobinaRaw,
  validateBobinaCode,
} from "@/lib/utils";
import { playPokaYokeBeep } from "@/lib/audio-feedback";
import type { MaquinaCB3DDados } from "@/components/terminal/machines-3d/maquina-cb-3d";

const SetorCorte3D = dynamic(
  () => import("@/components/terminal/setor-corte-3d").then((mod) => mod.SetorCorte3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex-1 rounded-2xl bg-[#141b22] text-sky-300 font-mono text-xs flex items-center justify-center">
        Carregando Galpão 3D do Setor...
      </div>
    ),
  }
);

const MaquinaCB3D = dynamic(
  () => import("@/components/terminal/machines-3d/maquina-cb-3d"),
  {
    ssr: false,
    loading: () => (
      <div className="flex-1 rounded-2xl bg-[#e6e3dc] text-slate-800 font-mono text-xs flex items-center justify-center">
        Carregando Máquina 3D...
      </div>
    ),
  }
);

type TerminalStep = "sector_3d" | "safety_3d" | "select_op" | "operation";

const STORAGE_MACHINE_KEY = "f1_tablet_machine_id";
const STORAGE_ACTIVE_OP_KEY = "f1_tablet_active_op_id";
const STORAGE_BOBINA_KEY = "f1_tablet_active_bobina";
const STORAGE_PENDING_COUNTS_KEY = "f1_tablet_pending_counts";

function getSafetyShiftStorageKey(machineId: string): string {
  const dateKey = getLocalDateKey(new Date());
  const shiftId = getCurrentShift().id;
  return `f1_safety_done_${machineId}_${dateKey}_${shiftId}`;
}

export default function TabletTerminalPage() {
  const [step, setStep] = useState<TerminalStep>("sector_3d");
  const [selectedMachineId, setSelectedMachineId] = useState<string>("m1");
  const [safetyMap, setSafetyMap] = useState<Record<string, boolean>>({});
  const [allOps, setAllOps] = useState<OrdemProducao[]>([]);
  const [bobinaSaldos, setBobinaSaldos] = useState<Record<string, BobinaSaldoSobra>>({});
  const [selectedOpId, setSelectedOpId] = useState<string | null>(null);

  const [activeBobina, setActiveBobina] = useState<string>("");
  const [counts, setCounts] = useState<Record<WasteType, number>>({
    falha_tecelagem: 0,
    falha_corte: 0,
    emenda: 0,
  });

  // Modais e estados auxiliares
  const [isItModalOpen, setIsItModalOpen] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [warningBobina, setWarningBobina] = useState<string | null>(null);
  const [warningAction, setWarningAction] = useState<"next_bobina" | "correct_active">("next_bobina");
  const [cutQuantityModal, setCutQuantityModal] = useState<{
    bobinaAnterior: string;
    nextBobina: string | null;
    isBlockingNext: boolean;
  } | null>(null);
  const [targetReachedOp, setTargetReachedOp] = useState<OrdemProducao | null>(null);
  const [isFinishingOp, setIsFinishingOp] = useState(false);
  const [transitionData, setTransitionData] = useState<BobinaTransitionData | null>(null);
  const [isCommitting, setIsCommitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; isError?: boolean } | null>(null);
  const [activeBobinaDwInfo, setActiveBobinaDwInfo] = useState<{
    bobina: string;
    pesoKg: number | null;
    metros: number | null;
    codigoTear: string | null;
    artigo: string | null;
  } | null>(null);

  useEffect(() => {
    const clean = activeBobina.trim();
    if (!clean) return;
    let active = true;
    fetch(`/api/dw/teares?bobina=${encodeURIComponent(clean)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json?.success) return;
        if (json.exists && json.record) {
          setActiveBobinaDwInfo({
            bobina: clean,
            pesoKg: json.record.pesoKg ?? null,
            metros: json.record.metrosBobina ?? null,
            codigoTear: json.record.codigoTear ?? null,
            artigo: json.record.artigoTecido ?? null,
          });
        } else {
          setActiveBobinaDwInfo(null);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeBobina]);

  const currentBobinaDw =
    activeBobina && activeBobinaDwInfo?.bobina === activeBobina
      ? activeBobinaDwInfo
      : null;

  const currentBobinaSaldo = useMemo(
    () => (activeBobina ? bobinaSaldos[activeBobina] || null : null),
    [activeBobina, bobinaSaldos]
  );

  const loadOps = useCallback(async () => {
    try {
      const snap = await fetchPcpState();
      setAllOps(snap.ops);
      if (snap.bobinaSaldos) {
        setBobinaSaldos(snap.bobinaSaldos);
      }
    } catch (err) {
      console.warn("Aviso ao carregar OPs no terminal:", err);
    }
  }, []);

  const showToast = useCallback((text: string, isError = false, ms = 3500) => {
    setToastMessage({ text, isError });
    setTimeout(() => setToastMessage(null), ms);
  }, []);

  // Barreira contra cache/PWA desatualizado: detecta novo deploy e recarrega com seguranca
  const initialBuildIdRef = useRef<string | null>(null);
  const hasUnsavedSessionRef = useRef<boolean>(false);
  useEffect(() => {
    const pending =
      counts.falha_tecelagem + counts.falha_corte + counts.emenda > 0;
    hasUnsavedSessionRef.current = Boolean(activeBobina && pending);
  }, [activeBobina, counts]);

  useEffect(() => {
    let cancelled = false;
    const checkVersion = async () => {
      try {
        const res = await fetch("/api/version", { cache: "no-store" });
        if (!res.ok) return;
        const json = await res.json();
        const remoteId = String(json?.buildId || "");
        if (!remoteId || cancelled) return;
        if (initialBuildIdRef.current === null) {
          initialBuildIdRef.current = remoteId;
          return;
        }
        if (
          initialBuildIdRef.current !== remoteId &&
          !hasUnsavedSessionRef.current
        ) {
          window.location.reload();
        }
      } catch {
        // Silencioso caso tablet esteja offline momentaneamente
      }
    };

    void checkVersion();
    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible") {
        void checkVersion();
      }
    };
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);
    const interval = setInterval(checkVersion, 5 * 60 * 1000);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      clearInterval(interval);
    };
  }, []);

  // Redireciona se usuario abrir /terminal?setor=extrusao
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("setor") === "extrusao") {
      const extParam = params.get("extrusora");
      window.location.replace(
        extParam
          ? `/terminal/extrusao?extrusora=${encodeURIComponent(extParam)}`
          : "/terminal/extrusao"
      );
    }
  }, []);

  // Trava rigorosamente qualquer rolagem da janela principal no Modo Tablet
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

  // Carrega mapa de seguranca concluida no turno + sessao local
  const refreshSafetyFlags = useCallback(() => {
    const map: Record<string, boolean> = {};
    for (const m of DEFAULT_MACHINES) {
      map[m.id] = localStorage.getItem(getSafetyShiftStorageKey(m.id)) === "1";
    }
    setSafetyMap(map);
    return map;
  }, []);

  useEffect(() => {
    const initTimer = setTimeout(() => {
      refreshSafetyFlags();
      const urlMachine = new URLSearchParams(window.location.search).get("maquina");
      const savedMachine = localStorage.getItem(STORAGE_MACHINE_KEY);
      const preferredMachine =
        urlMachine && DEFAULT_MACHINES.some((m) => m.id === urlMachine && m.isActive)
          ? urlMachine
          : savedMachine;
      if (preferredMachine && DEFAULT_MACHINES.some((m) => m.id === preferredMachine && m.isActive)) {
        setSelectedMachineId(preferredMachine);
        if (urlMachine === preferredMachine) {
          localStorage.setItem(STORAGE_MACHINE_KEY, preferredMachine);
        }
      }

      const savedOp = localStorage.getItem(STORAGE_ACTIVE_OP_KEY);
      if (savedOp) setSelectedOpId(savedOp);

      const savedBobina = localStorage.getItem(STORAGE_BOBINA_KEY) || "";
      const cleanSaved = normalizeManualBobinaInput(savedBobina).normalized;
      if (cleanSaved && validateBobinaCode(cleanSaved).isValid) {
        if (cleanSaved !== savedBobina) {
          localStorage.setItem(STORAGE_BOBINA_KEY, cleanSaved);
        }
        setActiveBobina(cleanSaved);
      } else if (savedBobina) {
        // Descarta bobina invalida herdada em cache antes do Poka-Yoke
        localStorage.removeItem(STORAGE_BOBINA_KEY);
      }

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
          // ignora erro de parse
        }
      }

      void loadOps();
    }, 0);

    const unsub = subscribePcpChanges(loadOps);
    const interval = setInterval(loadOps, 3000);
    return () => {
      clearTimeout(initTimer);
      unsub();
      clearInterval(interval);
    };
  }, [loadOps, refreshSafetyFlags]);

  const machineBay = useMemo(
    () =>
      SECTOR_BAYS_CATALOG.find((b) => b.id === selectedMachineId && b.isAvailable) ||
      SECTOR_BAYS_CATALOG[0],
    [selectedMachineId]
  );

  const machineOps = useMemo(
    () => allOps.filter((o) => o.machineId === selectedMachineId),
    [allOps, selectedMachineId]
  );

  const activeOp = useMemo(() => {
    if (!selectedOpId) return null;
    return machineOps.find((o) => o.id === selectedOpId) || null;
  }, [machineOps, selectedOpId]);

  const pesoEntradaAtivaKg =
    currentBobinaSaldo && currentBobinaSaldo.pesoSaldoRealKg > 0
      ? currentBobinaSaldo.pesoSaldoRealKg
      : currentBobinaDw?.pesoKg ?? null;
  const metrosEntradaAtiva =
    currentBobinaSaldo?.metrosSaldoEstimado && currentBobinaSaldo.metrosSaldoEstimado > 0
      ? currentBobinaSaldo.metrosSaldoEstimado
      : currentBobinaDw?.metros ?? null;
  const capacidadeAtivaPecas = useMemo(
    () => computeBobinaCapacityPieces(metrosEntradaAtiva, activeOp?.comprimentoCm ?? null),
    [metrosEntradaAtiva, activeOp?.comprimentoCm]
  );

  // Adapta os dados da OP para o modelo 3D da maquina (comprimento e largura dobrada da fita)
  const machine3DDados = useMemo<MaquinaCB3DDados>(() => {
    if (!activeOp) return {};
    const largBruta = activeOp.larguraCm || 400;
    const largDobrada =
      activeOp.tipoTecido === "TUBULAR" && largBruta > 160
        ? Math.round(largBruta / 4)
        : largBruta;
    return {
      comprimentoPeca: activeOp.comprimentoCm || 110,
      larguraTecido: Math.min(120, Math.max(60, largDobrada)),
      pilhaMax: Math.min(300, Math.max(40, activeOp.quantidadeProgramada || 120)),
      pilhaInicial: Math.min(80, activeOp.quantidadeCortada || 25),
    };
  }, [activeOp]);

  // Navegacao entre etapas
  const handleSelectMachineOnMap = (machineId: string) => {
    if (!machineId) {
      setSelectedMachineId("");
      return;
    }
    setSelectedMachineId(machineId);
    localStorage.setItem(STORAGE_MACHINE_KEY, machineId);
  };

  const handleStartSafetyForMachine = (machineId: string) => {
    setSelectedMachineId(machineId);
    localStorage.setItem(STORAGE_MACHINE_KEY, machineId);
    setStep("safety_3d");
  };

  const handleGoToOpsDirectly = (machineId: string) => {
    setSelectedMachineId(machineId);
    localStorage.setItem(STORAGE_MACHINE_KEY, machineId);
    setStep("select_op");
  };

  const handleCompleteSafety = () => {
    localStorage.setItem(getSafetyShiftStorageKey(selectedMachineId), "1");
    refreshSafetyFlags();
    showToast(`Treinamento de Segurança 3D concluído para ${machineBay.code}. Selecione a OP!`);
    setStep("select_op");
  };

  const handleSelectOpAndStartCut = async (op: OrdemProducao) => {
    try {
      await selectActiveOpForMachine(op.id, selectedMachineId);
      setSelectedOpId(op.id);
      localStorage.setItem(STORAGE_ACTIVE_OP_KEY, op.id);
      await loadOps();
      setStep("operation");
      showToast(`OP ${op.numeroOp} (${op.cliente || ""}) selecionada na ${machineBay.code}.`);
    } catch (err) {
      console.error(err);
      showToast("Erro ao selecionar OP ativa.", true);
    }
  };

  // Grava lote de residuos e atualiza contagem da bobina anterior
  const commitBobinaSession = useCallback(
    async (
      targetMachineId: string,
      currentBobina: string,
      currentCounts: Record<WasteType, number>,
      cutPieces: number,
      nextBobinaCode?: string,
      sobraOpts?: { teveSobra: boolean; pesoRealDevolucaoKg: number | null }
    ): Promise<OrdemProducao | null> => {
      const total =
        currentCounts.falha_tecelagem +
        currentCounts.falha_corte +
        currentCounts.emenda;
      const cleanBobina = normalizeManualBobinaInput(currentBobina).normalized;
      if (cleanBobina) {
        const bobinaCheck = validateBobinaCode(cleanBobina);
        if (!bobinaCheck.isValid) {
          playPokaYokeBeep("error");
          showToast(
            `Poka-Yoke: ${bobinaCheck.errorMessage || "Bobina inválida bloqueada"}`,
            true,
            4500
          );
          return null;
        }
      }

      let updatedOpResult: OrdemProducao | null = null;
      setIsCommitting(true);
      try {
        if (activeOp && cleanBobina) {
          // Fluxo Corte BB (Sandbox Local): grava corte da bobina + sobra + residuos somente no arquivo local sem sujar Supabase
          const dwInfoForBobina =
            activeBobinaDwInfo?.bobina === cleanBobina ? activeBobinaDwInfo : null;
          const res = await recordBobinaCutForOp({
            opId: activeOp.id,
            machineId: targetMachineId,
            bobinaNumero: cleanBobina,
            quantidadePecasCortadas: cutPieces,
            falhaTecelagem: currentCounts.falha_tecelagem,
            falhaCorte: currentCounts.falha_corte,
            emenda: currentCounts.emenda,
            pesoRealBobinaKg: dwInfoForBobina?.pesoKg ?? null,
            metrosBobinaDw: dwInfoForBobina?.metros ?? null,
            codigoTearDw: dwInfoForBobina?.codigoTear ?? null,
            teveSobra: sobraOpts?.teveSobra ?? false,
            pesoRealDevolucaoKg: sobraOpts?.pesoRealDevolucaoKg ?? null,
          });
          setAllOps(res.snapshot.ops);
          if (res.snapshot.bobinaSaldos) {
            setBobinaSaldos(res.snapshot.bobinaSaldos);
          }
          updatedOpResult = res.updatedOp;
        } else if (total > 0 && cleanBobina) {
          const toSave: WasteRecordInput[] = [];
          if (currentCounts.falha_tecelagem > 0) {
            toSave.push({
              machineId: targetMachineId,
              wasteType: "falha_tecelagem",
              quantity: currentCounts.falha_tecelagem,
              bobinaNumero: cleanBobina,
              notes: `Lote Bobina ${cleanBobina}`,
            });
          }
          if (currentCounts.falha_corte > 0) {
            toSave.push({
              machineId: targetMachineId,
              wasteType: "falha_corte",
              quantity: currentCounts.falha_corte,
              bobinaNumero: cleanBobina,
              notes: `Lote Bobina ${cleanBobina}`,
            });
          }
          if (currentCounts.emenda > 0) {
            toSave.push({
              machineId: targetMachineId,
              wasteType: "emenda",
              quantity: currentCounts.emenda,
              bobinaNumero: cleanBobina,
              notes: `Lote Bobina ${cleanBobina}`,
            });
          }
          await createBatchWasteRecords(toSave);
        }
      } catch (err) {
        console.error("Erro ao gravar lote/pecas da bobina:", err);
        showToast("Erro ao gravar dados da bobina.", true);
      } finally {
        setIsCommitting(false);
      }

      const zeroCounts: Record<WasteType, number> = {
        falha_tecelagem: 0,
        falha_corte: 0,
        emenda: 0,
      };
      setCounts(zeroCounts);
      localStorage.removeItem(STORAGE_PENDING_COUNTS_KEY);

      if (nextBobinaCode !== undefined) {
        setActiveBobina(nextBobinaCode);
        if (nextBobinaCode) {
          localStorage.setItem(STORAGE_BOBINA_KEY, nextBobinaCode);
        } else {
          localStorage.removeItem(STORAGE_BOBINA_KEY);
        }
      }

      return updatedOpResult;
    },
    [activeBobinaDwInfo, activeOp, showToast]
  );

  // Transicao para a nova bobina — Poka-Yoke: exige quantidade da bobina anterior antes se houver bobina ativa!
  const initiateTransitionToBobina = useCallback(
    (validBobina: string) => {
      if (validBobina === activeBobina) {
        showToast(`A Bobina ${validBobina} já é a bobina ativa atual.`);
        setIsScannerOpen(false);
        return;
      }

      setIsScannerOpen(false);
      setWarningBobina(null);

      // POKA-YOKE OBRIGATÓRIO: Se já havia uma bobina ativa na máquina, bloqueia exigindo peças cortadas dela!
      if (activeBobina && activeBobina.trim()) {
        playPokaYokeBeep("error");
        setCutQuantityModal({
          bobinaAnterior: activeBobina,
          nextBobina: validBobina,
          isBlockingNext: true,
        });
        return;
      }

      // Primeira bobina da OP (sem bobina anterior ativa)
      setActiveBobina(validBobina);
      localStorage.setItem(STORAGE_BOBINA_KEY, validBobina);
      setTransitionData({
        previousBobina: "",
        previousTotal: 0,
        previousBreakdown: { falha_tecelagem: 0, falha_corte: 0, emenda: 0 },
        newBobina: validBobina,
      });
    },
    [activeBobina, showToast]
  );

  // Callback ao confirmar quantidade de peças cortadas e sobra da bobina anterior no Poka-Yoke
  const handleConfirmBobinaCutQuantity = async ({
    quantidadePecas,
    teveSobra,
    pesoRealDevolucaoKg,
  }: BobinaCutConfirmPayload) => {
    if (!cutQuantityModal) return;
    const { bobinaAnterior, nextBobina } = cutQuantityModal;
    const prevCounts = { ...counts };
    const prevTotal =
      prevCounts.falha_tecelagem + prevCounts.falha_corte + prevCounts.emenda;

    const updatedOp = await commitBobinaSession(
      selectedMachineId,
      bobinaAnterior,
      prevCounts,
      quantidadePecas,
      nextBobina ?? "",
      { teveSobra, pesoRealDevolucaoKg }
    );

    setCutQuantityModal(null);

    if (
      updatedOp &&
      updatedOp.quantidadeCortada >= updatedOp.quantidadeProgramada &&
      updatedOp.statusOp !== "concluida"
    ) {
      playPokaYokeBeep("success");
      setTargetReachedOp(updatedOp);
      return;
    }

    setTransitionData({
      previousBobina: bobinaAnterior,
      previousTotal: prevTotal,
      previousCutPieces: quantidadePecas,
      previousBreakdown: prevCounts,
      newBobina: nextBobina || "",
    });
  };

  // Sucesso na leitura de etiqueta (câmera, modal ou leitor USB)
  const handleScanSuccess = useCallback(
    async (code: string) => {
      const raw = code.trim();
      if (!raw) return;
      const cleanCode = normalizeManualBobinaInput(raw).normalized;

      const validation = validateBobinaCode(cleanCode);
      if (!validation.isValid) {
        playPokaYokeBeep("error");
        showToast(`Poka-Yoke: ${validation.errorMessage || "Leitura errada"}`, true, 4500);
        return;
      }

      const validBobina = validation.cleanFilteredCode;
      if (validBobina === activeBobina) {
        showToast(`A Bobina ${validBobina} já é a bobina ativa atual.`);
        setIsScannerOpen(false);
        return;
      }

      // Consulta primeiro no DW em tempo real (peso_kg + tear) com fallback no Supabase
      let existsInDwOrSupabase = false;
      try {
        const dwRes = await fetch(`/api/dw/teares?bobina=${encodeURIComponent(validBobina)}`);
        if (dwRes.ok) {
          const dwJson = await dwRes.json();
          if (dwJson?.success && dwJson.exists) {
            existsInDwOrSupabase = true;
            if (dwJson.record) {
              setActiveBobinaDwInfo({
                bobina: validBobina,
                pesoKg: dwJson.record.pesoKg ?? null,
                metros: dwJson.record.metrosBobina ?? null,
                codigoTear: dwJson.record.codigoTear ?? null,
                artigo: dwJson.record.artigoTecido ?? null,
              });
            }
          }
        }
      } catch {
        // Fallback para check direto Supabase
      }

      if (!existsInDwOrSupabase) {
        const check = await checkBobinaInSupabase(validBobina);
        if (!check.exists) {
          setIsScannerOpen(false);
          setWarningAction("next_bobina");
          setWarningBobina(validBobina);
          return;
        }
      }

      initiateTransitionToBobina(validBobina);
    },
    [activeBobina, initiateTransitionToBobina, showToast]
  );

  const handleConfirmWarning = async () => {
    if (!warningBobina) return;
    const code = warningBobina;
    setWarningBobina(null);

    if (warningAction === "correct_active") {
      setActiveBobina(code);
      localStorage.setItem(STORAGE_BOBINA_KEY, code);
      showToast(`Código corrigido para: ${code} (confirmado pelo operador)`);
    } else {
      initiateTransitionToBobina(code);
    }
  };

  const handleCancelWarning = () => {
    setWarningBobina(null);
    if (warningAction === "correct_active") {
      setIsEditModalOpen(true);
    } else {
      setIsScannerOpen(true);
    }
  };

  const handleSaveCorrectedBobina = async (newCode: string) => {
    const clean = normalizeManualBobinaInput(newCode).normalized;
    if (!clean) return;
    const validation = validateBobinaCode(clean);
    if (!validation.isValid) {
      playPokaYokeBeep("error");
      showToast(`Poka-Yoke: ${validation.errorMessage || "Código inválido"}`, true, 4500);
      return;
    }
    const validClean = validation.cleanFilteredCode;
    const check = await checkBobinaInSupabase(validClean);
    if (!check.exists) {
      setIsEditModalOpen(false);
      setWarningAction("correct_active");
      setWarningBobina(validClean);
      return;
    }
    setActiveBobina(validClean);
    localStorage.setItem(STORAGE_BOBINA_KEY, validClean);
    showToast(`Código corrigido para: ${validClean} (contagem mantida)`);
  };

  const handleConfirmCancel = () => {
    setCounts({ falha_tecelagem: 0, falha_corte: 0, emenda: 0 });
    localStorage.removeItem(STORAGE_PENDING_COUNTS_KEY);
    setActiveBobina("");
    localStorage.removeItem(STORAGE_BOBINA_KEY);
    setIsCancelModalOpen(false);
    showToast("Apontamento cancelado. Contadores descartados.");
  };

  const finishOpAndReturnToSelection = async (opToFinish: OrdemProducao) => {
    try {
      setIsFinishingOp(true);
      const res = await finishOrdemProducao(opToFinish.id);
      setAllOps(res.snapshot.ops);
      setTargetReachedOp(null);
      setSelectedOpId(null);
      localStorage.removeItem(STORAGE_ACTIVE_OP_KEY);
      setStep("select_op");
      showToast(`OP ${opToFinish.numeroOp} encerrada e contabilizada! Escolha a próxima OP.`);
    } catch (err) {
      console.error(err);
      showToast("Erro ao finalizar OP.", true);
    } finally {
      setIsFinishingOp(false);
    }
  };

  const handleFinishOpAndReturn = async () => {
    if (!targetReachedOp) return;
    await finishOpAndReturnToSelection(targetReachedOp);
  };

  // Listener global de leitor de codigo de barras apenas na etapa "operation"
  useEffect(() => {
    if (step !== "operation") return;

    let buffer = "";
    let lastKeyTime = Date.now();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        isScannerOpen ||
        isEditModalOpen ||
        isCancelModalOpen ||
        isItModalOpen ||
        Boolean(warningBobina) ||
        Boolean(cutQuantityModal) ||
        Boolean(targetReachedOp) ||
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
          const validation = validateAndFilterBobinaRaw(rawBuffer);
          if (!validation.isValid) {
            playPokaYokeBeep("error");
            showToast(`Poka-Yoke: ${validation.errorMessage || "Leitura errada"}`, true, 4500);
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
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    step,
    handleScanSuccess,
    isScannerOpen,
    isEditModalOpen,
    isCancelModalOpen,
    isItModalOpen,
    warningBobina,
    cutQuantityModal,
    targetReachedOp,
    showToast,
  ]);

  const handleIncrement = (wasteType: WasteType) => {
    if (!activeBobina || !activeBobina.trim()) {
      setIsScannerOpen(true);
      playPokaYokeBeep("error");
      showToast("Bipe ou informe a bobina antes de apontar peças!", true);
      return;
    }
    setCounts((prev) => {
      const next = { ...prev, [wasteType]: prev[wasteType] + 1 };
      localStorage.setItem(STORAGE_PENDING_COUNTS_KEY, JSON.stringify(next));
      return next;
    });
  };

  const handleDecrement = (wasteType: WasteType) => {
    setCounts((prev) => {
      if (prev[wasteType] <= 0) return prev;
      const next = { ...prev, [wasteType]: prev[wasteType] - 1 };
      localStorage.setItem(STORAGE_PENDING_COUNTS_KEY, JSON.stringify(next));
      return next;
    });
  };

  const totalBobinaDefects =
    counts.falha_tecelagem + counts.falha_corte + counts.emenda;

  const activeOpPct = activeOp
    ? Math.min(100, (activeOp.quantidadeCortada / Math.max(1, activeOp.quantidadeProgramada)) * 100)
    : 0;

  return (
    <div className="fixed inset-0 w-full h-full overflow-hidden flex flex-col p-1.5 sm:p-2 gap-1.5 select-none bg-slate-100/95">
      {/* Cabeçalho Superior Unificado Adaptado por Etapa */}
      <header className="chrome-card bg-white px-2.5 sm:px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 shrink-0 border border-slate-200/90 shadow-sm">
        {/* Esquerda: Identificador Rafitec + Volta ao Painel Geral */}
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/"
            className="flex items-center gap-2 group cursor-pointer"
            title="Voltar ao Painel Geral"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-2xl glossy-pill-blue flex items-center justify-center text-white shadow-xs shrink-0 group-hover:scale-105 transition-transform">
              <Tablet className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="font-heading font-black text-xs sm:text-sm text-slate-950 leading-none">
                  Rafitec
                </span>
              </div>
              <span className="block text-[9px] sm:text-[10px] font-bold text-slate-600 leading-tight mt-0.5 whitespace-nowrap">
                Mauricio Grigol
              </span>
            </div>
          </Link>

          {/* Navegacao rápida do passo atual */}
          {step !== "sector_3d" && (
            <button
              type="button"
              onClick={() => setStep("sector_3d")}
              className="glossy-pill glossy-pill-white px-2.5 py-1 text-[11px] font-black text-slate-900 border border-slate-300 gap-1 cursor-pointer"
              title="Voltar ao Mapa 3D do Setor e trocar máquina"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-sky-700" />
              <span>{machineBay.code}</span>
            </button>
          )}
        </div>

        {/* Centro: Contexto da Etapa Ativa */}
        {step === "sector_3d" && (
          <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs font-black text-slate-800">
            <span>Passo 1 de 4: Escolha sua Máquina no Setor 3D</span>
          </div>
        )}

        {step === "safety_3d" && (
          <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-xs font-black text-amber-950">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-700" />
            <span>Passo 2 de 4: Treinamento Obrigatório de Segurança ({machineBay.code})</span>
          </div>
        )}

        {step === "select_op" && (
          <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-sky-50 border border-sky-200 text-xs font-black text-sky-900">
            <ClipboardList className="w-3.5 h-3.5 text-sky-700" />
            <span>Passo 3 de 4: Selecione a OP da Máquina ({machineBay.code})</span>
          </div>
        )}

        {step === "operation" && activeOp && (
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => setStep("select_op")}
              className="flex items-center gap-2 px-3 py-1 rounded-xl bg-sky-50/90 hover:bg-sky-100 border border-sky-300 transition-colors cursor-pointer min-w-0 max-w-sm"
              title="Clique para trocar a Ordem de Produção ativa"
            >
              <div className="text-left min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-mono font-black text-sky-950">
                  <span>OP {activeOp.numeroOp}</span>
                  <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-900 text-[9px] font-black shrink-0">
                    {formatIsoDatePtBr(activeOp.dataProgramacao, true)}
                  </span>
                  <span className="text-slate-400">•</span>
                  <span className="truncate text-slate-700">{activeOp.cliente || "—"}</span>
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <div className="w-20 sm:w-28 h-1.5 rounded-full bg-white border border-sky-200 overflow-hidden">
                    <div
                      className={cn(
                        "h-full transition-all",
                        activeOpPct >= 100 ? "bg-emerald-500" : "bg-sky-600"
                      )}
                      style={{ width: `${activeOpPct}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono font-black text-sky-900 whitespace-nowrap">
                    {activeOp.quantidadeCortada.toLocaleString("pt-BR")}/
                    {activeOp.quantidadeProgramada.toLocaleString("pt-BR")} ({activeOpPct.toFixed(0)}%)
                  </span>
                  {activeBobina && capacidadeAtivaPecas !== null && (
                    <span
                      className={cn(
                        "hidden md:inline-flex items-center px-1.5 py-0.5 rounded font-mono font-black text-[9.5px] whitespace-nowrap",
                        capacidadeAtivaPecas >
                          Math.max(0, activeOp.quantidadeProgramada - activeOp.quantidadeCortada)
                          ? "bg-emerald-100 text-emerald-950 border border-emerald-300"
                          : "bg-indigo-100 text-indigo-950 border border-indigo-200"
                      )}
                      title="Capacidade teorica da bobina vs faltante da OP"
                    >
                      {capacidadeAtivaPecas >
                      Math.max(0, activeOp.quantidadeProgramada - activeOp.quantidadeCortada)
                        ? `Cap ${capacidadeAtivaPecas} • Sobra na OP`
                        : `Cap ${capacidadeAtivaPecas} pçs`}
                    </span>
                  )}
                </div>
              </div>
              <ClipboardList className="w-4 h-4 text-sky-700 shrink-0" />
            </button>

            <button
              type="button"
              disabled={isFinishingOp}
              onClick={() => finishOpAndReturnToSelection(activeOp)}
              className="glossy-pill bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 text-[11px] font-black gap-1 cursor-pointer shadow-xs shrink-0 border border-emerald-700"
              title="Encerrar esta OP agora para contabilizar em OPs Finalizadas"
            >
              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              <span className="hidden sm:inline">Encerrar OP</span>
            </button>
          </div>
        )}

        {/* Direita: Botão IT, Segurança, Bobina e Contadores */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 flex-wrap">
          {(step === "operation" || step === "select_op") && (
            <>
              <button
                type="button"
                onClick={() => setIsItModalOpen(true)}
                className="glossy-pill glossy-pill-blue px-2.5 sm:px-3 py-1 text-xs font-black text-white gap-1 cursor-pointer shadow-xs"
                title="Abrir Instrução de Trabalho 3D (IT 027 06 rev. 11) + Fotos Reais"
              >
                <BookOpen className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>IT</span>
              </button>

              <button
                type="button"
                onClick={() => setStep("safety_3d")}
                className="glossy-pill glossy-pill-white px-2.5 py-1 text-xs font-black text-slate-900 border border-slate-300 gap-1 cursor-pointer"
                title="Rever Treinamento de Segurança 3D"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span className="hidden lg:inline">Segurança</span>
              </button>
            </>
          )}

          {step === "operation" && (
            <>
              {activeBobina ? (
                <div className="flex items-center gap-1 sm:gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsEditModalOpen(true)}
                    className="glossy-pill glossy-pill-white flex items-center gap-1 px-2.5 py-1 text-slate-950 cursor-pointer shadow-xs border border-slate-300"
                    title="Corrigir código da bobina atual"
                  >
                    <QrCode className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                    <span className="font-mono font-black text-xs max-w-[90px] truncate">
                      {activeBobina}
                    </span>
                    {pesoEntradaAtivaKg !== null && (
                      <span
                        className={cn(
                          "hidden lg:inline px-1.5 py-0.5 rounded font-mono text-[10px] font-black border",
                          currentBobinaSaldo
                            ? "bg-amber-50 border-amber-300 text-amber-950"
                            : "bg-emerald-50 border-emerald-200 text-emerald-900"
                        )}
                        title={
                          currentBobinaSaldo
                            ? "Saldo real de sobra desta bobina"
                            : "Peso real da bobina vindo do Data Warehouse"
                        }
                      >
                        {currentBobinaSaldo ? "Saldo: " : ""}
                        {pesoEntradaAtivaKg.toLocaleString("pt-BR", {
                          maximumFractionDigits: 1,
                        })}{" "}
                        kg
                      </span>
                    )}
                    {capacidadeAtivaPecas !== null && (
                      <span
                        className="hidden xl:inline px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 font-mono text-[10px] font-black text-indigo-950"
                        title={`Capacidade estimada: ${capacidadeAtivaPecas} pçs (${metrosEntradaAtiva?.toFixed(1) || "—"} m)`}
                      >
                        Cap: {capacidadeAtivaPecas} pçs
                      </span>
                    )}
                    <Edit3 className="w-3 h-3 text-sky-700" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setCutQuantityModal({
                        bobinaAnterior: activeBobina,
                        nextBobina: null,
                        isBlockingNext: false,
                      })
                    }
                    className="glossy-pill glossy-pill-white flex items-center gap-1 px-2.5 py-1 text-emerald-900 border border-emerald-300 cursor-pointer text-xs font-black shadow-xs"
                    title="Informar quantidade de peças cortadas desta bobina"
                  >
                    <PackageCheck className="w-3.5 h-3.5 text-emerald-700" />
                    <span className="hidden sm:inline">Inf. Qtd.</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsCancelModalOpen(true)}
                    className="glossy-pill glossy-pill-white flex items-center gap-1 px-2.5 py-1 text-rose-800 border-rose-200 cursor-pointer text-xs font-black shadow-xs"
                    title="Cancelar e descartar contadores desta bobina"
                  >
                    <Ban className="w-3.5 h-3.5 text-rose-600" />
                    <span className="hidden xl:inline">Cancelar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsScannerOpen(true)}
                    className="glossy-pill glossy-pill-amber flex items-center gap-1 px-2.5 sm:px-3 py-1 cursor-pointer text-xs font-black shadow-xs"
                    title="Bipar nova bobina (Poka-Yoke exigirá quantidade cortada da atual)"
                  >
                    <QrCode className="w-3.5 h-3.5 text-slate-950" />
                    <span>Nova Bobina</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsScannerOpen(true)}
                  className="glossy-pill glossy-pill-amber flex items-center gap-1.5 px-3.5 py-1.5 text-slate-950 font-black cursor-pointer shadow-sm text-xs"
                >
                  <QrCode className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Bipar Bobina</span>
                </button>
              )}

              <div className="hidden 2xl:flex items-center px-3 py-1 rounded-full glossy-pill glossy-pill-navy text-xs font-mono font-black text-white shadow-xs">
                {totalBobinaDefects} pçs
              </div>
            </>
          )}

          {step === "operation" && activeOp && (
            <span
              className="hidden xl:inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-black text-emerald-900"
              title="Testes locais gravados apenas no arquivo de simulação sem alterar a base oficial no Supabase"
            >
              Simulação Local Segura
            </span>
          )}

          <PwaInstallButton mode="terminal" />
        </div>
      </header>

      {/* Feedback Toast Flutuante */}
      {toastMessage && (
        <div
          className={cn(
            "fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl font-heading font-black text-xs sm:text-sm shadow-2xl flex items-center gap-2.5 border-2 animate-in fade-in slide-in-from-top-3 duration-200 pointer-events-none max-w-[92vw]",
            toastMessage.isError
              ? "bg-rose-700 text-white border-rose-900"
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

      {/* PASSO 1: VISÃO 3D DO SETOR DE CORTE */}
      {step === "sector_3d" && (
        <SetorCorte3D
          ops={allOps}
          selectedMachineId={selectedMachineId || null}
          safetyCompletedMap={safetyMap}
          onSelectMachine={handleSelectMachineOnMap}
          onConfirmMachine={handleStartSafetyForMachine}
          onSkipToOps={handleGoToOpsDirectly}
        />
      )}

      {/* PASSO 2: TREINAMENTO 3D DE SEGURANÇA (SOB DEMANDA PARA A MÁQUINA ESCOLHIDA) */}
      {step === "safety_3d" && (
        <MaquinaCB3D
          key={`safety-${machineBay.id}`}
          machineCode={machineBay.code}
          modo="seguranca"
          dados={machine3DDados}
          safetyAlreadyCompleted={Boolean(safetyMap[machineBay.id])}
          onCompleteSafety={handleCompleteSafety}
          onClose={() => setStep("sector_3d")}
        />
      )}

      {/* PASSO 3: SELEÇÃO DE OP DA MÁQUINA (COM GPU 3D DESMONTADA) */}
      {step === "select_op" && (
        <OpSelectionScreen
          machineId={selectedMachineId}
          machineCode={machineBay.code}
          ops={machineOps}
          onSelectOp={handleSelectOpAndStartCut}
          onBackToSector={() => setStep("sector_3d")}
          onOpenSafety={() => setStep("safety_3d")}
          onOpenIt={() => setIsItModalOpen(true)}
        />
      )}

      {/* PASSO 4: TELA OPERACIONAL DE LANÇAMENTO DE RESÍDUOS E BOBINAS (0% USO DE GPU 3D) */}
      {step === "operation" && (
        <>
          {!activeOp && (
            <div className="bg-sky-50 border-2 border-sky-400 rounded-xl px-4 py-2 flex items-center justify-between gap-2 text-sky-950 shrink-0">
              <span className="text-xs sm:text-sm font-black">
                Nenhuma OP selecionada no momento. Selecione uma OP para acompanhar o progresso de corte.
              </span>
              <button
                type="button"
                onClick={() => setStep("select_op")}
                className="glossy-pill glossy-pill-blue px-3 py-1 text-xs font-black text-white cursor-pointer"
              >
                Escolher OP
              </button>
            </div>
          )}

          {!activeBobina && (
            <div className="bg-amber-100 border-2 border-amber-400 rounded-xl px-3 sm:px-4 py-1.5 sm:py-2 flex items-center justify-between gap-2 text-amber-950 shrink-0 shadow-sm animate-pulse">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-black truncate">
                <QrCode className="w-4 h-4 sm:w-5 sm:h-5 text-amber-800 shrink-0" />
                <span className="truncate">
                  Nenhuma bobina identificada. Bipe ou digite a bobina para liberar os apontamentos da OP.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsScannerOpen(true)}
                className="px-3 sm:px-4 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-black text-xs shadow-md border border-amber-700 cursor-pointer whitespace-nowrap shrink-0"
              >
                Bipar Bobina
              </button>
            </div>
          )}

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
        </>
      )}

      {/* MODAL SOB DEMANDA: INSTRUÇÃO DE TRABALHO 3D (IT 027 06 rev. 11) + FOTOS REAIS */}
      {isItModalOpen && (
        <div className="fixed inset-0 z-50 flex flex-col p-2 sm:p-4 bg-slate-950/85 backdrop-blur-sm">
          <div className="chrome-card bg-white flex-1 min-h-0 flex flex-col p-3 sm:p-4 gap-2 border-2 border-sky-400 shadow-2xl">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl glossy-pill-blue text-white flex items-center justify-center">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-heading font-black text-sm sm:text-base text-slate-950 leading-none">
                    Instrução de Trabalho 3D — {machineBay.code} (IT 027 06 rev. 11)
                  </h2>
                  <p className="text-[11px] font-bold text-slate-600 mt-0.5">
                    21 etapas com fotos reais da operação e tela IHM simulada
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsItModalOpen(false)}
                className="glossy-pill glossy-pill-white px-3 py-1.5 text-xs font-black text-slate-900 border border-slate-300 gap-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Fechar IT</span>
              </button>
            </div>

            <MaquinaCB3D
              key={`it-${machineBay.id}`}
              machineCode={machineBay.code}
              modo="it"
              dados={machine3DDados}
              onClose={() => setIsItModalOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Modais da Operação e Poka-Yokes */}
      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScanSuccess={handleScanSuccess}
      />

      <EditBobinaModal
        isOpen={isEditModalOpen}
        currentBobina={activeBobina}
        onClose={() => setIsEditModalOpen(false)}
        onSave={handleSaveCorrectedBobina}
      />

      <CancelBobinaModal
        isOpen={isCancelModalOpen}
        bobinaNumero={activeBobina}
        totalCounts={totalBobinaDefects}
        breakdown={counts}
        onClose={() => setIsCancelModalOpen(false)}
        onConfirmCancel={handleConfirmCancel}
      />

      <BobinaWarningModal
        isOpen={Boolean(warningBobina)}
        bobinaCode={warningBobina || ""}
        onConfirm={handleConfirmWarning}
        onCancel={handleCancelWarning}
      />

      <BobinaCutQuantityModal
        isOpen={Boolean(cutQuantityModal)}
        bobinaAnterior={cutQuantityModal?.bobinaAnterior || ""}
        nextBobinaPendente={cutQuantityModal?.nextBobina || null}
        pendingCounts={counts}
        activeOp={activeOp}
        pesoBobinaDwKg={
          cutQuantityModal && activeBobinaDwInfo?.bobina === cutQuantityModal.bobinaAnterior
            ? activeBobinaDwInfo.pesoKg
            : null
        }
        metrosBobinaDw={
          cutQuantityModal && activeBobinaDwInfo?.bobina === cutQuantityModal.bobinaAnterior
            ? activeBobinaDwInfo.metros
            : null
        }
        codigoTearDw={
          cutQuantityModal && activeBobinaDwInfo?.bobina === cutQuantityModal.bobinaAnterior
            ? activeBobinaDwInfo.codigoTear
            : null
        }
        saldoAnterior={
          cutQuantityModal ? bobinaSaldos[cutQuantityModal.bobinaAnterior] || null : null
        }
        isBlockingNextBobina={cutQuantityModal?.isBlockingNext ?? true}
        onConfirmQuantity={handleConfirmBobinaCutQuantity}
        onCancel={() => setCutQuantityModal(null)}
      />

      <OpTargetReachedModal
        op={targetReachedOp}
        isFinishing={isFinishingOp}
        onFinishAndSelectNext={handleFinishOpAndReturn}
        onKeepOpen={() => setTargetReachedOp(null)}
      />

      <BobinaTransitionModal
        data={transitionData}
        onClose={() => setTransitionData(null)}
      />
    </div>
  );
}
