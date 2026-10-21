import React from "react";
import Link from "next/link";
import { ArrowLeft, Shield } from "lucide-react";

export default function TermsOfServicePage() {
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
          <Shield className="w-6 h-6 text-cyan-600 dark:text-cyan-400" />
          <h1 className="font-heading font-extrabold text-2xl text-slate-900 dark:text-slate-100">
            Termos de Uso • ResíduoBag F1
          </h1>
        </div>

        <div className="space-y-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          <p>
            O <strong>ResíduoBag F1</strong> é uma plataforma industrial corporativa destinada
            ao apontamento, mensuração e análise de perdas operacionais nos processos de
            tecelagem, corte e emenda.
          </p>
          <h2 className="font-heading font-bold text-base text-slate-900 dark:text-slate-100 pt-2">
            1. Finalidade Operacional
          </h2>
          <p>
            O uso do sistema restringe-se ao controle quantitativo de peças e defeitos fabris.
            O usuário se compromete a registrar dados verídicos e aderentes aos procedimentos de qualidade.
          </p>
          <h2 className="font-heading font-bold text-base text-slate-900 dark:text-slate-100 pt-2">
            2. Propriedade Intelectual e Autoria
          </h2>
          <p>
            O sistema <strong>ResíduoBag F1</strong> foi concebido, arquitetado e desenvolvido por <strong>Mauricio Grigol</strong>.
            Todos os direitos de código-fonte, arquitetura e interfaces pertencem à organização F1.
            As bibliotecas de terceiros utilizadas encontram-se devidamente licenciadas sob
            termos permissivos (MIT / ISC / Apache-2.0).
          </p>
        </div>
      </div>
    </div>
  );
}
