"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Delete,
  Layers,
  PackageCheck,
  QrCode,
  Scale,
  Scissors,
  ShieldAlert,
} from "lucide-react";
import { BobinaSaldoSobra, OrdemProducao } from "@/types/pcp";
import { WasteType } from "@/types/waste";
import { cn } from "@/lib/utils";
import { playPokaYokeBeep } from "@/lib/audio-feedback";
import {
  computeBobinaCapacityPieces,
  computeBobinaMassBalance,
} from "@/lib/pcp/componente-parser";

export interface BobinaCutConfirmPayload {
  quantidadePecas: number;
  teveSobra: boolean;
  pesoRealDevolucaoKg: number | null;
}

interface BobinaCutQuantityModalProps {
  isOpen: boolean;
  bobinaAnterior: string;
  nextBobinaPendente?: string | null;
  pendingCounts: Record<WasteType, number>;
  activeOp: OrdemProducao | null;
  pesoBobinaDwKg?: number | null;
  metrosBobinaDw?: number | null;
  codigoTearDw?: string | null;
  saldoAnterior?: BobinaSaldoSobra | null;
  onConfirmQuantity: (payload: BobinaCutConfirmPayload) => Promise<void>;
  onCancel?: () => void;
  isBlockingNextBobina?: boolean;
}

export function BobinaCutQuantityModal(props: BobinaCutQuantityModalProps) {
  if (!props.isOpen) return null;
  return (
    <BobinaCutQuantityModalInner
      key={`${props.bobinaAnterior}-${props.nextBobinaPendente ?? ""}`}
      {...props}
    />
  );
}

function parseBrDecimal(raw: string): number | null {
  const clean = raw.trim().replace(",", ".");
  if (!clean) return null;
  const n = Number(clean);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function BobinaCutQuantityModalInner({
  bobinaAnterior,
  nextBobinaPendente,
  pendingCounts,
  activeOp,
  pesoBobinaDwKg = null,
  metrosBobinaDw = null,
  codigoTearDw = null,
  saldoAnterior = null,
  onConfirmQuantity,
  onCancel,
  isBlockingNextBobina = true,
}: BobinaCutQuantityModalProps) {
  const [digits, setDigits] = useState("");
  const [devolucaoDigits, setDevolucaoDigits] = useState("");
  const [sobraMode, setSobraMode] = useState<"auto" | "manual_sim" | "manual_nao">("auto");
  const [activeInput, setActiveInput] = useState<"qty" | "devolucao">("qty");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const qty = Number(digits) || 0;
  const totalDefeitos =
    pendingCounts.falha_tecelagem + pendingCounts.falha_corte + pendingCounts.emenda;
  const totalUsada = qty + totalDefeitos;

  const pesoEntradaKg =
    saldoAnterior && saldoAnterior.pesoSaldoRealKg > 0
      ? saldoAnterior.pesoSaldoRealKg
      : pesoBobinaDwKg;
  const metrosEntrada =
    saldoAnterior?.metrosSaldoEstimado && saldoAnterior.metrosSaldoEstimado > 0
      ? saldoAnterior.metrosSaldoEstimado
      : metrosBobinaDw;

  const corteCm = activeOp?.comprimentoCm ?? null;
  const pesoUnitG = activeOp?.pesoTeoricoUnitarioG ?? null;
  const capacidadeMax = computeBobinaCapacityPieces(metrosEntrada, corteCm);

  const currentCut = activeOp?.quantidadeCortada ?? 0;
  const programada = activeOp?.quantidadeProgramada ?? 0;
  const faltamOp = activeOp ? Math.max(0, programada - currentCut) : null;
  const projectedCut = currentCut + qty;
  const projectedPct =
    programada > 0 ? Math.min(100, (projectedCut / programada) * 100) : 0;

  // Sugere sobra automaticamente quando ha capacidade restante relevante na bobina (>= 2 pçs de folga)
  const autoSugereSobra =
    capacidadeMax !== null &&
    capacidadeMax > 0 &&
    qty > 0 &&
    totalUsada <= Math.max(0, capacidadeMax - 2);

  const teveSobra =
    sobraMode === "manual_sim"
      ? true
      : sobraMode === "manual_nao"
      ? false
      : autoSugereSobra;

  const devolucaoParsed = parseBrDecimal(devolucaoDigits);

  const balance = computeBobinaMassBalance({
    comprimentoCm: corteCm,
    pesoUnitarioG: pesoUnitG,
    pesoEntradaKg,
    metrosEntrada,
    quantidadeBoas: qty,
    quantidadeResiduos: totalDefeitos,
    teveSobra,
    pesoRealDevolucaoKg: devolucaoParsed,
  });

  const handleToggleSobra = (hasLeftover: boolean) => {
    setError(null);
    setSobraMode(hasLeftover ? "manual_sim" : "manual_nao");
    setActiveInput(hasLeftover ? "devolucao" : "qty");
  };

  const appendKey = (k: string) => {
    setError(null);
    if (activeInput === "devolucao" && teveSobra) {
      setDevolucaoDigits((prev) => {
        if (k === ".") {
          if (prev.includes(".") || prev.includes(",")) return prev;
          return prev === "" ? "0." : `${prev}.`;
        }
        if (prev.length >= 7) return prev;
        if (prev === "0") return k;
        return prev + k;
      });
      return;
    }

    if (k === ".") return;
    setDigits((prev) => {
      if (prev.length >= 6) return prev;
      if (prev === "0") return k;
      return prev + k;
    });
  };

  const handleClearActive = () => {
    setError(null);
    if (activeInput === "devolucao" && teveSobra) {
      setDevolucaoDigits("");
    } else {
      setDigits("");
    }
  };

  const handleBackspaceActive = () => {
    setError(null);
    if (activeInput === "devolucao" && teveSobra) {
      setDevolucaoDigits((prev) => prev.slice(0, -1));
    } else {
      setDigits((prev) => prev.slice(0, -1));
    }
  };

  const quickAdd = (delta: number) => {
    setError(null);
    setActiveInput("qty");
    setDigits((prev) => String(Math.min(999999, (Number(prev) || 0) + delta)));
  };

  const quickSetQty = (targetQty: number) => {
    setError(null);
    setActiveInput("qty");
    setDigits(String(Math.max(0, Math.round(targetQty))));
  };

  const handleConfirm = async (allowZero = false) => {
    if (!allowZero && qty <= 0) {
      playPokaYokeBeep("error");
      setActiveInput("qty");
      setError("Informe a quantidade de peças boas cortadas desta bobina antes de avançar.");
      return;
    }
    if (teveSobra && pesoEntradaKg !== null && devolucaoParsed === null) {
      playPokaYokeBeep("error");
      setActiveInput("devolucao");
      setError(
        "Informe o peso real da devolução (kg) medido na balança ou selecione 'Bobina Acabou (0 kg)'."
      );
      return;
    }
    if (
      teveSobra &&
      devolucaoParsed !== null &&
      pesoEntradaKg !== null &&
      devolucaoParsed > pesoEntradaKg * 1.15
    ) {
      playPokaYokeBeep("error");
      setActiveInput("devolucao");
      setError(
        `Peso da devolução (${devolucaoParsed.toFixed(1)} kg) não pode ultrapassar a entrada da bobina (${pesoEntradaKg.toFixed(1)} kg).`
      );
      return;
    }
    try {
      setIsSaving(true);
      await onConfirmQuantity({
        quantidadePecas: qty,
        teveSobra,
        pesoRealDevolucaoKg: teveSobra ? devolucaoParsed : 0,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Erro ao salvar quantidade da bobina.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-3 bg-slate-950/85 backdrop-blur-sm animate-in fade-in duration-150 overflow-y-auto">
      <div className="chrome-card max-w-xl w-full p-3.5 sm:p-5 space-y-2.5 max-h-[96dvh] overflow-y-auto my-auto border-2 border-amber-400 shadow-2xl bg-white">
        {/* Cabeçalho Poka-Yoke Bloqueante */}
        <div className="flex items-start gap-2.5 pb-2 border-b border-slate-200">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-b from-amber-400 to-amber-600 text-slate-950 flex items-center justify-center shrink-0 shadow-md border border-amber-300">
            <AlertTriangle className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[9.5px] font-black uppercase tracking-wider">
                Poka-Yoke Obrigatório
              </span>
              {saldoAnterior && saldoAnterior.pesoSaldoRealKg > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-950 text-[9.5px] font-black uppercase">
                  Bobina Parcial (Saldo: {saldoAnterior.pesoSaldoRealKg.toFixed(1)} kg)
                </span>
              )}
              {isBlockingNextBobina && nextBobinaPendente && (
                <span className="text-[10.5px] font-mono font-black text-sky-800 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-md">
                  Próxima bipada: {nextBobinaPendente}
                </span>
              )}
            </div>
            <h2 className="font-heading font-black text-sm sm:text-base text-slate-950 mt-0.5 leading-tight">
              Apontamento de Peças e Sobra da Bobina Anterior
            </h2>
            <p className="text-[11px] font-bold text-slate-600 mt-0.5">
              Bobina{" "}
              <strong className="font-mono text-slate-950 underline">{bobinaAnterior}</strong>
              {codigoTearDw ? ` (${codigoTearDw})` : ""} — informe as peças boas cortadas e se houve sobra/devolução.
            </p>
          </div>
        </div>

        {/* Resumo Bobina + Capacidade Teórica + Prévia OP */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <div className="flex items-center justify-between text-[9.5px] uppercase font-black text-slate-500">
              <span>Entrada & Capacidade (DW)</span>
              <QrCode className="w-3.5 h-3.5 text-sky-600" />
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono font-black text-xs text-slate-950 truncate">
                {pesoEntradaKg !== null
                  ? `${pesoEntradaKg.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kg`
                  : "Peso DW —"}
                {metrosEntrada !== null
                  ? ` • ${metrosEntrada.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m`
                  : ""}
              </span>
              {capacidadeMax !== null && (
                <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-950 border border-indigo-200 font-mono font-black text-[10px] shrink-0">
                  Cap.: {capacidadeMax} pçs
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-[10px] font-bold text-slate-700">
              <span className="inline-flex items-center gap-0.5 text-rose-700">
                <ShieldAlert className="w-3 h-3" /> FT: {pendingCounts.falha_tecelagem}
              </span>
              <span className="inline-flex items-center gap-0.5 text-amber-700">
                <Scissors className="w-3 h-3" /> FC: {pendingCounts.falha_corte}
              </span>
              <span className="inline-flex items-center gap-0.5 text-sky-700">
                <Layers className="w-3 h-3" /> EM: {pendingCounts.emenda}
              </span>
            </div>
          </div>

          {activeOp && (
            <div className="p-2.5 rounded-xl bg-sky-50/80 border border-sky-200 space-y-1">
              <div className="flex items-center justify-between text-[9.5px] uppercase font-black text-sky-800">
                <span>Prévia OP {activeOp.numeroOp}</span>
                <span>{projectedPct.toFixed(1)}%</span>
              </div>
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-mono font-black text-xs sm:text-sm text-slate-950">
                  {currentCut.toLocaleString("pt-BR")} +{" "}
                  <span className="text-sky-700">{qty.toLocaleString("pt-BR")}</span> /{" "}
                  {programada.toLocaleString("pt-BR")}
                </span>
                {faltamOp !== null && faltamOp > 0 && (
                  <button
                    type="button"
                    onClick={() => quickSetQty(faltamOp)}
                    className="px-1.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-mono font-black text-[9.5px] cursor-pointer shrink-0 shadow-xs"
                    title="Preencher exatamente a quantidade restante para fechar a OP"
                  >
                    Fechar OP ({faltamOp})
                  </button>
                )}
              </div>
              <div className="w-full h-1.5 rounded-full bg-white border border-sky-200 overflow-hidden">
                <div
                  className={cn(
                    "h-full transition-all duration-150",
                    projectedCut >= programada ? "bg-emerald-500" : "bg-sky-600"
                  )}
                  style={{ width: `${projectedPct}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Visor Numérico Grande + Batimento de Massa / Sobra */}
        <div className="px-3.5 py-2 rounded-2xl bg-slate-950 border-2 border-slate-800 text-white space-y-1.5 shadow-inner">
          <button
            type="button"
            onClick={() => setActiveInput("qty")}
            className={cn(
              "w-full flex items-center justify-between text-left rounded-xl px-2 py-1 transition-all cursor-pointer",
              activeInput === "qty" ? "bg-slate-900 ring-1 ring-amber-400/70" : "hover:bg-slate-900/60"
            )}
          >
            <div>
              <span className="text-[10px] uppercase tracking-wider font-black text-sky-400 block">
                Peças Boas Cortadas Nesta Bobina
              </span>
              <span className="text-[10px] font-bold text-slate-400">
                Total c/ resíduos: {totalUsada} pçs
                {pesoUnitG !== null
                  ? ` • Unit.: ${pesoUnitG.toLocaleString("pt-BR", {
                      maximumFractionDigits: 0,
                    })} g`
                  : ""}
                {balance.metrosConsumidos !== null
                  ? ` • ${balance.metrosConsumidos.toFixed(1)} m`
                  : ""}
              </span>
            </div>
            <div className="font-mono font-black text-3xl sm:text-4xl tracking-tight text-amber-400">
              {digits || "0"}
            </div>
          </button>

          {/* Seletor Sem Sobra vs Sobrou Bobina / Devolução */}
          <div className="pt-1 border-t border-slate-800 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleToggleSobra(false)}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-[10.5px] font-black transition-all cursor-pointer border",
                  !teveSobra
                    ? "bg-sky-600 text-white border-sky-400 shadow"
                    : "bg-slate-900 text-slate-400 border-slate-700 hover:text-white"
                )}
              >
                Bobina Acabou (0 kg Sobra)
              </button>
              <button
                type="button"
                onClick={() => handleToggleSobra(true)}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-[10.5px] font-black transition-all cursor-pointer border",
                  teveSobra
                    ? "bg-amber-500 text-slate-950 border-amber-300 shadow"
                    : "bg-slate-900 text-slate-400 border-slate-700 hover:text-white"
                )}
              >
                Sobrou Bobina / Devolução
              </button>
            </div>

            {balance.erroPesoBobinaKg !== null && balance.erroPesoBobinaPct !== null && (
              <span
                className={cn(
                  "px-2 py-0.5 rounded font-mono text-[10.5px] font-black",
                  Math.abs(balance.erroPesoBobinaPct) <= 5
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                    : Math.abs(balance.erroPesoBobinaPct) <= 8
                    ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                    : "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                )}
              >
                Erro (Peso Virtual): {balance.erroPesoBobinaKg >= 0 ? "+" : ""}
                {balance.erroPesoBobinaKg.toLocaleString("pt-BR", {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}{" "}
                kg ({balance.erroPesoBobinaPct >= 0 ? "+" : ""}
                {balance.erroPesoBobinaPct.toFixed(1)}%)
              </span>
            )}
          </div>

          {/* Bloco de Cálculo Automático de Sobra & Peso Real da Devolução */}
          {teveSobra && (
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-400/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="space-y-0.5 text-[10.5px] font-mono">
                <div className="text-amber-300 font-black uppercase flex items-center gap-1">
                  <Scale className="w-3.5 h-3.5" />
                  Sobra Calculada Automática
                </div>
                <div className="text-slate-200 font-bold">
                  Esperado:{" "}
                  <strong className="text-white">
                    {balance.pesoSobraEsperadaKg !== null
                      ? `${balance.pesoSobraEsperadaKg.toLocaleString("pt-BR", {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 1,
                        })} kg`
                      : "—"}
                  </strong>
                  {balance.metrosSobraEsperada !== null
                    ? ` (~${balance.metrosSobraEsperada.toFixed(1)} m)`
                    : ""}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <label className="text-[10px] font-black uppercase text-amber-200 whitespace-nowrap">
                  Peso Real Devol. (kg):
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={devolucaoDigits}
                  onFocus={() => setActiveInput("devolucao")}
                  onClick={() => setActiveInput("devolucao")}
                  onChange={(e) => {
                    setError(null);
                    setActiveInput("devolucao");
                    const clean = e.target.value.replace(/[^0-9.,]/g, "");
                    setDevolucaoDigits(clean);
                  }}
                  placeholder={
                    balance.pesoSobraEsperadaKg !== null
                      ? balance.pesoSobraEsperadaKg.toFixed(1)
                      : "0.0"
                  }
                  className={cn(
                    "w-24 px-2 py-1 rounded-lg bg-slate-900 font-mono font-black text-base text-right text-amber-300 outline-none border-2",
                    activeInput === "devolucao"
                      ? "border-amber-400 ring-2 ring-amber-400/30"
                      : "border-slate-700"
                  )}
                />
              </div>
            </div>
          )}

          {/* Resumo Fechamento Consumido x Teórico */}
          {(balance.pesoTeoricoTotalKg !== null || balance.pesoRealConsumidoKg !== null) && (
            <div className="pt-1 border-t border-slate-800 flex items-center justify-between gap-2 text-[10px] font-mono font-bold text-slate-300 flex-wrap">
              <span>
                Calc. (Boas+Res.):{" "}
                <strong className="text-white">
                  {balance.pesoTeoricoTotalKg !== null
                    ? `${balance.pesoTeoricoTotalKg.toFixed(1)} kg`
                    : "—"}
                </strong>
              </span>
              <span>
                Consumido Real:{" "}
                <strong className="text-sky-300">
                  {balance.pesoRealConsumidoKg !== null
                    ? `${balance.pesoRealConsumidoKg.toFixed(1)} kg`
                    : "—"}
                </strong>
              </span>
              <span>
                Líq. Peças Boas:{" "}
                <strong className="text-emerald-300">
                  {balance.pesoRealLiquidoPecasKg !== null
                    ? `${balance.pesoRealLiquidoPecasKg.toFixed(1)} kg`
                    : "—"}
                </strong>
              </span>
            </div>
          )}
        </div>

        {error && (
          <div className="p-2 rounded-xl bg-rose-50 border border-rose-400 text-rose-900 text-xs font-black">
            {error}
          </div>
        )}

        {/* Teclado Industrial Tátil + Atalhos */}
        <div className="space-y-1.5">
          <div className="grid grid-cols-3 gap-1.5">
            {[50, 100, 250].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => quickAdd(val)}
                className="py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-900 font-mono font-black text-xs cursor-pointer active:scale-95"
              >
                +{val} pçs
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => appendKey(d)}
                className="h-9 sm:h-10 rounded-xl glossy-pill-white border border-slate-300 font-mono font-black text-lg text-slate-950 cursor-pointer active:scale-95"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={handleClearActive}
              className="h-9 sm:h-10 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 font-heading font-black text-xs text-slate-800 cursor-pointer active:scale-95"
            >
              Limpar
            </button>
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => appendKey("0")}
                className={cn(
                  "h-9 sm:h-10 rounded-xl glossy-pill-white border border-slate-300 font-mono font-black text-lg text-slate-950 cursor-pointer active:scale-95",
                  !(activeInput === "devolucao" && teveSobra) && "col-span-2"
                )}
              >
                0
              </button>
              {activeInput === "devolucao" && teveSobra && (
                <button
                  type="button"
                  onClick={() => appendKey(".")}
                  className="h-9 sm:h-10 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-300 font-mono font-black text-lg text-amber-950 cursor-pointer active:scale-95"
                >
                  .
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={handleBackspaceActive}
              className="h-9 sm:h-10 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 flex items-center justify-center text-slate-800 cursor-pointer active:scale-95"
              title="Apagar último dígito"
            >
              <Delete className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Botões de Confirmação */}
        <div className="flex flex-col sm:flex-row items-center gap-2 pt-0.5">
          {!isBlockingNextBobina && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              disabled={isSaving}
              className="glossy-pill glossy-pill-white w-full sm:w-auto px-4 py-2.5 text-xs font-black text-slate-800 border border-slate-300 cursor-pointer"
            >
              Cancelar
            </button>
          )}

          {totalDefeitos > 0 && qty === 0 && (
            <button
              type="button"
              onClick={() => handleConfirm(true)}
              disabled={isSaving}
              className="glossy-pill glossy-pill-white w-full sm:w-auto px-4 py-2.5 text-xs font-black text-amber-900 border border-amber-300 cursor-pointer"
            >
              0 pçs boas (só resíduo)
            </button>
          )}

          <button
            type="button"
            disabled={isSaving || qty <= 0}
            onClick={() => handleConfirm(false)}
            className="flex-1 glossy-pill glossy-pill-blue w-full py-2.5 px-5 text-sm font-black text-white gap-2 cursor-pointer disabled:opacity-40 shadow-lg"
          >
            {isSaving ? (
              <span>Salvando lote e atualizando OP...</span>
            ) : nextBobinaPendente ? (
              <>
                <PackageCheck className="w-5 h-5" />
                <span>Salvar {qty} pçs e Iniciar {nextBobinaPendente}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            ) : (
              <>
                <Check className="w-5 h-5 stroke-[3]" />
                <span>Confirmar {qty} Peças Cortadas</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
