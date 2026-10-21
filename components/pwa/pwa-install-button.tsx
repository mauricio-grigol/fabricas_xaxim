"use client";

import React, { useState, useEffect } from "react";
import { Download, Smartphone, Monitor, X, Check, Tablet } from "lucide-react";
import { cn } from "@/lib/utils";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface PwaInstallButtonProps {
  mode: "terminal" | "dashboard";
  className?: string;
  variant?: "pill" | "icon" | "button";
}

export function PwaInstallButton({
  mode,
  className,
  variant = "pill",
}: PwaInstallButtonProps) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    // Detecta se ja esta em modo standalone (PWA instalado e aberto como app)
    if (
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true
    ) {
      setIsInstalled(true);
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choiceResult = await deferredPrompt.userChoice;
      if (choiceResult.outcome === "accepted") {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
    } else {
      // Abre modal de instrucoes claras para o usuario no dispositivo atual
      setIsModalOpen(true);
    }
  };

  const isTerminal = mode === "terminal";
  const appTitle = isTerminal ? "Terminal Tablet F1" : "Dashboard F1";
  const targetUrl = isTerminal ? "/terminal" : "/";

  if (isInstalled) {
    return null; // Nao precisa mostrar o botao se o operador ja esta dentro do PWA instalado
  }

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        className={cn(
          "flex items-center gap-1.5 rounded-xl font-heading font-black transition-all cursor-pointer shadow-sm active:scale-95",
          isTerminal
            ? "px-3 py-2 text-xs border-2 border-indigo-400 bg-indigo-50 text-indigo-900 hover:bg-indigo-100"
            : "px-3 py-2 text-xs border-2 border-indigo-300 bg-indigo-50 text-indigo-800 hover:bg-indigo-100",
          className
        )}
        title={`Baixar App - Instalar aplicativo ${appTitle}`}
      >
        <Download className="w-4 h-4 stroke-[2.5] text-indigo-700" />
        <span className="hidden sm:inline">
          {isTerminal ? "Baixar App Tablet" : "Baixar App"}
        </span>
      </button>

      {/* Modal com Passo a Passo de Instalacao */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-150 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-4 sm:p-6 border-2 border-slate-300 shadow-2xl space-y-4 max-h-[94dvh] overflow-y-auto my-auto">
            <div className="flex items-center justify-between pb-3 border-b-2 border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-indigo-100 text-indigo-900 border-2 border-indigo-300">
                  {isTerminal ? (
                    <Tablet className="w-5 h-5 stroke-[2.5]" />
                  ) : (
                    <Monitor className="w-5 h-5 stroke-[2.5]" />
                  )}
                </div>
                <div>
                  <h3 className="font-heading font-black text-base sm:text-lg text-slate-900">
                    Instalar Aplicativo • {appTitle}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    Abra direto em tela cheia como aplicativo na fábrica
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-700 font-medium leading-relaxed">
              <p className="bg-indigo-50 border-2 border-indigo-200 rounded-xl p-3 text-indigo-950 font-bold">
                {isTerminal
                  ? "Este atalho abrirá diretamente o Terminal Tablet em tela inteira, sem barras de navegador e sem acesso ao dashboard."
                  : "Este atalho instalará o Dashboard Gerencial com acesso rápido aos gráficos e relatórios."}
              </p>

              {isTerminal && (
                <div className="p-2.5 rounded-xl border-2 border-amber-300 bg-amber-50 text-amber-950 text-[11px] font-bold">
                  Importante: Se você já havia adicionado um atalho enquanto navegava no Dashboard, remova aquele atalho antigo e adicione novamente agora a partir desta tela para abrir sempre direto no Terminal!
                </div>
              )}

              <div className="space-y-2 pt-1">
                <h4 className="font-black text-slate-900 uppercase tracking-wider text-[11px]">
                  Como adicionar à tela inicial no seu aparelho:
                </h4>

                <div className="p-3 rounded-xl border-2 border-slate-200 bg-slate-50 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-slate-900">
                    <Smartphone className="w-4 h-4 text-cyan-600" />
                    <span>Tablets e Celulares Android (Chrome / Edge):</span>
                  </div>
                  <p className="text-slate-600 pl-6">
                    Toque no menu de <strong>três pontinhos (⋮)</strong> no canto superior do navegador e selecione <strong>&quot;Instalar aplicativo&quot;</strong> ou <strong>&quot;Adicionar à tela inicial&quot;</strong>.
                  </p>
                </div>

                <div className="p-3 rounded-xl border-2 border-slate-200 bg-slate-50 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-slate-900">
                    <Tablet className="w-4 h-4 text-indigo-600" />
                    <span>iPads e iPhones (Safari):</span>
                  </div>
                  <p className="text-slate-600 pl-6">
                    Toque no botão de <strong>Compartilhar (quadrado com seta para cima)</strong> na barra do Safari e selecione <strong>&quot;Adicionar à Tela de Início&quot;</strong>.
                  </p>
                </div>

                <div className="p-3 rounded-xl border-2 border-slate-200 bg-slate-50 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-slate-900">
                    <Monitor className="w-4 h-4 text-emerald-600" />
                    <span>Computador (Chrome / Edge):</span>
                  </div>
                  <p className="text-slate-600 pl-6">
                    Clique no <strong>ícone de instalação (computador com seta para baixo)</strong> no lado direito da barra de endereços URL.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t-2 border-slate-200">
              <span className="text-[11px] font-bold text-slate-500">
                Desenvolvido por <strong className="text-slate-800 font-black">Mauricio Grigol</strong>
              </span>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-black bg-cyan-600 hover:bg-cyan-500 text-white shadow-md border-2 border-cyan-700 transition-all cursor-pointer"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
