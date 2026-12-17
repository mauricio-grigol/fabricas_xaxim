import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Resultado da validação Poka-Yoke do código de bobina.
 */
export interface BobinaValidationResult {
  isValid: boolean;
  cleanFilteredCode: string;
  errorMessage?: string;
  errorCode?: "EMPTY" | "NON_NUMERIC" | "NOT_START_WITH_1000" | "TOO_SHORT" | "TOO_LONG";
}

/**
 * Poka-Yoke: Valida a leitura bruta da etiqueta de código de barras.
 * A etiqueta padrão contém exatamente 13 números:
 * - Prefixo obrigatório: "1000" (4 dígitos)
 * - Identificador da bobina: 8 dígitos subsequentes
 * - Dígito verificador final: 1 dígito descartado pelo filtro
 * 
 * Regras estritas:
 * 1. Deve conter apenas dígitos numéricos (0-9).
 * 2. Deve iniciar obrigatoriamente com "1000".
 * 3. Deve conter exatamente 13 dígitos na leitura bruta (nem mais, nem menos).
 * 
 * Se válida, descarta o último dígito verificador e retorna o código com exatamente 12 dígitos.
 */
export function validateAndFilterBobinaRaw(rawInput: string): BobinaValidationResult {
  const clean = rawInput.trim();

  if (!clean) {
    return {
      isValid: false,
      cleanFilteredCode: "",
      errorMessage: "O código da bobina não pode ficar em branco.",
      errorCode: "EMPTY",
    };
  }

  if (!/^\d+$/.test(clean)) {
    return {
      isValid: false,
      cleanFilteredCode: clean,
      errorMessage: "Leitura errada: a etiqueta deve conter apenas números.",
      errorCode: "NON_NUMERIC",
    };
  }

  if (!clean.startsWith("1000")) {
    return {
      isValid: false,
      cleanFilteredCode: clean,
      errorMessage: "Leitura errada: o código da bobina deve começar por 1000.",
      errorCode: "NOT_START_WITH_1000",
    };
  }

  if (clean.length < 13) {
    return {
      isValid: false,
      cleanFilteredCode: clean,
      errorMessage: `Leitura errada: código incompleto. A etiqueta deve conter exatamente 13 números (captados ${clean.length}).`,
      errorCode: "TOO_SHORT",
    };
  }

  if (clean.length > 13) {
    return {
      isValid: false,
      cleanFilteredCode: clean,
      errorMessage: `Leitura errada: código com números a mais. A etiqueta deve conter exatamente 13 números (captados ${clean.length}).`,
      errorCode: "TOO_LONG",
    };
  }

  // Descarta o último dígito verificador (13 -> 12 dígitos)
  const filtered = clean.slice(0, 12);
  return {
    isValid: true,
    cleanFilteredCode: filtered,
  };
}

/**
 * Poka-Yoke: Valida o código já filtrado ou digitado diretamente na tela de correção.
 * O código aceito no sistema tem exatamente 12 dígitos numéricos iniciando por "1000".
 */
export function validateBobinaCode(code: string): BobinaValidationResult {
  const clean = code.trim();

  if (!clean) {
    return {
      isValid: false,
      cleanFilteredCode: "",
      errorMessage: "O código da bobina não pode ficar em branco.",
      errorCode: "EMPTY",
    };
  }

  if (!/^\d+$/.test(clean)) {
    return {
      isValid: false,
      cleanFilteredCode: clean,
      errorMessage: "O código da bobina deve conter apenas números.",
      errorCode: "NON_NUMERIC",
    };
  }

  if (!clean.startsWith("1000")) {
    return {
      isValid: false,
      cleanFilteredCode: clean,
      errorMessage: "Código inválido: a bobina deve começar obrigatoriamente por 1000.",
      errorCode: "NOT_START_WITH_1000",
    };
  }

  if (clean.length < 12) {
    return {
      isValid: false,
      cleanFilteredCode: clean,
      errorMessage: `Código incompleto: a bobina deve conter exatamente 12 números (digitados ${clean.length}).`,
      errorCode: "TOO_SHORT",
    };
  }

  if (clean.length > 12) {
    return {
      isValid: false,
      cleanFilteredCode: clean,
      errorMessage: `Código com números a mais: a bobina deve conter exatamente 12 números (digitados ${clean.length}).`,
      errorCode: "TOO_LONG",
    };
  }

  return {
    isValid: true,
    cleanFilteredCode: clean,
  };
}

/**
 * Filtra o código da bobina deixando de fora o último número registrado (dígito verificador da etiqueta).
 * Mantido para compatibilidade utilitária geral.
 */
export function filterBobinaCode(rawCode: string): string {
  const trimmed = rawCode.trim();
  if (trimmed.length > 1) {
    return trimmed.slice(0, -1);
  }
  return trimmed;
}

/**
 * Normaliza e aplica o filtro Poka-Yoke na digitação manual da bobina:
 * - Se o usuário digitar ou colar 13 dígitos começando por 1000 (etiqueta física bruta com 13 dígitos),
 *   descarta automaticamente o 13º número verificador e retorna os 12 dígitos operacionais padrão.
 * - Se o usuário digitar 12 dígitos começando por 1000, preserva os 12 dígitos.
 * - Remove espaços e caracteres não numéricos indesejados.
 */
export function normalizeManualBobinaInput(input: string): {
  normalized: string;
  wasAutoTrimmed: boolean;
  isValid12: boolean;
  isValid13Raw: boolean;
} {
  const clean = input.trim();
  const digitsOnly = clean.replace(/\D/g, "");

  if (digitsOnly.length === 13 && digitsOnly.startsWith("1000")) {
    return {
      normalized: digitsOnly.slice(0, 12),
      wasAutoTrimmed: true,
      isValid12: true,
      isValid13Raw: true,
    };
  }

  if (digitsOnly.length === 12 && digitsOnly.startsWith("1000")) {
    return {
      normalized: digitsOnly,
      wasAutoTrimmed: false,
      isValid12: true,
      isValid13Raw: false,
    };
  }

  return {
    normalized: clean,
    wasAutoTrimmed: false,
    isValid12: false,
    isValid13Raw: false,
  };
}

/**
 * Retorna true se a data informada pertencer estritamente ao dia de "Hoje":
 * Da meia-noite (00:00:00.000) até 23:59:59.999 no horário local.
 * Previne desvios causados por conversoes UTC do toISOString().
 */
export function isToday(dateInput: string | Date, referenceDate: Date = new Date()): boolean {
  if (!dateInput) return false;
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (isNaN(d.getTime())) return false;

  const startOfToday = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    0, 0, 0, 0
  ).getTime();

  const endOfToday = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    23, 59, 59, 999
  ).getTime();

  const time = d.getTime();
  return time >= startOfToday && time <= endOfToday;
}

/**
 * Retorna true se a data informada pertencer ao mês corrente no horário local:
 * Do primeiro dia do mês às 00:00:00 até o último dia às 23:59:59.
 */
export function isCurrentMonth(dateInput: string | Date, referenceDate: Date = new Date()): boolean {
  if (!dateInput) return false;
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (isNaN(d.getTime())) return false;

  return (
    d.getFullYear() === referenceDate.getFullYear() &&
    d.getMonth() === referenceDate.getMonth()
  );
}

/**
 * Retorna a chave de data local no formato YYYY-MM-DD.
 * Não utiliza toISOString(), prevenindo desvios de fuso horário.
 */
export function getLocalDateKey(dateInput: string | Date): string {
  if (!dateInput) return "";
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (isNaN(d.getTime())) return "";

  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Verifica se dois timestamps pertencem exatamente ao mesmo dia local (00:00 a 23:59).
 */
export function isSameDay(dateA: string | Date, dateB: string | Date): boolean {
  return getLocalDateKey(dateA) === getLocalDateKey(dateB);
}

export type ShiftId = "T1" | "T2" | "EXT";

export interface ShiftInfo {
  id: ShiftId;
  name: string;
  code: string;
  range: string;
  isTurno1: boolean;
  isTurno2: boolean;
}

/**
 * Identifica o turno operacional com base no horário local da fábrica:
 * - Turno 1: 05:00 às 14:48
 * - Turno 2: 14:49 às 00:16
 * - Fora de Turno: 00:17 às 04:59
 */
export function getShiftInfo(dateInput: string | Date): ShiftInfo {
  if (!dateInput) {
    return {
      id: "EXT",
      name: "Fora de Turno",
      code: "EXT",
      range: "00:17 - 04:59",
      isTurno1: false,
      isTurno2: false,
    };
  }

  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (isNaN(d.getTime())) {
    return {
      id: "EXT",
      name: "Indefinido",
      code: "EXT",
      range: "--:--",
      isTurno1: false,
      isTurno2: false,
    };
  }

  const hours = d.getHours();
  const minutes = d.getMinutes();
  const totalMinutes = hours * 60 + minutes;

  // Turno 1: 05:00 (300 min) ate 14:48 (888 min)
  if (totalMinutes >= 300 && totalMinutes <= 888) {
    return {
      id: "T1",
      name: "Turno 1",
      code: "T1",
      range: "05:00 - 14:48",
      isTurno1: true,
      isTurno2: false,
    };
  }

  // Turno 2: 14:49 (889 min) ate 23:59 (1439 min) OU 00:00 (0 min) ate 00:16 (16 min)
  if (totalMinutes >= 889 || totalMinutes <= 16) {
    return {
      id: "T2",
      name: "Turno 2",
      code: "T2",
      range: "14:49 - 00:16",
      isTurno1: false,
      isTurno2: true,
    };
  }

  // Intervalo restante: 00:17 ate 04:59
  return {
    id: "EXT",
    name: "Fora de Turno",
    code: "EXT",
    range: "00:17 - 04:59",
    isTurno1: false,
    isTurno2: false,
  };
}

/**
 * Retorna o turno operacional em andamento no momento atual.
 */
export function getCurrentShift(): ShiftInfo {
  return getShiftInfo(new Date());
}

/**
 * Formata um timestamp em horário exato HH:MM:SS no horário local.
 */
export function formatTimeExact(dateInput: string | Date): string {
  if (!dateInput) return "--:--:--";
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (isNaN(d.getTime())) return "--:--:--";
  const h = String(d.getHours()).padStart(2, "0");
  const m = String(d.getMinutes()).padStart(2, "0");
  const s = String(d.getSeconds()).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

/**
 * Formata um timestamp em data exata DD/MM/YYYY no horário local.
 */
export function formatDateExact(dateInput: string | Date): string {
  if (!dateInput) return "--/--/----";
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (isNaN(d.getTime())) return "--/--/----";
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Formata a diferença de tempo relativa humanizada (ex: "Agora mesmo", "Há 45s", "Há 3 min", "Há 2h").
 */
export function formatRelativeTime(dateInput: string | Date, now: Date = new Date()): string {
  if (!dateInput) return "";
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (isNaN(d.getTime())) return "";

  const diffSec = Math.max(0, Math.floor((now.getTime() - d.getTime()) / 1000));
  if (diffSec < 10) return "Agora mesmo";
  if (diffSec < 60) return `Há ${diffSec}s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Há ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Há ${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  return `Há ${diffDays}d`;
}

/**
 * Valida se uma string representa uma data calendario valida no formato ISO YYYY-MM-DD.
 */
export function isValidIsoDate(value?: string | null): value is string {
  if (!value) return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(year, month - 1, day);
  return (
    probe.getFullYear() === year &&
    probe.getMonth() === month - 1 &&
    probe.getDate() === day
  );
}

/**
 * Formata uma data ISO YYYY-MM-DD para DD/MM/YYYY (ou DD/MM se short = true) sem desvio de fuso UTC.
 */
export function formatIsoDatePtBr(isoDate?: string | null, short = false): string {
  if (!isoDate) return short ? "--/--" : "--/--/----";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  return short ? `${match[3]}/${match[2]}` : `${match[3]}/${match[2]}/${match[1]}`;
}

/**
 * Soma ou subtrai dias em uma data ISO local YYYY-MM-DD.
 */
export function addDaysIsoDate(isoDate: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  const base = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date();
  base.setDate(base.getDate() + days);
  return getLocalDateKey(base);
}

/**
 * Tenta detectar uma data de programacao no nome do arquivo Excel (ex: "... -13.11.xlsx" ou "... 2026-11-16.xlsx").
 */
export function detectProgramDateFromFileName(
  fileName: string,
  referenceDate: Date = new Date()
): string | null {
  if (!fileName) return null;
  const isoMatch = /(?:^|[^\d])(\d{4})[-_](\d{2})[-_](\d{2})(?=[^\d]|$)/.exec(fileName);
  if (isoMatch) {
    const candidate = `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
    if (isValidIsoDate(candidate)) return candidate;
  }

  const fullBrMatch = /(?:^|[^\d])(\d{2})[.\-_](\d{2})[.\-_](\d{2,4})(?=[^\d]|$)/.exec(fileName);
  if (fullBrMatch) {
    const dd = fullBrMatch[1];
    const mm = fullBrMatch[2];
    const rawY = fullBrMatch[3];
    const yyyy = rawY.length === 2 ? `20${rawY}` : rawY;
    const candidate = `${yyyy}-${mm}-${dd}`;
    if (isValidIsoDate(candidate)) return candidate;
  }

  const shortMatch = /(?:^|[\s_-])(\d{1,2})[./](\d{1,2})(?=\.xlsx|\s|$)/i.exec(fileName);
  if (shortMatch) {
    const dd = shortMatch[1].padStart(2, "0");
    const mm = shortMatch[2].padStart(2, "0");
    const candidate = `${referenceDate.getFullYear()}-${mm}-${dd}`;
    if (isValidIsoDate(candidate)) return candidate;
  }

  return null;
}
