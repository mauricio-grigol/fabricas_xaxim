import { TecidoTipo } from "@/types/pcp";

export interface ParsedComponenteSpecs {
  comprimentoCm: number | null;
  larguraCm: number | null;
  gramaturaGm2: number | null;
  tipoTecido: TecidoTipo | null;
  pesoTeoricoUnitarioG: number | null;
  warnings: string[];
}

/**
 * Calcula o peso teorico unitario de uma peca (em gramas):
 * (larguraCm * comprimentoCm / 10000) * gramaturaGm2
 */
export function computeTheoreticalUnitWeightG(
  larguraCm: number | null | undefined,
  comprimentoCm: number | null | undefined,
  gramaturaGm2: number | null | undefined
): number | null {
  if (!larguraCm || !comprimentoCm || !gramaturaGm2) return null;
  if (larguraCm <= 0 || comprimentoCm <= 0 || gramaturaGm2 <= 0) return null;
  return Number(((larguraCm * comprimentoCm * gramaturaGm2) / 10000).toFixed(2));
}

/**
 * Converte quantidade de pecas * peso unitario (g) em peso total (kg).
 */
export function computeTheoreticalWeightKg(
  pesoUnitarioG: number | null | undefined,
  quantidadePecas: number
): number | null {
  if (pesoUnitarioG === null || pesoUnitarioG === undefined || pesoUnitarioG <= 0) return null;
  const qty = Math.max(0, quantidadePecas);
  return Number(((pesoUnitarioG * qty) / 1000).toFixed(2));
}

/**
 * Calcula a capacidade maxima de pecas que cabem na bobina
 * com base na metragem disponivel (m) e no corte da OP (cm).
 */
export function computeBobinaCapacityPieces(
  metrosDisponiveis: number | null | undefined,
  comprimentoCm: number | null | undefined
): number | null {
  if (!metrosDisponiveis || metrosDisponiveis <= 0) return null;
  if (!comprimentoCm || comprimentoCm <= 0) return null;
  const corteM = comprimentoCm / 100;
  return Math.max(0, Math.floor(Number((metrosDisponiveis / corteM).toFixed(6))));
}

export interface BobinaMassBalanceInput {
  comprimentoCm: number | null | undefined;
  pesoUnitarioG: number | null | undefined;
  pesoEntradaKg: number | null | undefined;
  metrosEntrada: number | null | undefined;
  quantidadeBoas: number;
  quantidadeResiduos: number;
  teveSobra: boolean;
  pesoRealDevolucaoKg: number | null | undefined;
}

export interface BobinaMassBalanceResult {
  capacidadePecasBobina: number | null;
  metrosConsumidos: number | null;
  metrosSobraEsperada: number | null;
  pesoSobraEsperadaKg: number | null;
  teveSobra: boolean;
  pesoRealDevolucaoKg: number | null;
  pesoRealConsumidoKg: number | null;
  pesoTeoricoBoasKg: number | null;
  pesoTeoricoResiduoKg: number | null;
  pesoTeoricoTotalKg: number | null;
  pesoRealLiquidoPecasKg: number | null;
  diferencaPesoKg: number | null;
  erroPesoBobinaKg: number | null;
  erroPesoBobinaPct: number | null;
}

/**
 * Calcula o balanco de massa completo de uma bobina no corte:
 * - Capacidade teorica em pecas (metros DW / corte)
 * - Metragem e peso esperados de sobra/devolucao
 * - Peso real consumido e peso liquido descontando residuos
 * - Erro ("Peso Virtual") vs margem de tolerancia de 5%
 */
export function computeBobinaMassBalance(
  input: BobinaMassBalanceInput
): BobinaMassBalanceResult {
  const boas = Math.max(0, Number(input.quantidadeBoas) || 0);
  const residuos = Math.max(0, Number(input.quantidadeResiduos) || 0);
  const usadas = boas + residuos;

  const pesoEntrada =
    input.pesoEntradaKg !== null &&
    input.pesoEntradaKg !== undefined &&
    Number.isFinite(input.pesoEntradaKg) &&
    input.pesoEntradaKg > 0
      ? Number(input.pesoEntradaKg)
      : null;

  const metrosEntrada =
    input.metrosEntrada !== null &&
    input.metrosEntrada !== undefined &&
    Number.isFinite(input.metrosEntrada) &&
    input.metrosEntrada > 0
      ? Number(input.metrosEntrada)
      : null;

  const comprimentoCm =
    input.comprimentoCm !== null &&
    input.comprimentoCm !== undefined &&
    input.comprimentoCm > 0
      ? Number(input.comprimentoCm)
      : null;

  const corteM = comprimentoCm ? comprimentoCm / 100 : null;
  const capacidadePecasBobina = computeBobinaCapacityPieces(metrosEntrada, comprimentoCm);

  const pesoTeoricoBoasKg = computeTheoreticalWeightKg(input.pesoUnitarioG, boas);
  const pesoTeoricoResiduoKg = computeTheoreticalWeightKg(input.pesoUnitarioG, residuos);
  const pesoTeoricoTotalKg =
    pesoTeoricoBoasKg !== null || pesoTeoricoResiduoKg !== null
      ? Number(((pesoTeoricoBoasKg ?? 0) + (pesoTeoricoResiduoKg ?? 0)).toFixed(2))
      : null;

  const metrosConsumidos =
    corteM !== null ? Number((usadas * corteM).toFixed(2)) : null;

  const metrosSobraEsperada =
    metrosEntrada !== null && metrosConsumidos !== null
      ? Number(Math.max(0, metrosEntrada - metrosConsumidos).toFixed(2))
      : null;

  let pesoSobraEsperadaKg: number | null = null;
  if (pesoEntrada !== null) {
    if (metrosEntrada !== null && metrosSobraEsperada !== null) {
      const pesoLinearKgPorM = pesoEntrada / metrosEntrada;
      pesoSobraEsperadaKg = Number((metrosSobraEsperada * pesoLinearKgPorM).toFixed(2));
    } else if (input.pesoUnitarioG && input.pesoUnitarioG > 0) {
      const consumidoTeoKg = (usadas * input.pesoUnitarioG) / 1000;
      pesoSobraEsperadaKg = Number(Math.max(0, pesoEntrada - consumidoTeoKg).toFixed(2));
    }
  }

  const deveConsiderarSobra = Boolean(input.teveSobra);
  const devolucaoInformada =
    deveConsiderarSobra &&
    input.pesoRealDevolucaoKg !== null &&
    input.pesoRealDevolucaoKg !== undefined &&
    Number.isFinite(input.pesoRealDevolucaoKg) &&
    input.pesoRealDevolucaoKg >= 0
      ? Number(Number(input.pesoRealDevolucaoKg).toFixed(2))
      : null;

  const pesoRealConsumidoKg =
    pesoEntrada !== null
      ? deveConsiderarSobra
        ? devolucaoInformada !== null
          ? Number(Math.max(0, pesoEntrada - devolucaoInformada).toFixed(2))
          : pesoSobraEsperadaKg !== null
          ? Number(Math.max(0, pesoEntrada - pesoSobraEsperadaKg).toFixed(2))
          : pesoEntrada
        : Number(pesoEntrada.toFixed(2))
      : null;

  const pesoRealLiquidoPecasKg =
    pesoRealConsumidoKg !== null
      ? Number(Math.max(0, pesoRealConsumidoKg - (pesoTeoricoResiduoKg ?? 0)).toFixed(2))
      : null;

  const diferencaPesoKg =
    pesoTeoricoTotalKg !== null && pesoRealConsumidoKg !== null
      ? Number((pesoTeoricoTotalKg - pesoRealConsumidoKg).toFixed(2))
      : null;

  let erroPesoBobinaKg: number | null = null;
  let erroPesoBobinaPct: number | null = null;

  if (pesoEntrada !== null && pesoEntrada > 0) {
    if (deveConsiderarSobra) {
      if (devolucaoInformada !== null && pesoSobraEsperadaKg !== null) {
        erroPesoBobinaKg = Number((devolucaoInformada - pesoSobraEsperadaKg).toFixed(2));
        erroPesoBobinaPct = Number(((erroPesoBobinaKg / pesoEntrada) * 100).toFixed(2));
      } else if (diferencaPesoKg !== null) {
        erroPesoBobinaKg = diferencaPesoKg;
        erroPesoBobinaPct = Number(((diferencaPesoKg / pesoEntrada) * 100).toFixed(2));
      }
    } else if (diferencaPesoKg !== null) {
      erroPesoBobinaKg = diferencaPesoKg;
      erroPesoBobinaPct = Number(((diferencaPesoKg / pesoEntrada) * 100).toFixed(2));
    }
  }

  return {
    capacidadePecasBobina,
    metrosConsumidos,
    metrosSobraEsperada,
    pesoSobraEsperadaKg,
    teveSobra: deveConsiderarSobra,
    pesoRealDevolucaoKg: deveConsiderarSobra ? devolucaoInformada : 0,
    pesoRealConsumidoKg,
    pesoTeoricoBoasKg,
    pesoTeoricoResiduoKg,
    pesoTeoricoTotalKg,
    pesoRealLiquidoPecasKg,
    diferencaPesoKg,
    erroPesoBobinaKg,
    erroPesoBobinaPct,
  };
}

export interface ClosedLoopMassInput {
  cuts: Array<{
    pesoRealBobinaKg: number | null;
    pesoRealDevolucaoKg?: number | null;
    pesoRealConsumidoKg?: number | null;
    pesoTeoricoBoasKg: number | null;
    pesoTeoricoResiduoKg: number | null;
    pesoTeoricoTotalKg: number | null;
  }>;
  pesoRealPaletesKg?: number | null;
}

export interface ClosedLoopMassResult {
  pesoEntradaBrutoDwKg: number;
  pesoDevolucoesKg: number;
  pesoConsumidoDwKg: number;
  pesoResiduosKg: number;
  pesoLiquidoBobinasKg: number;
  pesoTeoricoBoasKg: number;
  pesoTeoricoTotalKg: number;
  pesoRealPaletesKg: number | null;
  temPaletePesado: boolean;
  temDwConsumido: boolean;
  erroFinalKg: number | null;
  erroFinalPct: number | null;
  foraDaMargem5: boolean;
  modoComparacao: "balanca_vs_dw" | "teorico_vs_dw" | "balanca_vs_teorico" | "sem_base";
}

/**
 * Consolida o balanco fisico fechado de uma OP ou do turno inteiro:
 * (Entrada Real DW - Devolucoes) - Residuo = Peso Liquido Esperado vs Balanca Paletes.
 */
export function computeClosedLoopMassBalance(
  input: ClosedLoopMassInput
): ClosedLoopMassResult {
  let pesoEntradaBrutoDwKg = 0;
  let pesoDevolucoesKg = 0;
  let pesoConsumidoDwKg = 0;
  let pesoResiduosKg = 0;
  let pesoTeoricoBoasKg = 0;
  let pesoTeoricoTotalKg = 0;
  let dwMatchedTeoBoasKg = 0;
  let dwMatchedResiduosKg = 0;

  for (const c of input.cuts) {
    if (c.pesoRealBobinaKg && c.pesoRealBobinaKg > 0) {
      pesoEntradaBrutoDwKg += c.pesoRealBobinaKg;
    }
    if (c.pesoRealDevolucaoKg && c.pesoRealDevolucaoKg > 0) {
      pesoDevolucoesKg += c.pesoRealDevolucaoKg;
    }
    const consumido =
      c.pesoRealConsumidoKg !== null && c.pesoRealConsumidoKg !== undefined
        ? c.pesoRealConsumidoKg
        : c.pesoRealBobinaKg ?? 0;
    if (consumido > 0) {
      pesoConsumidoDwKg += consumido;
      dwMatchedTeoBoasKg += c.pesoTeoricoBoasKg ?? 0;
      dwMatchedResiduosKg += c.pesoTeoricoResiduoKg ?? 0;
    }
    pesoResiduosKg += c.pesoTeoricoResiduoKg ?? 0;
    pesoTeoricoBoasKg += c.pesoTeoricoBoasKg ?? 0;
    pesoTeoricoTotalKg += c.pesoTeoricoTotalKg ?? 0;
  }

  pesoEntradaBrutoDwKg = Number(pesoEntradaBrutoDwKg.toFixed(2));
  pesoDevolucoesKg = Number(pesoDevolucoesKg.toFixed(2));
  pesoConsumidoDwKg = Number(pesoConsumidoDwKg.toFixed(2));
  pesoResiduosKg = Number(pesoResiduosKg.toFixed(2));
  pesoTeoricoBoasKg = Number(pesoTeoricoBoasKg.toFixed(2));
  pesoTeoricoTotalKg = Number(pesoTeoricoTotalKg.toFixed(2));

  const temDwConsumido = pesoConsumidoDwKg > 0;
  const pesoLiquidoBobinasKg = temDwConsumido
    ? Number(Math.max(0, pesoConsumidoDwKg - pesoResiduosKg).toFixed(2))
    : 0;
  const dwLiquidoParaComparacaoTeoKg = temDwConsumido
    ? Number(Math.max(0, pesoConsumidoDwKg - dwMatchedResiduosKg).toFixed(2))
    : 0;

  const pesoRealPaletesKg =
    input.pesoRealPaletesKg !== null &&
    input.pesoRealPaletesKg !== undefined &&
    input.pesoRealPaletesKg > 0
      ? Number(Number(input.pesoRealPaletesKg).toFixed(2))
      : null;

  const temPaletePesado = pesoRealPaletesKg !== null;

  let erroFinalKg: number | null = null;
  let erroFinalPct: number | null = null;
  let modoComparacao: ClosedLoopMassResult["modoComparacao"] = "sem_base";

  if (temPaletePesado && temDwConsumido && pesoLiquidoBobinasKg > 0) {
    erroFinalKg = Number((pesoRealPaletesKg - pesoLiquidoBobinasKg).toFixed(2));
    erroFinalPct = Number(((erroFinalKg / pesoLiquidoBobinasKg) * 100).toFixed(2));
    modoComparacao = "balanca_vs_dw";
  } else if (temDwConsumido) {
    const baseKg =
      dwLiquidoParaComparacaoTeoKg > 0 ? dwLiquidoParaComparacaoTeoKg : pesoConsumidoDwKg;
    erroFinalKg = Number((dwMatchedTeoBoasKg - dwLiquidoParaComparacaoTeoKg).toFixed(2));
    erroFinalPct =
      baseKg > 0 ? Number(((erroFinalKg / baseKg) * 100).toFixed(2)) : null;
    modoComparacao = "teorico_vs_dw";
  } else if (temPaletePesado && pesoTeoricoBoasKg > 0) {
    erroFinalKg = Number((pesoRealPaletesKg - pesoTeoricoBoasKg).toFixed(2));
    erroFinalPct = Number(((erroFinalKg / pesoTeoricoBoasKg) * 100).toFixed(2));
    modoComparacao = "balanca_vs_teorico";
  }

  const foraDaMargem5 = erroFinalPct !== null && Math.abs(erroFinalPct) > 5;

  return {
    pesoEntradaBrutoDwKg,
    pesoDevolucoesKg,
    pesoConsumidoDwKg,
    pesoResiduosKg,
    pesoLiquidoBobinasKg,
    pesoTeoricoBoasKg,
    pesoTeoricoTotalKg,
    pesoRealPaletesKg,
    temPaletePesado,
    temDwConsumido,
    erroFinalKg,
    erroFinalPct,
    foraDaMargem5,
    modoComparacao,
  };
}

function parseBrNumber(raw: string): number | null {
  const normalized = raw.trim().replace(",", ".");
  const n = Number(normalized);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Extrai dimensoes e gramatura de strings padrao FGR 095 como:
 * - "CRT.TEC.TUB.CV.BR.CREF.CSF.396X212CM.220GR" -> comp=212, larg=396 (ou perimetro tubular 396cm, altura corte 212cm)
 * - "CRT.PATC.PLA.LM.BR.32,5X27,5CM.170GR"
 * - "CRT.CAPA.TUB.LM.BR.090X155CM.51,8GR"
 */
export function parseComponenteSpecs(
  componenteRaw: string,
  tecidoDescricao?: string | null
): ParsedComponenteSpecs {
  const warnings: string[] = [];
  const raw = (componenteRaw || "").toUpperCase().trim();
  const tecidoUp = (tecidoDescricao || "").toUpperCase().trim();

  // Isola a parte antes de modificadores como "+FORRO" se existir
  const mainPart = raw.split("+")[0] || raw;

  // Identifica TUBULAR vs PLANO
  let tipoTecido: TecidoTipo | null = null;
  if (mainPart.includes(".TUB.") || tecidoUp.includes("TUB")) {
    tipoTecido = "TUBULAR";
  } else if (mainPart.includes(".PLA.") || tecidoUp.includes("PLANO")) {
    tipoTecido = "PLANO";
  }

  // Regex para dimensoes no formato 396X212CM ou 32,5X27,5CM
  const dimMatch = mainPart.match(/(\d+(?:[.,]\d+)?)\s*X\s*(\d+(?:[.,]\d+)?)\s*CM/i);
  let primeiroNum: number | null = null;
  let segundoNum: number | null = null;

  if (dimMatch) {
    primeiroNum = parseBrNumber(dimMatch[1]);
    segundoNum = parseBrNumber(dimMatch[2]);
  } else if (mainPart) {
    // Fallback sem sufixo CM explicito (ex: 360X149)
    const fallbackDim = mainPart.match(/\.(\d+(?:[.,]\d+)?)X(\d+(?:[.,]\d+)?)(?:\.|$)/);
    if (fallbackDim) {
      primeiroNum = parseBrNumber(fallbackDim[1]);
      segundoNum = parseBrNumber(fallbackDim[2]);
    } else {
      warnings.push("Dimensoes AxB CM nao encontradas no componente");
    }
  }

  // No padrao Rafitec CRT.TEC.TUB.<PERIMETRO/LARGURA>X<ALTURA/COMPRIMENTO>CM.<GRAMATURA>GR:
  // Ex: 396X212CM = largura plana/perimetro do tecido 396cm (tecido tubular) e comprimento do corte 212cm
  const larguraCm = primeiroNum;
  const comprimentoCm = segundoNum;

  // Extrai gramatura (ex: 160GR, 220GR, 51,8GR)
  let gramaturaGm2: number | null = null;
  const grMatch = mainPart.match(/(\d+(?:[.,]\d+)?)\s*GR\b/i);
  if (grMatch) {
    gramaturaGm2 = parseBrNumber(grMatch[1]);
  } else {
    const tecidoGrMatch = tecidoUp.match(/X\s*(\d+(?:[.,]\d+)?)\s*GR\b/i);
    if (tecidoGrMatch) {
      gramaturaGm2 = parseBrNumber(tecidoGrMatch[1]);
    } else if (mainPart) {
      warnings.push("Gramatura (GR) nao identificada no componente");
    }
  }

  // Validacao cruzada basica com a coluna Tecido (largura / gramatura)
  if (tecidoUp && larguraCm !== null) {
    const tecDimMatch = tecidoUp.match(/(\d+(?:[.,]\d+)?)\s*X\s*(\d+(?:[.,]\d+)?)\s*GR/i);
    if (tecDimMatch) {
      const tecLarg = parseBrNumber(tecDimMatch[1]);
      const tecGram = parseBrNumber(tecDimMatch[2]);
      if (tecLarg !== null && Math.abs(tecLarg - larguraCm) > 25) {
        warnings.push(
          `Largura do componente (${larguraCm}cm) diverge do tecido (${tecLarg}cm)`
        );
      }
      if (tecGram !== null && gramaturaGm2 !== null && Math.abs(tecGram - gramaturaGm2) > 10) {
        warnings.push(
          `Gramatura do componente (${gramaturaGm2}g) diverge do tecido (${tecGram}g)`
        );
      }
    }
  }

  const pesoTeoricoUnitarioG = computeTheoreticalUnitWeightG(
    larguraCm,
    comprimentoCm,
    gramaturaGm2
  );

  return {
    comprimentoCm,
    larguraCm,
    gramaturaGm2,
    tipoTecido,
    pesoTeoricoUnitarioG,
    warnings,
  };
}
