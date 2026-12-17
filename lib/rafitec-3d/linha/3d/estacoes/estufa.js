/* =====================================================================
   ESTAÇÃO 5 — ESTUFA DE AR QUENTE (x 1232–1832)
   ---------------------------------------------------------------------
   Fontes: Foto 2 (aparência e cores) e Foto 1 (proporções).

   O que vem das fotos:
     • corpo de baixo preto/grafite, mais estreito no pé (Foto 1: trapézio)
     • faixa prateada fixa (65–100) e tampa prateada (100–142) com friso
       saliente na junta (Foto 2)
     • 2 botões redondos prateados na parte de cima do fluxo e 2 caixinhas
       pretas na parte de baixo do fluxo, uma na tampa e uma na faixa (Foto 2)
     • 2 adesivos amarelos nos cantos de cima da tampa, texto ilegível
       (Foto 2) → pictograma genérico
     • letreiro vermelho no meio da tampa: a Foto 2 mostra a marca do
       fabricante; aqui vai o texto neutro de ESTUFA.texto
     • motor vertical azul-acinzentado claro sobre placa redonda, no topo,
       atrás (Fotos 1 e 2)
     • chapas triangulares prateadas sobre as pontas da tampa (Foto 2)
     • pontas escuras com a fenda por onde as fitas entram (Foto 2)

   [estimativa] (não aparece nas fotos): parte de trás, dobradiças, molas a
   gás da tampa, todo o interior (bicos perfurados, resistências, pentes de
   guia, canais laterais de ar), pés niveladores, caixa de ligação atrás.

   Tampa: articulada na borda de trás (z = −50, y = 142). O efeito
   'abrirTampa' (tour de segurança) abre ~60° e acende as resistências.
   ===================================================================== */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ESTUFA, MATERIAL, NUM_FITAS, TRAJETO, roloPorId } from '../layout.js';
import * as pecas from '../pecas.js';
import { mat, matCor, matTextura } from '../materiais.js';
import { tex } from '../texturas.js';

/* ------------------------------ medidas ------------------------------ */
const X0 = ESTUFA.x0; // 1232 (entrada)
const X1 = ESTUFA.x1; // 1832 (saída)
const XM = (X0 + X1) / 2;
const ZF = ESTUFA.zFrente; // 82
const ZT = ESTUFA.zTras; // −82
const Y_PES = ESTUFA.yPes; // 10
const Y_CORPO = ESTUFA.yCorpo; // 65
const Y_FAIXA = ESTUFA.yFaixa; // 100
const Y_TOPO = ESTUFA.yTopo; // 142
const Y_FITA = ESTUFA.yFita; // 101

const ESP = 1.5; // espessura das chapas
const Z_PE_CORPO = 68; // meia largura do corpo preto no pé (Foto 1: estreita para baixo)
const Z_DOBR = -50; // borda de trás da tampa (dobradiça)
const Y_FAIXA_TRAS = 108; // faixa fixa de trás começa acima das fitas (as fitas vão até z = −58)
const Y_BICO_INF = 95.5; // chapa perfurada de baixo [estimativa]
const Y_BICO_SUP = 108.5; // chapa perfurada de cima (na tampa) [estimativa]
const Z_FENDA = 64; // meia largura da fenda das pontas (fitas: 116 cm na entrada)
const ANG_ABERTA = THREE.MathUtils.degToRad(60);
const T_ABRIR = 2.5; // s
const T_FECHAR = 2.0; // s

/* --------------------------- utilidades locais --------------------------- */

const caixa = (x0, y0, z0, x1, y1, z1, m, raio = 0) => pecas.caixaEntre(x0, y0, z0, x1, y1, z1, m, raio);

function cilX(x0, x1, y, z, r, m, seg = 16) {
  const c = pecas.cilindroEixo('x', r, Math.abs(x1 - x0), m, { seg });
  c.position.set((x0 + x1) / 2, y, z);
  return c;
}
function cilY(x, y0, y1, z, r, m, seg = 24) {
  const c = pecas.cilindroEixo('y', r, Math.abs(y1 - y0), m, { seg });
  c.position.set(x, (y0 + y1) / 2, z);
  return c;
}
function cilZ(x, y, z0, z1, r, m, seg = 16) {
  const c = pecas.cilindroEixo('z', r, Math.abs(z1 - z0), m, { seg });
  c.position.set(x, y, (z0 + z1) / 2);
  return c;
}

/** Perfil (pontos [z, y]) extrudado ao longo de X, de xa a xb. */
function extrusaoX(pontosZY, xa, xb, m) {
  const forma = new THREE.Shape(pontosZY.map(([z, y]) => new THREE.Vector2(z, y)));
  const geo = new THREE.ExtrudeGeometry(forma, { depth: xb - xa, bevelEnabled: false, curveSegments: 1 });
  geo.rotateY(-Math.PI / 2); // x da forma → +Z do mundo; extrusão → −X
  geo.translate(xb, 0, 0);
  return pecas.sombra(new THREE.Mesh(geo, m));
}

/** Placa vertical no plano YZ (x0–x1) com recorte retangular opcional. */
function placaComRecorte(alvo, x0, x1, y0, y1, z0, z1, rec, m) {
  if (!rec) {
    alvo.add(caixa(x0, y0, z0, x1, y1, z1, m));
    return;
  }
  const ry0 = Math.max(y0, rec.y0);
  const ry1 = Math.min(y1, rec.y1);
  const rz0 = Math.max(z0, rec.z0);
  const rz1 = Math.min(z1, rec.z1);
  if (ry0 > y0) alvo.add(caixa(x0, y0, z0, x1, ry0, z1, m));
  if (ry1 < y1) alvo.add(caixa(x0, ry1, z0, x1, y1, z1, m));
  if (rz0 > z0) alvo.add(caixa(x0, ry0, z0, x1, ry1, rz0, m));
  if (rz1 < z1) alvo.add(caixa(x0, ry0, rz1, x1, ry1, z1, m));
}

/** Moldura (4 barras) no plano YZ. */
function moldura(alvo, x0, x1, y0, y1, z0, z1, larg, m, lados = { cima: true, baixo: true, frente: true, tras: true }) {
  if (lados.baixo) alvo.add(caixa(x0, y0, z0, x1, y0 + larg, z1, m));
  if (lados.cima) alvo.add(caixa(x0, y1 - larg, z0, x1, y1, z1, m));
  if (lados.tras) alvo.add(caixa(x0, y0, z0, x1, y1, z0 + larg, m));
  if (lados.frente) alvo.add(caixa(x0, y0, z1 - larg, x1, y1, z1, m));
}

/** Junta as malhas de um grupo por material (para grupos animados, que o motor não funde). */
function fundirPorMaterial(grupo) {
  grupo.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(grupo.matrixWorld).invert();
  const porMat = new Map();
  const remover = [];
  grupo.traverse((o) => {
    if (o === grupo || !o.isMesh || o.isInstancedMesh || Array.isArray(o.material)) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const nome of Object.keys(g.attributes)) {
      if (!['position', 'normal', 'uv'].includes(nome)) g.deleteAttribute(nome);
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.morphAttributes = {};
    g.clearGroups();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const chave = `${o.material.uuid}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}`;
    if (!porMat.has(chave)) porMat.set(chave, { material: o.material, cast: o.castShadow, rec: o.receiveShadow, geos: [] });
    porMat.get(chave).geos.push(g);
    remover.push(o);
  });
  for (const o of remover) o.parent?.remove(o);
  // tira grupos que ficaram vazios
  for (const filho of [...grupo.children]) if (!filho.isMesh && filho.children.length === 0) grupo.remove(filho);
  for (const { material, cast, rec, geos } of porMat.values()) {
    const geo = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (geos.length > 1) geos.forEach((g) => g.dispose());
    const malha = new THREE.Mesh(geo, material);
    malha.castShadow = cast;
    malha.receiveShadow = rec;
    grupo.add(malha);
  }
  return grupo;
}

/** Material perfurado próprio (repetição pelo tamanho da chapa). */
function matPerfurado(larg, comp, tamTile = 26) {
  const m = mat('chapaPerfurada').clone();
  m.alphaMap = m.alphaMap.clone();
  m.alphaMap.repeat.set(larg / tamTile, comp / tamTile);
  m.alphaMap.needsUpdate = true;
  m.name = `chapaPerfuradaEstufa:${larg}x${comp}`;
  return m;
}

/** Chapa perfurada horizontal (plano XZ) entre x0–x1, z0–z1, na altura y. */
function chapaHorizontal(x0, x1, z0, z1, y, m) {
  const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
  geo.rotateX(-Math.PI / 2);
  const p = new THREE.Mesh(geo, m);
  p.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  p.castShadow = true;
  p.receiveShadow = true;
  return p;
}

/** Largura do conjunto de fitas em x (estira dentro da estufa, como em TRAJETO). */
function larguraFitas(x) {
  const est = TRAJETO.find((n) => n.tipo === 'estiragem') || { x0: X0 + 30, x1: X1 - 20 };
  const t = THREE.MathUtils.clamp((x - est.x0) / (est.x1 - est.x0), 0, 1);
  return MATERIAL.larguraFitasEntrada + (MATERIAL.larguraFitasSaida - MATERIAL.larguraFitasEntrada) * t;
}

/**
 * Altura mínima das fitas ao cruzar a parede de entrada: elas sobem do
 * rolo B3 (godet 1, por baixo) até E1 (por cima) — tangente cruzada.
 */
function yMinimoEntrada() {
  const A = roloPorId.B3;
  const B = roloPorId.E1;
  if (!A || !B) return 86;
  const dx = B.x - A.x;
  const dy = B.y - A.y;
  const d = Math.hypot(dx, dy);
  const ux = dx / d;
  const uy = dy / d;
  const c = (A.r + B.r) / d;
  const s = Math.sqrt(Math.max(0, 1 - c * c));
  const nx = c * ux + s * uy;
  const ny = c * uy - s * ux;
  const p = [A.x + A.r * nx, A.y + A.r * ny];
  const q = [B.x - B.r * nx, B.y - B.r * ny];
  const yEm = (x) => p[1] + ((x - p[0]) * (q[1] - p[1])) / (q[0] - p[0]);
  return Math.min(yEm(X0), yEm(X0 + 2));
}

const suave = (f) => f * f * (3 - 2 * f); // ease in-out

/* ======================================================================= */

export default function criar(ctx) {
  const grupo = new THREE.Group();
  grupo.name = 'estufa';
  const add = (o) => {
    grupo.add(o);
    return o;
  };

  /* ---------------------------- materiais ---------------------------- */
  const mPrata = matCor('#d9dcdf', { metal: 0.35, rug: 0.36 }); // chapa prateada clara (Foto 2)
  const mGrafite = mat('grafite'); // corpo de baixo (Foto 2)
  const mPreto = mat('preto');
  const mIsol = mat('cinzaEscuro'); // forro/isolamento interno [estimativa]
  const mPlaca = mat('cinzaClaro'); // placa interna clara das pontas
  const mAco = mat('aco');
  const mAcoEsc = mat('acoEscuro');
  const mCromo = mat('cromado');
  const mBranco = mat('branco');
  // resistências: escuras frias; brilho laranja sobe quando a tampa abre [estimativa]
  const mResist = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4a3c35'),
    metalness: 0.55,
    roughness: 0.45,
    emissive: new THREE.Color('#ff5a1a'),
    emissiveIntensity: 0,
  });
  mResist.name = 'resistenciaEstufa';

  /* ------------------------- 1. pés e base ------------------------- */
  // pés niveladores e trilhos de base [estimativa: a Foto 2 só mostra pés pretos curtos]
  for (const z of [-58, 58]) {
    add(caixa(X0 + 8, 6, z - 4, X1 - 8, Y_PES, z + 4, mGrafite));
  }
  for (const x of [X0 + 8, X1 - 14]) add(caixa(x, 6, -62, x + 6, Y_PES, 62, mGrafite));
  for (const x of [X0 + 18, X0 + 208, X1 - 208, X1 - 18]) {
    for (const z of [-58, 58]) {
      add(cilY(x, 0, 2, z, 4.6, mPreto, 24)); // sapata
      add(cilY(x, 2, 6, z, 1.1, mAco, 12)); // fuso
      add(cilY(x, 4.2, 5.8, z, 2.2, mAco, 6)); // porca
    }
  }

  /* -------------------- 2. corpo de baixo (preto) -------------------- */
  const perfilCorpo = [
    [-Z_PE_CORPO, Y_PES],
    [Z_PE_CORPO, Y_PES],
    [ZF, Y_CORPO],
    [ZT, Y_CORPO],
  ];
  add(extrusaoX(perfilCorpo, X0, X1, mGrafite));
  // juntas dos painéis (seguem a inclinação das faces)
  const incl = Math.atan2(ZF - Z_PE_CORPO, Y_CORPO - Y_PES);
  const compFace = Math.hypot(ZF - Z_PE_CORPO, Y_CORPO - Y_PES);
  for (const x of [X0 + 120, X0 + 240, X0 + 360, X0 + 480]) {
    for (const lado of [1, -1]) {
      const j = new THREE.Mesh(new THREE.BoxGeometry(0.8, compFace - 4, 0.3), mPreto);
      j.rotation.x = lado * incl;
      const zMeio = lado * (ZF + Z_PE_CORPO) / 2;
      j.position.set(x, (Y_PES + Y_CORPO) / 2 - Math.sin(incl) * 0.18, zMeio + lado * Math.cos(incl) * 0.18);
      add(pecas.sombra(j));
    }
  }
  // friso claro onde a faixa prateada encosta no corpo preto (Foto 2)
  add(caixa(X0, Y_CORPO - 1.2, ZF - 0.5, X1, Y_CORPO + 1, ZF + 0.9, mPrata, 0.4));
  add(caixa(X0, Y_CORPO - 1.2, ZT - 0.9, X1, Y_CORPO + 1, ZT + 0.5, mPrata, 0.4));

  /* ------------------ 3. faixa prateada fixa (65–100) ------------------ */
  add(caixa(X0, Y_CORPO, ZF - ESP, X1, Y_FAIXA, ZF, mPrata)); // frente
  add(caixa(X0, Y_CORPO, ZT, X1, Y_FAIXA_TRAS, ZT + ESP, mPrata)); // trás (sobe até a faixa de trás)
  add(caixa(X0 + 2, Y_FAIXA - 1.5, ZF - 7, X1 - 2, Y_FAIXA, ZF - ESP, mPrata)); // aba de apoio da tampa
  add(caixa(X0 + 2, Y_CORPO, ZT + ESP, X1 - 2, Y_CORPO + 1.5, ZF - ESP, mIsol)); // fundo isolado [estimativa]
  // junta escura logo abaixo do friso da tampa (Foto 2: linha escura)
  add(caixa(X0, Y_FAIXA - 1.4, ZF, X1, Y_FAIXA - 0.4, ZF + 0.15, mPreto));
  // botão redondo (lado da entrada) e caixinha preta (lado da saída) na faixa (Foto 2)
  manopla(grupo, X0 + 58, 81);
  caixinhaPreta(grupo, X1 - 152, 92.5);
  // juntas verticais discretas na chapa de trás [estimativa]
  for (const x of [X0 + 150, X0 + 300, X0 + 450]) add(caixa(x - 0.3, Y_CORPO + 3, ZT - 0.15, x + 0.3, Y_FAIXA_TRAS - 3, ZT, mAcoEsc));

  /* ----------------- 4a. faixa fixa de trás (com o motor) ----------------- */
  // fica acima do plano das fitas (y 108–142, z −82…−50)
  add(caixa(X0, Y_FAIXA_TRAS, ZT, X1, Y_TOPO, Z_DOBR, mPrata));
  // saída de ar do ventilador para dentro da câmara (só aparece com a tampa aberta) [estimativa]
  add(caixa(ESTUFA.motorX - 28, Y_FAIXA_TRAS + 4, Z_DOBR, ESTUFA.motorX + 28, Y_TOPO - 6, Z_DOBR + 0.25, mPreto));
  for (let i = 0; i < 6; i++) {
    const y = Y_FAIXA_TRAS + 7 + i * 4.4;
    add(caixa(ESTUFA.motorX - 27, y, Z_DOBR + 0.25, ESTUFA.motorX + 27, y + 1.2, Z_DOBR + 1.1, mAcoEsc));
  }
  // dobradiças: articulação fixa + aba na faixa de trás [estimativa]
  const xDobradicas = [X0 + 70, X0 + 190, X1 - 190, X1 - 70];
  for (const x of xDobradicas) {
    add(cilX(x - 6, x + 6, Y_TOPO, Z_DOBR, 1.5, mAcoEsc, 16));
    add(caixa(x - 6, Y_TOPO, Z_DOBR - 7, x + 6, Y_TOPO + 0.5, Z_DOBR - 1.2, mAcoEsc));
  }

  /* ---------------------- 5. motor do ventilador ---------------------- */
  motorVentilador(grupo, ESTUFA.motorX, Y_TOPO, (ZT + Z_DOBR) / 2);

  /* ------------------------ 6. pontas (fixas) ------------------------ */
  const yFendaEntrada = Math.min(Y_FITA - 6, yMinimoEntrada() - 4);
  pontaFixa(grupo, X0, +1, yFendaEntrada);
  pontaFixa(grupo, X1, -1, Y_FITA - 7);

  /* ------------------------- rolo de entrada E1 ------------------------- */
  const defE1 = roloPorId.E1;
  if (defE1) {
    const { grupo: gRolo, giro } = pecas.rolo({ raio: defE1.r, comp: defE1.comp, tipo: defE1.tipo || 'cromado' });
    gRolo.position.set(defE1.x, defE1.y, 0);
    fundirPorMaterial(giro);
    add(gRolo);
    ctx.registrarRolo(giro, defE1);
    // suportes pequenos presos na parede da entrada
    const zMancal = defE1.comp / 2 + 1.2 + 3.2;
    for (const lado of [-1, 1]) {
      add(cilZ(defE1.x, defE1.y, lado * (zMancal - 1.8), lado * (zMancal + 1.8), 3.0, mAcoEsc, 20));
      add(caixa(X0 + 2, defE1.y - 8, lado * (zMancal + 1.8), defE1.x + 5, Y_FAIXA - 2.5, lado * (zMancal + 3.2), mAcoEsc));
    }
  }

  /* -------------------- 7. interior: parte de baixo -------------------- */
  // caixa de bicos de baixo [estimativa]
  const xb0 = X0 + 25;
  const xb1 = X1 - 21;
  const zb = 70;
  for (const x of [xb0, xb1]) add(caixa(x - 1, Y_CORPO + 1.5, -zb, x, Y_BICO_INF, zb, mAco));
  for (const s of [-1, 1]) add(caixa(xb0, Y_CORPO + 1.5, s * (zb - 1), xb1, Y_BICO_INF, s * zb, mAco));
  // moldura e chapa perfurada logo abaixo das fitas
  moldura(grupo, xb0, xb1, 0, 0, 0, 0, 0, mAco, {}); // (nada; mantido para clareza)
  add(caixa(xb0, Y_BICO_INF - 0.6, -zb, xb1, Y_BICO_INF, -zb + 2, mAco));
  add(caixa(xb0, Y_BICO_INF - 0.6, zb - 2, xb1, Y_BICO_INF, zb, mAco));
  for (let x = xb0 + 92; x < xb1 - 40; x += 92) add(caixa(x - 0.8, Y_BICO_INF - 0.6, -zb, x + 0.8, Y_BICO_INF, zb, mAco));
  const mPerfInf = matPerfurado(xb1 - xb0, 2 * zb, 24);
  add(chapaHorizontal(xb0, xb1, -zb + 1, zb - 1, Y_BICO_INF - 0.3, mPerfInf));
  // resistências tubulares de baixo [estimativa]
  const zResInf = [-55, -33, -11, 11, 33, 55];
  resistencias(grupo, zResInf, Y_BICO_INF - 11, xb0 + 10, xb1 - 10, mResist, mBranco);
  for (const x of [XM - 110, XM + 110]) add(caixa(x - 1, Y_BICO_INF - 13.6, -62, x + 1, Y_BICO_INF - 12.2, 62, mAco));
  // canais laterais de ar (frente e trás) com fendas de retorno [estimativa]
  add(caixa(xb0, Y_CORPO + 1.5, zb, xb1, 93, ZF - ESP, mIsol));
  add(caixa(xb0, Y_CORPO + 1.5, ZT + ESP, xb1, Y_FAIXA, -zb, mIsol));
  for (let x = xb0 + 30; x < xb1 - 30; x += 48) {
    add(caixa(x, 93, zb + 1.2, x + 30, 93.15, zb + 4.5, mPreto));
    add(caixa(x, Y_FAIXA, -zb - 4.5, x + 30, Y_FAIXA + 0.15, -zb - 1.2, mPreto));
  }

  // pentes de guia das fitas (entrada e saída) [estimativa]
  pente(grupo, X0 + 20, mAco);
  pente(grupo, X1 - 17, mAco);

  /* ------------------------- 4b. tampa (articulada) ------------------------- */
  const articulacao = new THREE.Group();
  articulacao.name = 'estufaTampa';
  articulacao.position.set(0, Y_TOPO, Z_DOBR);
  articulacao.userData.animado = true;
  const tampa = new THREE.Group(); // peças em coordenadas absolutas (tampa fechada)
  tampa.position.set(0, -Y_TOPO, -Z_DOBR);
  articulacao.add(tampa);
  add(articulacao);
  montarTampa(tampa, { mPrata, mGrafite, mPreto, mIsol, mPlaca, mAco, mAcoEsc, mCromo, mResist, mBranco });
  fundirPorMaterial(tampa);

  /* ---------------- 8. molas a gás da tampa [estimativa] ---------------- */
  const molas = [criarMola(X0 + 12), criarMola(X1 - 12)];
  for (const m of molas) {
    add(m.grupo);
    // suporte fixo na face da frente da faixa de trás
    add(caixa(m.x - 1.7, m.B.y - 3, Z_DOBR, m.x + 1.7, m.B.y + 3.5, m.B.z + 0.6, mAcoEsc));
  }

  /* ----------------------------- detalhes de trás ----------------------------- */
  // caixa de ligação das resistências e eletroduto até o piso [estimativa]
  add(caixa(XM - 32, 72, ZT - 7, XM + 32, 98, ZT, mPlaca, 1));
  add(caixa(XM - 30, 74, ZT - 7.2, XM + 30, 96, ZT - 6.9, matCor('#c4c8cb', { metal: 0.2, rug: 0.5 })));
  add(pecas.tuboCotovelos([[XM + 22, 72, ZT - 3.5], [XM + 22, 40, ZT - 3.5], [XM + 22, 3, ZT + 10]], 1.6, mPreto, 6));
  // cabeçotes de termopar na faixa de trás [estimativa]
  for (const x of [X0 + 150, X1 - 150]) {
    add(caixa(x - 3, Y_FAIXA_TRAS + 12, ZT - 4.5, x + 3, Y_FAIXA_TRAS + 18, ZT, mPlaca, 0.6));
    add(cilZ(x, Y_FAIXA_TRAS + 15, ZT - 6, ZT - 4.5, 1.1, mPreto, 12));
  }

  /* ------------------------------ animação ------------------------------ */
  let alvo = 0;
  let f = 0;
  const aplicar = (fr) => {
    const e = suave(fr);
    const th = ANG_ABERTA * e;
    articulacao.rotation.x = -th; // abre levantando a frente
    for (const m of molas) m.atualizar(th);
    mResist.emissiveIntensity = 2.6 * suave(THREE.MathUtils.clamp((fr - 0.1) / 0.9, 0, 1));
  };
  aplicar(0);
  ctx.efeito('abrirTampa', (ativo) => {
    alvo = ativo ? 1 : 0;
  });
  ctx.animar((dt) => {
    if (f === alvo) return;
    f = alvo > f ? Math.min(alvo, f + dt / T_ABRIR) : Math.max(alvo, f - dt / T_FECHAR);
    aplicar(f);
  });

  /* ------------------------------- âncoras ------------------------------- */
  ctx.ancora('estufaEntrada', new THREE.Vector3(X0, Y_FITA, 0));
  ctx.ancora('estufaSaida', new THREE.Vector3(X1, Y_FITA, 0));
  ctx.ancora('estufaTampa', new THREE.Vector3(XM, (Y_FAIXA + Y_TOPO) / 2, ZF));
  ctx.ancora('estufaMotor', new THREE.Vector3(ESTUFA.motorX, Y_TOPO + 40, (ZT + Z_DOBR) / 2));

  return grupo;
}

/* ========================================================================
   Peças da estação
   ======================================================================== */

/** Botão redondo prateado na face da frente (Foto 2). */
function manopla(alvo, x, y) {
  const base = pecas.cilindroEixo('z', 3.4, 0.8, mat('acoEscuro'), { seg: 24 });
  base.position.set(x, y, ZF + 0.4);
  alvo.add(base);
  const corpo = pecas.cilindroEixo('z', 2.6, 2.0, mat('cromado'), { seg: 24 });
  corpo.position.set(x, y, ZF + 1.8);
  alvo.add(corpo);
  const cupula = new THREE.Mesh(new THREE.SphereGeometry(2.6, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('cromado'));
  cupula.scale.set(1, 0.55, 1);
  cupula.rotation.x = Math.PI / 2;
  cupula.position.set(x, y, ZF + 2.8);
  alvo.add(pecas.sombra(cupula));
}

/** Caixinha preta com peça cromada (trinco/visor — função não confirmada, Foto 2). */
function caixinhaPreta(alvo, x, y) {
  alvo.add(caixa(x - 3.2, y - 4.2, ZF, x + 3.2, y + 4.2, ZF + 1.8, mat('preto'), 0.5));
  const c = pecas.cilindroEixo('z', 1.5, 0.8, mat('cromado'), { seg: 20 });
  c.position.set(x, y + 0.6, ZF + 2.0);
  alvo.add(c);
  alvo.add(caixa(x - 0.5, y - 3.2, ZF + 1.8, x + 0.5, y - 1.4, ZF + 2.4, mat('acoEscuro')));
}

/** Motor vertical do ventilador: placa redonda, carcaça aletada e tampa perfurada (Fotos 1 e 2). */
function motorVentilador(alvo, x, y, z) {
  const mMotor = matCor('#b3c3cf', { metal: 0.3, rug: 0.42 });
  alvo.add(cilY(x, y, y + 1.6, z, 15, mat('aco'), 40)); // placa redonda (Foto 1)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    alvo.add(cilY(x + Math.cos(a) * 12.8, y + 1.6, y + 2.4, z + Math.sin(a) * 12.8, 0.8, mat('acoEscuro'), 6));
  }
  alvo.add(cilY(x, y + 1.6, y + 6.5, z, 8, mMotor, 28)); // pescoço/flange
  alvo.add(cilY(x, y + 6.5, y + 8.5, z, 11.6, mMotor, 32));
  const yC0 = y + 8.5;
  const yC1 = y + 33;
  alvo.add(cilY(x, yC0, yC1, z, 10, mMotor, 32)); // carcaça
  // aletas verticais
  const geos = [];
  const nAletas = 22;
  for (let i = 0; i < nAletas; i++) {
    const a = (i / nAletas) * Math.PI * 2;
    const g = new THREE.BoxGeometry(1.7, yC1 - yC0 - 2, 0.6);
    g.translate(10.6, (yC0 + yC1) / 2, 0);
    g.rotateY(a);
    g.translate(x, 0, z);
    geos.push(g);
  }
  alvo.add(pecas.sombra(new THREE.Mesh(mergeGeometries(geos), mMotor)));
  // caixa de ligação virada para trás
  alvo.add(caixa(x - 4.5, yC0 + 10, z - 10.4 - 5.5, x + 4.5, yC0 + 18, z - 9.4, mMotor, 0.8));
  alvo.add(cilZ(x + 2, yC0 + 12, z - 18, z - 15.9, 1, mat('preto'), 10));
  // tampa do ventilador do motor com chapa perfurada em cima
  alvo.add(cilY(x, yC1, yC1 + 7.5, z, 10.8, mMotor, 32));
  alvo.add(cilY(x, yC1 + 7.5, yC1 + 7.7, z, 9.6, mat('preto'), 28));
  const mGrade = matPerfurado(20, 20, 7);
  const grade = new THREE.Mesh(new THREE.CircleGeometry(9.8, 32), mGrade);
  grade.rotation.x = -Math.PI / 2;
  grade.position.set(x, yC1 + 8.2, z);
  alvo.add(pecas.sombra(grade));
  alvo.add(cilY(x, yC1 + 7.5, yC1 + 8.2, z, 10.8, mMotor, 32).translateY(0)); // aro
}

/**
 * Ponta fixa (entrada ou saída): moldura escura + placa interna clara com
 * a fenda das fitas (y yFenda0…yFita+7). `dentro` = +1 na entrada (x0),
 * −1 na saída (x1). Inclui o fechamento sob a faixa de trás.
 */
function pontaFixa(alvo, xFace, dentro, yFenda0) {
  const xa = dentro > 0 ? xFace : xFace - 2;
  const xb = dentro > 0 ? xFace + 2 : xFace;
  const xRec0 = dentro > 0 ? xFace + 0.6 : xFace - 2;
  const xRec1 = dentro > 0 ? xFace + 2 : xFace - 0.6;
  const mEsc = mat('grafite');
  const mClaro = mat('cinzaClaro');
  const fenda = { y0: yFenda0, y1: Y_FAIXA + 10, z0: -Z_FENDA, z1: Z_FENDA };
  // parte fixa de baixo (65–100) — fenda aberta para cima
  moldura(alvo, xa, xb, Y_CORPO, Y_FAIXA, ZT, ZF, 4.5, mEsc, { baixo: true, cima: false, frente: true, tras: true });
  placaComRecorte(alvo, xRec0, xRec1, Y_CORPO + 4.5, Y_FAIXA, ZT + 4.5, ZF - 4.5, { ...fenda, y1: Y_FAIXA + 1 }, mClaro);
  // lábios escuros em volta da fenda
  alvo.add(caixa(xa, fenda.y0 - 1.6, -Z_FENDA - 1.6, xb, fenda.y0, Z_FENDA + 1.6, mEsc));
  alvo.add(caixa(xa, fenda.y0, -Z_FENDA - 1.6, xb, Y_FAIXA, -Z_FENDA, mEsc));
  alvo.add(caixa(xa, fenda.y0, Z_FENDA, xb, Y_FAIXA, Z_FENDA + 1.6, mEsc));
  // fechamento sob a faixa de trás (100–108, atrás da dobradiça)
  alvo.add(caixa(xa, Y_FAIXA, ZT, xb, Y_FAIXA_TRAS, Z_DOBR, mEsc));
}

/** Pente de guia: barra ao longo de Z com pinos verticais entre as fitas [estimativa]. */
function pente(alvo, x, m) {
  const W = larguraFitas(x);
  alvo.add(caixa(x - 1.4, Y_FITA - 9, -ZF + ESP, x + 1.4, Y_FITA - 7, ZF - ESP, m));
  const geos = [];
  const n = NUM_FITAS;
  const r = Math.min(0.16, (W / n) * 0.12);
  for (let i = 0; i <= n; i++) {
    const z = -W / 2 + (i * W) / n;
    const g = new THREE.CylinderGeometry(r, r, 13, 6);
    g.translate(x, Y_FITA - 7 + 6.5, z);
    geos.push(g);
  }
  // pinos mais grossos nas bordas
  for (const z of [-W / 2 - 1.2, W / 2 + 1.2]) {
    const g = new THREE.CylinderGeometry(0.45, 0.45, 13, 10);
    g.translate(x, Y_FITA - 7 + 6.5, z);
    geos.push(g);
  }
  alvo.add(pecas.sombra(new THREE.Mesh(mergeGeometries(geos), mat('cromado'))));
}

/** Resistências tubulares ao longo de X, com terminais cerâmicos [estimativa]. */
function resistencias(alvo, zs, y, xa, xb, mRes, mCer) {
  for (const z of zs) {
    alvo.add(cilX(xa + 3, xb - 3, y, z, 1.1, mRes, 12));
    alvo.add(cilX(xa, xa + 3, y, z, 1.7, mCer, 12));
    alvo.add(cilX(xb - 3, xb, y, z, 1.7, mCer, 12));
  }
}

/** Monta a tampa (coordenadas absolutas com a tampa fechada). */
function montarTampa(t, m) {
  const add = (o) => t.add(o);
  // casco: topo, frente e pontas (sem fundo e sem parede de trás)
  add(caixa(X0, Y_TOPO - ESP, Z_DOBR, X1, Y_TOPO, ZF, m.mPrata)); // topo
  add(caixa(X0, Y_FAIXA, ZF - ESP, X1, Y_TOPO - ESP, ZF, m.mPrata)); // frente
  // pontas da tampa: moldura escura + placa clara; fenda na saída (fitas a y = 101)
  for (const [xa, xb, fenda] of [
    [X0, X0 + ESP, false],
    [X1 - ESP, X1, true],
  ]) {
    const xr0 = xa === X0 ? xa + 0.6 : xa;
    const xr1 = xa === X0 ? xb : xb - 0.6;
    moldura(t, xa, xb, Y_FAIXA, Y_TOPO - ESP, Z_DOBR, ZF - ESP, 4.5, m.mGrafite, { baixo: !fenda, cima: true, frente: true, tras: true });
    const rec = fenda ? { y0: Y_FAIXA - 1, y1: Y_FAIXA + 8, z0: -Z_FENDA, z1: Z_FENDA } : null;
    placaComRecorte(t, xr0, xr1, Y_FAIXA + (fenda ? 0 : 4.5), Y_TOPO - ESP - 4.5, Z_DOBR + 4.5, ZF - ESP - 4.5, rec, m.mPlaca);
    if (fenda) {
      add(caixa(xa, Y_FAIXA + 8, -Z_FENDA - 1.6, xb, Y_FAIXA + 9.6, Z_FENDA + 1.6, m.mGrafite));
      add(caixa(xa, Y_FAIXA, Z_FENDA, xb, Y_FAIXA + 8, ZF - ESP - 4.5, m.mGrafite));
    }
  }
  // forro isolado sob o topo [estimativa]
  add(caixa(X0 + ESP, Y_TOPO - ESP - 3.5, Z_DOBR, X1 - ESP, Y_TOPO - ESP, ZF - ESP, m.mIsol));
  // friso saliente na junta (Foto 2) e friso fino no topo
  add(caixa(X0, Y_FAIXA - 0.4, ZF - 0.4, X1, Y_FAIXA + 3.6, ZF + 2.4, m.mPrata, 1.1));
  add(caixa(X0, Y_TOPO - 1.3, ZF - 0.8, X1, Y_TOPO + 0.6, ZF + 0.9, m.mPrata, 0.6));
  // chapas triangulares prateadas sobre as pontas (Foto 2; função não confirmada)
  const tri = [
    [Z_DOBR + 5, Y_TOPO - ESP],
    [ZF - 5, Y_TOPO - ESP],
    [ZF - 22, Y_TOPO + 23],
  ];
  add(extrusaoX(tri, X0, X0 + 1.2, m.mPrata));
  add(extrusaoX(tri, X1 - 1.2, X1, m.mPrata));
  // abas das dobradiças sobre a tampa [estimativa]
  for (const x of [X0 + 70, X0 + 190, X1 - 190, X1 - 70]) add(caixa(x - 6, Y_TOPO, Z_DOBR + 1.2, x + 6, Y_TOPO + 0.5, Z_DOBR + 7, m.mAcoEsc));

  // letreiro vermelho no centro (texto neutro — sem marca)
  const letreiro = pecas.placa(tex('letreiro', ESTUFA.texto), 240, 30, { transparente: true });
  letreiro.position.set(XM, 122, ZF + 0.06);
  add(letreiro);
  // 2 adesivos amarelos (pares de triângulos) nos cantos de cima — texto ilegível na Foto 2
  const mAdesivo = matTextura(tex('advertencia', 'geral'), { transparente: true });
  const geoAdesivo = new THREE.PlaneGeometry(6.4, 6.4);
  for (const x of [X0 + 9, X0 + 16, X1 - 16, X1 - 9]) {
    const a = new THREE.Mesh(geoAdesivo, mAdesivo);
    a.position.set(x, Y_TOPO - 6.5, ZF + 0.06);
    a.receiveShadow = true;
    add(a);
  }
  // botão redondo (entrada) e caixinha preta (saída) na tampa (Foto 2)
  manopla(t, X0 + 58, 121);
  caixinhaPreta(t, X1 - 152, 128.5);

  // caixa de bicos de cima com chapa perfurada e resistências [estimativa]
  const xa = X0 + 24;
  const xb = X1 - 24;
  const z0 = Z_DOBR + 3.5;
  const z1 = ZF - 6;
  const yTeto = Y_TOPO - ESP - 3.5;
  for (const x of [xa, xb]) add(caixa(x - 1, Y_BICO_SUP, z0, x, yTeto, z1, m.mAco));
  add(caixa(xa, Y_BICO_SUP, z0, xb, yTeto, z0 + 1, m.mAco));
  add(caixa(xa, Y_BICO_SUP, z1 - 1, xb, yTeto, z1, m.mAco));
  add(caixa(xa, Y_BICO_SUP - 0.6, z0, xb, Y_BICO_SUP, z0 + 2, m.mAco));
  add(caixa(xa, Y_BICO_SUP - 0.6, z1 - 2, xb, Y_BICO_SUP, z1, m.mAco));
  for (let x = xa + 92; x < xb - 40; x += 92) add(caixa(x - 0.8, Y_BICO_SUP - 0.6, z0, x + 0.8, Y_BICO_SUP, z1, m.mAco));
  add(chapaHorizontal(xa, xb, z0 + 1, z1 - 1, Y_BICO_SUP - 0.3, matPerfurado(xb - xa, z1 - z0, 24)));
  resistencias(t, [-36, -16, 4, 24, 44, 62], Y_BICO_SUP + 10, xa + 10, xb - 10, m.mResist, m.mBranco);
  // suportes das molas a gás na tampa
  for (const x of [X0 + 12, X1 - 12]) {
    add(caixa(x - 1.7, PONTO_MOLA.y - 2, PONTO_MOLA.z - 2.2, x + 1.7, yTeto, PONTO_MOLA.z + 2.2, m.mAcoEsc));
  }
}

/* ponto de fixação da mola na tampa (tampa fechada) e na faixa de trás */
const PONTO_MOLA = { y: 130, z: -10 };
const BASE_MOLA = { y: 112, z: -46 };

/** Mola a gás entre a faixa fixa de trás (B) e a tampa (P) [estimativa]. */
function criarMola(x) {
  const B = new THREE.Vector3(x, BASE_MOLA.y, BASE_MOLA.z);
  const dy = PONTO_MOLA.y - Y_TOPO;
  const dz = PONTO_MOLA.z - Z_DOBR;
  const L_CAMISA = 29;
  const L_HASTE = 38;
  const g = new THREE.Group();
  g.name = 'molaTampa';
  g.userData.animado = true;
  g.position.copy(B);
  const corpo = new THREE.Group();
  const camisa = pecas.cilindroEixo('y', 1.7, L_CAMISA, mat('preto'), { seg: 20 });
  camisa.position.y = L_CAMISA / 2;
  corpo.add(camisa);
  const ponteira = pecas.cilindroEixo('y', 1.25, 2, mat('aco'), { seg: 16 });
  ponteira.position.y = L_CAMISA + 0.6;
  corpo.add(ponteira);
  const olhalB = pecas.cilindroEixo('x', 1.6, 3.4, mat('aco'), { seg: 16 });
  corpo.add(olhalB);
  g.add(corpo);
  fundirPorMaterial(corpo);
  const haste = new THREE.Group();
  const h = pecas.cilindroEixo('y', 0.75, L_HASTE, mat('cromado'), { seg: 14 });
  h.position.y = L_HASTE / 2;
  haste.add(h);
  const olhalP = pecas.cilindroEixo('x', 1.6, 3.4, mat('aco'), { seg: 16 });
  olhalP.position.y = L_HASTE;
  haste.add(olhalP);
  g.add(haste);
  fundirPorMaterial(haste);
  const atualizar = (th) => {
    const c = Math.cos(th);
    const s = Math.sin(th);
    const py = Y_TOPO + dy * c + dz * s;
    const pz = Z_DOBR - dy * s + dz * c;
    const vy = py - B.y;
    const vz = pz - B.z;
    const L = Math.hypot(vy, vz);
    g.rotation.x = Math.atan2(vz, vy);
    haste.position.y = L - L_HASTE;
  };
  return { grupo: g, x, B, atualizar };
}
