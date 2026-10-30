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
      <div className="chrome-card max-w-2xl w-full p-4 sm:p-6 space-y-4 sm:space-y-5 max-h-[94dvh] overflow-y-auto my-auto shadow-2xl border border-slate-200/80">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 text-slate-950 flex items-center justify-center shadow-md shadow-amber-500/25 border border-amber-300">
              <BarChart3 className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div>
              <h2 className="font-heading font-black text-base sm:text-lg text-slate-950">
                Central de Integração Power BI
              </h2>
              <p className="text-xs text-slate-600 font-bold">Conecte seus relatórios e dashboards em 3 formatos</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-500 hover:text-slate-950 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Metodo 1: Download Imediato CSV */}
        <div className="p-4 rounded-2xl border border-slate-200/90 bg-slate-50/70 space-y-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="font-heading font-black text-xs text-slate-950 flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5 text-sky-700" />
              Opção 1: Download Rápido do Dataset (CSV para Excel/Power BI)
            </span>
            <a
              href="/api/export/powerbi?format=csv"
              download
              className="glossy-pill glossy-pill-blue inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs text-white"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Baixar CSV</span>
            </a>
          </div>
          <p className="text-[11px] text-slate-600 font-bold">
            Arquivo formatado com separador ponto e vírgula (;) e codificação UTF-8 com BOM para abertura direta.
          </p>
        </div>

        {/* Metodo 2: Conector Web / Power Query */}
        <div className="p-4 rounded-2xl border border-slate-200/90 bg-slate-50/70 space-y-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="font-heading font-black text-xs text-slate-950 flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-amber-700" />
              Opção 2: Conexão Web Automatizada (Endpoint REST)
            </span>
            <button
              type="button"
              onClick={() => copyToClipboard(apiUrl, setCopiedUrl)}
              className="glossy-pill glossy-pill-white inline-flex items-center gap-1.5 px-3 py-1 text-xs text-slate-900 cursor-pointer"
            >
              {copiedUrl ? <Check className="w-3 h-3 text-emerald-600 stroke-[3]" /> : <Copy className="w-3 h-3" />}
              <span>{copiedUrl ? "Copiado!" : "Copiar URL da API"}</span>
            </button>
          </div>
          <p className="text-[11px] text-slate-600 font-bold">
            No Power BI Desktop: <strong>Obter Dados &gt; Da Web</strong> e cole a URL acima. Ou utilize o script Power Query M:
          </p>
          <div className="relative">
            <pre className="p-3 rounded-xl bg-slate-950 text-slate-200 border border-slate-800 font-mono text-[10px] max-h-32 overflow-y-auto">
              {powerQueryCode}
            </pre>
            <button
              type="button"
              onClick={() => copyToClipboard(powerQueryCode, setCopiedM)}
              className="glossy-pill glossy-pill-navy absolute top-2 right-2 px-2.5 py-1 text-[10px] text-white cursor-pointer"
            >
              {copiedM ? "Copiado!" : "Copiar Script M"}
            </button>
          </div>
        </div>

        {/* Metodo 3: Conexao Direta Postgres */}
        <div className="p-4 rounded-2xl border border-slate-200/90 bg-slate-50/70 space-y-1.5">
          <span className="font-heading font-black text-xs text-slate-950 flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-sky-700" />
            Opção 3: Conexão Nativa PostgreSQL (DirectQuery no Supabase)
          </span>
          <p className="text-[11px] text-slate-700 font-bold">
            No Power BI: <strong>Obter Dados &gt; Banco de dados PostgreSQL</strong>. Servidor:{" "}
            <code className="text-sky-800 font-mono font-black">db.cvqotovqlnqrctttpdjx.supabase.co:5432</code>, Banco:{" "}
            <code className="text-sky-800 font-mono font-black">postgres</code>. Permite atualização em tempo real sem intermediários.
          </p>
        </div>

        {/* Rodape com Assinatura */}
        <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-600 font-bold">
          <span>Engenharia de Dados e Software desenvolvida por <strong className="text-slate-950 font-black">Mauricio Grigol</strong></span>
          <button
            type="button"
            onClick={onClose}
            className="glossy-pill glossy-pill-white px-3.5 py-1.5 text-xs text-slate-900 cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
