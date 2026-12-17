// Entorno das fábricas: prédios vizinhos (em cinza), matas, pátios, estacionamentos.
// Tudo em metros locais (x leste, y norte), traçado da imagem de satélite.
import { frame, rect } from './geo.js';
import { FRAMES } from './factories.js';

const { FR1, FR2, FR3 } = FRAMES;
const inF = (fr, poly) => poly.map(([u, w]) => fr.pt(u, w));
const box = (cx, cy, angleDeg, L, D) => inF(frame([cx, cy], angleDeg), rect(-L / 2, -D / 2, L / 2, D / 2));
const FG = frame([-15, -25], -26.6); // faixa entre a R. Cândido Negri Filho e a R. Fidelis Daniel Pulga

// ---------- prédios vizinhos (não selecionáveis) ----------
// angle = direção da cumeeira em graus (anti-horário a partir do leste)
export const NEIGHBORS = [
  // em volta da F3
  { id: 'n-f3-norte', label: 'Galpão vizinho (telhado translúcido)', poly: inF(FR3, [[-5, -46], [68, -43], [63, -16], [-5, -23]]), angle: -28.5, eave: 7, roof: { type: 'gable', spans: 5, rise: 0.9 }, roofColor: '#dfe7ea', translucent: true },
  { id: 'n-f3-leste', label: 'Galpão vizinho', poly: inF(FR3, rect(85, -33, 147, -6)), angle: -28.5, eave: 9, roof: { type: 'gable', spans: 1, rise: 1.5 }, roofColor: '#c8cdd0' },
  { id: 'n-f3-a', label: 'Prédio vizinho', poly: inF(FR3, rect(-8, -16, 4, -4)), angle: -28.5, eave: 5, roof: { type: 'flat', parapet: 0.5 }, roofColor: '#e9ecee' },
  { id: 'n-f3-b', label: 'Prédio vizinho', poly: inF(FR3, rect(13, -16, 27, -3)), angle: -28.5, eave: 6, roof: { type: 'flat', parapet: 0.5 }, roofColor: '#56659f' },
  { id: 'n-f3-c', label: 'Prédio vizinho', poly: inF(FR3, rect(30, -13, 42, -3)), angle: -28.5, eave: 5, roof: { type: 'flat', parapet: 0.4 }, roofColor: '#5d6166' },
  { id: 'n-escritorio', label: 'Prédio vizinho', poly: box(-2.6, 195, -24.8, 23, 14), angle: -24.8, eave: 7, roof: { type: 'gable', spans: 1, rise: 1.6 }, roofColor: '#7f878d' },
  // Nutrata (do outro lado da R. Ermelindo Giacomo Momoli)
  {
    id: 'n-nutrata', label: 'Prédio vizinho', poly: [[-81, 399], [7, 362], [-50, 270], [-132, 318]], angle: -22.8, eave: 9,
    roof: { type: 'gable', spans: 4, rise: 1.2, solar: [{ slope: 1, from: 0.12, to: 0.88, a0: 6, a1: 60 }, { slope: 3, from: 0.12, to: 0.88, a0: 6, a1: 75 }, { slope: 5, from: 0.12, to: 0.88, a0: 20, a1: 80 }] },
    roofColor: '#eef0f2',
  },
  // SEDE (indicada pelo usuário): os dois blocos a leste da R. João Dedonatti, em frente à Fábrica 03
  { id: 'sede-1', sede: true, label: 'Sede', wallColor: '#f2f3f4', poly: box(160, 203, 52.8, 16, 26), angle: -37.2, eave: 8, roof: { type: 'mono', rise: 0.8, solar: [{ slope: 0, from: 0.1, to: 0.9, a0: 2, a1: 24 }] }, roofColor: '#eceeef' },
  { id: 'sede-2', sede: true, label: 'Sede', wallColor: '#f2f3f4', poly: box(146, 183, 52.8, 16, 26), angle: -37.2, eave: 7, roof: { type: 'mono', rise: 0.8 }, roofColor: '#e6e8ea' },
  // R. Curitiba
  { id: 'n-curitiba-1', label: 'Prédio vizinho', poly: box(185, 100, -35.9, 50, 18), angle: -35.9, eave: 8, roof: { type: 'gable', spans: 1, rise: 1.2 }, roofColor: '#dfe3e5' },
  { id: 'n-curitiba-2', label: 'Prédio vizinho', poly: box(232, 66, -35.9, 30, 16), angle: -35.9, eave: 7, roof: { type: 'gable', spans: 1, rise: 1 }, roofColor: '#cfd4d7' },
  { id: 'n-curitiba-3', label: 'Prédio vizinho', poly: box(300, -50, -35.9, 40, 22), angle: -35.9, eave: 8, roof: { type: 'gable', spans: 1, rise: 1.3 }, roofColor: '#c3c9cd' },
  { id: 'n-curitiba-4', label: 'Prédio vizinho', poly: box(345, -66, -35.9, 30, 18), angle: -35.9, eave: 7, roof: { type: 'gable', spans: 1, rise: 1 }, roofColor: '#d5d9dc' },
  // faixa entre R. Cândido Negri Filho e R. Fidelis Daniel Pulga
  { id: 'n-g1', label: 'Prédio vizinho', poly: inF(FG, rect(10, -40, 55, -3)), angle: -26.6, eave: 8, roof: { type: 'gable', spans: 2, rise: 1 }, roofColor: '#b9c0c4' },
  { id: 'n-g2', label: 'Prédio vizinho', poly: inF(FG, rect(62, -45, 110, -5)), angle: -26.6, eave: 9, roof: { type: 'gable', spans: 2, rise: 1.2 }, roofColor: '#c9ced1' },
  { id: 'n-g3', label: 'Prédio vizinho', poly: inF(FG, rect(118, -35, 160, -6)), angle: -26.6, eave: 8, roof: { type: 'gable', spans: 1, rise: 1.4 }, roofColor: '#aab1b6' },
  { id: 'n-g4', label: 'Prédio vizinho', poly: inF(FG, rect(20, -70, 70, -50)), angle: -26.6, eave: 7, roof: { type: 'gable', spans: 1, rise: 1 }, roofColor: '#d3d7da' },
  { id: 'n-g5', label: 'Prédio vizinho', poly: inF(FG, rect(82, -58, 128, -46)), angle: -26.6, eave: 7, roof: { type: 'gable', spans: 1, rise: 1 }, roofColor: '#bfc5c9' },
  // oeste da F1 (R. Cândido Negri Filho)
  { id: 'n-f1-branco', label: 'Galpão vizinho (telhado branco)', poly: inF(FR1, rect(-100, -5, -48, 28)), angle: -26.5, eave: 8, roof: { type: 'gable', spans: 1, rise: 1.3 }, roofColor: '#f2f3f3' },
  { id: 'n-f1-cinza', label: 'Galpão vizinho', poly: inF(FR1, rect(-47, 0, -1.5, 28)), angle: -26.5, eave: 7.5, roof: { type: 'gable', spans: 1, rise: 1.1 }, roofColor: '#8e969b' },
  // sul da F2
  { id: 'n-f2-anexo', label: 'Anexo vizinho (telhado branco)', poly: inF(FR2, rect(8, 118, 32, 133)), angle: -19.2, eave: 5, roof: { type: 'mono', rise: 0.6 }, roofColor: '#f0f1f1' },
  { id: 'n-f2-sorvete', label: 'Prédio vizinho', poly: inF(FR2, rect(34, 116, 58, 138)), angle: -19.2, eave: 6, roof: { type: 'gable', spans: 1, rise: 1 }, roofColor: '#6f8f6a' },
];

// ---------- cobertura do solo ----------
export const FORESTS = [
  [[-470, 345], [-275, 345], [-245, 250], [-222, 160], [-238, 90], [-268, 25], [-330, -40], [-470, -40]],
  [[-232, -30], [-150, -62], [-104, -85], [-106, -130], [-118, -180], [-150, -250], [-235, -215], [-300, -150], [-300, -60]],
  [[-470, -110], [-330, -110], [-305, -200], [-340, -290], [-470, -290]],
  [[189, 240], [230, 296], [267, 345], [330, 330], [335, 150], [300, 60], [255, 38], [205, 108], [182, 178]],
  [[262, 365], [350, 470], [430, 455], [440, 380], [345, 335]],
  [[-640, 160], [-480, 160], [-470, -40], [-560, -60], [-660, 40]],
  [[-60, -330], [60, -350], [120, -420], [40, -470], [-80, -430]],
];

export const DIRT = [
  [[-202, 300], [-122, 302], [-110, 240], [-150, 160], [-212, 170]],
  [[-96, 248], [-75, 300], [-60, 312], [-40, 282], [-58, 238]],
];

export const PASTURE = [
  [[45, 372], [170, 282], [228, 355], [170, 432], [70, 452]],
  [[-230, 60], [-205, 52], [-150, 120], [-180, 160], [-225, 150]],
];

// Pátios pavimentados extras (além do contorno de cada prédio)
export const YARDS = [
  inF(FR3, [[110.6, -4], [147, -4], [141, 50], [103.8, 48.4]]),
  inF(FR3, [[-11, -4], [85, -4], [85, 0], [-11, 0]]),
  inF(FR1, rect(126, -14, 172, 0)),
  inF(FR1, [[168, -3], [180, -3], [178, 30], [168, 30]]),
  inF(FR1, [[152, 30], [176, 30], [168, 56], [152, 56]]),
  inF(FR2, [[124, 0], [137, 0], [131, 51], [119.2, 51]]),
  inF(FR2, rect(10, 104, 110, 116)),
];

// Estacionamentos: polígono + fileiras de vagas { a: [u0,u1], w, depth, angle }
export const PARKINGS = [
  { frame: FR1, poly: rect(4, -15, 122, -2), rows: [{ u0: 6, u1: 120, w: -8.5, depth: 5 }], fill: 0.7 },
  { frame: FR2, poly: rect(15, -25, 75, -5), rows: [{ u0: 17, u1: 73, w: -20, depth: 5 }, { u0: 17, u1: 73, w: -10, depth: 5 }], fill: 0.75 },
  { frame: FR3, poly: rect(8, 62, 80, 82), rows: [{ u0: 10, u1: 78, w: 67, depth: 5 }, { u0: 10, u1: 78, w: 77, depth: 5 }], fill: 0.65 },
];

// Campo society ao lado da Fábrica 03
export const FIELD = { center: [35, 140], angle: -28.5, length: 42, width: 26 };

// Pátio de carretas (triângulo entre R. Curitiba, R. Dedonatti e R. Fidelis Daniel Pulga)
export const TRAILER_YARD = { center: [120, 64], angle: -35.9, rows: 3, perRow: 9, spacing: 4.2, rowGap: 19, poly: box(120, 64, -35.9, 46, 60) };

// Prédio da Sede (dois blocos)
export const SEDE = NEIGHBORS.filter((n) => n.sede);

// Área onde NÃO se gera casa (zona industrial)
export const INDUSTRIAL_ZONE = [
  [-275, 70], [-205, -45], [-125, -125], [-70, -245], [140, -215], [265, -112], [360, -40], [360, 70],
  [255, 195], [265, 385], [130, 480], [-170, 470], [-280, 310],
];
