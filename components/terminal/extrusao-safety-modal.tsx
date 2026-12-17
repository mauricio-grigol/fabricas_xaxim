"use client";

import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  HardHat,
  PlayCircle,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  EXTRUSAO_SAFETY_PPE_SUMMARY,
  EXTRUSAO_SAFETY_SECTIONS,
} from "@/lib/pcp/extrusao-catalog";
import { ExtrusoraMachineSpec } from "@/types/extrusao";
import { cn } from "@/lib/utils";

interface ExtrusaoSafetyModalProps {
  isOpen: boolean;
  machine: ExtrusoraMachineSpec;
  alreadyConfirmed: boolean;
  onConfirm: () => void;
  onOpenTraining3D?: () => void;
  onClose: () => void;
}

export function ExtrusaoSafetyModal({
  isOpen,
  machine,
  alreadyConfirmed,
  onConfirm,
  onOpenTraining3D,
  onClose,
}: ExtrusaoSafetyModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4">
      <div className="chrome-card bg-white w-full max-w-4xl max-h-[92dvh] flex flex-col border-2 border-amber-400 shadow-2xl overflow-hidden">
        {/* Cabeçalho */}
        <div className="px-4 sm:px-6 py-3.5 bg-slate-950 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h2 className="font-heading font-black text-base sm:text-lg leading-tight">
                Instrução de Segurança da Extrusão — Placa #{machine.numero} ({machine.code})
              </h2>
              <p className="text-xs text-slate-300">
                Procedimentos obrigatórios de segurança NR-12 e prevenção térmica/mecânica em linha de ráfia PP
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
            aria-label="Fechar instrução de segurança"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Conteúdo Rolável */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {/* Faixa de EPIs Obrigatórios */}
          <div className="rounded-2xl bg-amber-50 border border-amber-300 p-3.5 space-y-2">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-950">
              <HardHat className="w-4 h-4 text-amber-700" />
              <span>EPIs Obrigatórios no Setor de Extrusão</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {EXTRUSAO_SAFETY_PPE_SUMMARY.map((item) => (
                <span
                  key={item}
                  className="px-2.5 py-1 rounded-full bg-white border border-amber-300 text-xs font-bold text-amber-950"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>

          {/* Pontos de Risco por Estação da Linha */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {EXTRUSAO_SAFETY_SECTIONS.map((sec) => (
              <div
                key={sec.id}
                className={cn(
                  "rounded-2xl border-2 p-4 space-y-2",
                  sec.riskLevel === "alto"
                    ? "bg-rose-50/60 border-rose-300"
                    : "bg-amber-50/50 border-amber-300"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-600">
                    {sec.station}
                  </span>
                  <span
                    className={cn(
                      "px-2 py-0.5 rounded-full text-[10px] font-black uppercase",
                      sec.riskLevel === "alto"
                        ? "bg-rose-600 text-white"
                        : "bg-amber-500 text-slate-950"
                    )}
                  >
                    Risco {sec.riskLevel === "alto" ? "Alto" : "Médio"}
                  </span>
                </div>

                <h3 className="font-heading font-black text-sm text-slate-950 leading-snug flex items-start gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{sec.title}</span>
                </h3>

                <p className="text-xs text-slate-700 leading-relaxed">
                  <strong>Risco:</strong> {sec.hazard}
                </p>

                <div className="p-2.5 rounded-xl bg-white/90 border border-slate-200 text-xs text-slate-900">
                  <strong>Conduta Obrigatória:</strong> {sec.mandatoryProcedure}
                </div>

                <div className="flex flex-wrap gap-1 pt-0.5">
                  {sec.ppeRequired.map((ppe) => (
                    <span
                      key={ppe}
                      className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10.5px] font-bold text-slate-700"
                    >
                      {ppe}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Rodapé de Confirmação */}
        <div className="px-4 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs font-bold text-slate-600">
            Em caso de emergência, acione o botão de parada mais próximo e comunique o líder do turno.
          </div>
          <div className="flex items-center gap-2 ml-auto flex-wrap">
            {onOpenTraining3D && (
              <button
                type="button"
                onClick={onOpenTraining3D}
                className="glossy-pill glossy-pill-blue px-3.5 py-2 text-xs font-black text-white gap-1.5 cursor-pointer shadow-sm"
              >
                <PlayCircle className="w-4 h-4" />
                <span>Abrir Treinamento 3D Animado</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="glossy-pill glossy-pill-white px-3.5 py-2 text-xs font-black text-slate-800 border border-slate-300 cursor-pointer"
            >
              Fechar
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className={cn(
                "glossy-pill px-4 py-2 text-xs font-black gap-1.5 cursor-pointer shadow-md",
                alreadyConfirmed
                  ? "bg-emerald-600 text-white"
                  : "glossy-pill-amber text-slate-950"
              )}
            >
              {alreadyConfirmed ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Ciência Confirmada ({machine.code})</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Confirmar Leitura de Segurança</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
