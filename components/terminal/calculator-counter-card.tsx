"use client";

import React from "react";
import { Plus, Minus, LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface CalculatorCounterCardProps {
  label: string;
  code: string;
  count: number;
  colorTheme: "rose" | "amber" | "cyan";
  icon: LucideIcon;
  onIncrement: () => void;
  onDecrement: () => void;
  isLoading?: boolean;
}

export function CalculatorCounterCard({
  label,
  code,
  count,
  colorTheme,
  icon: Icon,
  onIncrement,
  onDecrement,
  isLoading,
}: CalculatorCounterCardProps) {
  const themeStyles = {
    rose: {
      border: "border-rose-500/40 dark:border-rose-500/30",
      bgBadge: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
      textAccent: "text-rose-600 dark:text-rose-400",
      displayBg: "bg-rose-950/10 dark:bg-rose-950/30 border-rose-500/30",
      btnPlus: "bg-rose-600 hover:bg-rose-500 text-white shadow-rose-600/30 active:scale-95",
      btnMinus: "bg-white/80 dark:bg-slate-900 border-rose-500/40 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40",
      glowRing: "focus:ring-rose-500",
    },
    amber: {
      border: "border-amber-500/40 dark:border-amber-500/30",
      bgBadge: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
      textAccent: "text-amber-600 dark:text-amber-400",
      displayBg: "bg-amber-950/10 dark:bg-amber-950/30 border-amber-500/30",
      btnPlus: "bg-amber-600 hover:bg-amber-500 text-white shadow-amber-600/30 active:scale-95",
      btnMinus: "bg-white/80 dark:bg-slate-900 border-amber-500/40 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40",
      glowRing: "focus:ring-amber-500",
    },
    cyan: {
      border: "border-cyan-500/40 dark:border-cyan-500/30",
      bgBadge: "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30",
      textAccent: "text-cyan-600 dark:text-cyan-400",
      displayBg: "bg-cyan-950/10 dark:bg-cyan-950/30 border-cyan-500/30",
      btnPlus: "bg-cyan-600 hover:bg-cyan-500 text-white shadow-cyan-600/30 active:scale-95",
      btnMinus: "bg-white/80 dark:bg-slate-900 border-cyan-500/40 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-50 dark:hover:bg-cyan-950/40",
      glowRing: "focus:ring-cyan-500",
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
        "glow-card p-5 sm:p-6 border-2 flex flex-col justify-between transition-all duration-200 select-none",
        themeStyles.border
      )}
    >
      {/* Cabecalho da Falha */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <div className={cn("p-2 rounded-xl border", themeStyles.bgBadge)}>
            <Icon className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div>
            <h3 className="font-heading font-extrabold text-lg sm:text-xl text-slate-900 dark:text-slate-50 tracking-tight">
              {label}
            </h3>
            <span className="text-[11px] font-mono text-slate-500 font-semibold">
              Código {code}
            </span>
          </div>
        </div>
        <span className={cn("text-xs font-bold px-2.5 py-1 rounded-lg border", themeStyles.bgBadge)}>
          Somatório Bobina
        </span>
      </div>

      {/* Visor Estilo Calculadora Digital & Botoes Grandes + e - */}
      <div className="py-5 sm:py-6 flex flex-col sm:flex-row items-center gap-4">
        {/* Display do Somatorio */}
        <div
          className={cn(
            "flex-1 w-full p-4 rounded-2xl border-2 flex flex-col items-center justify-center min-h-[110px] shadow-inner",
            themeStyles.displayBg
          )}
        >
          <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
            Total de Peças
          </span>
          <div className="font-mono font-black text-6xl sm:text-7xl text-slate-900 dark:text-white tracking-tighter">
            {count}
          </div>
        </div>

        {/* Botoes Grandes Estilo Calculadora */}
        <div className="flex items-center gap-3 w-full sm:w-auto">
          {/* Botao Diminuir (-) */}
          <button
            type="button"
            onClick={handleMinus}
            disabled={count <= 0 || isLoading}
            className={cn(
              "flex-1 sm:w-24 h-24 rounded-2xl border-2 flex flex-col items-center justify-center font-black text-3xl transition-all cursor-pointer shadow-md active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed",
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
              "flex-1 sm:w-32 h-24 rounded-2xl flex flex-col items-center justify-center font-black text-3xl transition-all cursor-pointer shadow-xl active:scale-95",
              themeStyles.btnPlus
            )}
            title="Adicionar uma peça (+1)"
          >
            <Plus className="w-10 h-10 stroke-[3.5]" />
            <span className="text-[11px] font-sans font-bold uppercase tracking-wider mt-0.5">
              +1 Peça
            </span>
          </button>
        </div>
      </div>

      {/* Indicador de Status Inferior */}
      <div className="pt-2 flex items-center justify-between text-[11px] text-slate-500">
        <span>Toque no botão para somar ou subtrair</span>
        <span className={cn("font-bold", themeStyles.textAccent)}>
          {count > 0 ? `${count} apontada(s)` : "Zero defeitos"}
        </span>
      </div>
    </div>
  );
}
