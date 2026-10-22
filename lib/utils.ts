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
