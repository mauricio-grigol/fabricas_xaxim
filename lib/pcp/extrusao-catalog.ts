import {
  ExtrusaoSafetySection,
  ExtrusaoStopCategory,
  ExtrusaoStopReasonSpec,
  ExtrusoraId,
  ExtrusoraMachineSpec,
} from "@/types/extrusao";

export const EXTRUSORAS_CATALOG: ExtrusoraMachineSpec[] = [
  {
    id: "ext-01",
    numero: 1,
    code: "EXT-01",
    label: "Extrusora 01",
    shortLabel: "EXT 1",
    bayZMeters: -21,
    accentHex: "#f97316",
  },
  {
    id: "ext-02",
    numero: 2,
    code: "EXT-02",
    label: "Extrusora 02",
    shortLabel: "EXT 2",
    bayZMeters: -15,
    accentHex: "#fb923c",
  },
  {
    id: "ext-03",
    numero: 3,
    code: "EXT-03",
    label: "Extrusora 03",
    shortLabel: "EXT 3",
    bayZMeters: -9,
    accentHex: "#ea580c",
  },
  {
    id: "ext-04",
    numero: 4,
    code: "EXT-04",
    label: "Extrusora 04",
    shortLabel: "EXT 4",
    bayZMeters: -3,
    accentHex: "#f59e0b",
  },
  {
    id: "ext-05",
    numero: 5,
    code: "EXT-05",
    label: "Extrusora 05",
    shortLabel: "EXT 5",
    bayZMeters: 3,
    accentHex: "#d97706",
  },
  {
    id: "ext-06",
    numero: 6,
    code: "EXT-06",
    label: "Extrusora 06",
    shortLabel: "EXT 6",
    bayZMeters: 9,
    accentHex: "#f97316",
  },
  {
    id: "ext-07",
    numero: 7,
    code: "EXT-07",
    label: "Extrusora 07",
    shortLabel: "EXT 7",
    bayZMeters: 15,
    accentHex: "#ea580c",
  },
  {
    id: "ext-08",
    numero: 8,
    code: "EXT-08",
    label: "Extrusora 08",
    shortLabel: "EXT 8",
    bayZMeters: 21,
    accentHex: "#c2410c",
  },
];

export function resolveExtrusoraSpec(
  raw?: string | number | null
): ExtrusoraMachineSpec {
  if (raw === null || raw === undefined) return EXTRUSORAS_CATALOG[0];
  const s = String(raw).trim().toLowerCase();
  const byExact = EXTRUSORAS_CATALOG.find(
    (m) => m.id === s || m.code.toLowerCase() === s || String(m.numero) === s
  );
  if (byExact) return byExact;
  const digitsMatch = s.match(/(\d+)/);
  if (digitsMatch) {
    const n = Number(digitsMatch[1]);
    const found = EXTRUSORAS_CATALOG.find((m) => m.numero === n);
    if (found) return found;
  }
  return EXTRUSORAS_CATALOG[0];
}

export function resolveExtrusoraId(raw?: string | number | null): ExtrusoraId {
  return resolveExtrusoraSpec(raw).id;
}

export const EXTRUSAO_CATEGORY_META: Record<
  ExtrusaoStopCategory,
  { label: string; pillClass: string; barColor: string }
> = {
  manutencao: {
    label: "Manutenção",
    pillClass: "bg-rose-50 text-rose-900 border-rose-300",
    barColor: "#e11d48",
  },
  processo: {
    label: "Processo",
    pillClass: "bg-indigo-50 text-indigo-900 border-indigo-300",
    barColor: "#4f46e5",
  },
  setup: {
    label: "Set-up",
    pillClass: "bg-sky-50 text-sky-900 border-sky-300",
    barColor: "#0284c7",
  },
  material: {
    label: "Matéria-Prima",
    pillClass: "bg-amber-50 text-amber-900 border-amber-300",
    barColor: "#d97706",
  },
  energia: {
    label: "Energia",
    pillClass: "bg-purple-50 text-purple-900 border-purple-300",
    barColor: "#7c3aed",
  },
  operacional: {
    label: "Operacional",
    pillClass: "bg-orange-50 text-orange-900 border-orange-300",
    barColor: "#ea580c",
  },
};

/**
 * Motivos oficiais de parada das extrusoras (conforme tabela DESCRICAO da planta).
 */
export const EXTRUSAO_STOP_REASONS: ExtrusaoStopReasonSpec[] = [
  {
    id: "problema_mecanico",
    code: 1,
    label: "Problema Mecânico",
    category: "manutencao",
    categoryLabel: "Manutenção",
  },
  {
    id: "problema_eletrico",
    code: 2,
    label: "Problema Elétrico",
    category: "manutencao",
    categoryLabel: "Manutenção",
  },
  {
    id: "falta_material",
    code: 3,
    label: "Falta de Material/Falta de Matéria-prima",
    category: "material",
    categoryLabel: "Matéria-Prima",
  },
  {
    id: "setup_pre_aquecimento",
    code: 4,
    label: "Set-up – (Pré aquecimento)",
    category: "setup",
    categoryLabel: "Set-up",
  },
  {
    id: "falta_energia",
    code: 5,
    label: "Falta de Energia",
    category: "energia",
    categoryLabel: "Energia",
  },
  {
    id: "problema_material",
    code: 6,
    label: "Problema no Material",
    category: "material",
    categoryLabel: "Matéria-Prima",
  },
  {
    id: "manutencao_preventiva",
    code: 7,
    label: "Manutenção Preventiva",
    category: "manutencao",
    categoryLabel: "Manutenção",
  },
  {
    id: "problema_operacional",
    code: 8,
    label: "Problema Operacional",
    category: "operacional",
    categoryLabel: "Operacional",
  },
  {
    id: "virada_corte",
    code: 9,
    label: "Virada de corte",
    category: "processo",
    categoryLabel: "Processo",
  },
  {
    id: "limpeza_matriz",
    code: 10,
    label: "Limpeza da matriz",
    category: "processo",
    categoryLabel: "Processo",
  },
  {
    id: "perda_passagem",
    code: 11,
    label: "Perda de passagem",
    category: "processo",
    categoryLabel: "Processo",
  },
  {
    id: "troca_tela",
    code: 12,
    label: "Troca de Tela",
    category: "processo",
    categoryLabel: "Processo",
  },
  {
    id: "setup_troca_calco",
    code: 13,
    label: "Set-up/troca de calço",
    category: "setup",
    categoryLabel: "Set-up",
  },
  {
    id: "setup_sacaria_bag",
    code: 14,
    label: "Set-up / (Sacaria-Bag) - (Bag-Sacaria)",
    category: "setup",
    categoryLabel: "Set-up",
  },
  {
    id: "setup_colorido_branco",
    code: 15,
    label: "Set-up / (Colorido-Branco) - (Branco-Colorido)",
    category: "setup",
    categoryLabel: "Set-up",
  },
  {
    id: "aquecimento_painel_eletrico",
    code: 16,
    label: "Aquecimento Painel Elétrico",
    category: "manutencao",
    categoryLabel: "Manutenção",
  },
  {
    id: "puxar_tela_dobrada",
    code: 17,
    label: "Puxar Tela (Dobrada)",
    category: "processo",
    categoryLabel: "Processo",
  },
  {
    id: "puxar_tela_pressao_alta",
    code: 18,
    label: "Puxar Tela (Pressão Alta)",
    category: "processo",
    categoryLabel: "Processo",
  },
];

export function getExtrusaoReasonById(
  reasonId: string
): ExtrusaoStopReasonSpec | undefined {
  return EXTRUSAO_STOP_REASONS.find((r) => r.id === reasonId);
}

export const EXTRUSAO_SAFETY_SECTIONS: ExtrusaoSafetySection[] = [
  {
    id: "cilindro-matriz",
    station: "Cilindro, Trocador de Tela e Matriz Plana",
    riskLevel: "alto",
    title: "Superfícies Quentes (230 °C a 270 °C) e Massa Fundida sob Pressão",
    hazard:
      "Queimaduras graves por contato na limpeza de lábio da matriz, sangria ou acionamento hidráulico do trocador de tela / puxamento de tela com pressão alta.",
    ppeRequired: [
      "Luva térmica para alta temperatura (Kevlar/aramida)",
      "Protetor facial + óculos de segurança",
      "Avental térmico e mangote",
    ],
    mandatoryProcedure:
      "Jamais posicionar mãos em frente ao trocador de tela ou sob o lábio da matriz sem estabilizar a pressão de massa e usar ferramenta longa de latão/cobre na limpeza.",
  },
  {
    id: "fatiador-godets",
    station: "Fatiador de Lâminas, Torre de Puxamento e Godets 1, 2 e 3",
    riskLevel: "alto",
    title: "Lâminas de Corte e Pontos de Convergência em Rolos Giratórios",
    hazard:
      "Corte profundo na troca/ajuste do pente de lâminas e risco severo de arraste/esmagamento de mãos ao passar fitas entre cilindros em movimento.",
    ppeRequired: [
      "Luva anticorte nível 5 (para troca de lâminas com linha parada)",
      "Sem anéis, relógios, pulseiras ou roupas folgadas",
      "Cabelo preso",
    ],
    mandatoryProcedure:
      "Para passar fitas (perda de passagem) ou virar lâminas, reduzir velocidade ao modo passe/inspeção, usar bastão guia e manter os dedos fora da linha de contato entre rolo e fita.",
  },
  {
    id: "estufa-bobinadeira",
    station: "Estufa de Estiragem e Rack da Bobinadeira",
    riskLevel: "medio",
    title: "Calor Interno na Estufa e Pinçamento nos Fusos das Bobinadeiras",
    hazard:
      "Exposição ao ar quente ao abrir a tampa da estufa e risco de prensamento de dedos ao sacar ou encaixar tubetes nos 84/96 fusos em alta rotação.",
    ppeRequired: [
      "Óculos de proteção e calçado com biqueira",
      "Protetor auricular",
      "Luva vaqueta/nitrílica nas trocas de bobina",
    ],
    mandatoryProcedure:
      "Aguardar exaustão antes de acessar o interior da estufa e acionar o bloqueio individual do fuso antes de retirar bobinas cheias.",
  },
  {
    id: "painel-emergencia",
    station: "Painéis Elétricos, Ciclone e Botões de Emergência",
    riskLevel: "alto",
    title: "Risco Elétrico (NR-10) e Queda de Carga no Abastecimento",
    hazard:
      "Painéis energizados em 380 V (incluindo alertas de aquecimento no painel elétrico) e içamento/posicionamento de Big Bags junto ao carregador a vácuo.",
    ppeRequired: [
      "Uniforme fechado e calçado isolante",
      "Proibido abrir painel elétrico sem eletricista autorizado (NR-10 / LOTO)",
    ],
    mandatoryProcedure:
      "Ao detectar aquecimento no painel, odor de isolante ou falha elétrica, registrar a parada, afastar colaboradores e acionar a Manutenção Elétrica imediatamente.",
  },
];

export const EXTRUSAO_SAFETY_PPE_SUMMARY = [
  "Óculos de Segurança",
  "Protetor Auricular",
  "Calçado de Segurança",
  "Luva Térmica (Matriz/Tela)",
  "Luva Anticorte (Fatiador)",
  "Uniforme Justo / Sem Adornos",
];
