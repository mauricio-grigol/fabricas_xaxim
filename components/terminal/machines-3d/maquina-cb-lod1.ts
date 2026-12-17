import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { CB_CONSTANTS, CB_PARADAS_EMERG } from "@/lib/pcp/cb-safety-it-catalog";

export const CB_LOD1_SCALE = 0.26;
export const CB_LOD1_CENTER_X = 320;
export const CB_LOD1_BASE_Y = 3;

const {
  ROLO,
  ROLO_A,
  ROLO_B,
  ROLO_E,
  ROLO_T,
  BAILARINO,
  MESA,
  X_TRACAO,
  X_CORTE,
  X_PRESSOR,
  X_PILHA,
  Y_TRILHO,
  ALT_PALETE,
} = CB_CONSTANTS;

/** Converte uma coordenada no referencial original da MaquinaCB3D para o espaco local da baia no galpao */
export function cbPointToBay(x: number, y: number, z: number): [number, number, number] {
  return [
    -z * CB_LOD1_SCALE,
    y * CB_LOD1_SCALE + CB_LOD1_BASE_Y,
    (x - CB_LOD1_CENTER_X) * CB_LOD1_SCALE,
  ];
}

export interface MaquinaCbLod1Blueprint {
  geometries: {
    blueSteel: THREE.BufferGeometry;
    yellowSafety: THREE.BufferGeometry;
    chromeSteel: THREE.BufferGeometry;
    panelWhite: THREE.BufferGeometry;
    detailColored: THREE.BufferGeometry;
    rafiaCraft: THREE.BufferGeometry;
    fabricRibbon: THREE.BufferGeometry;
    beacon: THREE.BufferGeometry;
  };
  materials: {
    blueSteel: THREE.MeshStandardMaterial;
    yellowSafety: THREE.MeshStandardMaterial;
    chromeSteel: THREE.MeshStandardMaterial;
    panelWhite: THREE.MeshStandardMaterial;
    detailColored: THREE.MeshStandardMaterial;
    rafiaCraft: THREE.MeshStandardMaterial;
  };
  dispose: () => void;
}

const EIXO_X = new THREE.Vector3(1, 0, 0);

function orientToBay(g: THREE.BufferGeometry): THREE.BufferGeometry {
  g.translate(-CB_LOD1_CENTER_X, 0, 0);
  g.rotateY(-Math.PI / 2);
  g.scale(CB_LOD1_SCALE, CB_LOD1_SCALE, CB_LOD1_SCALE);
  g.translate(0, CB_LOD1_BASE_Y, 0);
  g.computeBoundingSphere();
  return g;
}

function paintGeometry(g: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const count = g.attributes.position.count;
  const arr = new Float32Array(count * 3);
  const col = new THREE.Color(hex);
  for (let i = 0; i < count; i++) {
    arr[i * 3] = col.r;
    arr[i * 3 + 1] = col.g;
    arr[i * 3 + 2] = col.b;
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(arr, 3));
  return g;
}

function mergeBucket(bucket: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(bucket, false);
  bucket.forEach((g) => g.dispose());
  if (!merged) {
    return new THREE.BoxGeometry(1, 1, 1);
  }
  return orientToBay(merged);
}

function addBox(
  bucket: THREE.BufferGeometry[],
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  colorHex?: string,
  rotY = 0,
  rotZ = 0
) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rotY) g.rotateY(rotY);
  if (rotZ) g.rotateZ(rotZ);
  g.translate(x, y, z);
  bucket.push(colorHex ? paintGeometry(g, colorHex) : g);
}

function addBeam(
  bucket: THREE.BufferGeometry[],
  a: [number, number, number],
  b: [number, number, number],
  thickness: number,
  colorHex?: string
) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const dir = vb.clone().sub(va);
  const len = dir.length();
  if (len < 0.01) return;
  dir.normalize();

  const q = new THREE.Quaternion().setFromUnitVectors(EIXO_X, dir);
  const mid = va.clone().add(vb).multiplyScalar(0.5);
  const g = new THREE.BoxGeometry(len, thickness, thickness);
  g.applyQuaternion(q);
  g.translate(mid.x, mid.y, mid.z);
  bucket.push(colorHex ? paintGeometry(g, colorHex) : g);
}

function addCylZ(
  bucket: THREE.BufferGeometry[],
  r: number,
  len: number,
  x: number,
  y: number,
  z: number,
  seg = 16,
  colorHex?: string
) {
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  bucket.push(colorHex ? paintGeometry(g, colorHex) : g);
}

function addCylX(
  bucket: THREE.BufferGeometry[],
  r: number,
  len: number,
  x: number,
  y: number,
  z: number,
  seg = 16,
  colorHex?: string
) {
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  g.rotateZ(Math.PI / 2);
  g.translate(x, y, z);
  bucket.push(colorHex ? paintGeometry(g, colorHex) : g);
}

function addCylY(
  bucket: THREE.BufferGeometry[],
  r: number,
  len: number,
  x: number,
  y: number,
  z: number,
  seg = 12,
  colorHex?: string
) {
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  g.translate(x, y, z);
  bucket.push(colorHex ? paintGeometry(g, colorHex) : g);
}

function addCage(
  bucket: THREE.BufferGeometry[],
  cx: number,
  cy: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  e = 2.6
) {
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBeam(bucket, [cx + (sx * w) / 2, cy - h / 2, cz + (sz * d) / 2], [cx + (sx * w) / 2, cy + h / 2, cz + (sz * d) / 2], e);
    }
  }
  for (const sy of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBeam(bucket, [cx - w / 2, cy + (sy * h) / 2, cz + (sz * d) / 2], [cx + w / 2, cy + (sy * h) / 2, cz + (sz * d) / 2], e);
    }
  }
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      addBeam(bucket, [cx + (sx * w) / 2, cy + (sy * h) / 2, cz - d / 2], [cx + (sx * w) / 2, cy + (sy * h) / 2, cz + d / 2], e);
    }
  }
}

function buildFabricRibbonGeometry(largura = 100): THREE.BufferGeometry {
  const waypoints: [number, number][] = [
    [ROLO.x + 12, ROLO.y + 49],
    [ROLO_A.x - 9, ROLO_A.y + 8],
    [ROLO_B.x, ROLO_B.y + 12.2],
    [ROLO_E.x, ROLO_E.y + 8],
    [BAILARINO.x - 14, 76],
    [BAILARINO.x + 14, 76],
    [ROLO_T.x, ROLO_T.y + 8],
    [X_TRACAO, MESA + 1.5],
    [X_CORTE, MESA + 1.5],
    [560, MESA + 1.5],
  ];

  const cumDist: number[] = [0];
  for (let i = 1; i < waypoints.length; i++) {
    const dx = waypoints[i][0] - waypoints[i - 1][0];
    const dy = waypoints[i][1] - waypoints[i - 1][1];
    cumDist.push(cumDist[i - 1] + Math.hypot(dx, dy));
  }
  const totalLen = cumDist[cumDist.length - 1] || 1;
  const halfW = largura / 2;

  const positions = new Float32Array(waypoints.length * 2 * 3);
  const normals = new Float32Array(waypoints.length * 2 * 3);
  const uvs = new Float32Array(waypoints.length * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i < waypoints.length; i++) {
    const p = waypoints[i];
    const prev = waypoints[Math.max(0, i - 1)];
    const next = waypoints[Math.min(waypoints.length - 1, i + 1)];
    let tx = next[0] - prev[0];
    let ty = next[1] - prev[1];
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;

    const u = cumDist[i] / totalLen;
    for (let k = 0; k < 2; k++) {
      const idx = i * 2 + k;
      positions.set([p[0], p[1], (k - 0.5) * halfW * 2], idx * 3);
      normals.set([-ty, tx, 0], idx * 3);
      uvs.set([u, k], idx * 2);
    }
    if (i < waypoints.length - 1) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  g.setIndex(indices);
  return orientToBay(g);
}

/**
 * Constroi o blueprint LOD-1 compartilhado para toda a familia de maquinas CB (CB-01..CB-N).
 * Todas as subpecas estaticas sao fundidas em apenas 6 BufferGeometries por material,
 * garantindo visual industrial fiel ao treinamento 3D com custo de ~10 draw calls por maquina.
 */
export function createMaquinaCbLod1Blueprint(): MaquinaCbLod1Blueprint {
  const blue: THREE.BufferGeometry[] = [];
  const yellow: THREE.BufferGeometry[] = [];
  const chrome: THREE.BufferGeometry[] = [];
  const panel: THREE.BufferGeometry[] = [];
  const detail: THREE.BufferGeometry[] = [];
  const rafia: THREE.BufferGeometry[] = [];

  const LARG = 100;
  const ac = { x0: 245, x1: 335, z: 82, alt: 232 };
  const corpo = { x0: 345, x1: 545, z: 85, alt: MESA - 4 };
  const port = { x0: 565, x1: 757, z: 88, alt: 270 };
  const plat = { x0: 380, x1: 520, z0: 100, z1: 168, y: 78 };
  const qe = { x: 420, z: -168 };

  // 1) Desbobinador + Fusos
  for (const z of [-80, 80]) {
    addBeam(blue, [-80, 4, z], [345, 4, z], 8);
    for (const x of [-26, 26]) {
      addCylY(chrome, 2.4, 118, x, 64, z * 1.1, 10);
      addBeam(blue, [x, 4, z * 1.1], [x, 6, z], 6);
    }
    addBeam(blue, [-34, 126, z * 1.1], [34, 126, z * 1.1], 8);
    addBox(detail, 16, 16, 14, 0, 138, z * 1.1, "#8c9398");
    addCylX(detail, 7, 22, -20, 138, z * 1.1, 10, "#8c9398");
    addBox(detail, 64, 10, 10, 0, ROLO.y, z * 1.1, "#1f4670");
    addBox(detail, 16, 14, 14, 0, ROLO.y, z * 1.1, "#3b4247");
    addBeam(blue, [-34, 4, z * 1.1], [-34, 126, z * 1.1], 6);
    addBeam(blue, [34, 4, z * 1.1], [34, 126, z * 1.1], 6);
  }
  for (const x of [-80, 210]) addBeam(blue, [x, 4, -80], [x, 4, 80], 8);
  addBeam(blue, [-34, 4, -88], [-34, 4, 88], 6);
  addBeam(blue, [34, 4, -88], [34, 4, 88], 6);
  addBox(chrome, 250, 4, 14, 80, 6, 0);

  // Suporte traseiro de eixo vazio e bobina instalada + reserva compacta
  for (const z of [-88, 88]) {
    addBox(detail, 16, 8, 12, -66, 25, z, "#3b4247");
    addBeam(blue, [-66, 4, z], [-66, 21, z], 6);
  }
  addCylZ(chrome, 3.5, 195, -66, 30, 0, 10);
  addCylZ(chrome, 4, 195, ROLO.x, ROLO.y, 0, 12);
  addCylZ(detail, 9, LARG + 8, ROLO.x, ROLO.y, 0, 14, "#a87b4f");
  addCylZ(rafia, 49, LARG, ROLO.x, ROLO.y, 0, 28);
  // Bobina reserva posicionada compacta atras da base
  addCylZ(rafia, 44, LARG - 6, -125, 45, 34, 24);
  addCylZ(detail, 8.5, LARG + 2, -125, 45, 34, 12, "#a87b4f");

  // 2) Quadro dos rolos estriados + IHM
  for (const z of [-80, 80]) {
    addBeam(blue, [162, 4, z], [162, 200, z], 9);
    addBeam(blue, [162, 40, z], [210, 4, z], 6);
    addBox(detail, 12, 14, 10, ROLO_A.x, ROLO_A.y, z, "#3b4247");
    addBox(detail, 12, 14, 10, ROLO_B.x, ROLO_B.y, z, "#3b4247");
    addBeam(blue, [ROLO_A.x, ROLO_A.y, z], [ROLO_B.x, ROLO_B.y, z], 6);
    addBeam(blue, [162, 200, z], [250, 200, z], 7);
  }
  addBeam(blue, [162, 200, -80], [162, 200, 80], 8);
  addCylZ(chrome, ROLO_A.r, LARG + 34, ROLO_A.x, ROLO_A.y, 0, 18);
  addCylZ(chrome, ROLO_B.r, LARG + 34, ROLO_B.x, ROLO_B.y, 0, 18);
  addCylZ(detail, 8, 3, ROLO_B.x, ROLO_B.y, 92, 16, "#1d1f21");

  // Painel de comando IHM frontal
  addBox(panel, 70, 76, 14, 219, 150, ac.z + 12);
  addBox(detail, 32, 20, 1.2, 218, 156, ac.z + 19.3, "#1d4ed8");
  addBox(detail, 32, 5, 1.4, 218, 164, ac.z + 19.4, "#0f172a");
  addBox(panel, 8, 58, 5, 259, 154, ac.z + 14);
  addBox(detail, 9, 9, 5, CB_PARADAS_EMERG[0].pos[0], CB_PARADAS_EMERG[0].pos[1], ac.z + 20, "#efc21b");
  addCylZ(detail, 4, 3, CB_PARADAS_EMERG[0].pos[0], CB_PARADAS_EMERG[0].pos[1], ac.z + 23.5, 12, "#c62a22");
  addBox(panel, 30, 16, 2, 190, 212, 82);

  // 3) Acumulador (Pulmao) + Gaiola NR-12 + Andon
  for (const x of [ac.x0, ac.x1]) {
    for (const z of [-ac.z, ac.z]) addBeam(blue, [x, 0, z], [x, ac.alt, z], 8);
  }
  for (const z of [-ac.z, ac.z]) {
    addBeam(blue, [ac.x0, ac.alt, z], [ac.x1, ac.alt, z], 7);
    addBeam(blue, [ac.x0, 6, z], [ac.x1, 6, z], 8);
    addBeam(blue, [ac.x0, 120, z], [ac.x1, 120, z], 5);
  }
  for (const x of [ac.x0, ac.x1]) {
    addBeam(blue, [x, ac.alt, -ac.z], [x, ac.alt, ac.z], 7);
    addBeam(blue, [x, 6, -ac.z], [x, 6, ac.z], 8);
  }
  addCylZ(chrome, ROLO_E.r, LARG + 26, ROLO_E.x, ROLO_E.y, 0, 14);
  addCylZ(chrome, ROLO_T.r, LARG + 26, ROLO_T.x, ROLO_T.y, 0, 14);
  addCylZ(chrome, BAILARINO.r, LARG + 16, BAILARINO.x, 75, 0, 16);
  for (const z of [-ac.z + 4, ac.z - 4]) addBeam(detail, [BAILARINO.x, 10, z], [BAILARINO.x, 118, z], 3, "#9aa1a6");
  addCage(yellow, 277, 205, 0, 86, 36, ac.z * 2 + 4, 2.8);

  // Contador andon suspenso
  addBeam(detail, [ac.x1 - 20, ac.alt, 0], [ac.x1 - 20, ac.alt + 34, 0], 4, "#3b4247");
  addBox(detail, 64, 22, 6, ac.x1 - 20, ac.alt + 44, 0, "#111827");
  addBox(detail, 26, 12, 6.8, ac.x1 - 33, ac.alt + 44, 0, "#ef4444");
  addBox(detail, 14, 14, 6.8, ac.x1 - 3, ac.alt + 44, 0, "#22c55e");

  // 4) Corpo: Tracao, Mesa de Corte, Porticos e Esteira de Saida
  for (const x of [corpo.x0, corpo.x1]) {
    for (const z of [-corpo.z, corpo.z]) addBeam(blue, [x, 4, z], [x, corpo.alt, z], 9);
  }
  for (const z of [-corpo.z, corpo.z]) {
    addBeam(blue, [corpo.x0, corpo.alt, z], [corpo.x1, corpo.alt, z], 8);
    addBeam(blue, [corpo.x0, 110, z], [corpo.x1, 110, z], 7);
    addBeam(blue, [corpo.x0, 30, z], [corpo.x1, 30, z], 7);
    addBeam(blue, [corpo.x0 + 10, 30, z], [corpo.x0 + 100, 110, z], 5);
  }
  for (const x of [corpo.x0, 440, corpo.x1]) addBeam(blue, [x, corpo.alt, -corpo.z], [x, corpo.alt, corpo.z], 8);

  addBox(chrome, 140, 3, LARG + 40, 405, MESA - 2.5, 0);
  addBox(chrome, 200, 60, 2.5, 445, 150, -corpo.z - 2);
  addCylZ(detail, 6, LARG + 30, X_TRACAO, MESA + 6, 0, 14, "#1d1f21");
  addCylZ(chrome, 6, LARG + 30, X_TRACAO, MESA - 6, 0, 14);

  for (const z of [-corpo.z, corpo.z]) {
    addBeam(blue, [X_TRACAO, corpo.alt, z], [X_TRACAO, MESA + 42, z], 7);
    addBeam(blue, [X_CORTE, corpo.alt, z], [X_CORTE, MESA + 58, z], 8);
    addBeam(blue, [X_PRESSOR + 22, corpo.alt, z], [X_PRESSOR + 22, MESA + 62, z], 7);
  }
  addBeam(blue, [X_TRACAO, MESA + 42, -corpo.z], [X_TRACAO, MESA + 42, corpo.z], 7);
  addBeam(blue, [X_CORTE, MESA + 58, -corpo.z], [X_CORTE, MESA + 58, corpo.z], 8);
  addBeam(blue, [X_PRESSOR + 22, MESA + 62, -corpo.z], [X_PRESSOR + 22, MESA + 62, corpo.z], 7);

  // Lanca do corte + lamina quente laranja + cilindros pneumaticos
  addBox(detail, 10, 8, LARG + 50, X_CORTE, MESA + 16, 0, "#3b4247");
  addBox(detail, 3, 10, LARG + 20, X_CORTE, MESA + 9, 0, "#f97316");
  for (const z of [-58, 58]) addBox(chrome, 7, 22, 7, X_TRACAO, MESA + 21, z);
  for (const z of [-48, 48]) addBox(chrome, 7, 24, 7, X_CORTE, MESA + 34, z);
  addCage(yellow, X_CORTE - 2, MESA + 20, -corpo.z + 26, 40, 34, 36, 2.5);

  // Botao emergencia corte
  addBox(panel, 9, 9, 5, CB_PARADAS_EMERG[1].pos[0], CB_PARADAS_EMERG[1].pos[1], CB_PARADAS_EMERG[1].pos[2]);
  addCylZ(detail, 4, 3, CB_PARADAS_EMERG[1].pos[0], CB_PARADAS_EMERG[1].pos[1], CB_PARADAS_EMERG[1].pos[2] + 5, 12, "#c62a22");

  // Esteira verde de saida
  addBox(detail, 90, 5, LARG + 20, 518, MESA - 3, 0, "#1f4a3c");
  addCylZ(chrome, 3, LARG + 26, X_CORTE + 6, MESA - 3, 0, 12);
  addCylZ(chrome, 3, LARG + 26, 565, MESA - 3, 0, 12);

  // 5) Plataforma e Escada do Operador (voltada para camera no galpao!)
  const pzc = (plat.z0 + plat.z1) / 2;
  addBox(detail, plat.x1 - plat.x0, 4, plat.z1 - plat.z0, (plat.x0 + plat.x1) / 2, plat.y, pzc, "#1f4670");
  for (const x of [plat.x0 + 3, plat.x1 - 3]) {
    for (const z of [plat.z0 + 3, plat.z1 - 3]) addBeam(blue, [x, 0, z], [x, plat.y, z], 4.5);
  }
  for (let i = 0; i < 4; i++) {
    addBox(detail, 15, 3, 58, plat.x1 + 10 + i * 16, plat.y - (i + 1) * 15.6, pzc, "#1f4670");
  }
  for (const z of [plat.z0 + 5, plat.z1 - 5]) addBeam(blue, [plat.x1, plat.y, z], [plat.x1 + 70, 0, z], 4.5);

  const gc = plat.y + 100;
  for (const x of [plat.x0, (plat.x0 + plat.x1) / 2, plat.x1]) addBeam(yellow, [x, plat.y, plat.z1], [x, gc, plat.z1], 3.2);
  addBeam(yellow, [plat.x0, plat.y, plat.z0], [plat.x0, gc, plat.z0], 3.2);
  for (const y of [gc, plat.y + 50]) {
    addBeam(yellow, [plat.x0, y, plat.z1], [plat.x1, y, plat.z1], 3.2);
    addBeam(yellow, [plat.x0, y, plat.z0], [plat.x0, y, plat.z1], 3.2);
  }
  for (const z of [plat.z0 + 5, plat.z1 - 5]) {
    addBeam(yellow, [plat.x1, plat.y, z], [plat.x1, gc, z], 3.2);
    addBeam(yellow, [plat.x1, gc, z], [plat.x1 + 70, 100, z], 3.2);
    addBeam(yellow, [plat.x1 + 70, 0, z], [plat.x1 + 70, 100, z], 3.2);
  }

  // 6) Quadro Eletrico Traseiro + Reservatorio de Ar Comprimido
  addBox(panel, 140, 186, 44, qe.x, 93, qe.z);
  addBox(detail, 1.8, 176, 1.6, qe.x, 93, qe.z - 22.4, "#3b4247");
  for (const dx of [-30, 30]) {
    addBox(detail, 16, 20, 2, qe.x + dx, 60, qe.z - 22.6, "#9aa1a6");
    addBox(detail, 3, 14, 3, qe.x + (dx > 0 ? -6 : 6), 100, qe.z - 23, "#3b4247");
  }
  addCylX(chrome, 15, 78, qe.x, 214, qe.z, 20);
  for (const dx of [-30, 30]) addBox(detail, 6, 14, 20, qe.x + dx, 200, qe.z, "#9aa1a6");

  // 7) Empilhador (Stacker), Carro da Pinca, Elevador Amarelo e Pilha de Pecas
  for (const x of [port.x0, port.x1]) {
    for (const z of [-port.z, port.z]) addBeam(blue, [x, 0, z], [x, port.alt, z], 9);
  }
  for (const z of [-port.z, port.z]) {
    addBeam(blue, [port.x0, port.alt, z], [port.x1, port.alt, z], 8);
    addBeam(blue, [port.x0, 4, z], [port.x1, 4, z], 9);
    addBeam(blue, [port.x0, 205, z], [port.x1, 205, z], 6);
    addBeam(blue, [port.x0 + 8, 8, z], [port.x0 + 110, 200, z], 6);
  }
  for (const x of [port.x0, port.x1]) addBeam(blue, [x, port.alt, -port.z], [x, port.alt, port.z], 8);
  addBeam(blue, [port.x1, 4, -port.z], [port.x1, 4, port.z], 9);
  addBeam(blue, [port.x1, 205, -port.z], [port.x1, 205, port.z], 6);
  addBeam(blue, [port.x1, 200, -port.z], [port.x1, 8, 0], 6);
  addBeam(blue, [port.x1, 200, port.z], [port.x1, 8, 0], 6);
  addBox(chrome, port.x1 - port.x0 + 40, 5, 34, (port.x0 + port.x1) / 2, port.alt + 7, -58);
  addBox(panel, 36, 20, 2, port.x1 + 4, 246, port.z - 20, undefined, Math.PI / 2);

  // Botoeira + Emergencia empilhador
  const xCx = port.x1 - 40;
  addBox(panel, 36, 30, 14, xCx, 150, port.z + 14);
  addBox(detail, 9, 9, 5, CB_PARADAS_EMERG[2].pos[0], CB_PARADAS_EMERG[2].pos[1], CB_PARADAS_EMERG[2].pos[2], "#efc21b");
  addCylZ(detail, 4, 3, CB_PARADAS_EMERG[2].pos[0], CB_PARADAS_EMERG[2].pos[1], CB_PARADAS_EMERG[2].pos[2] + 4.5, 12, "#c62a22");

  // Trilhos superiores do carro da pinca + carro
  for (const z of [-62, 62]) {
    addBox(chrome, port.x1 - X_CORTE + 20, 10, 6, (X_CORTE + port.x1) / 2, Y_TRILHO, z);
    addBeam(detail, [X_CORTE - 2, Y_TRILHO, z], [X_CORTE - 2, MESA + 58, z * 1.37], 5, "#3b4247");
    addBeam(detail, [port.x1, Y_TRILHO, z], [port.x1, port.alt, z * 1.4], 5, "#3b4247");
  }
  addBox(chrome, 26, 6, 140, 595, Y_TRILHO + 4, 0);
  addBox(detail, 12, 10, 136, 595, Y_TRILHO - 2, 0, "#3b4247");
  addBox(detail, 16, 16, 14, port.x1 + 16, Y_TRILHO + 4, -62, "#8c9398");

  // Elevador amarelo atras do empilhador + palete de madeira + pilha de pecas cortadas
  const colZ = -port.z - 14;
  addBox(yellow, 26, 245, 22, X_PILHA, 122, colZ);
  addBox(yellow, 34, 22, 12, X_PILHA, 40, colZ + 16);
  for (const dx of [-38, 38]) {
    addBox(yellow, 8, 6, LARG + 36, X_PILHA + dx, 34, colZ + 16 + (LARG + 36) / 2);
  }
  addBox(detail, 106, ALT_PALETE, 120, X_PILHA, 36 + ALT_PALETE / 2, 0, "#c99d66");
  const pilhaH = 62;
  addBox(rafia, 102, pilhaH, LARG, X_PILHA, 36 + ALT_PALETE + pilhaH / 2, 0);
  addBox(detail, 98, 2, LARG + 8, X_PILHA, 36 + ALT_PALETE + pilhaH + 1, 0, "#3db28c");

  const geometries = {
    blueSteel: mergeBucket(blue),
    yellowSafety: mergeBucket(yellow),
    chromeSteel: mergeBucket(chrome),
    panelWhite: mergeBucket(panel),
    detailColored: mergeBucket(detail),
    rafiaCraft: mergeBucket(rafia),
    fabricRibbon: buildFabricRibbonGeometry(LARG),
    beacon: new THREE.CylinderGeometry(3.5, 3.5, 11, 14),
  };

  const materials = {
    blueSteel: new THREE.MeshStandardMaterial({
      color: "#2b5f93",
      roughness: 0.48,
      metalness: 0.32,
    }),
    yellowSafety: new THREE.MeshStandardMaterial({
      color: "#efc21b",
      roughness: 0.44,
      metalness: 0.16,
    }),
    chromeSteel: new THREE.MeshStandardMaterial({
      color: "#d0d6dc",
      roughness: 0.25,
      metalness: 0.85,
    }),
    panelWhite: new THREE.MeshStandardMaterial({
      color: "#e2e5e6",
      roughness: 0.58,
      metalness: 0.12,
    }),
    detailColored: new THREE.MeshStandardMaterial({
      color: "#ffffff",
      vertexColors: true,
      roughness: 0.62,
      metalness: 0.18,
    }),
    rafiaCraft: new THREE.MeshStandardMaterial({
      color: "#efede6",
      roughness: 0.82,
      metalness: 0.02,
    }),
  };

  return {
    geometries,
    materials,
    dispose: () => {
      Object.values(geometries).forEach((g) => g.dispose());
      Object.values(materials).forEach((m) => m.dispose());
    },
  };
}
