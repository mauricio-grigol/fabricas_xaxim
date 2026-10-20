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
}

export function CalculatorCounterCard({
  label,
  count,
  colorTheme,
  icon: Icon,
  onIncrement,
  onDecrement,
  isLoading,
}: CalculatorCounterCardProps) {
  const themeStyles = {
    rose: {
      border: "border-rose-200 hover:border-rose-300",
      bgBadge: "bg-rose-50 text-rose-700 border-rose-200",
      displayBg: "bg-rose-50/70 border-rose-200 shadow-inner",
      btnPlus: "bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/25 active:scale-95",
      btnMinus: "bg-white border-2 border-rose-200 text-rose-700 hover:bg-rose-50 active:scale-95",
    },
    amber: {
      border: "border-amber-200 hover:border-amber-300",
      bgBadge: "bg-amber-50 text-amber-700 border-amber-200",
      displayBg: "bg-amber-50/70 border-amber-200 shadow-inner",
      btnPlus: "bg-amber-500 hover:bg-amber-400 text-white shadow-lg shadow-amber-500/25 active:scale-95",
      btnMinus: "bg-white border-2 border-amber-200 text-amber-700 hover:bg-amber-50 active:scale-95",
    },
    cyan: {
      border: "border-cyan-200 hover:border-cyan-300",
      bgBadge: "bg-cyan-50 text-cyan-700 border-cyan-200",
      displayBg: "bg-cyan-50/70 border-cyan-200 shadow-inner",
      btnPlus: "bg-cyan-600 hover:bg-cyan-500 text-white shadow-lg shadow-cyan-600/25 active:scale-95",
      btnMinus: "bg-white border-2 border-cyan-200 text-cyan-700 hover:bg-cyan-50 active:scale-95",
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
        "glow-card p-4 sm:p-5 border-2 flex flex-col justify-between h-full select-none transition-all",
        themeStyles.border
      )}
    >
      {/* Cabecalho Enxuto */}
      <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-200">
        <div className={cn("p-2 rounded-xl border shrink-0", themeStyles.bgBadge)}>
          <Icon className="w-5 h-5 stroke-[2.5]" />
        </div>
        <h3 className="font-heading font-extrabold text-base sm:text-lg text-slate-900 tracking-tight truncate">
          {label}
        </h3>
      </div>

      {/* Visor do Somatorio Gigante */}
      <div className="my-auto py-2 flex flex-col items-center justify-center">
        <div
          className={cn(
            "w-full py-4 px-2 rounded-2xl border-2 flex items-center justify-center shadow-inner",
            themeStyles.displayBg
          )}
        >
          <div className="font-mono font-black text-6xl sm:text-7xl lg:text-8xl text-slate-900 tracking-tighter leading-none">
            {count}
          </div>
        </div>
      </div>

      {/* Botoes Grandes de Acao (+ e -) */}
      <div className="flex items-center gap-3 pt-2">
        {/* Botao Diminuir (-) */}
        <button
          type="button"
          onClick={handleMinus}
          disabled={count <= 0 || isLoading}
          className={cn(
            "w-20 sm:w-24 h-20 sm:h-22 rounded-2xl border-2 flex flex-col items-center justify-center font-black transition-all cursor-pointer shadow-md active:scale-95 disabled:opacity-25 disabled:cursor-not-allowed shrink-0",
            themeStyles.btnMinus
          )}
          title="Diminuir uma peça (-1)"
        >
          <Minus className="w-8 h-8 stroke-[3.5]" />
          <span className="text-[10px] font-sans font-bold uppercase tracking-wider mt-0.5">
            -1
          </span>
        </button>

        {/* Botao Aumentar (+) */}
        <button
          type="button"
          onClick={handlePlus}
          disabled={isLoading}
          className={cn(
            "flex-1 h-20 sm:h-22 rounded-2xl flex flex-col items-center justify-center font-black transition-all cursor-pointer shadow-xl active:scale-95",
            themeStyles.btnPlus
          )}
          title="Adicionar uma peça (+1)"
        >
          <Plus className="w-9 h-9 stroke-[3.5]" />
          <span className="text-xs font-sans font-bold uppercase tracking-wider mt-0.5">
            +1 Peça
          </span>
        </button>
      </div>
    </div>
  );
}
