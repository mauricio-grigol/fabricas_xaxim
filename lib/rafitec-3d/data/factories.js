// Dados das 3 fábricas da Rafitec em Xaxim/SC.
//
// Os contornos foram traçados da imagem de satélite do Google Maps (precisão de ~3 m).
// As alturas NÃO aparecem no satélite: são estimativas típicas de galpões industriais.
// Para corrigir, edite `eave` (altura do beiral) e `roof.rise` (quanto a cumeeira sobe acima do beiral).
//
// Cada fábrica tem um referencial próprio (frame): u = ao longo da fachada principal, w = profundidade.
// Os polígonos das partes estão em (u, w), em metros.
//
// Telhados:
//   gable  -> duas águas, repetido em `spans` vãos (cumeeiras paralelas ao eixo `axis`)
//   mono   -> uma água
//   flat   -> laje/telhado embutido com platibanda (`parapet`)
// Portas (doors): part = id da parte, edge = índice da aresta do polígono (0 = do 1º ao 2º vértice),
//   at = distância em metros a partir do início da aresta, type = dock | gate | door | entrance

import { frame, rect, polygonArea, polygonPerimeter, centroid, toLatLon } from './geo.js';

const FR1 = frame([-49.3, -53.1], -26.5);
const FR2 = frame([-82, 147], -19.2);
const FR3 = frame([9.2, 295.9], -28.5);

export const FACTORIES = [
  {
    id: 'F1',
    name: 'Fábrica 01',
    shortName: 'Fábrica 01',
    color: '#19b5a5',
    address: 'Rod. BR-282 (Rod. Ulysses Guimarães) · R. Cândido Negri Filho · Xaxim – SC',
    pin: [-26.9490434, -52.5300896],
    frame: FR1,
    parts: [
      {
        id: 'f1-main', label: 'Galpão principal', poly: rect(0, 0, 126, 95), eave: 9,
        roof: { type: 'gable', axis: 'u', spans: 8, rise: 1.6, skylights: { step: 4.2, width: 1.1, from: 0.2, to: 0.8 }, ridgeVent: true },
        roofColor: '#d9dde0', wallColor: '#eceeef',
      },
      {
        id: 'f1-ne', label: 'Bloco nordeste', poly: rect(126, -3, 168, 30), eave: 9.5,
        roof: { type: 'gable', axis: 'w', spans: 1, rise: 2.0 },
        roofColor: '#9aa3a9', wallColor: '#e3e6e8',
      },
      {
        id: 'f1-se', label: 'Anexo sudeste', poly: rect(126, 30, 152, 70), eave: 7,
        roof: { type: 'mono', axis: 'u', rise: 0.9 },
        roofColor: '#b7bec3', wallColor: '#e3e6e8',
      },
      {
        id: 'f1-sa', label: 'Anexo sul A', poly: rect(2, 95, 45, 135), eave: 6.5,
        roof: { type: 'gable', axis: 'u', spans: 2, rise: 1.1 },
        roofColor: '#a6aeb4', wallColor: '#e3e6e8',
      },
      {
        id: 'f1-sb', label: 'Anexo sul B', poly: rect(45, 95, 105, 122), eave: 7.5,
        roof: { type: 'gable', axis: 'u', spans: 1, rise: 1.2 },
        roofColor: '#f1f2f2', wallColor: '#eceeef',
      },
    ],
    doors: [
      { part: 'f1-main', edge: 0, at: 18, type: 'gate' },
      { part: 'f1-main', edge: 0, at: 40, type: 'door' },
      { part: 'f1-main', edge: 0, at: 64, type: 'gate' },
      { part: 'f1-main', edge: 0, at: 100, type: 'door' },
      { part: 'f1-main', edge: 3, at: 30, type: 'gate' },
      { part: 'f1-main', edge: 2, at: 10, type: 'gate' },
      { part: 'f1-ne', edge: 0, at: 21, type: 'entrance' },
      { part: 'f1-ne', edge: 1, at: 7, type: 'dock' },
      { part: 'f1-ne', edge: 1, at: 13, type: 'dock' },
      { part: 'f1-ne', edge: 1, at: 19, type: 'dock' },
      { part: 'f1-ne', edge: 1, at: 27, type: 'gate' },
      { part: 'f1-se', edge: 1, at: 12, type: 'dock' },
      { part: 'f1-se', edge: 1, at: 18, type: 'dock' },
      { part: 'f1-se', edge: 1, at: 24, type: 'dock' },
      { part: 'f1-se', edge: 1, at: 33, type: 'gate' },
      { part: 'f1-sb', edge: 2, at: 15, type: 'gate' },
      { part: 'f1-sb', edge: 2, at: 35, type: 'gate' },
      { part: 'f1-sa', edge: 2, at: 20, type: 'gate' },
      { part: 'f1-sa', edge: 3, at: 15, type: 'door' },
    ],
    // 8 linhas de extrusão de ráfia lado a lado (informado pela Rafitec), uma em cada vão do telhado.
    // Modelo 3D: projeto "linha-extrusao-rafia-3d" (src/linha).
    //   u0 = início da área ocupada pelas linhas (lado oeste); ws = eixo de cada linha
    //   sentido = 1 → extrusora no lado oeste e bobinadeira no leste; -1 → ao contrário (girada 180°)
    linhas: {
      nome: 'Linha de extrusão de ráfia',
      part: 'f1-main',
      setor: 'extrusao',
      u0: 87,
      ws: [5.9, 17.8, 29.7, 41.6, 53.4, 65.3, 77.2, 89.1],
      sentido: -1,
    },
    // Setores do galpão (cards ao entrar). area = retângulo [u0, w0, u1, w1] no referencial da fábrica.
    // vista = de onde a câmera olha: de [u, w, altura] → alvo [u, w, altura]
    setores: [
      {
        id: 'extrusao', nome: 'Extrusão', cor: '#f97316', area: [82, 1.5, 120, 93.5],
        info: '8 linhas de extrusão de ráfia',
        vista: { de: [76, 6, 7.5], alvo: [101, 40, 1.2] },
      },
      {
        id: 'tecelagem', nome: 'Tecelagem Big Bag', cor: '#8b5cf6', area: [3, 1.5, 78, 93.5],
        info: 'Teares ainda não modelados',
        vista: { de: [70, 8, 7.5], alvo: [36, 50, 1] },
      },
    ],
    interiorTarget: [100, 47.5],
    interiorNote: 'Setores Extrusão (8 linhas) e Tecelagem Big Bag · escolha um setor nos cards',
    trucks: [
      { part: 'f1-ne', edge: 1, at: 7 },
      { part: 'f1-ne', edge: 1, at: 19 },
      { part: 'f1-se', edge: 1, at: 18 },
    ],
  },
  {
    id: 'F2',
    name: 'Fábrica 02',
    shortName: 'Fábrica 02',
    color: '#3b82f6',
    address: 'R. João Dedonatti, 27 · Xaxim – SC',
    pin: [-26.9475841, -52.531948],
    frame: FR2,
    parts: [
      {
        id: 'f2-ne', label: 'Corpo nordeste', poly: [[0, 0], [124, 0], [119.2, 51], [-4.5, 51]], eave: 11,
        roof: {
          type: 'gable', axis: 'u', spans: 2, rise: 2.2,
          skylights: { step: 6, width: 1.1, from: 0.25, to: 0.75 },
          monitors: [{ a0: 55, a1: 82, ridge: 0, width: 9, height: 2.2 }],
        },
        roofColor: '#c3c8cc', wallColor: '#e6e8ea',
      },
      {
        id: 'f2-sw', label: 'Corpo sudoeste', poly: [[-36.3, 51], [119.2, 51], [113, 104], [-55.8, 125]], eave: 10,
        roof: { type: 'gable', axis: 'u', spans: 3, rise: 1.8, skylights: { step: 6, width: 1.1, from: 0.3, to: 0.7 } },
        roofColor: '#a3aaaf', wallColor: '#e6e8ea',
      },
    ],
    doors: [
      { part: 'f2-ne', edge: 0, at: 25, type: 'gate' },
      { part: 'f2-ne', edge: 0, at: 60, type: 'door' },
      { part: 'f2-ne', edge: 0, at: 100, type: 'door' },
      { part: 'f2-ne', edge: 1, at: 12, type: 'dock' },
      { part: 'f2-ne', edge: 1, at: 18, type: 'dock' },
      { part: 'f2-ne', edge: 1, at: 24, type: 'dock' },
      { part: 'f2-ne', edge: 1, at: 30, type: 'dock' },
      { part: 'f2-ne', edge: 1, at: 42, type: 'gate' },
      { part: 'f2-sw', edge: 1, at: 20, type: 'gate' },
      { part: 'f2-sw', edge: 2, at: 40, type: 'gate' },
      { part: 'f2-sw', edge: 2, at: 70, type: 'door' },
      { part: 'f2-sw', edge: 2, at: 100, type: 'gate' },
      { part: 'f2-sw', edge: 2, at: 140, type: 'entrance' },
      { part: 'f2-sw', edge: 3, at: 30, type: 'door' },
      { part: 'f2-sw', edge: 3, at: 55, type: 'gate' },
    ],
    // Setor de Corte Big-Bag no corpo sudoeste (f2-sw), exatamente na região marcada pelo usuário
    maquinasCorte: {
      part: 'f2-sw',
      setor: 'corte',
      centro: [33, 90],
      ativas: [
        { id: 'm1', code: 'CB-01', label: 'Corte Big-Bag CB-01', numero: 1, u: 23, w: 84, accent: '#0284c7' },
        { id: 'm2', code: 'CB-02', label: 'Corte Big-Bag CB-02', numero: 2, u: 33, w: 84, accent: '#0ea5e9' },
        { id: 'm3', code: 'CB-03', label: 'Corte Big-Bag CB-03', numero: 3, u: 43, w: 84, accent: '#0369a1' },
      ],
      expansao: [
        { id: 'fut-maq-auto', code: 'MAQ 06–15', sub: 'Corte Linear', u: 23, w: 97.5 },
        { id: 'fut-carrossel', code: 'CARROSSEL 01–04', sub: 'Corte Rotativo', u: 33, w: 97.5 },
        { id: 'fut-flap-cv', code: 'FLAP & CV', sub: 'Acabamento Corte', u: 43, w: 97.5 },
      ],
    },
    setores: [
      {
        id: 'corte',
        nome: 'Corte Big-Bag',
        cor: '#0ea5e9',
        area: [14, 76, 52, 104],
        info: '3 máquinas CB-01 a CB-03 + 3 baias de expansão',
        vista: { de: [18, 103, 7.2], alvo: [33, 86, 1.3] },
      },
    ],
    interiorPart: 'f2-sw',
    interiorTarget: [33, 88],
    interiorNote: 'Setor Corte Big-Bag (CB-01 a CB-03) · clique nas máquinas ou placas para abrir o Modo Tablet',
    trucks: [
      { part: 'f2-ne', edge: 1, at: 12 },
      { part: 'f2-ne', edge: 1, at: 24 },
      { part: 'f2-ne', edge: 1, at: 30 },
    ],
  },
  {
    id: 'F3',
    name: 'Fábrica 03',
    shortName: 'Fábrica 03',
    color: '#f59e0b',
    address: 'R. Ermelindo Giacomo Momoli · R. João Dedonatti · Xaxim – SC',
    pin: [-26.94556, -52.53076],
    frame: FR3,
    parts: [
      {
        id: 'f3-main', label: 'Galpão central', poly: [[0, 0], [110.6, 0], [103.8, 48.4], [-11.1, 58.3]], eave: 10,
        roof: {
          type: 'gable', axis: 'u', spans: 2, rise: 2.2,
          solar: [{ slope: 0, from: 0.25, to: 0.62, a0: 22, a1: 100 }, { slope: 2, from: 0.3, to: 0.67, a0: 8, a1: 92 }],
        },
        roofColor: '#b1b8bd', wallColor: '#e8eaec',
      },
      {
        id: 'f3-w', label: 'Bloco oeste', poly: [[-1.7, 8.9], [-13.1, 68.8], [-22, 68.8], [-10.6, 8.9]], eave: 8,
        roof: { type: 'flat', parapet: 0.9 },
        roofColor: '#eef0f1', wallColor: '#f3f4f5',
      },
      {
        id: 'f3-s', label: 'Anexo sul', poly: [[91.9, 49.5], [127.9, 49.9], [129.5, 88.6], [86.5, 94.6]], eave: 8.5,
        roof: { type: 'gable', axis: 'u', spans: 1, rise: 1.4 },
        roofColor: '#9fa7ad', wallColor: '#e3e6e8',
      },
    ],
    doors: [
      { part: 'f3-main', edge: 0, at: 30, type: 'gate' },
      { part: 'f3-main', edge: 0, at: 55, type: 'gate' },
      { part: 'f3-main', edge: 1, at: 10, type: 'dock' },
      { part: 'f3-main', edge: 1, at: 16, type: 'dock' },
      { part: 'f3-main', edge: 1, at: 22, type: 'dock' },
      { part: 'f3-main', edge: 1, at: 28, type: 'dock' },
      { part: 'f3-main', edge: 1, at: 40, type: 'gate' },
      { part: 'f3-main', edge: 2, at: 40, type: 'door' },
      { part: 'f3-main', edge: 2, at: 70, type: 'gate' },
      { part: 'f3-w', edge: 2, at: 15, type: 'door' },
      { part: 'f3-w', edge: 2, at: 31, type: 'entrance' },
      { part: 'f3-w', edge: 2, at: 47, type: 'door' },
      { part: 'f3-s', edge: 1, at: 12, type: 'dock' },
      { part: 'f3-s', edge: 1, at: 18, type: 'dock' },
      { part: 'f3-s', edge: 1, at: 26, type: 'gate' },
      { part: 'f3-s', edge: 2, at: 20, type: 'gate' },
    ],
    trucks: [
      { part: 'f3-main', edge: 1, at: 16 },
      { part: 'f3-main', edge: 1, at: 28 },
      { part: 'f3-s', edge: 1, at: 12 },
    ],
  },
];

// ---------- métricas derivadas ----------

export function roofRidge(part) {
  const r = part.roof || {};
  if (r.type === 'flat') return part.eave + (r.parapet || 0);
  return part.eave + (r.rise || 0) + (r.monitors?.length ? r.monitors[0].height : 0) + (r.ridgeVent ? 0.7 : 0);
}

/** Polígono da parte em coordenadas locais (x leste, y norte). */
export const partWorldPoly = (factory, part) => part.poly.map(([u, w]) => factory.frame.pt(u, w));

export function factoryMetrics(f) {
  const parts = f.parts.map((p) => {
    const poly = partWorldPoly(f, p);
    const us = p.poly.map((q) => q[0]);
    const ws = p.poly.map((q) => q[1]);
    return {
      id: p.id,
      label: p.label,
      area: polygonArea(poly),
      perimeter: polygonPerimeter(poly),
      length: Math.max(...us) - Math.min(...us),
      depth: Math.max(...ws) - Math.min(...ws),
      eave: p.eave,
      ridge: roofRidge(p),
      roof: p.roof.type,
    };
  });
  const all = f.parts.flatMap((p) => p.poly);
  const us = all.map((q) => q[0]);
  const ws = all.map((q) => q[1]);
  const area = parts.reduce((s, p) => s + p.area, 0);
  const main = parts[0];
  const centerUW = [(Math.min(...us) + Math.max(...us)) / 2, (Math.min(...ws) + Math.max(...ws)) / 2];
  const center = f.frame.pt(...centerUW);
  const mainPoly = partWorldPoly(f, f.parts[0]);
  return {
    parts,
    area,
    length: Math.max(...us) - Math.min(...us),
    depth: Math.max(...ws) - Math.min(...ws),
    maxEave: Math.max(...parts.map((p) => p.eave)),
    maxRidge: Math.max(...parts.map((p) => p.ridge)),
    mainArea: main.area,
    center,
    mainCentroid: centroid(mainPoly),
    centerLatLon: toLatLon(...center),
    docks: f.doors.filter((d) => d.type === 'dock').length,
    gates: f.doors.filter((d) => d.type === 'gate').length,
  };
}

export const FACTORY_BY_ID = Object.fromEntries(FACTORIES.map((f) => [f.id, f]));
export const FRAMES = { FR1, FR2, FR3 };
