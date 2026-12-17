/* =====================================================================
   ESTAÇÃO 1 — EXTRUSORA (x 0–757) + armário elétrico atrás
   ---------------------------------------------------------------------
   Motor azul → capa amarela do acoplamento → redutor → garganta preta
   (funil, carregador a vácuo, ciclone e alimentador de aparas em cima)
   → cilindro com capas de alumínio (5 zonas) → trocador de tela
   hidráulico → adaptador → matriz plana. O filme sai do lábio em
   (740, 100) e desce na vertical para o tanque: nada desta estação fica
   embaixo do lábio.

   Fontes: Foto 2 (aparência e cores) e Foto 1 (proporções).
   Posições absolutas em cm, tiradas de EXTRUSORA (layout.js).
   [estimativa] = não aparece nas fotos (lado de trás, roteamento de
   cabos e mangueiras, montagem do cilindro hidráulico, peças internas).
   ===================================================================== */
import * as THREE from 'three';
import { EXTRUSORA as E, CENARIO_POS, DUTO } from '../layout.js';
import * as P from '../pecas.js';
import { mat, matCor, matTextura } from '../materiais.js';
import { tex } from '../texturas.js';

const TAU = Math.PI * 2;
const GRAU = Math.PI / 180;
const Y_EIXO = E.eixoCilindro.y; // 112 — eixo do cilindro/rosca
const R_CAPA = E.cilindro.raio + 3; // capas de alumínio sobre as resistências (mais grossas que a garganta, Foto 2)
const CURSO_TELA = 30; // curso da placa do trocador de tela (cm)

/* ------------------------------ auxiliares ------------------------------ */

function materiais() {
  // material das chapas perfuradas do suporte da matriz (furos ~1,2 cm; UV em cm)
  const perfurada = mat('chapaPerfurada').clone();
  perfurada.alphaMap = perfurada.alphaMap.clone();
  perfurada.alphaMap.repeat.set(0.08, 0.08);
  perfurada.alphaMap.needsUpdate = true;
  return {
    base: mat('cinzaEscuro'),
    motor: mat('azulMotor'),
    amarelo: mat('amarelo'),
    claro: mat('cinzaClaro'),
    preto: mat('preto'),
    grafite: mat('grafite'),
    aco: mat('aco'),
    acoEscuro: mat('acoEscuro'),
    aluminio: mat('aluminio'),
    branco: mat('branco'),
    tubo: mat('tubo'),
    latao: mat('latao'),
    friso: matCor('#8f959b', { metal: 0.3, rug: 0.5 }), // mesmo friso de pecas.gabinete
    inox: matCor('#ccd1d5', { metal: 0.5, rug: 0.34 }), // funil, ciclone, carregador (Foto 2: cinza-claro metálico)
    borracha: matCor('#1f2124', { metal: 0.0, rug: 0.7 }),
    cabo: matCor('#232528', { metal: 0.05, rug: 0.6 }),
    vidro: matCor('#2c3a44', { metal: 0.25, rug: 0.12 }),
    oleo: matCor('#b8862a', { metal: 0.1, rug: 0.2 }),
    alavanca: matCor('#c8302c', { metal: 0.1, rug: 0.45 }),
    tela: matCor('#3b4046', { metal: 0.6, rug: 0.5 }),
    perfurada,
    fundoPainel: new THREE.MeshStandardMaterial({ color: '#25282c', metalness: 0.3, roughness: 0.6, side: THREE.DoubleSide }),
    plaqueta: matTextura(tex('plaqueta')),
    placaEscura: matTextura(texPlacaEscura()),
    controladores: matTextura(tex('controladores', 8)),
    veneziana: matTextura(tex('veneziana', '#c3c8cc')),
  };
}

/** Placa escura com traços claros ilegíveis (Foto 2: placa escura no suporte da matriz; sem texto). */
function texPlacaEscura() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = '#2a2d31';
  g.fillRect(0, 0, 256, 96);
  g.strokeStyle = '#5b6066';
  g.lineWidth = 4;
  g.strokeRect(5, 5, 246, 86);
  g.fillStyle = '#a7adb3';
  g.fillRect(26, 26, 140, 14);
  g.fillStyle = '#80868c';
  g.fillRect(26, 52, 204, 6);
  g.fillRect(26, 65, 150, 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const suave = (x) => x * x * (3 - 2 * x);

/** Cabeça de parafuso sextavada com eixo 'x' | 'y' | 'z'. */
function parafuso(eixo, r, h, material) {
  return P.cilindroEixo(eixo, r, h, material, { seg: 6 });
}

/** n parafusos em círculo em volta de um eixo, centrados em `centro`. */
function anelParafusos(add, eixo, centro, raio, n, rCab, h, material, fase = 0) {
  for (let i = 0; i < n; i++) {
    const a = fase + (i / n) * TAU;
    const c = Math.cos(a) * raio;
    const s = Math.sin(a) * raio;
    const p = parafuso(eixo, rCab, h, material);
    if (eixo === 'x') p.position.set(centro[0], centro[1] + c, centro[2] + s);
    else if (eixo === 'y') p.position.set(centro[0] + c, centro[1], centro[2] + s);
    else p.position.set(centro[0] + c, centro[1] + s, centro[2]);
    add(p);
  }
}

/** Plano (face +Z) centrado, com material dado. */
function plano(larg, alt, material) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(larg, alt), material);
  m.receiveShadow = true;
  return m;
}

/** Setor de anel extrudado ao longo de X (de x=0 a x=comp). Ângulos medidos no plano (−z, y). */
function setorAnelX(rIn, rOut, a0, a1, comp, material) {
  const s = new THREE.Shape();
  s.moveTo(Math.cos(a0) * rOut, Math.sin(a0) * rOut);
  s.absarc(0, 0, rOut, a0, a1, false);
  s.lineTo(Math.cos(a1) * rIn, Math.sin(a1) * rIn);
  s.absarc(0, 0, rIn, a1, a0, true);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: comp, bevelEnabled: false, curveSegments: 24 });
  geo.rotateY(Math.PI / 2);
  return P.sombra(new THREE.Mesh(geo, material));
}

/** Cilindro com nervuras longitudinais ao longo de X (de x=0 a x=comp). */
function cilindroNervuradoX(raio, comp, nervuras, altura, material) {
  const forma = new THREE.Shape();
  const passo = TAU / nervuras;
  const rv = raio - altura;
  const pts = [];
  for (let j = 0; j < nervuras; j++) {
    const a = j * passo;
    pts.push([a, rv], [a + passo * 0.32, rv], [a + passo * 0.42, raio], [a + passo * 0.9, raio]);
  }
  pts.forEach(([a, r], i) => {
    if (i === 0) forma.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else forma.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  });
  forma.closePath();
  const geo = new THREE.ExtrudeGeometry(forma, { depth: comp, bevelEnabled: false, curveSegments: 1 });
  geo.rotateY(Math.PI / 2);
  return P.sombra(new THREE.Mesh(geo, material));
}

/* ------------------------------- 1. base ------------------------------- */

function criarBase(add, M) {
  const B = E.base;
  const yPe = 4; // pés niveladores
  const aba = 7;
  const esp = 0.9;
  const alt = B.altura - yPe;
  const comp = B.x1 - B.x0;
  // longarinas em perfil U, alma para fora (Foto 2: base em perfil cinza-escuro)
  const frente = P.perfilU(comp, alt, aba, esp, M.base);
  frente.position.set(B.x0, yPe, B.z1 - aba);
  add(frente);
  const tras = P.perfilU(comp, alt, aba, esp, M.base);
  tras.rotation.x = Math.PI; // alma para −Z
  tras.position.set(B.x0, yPe + alt, B.z0 + aba);
  add(tras);
  // chapas de fechamento das pontas
  add(P.caixaEntre(B.x0 - 1.2, yPe, B.z0, B.x0, B.altura, B.z1, M.base));
  add(P.caixaEntre(B.x1, yPe, B.z0, B.x1 + 1.2, B.altura, B.z1, M.base));
  const zi0 = B.z0 + aba;
  const zi1 = B.z1 - aba;
  // travessas com topo em y = 22
  for (const x of [172, 196, 287, 352, 412, 492, 560, 612, 682]) {
    add(P.caixaEntre(x - 3, B.altura - 9, zi0, x + 3, B.altura, zi1, M.base));
  }
  // reforços verticais dentro dos perfis (Foto 2: chapas verticais na frente da base)
  for (const x of [17, 172, 287, 412, 492, 612, 682]) {
    add(P.caixaEntre(x - 0.6, yPe + esp, zi1, x + 0.6, B.altura - esp, B.z1 - esp, M.base));
    add(P.caixaEntre(x - 0.6, yPe + esp, B.z0 + esp, x + 0.6, B.altura - esp, zi0, M.base));
  }
  // cama rebaixada do motor, entre as longarinas (o motor tem raio 31 com eixo em y = 52)
  for (const x of [17, 48, 128]) add(P.caixaEntre(x - 3, 6, zi0, x + 3, 12, zi1, M.base));
  add(P.caixaEntre(20, 12, -34, 160, 17, 34, M.base));
  // pés niveladores [estimativa: quantidade]
  for (const x of [24, 180, 300, 430, 560, 676]) {
    for (const z of [B.z0 + 3.5, B.z1 - 3.5]) {
      const sapata = P.cilindroEixo('y', 5, 1.6, M.preto, { seg: 20 });
      sapata.position.set(x, 0.8, z);
      add(sapata);
      const fuso = P.cilindroEixo('y', 1.2, 3, M.aco, { seg: 10 });
      fuso.position.set(x, 3.1, z);
      add(fuso);
      const porca = parafuso('y', 2.3, 1.3, M.aco);
      porca.position.set(x, 3.3, z);
      add(porca);
    }
  }
}

/* --------------------------- 2. motor principal --------------------------- */

function criarMotor(add, M) {
  const { x0, x1, y, raio } = E.motor;
  const comp = x1 - x0;
  const motor = P.motorEletrico({ raio, comp, material: M.motor, aletas: 28, caixaLigacao: false, pes: true });
  motor.position.set(x0, y, 0);
  add(motor);
  // caixa de ligação grande em cima, do lado do acoplamento (Foto 2)
  const xc = x0 + comp * 0.7;
  const yt = y + raio;
  add(P.caixaEntre(xc - 10, yt - 3, -9, xc + 10, yt + 4, 9, M.motor, 0.8));
  add(P.caixaEntre(xc - 16, yt + 3, -15, xc + 16, yt + 23, 15, M.motor, 1.5));
  add(P.caixaEntre(xc - 17, yt + 23, -16, xc + 17, yt + 26, 16, M.motor, 1));
  for (const [dx, dz] of [[-14, 13], [14, 13], [-14, -13], [14, -13]]) {
    const p = parafuso('y', 0.9, 0.8, M.aco);
    p.position.set(xc + dx, yt + 26.4, dz);
    add(p);
  }
  // prensa-cabo e eletroduto descendo por trás até a base [estimativa]
  const gl = P.cilindroEixo('z', 2.4, 3, M.preto, { seg: 16 });
  gl.position.set(xc, yt + 12, -16.5);
  add(gl);
  add(P.tuboCurvo([[xc, yt + 12, -17], [xc, yt + 11, -24], [xc, yt - 10, -34], [xc, 30, -35], [xc, 16, -33]], 1.8, M.cabo, { seg: 40, radial: 10 }));
}

/* ------------------------ 3. capa do acoplamento ------------------------ */

function criarAcoplamento(add, M) {
  const { x0, x1, y, raio } = E.acoplamento;
  // capa amarela nervurada (Foto 2)
  const capa = cilindroNervuradoX(raio, x1 - x0 - 3, 24, 1.5, M.amarelo);
  capa.position.set(x0 + 1.5, y, 0);
  add(capa);
  for (const x of [x0 + 0.9, x1 - 0.9]) {
    const f = P.cilindroEixo('x', raio + 0.6, 1.8, M.amarelo, { seg: 48 });
    f.position.set(x, y, 0);
    add(f);
  }
  // pé da capa até a base (Foto 2: o amarelo desce até a base)
  add(P.caixaEntre(x0 + 7, E.base.altura + 1.2, -14, x1 - 7, y - raio + 4, 14, M.amarelo, 0.6));
  add(P.caixaEntre(x0 + 3, E.base.altura, -18, x1 - 3, E.base.altura + 1.2, 18, M.base));
}

/* ------------------------------ 4. redutor ------------------------------ */

function criarRedutor(add, M) {
  const R = E.redutor;
  const yE = Y_EIXO;
  // sapata e carcaça cinza-clara (Foto 2)
  add(P.caixaEntre(R.x0 - 2, R.y0, R.z0 - 2, R.x1 + 2, R.y0 + 5, R.z1 + 2, M.claro, 0.8));
  add(P.caixaEntre(R.x0, R.y0 + 5, R.z0, R.x1, R.y1, R.z1, M.claro, 2.5));
  // flange de divisão da carcaça com parafusos [estimativa]
  add(P.caixaEntre(R.x0 - 1.5, 88, R.z0 - 1.5, R.x1 + 1.5, 92, R.z1 + 1.5, M.claro, 0.6));
  for (const z of [R.z0 - 0.9, R.z1 + 0.9]) {
    for (let x = R.x0 + 9; x < R.x1 - 4; x += 15) {
      const p = parafuso('y', 0.9, 1.4, M.aco);
      p.position.set(x, 92.6, z);
      add(p);
    }
  }
  // cubo do mancal axial na face −X, no eixo do cilindro (Foto 1)
  const cubo = P.cilindroEixo('x', 21, 6, M.claro, { seg: 40 });
  cubo.position.set(R.x0 - 3, yE, 0);
  add(cubo);
  const tampa = P.cilindroEixo('x', 14, 4, M.claro, { seg: 32 });
  tampa.position.set(R.x0 - 8, yE, 0);
  add(tampa);
  anelParafusos(add, 'x', [R.x0 - 6.4, yE, 0], 17.5, 8, 1.2, 1.2, M.aco, TAU / 16);
  // tampas de mancal redondas nas faces da frente e de trás (Foto 1) [estimativa: posição]
  for (const s of [-1, 1]) {
    const z = s * (R.z1 + 1.5);
    const t1 = P.cilindroEixo('z', 13, 3, M.claro, { seg: 32 });
    t1.position.set(222, 60, z);
    add(t1);
    anelParafusos(add, 'z', [222, 60, z + s * 1.8], 10.5, 6, 0.9, 0.8, M.aco);
    const t2 = P.cilindroEixo('z', 10, 3, M.claro, { seg: 32 });
    t2.position.set(264, 70, z);
    add(t2);
    anelParafusos(add, 'z', [264, 70, z + s * 1.8], 8, 6, 0.8, 0.8, M.aco);
  }
  // olhais de içamento no topo
  for (const [x, z] of [[200, -30], [200, 30], [283, -30], [283, 30]]) {
    const b = P.cilindroEixo('y', 2.6, 1.5, M.aco, { seg: 12 });
    b.position.set(x, R.y1 + 0.75, z);
    add(b);
    const olhal = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.7, 8, 20), M.aco);
    olhal.position.set(x, R.y1 + 4.2, z);
    add(P.sombra(olhal));
  }
  // respiro / bujão de enchimento de óleo no topo [estimativa]
  const resp = P.cilindroEixo('y', 2.2, 4, M.aco, { seg: 12 });
  resp.position.set(242, R.y1 + 2, -12);
  add(resp);
  const respT = P.cilindroEixo('y', 3, 1.6, M.preto, { seg: 16 });
  respT.position.set(242, R.y1 + 4.8, -12);
  add(respT);
  // placa de identificação no alto da frente (Foto 2: placa escura no alto do redutor; texto ilegível)
  const plaq = plano(22, 13.75, M.plaqueta);
  plaq.position.set(241, 116, R.z1 + 0.15);
  add(plaq);
  // visor de nível de óleo e bujão de dreno [estimativa]
  const aroV = P.cilindroEixo('z', 3, 1, M.aco, { seg: 20 });
  aroV.position.set(272, 42, R.z1 + 0.5);
  add(aroV);
  const visor = P.cilindroEixo('z', 2, 0.6, M.oleo, { seg: 20 });
  visor.position.set(272, 42, R.z1 + 1.1);
  add(visor);
  const dreno = parafuso('z', 1.6, 1.4, M.aco);
  dreno.position.set(200, 32, R.z1 + 0.7);
  add(dreno);
}

/* --------------------------- 5. garganta (boca) --------------------------- */

function criarGarganta(add, M) {
  const G = E.garganta;
  const yE = Y_EIXO;
  const corpo = P.cilindroEixo('x', G.raio, G.x1 - G.x0, M.preto, { seg: 40 });
  corpo.position.set((G.x0 + G.x1) / 2, yE, 0);
  add(corpo);
  const flanges = [
    [G.x0, G.x0 + 5, G.raio + 4],
    [G.x1 - 4, G.x1, G.raio + 3],
  ];
  for (const [xa, xb, r] of flanges) {
    const f = P.cilindroEixo('x', r, xb - xa, M.acoEscuro, { seg: 40 });
    f.position.set((xa + xb) / 2, yE, 0);
    add(f);
  }
  anelParafusos(add, 'x', [G.x0 + 5.6, yE, 0], G.raio + 2, 10, 1.1, 1.2, M.aco);
  anelParafusos(add, 'x', [G.x1 - 4.6, yE, 0], G.raio + 1.5, 10, 1, 1.2, M.aco, TAU / 20);
  // camisa de água: 2 tubos brancos descendo até a base (Foto 2)
  for (const x of [304, 336]) {
    add(P.cilindroEntre([x, 101.5, 9.5], [x, 97, 14], 2.4, M.latao, 12));
    add(P.tuboCotovelos([[x, 99, 12], [x, 94.5, 17], [x, 15, 17]], 1.7, M.tubo, 3));
    // válvula de esfera com alavanca vermelha (Foto 2: pontos vermelhos perto da base) [estimativa: tipo]
    const corpoV = P.cilindroEixo('y', 2.7, 6, M.latao, { seg: 12 });
    corpoV.position.set(x, 40, 17);
    add(corpoV);
    const haste = P.cilindroEixo('z', 0.6, 3, M.aco, { seg: 8 });
    haste.position.set(x, 40, 20.2);
    add(haste);
    add(P.caixaEntre(x - 0.8, 39, 21.5, x + 0.8, 50, 23, M.alavanca, 0.3));
  }
}

/* -------------------------------- 6. funil -------------------------------- */

function criarFunil(add, M) {
  const F = E.funil;
  const { x, z } = F;
  // sela sobre a garganta + pescoço quadrado 20 × 20 + flange
  add(P.caixaEntre(x - 14, 118, z - 14, x + 14, F.yBoca + 2, z + 14, M.inox));
  add(P.caixaEntre(x - 10, F.yBoca + 2, z - 10, x + 10, F.yCone0, z + 10, M.inox));
  add(P.caixaEntre(x - 13, F.yCone0 - 2.5, z - 13, x + 13, F.yCone0, z + 13, M.inox));
  // gaveta de fechamento no pescoço com manopla [estimativa]
  add(P.caixaEntre(x - 8, 140, z - 22, x + 8, 141.2, z - 10, M.aco));
  const man = P.cilindroEixo('z', 0.8, 5, M.aco, { seg: 8 });
  man.position.set(x, 140.6, z - 24.5);
  add(man);
  const bola = new THREE.Mesh(new THREE.SphereGeometry(1.6, 12, 8), M.preto);
  bola.position.set(x, 140.6, z - 27.5);
  add(P.sombra(bola));
  // cone + corpo cilíndrico + tampa (Fotos 1 e 2)
  const cone = P.cilindroEixo('y', 10, F.yCone1 - F.yCone0, M.inox, { raioTopo: F.raio, seg: 40 });
  cone.position.set(x, (F.yCone0 + F.yCone1) / 2, z);
  add(cone);
  const corpo = P.cilindroEixo('y', F.raio, F.yTopo - F.yCone1, M.inox, { seg: 48 });
  corpo.position.set(x, (F.yCone1 + F.yTopo) / 2, z);
  add(corpo);
  for (const y of [F.yCone1, F.yTopo - 1]) {
    const anel = P.cilindroEixo('y', F.raio + 0.8, 1.6, M.inox, { seg: 48 });
    anel.position.set(x, y, z);
    add(anel);
  }
  const tampa = P.cilindroEixo('y', F.raio + 1, 2, M.inox, { seg: 48 });
  tampa.position.set(x, F.yTopo + 1, z);
  add(tampa);
  // visor de inspeção na frente do corpo
  const yv = 241;
  const vidro = plano(9, 16, M.vidro);
  vidro.position.set(x, yv, z + F.raio + 0.3);
  add(vidro);
  const moldura = [
    [12, 1.5, 0, 8.75],
    [12, 1.5, 0, -8.75],
    [1.5, 16, -5.25, 0],
    [1.5, 16, 5.25, 0],
  ];
  for (const [w, h, dx, dy] of moldura) {
    add(P.caixaEntre(x + dx - w / 2, yv + dy - h / 2, z + F.raio - 0.6, x + dx + w / 2, yv + dy + h / 2, z + F.raio + 0.8, M.inox));
  }
}

/* --------------------------- 7. carregador a vácuo --------------------------- */

function criarCarregador(add, M) {
  const C = E.carregador;
  const { x, z } = E.funil;
  const cil = (r, h, y, material) => {
    const o = P.cilindroEixo('y', r, h, material, { seg: 40 });
    o.position.set(x, y, z);
    add(o);
  };
  cil(C.raio + 2.5, 3, C.y0 + 1.5, M.inox); // flange de assento 270–273
  cil(C.raio, 45, C.y0 + 25.5, M.inox); // corpo 273–318
  cil(C.raio + 1, 2.4, 319.2, M.acoEscuro); // cinta com fechos
  cil(18, 10, 325.4, M.claro); // cabeçote do motor de vácuo
  cil(18.3, 3, 325.4, M.grafite); // faixa de ventilação do motor
  cil(12.5, C.y1 - 330.4, (330.4 + C.y1) / 2, M.claro); // tampa do motor até y1
  // fechos da cinta
  for (const a of [0.4, 0.4 + Math.PI]) {
    const f = P.caixa(2.6, 6, 1.6, M.aco, 0.3);
    f.position.set(x + Math.cos(a) * (C.raio + 1.6), 316.5, z + Math.sin(a) * (C.raio + 1.6));
    f.rotation.y = -a + Math.PI / 2;
    add(f);
  }
  // bocal lateral de entrada do material, virado para o big bag
  const [lx, , lz] = CENARIO_POS.bigBag.lanca;
  const d = new THREE.Vector3(lx - x, 0, lz - z).normalize();
  const yb = 303;
  const dir = new THREE.Vector3(d.x * Math.cos(25 * GRAU), Math.sin(25 * GRAU), d.z * Math.cos(25 * GRAU));
  const pIn = new THREE.Vector3(x + d.x * (C.raio - 3), yb, z + d.z * (C.raio - 3));
  const pOut = new THREE.Vector3(x + d.x * C.raio, yb, z + d.z * C.raio).addScaledVector(dir, 8);
  add(P.cilindroEntre(pIn, pOut, 3.1, M.inox, 20));
  add(P.cilindroEntre(pOut.clone().addScaledVector(dir, -2.6), pOut.clone().addScaledVector(dir, 0.3), 3.7, M.aco, 20));
  return { pOut, dir };
}

/** Mangueira branca do carregador até a lança do big bag + lança rígida [estimativa: trajeto]. */
function criarMangueiraMateriaPrima(add, M, saida) {
  const [lx, ly, lz] = CENARIO_POS.bigBag.lanca;
  const A = saida.pOut.clone().addScaledVector(saida.dir, -1.5); // começa dentro do bocal
  const h = new THREE.Vector3(lx - A.x, 0, lz - A.z);
  const L = h.length();
  h.normalize();
  // perfil (distância horizontal, altura): sobe um pouco, faz a curva e desce até a lança
  const perfil = [
    [0, A.y],
    [7, A.y + 4],
    [18, A.y + 12],
    [34, A.y + 17],
    [52, A.y + 14],
    [76, A.y - 4],
    [102, A.y - 38],
    [126, A.y - 80],
    [146, A.y - 120],
    [L - 9, ly + 34],
    [L - 1, ly + 16],
  ];
  const pts = perfil.map(([s, y]) => [A.x + h.x * s, y, A.z + h.z * s]);
  pts.push([lx, ly + 6, lz], [lx, ly - 2, lz]);
  add(P.mangueiraEspiral(pts, 2.5, { cor: '#eef0f0', passo: 2.6 }));
  // lança de sucção dentro do big bag (o big bag é de outra estação)
  add(P.cilindroEntre([lx, ly + 2, lz], [lx, ly - 7, lz], 3.3, M.aco, 20)); // luva da mangueira
  add(P.cilindroEntre([lx, ly - 7, lz], [lx, 66, lz], 2.6, M.aco, 20));
  add(P.cilindroEntre([lx, 66, lz], [lx, 58, lz], 3.4, M.aco, 20)); // ponteira
  add(P.cilindroEntre([lx, 72, lz], [lx, 67, lz], 3.5, M.acoEscuro, 20)); // entrada de ar da ponteira
}

/* -------------------------------- 8. ciclone -------------------------------- */

function criarCiclone(add, M) {
  const C = E.ciclone;
  const { x, z } = C;
  // bocal do duto: ponto exato da descida do duto de aspiração (layout.js)
  const desc = DUTO.descidas.find((d) => d.id === 'ciclone');
  const yBocal = desc ? desc.para[1] : 292;
  const cone = P.cilindroEixo('y', 5, C.yCil0 - C.yCone0, M.inox, { raioTopo: C.raio, seg: 36 });
  cone.position.set(x, (C.yCone0 + C.yCil0) / 2, z);
  add(cone);
  const corpo = P.cilindroEixo('y', C.raio, C.yTopo - C.yCil0, M.inox, { seg: 40 });
  corpo.position.set(x, (C.yCil0 + C.yTopo) / 2, z);
  add(corpo);
  const anel = P.cilindroEixo('y', C.raio + 0.8, 1.6, M.inox, { seg: 40 });
  anel.position.set(x, C.yCil0, z);
  add(anel);
  const tampa = P.cilindroEixo('y', C.raio + 1.5, 2, M.inox, { seg: 40 });
  tampa.position.set(x, C.yTopo + 1, z);
  add(tampa);
  anelParafusos(add, 'y', [x, C.yTopo + 2.4, z], C.raio - 0.5, 8, 0.8, 0.8, M.aco);
  // bocal vertical de entrada r = 8 de yTopo até EXATAMENTE yBocal (encaixe do duto)
  const bocal = P.cilindroEixo('y', 8, yBocal - C.yTopo, M.inox, { seg: 32 });
  bocal.position.set(x, (C.yTopo + yBocal) / 2, z);
  add(bocal);
  const flBocal = P.cilindroEixo('y', 10.5, 2, M.inox, { seg: 32 });
  flBocal.position.set(x, yBocal - 1, z);
  add(flBocal);
  // descarga inferior para o alimentador de aparas
  const fl = P.cilindroEixo('y', 6.5, 2, M.inox, { seg: 24 });
  fl.position.set(x, C.yCone0 - 0.5, z);
  add(fl);
  add(P.cilindroEntre([x, C.yCone0, z], [x, 163, z + 4], 4.2, M.inox, 20));
  add(P.cilindroEntre([x, 173, z + 1.3], [x, 169, z + 2.4], 4.9, M.borracha, 20)); // luva flexível
}

/* ------------------------- 9. alimentador de aparas ------------------------- */

function criarAlimentador(add, M) {
  const A = E.alimentadorAparas;
  const zc = (A.z0 + A.z1) / 2;
  // tambor branco (Foto 2: peça redonda branca junto ao funil)
  const tambor = P.cilindroEixo('z', A.raio, A.z1 - A.z0 - 3, M.branco, { seg: 40 });
  tambor.position.set(A.x, A.y, zc);
  add(tambor);
  for (const zt of [A.z0 + 0.75, A.z1 - 0.75]) {
    const t = P.cilindroEixo('z', A.raio + 1, 1.5, M.branco, { seg: 40 });
    t.position.set(A.x, A.y, zt);
    add(t);
  }
  anelParafusos(add, 'z', [A.x, A.y, A.z1 + 0.3], A.raio - 1.2, 8, 0.8, 0.8, M.aco);
  const mancal = P.cilindroEixo('z', 5.5, 3.5, M.aco, { seg: 24 });
  mancal.position.set(A.x, A.y, A.z1 + 1.75);
  add(mancal);
  // motorredutor azul pequeno na ponta da frente (Foto 2)
  const mr = P.motorredutor({ raioMotor: 5.2, compMotor: 15, material: M.motor, caixaRed: [12, 12, 9] });
  mr.rotation.y = Math.PI; // saída para −Z (entra no tambor), corpo para a frente
  mr.position.set(A.x, A.y, A.z1 + 4);
  add(mr);
  // calha do tambor até o pescoço do funil
  add(P.caixaEntre(E.funil.x + 9, 136, -5, A.x - 7, 146, 5, M.inox));
}

/* ------------------------- 10. cilindro e resistências ------------------------- */

function criarCilindro(add, M) {
  const C = E.cilindro;
  const yE = Y_EIXO;
  // cilindro de aço (aparece só nas pontas, entre a garganta e o trocador)
  const nu = P.cilindroEixo('x', C.raio, C.x1 - C.x0, M.aco, { seg: 32 });
  nu.position.set((C.x0 + C.x1) / 2, yE, 0);
  add(nu);
  const xa = C.x0 + 4;
  const xb = C.x1 - 5;
  const passo = (xb - xa) / C.zonas;
  const caixas = [];
  for (let i = 0; i < C.zonas; i++) {
    const c0 = xa + i * passo + 1.1;
    const c1 = xa + (i + 1) * passo - 1.1;
    // capa de alumínio de cada zona de aquecimento (Foto 2)
    const capa = P.cilindroEixo('x', R_CAPA, c1 - c0, M.aluminio, { seg: 48 });
    capa.position.set((c0 + c1) / 2, yE, 0);
    add(capa);
    // caixa de ligação da resistência em cima (a da zona 1 fica fora do alimentador de aparas)
    const xc = i === 0 ? xa + passo * 0.82 : (c0 + c1) / 2;
    caixas.push(xc);
    add(P.caixaEntre(xc - 4.5, yE + R_CAPA - 1.5, -3.5, xc + 4.5, yE + R_CAPA + 4.5, 3.5, M.aco, 0.6));
    const pc = P.cilindroEixo('z', 1.3, 2, M.preto, { seg: 10 });
    pc.position.set(xc, yE + R_CAPA + 1.8, -4.4);
    add(pc);
  }
  // cintas escuras entre as zonas e nas pontas
  for (let i = 0; i <= C.zonas; i++) {
    const cinta = P.cilindroEixo('x', R_CAPA + 0.8, 2.2, M.acoEscuro, { seg: 48 });
    cinta.position.set(xa + i * passo, yE, 0);
    add(cinta);
  }
  // adesivo amarelo perto da ponta da matriz (Foto 2: texto ilegível → triângulo genérico)
  const ang = 38 * GRAU;
  const ad = P.adesivo('geral', 8);
  ad.position.set(xb - 14, yE + (R_CAPA + 0.15) * Math.sin(ang), (R_CAPA + 0.15) * Math.cos(ang));
  ad.rotation.x = -ang;
  add(ad);
  return caixas;
}

/* -------------------------- 11. suporte do cilindro -------------------------- */

function criarSuporteCilindro(add, M) {
  const x = E.suporteCilindro.x;
  const y0 = E.base.altura;
  add(P.caixaEntre(x - 14, y0, -16, x + 14, y0 + 1.5, 16, M.base));
  for (const dx of [-7, 7]) add(P.caixaEntre(x + dx - 2.5, y0 + 1.5, -2.5, x + dx + 2.5, 85, 2.5, M.base));
  add(P.caixaEntre(x - 7, 52, -2, x + 7, 56, 2, M.base));
  add(P.caixaEntre(x - 12, 85, -13, x + 12, 88.5, 13, M.base));
  // berço abraçando a capa
  const berco = setorAnelX(R_CAPA + 0.1, R_CAPA + 3.5, 200 * GRAU, 340 * GRAU, 12, M.base);
  berco.position.set(x - 6, Y_EIXO, 0);
  add(berco);
}

/* ---------------------------- 12. trocador de tela ---------------------------- */

function criarTrocadorTela(add, M) {
  const T = E.trocadorTela;
  const yE = Y_EIXO;
  const xc = (T.x0 + T.x1) / 2; // 676
  // flange da ponta do cilindro
  const fl = P.cilindroEixo('x', 23, 4, M.acoEscuro, { seg: 40 });
  fl.position.set(T.x0 - 2, yE, 0);
  add(fl);
  anelParafusos(add, 'x', [T.x0 - 4.6, yE, 0], 20.5, 8, 1.1, 1.2, M.aco, TAU / 16);
  // pé e corpo de aço escuro
  add(P.caixaEntre(T.x0 + 2, T.y0, -26, T.x1 - 2, T.y0 + 2, 26, M.acoEscuro));
  add(P.caixaEntre(T.x0 + 4, T.y0 + 2, -20, T.x1 - 4, T.y1, 20, M.acoEscuro, 1));
  const bs = P.cilindroEixo('x', 9.5, 4, M.acoEscuro, { seg: 32 });
  bs.position.set(T.x1 - 2, yE, 0);
  add(bs);
  for (const xx of [T.x0 + 9, T.x1 - 9]) {
    for (const zz of [-14, 14]) {
      const p = parafuso('y', 1.6, 1.4, M.aco);
      p.position.set(xx, T.y1 + 0.7, zz);
      add(p);
    }
    for (const yy of [T.y0 + 10, T.y1 - 8]) {
      for (const zz of [-20.7, 20.7]) {
        const p = parafuso('z', 1.6, 1.4, M.aco);
        p.position.set(xx, yy, zz);
        add(p);
      }
    }
  }
  // placa deslizante (anima): 2 posições de tela; a usada sai por trás (−Z) na troca
  const placa = new THREE.Group();
  placa.name = 'placaTrocador';
  placa.userData.animado = true;
  placa.add(P.caixaEntre(xc - 10, 92, T.z0, xc + 10, 134, T.z1, M.aco));
  placa.add(P.caixaEntre(xc - 5, 108, T.z1, xc + 5, 118, T.z1 + 4.5, M.aco)); // garfo da haste
  for (const s of [-1, 1]) {
    const tela = new THREE.Mesh(new THREE.CircleGeometry(10, 32), M.tela);
    tela.rotation.y = (s * Math.PI) / 2;
    tela.position.set(xc + s * 10.06, 113, 0);
    placa.add(P.sombra(tela));
    const aro = new THREE.Mesh(new THREE.RingGeometry(10, 11.5, 32), M.acoEscuro);
    aro.rotation.y = (s * Math.PI) / 2;
    aro.position.set(xc + s * 10.08, 113, 0);
    placa.add(P.sombra(aro));
  }
  add(placa);
  // cilindro hidráulico coaxial à placa, na frente (+Z), com cabeçote e 2 tirantes [estimativa: montagem]
  const comp = 40;
  const zBase = T.z1 + 4.5 + 4 + comp; // olhal da haste recolhida encosta no garfo
  const cil = P.cilindroPneumatico({ comp, curso: CURSO_TELA, raio: 5, raioHaste: 1.8, hidraulico: true });
  cil.rotation.x = -Math.PI / 2; // haste para −Z (empurra a placa)
  cil.position.set(xc, 113, zBase);
  cil.userData.haste.userData.animado = true;
  add(cil);
  add(P.caixaEntre(xc - 18, 103, zBase, xc + 18, 123, zBase + 4, M.acoEscuro, 0.6));
  for (const dx of [-13, 13]) {
    const t = P.cilindroEntre([xc + dx, 113, 19], [xc + dx, 113, zBase + 6], 1.6, M.aco, 12);
    add(t);
    for (const zz of [20.8, zBase + 4.8]) {
      const n = parafuso('z', 2.6, 1.6, M.aco);
      n.position.set(xc + dx, 113, zz);
      add(n);
    }
  }
  // mangueiras hidráulicas até a unidade hidráulica dentro do suporte da matriz [estimativa]
  const p1 = zBase - 2.5;
  const p2 = zBase - comp + 2.5;
  add(P.tuboCurvo([[xc, 120, p1], [xc, 127, p1 - 1], [xc - 7, 131, p1 - 8.5], [xc - 22, 116, p1 - 22.5], [xc - 31, 97, p1 - 35.5], [xc - 33, 86, p1 - 41.5], [xc - 33, 82, p1 - 42.5]], 1.1, M.borracha, { seg: 64, radial: 10 }));
  add(P.tuboCurvo([[xc, 120, p2], [xc, 127, p2 - 0.5], [xc - 6, 130, p2 - 3.5], [xc - 20, 116, p2 - 7], [xc - 28, 98, p2 - 10], [xc - 30, 86, p2 - 12.5], [xc - 30, 82, p2 - 13]], 1.1, M.borracha, { seg: 64, radial: 10 }));
  // manômetro de massa em cima, virado para a frente
  add(P.caixaEntre(xc - 3, T.y1, -3, xc + 3, T.y1 + 3, 3, M.aco));
  const hasteM = P.cilindroEixo('y', 1.1, 5, M.aco, { seg: 10 });
  hasteM.position.set(xc, T.y1 + 5, 0);
  add(hasteM);
  const man = P.manometro(5);
  man.position.set(xc, 151, 0);
  add(man);
  return { placa, cil };
}

/* ------------------------------ 13. adaptador ------------------------------ */

function criarAdaptador(add, M) {
  const T = E.trocadorTela;
  const D = E.matriz;
  const yE = Y_EIXO;
  const xs = 714; // trecho vertical entre o trocador (x ≤ 702) e a matriz (x ≥ 725)
  const yt = 150;
  add(P.tuboCotovelos([[T.x1, yE, 0], [xs, yE, 0], [xs, yt, 0], [D.x, yt, 0], [D.x, D.y1 + 1, 0]], 6, M.aco, 6));
  // cintas de aquecimento
  const cintas = [
    ['x', 705.5, yE],
    ['y', xs, 124],
    ['y', xs, 136],
    ['x', 727, yt],
  ];
  for (const [eixo, a, b] of cintas) {
    const c = P.cilindroEixo(eixo, 7.3, 3, M.acoEscuro, { seg: 24 });
    if (eixo === 'x') c.position.set(a, b, 0);
    else c.position.set(a, b, 0);
    add(c);
  }
  // flange na entrada da matriz
  const fl = P.cilindroEixo('y', 9.5, 3.5, M.acoEscuro, { seg: 32 });
  fl.position.set(D.x, D.y1 + 1.75, 0);
  add(fl);
  anelParafusos(add, 'y', [D.x, D.y1 + 3.8, 0], 7.6, 6, 0.9, 0.9, M.aco);
}

/* ----------------------------- 14. matriz plana ----------------------------- */

function criarMatriz(add, M) {
  const D = E.matriz;
  const xa = D.x - D.espessuraX / 2;
  const xb = D.x + D.espessuraX / 2;
  const za = -D.larguraZ / 2;
  const zb = D.larguraZ / 2;
  const yCorpo = 104;
  add(P.caixaEntre(xa, yCorpo, za, xb, D.y1, zb, M.aco));
  // lábios: estreitam até a linha do lábio (y = 100), onde nasce o filme
  const forma = new THREE.Shape([
    new THREE.Vector2(xa, yCorpo),
    new THREE.Vector2(D.x - 2, D.yLabio),
    new THREE.Vector2(D.x + 2, D.yLabio),
    new THREE.Vector2(xb, yCorpo),
  ]);
  const geoL = new THREE.ExtrudeGeometry(forma, { depth: zb - za, bevelEnabled: false });
  geoL.translate(0, 0, za);
  add(P.sombra(new THREE.Mesh(geoL, M.aco)));
  // placas de aquecimento nas faces ±X
  add(P.caixaEntre(xa - 2.5, 107, za + 5, xa, 133, zb - 5, M.aluminio));
  add(P.caixaEntre(xb, 107, za + 5, xb + 2.5, 133, zb - 5, M.aluminio));
  // fileiras de parafusos no topo
  for (let z = za + 5; z <= zb - 5; z += 10) {
    for (const x of [xa + 4, xb - 4]) {
      const p = parafuso('y', 1.3, 1.6, M.acoEscuro);
      p.position.set(x, D.y1 + 0.8, z);
      add(p);
    }
  }
  // placas das pontas e caixas de ligação das resistências
  for (const s of [-1, 1]) {
    const z0 = s > 0 ? zb : za - 2.5;
    add(P.caixaEntre(xa - 2.5, D.yLabio, z0, xb + 2.5, D.y1 + 1, z0 + 2.5, M.acoEscuro));
    const zc0 = s > 0 ? zb + 2.5 : za - 9;
    add(P.caixaEntre(D.x - 9, 112, zc0, D.x + 9, 128, zc0 + 6.5, M.acoEscuro, 0.8));
    const pc = P.cilindroEixo('y', 1.4, 2.4, M.preto, { seg: 10 });
    pc.position.set(D.x, 129, s * (zb + 5.75));
    add(pc);
  }
  // braços de apoio da matriz sobre o suporte (Foto 2: braço cinza inclinado) [estimativa: forma]
  for (const s of [-1, 1]) {
    add(P.caixaEntre(694, E.suporteMatriz.y1, s * 27, 701, 88, s * 33, M.claro));
    add(P.perfil([698, 87, s * 30], [xa - 0.5, 127, s * (zb + 1.2)], 4, 3, M.claro));
  }
}

/* -------------------------- 15. suporte da matriz -------------------------- */

function criarSuporteMatriz(add, M) {
  const S = E.suporteMatriz;
  const yb = E.base.altura;
  // o lado de cima vai até x = 702: o tanque começa em x = 704 (TANQUE.x0)
  const xMax = Math.min(S.x1, E.trocadorTela.x1);
  const xEsq0 = 604;
  const xEsq1 = 640;
  const xDir0 = 690;
  const forma = new THREE.Shape([
    new THREE.Vector2(xEsq0, yb),
    new THREE.Vector2(xDir0, yb),
    new THREE.Vector2(xMax, S.y1),
    new THREE.Vector2(xEsq1, S.y1),
  ]);
  const geo = new THREE.ExtrudeGeometry(forma, { depth: S.z1 - S.z0, bevelEnabled: false });
  geo.translate(0, 0, S.z0);
  add(P.sombra(new THREE.Mesh(geo, M.claro)));
  add(P.caixaEntre(600, yb, S.z0 - 2, 694, yb + 1.5, S.z1 + 2, M.base));
  // painéis perfurados nas faces ±Z (Foto 1: venezianas) — fundo escuro + chapa perfurada
  const xEsq = (y) => xEsq0 + ((y - yb) * (xEsq1 - xEsq0)) / (S.y1 - yb);
  const xDir = (y) => xDir0 + ((y - yb) * (xMax - xDir0)) / (S.y1 - yb);
  const painel = (y0, y1) =>
    new THREE.ShapeGeometry(
      new THREE.Shape([
        new THREE.Vector2(xEsq(y0) + 6, y0),
        new THREE.Vector2(xDir(y0) - 6, y0),
        new THREE.Vector2(xDir(y1) - 6, y1),
        new THREE.Vector2(xEsq(y1) + 6, y1),
      ]),
    );
  for (const s of [-1, 1]) {
    const [y0, y1] = s > 0 ? [30, 52] : [30, 76];
    const fundo = new THREE.Mesh(painel(y0, y1), M.fundoPainel);
    fundo.position.z = s * (S.z1 + 0.12);
    add(P.sombra(fundo));
    const chapa = new THREE.Mesh(painel(y0, y1), M.perfurada);
    chapa.position.z = s * (S.z1 + 0.35);
    add(P.sombra(chapa));
  }
  // placa escura na frente (Foto 2) — sem texto legível
  const pl = plano(40, 15, M.placaEscura);
  pl.position.set(670, 65, S.z1 + 0.2);
  add(pl);
}

/* --------------------------- 16. armário elétrico --------------------------- */

function criarArmario(add, M) {
  const A = E.armario;
  const rod = 10;
  const larg = A.x1 - A.x0;
  const fundo = A.z1 - A.z0;
  const portas = 5;
  // rodapé preto (Foto 2)
  add(P.caixaEntre(A.x0 + 1.5, 0, A.z0 + 1.5, A.x1 - 1.5, rod, A.z1 - 1.5, M.preto));
  const gab = P.gabinete({ larg, alt: A.altura - rod - 3, prof: fundo, material: M.claro, portas });
  gab.position.set(A.x0, rod, A.z0);
  add(gab);
  add(P.caixaEntre(A.x0 - 1.5, A.altura - 3, A.z0 - 1.5, A.x1 + 1.5, A.altura, A.z1 + 1.5, M.claro, 0.6));
  // olhais de içamento no teto (Foto 2: pequenos ressaltos no topo)
  for (const x of [A.x0 + 25, A.x1 - 25]) {
    for (const z of [A.z0 + 12, A.z1 - 12]) {
      const o = new THREE.Mesh(new THREE.TorusGeometry(3, 0.8, 8, 20), M.aco);
      o.position.set(x, A.altura + 3.2, z);
      add(P.sombra(o));
    }
  }
  const lp = larg / portas;
  for (let i = 0; i < portas; i++) {
    const xc = A.x0 + lp * (i + 0.5);
    // venezianas embaixo das portas
    const v = plano(lp * 0.6, 22, M.veneziana);
    v.position.set(xc, rod + 18, A.z1 + 0.25);
    add(v);
    // traseira: painéis parafusados com venezianas [estimativa: o fundo não aparece nas fotos]
    for (const [yy, hh] of [[rod + 18, 22], [A.altura - 24, 16]]) {
      const vt = plano(lp * 0.6, hh, M.veneziana);
      vt.rotation.y = Math.PI;
      vt.position.set(xc, yy, A.z0 - 0.25);
      add(vt);
    }
    if (i > 0) add(P.caixaEntre(A.x0 + lp * i - 0.3, rod + 3, A.z0 - 0.4, A.x0 + lp * i + 0.3, A.altura - 6, A.z0, M.friso));
    for (const dx of [-lp / 2 + 5, lp / 2 - 5]) {
      for (const yy of [rod + 6, A.altura - 9]) {
        const p = parafuso('z', 0.9, 0.6, M.aco);
        p.position.set(xc + dx, yy, A.z0 - 0.3);
        add(p);
      }
    }
  }
  // controladores de temperatura (Foto 2: grade de retângulos escuros na parte direita)
  add(P.caixaEntre(470, 112, A.z1, 552, 154, A.z1 + 0.6, M.preto));
  const ctrl = plano(78, 39, M.controladores);
  ctrl.position.set(511, 133, A.z1 + 0.7);
  add(ctrl);
}

/* ------------------- cabos das resistências [estimativa] ------------------- */

function criarCabos(add, M, caixas) {
  const yE = Y_EIXO;
  const zc = -27;
  // calha de cabos atrás do cilindro
  add(P.caixaEntre(380, 118, zc - 3, 641, 122.5, zc + 3, M.aco));
  // apoios: braço no suporte do cilindro e montante sobre o suporte da matriz
  const xs = E.suporteCilindro.x;
  add(P.caixaEntre(xs - 1.5, 80, zc, xs + 1.5, 83, -2.5, M.base));
  add(P.caixaEntre(xs - 1.5, 80, zc - 1.5, xs + 1.5, 118, zc + 1.5, M.base));
  add(P.caixaEntre(640.5, E.suporteMatriz.y1, zc - 1.5, 643.5, 118, zc + 1.5, M.base));
  // eletrodutos das caixas de ligação até a calha
  for (const x of caixas) {
    add(P.tuboCurvo([[x, yE + R_CAPA + 1.8, -5], [x, yE + R_CAPA + 2, -12], [x, yE + 17, -22], [x, 123, zc + 0.5]], 0.9, M.cabo, { seg: 20, radial: 8 }));
  }
  // descida até a base (os cabos seguem por dentro da base e por canaleta no piso até o armário)
  add(P.tuboCurvo([[383, 119, zc], [380, 112, zc - 1], [378, 60, zc - 2], [378, 24, zc - 2], [378, 16, zc - 2]], 2, M.cabo, { seg: 32, radial: 10 }));
  for (const [xa, xb] of [[103, 123], [366, 390]]) {
    add(P.caixaEntre(xa, 0, E.armario.z1, xb, 1.2, E.base.z0 - 1, M.aco));
  }
}

/* ================================ criar ================================ */

export default function criar(ctx) {
  const g = new THREE.Group();
  g.name = 'extrusora';
  const add = (o) => {
    g.add(o);
    return o;
  };
  const M = materiais();

  criarBase(add, M);
  criarMotor(add, M);
  criarAcoplamento(add, M);
  criarRedutor(add, M);
  criarGarganta(add, M);
  criarFunil(add, M);
  const saida = criarCarregador(add, M);
  criarMangueiraMateriaPrima(add, M, saida);
  criarCiclone(add, M);
  criarAlimentador(add, M);
  const caixas = criarCilindro(add, M);
  criarSuporteCilindro(add, M);
  const trocador = criarTrocadorTela(add, M);
  criarAdaptador(add, M);
  criarMatriz(add, M);
  criarSuporteMatriz(add, M);
  criarArmario(add, M);
  criarCabos(add, M, caixas);

  /* ---- efeito do tour: troca de tela ----
     Ativo: a haste estende e a placa corre em −Z (~2,5 s), pausa 1 s,
     recolhe (~2,5 s), pausa 1 s e repete. Inativo: volta suave ao repouso. */
  const est = { ativo: false, t: 0, f: 0 };
  const aplicar = (f) => {
    trocador.placa.position.z = -CURSO_TELA * f;
    trocador.cil.userData.estender(f);
  };
  ctx.efeito('trocarTela', (ativo) => {
    est.ativo = !!ativo;
    est.t = 0;
  });
  ctx.animar((dt) => {
    let alvo = 0;
    if (est.ativo) {
      est.t = (est.t + dt) % 7;
      const t = est.t;
      if (t < 2.5) alvo = suave(t / 2.5);
      else if (t < 3.5) alvo = 1;
      else if (t < 6) alvo = 1 - suave((t - 3.5) / 2.5);
    }
    // limita a velocidade: sem saltos ao ligar/desligar no meio do ciclo
    const vMax = dt / (est.ativo ? 0.9 : 1.6);
    const novo = est.f + THREE.MathUtils.clamp(alvo - est.f, -vMax, vMax);
    if (novo !== est.f) {
      est.f = novo;
      aplicar(novo);
    }
  });

  /* ---- âncoras ---- */
  ctx.ancora('extrusora.labio', new THREE.Vector3(E.matriz.x, E.matriz.yLabio, 0));
  ctx.ancora('extrusora.bocalCiclone', new THREE.Vector3(E.ciclone.x, DUTO.descidas.find((d) => d.id === 'ciclone')?.para[1] ?? 292, E.ciclone.z));
  ctx.ancora('extrusora.lanca', new THREE.Vector3(...CENARIO_POS.bigBag.lanca));
  ctx.ancora('extrusora.manometro', new THREE.Vector3((E.trocadorTela.x0 + E.trocadorTela.x1) / 2, 151, 0));

  return g;
}
