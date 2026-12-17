"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BarChart3,
  Box,
  FileSpreadsheet,
  Plus,
  Tablet,
  Tv,
} from "lucide-react";
import { FactorySectorSpec } from "@/types/pcp";
import { cn } from "@/lib/utils";

interface SectorToolbarProps {
  sector: FactorySectorSpec;
  activeView: "3d" | "dashboard";
  onChangeView: (view: "3d" | "dashboard") => void;
  onBackToCampus: () => void;
  onOpenPowerBiModal?: () => void;
  onOpenEntryModal?: () => void;
}

export function SectorToolbar({
  sector,
  activeView,
  onChangeView,
  onBackToCampus,
  onOpenPowerBiModal,
  onOpenEntryModal,
}: SectorToolbarProps) {
  const isExpansion = sector.status === "em_expansao";

  return (
    <section className="chrome-card bg-white p-3.5 sm:p-4 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
      {/* Esquerda: Voltar + Titulo + Alternador Padronizado (Setor 3D vs Dashboard) */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={onBackToCampus}
          className="glossy-pill glossy-pill-white px-3 py-1.5 text-xs font-black text-slate-900 border border-slate-300 gap-1.5 cursor-pointer"
          title="Voltar ao Complexo 3D das 3 Fábricas"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-sky-700" />
          <span>3 Fábricas (3D)</span>
        </button>

        <div className="h-5 w-px bg-slate-200 hidden sm:block" />

        <div className="flex items-center gap-1 p-1 rounded-full bg-slate-100 border border-slate-200 shadow-inner">
          <button
            type="button"
            onClick={() => onChangeView("3d")}
            className={cn(
              "glossy-pill px-3.5 py-1.5 text-xs font-black gap-1.5 cursor-pointer",
              activeView === "3d"
                ? "glossy-pill-blue text-white"
                : "bg-transparent text-slate-700 hover:text-slate-950"
            )}
          >
            <Box className="w-3.5 h-3.5" />
            <span>Setor 3D</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeView("dashboard")}
            className={cn(
              "glossy-pill px-3.5 py-1.5 text-xs font-black gap-1.5 cursor-pointer",
              activeView === "dashboard"
                ? "glossy-pill-blue text-white"
                : "bg-transparent text-slate-700 hover:text-slate-950"
            )}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Dashboard</span>
          </button>
        </div>

        <span
          className={cn(
            "px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border",
            isExpansion
              ? "bg-amber-50 text-amber-900 border-amber-300"
              : "bg-emerald-50 text-emerald-900 border-emerald-300"
          )}
        >
          {sector.name}
        </span>
      </div>

      {/* Direita: Funcoes do Setor (Modo Tablet, Modo TV + extras por setor) */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {sector.id === "corte" && (
          <Link
            href="/pcp"
            className="glossy-pill glossy-pill-white px-3 py-1.5 text-xs font-black text-slate-900 border border-slate-300 gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            <span>PCP</span>
          </Link>
        )}

        <Link
          href={sector.id === "extrusao" ? "/terminal/extrusao" : "/terminal"}
          className="glossy-pill glossy-pill-white px-3 py-1.5 text-xs font-black text-slate-900 border border-slate-300 gap-1.5"
        >
          <Tablet className="w-3.5 h-3.5 text-sky-700" />
          <span>Modo Tablet</span>
        </Link>

        <Link
          href={sector.routeTvSector ? `/tv?setor=${sector.routeTvSector}` : "/tv"}
          className="glossy-pill glossy-pill-navy px-3 py-1.5 text-xs font-black text-white gap-1.5"
        >
          <Tv className="w-3.5 h-3.5 text-sky-400" />
          <span>Modo TV</span>
        </Link>

        {sector.id === "tecelagem" && onOpenPowerBiModal && (
          <button
            type="button"
            onClick={onOpenPowerBiModal}
            className="glossy-pill glossy-pill-amber px-3 py-1.5 text-xs font-black gap-1.5 cursor-pointer"
          >
            <BarChart3 className="w-3.5 h-3.5 text-amber-950 stroke-[2.5]" />
            <span>Power BI</span>
          </button>
        )}

        {sector.id === "tecelagem" && onOpenEntryModal && (
          <button
            type="button"
            onClick={onOpenEntryModal}
            className="glossy-pill glossy-pill-blue px-3.5 py-1.5 text-xs font-black text-white gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>Lançar</span>
          </button>
        )}
      </div>
    </section>
  );
}
