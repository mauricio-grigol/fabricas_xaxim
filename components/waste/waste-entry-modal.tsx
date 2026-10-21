"use client";

import React, { useState } from "react";
import { X, Plus, ShieldAlert, Scissors, Layers, Cpu, Check, AlertCircle } from "lucide-react";
import { Machine, WasteType, WASTE_TYPES } from "@/types/waste";
import { wasteRecordSchema } from "@/lib/validation/waste";
import { cn } from "@/lib/utils";

interface WasteEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  machines: Machine[];
  initialMachineId?: string;
  onSubmit: (data: {
    machineId: string;
    wasteType: WasteType;
    quantity: number;
    bobinaNumero: string;
    notes?: string;
  }) => Promise<void>;
}

export function WasteEntryModal({
  isOpen,
  onClose,
  machines,
  initialMachineId = "m1",
  onSubmit,
}: WasteEntryModalProps) {
  const [selectedMachineId, setSelectedMachineId] = useState(initialMachineId);
  const [wasteType, setWasteType] = useState<WasteType>("falha_tecelagem");
  const [quantity, setQuantity] = useState<number>(1);
  const [bobinaNumero, setBobinaNumero] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const quickAdds = [1, 5, 10, 25, 50];
  const wasteIcons: Record<WasteType, React.ElementType> = {
    falha_tecelagem: ShieldAlert,
    falha_corte: Scissors,
    emenda: Layers,
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const cleanBobina = bobinaNumero.trim();
    if (!cleanBobina) {
      setErrorMsg("O número da bobina é obrigatório para registrar resíduos.");
      return;
    }

    const validation = wasteRecordSchema.safeParse({
      machineId: selectedMachineId,
      wasteType,
      quantity,
      bobinaNumero: cleanBobina,
      notes: notes.trim() || undefined,
    });

    if (!validation.success) {
      setErrorMsg(validation.error.issues[0]?.message || "Dados inválidos");
      return;
    }

    try {
      setIsSubmitting(true);
      await onSubmit({
        machineId: selectedMachineId,
        wasteType,
        quantity,
        bobinaNumero: cleanBobina,
        notes: notes.trim() || undefined,
      });
      setQuantity(1);
      setBobinaNumero("");
      setNotes("");
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Falha ao registrar");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200 overflow-y-auto">
      <div className="glow-card max-w-xl w-full p-4 sm:p-6 space-y-4 max-h-[94dvh] overflow-y-auto my-auto bg-white border-2 border-slate-300 rounded-2xl shadow-2xl">
        {/* Header do Modal */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-750">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center border border-cyan-500/20">
              <Plus className="w-4 h-4 stroke-[3]" />
            </div>
            <div>
              <h2 className="font-heading font-bold text-base sm:text-lg text-slate-900 dark:text-slate-100">
                Lançamento Operacional de Resíduo
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Selecione o posto, o tipo e a quantidade</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 1. Selecao da Maquina (3 Unidades) */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
              <span>1. Máquina em Operação</span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              {machines.map((m) => {
                const isSelected = m.id === selectedMachineId;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMachineId(m.id)}
                    className={cn(
                      "p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1",
                      isSelected
                        ? "bg-cyan-500/10 dark:bg-cyan-500/20 border-cyan-500 text-cyan-950 dark:text-cyan-200 shadow-sm ring-1 ring-cyan-500/40"
                        : "bg-white/50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600"
                    )}
                  >
                    <span className="font-heading font-bold text-xs">{m.name}</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">{m.code}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Tipo de Residuo */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              2. Categoria do Resíduo
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(WASTE_TYPES) as WasteType[]).map((typeKey) => {
                const meta = WASTE_TYPES[typeKey];
                const Icon = wasteIcons[typeKey];
                const isSelected = wasteType === typeKey;

                return (
                  <button
                    key={typeKey}
                    type="button"
                    onClick={() => setWasteType(typeKey)}
                    className={cn(
                      "p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-1",
                      isSelected
                        ? "bg-cyan-500/10 dark:bg-cyan-500/20 border-cyan-500 text-cyan-950 dark:text-cyan-200 ring-1 ring-cyan-500/40"
                        : "bg-white/50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold font-heading">{meta.label}</span>
                      <Icon className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                    </div>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{meta.code}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Quantidade com Botoes Rapidos */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              3. Quantidade de Peças
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                min={1}
                max={10000}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                className="flex-1 min-w-[100px] px-3.5 py-2 text-lg font-bold font-heading rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
                required
              />
              <div className="flex items-center gap-1">
                {quickAdds.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setQuantity((prev) => prev + n)}
                    className="px-2.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-cyan-500 hover:text-cyan-600 dark:hover:text-cyan-300 transition-colors cursor-pointer"
                  >
                    +{n}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 4. Codigo da Bobina */}
          <div className="space-y-1">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center justify-between">
              <span>4. Código da Bobina *</span>
              <span className="text-[10px] text-rose-600 font-bold">Obrigatório</span>
            </label>
            <input
              type="text"
              value={bobinaNumero}
              onChange={(e) => setBobinaNumero(e.target.value)}
              placeholder="Ex: 546310 ou código da etiqueta..."
              maxLength={80}
              required
              className="w-full px-3.5 py-2 text-sm rounded-xl border-2 border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 font-mono font-bold"
            />
          </div>

          {/* 5. Observacoes */}
          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Observações (Opcional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Quebra de urdume, desgaste da faca, lote..."
              maxLength={500}
              className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>

          {errorMsg && (
            <div className="flex items-center gap-2 p-2.5 text-xs rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-400">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Botoes de Acao */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl font-heading font-bold text-xs tracking-wide bg-cyan-600 hover:bg-cyan-500 text-white dark:bg-cyan-500 dark:hover:bg-cyan-400 dark:text-slate-950 transition-all shadow-md shadow-cyan-500/20 active:scale-95 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Check className="w-4 h-4 stroke-[2.5]" />
              <span>{isSubmitting ? "Gravando..." : "Confirmar Lançamento"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
