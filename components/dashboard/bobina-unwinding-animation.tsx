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

// Geometria e coordenadas mecânicas em unidades do viewBox (960 x 376)
const LARGURA = 960;
const ALTURA = 376;
const BOBINA = { x: 170, y: 142, r: 112, tubo: 36 };
const ROLETE = { x: 322, y: 288, r: 12 };
const FITA_Y = ROLETE.y + ROLETE.r; // 300px
const CHAO_Y = 368;
const X_SENSOR = 352; // início do trecho medido
const X_FIM = 928; // fim do trecho onde a fita sai
const SUMIR = 70; // transição de desvanecimento na saída
const ANEIS = Array.from({ length: 8 }, (_, i) => BOBINA.tubo + 9 + i * 9);

// Trajeto trigonométrico da fita (da bobina até o rolete guia e extensão horizontal)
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
const ATE_O_SENSOR = RETA + CURVA + (X_SENSOR - ROLETE.x);

const px = (n = 0) => Math.round(n * 100) / 100;

function trajeto(comprimento = 0) {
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
  const ponta = Math.min(X_FIM, ROLETE.x + comprimento - RETA - CURVA);
  return `${ateORolete} ${ROLETE.x} ${FITA_Y} L ${px(ponta)} ${FITA_Y}`;
}

function formatarNumero(n = 0) {
  return Math.round(n).toLocaleString("pt-BR");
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
  const [showChart, setShowChart] = useState(false);
  const monthlyData = useMemo(() => aggregateWasteByMonth(records, dwMap), [records, dwMap]);

  // Alternar automaticamente entre animação e gráfico a cada 10s (se houver dados)
  useEffect(() => {
    if (monthlyData.length === 0) return;
    const timer = setInterval(() => {
      setShowChart((prev) => !prev);
    }, 10000);
    return () => clearInterval(timer);
  }, [monthlyData.length]);

  // Cálculos do Gráfico Mensal em SVG nativo
  const chartConfig = useMemo(() => {
    if (monthlyData.length === 0) return null;

    const padLeft = 140;
    const padRight = 860;
    const chartTop = 75;
    const chartBottom = 290;
    const chartHeight = chartBottom - chartTop;

    const values = monthlyData.map((d) => d.metrosPorFalha);
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);

    const valMin = Math.max(0, Math.floor((minVal * 0.75) / 50) * 50);
    const valMax = Math.ceil((Math.max(maxVal, valMin + 50) * 1.25) / 50) * 50;
    const valRange = valMax - valMin || 1;

    const points = monthlyData.map((d, i) => {
      const x =
        monthlyData.length === 1
          ? (padLeft + padRight) / 2
          : padLeft + (i / (monthlyData.length - 1)) * (padRight - padLeft);
      const y = chartBottom - ((d.metrosPorFalha - valMin) / valRange) * chartHeight;
      return { x: px(x), y: px(y), data: d };
    });

    const linePath = points
      .map((p, idx) => (idx === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`))
      .join(" ");

    const areaPath =
      points.length > 0
        ? `${linePath} L ${points[points.length - 1].x} ${chartBottom} L ${points[0].x} ${chartBottom} Z`
        : "";

    // 4 Linhas de Grade Horizontal
    const gridLines = [0, 0.33, 0.66, 1].map((pct) => {
      const v = Math.round(valMin + valRange * pct);
      const y = px(chartBottom - pct * chartHeight);
      return { value: v, y };
    });

    return {
      padLeft,
      padRight,
      chartTop,
      chartBottom,
      points,
      linePath,
      areaPath,
      gridLines,
    };
  }, [monthlyData]);

  // 1. Cálculo real dos metros cortados e falhas de tecelagem (desconsiderando bobinas sem DW)
  const { totalMetrosValid, totalFalhasTecelagem, metrosPorFalha, hasFalhas } =
    useMemo(() => {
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

      const has = totalFalhas > 0;
      const mpf = has && totalMetros > 0 ? totalMetros / totalFalhas : totalMetros;

      return {
        totalMetrosValid: totalMetros,
        totalFalhasTecelagem: totalFalhas,
        metrosPorFalha: mpf,
        hasFalhas: has,
      };
    }, [records, dwMap]);

  // O trecho demarcado na régua representa exatamente o intervalo de 1 falha (metrosPorFalha)
  const metrosDoTrecho = useMemo(() => {
    if (!hasFalhas) {
      return totalMetrosValid > 0 ? totalMetrosValid : 1000;
    }
    return Math.max(10, metrosPorFalha);
  }, [hasFalhas, totalMetrosValid, metrosPorFalha]);

  const segundosPorTrecho = 5.5; // tempo que a fita leva para percorrer a extensão do trecho
  const pxPorMetro = (X_FIM - X_SENSOR) / metrosDoTrecho;
  const metrosPorSegundo = metrosDoTrecho / segundosPorTrecho;

  // Estado da animação contínua via requestAnimationFrame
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
      const dt =
        anterior < 0 ? 0 : Math.min(Math.max(agora - anterior, 0) / 1000, 0.05);
      anterior = agora;
      setAndado((a) => a + metrosPorSegundo * dt);
      pedido = requestAnimationFrame(quadro);
    };
    pedido = requestAnimationFrame(quadro);
    return () => cancelAnimationFrame(pedido);
  }, [parado, metrosPorSegundo]);

  // Coordenadas e dinâmica da fita
  const metrosForaDaBobina = parado
    ? ATE_O_SENSOR / pxPorMetro + metrosDoTrecho
    : andado;
  const comprimento = metrosForaDaBobina * pxPorMetro;
  const caminho = trajeto(comprimento);
  const giro = ((comprimento / BOBINA.r) * (180 / Math.PI)) % 360;
  const medido = metrosForaDaBobina - ATE_O_SENSOR / pxPorMetro;
  const xPonta = X_SENSOR + medido * pxPorMetro;

  // Espaçamento entre falhas: exatamente metrosPorFalha
  const espaco = hasFalhas ? metrosPorFalha : Infinity;
  const juntas = espaco * pxPorMetro < 6;
  const primeira = Math.max(
    0,
    Math.floor((medido - metrosDoTrecho) / espaco - 0.5) + 1
  );
  const ultima = Math.floor(medido / espaco - 0.5);

  const marcas =
    !hasFalhas || juntas
      ? []
      : Array.from({ length: Math.max(0, ultima - primeira + 1) }, (_, i) => ({
          k: primeira + i,
          x: X_SENSOR + (medido - (primeira + i + 0.5) * espaco) * pxPorMetro,
        }));

  // O sensor óptico acende o LED brilhante quando a falha passa por baixo dele
  const ledAceso =
    hasFalhas &&
    (juntas
      ? medido > 0
      : ultima >= 0 && (medido - (ultima + 0.5) * espaco) * pxPorMetro < 32);

  const formattedMetros = formatarNumero(metrosDoTrecho);
  const textoIndicador = hasFalhas
    ? `1 falha a cada ${formattedMetros} metros`
    : "0 falhas nos metros cortados";

  const passo = metrosDoTrecho / 10;

  return (
    <div
      className={`chrome-card bg-white border border-slate-200/90 shadow-sm relative overflow-hidden select-none ${
        isTvMode ? "p-2 sm:p-2.5" : "p-3 sm:p-5"
      }`}
    >
      {/* Indicador Único Autorizado no Design System Glossy 3D + Alternador de Modo */}
      <div className={`flex items-center justify-between gap-3 ${isTvMode ? "mb-1.5" : "mb-2"}`}>
        <div
          className={`glossy-pill glossy-pill-white font-mono font-black text-slate-950 border border-slate-300 shadow-xs flex items-center gap-2 ${
            isTvMode ? "px-3 py-1 text-xs" : "px-3 sm:px-4 py-1.5 text-xs sm:text-sm"
          }`}
        >
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              showChart
                ? "bg-sky-500 animate-pulse"
                : hasFalhas
                ? "bg-rose-500 animate-pulse"
                : "bg-emerald-500"
            } shrink-0`}
          />
          <span>
            {showChart
              ? `Evolução Mensal (${monthlyData.length} ${
                  monthlyData.length === 1 ? "mês com dados" : "meses com dados"
                })`
              : textoIndicador}
          </span>
        </div>

        {/* Alternador Manual de Modo (Tempo Real vs. Histórico Mensal) */}
        {monthlyData.length > 0 && (
          <div className="flex items-center gap-1 bg-slate-100/90 p-0.5 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setShowChart(false)}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                !showChart
                  ? "glossy-pill-blue text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
              title="Visualizar física de desbobinamento da bobina em tempo real"
            >
              Tempo Real
            </button>
            <button
              type="button"
              onClick={() => setShowChart(true)}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                showChart
                  ? "glossy-pill-blue text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
              title="Visualizar gráfico de linha da evolução mês a mês"
            >
              Evolução Mensal
            </button>
          </div>
        )}
      </div>

      {/* Desenho Técnico Vetorial da Bobina ou Gráfico de Evolução Mensal */}
      <svg
        className={`w-full h-auto block ${
          isTvMode ? "max-h-[145px] sm:max-h-[165px] xl:max-h-[185px] mx-auto" : ""
        }`}
        viewBox={`0 0 ${LARGURA} ${ALTURA}`}
        role="img"
        aria-label={
          showChart
            ? "Gráfico de evolução mensal do índice 1 falha a cada X metros"
            : `Bobina de ráfia desenrolando. ${textoIndicador}.`
        }
      >
        {showChart && chartConfig ? (
          <g>
            <defs>
              <linearGradient id={`${id}-chart-area`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0284c7" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#0284c7" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Linhas de Grade Horizontal e Escala Y */}
            {chartConfig.gridLines.map((gl) => (
              <g key={gl.value}>
                <line
                  x1={chartConfig.padLeft - 15}
                  y1={gl.y}
                  x2={chartConfig.padRight + 15}
                  y2={gl.y}
                  stroke="#e2e8f0"
                  strokeDasharray="4 4"
                  strokeWidth="1.5"
                />
                <text
                  x={chartConfig.padLeft - 22}
                  y={gl.y + 4}
                  fill="#64748b"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="monospace"
                  textAnchor="end"
                >
                  {gl.value}m
                </text>
              </g>
            ))}

            {/* Linha Base do Eixo X */}
            <line
              x1={chartConfig.padLeft - 15}
              y1={chartConfig.chartBottom}
              x2={chartConfig.padRight + 15}
              y2={chartConfig.chartBottom}
              stroke="#94a3b8"
              strokeWidth="2"
              strokeLinecap="round"
            />

            {/* Área Sombreada Sob a Curva */}
            {chartConfig.areaPath && (
              <path d={chartConfig.areaPath} fill={`url(#${id}-chart-area)`} />
            )}

            {/* Linha de Tendência */}
            {chartConfig.linePath && (
              <path
                d={chartConfig.linePath}
                fill="none"
                stroke="#0284c7"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Pontos, Linhas de Projeção e Callouts de Pico */}
            {chartConfig.points.map(({ x, y, data }) => (
              <g key={data.monthKey}>
                {/* Linha Guia Vertical */}
                <line
                  x1={x}
                  y1={y}
                  x2={x}
                  y2={chartConfig.chartBottom}
                  stroke="#cbd5e1"
                  strokeDasharray="3 3"
                  strokeWidth="1.5"
                />

                {/* Callout de Pico / Destaque do Indicador */}
                <g transform={`translate(${x} ${Math.max(40, y - 26)})`}>
                  <rect
                    x="-92"
                    y="-15"
                    width="184"
                    height="28"
                    rx="14"
                    fill="#0f172a"
                    stroke={data.isPeak ? "#38bdf8" : "#475569"}
                    strokeWidth={data.isPeak ? "2" : "1.5"}
                    style={{
                      filter: data.isPeak
                        ? "drop-shadow(0 2px 8px rgba(14, 165, 233, 0.4))"
                        : "none",
                    }}
                  />
                  <text
                    x="0"
                    y="3"
                    fill="#ffffff"
                    fontSize="11"
                    fontWeight="900"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    1 falha a cada {data.metrosPorFalha}m
                  </text>
                </g>

                {/* Ponto Círculo com Centro Branco */}
                <circle
                  cx={x}
                  cy={y}
                  r="8"
                  fill="#0284c7"
                  stroke="#ffffff"
                  strokeWidth="3"
                />

                {/* Legenda do Mês no Eixo */}
                <text
                  x={x}
                  y={chartConfig.chartBottom + 26}
                  fill="#0f172a"
                  fontSize="14"
                  fontWeight="800"
                  textAnchor="middle"
                >
                  {data.monthLabel}
                </text>
                <text
                  x={x}
                  y={chartConfig.chartBottom + 45}
                  fill="#64748b"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  {data.totalMetros.toLocaleString("pt-BR")}m • {data.totalFalhasTecelagem} falhas
                </text>
              </g>
            ))}
          </g>
        ) : (
          <g>
            <defs>
              {/* Gradiente de Saída (Suavização e Desvanecimento no Final) */}
              <linearGradient
                id={`${id}-degrade`}
                gradientUnits="userSpaceOnUse"
                x1={X_FIM - SUMIR}
                y1="0"
                x2={X_FIM}
                y2="0"
              >
                <stop offset="0" stopColor="#ffffff" />
                <stop offset="1" stopColor="#000000" />
              </linearGradient>

              <mask
                id={`${id}-saida`}
                maskUnits="userSpaceOnUse"
                x="0"
                y="0"
                width={LARGURA}
                height={ALTURA}
              >
                <rect width={LARGURA} height={ALTURA} fill={`url(#${id}-degrade)`} />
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

            {/* Fita de Ráfia e Falhas com Máscara de Desvanecimento na Saída */}
            <g mask={`url(#${id}-saida)`}>
              {/* Fita Principal (Dourada / Ráfia) */}
              <path
                d={caminho}
                fill="none"
                stroke="#f59e0b"
                strokeWidth="9"
                strokeLinejoin="round"
              />

              {/* Trama Texturizada da Ráfia em Movimento Contínuo */}
              <path
                d={caminho}
                fill="none"
                stroke="#92400e"
                strokeWidth="9"
                strokeDasharray="6 6"
                strokeDashoffset={px(-(comprimento % 12))}
                opacity="0.38"
              />

              {/* Caso Extremo de Falhas Próximas */}
              {juntas && medido > 0 && (
                <rect
                  x={X_SENSOR}
                  y={FITA_Y - 4.5}
                  width={px(Math.min(X_FIM, xPonta) - X_SENSOR)}
                  height="9"
                  fill="#e11d48"
                  opacity="0.8"
                />
              )}

              {/* Marcações de Falhas de Tecelagem (Bandeiras / Tags Vermelhas) */}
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

            {/* Régua Técnica do Trecho Medido */}
            {Array.from({ length: 11 }, (_, k) => {
              const x = px(X_SENSOR + k * passo * pxPorMetro);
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
                      {formatarNumero(k * passo)} m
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

            {/* Cota Superior com Colchete Técnico Demarcando o Espaço */}
            <path
              d={`M ${X_SENSOR} ${FITA_Y - 52} V ${FITA_Y - 64} H ${X_FIM} V ${FITA_Y - 52}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth="1.75"
            />
            <text
              x={(X_SENSOR + X_FIM) / 2}
              y={FITA_Y - 78}
              fill="#020617"
              fontSize="18"
              fontWeight="900"
              fontFamily="monospace"
              textAnchor="middle"
            >
              {textoIndicador}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}
