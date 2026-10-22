import { z } from "zod";

export const wasteRecordSchema = z.object({
  machineId: z.string().min(1, "A seleção da máquina é obrigatória"),
  wasteType: z.enum(["falha_tecelagem", "falha_corte", "emenda"]),
  quantity: z
    .number()
    .int("A quantidade de peças deve ser um número inteiro")
    .positive("A quantidade deve ser maior que zero")
    .max(10000, "Limite máximo de 10.000 peças por lançamento"),
  bobinaNumero: z
    .string()
    .trim()
    .min(1, "O número da bobina é obrigatório para registrar resíduos")
    .regex(
      /^1000\d{8}$/,
      "O código da bobina deve começar com 1000 e conter exatamente 12 números"
    ),
  notes: z
    .string()
    .max(500, "Observações não podem exceder 500 caracteres")
    .optional()
    .nullable(),
  loggedAt: z.string().optional(),
});

export type WasteRecordInput = {
  machineId: string;
  wasteType: "falha_tecelagem" | "falha_corte" | "emenda";
  quantity: number;
  bobinaNumero: string;
  notes?: string | null;
  loggedAt?: string;
};
