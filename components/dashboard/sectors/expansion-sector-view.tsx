"use client";

import React from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Cpu,
  Layers,
  Scale,
  Sparkles,
  Tv,
} from "lucide-react";
import { FactorySectorSpec } from "@/types/pcp";
import { cn } from "@/lib/utils";

interface ExpansionSectorDashboardViewProps {
  sector: FactorySectorSpec;
  onBackToCampus: () => void;
}

const ROADMAP_BY_SECTOR: Record<
  "laminacao" | "extrusao",
  {
    headline: string;
    subtitle: string;
    accentBadgeClass: string;
    plannedModules: Array<{ title: string; detail: string; icon: "layers" | "scale" | "cpu" | "tv" }>;
  }
> = {
  laminacao: {
    headline: "Setor de Laminação — Vaga de Expansão",
    subtitle:
      "Espaço estruturado e reservado na arquitetura multi-fábrica para receber os controles completos da Laminação em futuras implementações.",
    accentBadgeClass: "bg-violet-100 text-violet-950 border-violet-300",
    plannedModules: [
      {
        title: "Consumo Tecido Cru vs. Filme (DW)",
        detail: "Batimento da massa da bobina tecida de entrada + filme PP/PE aplicado e variação de gramatura.",
        icon: "scale",
      },
      {
        title: "Indicadores de Qualidade & Aderência",
        detail: "Controle de refugo de laminação, emendas de troca de rolo e largura útil laminada.",
        icon: "layers",
      },
      {
        title: "Laminadoras 3D + Segurança NR-12",
        detail: "Modelo 3D dedicado sob demanda seguindo o mesmo padrão leve (LOD-1 e LOD-2) do setor de Corte.",
        icon: "cpu",
      },
      {
        title: "Modo TV & Tablet de Laminação",
        detail: "Painéis padronizados integrados à tela cheia da fábrica e apontamento com Poka-Yoke no tablet.",
        icon: "tv",
      },
    ],
  },
  extrusao: {
    headline: "Setor de Extrusão — Vaga de Expansão",
    subtitle:
      "Área reservada na Fábrica 1 para futura integração das linhas de extrusão e fiação de fitas de polipropileno.",
    accentBadgeClass: "bg-amber-100 text-amber-950 border-amber-300",
    plannedModules: [
      {
        title: "Consumo de Resina & Aditivos",
        detail: "Balanço de massa entre silos de PP, aditivos UV/pigmentos e produção de fitas/tubetes.",
        icon: "scale",
      },
      {
        title: "Controle de Título (Denier) & Borra",
        detail: "Medição de resíduos de partida, troca de tela e paradas programadas em tempo real.",
        icon: "layers",
      },
      {
        title: "Extrusoras 3D sob Demanda",
        detail: "Visualização 3D leve integrada diretamente ao interior da Fábrica 1.",
        icon: "cpu",
      },
      {
        title: "Painel TV & Apontamento Tablet",
        detail: "Indicadores de eficiência de extrusão sincronizados ao vivo.",
        icon: "tv",
      },
    ],
  },
};

export function ExpansionSectorDashboardView({
  sector,
  onBackToCampus,
}: ExpansionSectorDashboardViewProps) {
  const key: "laminacao" | "extrusao" =
    sector.id === "extrusao" ? "extrusao" : "laminacao";
  const cfg = ROADMAP_BY_SECTOR[key];

  return (
    <div className="space-y-5">
      {/* Banner Principal da Vaga de Expansao */}
      <section className="chrome-card bg-white p-6 sm:p-8 border-2 border-dashed border-slate-300 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider border",
                cfg.accentBadgeClass
              )}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Em Expansão • Vaga Reservada</span>
            </span>
            <h2 className="font-heading font-black text-2xl sm:text-3xl text-slate-950">
              {cfg.headline}
            </h2>
            <p className="text-sm font-medium text-slate-600 leading-relaxed">
              {cfg.subtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={onBackToCampus}
            className="glossy-pill glossy-pill-white px-4 py-2 text-xs font-black text-slate-900 border border-slate-300 gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-sky-700" />
            <span>Voltar às 3 Fábricas (3D)</span>
          </button>
        </div>

        {/* Cartoes Placeholder da Estrutura Planejada */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          {cfg.plannedModules.map((mod) => (
            <div
              key={mod.title}
              className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2"
            >
              <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-700 shadow-2xs">
                {mod.icon === "scale" ? (
                  <Scale className="w-4 h-4 text-emerald-600" />
                ) : mod.icon === "layers" ? (
                  <Layers className="w-4 h-4 text-amber-600" />
                ) : mod.icon === "cpu" ? (
                  <Cpu className="w-4 h-4 text-sky-600" />
                ) : (
                  <Tv className="w-4 h-4 text-violet-600" />
                )}
              </div>
              <h3 className="font-heading font-black text-sm text-slate-950">
                {mod.title}
              </h3>
              <p className="text-xs font-medium text-slate-600 leading-relaxed">
                {mod.detail}
              </p>
            </div>
          ))}
        </div>

        <div className="p-4 rounded-2xl bg-slate-950 text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-bold">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Arquitetura modular pronta: 0% de peso de GPU/dados carregado enquanto este setor estiver em stand-by.
            </span>
          </div>
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/10 text-emerald-300 text-[11px] font-mono font-black">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Slot Registrado ({sector.id.toUpperCase()})</span>
          </span>
        </div>
      </section>
    </div>
  );
}
