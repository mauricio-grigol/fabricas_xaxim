"use client";

import React, { useState, useEffect } from "react";
import { Edit3, Check, X, QrCode, ShieldAlert, CheckCircle2 } from "lucide-react";
import { BarcodeScannerModal } from "./barcode-scanner-modal";
import { normalizeManualBobinaInput, validateBobinaCode } from "@/lib/utils";
import { playPokaYokeBeep } from "@/lib/audio-feedback";

interface EditBobinaModalProps {
  isOpen: boolean;
  currentBobina: string;
  onClose: () => void;
  onSave: (newCode: string) => void;
}

export function EditBobinaModal({
  isOpen,
  currentBobina,
  onClose,
  onSave,
}: EditBobinaModalProps) {
  const [code, setCode] = useState(currentBobina);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [autoTrimmedInfo, setAutoTrimmedInfo] = useState(false);

  useEffect(() => {
    const norm = normalizeManualBobinaInput(currentBobina).normalized;
    setCode(norm);
    setErrorMsg(null);
    setAutoTrimmedInfo(false);
  }, [currentBobina, isOpen]);

  if (!isOpen) return null;

  const handleInputChange = (val: string) => {
    setErrorMsg(null);
    const check = normalizeManualBobinaInput(val);
    if (check.wasAutoTrimmed) {
      setCode(check.normalized);
      setAutoTrimmedInfo(true);
      return;
    }
    setAutoTrimmedInfo(false);
    setCode(val);
  };

  const handleConfirm = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanNormalized = normalizeManualBobinaInput(code).normalized;
    const validation = validateBobinaCode(cleanNormalized);
    if (!validation.isValid) {
      playPokaYokeBeep("error");
      setErrorMsg(validation.errorMessage || "Código de bobina inválido.");
      return;
    }
    playPokaYokeBeep("success");
    onSave(validation.cleanFilteredCode);
    onClose();
  };

  const handleScanSuccess = (scannedCode: string) => {
    const cleanNormalized = normalizeManualBobinaInput(scannedCode).normalized;
    const validation = validateBobinaCode(cleanNormalized);
    if (validation.isValid) {
      setCode(validation.cleanFilteredCode);
      setIsScannerOpen(false);
      onSave(validation.cleanFilteredCode);
      onClose();
    } else {
      setErrorMsg(validation.errorMessage || "Leitura errada.");
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-150 overflow-y-auto">
        <div className="bg-white rounded-2xl max-w-md w-full p-4 sm:p-6 border-2 border-slate-300 shadow-2xl space-y-4 max-h-[94dvh] overflow-y-auto my-auto">
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b-2 border-slate-200">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-amber-100 text-amber-900 border-2 border-amber-300">
                <Edit3 className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div>
                <h3 className="font-heading font-black text-base sm:text-lg text-slate-950">
                  Corrigir Código da Bobina
                </h3>
                <p className="text-xs text-slate-700 font-bold">
                  Padrão fabril: 12 dígitos iniciando por 1000
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-600 hover:text-slate-950 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleConfirm} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-black uppercase tracking-wider text-slate-950 flex items-center justify-between">
                <span>Código Correto da Bobina (12 Dígitos) *</span>
                <span className="text-[10px] text-cyan-800 font-black normal-case">Inicia com 1000</span>
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={code}
                  onChange={(e) => handleInputChange(e.target.value)}
                  autoFocus
                  placeholder="Ex: 100012345678 (ou etiqueta de 13 dígitos)..."
                  maxLength={13}
                  className="flex-1 px-3.5 py-2.5 text-base font-mono font-black rounded-xl border-2 border-slate-300 focus:border-cyan-600 focus:outline-none focus:ring-2 focus:ring-cyan-500 bg-white text-slate-950 placeholder:text-slate-500"
                />
                <button
                  type="button"
                  onClick={() => setIsScannerOpen(true)}
                  className="px-3.5 py-2 rounded-xl border-2 border-cyan-500 bg-cyan-50 hover:bg-cyan-100 text-cyan-800 flex items-center justify-center cursor-pointer transition-colors shadow-sm"
                  title="Rebipar com a câmera"
                >
                  <QrCode className="w-5 h-5" />
                </button>
              </div>
              {autoTrimmedInfo && (
                <div className="flex items-center gap-1.5 p-2 rounded-xl bg-emerald-50 border-2 border-emerald-400 text-xs text-emerald-950 font-bold mt-1 animate-in fade-in duration-150">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Poka-Yoke: 13º número descartado automaticamente. Padrão de 12 dígitos mantido.</span>
                </div>
              )}
              {errorMsg && (
                <div className="flex items-center gap-1.5 p-2.5 rounded-xl bg-rose-50 border-2 border-rose-400 text-xs text-rose-950 font-black mt-1">
                  <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </div>

            <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-3 text-xs text-amber-950 leading-relaxed font-bold">
              As peças já lançadas na tela serão transferidas automaticamente para este novo código de bobina.
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t-2 border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-black border-2 border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black bg-cyan-600 hover:bg-cyan-500 text-white shadow-md border-2 border-cyan-700 transition-all cursor-pointer active:scale-95"
              >
                <Check className="w-4 h-4 stroke-[3]" />
                <span>Salvar Correção</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScanSuccess={handleScanSuccess}
      />
    </>
  );
}
