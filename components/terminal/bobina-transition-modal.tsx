"use client";

import React, { useEffect } from "react";
import { CheckCircle2, ArrowDown, QrCode, ShieldAlert, Scissors, Layers, Check } from "lucide-react";

export interface BobinaTransitionData {
  previousBobina: string;
  previousTotal: number;
  previousCutPieces?: number;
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
      <div className="chrome-card max-w-lg w-full p-5 sm:p-6 space-y-4 max-h-[94dvh] overflow-y-auto my-auto animate-in zoom-in-95 duration-200 border border-slate-200/80 shadow-2xl">
        {/* Cabeçalho do Pop-up */}
        <div className="text-center space-y-2 pb-1">
          <div className="inline-flex p-3 rounded-2xl bg-gradient-to-b from-emerald-500 to-emerald-600 text-white border border-emerald-400 shadow-md shadow-emerald-500/25">
            <CheckCircle2 className="w-8 h-8 stroke-[2.5]" />
          </div>
          <div>
            <h2 className="font-heading font-black text-xl sm:text-2xl text-slate-950 tracking-tight">
              {hadSavedRecords
                ? "Bobina Salva com Sucesso!"
                : "Nova Bobina Iniciada!"}
            </h2>
            <p className="text-xs sm:text-sm text-slate-700 font-bold">
              Transição automática de lote operacional
            </p>
          </div>
        </div>

        {/* Card da Bobina Anterior (se houver dados salvos) */}
        {hadSavedRecords && (
          <div className="p-3.5 sm:p-4 rounded-2xl border border-emerald-300 bg-emerald-50/70 space-y-2.5 shadow-inner">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-emerald-950 uppercase tracking-wider">
                Bobina Anterior Salva no Banco:
              </span>
              <span className="glossy-pill glossy-pill-navy px-2.5 py-0.5 text-xs text-white">
                {data.previousBobina}
              </span>
            </div>

            <p className="text-xs text-emerald-950 font-black">
              {typeof data.previousCutPieces === "number" && (
                <span className="inline-block mr-2 px-2 py-0.5 rounded-md bg-emerald-200/80 text-emerald-950 font-mono">
                  +{data.previousCutPieces.toLocaleString("pt-BR")} peças boas na OP
                </span>
              )}
              Total de <span className="text-sm font-black text-emerald-950 underline">{data.previousTotal} peças</span> com defeito gravadas:
            </p>

            <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] font-bold">
              <div className="p-2 rounded-xl bg-white border border-rose-200 text-rose-950 flex flex-col items-center shadow-xs">
                <span className="text-[10px] text-slate-700 flex items-center gap-1 font-black">
                  <ShieldAlert className="w-3 h-3 text-rose-600" />
                  Tecelagem
                </span>
                <span className="text-xs font-black">{data.previousBreakdown.falha_tecelagem} pçs</span>
              </div>

              <div className="p-2 rounded-xl bg-white border border-amber-200 text-amber-950 flex flex-col items-center shadow-xs">
                <span className="text-[10px] text-slate-700 flex items-center gap-1 font-black">
                  <Scissors className="w-3 h-3 text-amber-600" />
                  Corte
                </span>
                <span className="text-xs font-black">{data.previousBreakdown.falha_corte} pçs</span>
              </div>

              <div className="p-2 rounded-xl bg-white border border-sky-200 text-sky-950 flex flex-col items-center shadow-xs">
                <span className="text-[10px] text-slate-700 flex items-center gap-1 font-black">
                  <Layers className="w-3 h-3 text-sky-600" />
                  Emenda
                </span>
                <span className="text-xs font-black">{data.previousBreakdown.emenda} pçs</span>
              </div>
            </div>
          </div>
        )}

        {hadPreviousBobina && !hadSavedRecords && (
          <div className="p-3 rounded-2xl border border-slate-200 bg-slate-50 text-xs text-slate-800 font-bold">
            Bobina anterior <strong className="font-mono text-slate-950 font-black">{data.previousBobina}</strong> finalizada com{" "}
            <strong className="text-emerald-800">{(data.previousCutPieces ?? 0).toLocaleString("pt-BR")} peças cortadas</strong> e 0 defeitos apontados.
          </div>
        )}

        {/* Indicador de Transição Visual */}
        {data.newBobina && (
          <>
            <div className="flex items-center justify-center -my-1 text-sky-700">
              <div className="p-1.5 rounded-full bg-sky-100 border border-sky-300">
                <ArrowDown className="w-4 h-4 stroke-[3]" />
              </div>
            </div>

            {/* Card de Destaque da Nova Bobina */}
            <div className="p-4 sm:p-5 rounded-2xl border border-sky-300/80 bg-gradient-to-br from-sky-50 via-white to-sky-100/60 shadow-xs space-y-2 text-center">
              <span className="text-xs font-extrabold uppercase tracking-wider text-sky-900 block">
                A partir de agora, as informações pertencem à:
              </span>

              <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full glossy-pill glossy-pill-blue text-white shadow-lg">
                <QrCode className="w-6 h-6 stroke-[2.5]" />
                <span className="text-xl sm:text-2xl font-mono font-black tracking-wide">
                  Bobina nº {data.newBobina}
                </span>
              </div>

              <p className="text-xs text-slate-700 font-bold leading-relaxed pt-1">
                Contadores zerados. Todos os novos apontamentos serão registrados exclusivamente nesta bobina.
              </p>
            </div>
          </>
        )}

        {/* Botão de Confirmação Tátil */}
        <div className="pt-2">
          <button
            type="button"
            onClick={onClose}
            autoFocus
            className="glossy-pill glossy-pill-blue w-full h-14 sm:h-16 text-white font-heading font-black text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer"
          >
            <Check className="w-5 h-5 sm:w-6 sm:h-6 stroke-[3]" />
            <span>Entendido • Continuar Trabalho</span>
          </button>
        </div>

        {/* Rodapé com Assinatura */}
        <div className="text-center pt-1 text-[11px] font-bold text-slate-600">
          Rafitec • Desenvolvido por <span className="text-slate-950 font-black">Mauricio Grigol</span>
        </div>
      </div>
    </div>
  );
}