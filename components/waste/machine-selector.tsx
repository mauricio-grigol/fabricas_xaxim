import React from "react";
import { Cpu, Check } from "lucide-react";
import { Machine } from "@/types/waste";
import { cn } from "@/lib/utils";

interface MachineSelectorProps {
  machines: Machine[];
  selectedMachineId: string;
  onSelectMachine: (id: string) => void;
  className?: string;
}

export function MachineSelector({
  machines,
  selectedMachineId,
  onSelectMachine,
  className,
}: MachineSelectorProps) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-center justify-between">
        <label className="text-xs uppercase tracking-wider font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2">
          <Cpu className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
          <span>Máquina em Operação (3 Unidades)</span>
        </label>
        <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
          Selecione o posto de trabalho
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {machines.map((machine) => {
          const isSelected = machine.id === selectedMachineId;
          return (
            <button
              key={machine.id}
              type="button"
              onClick={() => onSelectMachine(machine.id)}
              className={cn(
                "relative flex items-center justify-between p-3.5 rounded-xl border text-left transition-all duration-200 cursor-pointer min-h-[52px]",
                isSelected
                  ? "bg-cyan-500/10 border-cyan-500 dark:border-cyan-400 text-slate-900 dark:text-white shadow-[0_0_20px_rgba(6,182,212,0.18)] ring-1 ring-cyan-500/40"
                  : "bg-white/70 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800"
              )}
            >
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    "w-2.5 h-2.5 rounded-full transition-all",
                    isSelected
                      ? "bg-cyan-500 animate-pulse"
                      : "bg-slate-400 dark:bg-slate-500"
                  )}
                />
                <div>
                  <div className="font-heading font-bold text-sm tracking-tight text-slate-900 dark:text-white">
                    {machine.name}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-300">
                    {machine.code} • {machine.description}
                  </div>
                </div>
              </div>

              {isSelected && (
                <div className="p-1 rounded-full bg-cyan-500 text-white dark:text-slate-950">
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
