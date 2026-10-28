"use client";

import React, { useState } from "react";
import { Plus, CheckCircle2, AlertCircle, Scissors, Layers, ShieldAlert } from "lucide-react";
import { WasteType, WASTE_TYPES, Machine } from "@/types/waste";
import { wasteRecordSchema } from "@/lib/validation/waste";
import { cn, normalizeManualBobinaInput } from "@/lib/utils";

interface WasteEntryFormProps {
  selectedMachine: Machine;
  onSubmit: (data: {
    machineId: string;
    wasteType: WasteType;
    quantity: number;
    bobinaNumero: string;
    notes?: string;
  }) => Promise<void>;
  className?: string;
}

export function WasteEntryForm({
  selectedMachine,
  onSubmit,
  className,
}: WasteEntryFormProps) {
  const [wasteType, setWasteType] = useState<WasteType>("falha_tecelagem");
  const [quantity, setQuantity] = useState<number>(1);
  const [bobinaNumero, setBobinaNumero] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [autoTrimmedInfo, setAutoTrimmedInfo] = useState(false);

  const quickAdds = [1, 5, 10, 25];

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
    setSuccessMsg(null);

    const cleanBobina = normalizeManualBobinaInput(bobinaNumero).normalized;
    if (!cleanBobina) {
      setErrorMsg("O número da bobina é obrigatório para registrar resíduos.");
      return;
    }

    const validation = wasteRecordSchema.safeParse({
      machineId: selectedMachine.id,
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
        machineId: selectedMachine.id,
        wasteType,
        quantity,
        bobinaNumero: cleanBobina,
        notes: notes.trim() || undefined,
      });
      setSuccessMsg(
        `${quantity} peça(s) de ${WASTE_TYPES[wasteType].label} lançada(s) na ${selectedMachine.name} (Bobina: ${cleanBobina})!`
      );
      setQuantity(1);
      setBobinaNumero("");
      setNotes("");
      setTimeout(() => setSuccessMsg(null), 3500);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Falha ao registrar");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={cn("glow-card p-5 sm:p-6 space-y-5 bg-white border-2 border-slate-300", className)}
    >
      <div className="flex items-center justify-between pb-3 border-b-2 border-slate-200">
        <div>
          <h2 className="text-base sm:text-lg font-black font-heading text-slate-950 tracking-tight">
            Novo Lançamento Operacional
          </h2>
          <p className="text-xs text-slate-700 font-bold">
            Posto selecionado: <strong className="text-cyan-700">{selectedMachine.name}</strong>
          </p>
        </div>
      </div>

      {/* Tipo de Residuo */}
      <div className="space-y-2">
        <label className="text-xs font-black uppercase tracking-wider text-slate-900">
          Tipo de Resíduo (3 Categorias)
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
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
                  "p-3 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col gap-1.5",
                  isSelected
                    ? "bg-cyan-50 border-cyan-600 text-cyan-950 ring-1 ring-cyan-500/50 shadow-sm"
                    : "bg-white border-slate-300 text-slate-800 hover:border-slate-400 hover:bg-slate-50"
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black font-heading">{meta.label}</span>
                  <Icon className="w-4 h-4 text-cyan-700" />
                </div>
                <span className="text-[11px] text-slate-700 font-medium leading-tight">
                  {meta.description}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Codigo da Bobina (Obrigatorio) */}
      <div className="space-y-1.5">
        <label className="text-xs font-black uppercase tracking-wider text-slate-950 flex items-center justify-between">
          <span>Código da Bobina (12 Dígitos) *</span>
          <span className="text-[10px] text-cyan-800 font-black normal-case">Inicia com 1000</span>
        </label>
        <input
          type="text"
          value={bobinaNumero}
          onChange={(e) => handleBobinaChange(e.target.value)}
          placeholder="Ex: 100012345678 (ou etiqueta de 13 dígitos)..."
          maxLength={13}
          required
          className="w-full px-3.5 py-2 text-sm font-mono font-black rounded-xl border-2 border-slate-300 bg-white text-slate-950 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
        />
        {autoTrimmedInfo && (
          <div className="flex items-center gap-1.5 p-2 rounded-xl bg-emerald-50 border border-emerald-300 text-xs text-emerald-950 font-bold animate-in fade-in duration-150">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Poka-Yoke: 13º número da etiqueta física descartado automaticamente. Padrão de 12 dígitos mantido.</span>
          </div>
        )}
      </div>

      {/* Quantidade */}
      <div className="space-y-2">
        <label className="text-xs font-black uppercase tracking-wider text-slate-950">
          Quantidade de Peças
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="number"
            min={1}
            max={10000}
            value={quantity}
            onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
            className="flex-1 min-w-[120px] px-4 py-2.5 text-lg font-black font-heading rounded-xl border-2 border-slate-300 bg-white text-slate-950 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            required
          />
          <div className="flex items-center gap-1.5">
            {quickAdds.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setQuantity((prev) => prev + n)}
                className="px-3 py-2.5 text-xs font-black rounded-xl border-2 border-slate-300 bg-slate-50 text-slate-800 hover:border-cyan-500 hover:text-cyan-700 transition-colors cursor-pointer"
              >
                +{n}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Observacoes */}
      <div className="space-y-1.5">
        <label className="text-xs font-black uppercase tracking-wider text-slate-900">
          Observações / Motivo (Opcional)
        </label>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Ex: Quebra de urdume, desgaste da faca, lote..."
          maxLength={500}
          className="w-full px-3.5 py-2 text-sm rounded-xl border-2 border-slate-300 bg-white text-slate-950 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
        />
      </div>

      {/* Notificacoes */}
      {errorMsg && (
        <div className="flex items-center gap-2 p-3 text-xs font-bold rounded-xl border-2 border-rose-300 bg-rose-50 text-rose-800">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 p-3 text-xs font-bold rounded-xl border-2 border-emerald-300 bg-emerald-50 text-emerald-800">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Botao de Acao */}
      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full py-3.5 px-4 rounded-xl font-heading font-black text-sm tracking-wide bg-cyan-600 hover:bg-cyan-500 text-white transition-all duration-200 shadow-md shadow-cyan-600/20 active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 border-2 border-cyan-700"
      >
        <Plus className="w-4 h-4 stroke-[3]" />
        <span>{isSubmitting ? "Registrando..." : "Registrar Lançamento"}</span>
      </button>
    </form>
  );
}
