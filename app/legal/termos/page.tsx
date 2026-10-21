import React from "react";
import Link from "next/link";
import { ArrowLeft, Shield } from "lucide-react";

export default function TermsOfServicePage() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-12 space-y-8">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-xs font-bold text-cyan-700 hover:underline"
      >
        <ArrowLeft className="w-4 h-4" />
        Voltar para o Dashboard
      </Link>

      <div className="glow-card p-6 sm:p-8 space-y-6 bg-white border-2 border-slate-300">
        <div className="flex items-center gap-3 border-b-2 border-slate-200 pb-4">
          <Shield className="w-6 h-6 text-cyan-600" />
          <h1 className="font-heading font-black text-2xl text-slate-950">
            Termos de Uso • ResíduoBag F1
          </h1>
        </div>

        <div className="space-y-4 text-xs sm:text-sm text-slate-800 leading-relaxed font-medium">
          <p>
            O <strong className="text-slate-950 font-black">ResíduoBag F1</strong> é uma plataforma industrial corporativa destinada
            ao apontamento, mensuração e análise de perdas operacionais nos processos de
            tecelagem, corte e emenda.
          </p>
          <h2 className="font-heading font-black text-base text-slate-950 pt-2">
            1. Finalidade Operacional
          </h2>
          <p>
            O uso do sistema restringe-se ao controle quantitativo de peças e defeitos fabris.
            O usuário se compromete a registrar dados verídicos e aderentes aos procedimentos de qualidade.
          </p>
          <h2 className="font-heading font-black text-base text-slate-950 pt-2">
            2. Propriedade Intelectual e Autoria
          </h2>
          <p>
            O sistema <strong className="text-slate-950 font-black">ResíduoBag F1</strong> foi concebido, arquitetado e desenvolvido por <strong className="text-slate-950 font-black">Mauricio Grigol</strong>.
            Todos os direitos de código-fonte, arquitetura e interfaces pertencem à organização F1.
            As bibliotecas de terceiros utilizadas encontram-se devidamente licenciadas sob
            termos permissivos (MIT / ISC / Apache-2.0).
          </p>
        </div>
      </div>
    </div>
  );
}
