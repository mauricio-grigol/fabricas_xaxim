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
      cardBorder: "border-rose-400 hover:border-rose-500",
      topBanner: "bg-rose-600 text-white",
      badge: "bg-rose-100 text-rose-900 border-rose-300",
      categoryText: "text-rose-950",
      displayChamber:
        "bg-gradient-to-b from-rose-50 via-rose-100/60 to-rose-100 border-2 border-rose-300 shadow-[inset_0_2px_6px_rgba(225,29,72,0.12)]",
      displaySub: "text-rose-800",
      displayCount: "text-slate-950",
      btnMinus:
        "bg-rose-100 hover:bg-rose-200 active:bg-rose-300 border-2 border-rose-400 text-rose-900 shadow-sm",
      btnPlus:
        "bg-gradient-to-r from-rose-600 via-rose-600 to-rose-500 hover:from-rose-500 hover:to-rose-400 text-white border-2 border-rose-700 shadow-lg shadow-rose-600/30",
    },
    amber: {
      cardBorder: "border-amber-400 hover:border-amber-500",
      topBanner: "bg-amber-600 text-white",
      badge: "bg-amber-100 text-amber-950 border-amber-300",
      categoryText: "text-amber-950",
      displayChamber:
        "bg-gradient-to-b from-amber-50 via-amber-100/60 to-amber-100 border-2 border-amber-300 shadow-[inset_0_2px_6px_rgba(217,119,6,0.12)]",
      displaySub: "text-amber-800",
      displayCount: "text-slate-950",
      btnMinus:
        "bg-amber-100 hover:bg-amber-200 active:bg-amber-300 border-2 border-amber-400 text-amber-950 shadow-sm",
      btnPlus:
        "bg-gradient-to-r from-amber-600 via-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-white border-2 border-amber-700 shadow-lg shadow-amber-600/30",
    },
    cyan: {
      cardBorder: "border-cyan-400 hover:border-cyan-500",
      topBanner: "bg-cyan-600 text-white",
      badge: "bg-cyan-100 text-cyan-950 border-cyan-300",
      categoryText: "text-cyan-950",
      displayChamber:
        "bg-gradient-to-b from-cyan-50 via-cyan-100/60 to-cyan-100 border-2 border-cyan-300 shadow-[inset_0_2px_6px_rgba(8,145,178,0.12)]",
      displaySub: "text-cyan-800",
      displayCount: "text-slate-950",
      btnMinus:
        "bg-cyan-100 hover:bg-cyan-200 active:bg-cyan-300 border-2 border-cyan-400 text-cyan-950 shadow-sm",
      btnPlus:
        "bg-gradient-to-r from-cyan-600 via-cyan-600 to-cyan-500 hover:from-cyan-500 hover:to-cyan-400 text-white border-2 border-cyan-700 shadow-lg shadow-cyan-600/30",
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
        "bg-white rounded-2xl p-3 sm:p-4 lg:p-5 border-2 flex flex-col justify-between h-full select-none transition-all shadow-md",
        themeStyles.cardBorder,
        isDisabled && "opacity-90"
      )}
    >
      {/* Cabecalho com contraste nitido */}
      <div className="flex items-center justify-between gap-2 pb-2 sm:pb-2.5 border-b-2 border-slate-200 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className={cn("p-1.5 sm:p-2 rounded-xl shrink-0 shadow-sm", themeStyles.topBanner)}>
            <Icon className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
          </div>
          <h3
            className={cn(
              "font-heading font-black text-sm sm:text-base lg:text-lg xl:text-xl tracking-tight truncate",
              themeStyles.categoryText
            )}
          >
            {label}
          </h3>
        </div>
        <span
          className={cn(
            "text-[9px] sm:text-[10px] lg:text-[11px] font-black uppercase tracking-wider px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg border shrink-0",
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

      {/* Visor do Somatorio Gigante com Profundidade e Alto Contraste */}
      <div className="my-auto py-1 sm:py-2 flex flex-col items-center justify-center flex-1 min-h-0">
        <div
          className={cn(
            "w-full py-2 sm:py-3 lg:py-4 px-2 sm:px-3 rounded-2xl border-2 flex flex-col items-center justify-center transition-colors shadow-inner",
            themeStyles.displayChamber
          )}
        >
          <span
            className={cn(
              "text-[9px] sm:text-[10px] lg:text-[11px] font-extrabold uppercase tracking-widest mb-0.5",
              themeStyles.displaySub
            )}
          >
            Total da Bobina
          </span>
          <div
            className={cn(
              "font-mono font-black text-5xl sm:text-6xl md:text-5xl lg:text-7xl xl:text-8xl tracking-tighter leading-none my-0.5 sm:my-1",
              themeStyles.displayCount
            )}
          >
            {count}
          </div>
          <span
            className={cn(
              "text-[10px] sm:text-[11px] font-bold mt-0.5",
              themeStyles.displaySub
            )}
          >
            peças acumuladas
          </span>
        </div>
      </div>

      {/* Botoes Grandes de Acao (+ e -) */}
      <div className="flex items-center gap-2 sm:gap-3 pt-1.5 sm:pt-2 shrink-0">
        {/* Botao Diminuir (-) */}
        <button
          type="button"
          onClick={handleMinus}
          disabled={count <= 0 || isLoading || isDisabled}
          className={cn(
            "w-14 sm:w-16 lg:w-20 h-14 sm:h-16 lg:h-20 rounded-2xl flex flex-col items-center justify-center font-black transition-all cursor-pointer active:scale-95 disabled:opacity-25 disabled:cursor-not-allowed shrink-0",
            themeStyles.btnMinus
          )}
          title="Diminuir uma peça (-1)"
        >
          <Minus className="w-6 h-6 sm:w-7 sm:h-7 stroke-[3.5]" />
          <span className="text-[10px] sm:text-[11px] font-mono font-black uppercase tracking-wider mt-0.5">
            -1
          </span>
        </button>

        {/* Botao Aumentar (+) */}
        <button
          type="button"
          onClick={handlePlus}
          disabled={isLoading}
          className={cn(
            "flex-1 h-14 sm:h-16 lg:h-20 rounded-2xl flex flex-col items-center justify-center font-black transition-all cursor-pointer active:scale-[0.98]",
            themeStyles.btnPlus
          )}
          title={isDisabled ? "Identifique a bobina para apontar" : "Adicionar uma peça (+1)"}
        >
          <Plus className="w-7 h-7 sm:w-8 sm:h-8 stroke-[3.5]" />
          <span className="text-xs sm:text-sm font-heading font-black uppercase tracking-wider mt-0.5">
            +1 Peça
          </span>
        </button>
      </div>
    </div>
  );
}
