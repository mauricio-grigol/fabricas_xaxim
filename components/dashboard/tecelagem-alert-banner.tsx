"use client";

import React from "react";
import { ShieldAlert, CheckCircle2, ChevronRight, AlertTriangle, Cpu } from "lucide-react";
import { WasteRecord, Machine } from "@/types/waste";

interface TecelagemAlertBannerProps {
  records: WasteRecord[];
  machines: Machine[];
  onSelectBobina?: (bobinaNumero: string) => void;
}

interface CriticalBobina {
  bobinaNumero: string;
  machineId: string;
  machineName: string;
  falhaTecelagem: number;
  totalDefeitos: number;
  lastLoggedAt: string;
}

export function TecelagemAlertBanner({
  records,
  machines,
  onSelectBobina,
}: TecelagemAlertBannerProps) {
  // Agrupa os registros por bobina e calcula o total de falhas de tecelagem
  const bobinaMap: Record<
    string,
    {
      machineId: string;
      falhaTecelagem: number;
      totalDefeitos: number;
      lastLoggedAt: string;
    }
  > = {};

  records.forEach((r) => {
    const bobina = r.bobinaNumero?.trim();
    if (!bobina) return;

    if (!bobinaMap[bobina]) {
      bobinaMap[bobina] = {
        machineId: r.machineId,
        falhaTecelagem: 0,
        totalDefeitos: 0,
        lastLoggedAt: r.loggedAt,
      };
    }

    bobinaMap[bobina].totalDefeitos += r.quantity;
    if (r.wasteType === "falha_tecelagem") {
      bobinaMap[bobina].falhaTecelagem += r.quantity;
    }
    if (new Date(r.loggedAt) > new Date(bobinaMap[bobina].lastLoggedAt)) {
      bobinaMap[bobina].lastLoggedAt = r.loggedAt;
      bobinaMap[bobina].machineId = r.machineId;
    }
  });

  const getMachineName = (id: string) =>
    machines.find((m) => m.id === id)?.name || id;

  // Filtra bobinas que ultrapassaram o limite crítico (> 3 falhas de tecelagem)
  const criticalBobinas: CriticalBobina[] = Object.entries(bobinaMap)
    .filter(([_, data]) => data.falhaTecelagem > 3)
    .map(([bobinaNumero, data]) => ({
      bobinaNumero,
      machineId: data.machineId,
      machineName: getMachineName(data.machineId),
      falhaTecelagem: data.falhaTecelagem,
      totalDefeitos: data.totalDefeitos,
      lastLoggedAt: data.lastLoggedAt,
    }))
    .sort((a, b) => b.falhaTecelagem - a.falhaTecelagem);

  const hasCriticalAlerts = criticalBobinas.length > 0;

  // Estado Positivo: Zero bobinas com > 3 falhas de tecelagem
  if (!hasCriticalAlerts) {
    return (
      <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-3.5 sm:p-4 text-emerald-950 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-emerald-100 text-emerald-800 border border-emerald-300 shrink-0">
            <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div>
            <h3 className="font-heading font-black text-sm sm:text-base text-emerald-950 flex items-center gap-2">
              <span>Controle de Tecelagem Estável</span>
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-200 text-emerald-900 border border-emerald-300">
                Tolerância ≤ 3 Atendida
              </span>
            </h3>
            <p className="text-xs text-emerald-900 font-medium">
              Nenhuma bobina registrou mais de 3 falhas de tecelagem no período monitorado.
            </p>
          </div>
        </div>

        <div className="text-xs font-mono font-bold text-emerald-800 bg-emerald-100 px-3 py-1 rounded-xl border border-emerald-200">
          Limite de alerta: &gt; 3 pçs
        </div>
      </div>
    );
  }

  // Estado Crítico: Pelo menos uma bobina registrou > 3 falhas de tecelagem
  return (
    <div className="bg-rose-50 border-2 border-rose-500 rounded-2xl p-4 sm:p-5 shadow-lg shadow-rose-500/10 space-y-3.5 animate-in fade-in duration-200">
      {/* Cabecalho de Alerta Principal */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b-2 border-rose-200">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-rose-600 text-white shadow-md border-2 border-rose-700 animate-pulse shrink-0">
            <ShieldAlert className="w-6 h-6 stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-rose-600 text-white font-heading font-black text-[10px] sm:text-xs uppercase tracking-wider shadow-sm">
                Alerta Crítico de Qualidade
              </span>
              <span className="text-xs font-mono font-black text-rose-800">
                {criticalBobinas.length} bobina(s) em desvio
              </span>
            </div>
            <h2 className="font-heading font-black text-base sm:text-lg text-rose-950 tracking-tight mt-0.5">
              Bobinas com Mais de 3 Falhas de Tecelagem
            </h2>
            <p className="text-xs text-rose-900 font-bold">
              Intervenção requerida: as bobinas abaixo ultrapassaram o teto máximo de 3 peças com defeito de tecelagem.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-100 border border-rose-300 text-xs text-rose-900 font-bold">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>Ação Corretiva Imediata</span>
        </div>
      </div>

      {/* Grade de Bobinas Criticas */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {criticalBobinas.map((b) => (
          <div
            key={b.bobinaNumero}
            className="bg-white rounded-xl p-3.5 border-2 border-rose-300 shadow-sm flex flex-col justify-between gap-2.5 hover:border-rose-500 transition-colors"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10px] uppercase font-black tracking-wider text-rose-700 block">
                  Bobina Crítica
                </span>
                <span className="font-mono font-black text-sm sm:text-base text-slate-950">
                  {b.bobinaNumero}
                </span>
                <div className="flex items-center gap-1.5 text-xs text-slate-700 font-bold mt-0.5">
                  <Cpu className="w-3.5 h-3.5 text-cyan-700 shrink-0" />
                  <span>{b.machineName}</span>
                </div>
              </div>

              {/* Destaque das Falhas de Tecelagem */}
              <div className="text-right">
                <span className="px-2.5 py-1 rounded-xl bg-rose-100 border-2 border-rose-400 text-rose-950 font-heading font-black text-xs sm:text-sm block shadow-xs">
                  {b.falhaTecelagem} pçs
                </span>
                <span className="text-[10px] text-rose-700 font-black block mt-0.5">
                  Tecelagem (&gt;3)
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-rose-100 text-xs">
              <span className="text-slate-700 font-bold">
                Total na bobina: <strong className="text-slate-950">{b.totalDefeitos} peças</strong>
              </span>

              {onSelectBobina && (
                <button
                  type="button"
                  onClick={() => onSelectBobina(b.bobinaNumero)}
                  className="flex items-center gap-1 text-[11px] font-black text-cyan-800 hover:text-cyan-950 hover:underline cursor-pointer"
                >
                  <span>Ver Detalhes</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
