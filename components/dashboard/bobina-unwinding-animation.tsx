"use client";

import React, { useEffect, useId, useMemo, useState, useSyncExternalStore } from "react";
import { WasteRecord } from "@/types/waste";
import { DwBobinaTearRecord } from "@/types/dw";
import { normalizeManualBobinaInput } from "@/lib/utils";
import { aggregateWasteByMonth } from "@/lib/utils/aggregation";

interface BobinaUnwindingAnimationProps {
  records: WasteRecord[];
  dwMap?: Map<string, DwBobinaTearRecord>;
  isTvMode?: boolean;
}

// Geometria e coordenadas mecânicas em unidades do viewBox panorâmico (1500 x 376)
const LARGURA = 1500;
const ALTURA = 376;
const BOBINA = { x: 158, y: 142, r: 112, tubo: 36 };
const ROLETE = { x: 310, y: 288, r: 12 };
const FITA_Y = ROLETE.y + ROLETE.r; // 300px (altura da fita esticada e linha base do gráfico)
const CHAO_Y = 368;
const X_SENSOR = 340; // início do trecho medido
const X_FIM = 820; // fim do trecho (1.000 m): daqui a fita continua e forma o gráfico
const SUMIR = 70; // as falhas desvanecem nos últimos pixels do trecho medido
const X_MES_0 = 900; // primeiro mês do gráfico
const X_MES_N = 1430; // último mês do gráfico
const X_CAUDA = 1492; // saída da fita além do gráfico
const G_TOPO = 100; // altura do ponto de maior valor do gráfico
const ANEIS = Array.from({ length: 8 }, (_, i) => BOBINA.tubo + 9 + i * 9);

// Trajeto trigonométrico da fita da bobina até o rolete
const DX = ROLETE.x - BOBINA.x;
const DY = ROLETE.y - BOBINA.y;
const ANGULO = Math.atan2(DY, DX) - Math.acos((BOBINA.r + ROLETE.r) / Math.hypot(DX, DY));
const SAIDA = {
  x: BOBINA.x + BOBINA.r * Math.cos(ANGULO),
  y: BOBINA.y + BOBINA.r * Math.sin(ANGULO),
};
const ENTRADA = {
  x: ROLETE.x - ROLETE.r * Math.cos(ANGULO),
  y: ROLETE.y - ROLETE.r * Math.sin(ANGULO),
};
const RETA = Math.hypot(ENTRADA.x - SAIDA.x, ENTRADA.y - SAIDA.y);
const ANGULO_ENTRADA = Math.atan2(ENTRADA.y - ROLETE.y, ENTRADA.x - ROLETE.x);
const CURVA = ROLETE.r * (ANGULO_ENTRADA - Math.PI / 2);
const ATE_O_SENSOR = RETA + CURVA + (X_SENSOR - ROLETE.x); // px de fita até o sensor

const px = (n = 0) => Math.round(n * 100) / 100;

// Vértices contínuos por onde a fita de ráfia passa
function verticesDaFita(pontos: { x: number; y: number }[] = []) {
  if (pontos.length === 0) {
    return [
      { x: ROLETE.x, y: FITA_Y },
      { x: X_FIM, y: FITA_Y },
      { x: X_CAUDA, y: FITA_Y },
    ];
  }
  return [
    { x: ROLETE.x, y: FITA_Y },
    { x: X_FIM, y: FITA_Y },
    ...pontos,
    { x: X_CAUDA, y: pontos[pontos.length - 1].y },
  ];
}

// Distância acumulada em px ao longo da fita até cada vértice
function comprimentosAte(vertices: { x: number; y: number }[] = []) {
  const lista = [RETA + CURVA];
  for (let i = 1; i < vertices.length; i++) {
    lista.push(
      lista[i - 1] +
        Math.hypot(vertices[i].x - vertices[i - 1].x, vertices[i].y - vertices[i - 1].y)
    );
  }
  return lista;
}

// Gera o trajeto SVG da fita que se desenrola continuamente e sobe formando o gráfico
function trajeto(comprimento = 0, vertices: { x: number; y: number }[] = []) {
  const inicio = `M ${px(SAIDA.x)} ${px(SAIDA.y)}`;
  if (comprimento <= RETA) {
    const f = Math.max(0, comprimento) / RETA;
    return `${inicio} L ${px(SAIDA.x + (ENTRADA.x - SAIDA.x) * f)} ${px(
      SAIDA.y + (ENTRADA.y - SAIDA.y) * f
    )}`;
  }
  const ateORolete = `${inicio} L ${px(ENTRADA.x)} ${px(ENTRADA.y)} A ${ROLETE.r} ${ROLETE.r} 0 0 0`;
  if (comprimento <= RETA + CURVA) {
    const a = ANGULO_ENTRADA - (comprimento - RETA) / ROLETE.r;
    return `${ateORolete} ${px(ROLETE.x + ROLETE.r * Math.cos(a))} ${px(
      ROLETE.y + ROLETE.r * Math.sin(a)
    )}`;
  }
  let d = `${ateORolete} ${ROLETE.x} ${FITA_Y}`;
  let resta = comprimento - RETA - CURVA;
  for (let i = 1; i < vertices.length; i++) {
    const a = vertices[i - 1];
    const b = vertices[i];
    const lado = Math.hypot(b.x - a.x, b.y - a.y);
    if (resta >= lado) {
      d += ` L ${px(b.x)} ${px(b.y)}`;
      resta -= lado;
    } else {
      const f = lado > 0 ? resta / lado : 0;
      d += ` L ${px(a.x + (b.x - a.x) * f)} ${px(a.y + (b.y - a.y) * f)}`;
      break;
    }
  }
  return d;
}

function formatarNumero(n = 0) {
  return Math.round(n).toLocaleString("pt-BR");
}

function formatarMedia(n = 0) {
  if (!(n > 0)) return "0";
  return n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

const MENOS_MOVIMENTO = "(prefers-reduced-motion: reduce)";
function observarMovimento(avisar = () => {}) {
  if (typeof window === "undefined") return () => {};
  const consulta = window.matchMedia(MENOS_MOVIMENTO);
  consulta.addEventListener("change", avisar);
  return () => consulta.removeEventListener("change", avisar);
}
const pedeMenosMovimento = () =>
  typeof window !== "undefined" && window.matchMedia(MENOS_MOVIMENTO).matches;
const semPreferencia = () => false;

export function BobinaUnwindingAnimation({
  records,
  dwMap,
  isTvMode = false,
}: BobinaUnwindingAnimationProps) {
  const id = `brf${useId().replace(/[^\w-]/g, "")}`;

  // 1. Cálculo real dos metros cortados e falhas de tecelagem (desconsiderando bobinas sem DW)
  const { totalMetrosValid, totalFalhasTecelagem } = useMemo(() => {
    const validBobinasWithDw = new Map<string, number>();

    records.forEach((r) => {
      const raw = r.bobinaNumero?.trim();
      if (!raw) return;
      const clean = normalizeManualBobinaInput(raw).normalized;
      const dwInfo = dwMap?.get(raw) || (clean ? dwMap?.get(clean) : undefined);

      if (
        dwInfo &&
        dwInfo.codigoTear &&
        typeof dwInfo.metrosBobina === "number" &&
        dwInfo.metrosBobina > 0
      ) {
        validBobinasWithDw.set(clean || raw, dwInfo.metrosBobina);
      }
    });

    let totalMetros = 0;
    validBobinasWithDw.forEach((metros) => {
      totalMetros += metros;
    });

    let totalFalhas = 0;
    records.forEach((r) => {
      if (r.wasteType === "falha_tecelagem") {
        const raw = r.bobinaNumero?.trim();
        if (!raw) return;
        const clean = normalizeManualBobinaInput(raw).normalized;
        if (validBobinasWithDw.has(clean) || validBobinasWithDw.has(raw)) {
          totalFalhas += r.quantity;
        }
      }
    });

    return {
      totalMetrosValid: totalMetros,
      totalFalhasTecelagem: totalFalhas,
    };
  }, [records, dwMap]);

  // 2. Extrai meses reais com apontamento e correspondência no DW
  const monthlyList = useMemo(() => aggregateWasteByMonth(records, dwMap), [records, dwMap]);

  // Estrutura os dados para o gráfico mês a mês
  const dados = useMemo(() => {
    if (monthlyList.length > 0) {
      return monthlyList.map((m) => ({
        mes: m.monthLabel.split("/")[0], // "Out", "Nov"
        mesCompleto: m.monthLabel,
        metros: m.totalMetros,
        falhas: m.totalFalhasTecelagem,
        metrosPorFalha: m.metrosPorFalha,
      }));
    }
    // Fallback caso ainda não haja dados suficientes
    const totalM = totalMetrosValid > 0 ? totalMetrosValid : 1000;
    return [
      {
        mes: "Atual",
        mesCompleto: "Geral",
        metros: totalM,
        falhas: totalFalhasTecelagem,
        metrosPorFalha:
          totalFalhasTecelagem > 0 ? Math.round(totalM / totalFalhasTecelagem) : totalM,
      },
    ];
  }, [monthlyList, totalMetrosValid, totalFalhasTecelagem]);

  // Mês selecionado no gráfico (inicia pelo mais recente, último da lista cronológica)
  const [escolhido, setEscolhido] = useState<number>(() => dados.length - 1);

  useEffect(() => {
    setEscolhido(dados.length - 1);
  }, [dados.length]);

  const atual = dados[escolhido] || dados[dados.length - 1];
  const metrosDoTrecho = 1000; // Trecho padrão medido de 1.000m
  const segundosPorTrecho = 3.8; // Velocidade visual da fita
  const pxPorMetro = (X_FIM - X_SENSOR) / metrosDoTrecho;
  const metrosPorSegundo = metrosDoTrecho / segundosPorTrecho;

  // Animação contínua da fita de ráfia via requestAnimationFrame
  const [andado, setAndado] = useState(0);
  const menosMovimento = useSyncExternalStore(
    observarMovimento,
    pedeMenosMovimento,
    semPreferencia
  );
  const parado = menosMovimento;

  useEffect(() => {
    if (parado) return;
    let pedido = 0;
    let anterior = -1;
    const quadro = (agora = 0) => {
      const dt = anterior < 0 ? 0 : Math.min(Math.max(agora - anterior, 0) / 1000, 0.05);
      anterior = agora;
      setAndado((a) => a + metrosPorSegundo * dt);
      pedido = requestAnimationFrame(quadro);
    };
    pedido = requestAnimationFrame(quadro);
    return () => cancelAnimationFrame(pedido);
  }, [parado, metrosPorSegundo]);

  // ---------- Gráfico: Mapeamento Geométrico Mês a Mês ----------
  const n = dados.length;
  const coluna = n > 1 ? (X_MES_N - X_MES_0) / (n - 1) : 160;
  const medias = dados.map((m) => (m.metros > 0 ? (m.falhas / m.metros) * metrosDoTrecho : 0));
  const maior = Math.max(...medias, 1);

  // Ordem na tela: o mês mais recente fica logo depois dos 1.000m e os anteriores seguem a fita
  const posicao = (i: number) => n - 1 - i;
  const ordem = dados.map((_, j) => posicao(j));

  const pontos = medias.map((v, i) => ({
    x: n > 1 ? X_MES_0 + posicao(i) * coluna : (X_MES_0 + X_MES_N) / 2,
    y: FITA_Y - (v / maior) * (FITA_Y - G_TOPO),
  }));

  const vertices = verticesDaFita(ordem.map((i) => pontos[i]));
  const ateOVertice = comprimentosAte(vertices);

  const colunaDe = (x: number) => {
    const inicio = Math.max(X_FIM + 20, x - coluna / 2);
    return { x: inicio, largura: Math.min(LARGURA - 10, x + coluna / 2) - inicio };
  };
  const destaque = colunaDe(pontos[escolhido]?.x || X_MES_0);

  // ---------- Dinâmica da Fita ----------
  const metrosForaDaBobina = parado ? ATE_O_SENSOR / pxPorMetro + metrosDoTrecho : andado;
  const comprimento = metrosForaDaBobina * pxPorMetro;
  const desenhado = parado ? Infinity : comprimento;
  const caminho = trajeto(desenhado, vertices);
  const giro = ((comprimento / BOBINA.r) * (180 / Math.PI)) % 360;
  const alcancou = (i: number) => desenhado >= (ateOVertice[posicao(i) + 2] || 0);
  const medido = metrosForaDaBobina - ATE_O_SENSOR / pxPorMetro;

  // Falhas no trecho medido de 1.000m espaçadas pela média do mês escolhido
  const espaco = atual.falhas > 0 ? atual.metros / atual.falhas : Infinity;
  const mediaAtual = (atual.falhas / atual.metros) * metrosDoTrecho;
  const juntas = espaco * pxPorMetro < 6;
  const primeira = Math.max(0, Math.floor((medido - metrosDoTrecho) / espaco - 0.5) + 1);
  const ultima = Math.floor(medido / espaco - 0.5);
  const marcas =
    !isFinite(espaco) || juntas
      ? []
      : Array.from({ length: Math.max(0, ultima - primeira + 1) }, (_, i) => ({
          k: primeira + i,
          x: X_SENSOR + (medido - (primeira + i + 0.5) * espaco) * pxPorMetro,
        }));

  // Sensor óptico acende o LED brilhante quando a falha passa por baixo dele
  const ledAceso =
    atual.falhas > 0 &&
    (juntas
      ? medido > 0
      : ultima >= 0 && (medido - (ultima + 0.5) * espaco) * pxPorMetro < 30);

  const textoIndicador =
    atual.falhas > 0
      ? `1 falha a cada ${formatarNumero(Math.round(espaco))} metros (${formatarMedia(
          mediaAtual
        )} falhas / 1.000m)`
      : `0 falhas em ${formatarNumero(atual.metros)} metros`;

  const passoDaRegua = metrosDoTrecho / 10;

  return (
    <div
      className={`chrome-card bg-white border border-slate-200/90 shadow-sm relative overflow-hidden select-none ${
        isTvMode ? "p-2 sm:p-2.5" : "p-3 sm:p-4"
      }`}
    >
      {/* Top Header: Indicador Oficial em Cápsula Glossy 3D + Badge do Mês Inspecionado */}
      <div className={`flex items-center justify-between gap-3 ${isTvMode ? "mb-1" : "mb-2"}`}>
        <div className="flex items-center gap-2 flex-wrap">
          <div
            className={`glossy-pill glossy-pill-white font-mono font-black text-slate-950 border border-slate-300 shadow-xs flex items-center gap-2 ${
              isTvMode ? "px-2.5 py-1 text-xs" : "px-3 sm:px-4 py-1.5 text-xs sm:text-sm"
            }`}
          >
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                atual.falhas > 0 ? "bg-rose-500 animate-pulse" : "bg-emerald-500"
              } shrink-0`}
            />
            <span>{textoIndicador}</span>
          </div>

          <span className="glossy-pill glossy-pill-blue px-2.5 py-1 text-[10px] font-mono font-black text-white shadow-xs">
            {atual.mesCompleto || atual.mes}
          </span>
        </div>

        <span className="text-[10px] font-bold text-slate-500 hidden sm:inline">
          A fita contínua forma o gráfico mensal à direita • Clique em um mês para inspecionar
        </span>
      </div>

      {/* Desenho Técnico Vetorial Panorâmico: Bobina + Trecho 1000m + Gráfico na Mesma Fita */}
      <div className="overflow-x-auto custom-scrollbar">
        <svg
          className={`w-full h-auto block ${
            isTvMode ? "max-h-[165px] sm:max-h-[185px] xl:max-h-[205px] mx-auto" : "max-h-[310px]"
          }`}
          viewBox={`0 0 ${LARGURA} ${ALTURA}`}
          role="img"
          aria-label={`Bobina de ráfia desenrolando. ${textoIndicador}. Depois dos 1.000m a fita forma o gráfico mês a mês.`}
        >
          <defs>
            {/* Máscara de Desvanecimento de Falhas ao Final dos 1.000m */}
            <linearGradient
              id={`${id}-fim-do-trecho`}
              gradientUnits="userSpaceOnUse"
              x1={X_FIM - SUMIR}
              y1="0"
              x2={X_FIM}
              y2="0"
            >
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#000000" />
            </linearGradient>
            <mask
              id={`${id}-falhas`}
              maskUnits="userSpaceOnUse"
              x="0"
              y="0"
              width={LARGURA}
              height={ALTURA}
            >
              <rect width={LARGURA} height={ALTURA} fill={`url(#${id}-fim-do-trecho)`} />
            </mask>

            {/* Máscara de Desvanecimento na Cauda Final da Fita */}
            <linearGradient
              id={`${id}-cauda`}
              gradientUnits="userSpaceOnUse"
              x1={X_CAUDA - 50}
              y1="0"
              x2={X_CAUDA}
              y2="0"
            >
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#000000" />
            </linearGradient>
            <mask
              id={`${id}-fita`}
              maskUnits="userSpaceOnUse"
              x="0"
              y="0"
              width={LARGURA}
              height={ALTURA}
            >
              <rect width={LARGURA} height={ALTURA} fill={`url(#${id}-cauda)`} />
            </mask>

            {/* Gradientes Estúdio do Design System */}
            <radialGradient
              id={`${id}-bobina-grad`}
              cx="35%"
              cy="30%"
              r="70%"
            >
              <stop offset="0%" stopColor="#fffbeb" />
              <stop offset="45%" stopColor="#fef3c7" />
              <stop offset="85%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#d97706" />
            </radialGradient>

            <linearGradient id={`${id}-metal-grad`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#cbd5e1" />
              <stop offset="50%" stopColor="#94a3b8" />
              <stop offset="100%" stopColor="#64748b" />
            </linearGradient>

            <linearGradient id={`${id}-eixo-grad`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f1f5f9" />
              <stop offset="100%" stopColor="#94a3b8" />
            </linearGradient>

            <filter id={`${id}-glow-falha`} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          {/* Gráfico: Coluna do Mês Selecionado e Linhas de Projeção */}
          <rect
            x={px(destaque.x)}
            y="65"
            width={px(destaque.largura)}
            height={CHAO_Y - 67}
            rx="8"
            fill="#0284c7"
            fillOpacity="0.06"
            stroke="#38bdf8"
            strokeOpacity="0.3"
            strokeDasharray="4 4"
          />

          {/* Linha Base do Eixo X do Gráfico */}
          <line
            x1={X_FIM}
            y1={FITA_Y}
            x2={X_MES_N + coluna / 2}
            y2={FITA_Y}
            stroke="#94a3b8"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Haste Vertical que Liga Cada Ponto ao Eixo X */}
          {pontos.map((p, i) =>
            alcancou(i) ? (
              <line
                key={i}
                x1={px(p.x)}
                y1={px(p.y + 8)}
                x2={px(p.x)}
                y2={FITA_Y}
                stroke="#94a3b8"
                strokeWidth="1.5"
                strokeDasharray="2 4"
              />
            ) : null
          )}

          {/* Chão Industrial */}
          <line
            x1="20"
            y1={CHAO_Y}
            x2={LARGURA - 20}
            y2={CHAO_Y}
            stroke="#cbd5e1"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Cavalete Estrutural de Aço (Suporte da Bobina e do Rolete) */}
          <path
            d={`M ${BOBINA.x} ${BOBINA.y} L ${BOBINA.x - 62} ${CHAO_Y} M ${BOBINA.x} ${BOBINA.y} L ${BOBINA.x + 62} ${CHAO_Y}`}
            fill="none"
            stroke="#475569"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <line
            x1={ROLETE.x}
            y1={ROLETE.y}
            x2={ROLETE.x}
            y2={CHAO_Y}
            stroke="#475569"
            strokeWidth="7"
            strokeLinecap="round"
          />

          {/* Sombra da Bobina no Chão */}
          <ellipse
            cx={BOBINA.x}
            cy={CHAO_Y + 1}
            rx="72"
            ry="6"
            fill="rgba(15, 23, 42, 0.12)"
          />

          {/* Bobina de Ráfia Girando */}
          <circle
            cx={BOBINA.x}
            cy={BOBINA.y}
            r={BOBINA.r}
            fill={`url(#${id}-bobina-grad)`}
            stroke="#b45309"
            strokeWidth="1.5"
          />

          {/* Espiras Concêntricas da Bobina */}
          {ANEIS.map((r) => (
            <circle
              key={r}
              cx={BOBINA.x}
              cy={BOBINA.y}
              r={r}
              fill="none"
              stroke="#92400e"
              strokeWidth="1"
              opacity="0.35"
            />
          ))}

          {/* Conjunto Mecânico Giratório (Eixo, Tubete e Chavetas) */}
          <g transform={`rotate(${px(giro)} ${BOBINA.x} ${BOBINA.y})`}>
            {[0, 60, 120, 180, 240, 300].map((g) => (
              <line
                key={g}
                x1={BOBINA.x + BOBINA.tubo}
                y1={BOBINA.y}
                x2={BOBINA.x + BOBINA.r - 2}
                y2={BOBINA.y}
                transform={`rotate(${g} ${BOBINA.x} ${BOBINA.y})`}
                stroke="#b45309"
                strokeWidth="2"
                opacity="0.3"
              />
            ))}

            {/* Tubo Central de Papelão / Fibra */}
            <circle
              cx={BOBINA.x}
              cy={BOBINA.y}
              r={BOBINA.tubo}
              fill="#a16207"
              stroke="#78350f"
              strokeWidth="2"
            />

            {/* Chavetas de Fixação */}
            {[0, 120, 240].map((g) => (
              <rect
                key={g}
                x={BOBINA.x + 15}
                y={BOBINA.y - 3}
                width="17"
                height="6"
                rx="2"
                transform={`rotate(${g} ${BOBINA.x} ${BOBINA.y})`}
                fill="#f8fafc"
                opacity="0.75"
              />
            ))}

            {/* Eixo Metálico Central */}
            <circle
              cx={BOBINA.x}
              cy={BOBINA.y}
              r="13"
              fill={`url(#${id}-eixo-grad)`}
              stroke="#334155"
              strokeWidth="3"
            />
          </g>

          {/* A Fita Contínua: Sai da Bobina, Passa pelos 1.000m e Sobe Formando o Gráfico */}
          <g mask={`url(#${id}-fita)`}>
            <path
              d={caminho}
              fill="none"
              stroke="#f59e0b"
              strokeWidth="9"
              strokeLinejoin="round"
            />
            <path
              d={caminho}
              fill="none"
              stroke="#92400e"
              strokeWidth="9"
              strokeLinejoin="round"
              strokeDasharray="6 6"
              strokeDashoffset={px(-(comprimento % 12))}
              opacity="0.38"
            />
          </g>

          {/* Falhas no Trecho Medido: Desvanecem ao Chegar aos 1.000m */}
          <g mask={`url(#${id}-falhas)`}>
            {juntas && medido > 0 && (
              <rect
                x={X_SENSOR}
                y={FITA_Y - 4.5}
                width={px(Math.min(X_FIM, X_SENSOR + medido * pxPorMetro) - X_SENSOR)}
                height="9"
                fill="#e11d48"
                opacity="0.8"
              />
            )}
            {marcas.map(({ k, x }) => (
              <g key={k} transform={`translate(${px(x)} 0)`}>
                <line
                  x1="0"
                  y1={FITA_Y - 32}
                  x2="0"
                  y2={FITA_Y}
                  stroke="#e11d48"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <path
                  d={`M 0 ${FITA_Y - 32} l 15 6 l -15 6 z`}
                  fill="#e11d48"
                  stroke="#ffffff"
                  strokeWidth="1"
                  filter={`url(#${id}-glow-falha)`}
                />
                <circle
                  cx="0"
                  cy={FITA_Y}
                  r="5.5"
                  fill="#e11d48"
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />
              </g>
            ))}
          </g>

          {/* Rolete Guia Cromado */}
          <circle
            cx={ROLETE.x}
            cy={ROLETE.y}
            r={ROLETE.r - 4.5}
            fill={`url(#${id}-metal-grad)`}
            stroke="#334155"
            strokeWidth="1.5"
          />

          {/* Régua Técnica do Trecho Medido de 1.000m */}
          {Array.from({ length: 11 }, (_, k) => {
            const x = px(X_SENSOR + k * passoDaRegua * pxPorMetro);
            const ponta = k === 0 || k === 10;
            return (
              <g key={k}>
                <line
                  x1={x}
                  y1={FITA_Y + 9}
                  x2={x}
                  y2={FITA_Y + (ponta ? 26 : 18)}
                  stroke={ponta ? "#0f172a" : "#64748b"}
                  strokeWidth={ponta ? "2.5" : "1.5"}
                  strokeLinecap="round"
                />
                {k % 2 === 0 && (
                  <text
                    x={x}
                    y={FITA_Y + 46}
                    fill={ponta ? "#020617" : "#475569"}
                    fontSize="12"
                    fontWeight={ponta ? "800" : "600"}
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    {formatarNumero(k * passoDaRegua)} m
                  </text>
                )}
              </g>
            );
          })}

          {/* Sensor Óptico Industrial */}
          <rect
            x={X_SENSOR - 11}
            y={FITA_Y - 48}
            width="22"
            height="22"
            rx="4"
            fill="#0f172a"
            stroke="#334155"
            strokeWidth="1.5"
          />
          {/* LED do Sensor: Acende em Vermelho Vivo quando a falha é detectada */}
          <circle
            cx={X_SENSOR}
            cy={FITA_Y - 37}
            r="4.5"
            fill={ledAceso ? "#e11d48" : "#64748b"}
            stroke={ledAceso ? "#fecdd3" : "#334155"}
            strokeWidth="1"
            style={{
              filter: ledAceso ? "drop-shadow(0 0 6px rgba(225, 29, 72, 0.9))" : "none",
              transition: "all 0.15s ease-out",
            }}
          />

          {/* Colchete Técnico Demarcando os 1.000m com o Mês Escolhido */}
          <path
            d={`M ${X_SENSOR} ${FITA_Y - 52} V ${FITA_Y - 64} H ${X_FIM} V ${FITA_Y - 52}`}
            fill="none"
            stroke="#0f172a"
            strokeWidth="1.75"
          />
          <text
            x={(X_SENSOR + X_FIM) / 2}
            y={FITA_Y - 102}
            fill="#475569"
            fontSize="14"
            fontWeight="800"
            fontFamily="monospace"
            textAnchor="middle"
          >
            {atual.mesCompleto || atual.mes}
          </text>
          <text
            x={(X_SENSOR + X_FIM) / 2}
            y={FITA_Y - 76}
            fill="#020617"
            fontSize="18"
            fontWeight="900"
            fontFamily="monospace"
            textAnchor="middle"
          >
            {textoIndicador}
          </text>

          {/* Gráfico Mensal: Título da Seção */}
          <text
            x={X_FIM + 36}
            y="52"
            fill="#0f172a"
            fontSize="16"
            fontWeight="900"
            fontFamily="sans-serif"
          >
            Média de falhas a cada 1.000 m por mês
          </text>

          {/* Pontos do Gráfico e Callouts de Média */}
          {pontos.map((p, i) => {
            if (!alcancou(i)) return null;
            const aqui = i === escolhido;
            const anterior = pontos[i - 1];
            const seguinte = pontos[i + 1];
            const vale =
              (!anterior || p.y > anterior.y) &&
              (!seguinte || p.y > seguinte.y) &&
              p.y + 28 < FITA_Y - 6;

            return (
              <g key={i}>
                {/* Ponto na Fita */}
                <circle
                  cx={px(p.x)}
                  cy={px(p.y)}
                  r={aqui ? 8 : 6}
                  fill={aqui ? "#e11d48" : "#0284c7"}
                  stroke="#ffffff"
                  strokeWidth={aqui ? 2.5 : 2}
                  style={{
                    filter: aqui ? "drop-shadow(0 0 6px rgba(225, 29, 72, 0.8))" : "none",
                  }}
                />

                {/* Callout Superior com a Média de Falhas a cada 1.000m */}
                <text
                  x={px(p.x)}
                  y={px(vale ? p.y + 30 : p.y - 17)}
                  fill={aqui ? "#e11d48" : "#0f172a"}
                  fontSize={aqui ? "14" : "12"}
                  fontWeight={aqui ? "900" : "700"}
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  {formatarMedia(medias[i])} falhas/1.000m
                </text>
              </g>
            );
          })}

          {/* Rótulos dos Meses Abaixo do Eixo X */}
          {pontos.map((p, i) => {
            const aqui = i === escolhido;
            return (
              <g key={i}>
                <line
                  x1={px(p.x)}
                  y1={FITA_Y + 9}
                  x2={px(p.x)}
                  y2={FITA_Y + 18}
                  stroke={aqui ? "#0284c7" : "#94a3b8"}
                  strokeWidth={aqui ? "2.5" : "1.5"}
                />
                <text
                  x={px(p.x)}
                  y={FITA_Y + 44}
                  fill={aqui ? "#0284c7" : "#334155"}
                  fontSize="14"
                  fontWeight={aqui ? "900" : "700"}
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  {dados[i].mesCompleto || dados[i].mes}
                </text>
                <text
                  x={px(p.x)}
                  y={FITA_Y + 62}
                  fill="#64748b"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  1 falha a cada {formatarNumero(Math.round(dados[i].metros / (dados[i].falhas || 1)))}m
                </text>
              </g>
            );
          })}

          {/* Áreas Clicáveis das Colunas para Alternar o Mês Inspecionado */}
          {ordem.map((i) => {
            const area = colunaDe(pontos[i].x);
            return (
              <rect
                key={i}
                x={px(area.x)}
                y="65"
                width={px(area.largura)}
                height={CHAO_Y - 67}
                rx="8"
                fill="transparent"
                className="cursor-pointer hover:fill-sky-500/10 transition-colors"
                onClick={() => setEscolhido(i)}
              >
                <title>{`Clique para inspecionar ${dados[i].mesCompleto || dados[i].mes}`}</title>
              </rect>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
