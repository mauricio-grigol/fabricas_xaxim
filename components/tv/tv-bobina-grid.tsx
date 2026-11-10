"use client";

import React, { useMemo } from "react";
import { QrCode, Factory, Cpu, AlertTriangle, ShieldAlert, Calendar } from "lucide-react";
import { WasteRecord, Machine } from "@/types/waste";
import { DwBobinaTearRecord } from "@/types/dw";
import { normalizeManualBobinaInput } from "@/lib/utils";

interface TvBobinaGridProps {
  records: WasteRecord[];
  machines: Machine[];
  dwMap?: Map<string, DwBobinaTearRecord>;
}

interface BobinaAggregate {
  bobinaNumero: string;
  machineId: string;
  machineName: string;
  totalQuantity: number;
  falhaTecelagem: number;
  falhaCorte: number;
  emenda: number;
  isCritical: boolean;
  lastLoggedAt: string;
}

export function TvBobinaGrid({ records, machines, dwMap }: TvBobinaGridProps) {
  const getMachineName = (id: string) =>
    machines.find((m) => m.id === id)?.name.replace("Máquina ", "Máq. ") || id;

  // Agrega registros por bobina e extrai estritamente os últimos 10 lançamentos
  const latest10 = useMemo(() => {
    const map: Record<string, BobinaAggregate> = {};

    records.forEach((r) => {
      const raw = r.bobinaNumero?.trim();
      if (!raw) return;

      if (!map[raw]) {
        map[raw] = {
          bobinaNumero: raw,
          machineId: r.machineId,
          machineName: getMachineName(r.machineId),
          totalQuantity: 0,
          falhaTecelagem: 0,
          falhaCorte: 0,
          emenda: 0,
          isCritical: false,
          lastLoggedAt: r.loggedAt,
        };
      }

      map[raw].totalQuantity += r.quantity;
      if (r.wasteType === "falha_tecelagem") map[raw].falhaTecelagem += r.quantity;
      if (r.wasteType === "falha_corte") map[raw].falhaCorte += r.quantity;
      if (r.wasteType === "emenda") map[raw].emenda += r.quantity;

      if (new Date(r.loggedAt) > new Date(map[raw].lastLoggedAt)) {
        map[raw].lastLoggedAt = r.loggedAt;
        map[raw].machineId = r.machineId;
        map[raw].machineName = getMachineName(r.machineId);
      }
    });

    Object.values(map).forEach((b) => {
      b.isCritical = b.falhaTecelagem > 3;
    });

    return Object.values(map)
      .sort((a, b) => new Date(b.lastLoggedAt).getTime() - new Date(a.lastLoggedAt).getTime())
      .slice(0, 10);
  }, [records, machines]);

  const formatTime = (iso?: string | null) => {
    if (!iso) return "--:--";
    const d = new Date(iso);
    return isNaN(d.getTime()) ? "--:--" : d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  };

  const formatDate = (iso?: string | null) => {
    if (!iso) return "--/--";
    const d = new Date(iso);
    return isNaN(d.getTime()) ? "--/--" : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  };

  return (
    <div className="chrome-card p-2.5 sm:p-3 bg-white border border-slate-200/90 shadow-sm flex flex-col flex-1 min-h-0">
      {/* Header da Seção */}
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg glossy-pill-blue flex items-center justify-center text-white shrink-0 shadow-xs">
            <QrCode className="w-3.5 h-3.5 stroke-[2.5]" />
          </div>
          <h3 className="font-heading font-black text-xs sm:text-sm text-slate-950">
            Gestão e Desempenho por Bobina
          </h3>
          <span className="glossy-pill glossy-pill-white px-2 py-0.5 text-[10px] font-mono font-black border border-slate-300">
            Últimos 10 lançamentos
          </span>
        </div>

        <div className="flex items-center gap-2 text-[10px] font-bold text-slate-600">
          <span className="hidden sm:inline">Exibição contínua sem rolagem</span>
        </div>
      </div>

      {/* Grid 2x5 com exatamente até 10 bobinas */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2 flex-1 min-h-0">
        {latest10.map((b) => {
          const clean = normalizeManualBobinaInput(b.bobinaNumero).normalized;
          const dwInfo = dwMap?.get(b.bobinaNumero) || (clean ? dwMap?.get(clean) : undefined);

          return (
            <div
              key={b.bobinaNumero}
              className={`rounded-xl p-2 border flex flex-col justify-between transition-all shadow-2xs relative overflow-hidden ${
                b.isCritical
                  ? "bg-rose-50/60 border-rose-300 ring-1 ring-rose-400"
                  : "bg-slate-50/70 border-slate-200"
              }`}
            >
              {/* Linha 1: Número da Bobina + Tear */}
              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="font-mono font-black text-[11px] sm:text-xs text-slate-950 truncate">
                    {b.bobinaNumero}
                  </span>

                  {dwInfo?.codigoTear ? (
                    <span className="glossy-pill glossy-pill-blue px-1.5 py-0.2 text-[9px] font-mono font-black text-white shrink-0 shadow-xs gap-0.5">
                      <Factory className="w-2.5 h-2.5 text-sky-100" />
                      {dwInfo.codigoTear.replace("Tear ", "T-")}
                    </span>
                  ) : (
                    <span className="glossy-pill glossy-pill-white px-1.5 py-0.2 text-[8px] text-sky-800 font-extrabold border border-sky-200 shrink-0">
                      Pendente
                    </span>
                  )}
                </div>

                {/* Linha 2: Máquina + Horário do Corte */}
                <div className="flex items-center justify-between text-[9px] font-bold text-slate-600 mb-1">
                  <span className="inline-flex items-center gap-0.5 text-slate-950 font-black truncate">
                    <Cpu className="w-2.5 h-2.5 text-sky-700 shrink-0" />
                    {b.machineName}
                  </span>
                  <span className="font-mono shrink-0 text-slate-500" title="Data e hora do último apontamento no corte">
                    {formatTime(b.lastLoggedAt)} ({formatDate(b.lastLoggedAt)})
                  </span>
                </div>

                {/* Linha 2.5: Data e Hora da Tecelagem no Tear (DW) */}
                <div className="mb-1.5 flex items-center">
                  {dwInfo?.dataTecelagem ? (
                    <span
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-900 border border-slate-200 font-mono text-[9px] font-black shadow-2xs"
                      title="Data e hora em que a bobina foi tecida no tear"
                    >
                      <Calendar className="w-2.5 h-2.5 text-sky-600 shrink-0" />
                      Tecelagem: {formatDate(dwInfo.dataTecelagem)} {formatTime(dwInfo.dataTecelagem)}
                    </span>
                  ) : (
                    <span
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-slate-100/60 text-slate-400 border border-slate-200/60 font-mono text-[8.5px] font-medium"
                      title="Data da tecelagem pendente no DW"
                    >
                      <Calendar className="w-2.5 h-2.5 text-slate-300 shrink-0" />
                      Tecelagem: Pendente DW
                    </span>
                  )}
                </div>

                {b.isCritical && (
                  <div className="mb-1">
                    <span className="glossy-pill glossy-pill-red px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wider shadow-xs animate-pulse w-full justify-center">
                      Alerta Tecelagem (&gt;3)
                    </span>
                  </div>
                )}
              </div>

              {/* Linha 3: Badges de Resíduos + Total */}
              <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-200/80">
                <div className="flex items-center gap-0.5 text-[9px] font-mono font-black">
                  <span
                    className={`px-1 py-0.2 rounded ${
                      b.falhaTecelagem > 0 ? "bg-rose-100 text-rose-800 font-black" : "text-slate-400"
                    }`}
                    title="Falha de Tecelagem"
                  >
                    T:{b.falhaTecelagem}
                  </span>
                  <span
                    className={`px-1 py-0.2 rounded ${
                      b.falhaCorte > 0 ? "bg-amber-100 text-amber-800 font-black" : "text-slate-400"
                    }`}
                    title="Falha de Corte"
                  >
                    C:{b.falhaCorte}
                  </span>
                  <span
                    className={`px-1 py-0.2 rounded ${
                      b.emenda > 0 ? "bg-cyan-100 text-cyan-800 font-black" : "text-slate-400"
                    }`}
                    title="Emenda"
                  >
                    E:{b.emenda}
                  </span>
                </div>

                <div className="glossy-pill glossy-pill-navy px-1.5 py-0.5 text-[9px] font-mono font-black text-white shrink-0">
                  {b.totalQuantity} pçs
                </div>
              </div>
            </div>
          );
        })}

        {latest10.length === 0 && (
          <div className="col-span-full py-8 text-center text-xs font-bold text-slate-500">
            Aguardando primeiros lançamentos da produção...
          </div>
        )}
      </div>
    </div>
  );
}
