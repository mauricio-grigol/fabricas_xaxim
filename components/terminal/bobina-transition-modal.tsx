"use client";

import React, { useEffect } from "react";
import { CheckCircle2, ArrowDown, QrCode, ShieldAlert, Scissors, Layers, Check } from "lucide-react";

export interface BobinaTransitionData {
  previousBobina: string;
  previousTotal: number;
  previousBreakdown: {
    falha_tecelagem: number;
    falha_corte: number;
    emenda: number;
  };
  newBobina: string;
}

interface BobinaTransitionModalProps {
  data: BobinaTransitionData | null;
  onClose: () => void;
}

export function BobinaTransitionModal({
  data,
  onClose,
}: BobinaTransitionModalProps) {
  // Permite fechar pressionando Enter ou Espaço
  useEffect(() => {
    if (!data) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [data, onClose]);

  if (!data) return null;

  const hadPreviousBobina = Boolean(data.previousBobina && data.previousBobina.trim());
  const hadSavedRecords = hadPreviousBobina && data.previousTotal > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 border-2 border-emerald-400 shadow-2xl space-y-4 max-h-[94dvh] overflow-y-auto my-auto animate-in zoom-in-95 duration-200">
        {/* Cabeçalho do Pop-up */}
        <div className="text-center space-y-2 pb-1">
          <div className="inline-flex p-3 rounded-2xl bg-emerald-100 text-emerald-800 border-2 border-emerald-300 shadow-sm">
            <CheckCircle2 className="w-8 h-8 stroke-[2.5]" />
          </div>
          <div>
            <h2 className="font-heading font-black text-xl sm:text-2xl text-slate-950 tracking-tight">
              {hadSavedRecords
                ? "Bobina Salva com Sucesso!"
                : "Nova Bobina Iniciada!"}
            </h2>
            <p className="text-xs sm:text-sm text-slate-800 font-bold">
              Transição automática de lote operacional
            </p>
          </div>
        </div>

        {/* Card da Bobina Anterior (se houver dados salvos) */}
        {hadSavedRecords && (
          <div className="p-3.5 sm:p-4 rounded-2xl border-2 border-emerald-300 bg-emerald-50/80 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-emerald-950 uppercase tracking-wider">
                Bobina Anterior Salva no Banco:
              </span>
              <span className="px-2 py-0.5 rounded-lg text-xs font-mono font-black bg-emerald-700 text-white shadow-sm">
                {data.previousBobina}
              </span>
            </div>

            <p className="text-xs text-emerald-950 font-black">
              Total de <span className="text-sm font-black text-emerald-950 underline">{data.previousTotal} peças</span> com defeito gravadas com sucesso:
            </p>

            <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] font-bold">
              <div className="p-2 rounded-xl bg-white border-2 border-rose-200 text-rose-950 flex flex-col items-center">
                <span className="text-[10px] text-slate-700 flex items-center gap-1 font-black">
                  <ShieldAlert className="w-3 h-3 text-rose-600" />
                  Tecelagem
                </span>
                <span className="text-xs font-black">{data.previousBreakdown.falha_tecelagem} pçs</span>
              </div>

              <div className="p-2 rounded-xl bg-white border-2 border-amber-200 text-amber-950 flex flex-col items-center">
                <span className="text-[10px] text-slate-700 flex items-center gap-1 font-black">
                  <Scissors className="w-3 h-3 text-amber-600" />
                  Corte
                </span>
                <span className="text-xs font-black">{data.previousBreakdown.falha_corte} pçs</span>
              </div>

              <div className="p-2 rounded-xl bg-white border-2 border-cyan-200 text-cyan-950 flex flex-col items-center">
                <span className="text-[10px] text-slate-700 flex items-center gap-1 font-black">
                  <Layers className="w-3 h-3 text-cyan-600" />
                  Emenda
                </span>
                <span className="text-xs font-black">{data.previousBreakdown.emenda} pçs</span>
              </div>
            </div>
          </div>
        )}

        {hadPreviousBobina && !hadSavedRecords && (
          <div className="p-3 rounded-xl border-2 border-slate-200 bg-slate-50 text-xs text-slate-800 font-bold">
            Bobina anterior <strong className="font-mono text-slate-950 font-black">{data.previousBobina}</strong> finalizada sem nenhum defeito apontado (0 peças).
          </div>
        )}

        {/* Indicador de Transição Visual */}
        <div className="flex items-center justify-center -my-1 text-cyan-700">
          <div className="p-1 rounded-full bg-cyan-100 border border-cyan-300">
            <ArrowDown className="w-4 h-4 stroke-[3]" />
          </div>
        </div>

        {/* Card de Destaque da Nova Bobina */}
        <div className="p-4 sm:p-5 rounded-2xl border-2 border-cyan-500 bg-gradient-to-br from-cyan-50 to-sky-100/70 shadow-md space-y-2 text-center">
          <span className="text-xs font-extrabold uppercase tracking-wider text-cyan-900 block">
            A partir de agora, as informações pertencem à:
          </span>

          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-cyan-600 text-white border-2 border-cyan-700 shadow-lg">
            <QrCode className="w-6 h-6 stroke-[2.5]" />
            <span className="text-xl sm:text-2xl font-mono font-black tracking-wide">
              Bobina nº {data.newBobina}
            </span>
          </div>

          <p className="text-xs text-slate-700 font-bold leading-relaxed pt-1">
            Contadores zerados. Todos os novos apontamentos serão registrados exclusivamente nesta bobina.
          </p>
        </div>

        {/* Botão de Confirmação Tátil */}
        <div className="pt-2">
          <button
            type="button"
            onClick={onClose}
            autoFocus
            className="w-full h-14 sm:h-16 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-heading font-black text-sm sm:text-base flex items-center justify-center gap-2 shadow-xl shadow-emerald-700/25 border-2 border-emerald-700 cursor-pointer active:scale-95 transition-all"
          >
            <Check className="w-5 h-5 sm:w-6 sm:h-6 stroke-[3]" />
            <span>Entendido • Continuar Trabalho</span>
          </button>
        </div>

        {/* Rodapé com Assinatura */}
        <div className="text-center pt-1 text-[11px] font-bold text-slate-600">
          ResíduoBag F1 • Desenvolvido por <span className="text-slate-950 font-black">Mauricio Grigol</span>
        </div>
      </div>
    </div>
  );
}