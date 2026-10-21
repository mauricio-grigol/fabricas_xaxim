import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Filtra o código da bobina deixando de fora o último número registrado (dígito verificador da etiqueta).
 * Exemplo: "5463109" -> "546310"
 */
export function filterBobinaCode(rawCode: string): string {
  const trimmed = rawCode.trim();
  if (trimmed.length > 1) {
    return trimmed.slice(0, -1);
  }
  return trimmed;
}
