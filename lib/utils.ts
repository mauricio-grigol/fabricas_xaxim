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
