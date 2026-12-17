"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Check,
  Clock,
  Play,
  PlayCircle,
  ShieldAlert,
  ShieldCheck,
  Square,
  Tablet,
  X,
} from "lucide-react";
import {
  EXTRUSAO_CATEGORY_META,
  EXTRUSAO_STOP_REASONS,
  EXTRUSORAS_CATALOG,
  resolveExtrusoraSpec,
} from "@/lib/pcp/extrusao-catalog";
import {
  cancelExtrusaoStoppage,
  computeElapsedSeconds,
  fetchExtrusaoState,
  formatDurationClock,
  stopExtrusaoStoppage,
  subscribeExtrusaoChanges,
  toggleExtrusaoStoppage,
} from "@/lib/supabase/extrusao-service";
import { ExtrusaoSafetyModal } from "@/components/terminal/extrusao-safety-modal";
import {
  ExtrusaoActiveStoppage,
  ExtrusaoStoppageRecord,
  ExtrusaoStopReasonSpec,
} from "@/types/extrusao";
import {
  cn,
  formatTimeExact,
  getCurrentShift,
  getLocalDateKey,
} from "@/lib/utils";

const ExtrusaoSeguranca3D = dynamic(
  () => import("@/components/terminal/extrusao-seguranca-3d"),
  { ssr: false }
);

function getSafetyKey(machineId: string): string {
  const dateKey = getLocalDateKey(new Date());
  const shiftId = getCurrentShift().id;
  return `rafitec_extrusao_seg_${machineId}_${dateKey}_${shiftId}`;
}

export function ExtrusaoTabletView() {
  const [selectedNum, setSelectedNum] = useState<number>(1);
  const [activeStoppages, setActiveStoppages] = useState<ExtrusaoActiveStoppage[]>([]);
  const [stoppages, setStoppages] = useState<ExtrusaoStoppageRecord[]>([]);
  const [isSafetyModalOpen, setIsSafetyModalOpen] = useState(false);
  const [isTraining3DOpen, setIsTraining3DOpen] = useState(false);
  const [safetyMap, setSafetyMap] = useState<Record<string, boolean>>({});
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isBusy, setIsBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);

  const selectedMachine = useMemo(
    () => resolveExtrusoraSpec(selectedNum),
    [selectedNum]
  );

  // Le parametro inicial da URL (?extrusora=1..8&seguranca=1&treinamento=1)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const t = setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      const extParam = params.get("extrusora");
      const segParam = params.get("seguranca");
      const treinoParam = params.get("treinamento");
      if (extParam) {
        const resolved = resolveExtrusoraSpec(extParam);
        setSelectedNum(resolved.numero);
      }
      if (treinoParam === "1") {
        setIsTraining3DOpen(true);
      } else if (segParam === "1") {
        setIsSafetyModalOpen(true);
      }

      const nextSafety: Record<string, boolean> = {};
      for (const ext of EXTRUSORAS_CATALOG) {
        if (localStorage.getItem(getSafetyKey(ext.id)) === "1") {
          nextSafety[ext.id] = true;
        }
      }
      setSafetyMap(nextSafety);
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const showToast = useCallback((text: string, isError = false) => {
    setToast({ text, isError });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    let active = true;
    const syncState = () => {
      fetchExtrusaoState()
        .then((snap) => {
          if (!active) return;
          setActiveStoppages(snap.activeStoppages);
          setStoppages(snap.stoppages);
        })
        .catch(() => {
          // Erro silencioso em polling de fallback
        });
    };
    syncState();
    const unsub = subscribeExtrusaoChanges(syncState);
    return () => {
      active = false;
      unsub();
    };
  }, []);

  // Atualiza o cronômetro a cada 1s enquanto houver qualquer parada ativa
  useEffect(() => {
    if (activeStoppages.length === 0) return;
    const tick = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [activeStoppages.length]);

  const activeForSelected = useMemo(
    () => activeStoppages.find((a) => a.machineId === selectedMachine.id) || null,
    [activeStoppages, selectedMachine.id]
  );

  const todayKey = useMemo(() => getLocalDateKey(new Date()), []);
  const machineTodayStoppages = useMemo(
    () =>
      stoppages.filter(
        (s) => s.machineId === selectedMachine.id && s.programDate === todayKey
      ),
    [stoppages, selectedMachine.id, todayKey]
  );

  const handleToggleReason = async (reason: ExtrusaoStopReasonSpec) => {
    if (isBusy) return;
    try {
      setIsBusy(true);
      const res = await toggleExtrusaoStoppage(selectedMachine.id, reason.id);
      setActiveStoppages(res.snapshot.activeStoppages);
      setStoppages(res.snapshot.stoppages);
      if (res.active?.startedAt) {
        setNowMs(Date.parse(res.active.startedAt));
      }

      if (res.event === "stopped" && res.savedRecord) {
        showToast(
          `Parada salva (${selectedMachine.code}): ${res.savedRecord.reasonLabel} • ${formatDurationClock(
            res.savedRecord.durationSeconds
          )}`
        );
      } else if (res.event === "started") {
        if (res.savedRecord) {
          showToast(
            `${res.savedRecord.reasonLabel} salvo (${formatDurationClock(
              res.savedRecord.durationSeconds
            )}). Cronômetro iniciado: ${reason.label}`
          );
        } else {
          showToast(`Cronômetro iniciado (${selectedMachine.code}): ${reason.label}`);
        }
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erro ao registrar cronômetro",
        true
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleStopActive = async () => {
    if (!activeForSelected || isBusy) return;
    try {
      setIsBusy(true);
      const res = await stopExtrusaoStoppage(
        selectedMachine.id,
        activeForSelected.reasonId
      );
      setActiveStoppages(res.snapshot.activeStoppages);
      setStoppages(res.snapshot.stoppages);
      if (res.savedRecord) {
        showToast(
          `Tempo salvo: ${res.savedRecord.reasonLabel} • ${formatDurationClock(
            res.savedRecord.durationSeconds
          )}`
        );
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erro ao parar cronômetro",
        true
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleCancelActive = async () => {
    if (!activeForSelected || isBusy) return;
    try {
      setIsBusy(true);
      const snap = await cancelExtrusaoStoppage(selectedMachine.id);
      setActiveStoppages(snap.activeStoppages);
      setStoppages(snap.stoppages);
      showToast(`Cronômetro cancelado sem gravar parada na ${selectedMachine.code}.`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Erro ao cancelar cronômetro",
        true
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmSafety = () => {
    localStorage.setItem(getSafetyKey(selectedMachine.id), "1");
    setSafetyMap((prev) => ({ ...prev, [selectedMachine.id]: true }));
    setIsSafetyModalOpen(false);
    showToast(`Instrução de Segurança confirmada para ${selectedMachine.label}!`);
  };

  const handleCompleteTraining3D = () => {
    localStorage.setItem(getSafetyKey(selectedMachine.id), "1");
    setSafetyMap((prev) => ({ ...prev, [selectedMachine.id]: true }));
    setIsTraining3DOpen(false);
    showToast(`Treinamento 3D de Segurança concluído para ${selectedMachine.label}!`);
  };

  const isSafetyConfirmed = Boolean(safetyMap[selectedMachine.id]);

  return (
    <div className="min-h-[100dvh] bg-slate-100 flex flex-col p-2 sm:p-3 gap-2.5 select-none">
      {/* Cabeçalho Tablet da Extrusão */}
      <header className="chrome-card bg-white px-3 py-2.5 border border-slate-200 flex flex-wrap items-center justify-between gap-2.5 shadow-sm">
        <div className="flex items-center gap-2.5">
          <Link
            href={`/?fabrica=f1&setor=extrusao&extrusora=${selectedMachine.numero}`}
            className="glossy-pill glossy-pill-white px-3 py-1.5 text-xs font-black text-slate-900 border border-slate-300 gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-sky-700" />
            <span>Voltar ao 3D</span>
          </Link>

          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shadow-xs">
              <Tablet className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div>
              <div className="font-heading font-black text-sm text-slate-950 leading-none">
                Rafitec • Modo Tablet Extrusão
              </div>
              <div className="text-[11px] font-bold text-slate-600 mt-0.5">
                Placa #{selectedMachine.numero} ({selectedMachine.code}) • Paradas &amp; Segurança
              </div>
            </div>
          </div>
        </div>

        {/* Seletor Tátil Rápido das 8 Extrusoras (1..8) */}
        <div className="flex items-center gap-1 flex-wrap">
          {EXTRUSORAS_CATALOG.map((ext) => {
            const isSel = ext.numero === selectedNum;
            const activeStop = activeStoppages.find((a) => a.machineId === ext.id);
            return (
              <button
                key={ext.id}
                type="button"
                onClick={() => setSelectedNum(ext.numero)}
                className={cn(
                  "px-2.5 py-1.5 rounded-xl text-xs font-black border-2 transition-all cursor-pointer inline-flex items-center gap-1",
                  isSel
                    ? "bg-slate-950 border-amber-500 text-white shadow-sm"
                    : activeStop
                    ? "bg-rose-50 border-rose-400 text-rose-900"
                    : "bg-slate-50 border-slate-200 text-slate-800 hover:border-slate-400"
                )}
              >
                <span
                  className={cn(
                    "w-2 h-2 rounded-full",
                    activeStop ? "bg-rose-500 animate-pulse" : "bg-emerald-500"
                  )}
                />
                <span>#{ext.numero}</span>
              </button>
            );
          })}
        </div>

        {/* Botões de Treinamento 3D, Instrução NR-12 e Atalho Dashboard */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setIsTraining3DOpen(true)}
            className={cn(
              "glossy-pill px-3.5 py-2 text-xs font-black gap-1.5 cursor-pointer shadow-sm",
              isSafetyConfirmed
                ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                : "glossy-pill-amber text-slate-950 border border-amber-600"
            )}
          >
            {isSafetyConfirmed ? (
              <ShieldCheck className="w-4 h-4" />
            ) : (
              <PlayCircle className="w-4 h-4 stroke-[2.5]" />
            )}
            <span>Treinamento 3D Segurança</span>
          </button>

          <button
            type="button"
            onClick={() => setIsSafetyModalOpen(true)}
            className="glossy-pill glossy-pill-white px-3 py-2 text-xs font-black text-slate-900 border border-slate-300 gap-1.5 cursor-pointer shadow-xs"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-amber-600 stroke-[2.5]" />
            <span>Instrução NR-12</span>
          </button>

          <Link
            href="/?fabrica=f1&setor=extrusao&visao=dashboard"
            className="glossy-pill glossy-pill-blue px-3 py-2 text-xs font-black text-white gap-1.5 shadow-sm"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Dashboard Setor</span>
          </Link>
        </div>
      </header>

      {/* Banner Toast */}
      {toast && (
        <div
          className={cn(
            "fixed bottom-5 right-5 z-40 px-4 py-3 rounded-2xl shadow-2xl border-2 flex items-center gap-2.5 font-bold text-xs sm:text-sm max-w-md",
            toast.isError
              ? "bg-rose-700 text-white border-rose-900"
              : "bg-slate-950 text-white border-amber-400"
          )}
        >
          {toast.isError ? (
            <ShieldAlert className="w-4 h-4 text-rose-200 shrink-0" />
          ) : (
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Barra de Status em Tempo Real da Extrusora Selecionada */}
      {activeForSelected ? (
        <section className="rounded-2xl bg-rose-700 text-white border-2 border-rose-900 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center animate-pulse shrink-0">
              <Clock className="w-6 h-6 text-amber-300" />
            </div>
            <div>
              <div className="text-[11px] font-black uppercase tracking-wider text-rose-200">
                Cronômetro em Andamento • {selectedMachine.label} (Placa #{selectedMachine.numero})
              </div>
              <div className="font-heading font-black text-base sm:text-xl leading-tight">
                {activeForSelected.reasonLabel}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 ml-auto">
            <div className="px-4 py-1.5 rounded-xl bg-slate-950/75 border border-rose-400 font-mono font-black text-2xl sm:text-3xl tracking-wider text-amber-300">
              {formatDurationClock(
                computeElapsedSeconds(activeForSelected.startedAt, nowMs)
              )}
            </div>

            <button
              type="button"
              disabled={isBusy}
              onClick={handleStopActive}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-amber-50 text-rose-900 font-black text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              <Square className="w-4 h-4 fill-current" />
              <span>Parar e Salvar</span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={handleCancelActive}
              className="w-9 h-9 rounded-xl bg-rose-800 hover:bg-rose-900 text-rose-100 inline-flex items-center justify-center cursor-pointer"
              title="Cancelar cronômetro sem gravar"
              aria-label="Cancelar cronômetro sem gravar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl bg-emerald-50 border-2 border-emerald-300 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-emerald-950">
          <div className="flex items-center gap-2.5">
            <Activity className="w-5 h-5 text-emerald-700 shrink-0" />
            <div className="text-xs sm:text-sm font-black">
              {selectedMachine.label} (Placa #{selectedMachine.numero}) em operação — toque em um motivo abaixo para iniciar o cronômetro e toque novamente para encerrar e salvar.
            </div>
          </div>
          <span className="text-xs font-mono font-black px-2.5 py-1 rounded-lg bg-white border border-emerald-300">
            Hoje: {machineTodayStoppages.length} parada(s)
          </span>
        </section>
      )}

      {/* Grade Tátil com 1 Botão com Cronômetro para Cada um dos 18 Motivos */}
      <main className="flex-1 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
        {EXTRUSAO_STOP_REASONS.map((reason) => {
          const isRunning = activeForSelected?.reasonId === reason.id;
          const catMeta = EXTRUSAO_CATEGORY_META[reason.category];
          const elapsedSec = isRunning
            ? computeElapsedSeconds(activeForSelected.startedAt, nowMs)
            : 0;

          return (
            <button
              key={reason.id}
              type="button"
              disabled={isBusy}
              onClick={() => handleToggleReason(reason)}
              className={cn(
                "rounded-2xl border-2 p-3 text-left flex flex-col justify-between gap-2.5 transition-all cursor-pointer shadow-sm active:scale-[0.98] min-h-[116px]",
                isRunning
                  ? "bg-rose-600 border-rose-900 text-white shadow-xl ring-4 ring-amber-400/70"
                  : "bg-white border-slate-200 hover:border-amber-500 text-slate-950 hover:shadow-md"
              )}
            >
              <div className="flex items-center justify-between gap-1.5 w-full">
                <span
                  className={cn(
                    "px-2 py-0.5 rounded-full text-[10px] font-black border",
                    isRunning
                      ? "bg-slate-950/60 text-amber-300 border-rose-300"
                      : catMeta.pillClass
                  )}
                >
                  {reason.categoryLabel}
                </span>
                <span
                  className={cn(
                    "font-mono font-black text-[11px]",
                    isRunning ? "text-rose-100" : "text-slate-400"
                  )}
                >
                  #{String(reason.code).padStart(2, "0")}
                </span>
              </div>

              <div className="font-heading font-black text-xs sm:text-sm leading-snug">
                {reason.label}
              </div>

              <div
                className={cn(
                  "flex items-center justify-between gap-2 pt-1.5 border-t w-full",
                  isRunning ? "border-rose-400/60" : "border-slate-100"
                )}
              >
                <span
                  className={cn(
                    "inline-flex items-center gap-1 font-mono font-black text-sm",
                    isRunning ? "text-amber-300" : "text-slate-600"
                  )}
                >
                  {isRunning ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>{formatDurationClock(elapsedSec)}</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 text-amber-600 fill-current" />
                      <span>00:00</span>
                    </>
                  )}
                </span>

                <span
                  className={cn(
                    "text-[10px] font-black uppercase tracking-wide",
                    isRunning ? "text-white" : "text-slate-500"
                  )}
                >
                  {isRunning ? "Parar e salvar" : "Iniciar"}
                </span>
              </div>
            </button>
          );
        })}
      </main>

      {/* Histórico Rápido das Últimas Paradas Desta Extrusora */}
      <footer className="chrome-card bg-white p-3 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="font-black text-slate-700 flex items-center gap-2">
          <Clock className="w-4 h-4 text-amber-600" />
          <span>Últimos registros ({selectedMachine.code}):</span>
        </div>
        {machineTodayStoppages.length === 0 ? (
          <span className="text-slate-500 font-semibold">
            Nenhuma parada encerrada registrada hoje para esta máquina ainda.
          </span>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            {machineTodayStoppages.slice(0, 5).map((rec) => (
              <span
                key={rec.id}
                className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 font-semibold text-slate-800 inline-flex items-center gap-1.5"
              >
                <span className="font-black">{rec.reasonLabel}</span>
                <span className="font-mono font-black text-amber-700">
                  {formatDurationClock(rec.durationSeconds)}
                </span>
                <span className="text-[10px] text-slate-500">
                  ({formatTimeExact(rec.endedAt)})
                </span>
              </span>
            ))}
          </div>
        )}
      </footer>

      <ExtrusaoSafetyModal
        isOpen={isSafetyModalOpen}
        machine={selectedMachine}
        alreadyConfirmed={isSafetyConfirmed}
        onConfirm={handleConfirmSafety}
        onOpenTraining3D={() => {
          setIsSafetyModalOpen(false);
          setIsTraining3DOpen(true);
        }}
        onClose={() => setIsSafetyModalOpen(false)}
      />

      {isTraining3DOpen && (
        <ExtrusaoSeguranca3D
          machine={selectedMachine}
          alreadyConfirmed={isSafetyConfirmed}
          onCompleteSafety={handleCompleteTraining3D}
          onClose={() => setIsTraining3DOpen(false)}
        />
      )}
    </div>
  );
}
