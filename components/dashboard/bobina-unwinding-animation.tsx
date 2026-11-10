"use client";

import React, { useMemo } from "react";
import { WasteRecord } from "@/types/waste";
import { DwBobinaTearRecord } from "@/types/dw";
import { normalizeManualBobinaInput } from "@/lib/utils";

interface BobinaUnwindingAnimationProps {
  records: WasteRecord[];
  dwMap?: Map<string, DwBobinaTearRecord>;
}

export function BobinaUnwindingAnimation({
  records,
  dwMap,
}: BobinaUnwindingAnimationProps) {
  // Cálculo matemático estrito considerando apenas bobinas com DW/Tear correspondente
  const { falhasPor1000m, markerCount } = useMemo(() => {
    // 1. Identifica bobinas que possuem dados válidos no DW (metros > 0 e tear identificado)
    const validBobinasWithDw = new Map<string, number>();

    records.forEach((r) => {
      const raw = r.bobinaNumero?.trim();
      if (!raw) return;
      const clean = normalizeManualBobinaInput(raw).normalized;
      const dwInfo = dwMap?.get(raw) || (clean ? dwMap?.get(clean) : undefined);

      if (
        dwInfo &&
        dwInfo.codigoTear &&
        typeof dwInfo.metrosBobina === "number" &&
        dwInfo.metrosBobina > 0
      ) {
        validBobinasWithDw.set(clean || raw, dwInfo.metrosBobina);
      }
    });

    // 2. Somatório de metros das bobinas válidas
    let totalMetros = 0;
    validBobinasWithDw.forEach((metros) => {
      totalMetros += metros;
    });

    // 3. Total de falhas de tecelagem EXCLUSIVAMENTE das bobinas com DW válido
    let totalFalhasTecelagem = 0;
    records.forEach((r) => {
      if (r.wasteType === "falha_tecelagem") {
        const raw = r.bobinaNumero?.trim();
        if (!raw) return;
        const clean = normalizeManualBobinaInput(raw).normalized;
        if (validBobinasWithDw.has(clean) || validBobinasWithDw.has(raw)) {
          totalFalhasTecelagem += r.quantity;
        }
      }
    });

    const rate = totalMetros > 0 ? (totalFalhasTecelagem / totalMetros) * 1000 : 0;
    // O número de marcações no trecho de 1000m nunca ultrapassa o valor do indicador arredondado
    const count = Math.max(0, Math.round(rate));

    return {
      falhasPor1000m: rate,
      markerCount: count,
    };
  }, [records, dwMap]);

  // Formatação do indicador único autorizado (ex.: "4,5 falhas a cada 1000 metros")
  const formattedRate = falhasPor1000m.toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

  // Array de marcações para sincronismo uniforme no trecho de 1000m
  const markers = useMemo(() => {
    return Array.from({ length: markerCount }, (_, i) => i);
  }, [markerCount]);

  // Tempo total para percorrer o trecho de 1000m na animação (segundos)
  const durationSeconds = 9;

  return (
    <div className="chrome-card p-3 sm:p-4 bg-white border border-slate-200/90 shadow-sm relative overflow-hidden">
      {/* Indicador Único Autorizado */}
      <div className="flex items-center justify-between gap-3 mb-2.5">
        <div className="glossy-pill glossy-pill-white px-3 sm:px-4 py-1 sm:py-1.5 text-xs sm:text-sm font-mono font-black text-slate-950 border border-slate-300 shadow-xs flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
          <span>{formattedRate} falhas a cada 1000 metros</span>
        </div>
      </div>

      {/* Linha de Desbobinamento Industrial */}
      <div className="relative w-full flex flex-col pt-1 pb-1">
        <div className="flex items-center w-full">
          {/* 1. Bobina Física Girando à Esquerda */}
          <div className="relative shrink-0 flex items-center justify-center mr-2 sm:mr-3 z-20">
            {/* Sombra da Bobina */}
            <div className="absolute -bottom-1.5 w-12 sm:w-16 h-3 bg-slate-900/15 rounded-full blur-xs" />

            {/* Rolo de Tecido com Rotação Mecânica */}
            <div className="relative w-12 h-12 sm:w-16 sm:h-16 rounded-full border-2 border-slate-300 shadow-md overflow-hidden bg-gradient-to-tr from-slate-200 via-white to-slate-100 flex items-center justify-center">
              {/* Espiras Con cêntricas da Bobina */}
              <div className="absolute inset-1 rounded-full border border-dashed border-slate-300" />
              <div className="absolute inset-2.5 rounded-full border border-slate-200" />

              {/* Centro de Eixo Metálico Giratório */}
              <div
                className="w-5 h-5 sm:w-7 sm:h-7 rounded-full chrome-dial-rim flex items-center justify-center relative shadow-inner animate-spin"
                style={{ animationDuration: "3s" }}
              >
                {/* Ranhuras do Eixo */}
                <div className="w-full h-0.5 bg-slate-500/70 absolute" />
                <div className="h-full w-0.5 bg-slate-500/70 absolute" />
                <div className="w-2 h-2 rounded-full bg-slate-200 border border-slate-400" />
              </div>

              {/* Reflexo Especular da Curvatura da Bobina */}
              <div className="absolute inset-0 rounded-full bg-gradient-to-b from-white/60 via-transparent to-slate-900/20 pointer-events-none" />
            </div>

            {/* Rolo de Pressão / Cilindro Guia */}
            <div className="absolute -right-1 top-1 w-2.5 h-6 sm:h-8 rounded-full bg-gradient-to-r from-slate-400 to-slate-200 border border-slate-400 shadow-xs z-30" />
          </div>

          {/* 2. Faixa do Tecido Desbobinado Representando 1000m */}
          <div className="relative flex-1 h-9 sm:h-11 rounded-lg border-y-2 border-r-2 border-slate-300 overflow-hidden bg-slate-50 shadow-inner flex items-center">
            {/* Trama Texturizada do Tecido em Movimento Horizontal */}
            <div
              className="absolute inset-0 opacity-40 pointer-events-none"
              style={{
                backgroundImage: `
                  repeating-linear-gradient(90deg, #94a3b8 0px, #94a3b8 1px, transparent 1px, transparent 12px),
                  repeating-linear-gradient(0deg, #cbd5e1 0px, #cbd5e1 1px, transparent 1px, transparent 4px)
                `,
                backgroundSize: "24px 24px",
                animation: "unwindingTextureFlow 1.2s linear infinite",
              }}
            />

            {/* Linha Guia Longitudinal no Tecido */}
            <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-slate-300/80 border-t border-dashed border-slate-400 pointer-events-none" />

            {/* Marcações de Falhas de Tecelagem (Máximo N simultâneas no trecho de 1000m) */}
            <div className="absolute inset-0 pointer-events-none">
              {markers.map((index) => {
                // Deslocamento de fase uniforme para cada falha: exatamente duration / markerCount
                const delay = -1 * index * (durationSeconds / markerCount);

                return (
                  <div
                    key={index}
                    className="absolute top-0 bottom-0 flex items-center justify-center z-10"
                    style={{
                      animation: `unwindingFaultTravel ${durationSeconds}s linear infinite`,
                      animationDelay: `${delay}s`,
                    }}
                  >
                    {/* Indicador Tátil da Falha na Trama do Tecido */}
                    <div className="relative flex flex-col items-center">
                      {/* Linha Vertical da Falha no Tecido */}
                      <div className="w-1.5 h-7 sm:h-9 bg-rose-600 rounded-full shadow-md shadow-rose-500/40 border border-white" />
                      {/* Ponto Central Luminoso */}
                      <div className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-rose-500 border-2 border-white shadow-xs animate-ping opacity-40" />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Brilho Zenital de Superfície do Tecido */}
            <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/80 to-transparent pointer-events-none" />
          </div>

          {/* 3. Rolete de Saída / Tração Final dos 1000m */}
          <div className="relative shrink-0 flex items-center justify-center -ml-1 z-20">
            <div className="w-2.5 sm:w-3 h-11 sm:h-13 rounded-full bg-gradient-to-r from-slate-400 via-slate-100 to-slate-400 border border-slate-400 shadow-md" />
          </div>
        </div>

        {/* 4. Cota Técnica de Medição: 0m ──────── 1000m */}
        <div className="flex items-center text-[10px] sm:text-xs font-mono font-black text-slate-600 mt-1.5 pl-14 sm:pl-20 pr-1">
          <span className="shrink-0 text-slate-800">0m</span>
          <div className="flex-1 flex items-center px-1.5 sm:px-2">
            <div className="w-1.5 h-2 border-l border-b border-t border-slate-400" />
            <div className="flex-1 h-px bg-slate-300 relative flex items-center justify-center">
              <span className="bg-white px-2 text-[9px] sm:text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                espaço desbobinado (1000m)
              </span>
            </div>
            <div className="w-1.5 h-2 border-r border-b border-t border-slate-400" />
          </div>
          <span className="shrink-0 text-slate-800 font-black">1000m</span>
        </div>
      </div>

      {/* Estilos CSS Inline para Animação Fluida Sem Sobrecarga */}
      <style jsx>{`
        @keyframes unwindingTextureFlow {
          0% {
            background-position: 0px 0px;
          }
          100% {
            background-position: 24px 0px;
          }
        }
        @keyframes unwindingFaultTravel {
          0% {
            left: 0%;
            opacity: 0;
            transform: scale(0.85);
          }
          3% {
            opacity: 1;
            transform: scale(1);
          }
          97% {
            opacity: 1;
            transform: scale(1);
          }
          100% {
            left: 98%;
            opacity: 0;
            transform: scale(0.85);
          }
        }
      `}</style>
    </div>
  );
}
