import { WasteRecord } from "@/types/waste";
import { DwBobinaTearRecord } from "@/types/dw";
import { normalizeManualBobinaInput } from "@/lib/utils";

export interface MonthlyPerformance {
  monthKey: string;
  monthLabel: string;
  totalMetros: number;
  totalFalhasTecelagem: number;
  metrosPorFalha: number;
  bobinasCount: number;
  isPeak: boolean;
}

const MONTH_NAMES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

const MONTH_SHORT = [
  "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
  "Jul", "Ago", "Set", "Out", "Nov", "Dez"
];

/**
 * Agrega o desempenho histórico mensal do corte considerando estritamente
 * os dados reais de bobinas com apontamento e correspondência no DW.
 * Meses sem apontamentos ou sem dados válidos são automaticamente omitidos.
 */
export function aggregateWasteByMonth(
  records: WasteRecord[],
  dwMap?: Map<string, DwBobinaTearRecord>
): MonthlyPerformance[] {
  if (!records || records.length === 0) return [];

  // Mapeia bobinas distintas por mês { '2026-10': Set<bobinaNumero> }
  const monthBobinas = new Map<string, Set<string>>();
  // Mapeia falhas de tecelagem por mês
  const monthFalhas = new Map<string, number>();

  // Agrupa os registros
  records.forEach((r) => {
    if (!r.bobinaNumero || !r.loggedAt) return;
    const raw = r.bobinaNumero.trim();
    if (!raw) return;

    const clean = normalizeManualBobinaInput(raw).normalized;
    const dwInfo = dwMap?.get(raw) || (clean ? dwMap?.get(clean) : undefined);

    // Regra mandatória: apenas bobinas com vínculo DW e metragem válida
    if (
      !dwInfo ||
      !dwInfo.codigoTear ||
      typeof dwInfo.metrosBobina !== "number" ||
      dwInfo.metrosBobina <= 0
    ) {
      return;
    }

    const date = new Date(r.loggedAt);
    if (isNaN(date.getTime())) return;

    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

    if (!monthBobinas.has(monthKey)) {
      monthBobinas.set(monthKey, new Set<string>());
      monthFalhas.set(monthKey, 0);
    }

    monthBobinas.get(monthKey)!.add(clean || raw);

    if (r.wasteType === "falha_tecelagem") {
      monthFalhas.set(monthKey, (monthFalhas.get(monthKey) || 0) + r.quantity);
    }
  });

  if (monthBobinas.size === 0) return [];

  // Ordena cronologicamente os meses
  const sortedKeys = Array.from(monthBobinas.keys()).sort();

  const results: MonthlyPerformance[] = sortedKeys.map((key) => {
    const [yearStr, monthStr] = key.split("-");
    const year = parseInt(yearStr, 10);
    const monthIdx = parseInt(monthStr, 10) - 1;
    const monthLabel = `${MONTH_SHORT[monthIdx]}/${year}`;

    const bobinasSet = monthBobinas.get(key)!;
    let totalMetros = 0;

    bobinasSet.forEach((bNum) => {
      const dw = dwMap?.get(bNum);
      if (dw && typeof dw.metrosBobina === "number") {
        totalMetros += dw.metrosBobina;
      }
    });

    const totalFalhas = monthFalhas.get(key) || 0;
    const mpf = totalFalhas > 0 && totalMetros > 0 ? totalMetros / totalFalhas : totalMetros;

    return {
      monthKey: key,
      monthLabel,
      totalMetros: Math.round(totalMetros),
      totalFalhasTecelagem: totalFalhas,
      metrosPorFalha: Math.round(mpf),
      bobinasCount: bobinasSet.size,
      isPeak: false,
    };
  });

  // Identifica os picos (maior e menor índice de metros por falha)
  if (results.length > 0) {
    const maxVal = Math.max(...results.map((r) => r.metrosPorFalha));
    results.forEach((r) => {
      if (r.metrosPorFalha === maxVal && maxVal > 0) {
        r.isPeak = true;
      }
    });
  }

  return results;
}
