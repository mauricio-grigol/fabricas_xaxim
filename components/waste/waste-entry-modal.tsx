"use client";

import React, { useState } from "react";
import { X, Plus, ShieldAlert, Scissors, Layers, Cpu, Check, AlertCircle } from "lucide-react";
import { Machine, WasteType, WASTE_TYPES } from "@/types/waste";
import { wasteRecordSchema } from "@/lib/validation/waste";
import { cn, normalizeManualBobinaInput } from "@/lib/utils";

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
  const [autoTrimmedInfo, setAutoTrimmedInfo] = useState(false);

  if (!isOpen) return null;

  const quickAdds = [1, 5, 10, 25, 50];
  const wasteIcons: Record<WasteType, React.ElementType> = {
    falha_tecelagem: ShieldAlert,
    falha_corte: Scissors,
    emenda: Layers,
  };

  const handleBobinaChange = (val: string) => {
    setErrorMsg(null);
    const check = normalizeManualBobinaInput(val);
    if (check.wasAutoTrimmed) {
      setBobinaNumero(check.normalized);
      setAutoTrimmedInfo(true);
      return;
    }
    setAutoTrimmedInfo(false);
    setBobinaNumero(val);
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const cleanBobina = normalizeManualBobinaInput(bobinaNumero).normalized;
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
        <div className="flex items-center justify-between pb-3 border-b-2 border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-cyan-100 text-cyan-800 flex items-center justify-center border border-cyan-300">
              <Plus className="w-4 h-4 stroke-[3]" />
            </div>
            <div>
              <h2 className="font-heading font-black text-base sm:text-lg text-slate-950">
                Lançamento Operacional de Resíduo
              </h2>
              <p className="text-xs text-slate-600 font-semibold">Selecione o posto, o tipo e a quantidade</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 1. Selecao da Maquina (3 Unidades) */}
          <div className="space-y-1.5">
            <label className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-cyan-600" />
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
                      "p-2.5 rounded-xl border-2 text-center transition-all cursor-pointer flex flex-col items-center gap-1",
                      isSelected
                        ? "bg-cyan-50 border-cyan-600 text-cyan-950 shadow-sm ring-1 ring-cyan-500 font-black"
                        : "bg-slate-50 border-slate-200 text-slate-800 hover:border-slate-300 hover:bg-slate-100 font-bold"
                    )}
                  >
                    <span className="font-heading font-black text-xs text-slate-900">{m.name}</span>
                    <span className="text-[10px] text-slate-600 font-bold">{m.code}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Tipo de Residuo */}
          <div className="space-y-1.5">
            <label className="text-xs font-black uppercase tracking-wider text-slate-800">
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
                      "p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col gap-1",
                      isSelected
                        ? "bg-cyan-50 border-cyan-600 text-cyan-950 ring-1 ring-cyan-500 font-black"
                        : "bg-slate-50 border-slate-200 text-slate-800 hover:border-slate-300 hover:bg-slate-100 font-bold"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black font-heading text-slate-900">{meta.label}</span>
                      <Icon className="w-3.5 h-3.5 text-cyan-700" />
                    </div>
                    <span className="text-[10px] text-slate-600 font-semibold truncate">{meta.code}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Quantidade com Botoes Rapidos */}
          <div className="space-y-1.5">
            <label className="text-xs font-black uppercase tracking-wider text-slate-800">
              3. Quantidade de Peças
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                min={1}
                max={10000}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                className="flex-1 min-w-[100px] px-3.5 py-2 text-lg font-black font-heading rounded-xl border-2 border-slate-300 bg-white text-slate-950 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                required
              />
              <div className="flex items-center gap-1">
                {quickAdds.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setQuantity((prev) => prev + n)}
                    className="px-2.5 py-2 text-xs font-black rounded-xl border-2 border-slate-200 bg-slate-50 text-slate-800 hover:border-cyan-500 hover:text-cyan-700 hover:bg-cyan-50 transition-colors cursor-pointer"
                  >
                    +{n}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 4. Codigo da Bobina */}
          <div className="space-y-1">
            <label className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center justify-between">
              <span>4. Código da Bobina (12 Dígitos) *</span>
              <span className="text-[10px] text-cyan-800 font-black normal-case">Inicia com 1000</span>
            </label>
            <input
              type="text"
              value={bobinaNumero}
              onChange={(e) => handleBobinaChange(e.target.value)}
              placeholder="Ex: 100012345678 (ou etiqueta de 13 dígitos)..."
              maxLength={13}
              required
              className="w-full px-3.5 py-2 text-sm rounded-xl border-2 border-slate-300 bg-white text-slate-950 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 font-mono font-black"
            />
            {autoTrimmedInfo && (
              <div className="flex items-center gap-1.5 p-2 rounded-xl bg-emerald-50 border border-emerald-300 text-xs text-emerald-950 font-bold animate-in fade-in duration-150">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 stroke-[3]" />
                <span>Poka-Yoke: 13º número da etiqueta descartado automaticamente. Padrão de 12 dígitos mantido.</span>
              </div>
            )}
          </div>

          {/* 5. Observacoes */}
          <div className="space-y-1">
            <label className="text-xs font-black uppercase tracking-wider text-slate-800">
              Observações (Opcional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Quebra de urdume, desgaste da faca, lote..."
              maxLength={500}
              className="w-full px-3 py-1.5 text-xs rounded-xl border-2 border-slate-300 bg-white text-slate-950 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 font-medium"
            />
          </div>

          {errorMsg && (
            <div className="flex items-center gap-2 p-2.5 text-xs rounded-xl border-2 border-rose-400 bg-rose-50 text-rose-800 font-bold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Botoes de Acao */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t-2 border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-black text-slate-700 hover:bg-slate-100 border-2 border-slate-300 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl font-heading font-black text-xs tracking-wide bg-cyan-600 hover:bg-cyan-500 text-white transition-all shadow-md shadow-cyan-600/25 border-2 border-cyan-700 active:scale-95 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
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
