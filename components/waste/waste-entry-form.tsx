"use client";

import React, { useState } from "react";
import { Plus, CheckCircle2, AlertCircle, Scissors, Layers, ShieldAlert } from "lucide-react";
import { WasteType, WASTE_TYPES, Machine } from "@/types/waste";
import { wasteRecordSchema } from "@/lib/validation/waste";
import { cn } from "@/lib/utils";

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

  const quickAdds = [1, 5, 10, 25];

  const wasteIcons: Record<WasteType, React.ElementType> = {
    falha_tecelagem: ShieldAlert,
    falha_corte: Scissors,
    emenda: Layers,
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanBobina = bobinaNumero.trim();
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
      className={cn("glow-card p-5 sm:p-6 space-y-5", className)}
    >
      <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-base sm:text-lg font-bold font-heading text-slate-900 dark:text-slate-100 tracking-tight">
            Novo Lançamento Operacional
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Posto selecionado: <strong className="text-cyan-600 dark:text-cyan-400">{selectedMachine.name}</strong>
          </p>
        </div>
      </div>

      {/* Tipo de Residuo */}
      <div className="space-y-2">
        <label className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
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
                  "p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-1.5",
                  isSelected
                    ? "bg-cyan-500/10 dark:bg-cyan-500/20 border-cyan-500 text-cyan-950 dark:text-cyan-200 ring-1 ring-cyan-500/50"
                    : "bg-white/50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600"
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold font-heading">{meta.label}</span>
                  <Icon className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-300 leading-tight">
                  {meta.description}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Codigo da Bobina (Obrigatorio) */}
      <div className="space-y-1.5">
        <label className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center justify-between">
          <span>Código da Bobina *</span>
          <span className="text-[10px] text-rose-600 font-bold">Obrigatório</span>
        </label>
        <input
          type="text"
          value={bobinaNumero}
          onChange={(e) => setBobinaNumero(e.target.value)}
          placeholder="Ex: 546310 ou etiqueta da bobina..."
          maxLength={80}
          required
          className="w-full px-3.5 py-2 text-sm font-mono font-bold rounded-xl border-2 border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
        />
      </div>

      {/* Quantidade */}
      <div className="space-y-2">
        <label className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
          Quantidade de Peças
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="number"
            min={1}
            max={10000}
            value={quantity}
            onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
            className="flex-1 min-w-[120px] px-4 py-2.5 text-lg font-bold font-heading rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
            required
          />
          <div className="flex items-center gap-1.5">
            {quickAdds.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setQuantity((prev) => prev + n)}
                className="px-3 py-2.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-cyan-500 dark:hover:border-cyan-400 hover:text-cyan-600 dark:hover:text-cyan-300 transition-colors cursor-pointer"
              >
                +{n}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Observacoes */}
      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
          Observações / Motivo (Opcional)
        </label>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Ex: Quebra de urdume, desgaste da faca, lote..."
          maxLength={500}
          className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
        />
      </div>

      {/* Notificacoes */}
      {errorMsg && (
        <div className="flex items-center gap-2 p-3 text-xs font-medium rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-400">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 p-3 text-xs font-medium rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Botao de Acao */}
      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full py-3.5 px-4 rounded-xl font-heading font-bold text-sm tracking-wide bg-cyan-600 hover:bg-cyan-500 text-white dark:bg-cyan-500 dark:hover:bg-cyan-400 dark:text-slate-950 transition-all duration-200 shadow-md shadow-cyan-500/20 active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
      >
        <Plus className="w-4 h-4 stroke-[3]" />
        <span>{isSubmitting ? "Registrando..." : "Registrar Lançamento"}</span>
      </button>
    </form>
  );
}
