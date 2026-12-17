"use client";

import React from "react";
import Link from "next/link";
import {
  Activity,
  Building2,
  ChevronRight,
  Tablet,
  Tv,
} from "lucide-react";
import { PwaInstallButton } from "@/components/pwa/pwa-install-button";
import { FactoryId, SectorId } from "@/types/pcp";
import {
  FACTORY_SECTORS_CATALOG,
  getFactoryById,
  getSectorById,
} from "@/lib/pcp/plant-hierarchy-catalog";
import { cn } from "@/lib/utils";

interface AppHeaderProps {
  isCloudConnected?: boolean;
  onOpenConfig?: () => void;
  selectedFactoryId?: FactoryId | null;
  selectedSectorId?: SectorId | null;
  onNavigateCampus?: () => void;
  onNavigateSector?: (factoryId: FactoryId, sectorId: SectorId) => void;
}

export function AppHeader({
  selectedFactoryId = null,
  selectedSectorId = null,
  onNavigateCampus,
  onNavigateSector,
}: AppHeaderProps) {
  const activeFactory = getFactoryById(selectedFactoryId);
  const activeSector = getSectorById(selectedSectorId);

  return (
    <header className="glass-panel sticky top-0 z-40 border-b border-slate-200/90 shadow-sm backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
        {/* Logo e Titulo com Estilo Estúdio */}
        <button
          type="button"
          onClick={() => onNavigateCampus?.()}
          className="flex items-center gap-2.5 sm:gap-3 shrink-0 text-left cursor-pointer group"
          title="Voltar para a visão 3D das 3 Fábricas"
        >
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl glossy-pill-blue flex items-center justify-center text-white shadow-md shadow-sky-500/25 shrink-0 group-hover:scale-105 transition-transform">
            <Activity className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <h1 className="font-heading font-black text-sm sm:text-lg tracking-tight text-slate-950">
                Rafitec
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-sky-50 text-sky-800 border border-sky-300">
                <span className="w-2 h-2 rounded-full bg-sky-500 animate-pulse" />
                {activeSector ? activeSector.shortName : activeFactory ? activeFactory.name : "Complexo 3D"}
              </span>
            </div>
            <p className="text-[10px] sm:text-[11px] font-bold text-slate-600 hidden md:block">
              Complexo Industrial • Dev. Mauricio Grigol
            </p>
          </div>
        </button>

        {/* Botoes de Acao Globais (fora de um setor; dentro do Setor ficam na barra do Setor) */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {!selectedSectorId && (
            <>
              <Link
                href="/terminal"
                className="glossy-pill glossy-pill-white px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs text-slate-900 gap-1.5"
                title="Abrir Terminal de Lançamento para Tablet"
              >
                <Tablet className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-700 shrink-0" />
                <span className="hidden sm:inline">Modo Tablet</span>
              </Link>

              <Link
                href="/tv"
                className="glossy-pill glossy-pill-white px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs text-slate-900 gap-1.5"
                title="Abrir Modo TV em Tela Cheia (Chão de Fábrica)"
              >
                <Tv className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-purple-700 shrink-0" />
                <span className="hidden sm:inline">Modo TV</span>
              </Link>
            </>
          )}

          {/* Botao Baixar App Dashboard */}
          <PwaInstallButton mode="dashboard" />
        </div>
      </div>

      {/* Barra Secundaria de Navegacao Hierarquica: 3 Fabricas (3D) -> Setor */}
      <div className="border-t border-slate-200/70 bg-slate-50/85">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          {/* Breadcrumb */}
          <nav className="flex items-center gap-1 flex-wrap font-black">
            <button
              type="button"
              onClick={() => onNavigateCampus?.()}
              className={cn(
                "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border transition-colors cursor-pointer",
                !activeSector
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
              )}
            >
              <Building2 className="w-3 h-3" />
              <span>3 Fábricas (3D)</span>
            </button>

            {activeFactory && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-300">
                  <span>{activeFactory.name}</span>
                </span>
              </>
            )}

            {activeFactory && activeSector && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-700 text-white border border-emerald-700">
                  <span>{activeSector.name}</span>
                </span>
              </>
            )}
          </nav>

          {/* Acesso Rapido aos Setores Principais */}
          <div className="hidden lg:flex items-center gap-1.5">
            <span className="text-[10px] font-black uppercase text-slate-400 mr-0.5">
              Acesso Rápido:
            </span>
            {FACTORY_SECTORS_CATALOG.map((sec) => {
              const isCurrent = selectedSectorId === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => onNavigateSector?.(sec.factoryId, sec.id)}
                  className={cn(
                    "px-2.5 py-0.5 rounded-full text-[10.5px] font-black border transition-colors cursor-pointer",
                    isCurrent
                      ? "bg-sky-600 text-white border-sky-600"
                      : sec.status === "em_expansao"
                      ? "bg-white text-slate-500 border-dashed border-slate-300 hover:text-slate-900"
                      : "bg-white text-slate-700 border-slate-300 hover:border-sky-400"
                  )}
                >
                  {sec.factoryId.toUpperCase()} • {sec.shortName}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </header>
  );
}
