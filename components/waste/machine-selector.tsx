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
        <label className="text-xs uppercase tracking-wider font-extrabold text-slate-900 flex items-center gap-2">
          <Cpu className="w-4 h-4 text-cyan-600" />
          <span>Máquina em Operação (3 Unidades)</span>
        </label>
        <span className="text-[11px] text-slate-700 font-bold">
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
                "relative flex items-center justify-between p-3.5 rounded-xl border-2 text-left transition-all duration-200 cursor-pointer min-h-[52px]",
                isSelected
                  ? "bg-cyan-50 border-cyan-600 text-slate-950 shadow-md ring-1 ring-cyan-500/40"
                  : "bg-white border-slate-300 text-slate-800 hover:border-slate-400 hover:bg-slate-50"
              )}
            >
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    "w-2.5 h-2.5 rounded-full transition-all",
                    isSelected
                      ? "bg-cyan-500 animate-pulse"
                      : "bg-slate-400"
                  )}
                />
                <div>
                  <div className="font-heading font-black text-sm tracking-tight text-slate-950">
                    {machine.name}
                  </div>
                  <div className="text-[11px] text-slate-700 font-semibold">
                    {machine.code} • {machine.description}
                  </div>
                </div>
              </div>

              {isSelected && (
                <div className="p-1 rounded-full bg-cyan-600 text-white">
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
