"use client";

import React from "react";
import Link from "next/link";
import { Activity, Database, Plus, BarChart3, Tablet } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";

interface AppHeaderProps {
  isCloudConnected: boolean;
  onOpenConfig?: () => void;
  onOpenEntryModal?: () => void;
  onOpenPowerBiModal?: () => void;
}

export function AppHeader({
  isCloudConnected,
  onOpenConfig,
  onOpenEntryModal,
  onOpenPowerBiModal,
}: AppHeaderProps) {
  return (
    <header className="glass-panel sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-700/80 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
        {/* Logo e Titulo */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-cyan-700 flex items-center justify-center text-white shadow-md shadow-cyan-500/20 shrink-0">
            <Activity className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-heading font-extrabold text-base sm:text-lg tracking-tight text-slate-900 dark:text-white">
                ResíduoBag <span className="text-cyan-600 dark:text-cyan-400">F1</span>
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-pulse" />
                Tempo Real
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-300 hidden md:block">
              Tecelagem • Corte • Emenda
            </p>
          </div>
        </div>

        {/* Botoes de Acao Principais */}
        <div className="flex items-center gap-2">
          {/* Link para o Terminal Tablet */}
          <Link
            href="/terminal"
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-cyan-500/30 dark:border-cyan-500/50 bg-cyan-500/10 dark:bg-cyan-500/20 text-cyan-800 dark:text-cyan-200 hover:bg-cyan-500/20 transition-all cursor-pointer"
            title="Abrir Terminal de Lançamento para Tablet"
          >
            <Tablet className="w-4 h-4" />
            <span className="hidden sm:inline">Modo Tablet</span>
          </Link>

          {/* Botao Power BI */}
          <button
            type="button"
            onClick={onOpenPowerBiModal}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-amber-500/30 dark:border-amber-500/50 bg-amber-500/10 dark:bg-amber-500/20 text-amber-800 dark:text-amber-200 hover:bg-amber-500/20 transition-all cursor-pointer"
            title="Conectar ao Power BI"
          >
            <BarChart3 className="w-4 h-4" />
            <span className="hidden sm:inline">Power BI</span>
          </button>

          {/* Botao Primario: Novo Apontamento */}
          <button
            type="button"
            onClick={onOpenEntryModal}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold font-heading bg-cyan-600 hover:bg-cyan-500 text-white dark:bg-cyan-500 dark:hover:bg-cyan-400 dark:text-slate-950 shadow-md shadow-cyan-500/20 active:scale-95 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>Novo Lançamento</span>
          </button>

          {/* Status Supabase */}
          <button
            type="button"
            onClick={onOpenConfig}
            className="hidden lg:flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-xs font-medium bg-white/60 dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-cyan-500 text-slate-700 dark:text-slate-200 cursor-pointer"
            title="Configurações e Conexão Supabase"
          >
            <Database className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
            <span className="font-semibold">
              {isCloudConnected ? "Cloud F1" : "Modo Local"}
            </span>
          </button>

          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
