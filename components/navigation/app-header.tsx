"use client";

import React from "react";
import Link from "next/link";
import { Activity, Plus, BarChart3, Tablet, Tv } from "lucide-react";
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
    <header className="glass-panel sticky top-0 z-40 border-b border-slate-200/90 shadow-sm backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
        {/* Logo e Titulo com Estilo Estúdio */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl glossy-pill-blue flex items-center justify-center text-white shadow-md shadow-sky-500/25 shrink-0">
            <Activity className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <h1 className="font-heading font-black text-sm sm:text-lg tracking-tight text-slate-950">
                ResíduoBag <span className="text-sky-600">F1</span>
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-sky-50 text-sky-800 border border-sky-300">
                <span className="w-2 h-2 rounded-full bg-sky-500 animate-pulse" />
                Tempo Real
              </span>
            </div>
            <p className="text-[10px] sm:text-[11px] font-bold text-slate-600 hidden md:block">
              Tecelagem • Corte • Emenda • Dev. Mauricio Grigol
            </p>
          </div>
        </div>

        {/* Botoes de Acao Principais no Formato de Cápsulas Glossy 3D */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Link para o Terminal Tablet (Cápsula Porcelana /Pressed) */}
          <Link
            href="/terminal"
            className="glossy-pill glossy-pill-white px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs text-slate-900 gap-1.5"
            title="Abrir Terminal de Lançamento para Tablet"
          >
            <Tablet className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-700 shrink-0" />
            <span className="hidden sm:inline">Modo Tablet</span>
          </Link>

          {/* Link para o Modo TV (Tela Cheia Fabril) */}
          <Link
            href="/tv"
            className="glossy-pill glossy-pill-white px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs text-slate-900 gap-1.5"
            title="Abrir Modo TV em Tela Cheia (Chão de Fábrica)"
          >
            <Tv className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-purple-700 shrink-0" />
            <span className="hidden sm:inline">Modo TV</span>
          </Link>

          {/* Botao Baixar App Dashboard */}
          <PwaInstallButton mode="dashboard" />

          {/* Botao Power BI (Cápsula Âmbar Glossy) */}
          <button
            type="button"
            onClick={onOpenPowerBiModal}
            className="glossy-pill glossy-pill-amber px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs gap-1.5"
            title="Conectar ao Power BI"
          >
            <BarChart3 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-950 shrink-0 stroke-[2.5]" />
            <span className="hidden sm:inline">Power BI</span>
          </button>

          {/* Botao Primario: Novo Apontamento (Cápsula Azul Glossy - "Default" da referência) */}
          <button
            type="button"
            onClick={onOpenEntryModal}
            className="glossy-pill glossy-pill-blue px-3 sm:px-4 py-1.5 sm:py-2 text-xs gap-1.5"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span className="hidden xs:inline sm:inline">Novo Lançamento</span>
            <span className="xs:hidden sm:hidden">Lançar</span>
          </button>
        </div>
      </div>
    </header>
  );
}
