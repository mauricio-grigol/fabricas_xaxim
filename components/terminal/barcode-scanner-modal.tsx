"use client";

import React, { useState, useEffect, useRef } from "react";
import { X, QrCode, Camera, Check, AlertCircle, ScanLine } from "lucide-react";
import { Html5Qrcode } from "html5-qrcode";
import { filterBobinaCode } from "@/lib/utils";

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanSuccess: (barcode: string) => void;
}

export function BarcodeScannerModal({
  isOpen,
  onClose,
  onScanSuccess,
}: BarcodeScannerModalProps) {
  const [manualCode, setManualCode] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const html5QrCodeRef = useRef<Html5Qrcode | null>(null);
  const scannerContainerId = "tablet-barcode-reader";

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }

    setManualCode("");
    startCamera();

    return () => {
      stopCamera();
    };
  }, [isOpen]);

  async function startCamera() {
    try {
      setCameraError(null);
      const html5QrCode = new Html5Qrcode(scannerContainerId);
      html5QrCodeRef.current = html5QrCode;

      await html5QrCode.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 260, height: 160 },
          aspectRatio: 1.5,
        },
        (decodedText) => {
          handleSuccess(decodedText);
        },
        () => {
          // Frame read callback sem leitura relevante, ignorar silenciosamente
        }
      );
      setIsScanning(true);
    } catch (err: unknown) {
      console.warn("Camera scanner could not start:", err);
      setCameraError("Câmera indisponível ou permissão negada. Use a digitação ou leitor ótico.");
      setIsScanning(false);
    }
  }

  async function stopCamera() {
    if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
      try {
        await html5QrCodeRef.current.stop();
        html5QrCodeRef.current.clear();
      } catch (err) {
        console.warn("Error stopping scanner:", err);
      }
    }
    html5QrCodeRef.current = null;
    setIsScanning(false);
  }

  function handleSuccess(code: string) {
    const trimmed = code.trim();
    if (!trimmed) return;
    const filtered = filterBobinaCode(trimmed);
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate([50]);
    }
    stopCamera();
    onScanSuccess(filtered);
    onClose();
  }

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    handleSuccess(manualCode);
  }

  if (!isOpen) return null;

  const previewFiltered = manualCode.trim().length > 1 ? filterBobinaCode(manualCode) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-200 overflow-y-auto">
      <div className="glow-card max-w-lg w-full p-4 sm:p-6 space-y-3 sm:space-y-4 bg-white shadow-2xl max-h-[94dvh] overflow-y-auto my-auto border-2 border-slate-300 rounded-2xl">
        {/* Header do Scanner */}
        <div className="flex items-center justify-between pb-2.5 sm:pb-3 border-b-2 border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-cyan-100 text-cyan-800 flex items-center justify-center border border-cyan-300 shrink-0">
              <ScanLine className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h2 className="font-heading font-black text-sm sm:text-base text-slate-950">
                Leitor de Etiqueta da Bobina
              </h2>
              <p className="text-[11px] text-slate-700 font-bold">
                O último dígito verificador da etiqueta é removido automaticamente
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-600 hover:text-slate-950 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Viewport da Camera */}
        <div className="relative rounded-xl overflow-hidden bg-slate-950 border-2 border-slate-700 min-h-[160px] sm:min-h-[200px] max-h-[220px] flex items-center justify-center">
          <div id={scannerContainerId} className="w-full h-full" />
          {cameraError && (
            <div className="absolute inset-0 p-4 flex flex-col items-center justify-center text-center bg-slate-900/90 text-slate-200 gap-2">
              <AlertCircle className="w-8 h-8 text-amber-400" />
              <p className="text-xs">{cameraError}</p>
            </div>
          )}
        </div>

        {/* Entrada Manual ou Leitor USB / Bluetooth */}
        <form onSubmit={handleManualSubmit} className="space-y-2 pt-1">
          <label className="text-xs font-black text-slate-950 uppercase tracking-wider flex items-center justify-between gap-1.5">
            <span className="flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5 text-cyan-600" />
              <span>Código da Etiqueta (Bip ou Digitação) *</span>
            </span>
            {previewFiltered && (
              <span className="text-[11px] font-mono font-black text-emerald-800 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-md normal-case">
                Salva: {previewFiltered}
              </span>
            )}
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              autoFocus
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Ex: 5463109 (salvará 546310)..."
              className="flex-1 px-3.5 py-2.5 text-sm font-mono font-black rounded-xl border-2 border-slate-300 bg-white text-slate-950 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
            <button
              type="submit"
              disabled={!manualCode.trim()}
              className="px-4 sm:px-5 py-2.5 rounded-xl font-heading font-black text-xs bg-cyan-600 hover:bg-cyan-500 text-white shadow-md border-2 border-cyan-700 cursor-pointer disabled:opacity-40 whitespace-nowrap active:scale-95 transition-all flex items-center gap-1.5"
            >
              <Check className="w-4 h-4 stroke-[2.5]" />
              <span>Iniciar Bobina</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
