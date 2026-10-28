"use client";

import React, { useState, useEffect, useRef } from "react";
import { X, QrCode, Check, AlertCircle, ScanLine, ShieldAlert, CheckCircle2 } from "lucide-react";
import { Html5Qrcode } from "html5-qrcode";
import { normalizeManualBobinaInput, validateAndFilterBobinaRaw, validateBobinaCode } from "@/lib/utils";
import { playPokaYokeBeep } from "@/lib/audio-feedback";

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
  const [scanErrorMessage, setScanErrorMessage] = useState<string | null>(null);
  const isCooldownRef = useRef(false);
  const html5QrCodeRef = useRef<Html5Qrcode | null>(null);
  const scannerContainerId = "tablet-barcode-reader";

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setScanErrorMessage(null);
      return;
    }

    setManualCode("");
    setScanErrorMessage(null);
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
          handleCameraDecoded(decodedText);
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

  // Tratamento da leitura ótica pela câmera com Poka-Yoke estrito
  function handleCameraDecoded(decodedText: string) {
    if (isCooldownRef.current) return;

    const validation = validateAndFilterBobinaRaw(decodedText);

    if (!validation.isValid) {
      isCooldownRef.current = true;
      playPokaYokeBeep("error");
      setScanErrorMessage(validation.errorMessage || "Leitura errada.");

      // Cooldown de 1.8 segundos antes de tentar decodificar novo quadro
      setTimeout(() => {
        isCooldownRef.current = false;
      }, 1800);
      return;
    }

    // Leitura válida com 13 dígitos brutos -> 12 dígitos úteis
    playPokaYokeBeep("success");
    setScanErrorMessage(null);
    stopCamera();
    onScanSuccess(validation.cleanFilteredCode);
    onClose();
  }

  // Validação dinâmica do campo de digitação manual
  const cleanManual = manualCode.trim();
  let manualResult: {
    isValid: boolean;
    filteredCode: string;
    message: string;
    type: "valid" | "error" | "incomplete" | "empty";
  } = {
    isValid: false,
    filteredCode: "",
    message: "Digite a etiqueta de 13 dígitos ou código de 12 dígitos (inicia com 1000)",
    type: "empty",
  };

  if (cleanManual.length > 0) {
    if (!/^\d+$/.test(cleanManual)) {
      manualResult = {
        isValid: false,
        filteredCode: "",
        message: "Leitura errada: digite apenas números",
        type: "error",
      };
    } else if (!cleanManual.startsWith("1000")) {
      manualResult = {
        isValid: false,
        filteredCode: "",
        message: "Leitura errada: deve começar obrigatoriamente por 1000",
        type: "error",
      };
    } else if (cleanManual.length === 13) {
      const valRaw = validateAndFilterBobinaRaw(cleanManual);
      if (valRaw.isValid) {
        manualResult = {
          isValid: true,
          filteredCode: valRaw.cleanFilteredCode,
          message: `Etiqueta válida (13 dígitos) • Salva: ${valRaw.cleanFilteredCode}`,
          type: "valid",
        };
      } else {
        manualResult = {
          isValid: false,
          filteredCode: "",
          message: valRaw.errorMessage || "Leitura errada",
          type: "error",
        };
      }
    } else if (cleanManual.length === 12) {
      const valDirect = validateBobinaCode(cleanManual);
      if (valDirect.isValid) {
        manualResult = {
          isValid: true,
          filteredCode: valDirect.cleanFilteredCode,
          message: `Código direto válido (12 dígitos) • Salva: ${valDirect.cleanFilteredCode}`,
          type: "valid",
        };
      } else {
        manualResult = {
          isValid: false,
          filteredCode: "",
          message: valDirect.errorMessage || "Leitura errada",
          type: "error",
        };
      }
    } else if (cleanManual.length < 12) {
      manualResult = {
        isValid: false,
        filteredCode: "",
        message: `Incompleto: ${cleanManual.length} dígitos (faltam ${13 - cleanManual.length} para a etiqueta de 13)`,
        type: "incomplete",
      };
    } else {
      // cleanManual.length > 13
      manualResult = {
        isValid: false,
        filteredCode: "",
        message: `Leitura errada: ${cleanManual.length} dígitos (máximo de 13 na etiqueta)`,
        type: "error",
      };
    }
  }

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!manualResult.isValid) {
      playPokaYokeBeep("error");
      setScanErrorMessage(manualResult.message);
      return;
    }

    playPokaYokeBeep("success");
    setScanErrorMessage(null);
    stopCamera();
    const finalCode = normalizeManualBobinaInput(manualResult.filteredCode).normalized;
    onScanSuccess(finalCode);
    onClose();
  }

  if (!isOpen) return null;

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
                Leitor de Etiqueta da Bobina (Poka-Yoke)
              </h2>
              <p className="text-[11px] text-slate-700 font-bold">
                Padrão fabril: Inicia com <strong className="text-cyan-800 font-black">1000</strong> e possui 13 dígitos (salva 12)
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

        {/* Alerta de Erro Poka-Yoke da Leitura */}
        {scanErrorMessage && (
          <div className="p-3 rounded-xl bg-rose-50 border-2 border-rose-500 text-rose-950 flex items-start gap-2.5 animate-in fade-in slide-in-from-top-2 duration-150 shadow-sm">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5 stroke-[2.5]" />
            <div className="flex-1 text-xs">
              <span className="font-black block uppercase tracking-wider text-[10px] text-rose-700">
                Poka-Yoke • Leitura Rejeitada
              </span>
              <span className="font-black text-rose-950 text-xs sm:text-sm leading-tight block mt-0.5">
                {scanErrorMessage}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setScanErrorMessage(null)}
              className="text-rose-700 hover:text-rose-950 p-1 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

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
          </label>

          <div className="flex items-center gap-2">
            <input
              type="text"
              autoFocus
              value={manualCode}
              onChange={(e) => {
                setManualCode(e.target.value);
                setScanErrorMessage(null);
              }}
              placeholder="Ex: 1000123456789 (13 dígitos)..."
              maxLength={15}
              className={`flex-1 px-3.5 py-2.5 text-sm font-mono font-black rounded-xl border-2 bg-white text-slate-950 placeholder:text-slate-500 focus:outline-none focus:ring-2 ${
                manualResult.type === "valid"
                  ? "border-emerald-500 focus:ring-emerald-500"
                  : manualResult.type === "error"
                  ? "border-rose-500 focus:ring-rose-500"
                  : "border-slate-300 focus:ring-cyan-500"
              }`}
            />
            <button
              type="submit"
              disabled={!manualResult.isValid}
              className="px-4 sm:px-5 py-2.5 rounded-xl font-heading font-black text-xs bg-cyan-600 hover:bg-cyan-500 text-white shadow-md border-2 border-cyan-700 cursor-pointer disabled:opacity-40 whitespace-nowrap active:scale-95 transition-all flex items-center gap-1.5"
            >
              <Check className="w-4 h-4 stroke-[2.5]" />
              <span>Iniciar Bobina</span>
            </button>
          </div>

          {/* Feedback Dinâmico do Poka-Yoke no Input */}
          <div className="text-[11px] font-bold flex items-center gap-1.5 pt-0.5">
            {manualResult.type === "valid" ? (
              <span className="text-emerald-800 flex items-center gap-1 bg-emerald-50 border border-emerald-300 px-2 py-0.5 rounded-md">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                {manualResult.message}
              </span>
            ) : manualResult.type === "error" ? (
              <span className="text-rose-800 flex items-center gap-1 bg-rose-50 border border-rose-300 px-2 py-0.5 rounded-md">
                <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                {manualResult.message}
              </span>
            ) : manualResult.type === "incomplete" ? (
              <span className="text-amber-800 flex items-center gap-1 bg-amber-50 border border-amber-300 px-2 py-0.5 rounded-md">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                {manualResult.message}
              </span>
            ) : (
              <span className="text-slate-600 font-medium">
                {manualResult.message}
              </span>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
