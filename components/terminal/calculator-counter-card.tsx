"use client";

import React from "react";
import { Plus, Minus, LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface CalculatorCounterCardProps {
  label: string;
  count: number;
  colorTheme: "rose" | "amber" | "cyan";
  icon: LucideIcon;
  onIncrement: () => void;
  onDecrement: () => void;
  isLoading?: boolean;
  isDisabled?: boolean;
}

export function CalculatorCounterCard({
  label,
  count,
  colorTheme,
  icon: Icon,
  onIncrement,
  onDecrement,
  isLoading,
  isDisabled,
}: CalculatorCounterCardProps) {
  const themeStyles = {
    rose: {
      cardBorder: "border-rose-300/80 hover:border-rose-400",
      topBanner: "glossy-pill glossy-pill-red text-white",
      badge: "glossy-pill glossy-pill-red text-white",
      categoryText: "text-rose-950",
      displayChamber:
        "bg-gradient-to-b from-rose-50/70 via-rose-100/30 to-white border-2 border-rose-200/80 shadow-[inset_0_2px_5px_rgba(225,29,72,0.08)]",
      displaySub: "text-rose-900",
      displayCount: "text-slate-950",
      btnMinus: "glossy-pill glossy-pill-white text-rose-950 border-rose-300",
      btnPlus: "glossy-pill glossy-pill-red text-white",
    },
    amber: {
      cardBorder: "border-amber-300/80 hover:border-amber-400",
      topBanner: "glossy-pill glossy-pill-amber text-slate-950",
      badge: "glossy-pill glossy-pill-amber text-slate-950",
      categoryText: "text-amber-950",
      displayChamber:
        "bg-gradient-to-b from-amber-50/70 via-amber-100/30 to-white border-2 border-amber-200/80 shadow-[inset_0_2px_5px_rgba(245,158,11,0.08)]",
      displaySub: "text-amber-900",
      displayCount: "text-slate-950",
      btnMinus: "glossy-pill glossy-pill-white text-amber-950 border-amber-300",
      btnPlus: "glossy-pill glossy-pill-amber text-slate-950",
    },
    cyan: {
      cardBorder: "border-sky-300/80 hover:border-sky-400",
      topBanner: "glossy-pill glossy-pill-blue text-white",
      badge: "glossy-pill glossy-pill-blue text-white",
      categoryText: "text-sky-950",
      displayChamber:
        "bg-gradient-to-b from-sky-50/70 via-sky-100/30 to-white border-2 border-sky-200/80 shadow-[inset_0_2px_5px_rgba(2,132,199,0.08)]",
      displaySub: "text-sky-900",
      displayCount: "text-slate-950",
      btnMinus: "glossy-pill glossy-pill-white text-sky-950 border-sky-300",
      btnPlus: "glossy-pill glossy-pill-blue text-white",
    },
  }[colorTheme];

  const handlePlus = () => {
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate([40]);
    }
    onIncrement();
  };

  const handleMinus = () => {
    if (count <= 0) return;
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate([25, 25]);
    }
    onDecrement();
  };

  return (
    <div
      className={cn(
        "chrome-card p-2 sm:p-3 lg:p-4 border-2 flex flex-col justify-between h-full select-none transition-all shadow-md min-h-0",
        themeStyles.cardBorder,
        isDisabled && "opacity-90"
      )}
    >
      {/* Cabecalho com contraste nitido no estilo cápsula glossy */}
      <div className="flex items-center justify-between gap-2 pb-1.5 sm:pb-2 border-b border-slate-200/90 shrink-0">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <div className={cn("w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center shrink-0 shadow-xs", themeStyles.topBanner)}>
            <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5]" />
          </div>
          <h3
            className={cn(
              "font-heading font-black text-xs sm:text-sm lg:text-base xl:text-lg tracking-tight truncate",
              themeStyles.categoryText
            )}
          >
            {label}
          </h3>
        </div>
        <span
          className={cn(
            "text-[9px] sm:text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full shrink-0 shadow-xs",
            themeStyles.badge
          )}
        >
          {colorTheme === "rose"
            ? "Tecelagem"
            : colorTheme === "amber"
            ? "Corte"
            : "Emenda"}
        </span>
      </div>

      {/* Visor do Somatorio com Profundidade e Alto Contraste */}
      <div className="my-auto py-0.5 sm:py-1 flex flex-col items-center justify-center flex-1 min-h-0">
        <div
          className={cn(
            "w-full py-1.5 sm:py-2.5 px-2 rounded-2xl flex flex-col items-center justify-center transition-colors shadow-inner",
            themeStyles.displayChamber
          )}
        >
          <span
            className={cn(
              "text-[9px] sm:text-[10px] font-black uppercase tracking-widest mb-0.5",
              themeStyles.displaySub
            )}
          >
            Total da Bobina
          </span>
          <div
            className={cn(
              "font-mono font-black text-4xl sm:text-5xl lg:text-6xl xl:text-7xl tracking-tighter leading-none my-0.5",
              themeStyles.displayCount
            )}
          >
            {count}
          </div>
          <span
            className={cn(
              "text-[9px] sm:text-[10px] font-extrabold mt-0.5",
              themeStyles.displaySub
            )}
          >
            peças acumuladas
          </span>
        </div>
      </div>

      {/* Botoes Grandes de Acao (+ e -) no Estilo Cápsula Glossy 3D */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 pt-1 sm:pt-1.5 shrink-0">
        {/* Botao Diminuir (-) */}
        <button
          type="button"
          onClick={handleMinus}
          disabled={count <= 0 || isLoading || isDisabled}
          className={cn(
            "w-12 sm:w-14 lg:w-16 h-12 sm:h-14 lg:h-16 rounded-2xl flex flex-col items-center justify-center font-black transition-all cursor-pointer active:scale-95 disabled:opacity-25 disabled:cursor-not-allowed shrink-0",
            themeStyles.btnMinus
          )}
          title="Diminuir uma peça (-1)"
        >
          <Minus className="w-5 h-5 sm:w-6 sm:h-6 stroke-[3.5]" />
          <span className="text-[9px] sm:text-[10px] font-mono font-black uppercase tracking-wider mt-0.5">
            -1
          </span>
        </button>

        {/* Botao Aumentar (+) Cápsula Glossy Vibrante com Glow */}
        <button
          type="button"
          onClick={handlePlus}
          disabled={isLoading}
          className={cn(
            "flex-1 h-12 sm:h-14 lg:h-16 rounded-2xl flex flex-col items-center justify-center font-black transition-all cursor-pointer active:scale-[0.98]",
            themeStyles.btnPlus
          )}
          title={isDisabled ? "Identifique a bobina para apontar" : "Adicionar uma peça (+1)"}
        >
          <Plus className="w-6 h-6 sm:w-7 sm:h-7 stroke-[3.5]" />
          <span className="text-xs sm:text-sm font-heading font-black uppercase tracking-wider mt-0.5">
            +1 Peça
          </span>
        </button>
      </div>
    </div>
  );
}
