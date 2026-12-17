"use client";

import React from "react";
import { ArrowRight, CheckCircle2, ClipboardList, Play } from "lucide-react";
import { OrdemProducao } from "@/types/pcp";

interface OpTargetReachedModalProps {
  op: OrdemProducao | null;
  onFinishAndSelectNext: () => void;
  onKeepOpen: () => void;
  isFinishing?: boolean;
}

export function OpTargetReachedModal({
  op,
  onFinishAndSelectNext,
  onKeepOpen,
  isFinishing = false,
}: OpTargetReachedModalProps) {
  if (!op) return null;

  const pct = Math.min(
    100,
    (op.quantidadeCortada / Math.max(1, op.quantidadeProgramada)) * 100
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="chrome-card max-w-lg w-full p-5 sm:p-6 space-y-5 border-2 border-emerald-400 shadow-2xl bg-white">
        <div className="text-center space-y-2.5">
          <div className="inline-flex p-3.5 rounded-2xl bg-gradient-to-b from-emerald-500 to-emerald-600 text-white shadow-lg shadow-emerald-500/30 border border-emerald-400">
            <CheckCircle2 className="w-9 h-9 stroke-[2.5]" />
          </div>
          <div>
            <span className="px-3 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 text-[10px] font-black uppercase tracking-wider">
              Meta da OP Atingida ({pct.toFixed(0)}%)
            </span>
            <h2 className="font-heading font-black text-xl sm:text-2xl text-slate-950 mt-2">
              OP {op.numeroOp} Finalizou a Quantidade Programada!
            </h2>
            <p className="text-xs sm:text-sm font-bold text-slate-600 mt-1">
              Cliente: <strong className="text-slate-950">{op.cliente || "—"}</strong>
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-300 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono font-black text-emerald-950">
            <span>PRODUÇÃO ACUMULADA</span>
            <span className="text-base">
              {op.quantidadeCortada.toLocaleString("pt-BR")} /{" "}
              {op.quantidadeProgramada.toLocaleString("pt-BR")} pçs
            </span>
          </div>
          <div className="w-full h-3 rounded-full bg-white border border-emerald-300 overflow-hidden">
            <div className="h-full bg-emerald-500 w-full" />
          </div>
          <p className="text-[11px] font-bold text-emerald-900 text-center pt-1">
            Deseja encerrar esta OP agora para contabilizar em OPs Finalizadas? Todas as peças apontadas ficam apenas nesta OP e nenhuma próxima OP abre sozinha.
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            disabled={isFinishing}
            onClick={onFinishAndSelectNext}
            className="glossy-pill glossy-pill-blue w-full py-3.5 px-5 text-sm sm:text-base font-black text-white gap-2 shadow-lg cursor-pointer"
          >
            <ClipboardList className="w-5 h-5" />
            <span>
              {isFinishing
                ? "Encerrando OP..."
                : "Encerrar OP e Selecionar Próxima"}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            disabled={isFinishing}
            onClick={onKeepOpen}
            className="glossy-pill glossy-pill-white w-full py-3 px-4 text-xs sm:text-sm font-black text-slate-800 border border-slate-300 gap-1.5 cursor-pointer"
          >
            <Play className="w-4 h-4 text-slate-600" />
            <span>Manter esta OP Aberta (Apontar Peças Extras)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
