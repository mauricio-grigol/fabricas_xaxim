"use client";

import React, { useEffect } from "react";
import { AlertTriangle, Trash2, ArrowLeft, ShieldAlert, Scissors, Layers } from "lucide-react";

interface CancelBobinaModalProps {
  isOpen: boolean;
  bobinaNumero: string;
  totalCounts: number;
  breakdown: {
    falha_tecelagem: number;
    falha_corte: number;
    emenda: number;
  };
  onClose: () => void;
  onConfirmCancel: () => void;
}

export function CancelBobinaModal({
  isOpen,
  bobinaNumero,
  totalCounts,
  breakdown,
  onClose,
  onConfirmCancel,
}: CancelBobinaModalProps) {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 border-2 border-rose-400 shadow-2xl space-y-4 max-h-[94dvh] overflow-y-auto my-auto animate-in zoom-in-95 duration-150">
        {/* Cabeçalho de Alerta */}
        <div className="text-center space-y-2 pb-1">
          <div className="inline-flex p-3 rounded-2xl bg-rose-100 text-rose-700 border-2 border-rose-300 shadow-sm">
            <AlertTriangle className="w-8 h-8 stroke-[2.5]" />
          </div>
          <div>
            <h2 className="font-heading font-black text-xl sm:text-2xl text-slate-900 tracking-tight">
              Deseja realmente cancelar?
            </h2>
            <p className="text-xs sm:text-sm text-rose-600 font-bold mt-1">
              As informações serão perdidas permanentemente!
            </p>
          </div>
        </div>

        {/* Detalhes do que será descartado */}
        <div className="p-3.5 sm:p-4 rounded-2xl border-2 border-slate-200 bg-slate-50 space-y-2 text-xs">
          <div className="flex items-center justify-between text-slate-700 font-medium">
            <span>Bobina em andamento:</span>
            <span className="font-mono font-black text-sm text-slate-900 bg-white px-2 py-0.5 rounded-lg border border-slate-300">
              {bobinaNumero || "Não identificada"}
            </span>
          </div>

          <div className="flex items-center justify-between text-slate-700 font-medium">
            <span>Total de peças apontadas:</span>
            <span className="font-mono font-black text-sm text-rose-700">
              {totalCounts} peças
            </span>
          </div>

          {totalCounts > 0 && (
            <div className="grid grid-cols-3 gap-1.5 pt-1.5 border-t border-slate-200 text-[10px] font-bold text-center">
              <div className="p-1.5 rounded-lg bg-white border border-slate-200">
                <span className="text-slate-500 block font-medium">Tecelagem</span>
                <span className="text-rose-900 font-black">{breakdown.falha_tecelagem} pçs</span>
              </div>
              <div className="p-1.5 rounded-lg bg-white border border-slate-200">
                <span className="text-slate-500 block font-medium">Corte</span>
                <span className="text-amber-900 font-black">{breakdown.falha_corte} pçs</span>
              </div>
              <div className="p-1.5 rounded-lg bg-white border border-slate-200">
                <span className="text-slate-500 block font-medium">Emenda</span>
                <span className="text-cyan-900 font-black">{breakdown.emenda} pçs</span>
              </div>
            </div>
          )}

          <p className="text-[11px] text-slate-500 font-medium text-center pt-1">
            Nenhum dado deste lote será gravado no banco de dados. A tela será reiniciada.
          </p>
        </div>

        {/* Botoes de Decisao Tatil */}
        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            autoFocus
            className="flex-1 h-12 sm:h-14 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-heading font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 border-2 border-slate-300 cursor-pointer active:scale-95 transition-all shadow-sm"
          >
            <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
            <span>Não, Voltar</span>
          </button>

          <button
            type="button"
            onClick={onConfirmCancel}
            className="flex-1 h-12 sm:h-14 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-heading font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 border-2 border-rose-700 cursor-pointer active:scale-95 transition-all shadow-lg shadow-rose-600/25"
          >
            <Trash2 className="w-4 h-4 stroke-[2.5]" />
            <span>Sim, Cancelar</span>
          </button>
        </div>

        {/* Rodape Institucional */}
        <div className="text-center pt-1 text-[11px] font-bold text-slate-400">
          ResíduoBag F1 • Desenvolvido por <span className="text-slate-600 font-black">Mauricio Grigol</span>
        </div>
      </div>
    </div>
  );
}