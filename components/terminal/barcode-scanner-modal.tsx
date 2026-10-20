"use client";

import React, { useState, useEffect, useRef } from "react";
import { X, QrCode, Camera, Check, AlertCircle, ScanLine } from "lucide-react";
import { Html5Qrcode } from "html5-qrcode";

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
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate([50]);
    }
    stopCamera();
    onScanSuccess(trimmed);
    onClose();
  }

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    handleSuccess(manualCode);
  }

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="glow-card max-w-lg w-full p-5 sm:p-6 space-y-4">
        {/* Header do Scanner */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center border border-cyan-500/20">
              <ScanLine className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h2 className="font-heading font-bold text-base sm:text-lg text-slate-900 dark:text-slate-100">
                Leitor de Etiqueta da Bobina
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Aponte a câmera ou use o leitor de código de barras</p>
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

        {/* Viewport da Camera */}
        <div className="relative rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 min-h-[220px] flex items-center justify-center">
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
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
            <QrCode className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
            <span>Código da Bobina (Bip ou Digitação)</span>
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              autoFocus
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Ex: BOB-99214 ou bipar aqui..."
              className="flex-1 px-4 py-3 text-sm font-mono font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
            <button
              type="submit"
              disabled={!manualCode.trim()}
              className="px-5 py-3 rounded-xl font-heading font-bold text-xs bg-cyan-600 hover:bg-cyan-500 text-white dark:bg-cyan-500 dark:hover:bg-cyan-400 dark:text-slate-950 shadow-md cursor-pointer disabled:opacity-40"
            >
              <Check className="w-4 h-4 stroke-[3]" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
