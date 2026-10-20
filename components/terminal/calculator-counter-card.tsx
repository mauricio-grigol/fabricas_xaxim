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
      border: "border-rose-500/40 dark:border-rose-500/60",
      bgBadge: "bg-rose-500/15 text-rose-700 dark:text-rose-200 border-rose-500/30 dark:border-rose-500/50",
      displayBg: "bg-rose-950/10 dark:bg-slate-950/90 border-rose-500/40 dark:border-rose-500/60 shadow-[0_0_20px_rgba(244,63,94,0.15)]",
      btnPlus: "bg-rose-600 hover:bg-rose-500 text-white shadow-rose-600/30 active:scale-95",
      btnMinus: "bg-white/80 dark:bg-slate-900 border-rose-500/40 dark:border-rose-500/60 text-rose-700 dark:text-rose-200 hover:bg-rose-50 dark:hover:bg-rose-950/40",
    },
    amber: {
      border: "border-amber-500/40 dark:border-amber-500/60",
      bgBadge: "bg-amber-500/15 text-amber-700 dark:text-amber-200 border-amber-500/30 dark:border-amber-500/50",
      displayBg: "bg-amber-950/10 dark:bg-slate-950/90 border-amber-500/40 dark:border-amber-500/60 shadow-[0_0_20px_rgba(245,158,11,0.15)]",
      btnPlus: "bg-amber-600 hover:bg-amber-500 text-white shadow-amber-600/30 active:scale-95",
      btnMinus: "bg-white/80 dark:bg-slate-900 border-amber-500/40 dark:border-amber-500/60 text-amber-700 dark:text-amber-200 hover:bg-amber-50 dark:hover:bg-amber-950/40",
    },
    cyan: {
      border: "border-cyan-500/40 dark:border-cyan-500/60",
      bgBadge: "bg-cyan-500/15 text-cyan-700 dark:text-cyan-200 border-cyan-500/30 dark:border-cyan-500/50",
      displayBg: "bg-cyan-950/10 dark:bg-slate-950/90 border-cyan-500/40 dark:border-cyan-500/60 shadow-[0_0_20px_rgba(6,182,212,0.15)]",
      btnPlus: "bg-cyan-600 hover:bg-cyan-500 text-white shadow-cyan-600/30 active:scale-95",
      btnMinus: "bg-white/80 dark:bg-slate-900 border-cyan-500/40 dark:border-cyan-500/60 text-cyan-700 dark:text-cyan-200 hover:bg-cyan-50 dark:hover:bg-cyan-950/40",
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
      <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-200/80 dark:border-slate-800/80">
        <div className={cn("p-2 rounded-xl border shrink-0", themeStyles.bgBadge)}>
          <Icon className="w-5 h-5 stroke-[2.5]" />
        </div>
        <h3 className="font-heading font-extrabold text-base sm:text-lg text-slate-900 dark:text-slate-50 tracking-tight truncate">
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
          <div className="font-mono font-black text-6xl sm:text-7xl lg:text-8xl text-slate-900 dark:text-white tracking-tighter leading-none">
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
