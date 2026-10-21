"use client";

import React from "react";
import Link from "next/link";
import { Activity, Plus, BarChart3, Tablet } from "lucide-react";
import { PwaInstallButton } from "@/components/pwa/pwa-install-button";

interface AppHeaderProps {
  isCloudConnected?: boolean;
  onOpenConfig?: () => void;
  onOpenEntryModal?: () => void;
  onOpenPowerBiModal?: () => void;
}

export function AppHeader({
  onOpenEntryModal,
  onOpenPowerBiModal,
}: AppHeaderProps) {
  return (
    <header className="glass-panel sticky top-0 z-40 border-b border-slate-300 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
        {/* Logo e Titulo */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-cyan-600 to-cyan-800 flex items-center justify-center text-white shadow-md shadow-cyan-600/25 shrink-0">
            <Activity className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-heading font-extrabold text-base sm:text-lg tracking-tight text-slate-900">
                ResíduoBag <span className="text-cyan-600">F1</span>
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-100 text-cyan-800 border border-cyan-300">
                <span className="w-2 h-2 rounded-full bg-cyan-600 animate-pulse" />
                Tempo Real
              </span>
            </div>
            <p className="text-[11px] font-medium text-slate-500 hidden md:block">
              Tecelagem • Corte • Emenda • Dev. Mauricio Grigol
            </p>
          </div>
        </div>

        {/* Botoes de Acao Principais */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Link para o Terminal Tablet */}
          <Link
            href="/terminal"
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border-2 border-cyan-400 bg-cyan-50 text-cyan-800 hover:bg-cyan-100 transition-all cursor-pointer shadow-sm"
            title="Abrir Terminal de Lançamento para Tablet"
          >
            <Tablet className="w-4 h-4 text-cyan-700" />
            <span className="hidden sm:inline">Modo Tablet</span>
          </Link>

          {/* Botao Baixar App Dashboard */}
          <PwaInstallButton mode="dashboard" />

          {/* Botao Power BI */}
          <button
            type="button"
            onClick={onOpenPowerBiModal}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border-2 border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100 transition-all cursor-pointer shadow-sm"
            title="Conectar ao Power BI"
          >
            <BarChart3 className="w-4 h-4 text-amber-700" />
            <span className="hidden sm:inline">Power BI</span>
          </button>

          {/* Botao Primario: Novo Apontamento */}
          <button
            type="button"
            onClick={onOpenEntryModal}
            className="flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-extrabold font-heading bg-cyan-600 hover:bg-cyan-500 text-white shadow-md shadow-cyan-600/25 active:scale-95 transition-all cursor-pointer border border-cyan-700"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>Novo Lançamento</span>
          </button>
        </div>
      </div>
    </header>
  );
}
