import React from "react";
import Link from "next/link";
import { ArrowLeft, Lock } from "lucide-react";

export default function PrivacyPolicyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-12 space-y-8">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-xs font-semibold text-cyan-600 dark:text-cyan-400 hover:underline"
      >
        <ArrowLeft className="w-4 h-4" />
        Voltar para o Dashboard
      </Link>

      <div className="glow-card p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <Lock className="w-6 h-6 text-cyan-600 dark:text-cyan-400" />
          <h1 className="font-heading font-extrabold text-2xl text-slate-900 dark:text-slate-100">
            Política de Privacidade • LGPD (Lei 13.709/18)
          </h1>
        </div>

        <div className="space-y-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          <p>
            Esta política rege o tratamento de dados operacionais e de acesso na plataforma{" "}
            <strong>ResíduoBag F1</strong>, em estrita conformidade com a Lei Geral de Proteção de
            Dados Pessoais (LGPD) e Marco Civil da Internet.
          </p>
          <h2 className="font-heading font-bold text-base text-slate-900 dark:text-slate-100 pt-2">
            1. Coleta e Minimização de Dados
          </h2>
          <p>
            O sistema coleta estritamente dados técnicos necessários à operação fabril:
            identificação da máquina, contagem de peças com defeito, tipo de resíduo e carimbo de
            data/hora. Nenhum dado sensível é requisitado ou armazenado sem propósito específico.
          </p>
          <h2 className="font-heading font-bold text-base text-slate-900 dark:text-slate-100 pt-2">
            2. Segurança e Retenção
          </h2>
          <p>
            As informações são armazenadas em banco relacional PostgreSQL (Supabase) sob
            políticas de Row Level Security (RLS) e comunicação criptografada TLS 1.3.
          </p>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500">
          ResíduoBag F1 • Desenvolvido por <strong className="text-slate-800 dark:text-slate-200">Mauricio Grigol</strong>
        </div>
      </div>
    </div>
  );
}
