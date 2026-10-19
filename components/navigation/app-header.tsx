"use client";

import React from "react";
import { Activity, Database, Sparkles } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";

interface AppHeaderProps {
  isCloudConnected: boolean;
  onOpenConfig?: () => void;
}

export function AppHeader({ isCloudConnected, onOpenConfig }: AppHeaderProps) {
  return (
    <header className="glass-panel sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Logo e Titulo */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-cyan-700 flex items-center justify-center text-white shadow-md shadow-cyan-500/20">
            <Activity className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-heading font-extrabold text-base sm:text-lg tracking-tight text-slate-900 dark:text-slate-50">
                ResíduoBag <span className="text-cyan-600 dark:text-cyan-400">F1</span>
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border border-cyan-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-pulse" />
                Tempo Real
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">
              Controle Operacional • Tecelagem, Corte e Emenda
            </p>
          </div>
        </div>

        {/* Status e Acoes do Cabecalho */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenConfig}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-all duration-200 cursor-pointer bg-white/60 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 hover:border-cyan-500 text-slate-700 dark:text-slate-300"
            title="Configurações e Conexão Supabase"
          >
            <Database className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
            <span className="hidden md:inline">Supabase:</span>
            <span className="font-bold">
              {isCloudConnected ? "Cloud F1 Ativo" : "Modo Local / Demo"}
            </span>
          </button>

          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
