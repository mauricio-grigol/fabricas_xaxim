"use client";

import React, { useState } from "react";
import { X, Copy, Check, Download, Database, Globe, BarChart3 } from "lucide-react";

interface PowerBiModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function PowerBiModal({ isOpen, onClose }: PowerBiModalProps) {
  const [copiedM, setCopiedM] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (!isOpen) return null;

  const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  const apiUrl = `${origin}/api/export/powerbi`;

  const powerQueryCode = `let
    Fonte = Json.Document(Web.Contents("${apiUrl}")),
    Dados = Fonte[data],
    TabelaConvertida = Table.FromList(Dados, Splitter.SplitByNothing(), null, null, ExtraValues.Error),
    TabelaExpandida = Table.ExpandRecordColumn(TabelaConvertida, "Column1", 
      {"id", "data", "hora", "dia_semana", "mes_ano", "maquina_nome", "codigo_maquina", "tipo_residuo_rotulo", "quantidade_pecas", "observacoes"},
      {"ID", "Data", "Hora", "Dia_Semana", "Mes_Ano", "Maquina", "Codigo", "Tipo_Residuo", "Quantidade_Pecas", "Observacoes"}),
    TipoAlterado = Table.TransformColumnTypes(TabelaExpandida, {
      {"Data", type date},
      {"Quantidade_Pecas", Int64.Type}
    })
in
    TipoAlterado`;

  const copyToClipboard = (text: string, setCopied: (v: boolean) => void) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200 overflow-y-auto">
      <div className="glow-card max-w-2xl w-full p-4 sm:p-6 space-y-4 sm:space-y-5 max-h-[94dvh] overflow-y-auto my-auto bg-white border-2 border-slate-300 rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-500/20">
              <BarChart3 className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div>
              <h2 className="font-heading font-bold text-base sm:text-lg text-slate-900 dark:text-slate-100">
                Central de Integração Power BI
              </h2>
              <p className="text-xs text-slate-500">Conecte seus relatórios e dashboards em 3 formatos</p>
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

        {/* Metodo 1: Download Imediato CSV */}
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-slate-900/70 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-heading font-bold text-xs text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
              Opção 1: Download Rápido do Dataset (CSV para Excel/Power BI)
            </span>
            <a
              href="/api/export/powerbi?format=csv"
              download
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Baixar CSV</span>
            </a>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-300">
            Arquivo formatado com separador ponto e vírgula (;) e codificação UTF-8 com BOM para abertura direta.
          </p>
        </div>

        {/* Metodo 2: Conector Web / Power Query */}
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-slate-900/70 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-heading font-bold text-xs text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              Opção 2: Conexão Web Automatizada (Endpoint REST)
            </span>
            <button
              type="button"
              onClick={() => copyToClipboard(apiUrl, setCopiedUrl)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {copiedUrl ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
              <span>{copiedUrl ? "Copiado!" : "Copiar URL da API"}</span>
            </button>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-300">
            No Power BI Desktop: <strong>Obter Dados &gt; Da Web</strong> e cole a URL acima. Ou utilize o script Power Query M:
          </p>
          <div className="relative">
            <pre className="p-2.5 rounded-lg bg-slate-950 text-slate-200 border border-slate-800 font-mono text-[10px] max-h-32 overflow-y-auto">
              {powerQueryCode}
            </pre>
            <button
              type="button"
              onClick={() => copyToClipboard(powerQueryCode, setCopiedM)}
              className="absolute top-2 right-2 px-2 py-1 rounded text-[10px] font-semibold bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 cursor-pointer"
            >
              {copiedM ? "Copiado!" : "Copiar Script M"}
            </button>
          </div>
        </div>

        {/* Metodo 3: Conexao Direta Postgres */}
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-slate-900/70 space-y-1.5">
          <span className="font-heading font-bold text-xs text-slate-800 flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-violet-600" />
            Opção 3: Conexão Nativa PostgreSQL (DirectQuery no Supabase)
          </span>
          <p className="text-[11px] text-slate-500">
            No Power BI: <strong>Obter Dados &gt; Banco de dados PostgreSQL</strong>. Servidor:{" "}
            <code className="text-cyan-700 font-mono font-semibold">db.cvqotovqlnqrctttpdjx.supabase.co:5432</code>, Banco:{" "}
            <code className="text-cyan-700 font-mono font-semibold">postgres</code>. Permite atualização em tempo real sem intermediários.
          </p>
        </div>

        {/* Rodape com Assinatura */}
        <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500 font-medium">
          <span>Engenharia de Dados e Software desenvolvida por <strong className="text-slate-800 font-bold">Mauricio Grigol</strong></span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
