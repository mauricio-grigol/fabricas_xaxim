"use client";

import React, { useEffect } from "react";
import { AlertTriangle, Check, ArrowLeft, QrCode, ShieldAlert } from "lucide-react";
import { playPokaYokeBeep } from "@/lib/audio-feedback";

interface BobinaWarningModalProps {
  isOpen: boolean;
  bobinaCode: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function BobinaWarningModal({
  isOpen,
  bobinaCode,
  onConfirm,
  onCancel,
}: BobinaWarningModalProps) {
  useEffect(() => {
    if (isOpen) {
      playPokaYokeBeep("error");
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="glow-card max-w-md w-full p-5 sm:p-6 bg-white shadow-2xl rounded-2xl border-4 border-amber-500 space-y-4">
        {/* Topo do Alerta */}
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 border-2 border-amber-300 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-7 h-7 stroke-[2.5]" />
          </div>
          <div>
            <span className="text-[11px] font-black uppercase tracking-wider text-amber-700 block">
              Trava de Segurança Poka-Yoke
            </span>
            <h2 className="font-heading font-black text-lg text-slate-950 leading-tight">
              Etiqueta Não Encontrada
            </h2>
          </div>
        </div>

        {/* Destaque do Código Digitado */}
        <div className="p-3.5 rounded-xl bg-amber-50 border-2 border-amber-300 text-center space-y-1">
          <span className="text-[11px] font-extrabold uppercase text-amber-900 block">
            Código Informado:
          </span>
          <div className="font-mono font-black text-2xl sm:text-3xl tracking-wider text-slate-950 select-all">
            {bobinaCode}
          </div>
        </div>

        {/* Mensagem Principal */}
        <div className="space-y-2 text-slate-800">
          <p className="font-black text-sm sm:text-base leading-snug text-slate-950">
            Esta etiqueta não existe no nosso banco de dados. Tem certeza de que o código está correto?
          </p>
          <p className="text-xs text-slate-600 font-medium leading-relaxed">
            Se for uma bobina recém-saída do tear ou de teste fabril, você pode prosseguir mesmo assim. Caso contrário, volte e corrija para evitar apontamentos com etiqueta errada.
          </p>
        </div>

        {/* Botões de Ação Industriais */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
          {/* Botão de Cancelar / Voltar e Corrigir */}
          <button
            type="button"
            onClick={onCancel}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl border-2 border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-900 font-black text-sm transition-colors cursor-pointer shadow-sm active:scale-98"
          >
            <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
            <span>Não, corrigir</span>
          </button>

          {/* Botão de Confirmação (Registrar mesmo assim) */}
          <button
            type="button"
            onClick={onConfirm}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl border-2 border-amber-600 bg-amber-500 hover:bg-amber-400 text-white font-black text-sm transition-colors cursor-pointer shadow-md active:scale-98"
          >
            <Check className="w-4 h-4 stroke-[3]" />
            <span>Sim, registrar</span>
          </button>
        </div>
      </div>
    </div>
  );
}
