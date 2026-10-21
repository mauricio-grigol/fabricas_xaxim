"use client";

import React, { useState } from "react";
import { X, Check, Copy, Database, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";

interface SupabaseConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  isCloudConnected: boolean;
}

export function SupabaseConfigModal({
  isOpen,
  onClose,
  isCloudConnected,
}: SupabaseConfigModalProps) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const sqlCode = `-- Executar no SQL Editor do Supabase (Organizacao F1):
CREATE TABLE IF NOT EXISTS public.machines (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    code TEXT NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS public.waste_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    machine_id TEXT NOT NULL REFERENCES public.machines(id),
    waste_type TEXT NOT NULL CHECK (waste_type IN ('falha_tecelagem', 'falha_corte', 'emenda')),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    notes TEXT,
    logged_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.waste_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Acesso completo waste_records" ON public.waste_records FOR ALL USING (true);
ALTER PUBLICATION supabase_realtime ADD TABLE public.waste_records;

INSERT INTO public.machines (id, name, code, description) VALUES
  ('m1', 'Máquina 01', 'MQ-01', 'Linha Principal 01'),
  ('m2', 'Máquina 02', 'MQ-02', 'Linha Principal 02'),
  ('m3', 'Máquina 03', 'MQ-03', 'Linha Principal 03')
ON CONFLICT (id) DO NOTHING;`;

  const copySql = () => {
    navigator.clipboard.writeText(sqlCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-sm overflow-y-auto">
      <div className="glow-card max-w-xl w-full p-4 sm:p-6 space-y-4 max-h-[94dvh] overflow-y-auto my-auto bg-white border-2 border-slate-300 rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
            <h3 className="font-heading font-bold text-base text-slate-900 dark:text-slate-100">
              Conexão com Supabase (Organização F1)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="text-xs space-y-3 text-slate-600 dark:text-slate-200">
          <p>
            Status Atual:{" "}
            <strong className={isCloudConnected ? "text-emerald-500" : "text-amber-500 dark:text-amber-400"}>
              {isCloudConnected
                ? "Conectado ao Supabase Cloud"
                : "Operando em Modo Local / Armazenamento Seguro no Navegador"}
            </strong>
          </p>
          <p>
            Assim que seu projeto for criado na organização F1, adicione as variáveis no arquivo{" "}
            <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-mono text-[11px] border border-slate-200 dark:border-slate-700">
              .env.local
            </code>
            :
          </p>

          <pre className="p-3 rounded-xl bg-slate-950 text-slate-100 border border-slate-800 font-mono text-[11px] overflow-x-auto">
            SUPABASE_URL=https://seu-projeto.supabase.co{"\n"}
            SUPABASE_ANON_KEY=sua-chave-anon-aqui
          </pre>

          <div className="flex items-center justify-between pt-2">
            <span className="font-semibold text-slate-700 dark:text-slate-100">
              Script SQL de Inicialização das Tabelas:
            </span>
            <button
              type="button"
              onClick={copySql}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold border border-cyan-500/40 text-cyan-600 dark:text-cyan-300 hover:bg-cyan-500/10 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? "Copiado!" : "Copiar SQL"}</span>
            </button>
          </div>

          <pre className="p-3 rounded-xl bg-slate-950 text-slate-200 border border-slate-800 font-mono text-[10px] max-h-48 overflow-y-auto">
            {sqlCode}
          </pre>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
