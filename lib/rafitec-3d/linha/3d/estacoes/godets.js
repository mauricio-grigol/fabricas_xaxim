/* =====================================================================
   ESTAÇÃO 6 — GODETS 2 E 3 (x 1835–2100)
   ---------------------------------------------------------------------
   Foto 2: 4 colunas de 2 rolos cromados em balanço, saindo de uma caixa
   de acionamento atrás; tampas da frente pretas, cinzas, vermelhas e
   azuis; arcos de tubo azul na frente dos rolos; caixas de comando
   escuras no topo (painel claro, botões e etiqueta amarela lisa); barras
   amarelas no piso.
   Foto 1: módulos com capota curva na frente, caixa de botões no topo e
   chapas no piso; poste do duto apoiado no topo da caixa (x = 1990).

   Trajeto das fitas (layout.js): saída da estufa em y = 101 → por cima
   do X1 → por baixo do L1 → sobe cruzando para o H1 → desce para o L2 …
   → H4 → sobe para a bobinadeira (2185, 226). Largura do feixe: 96 cm
   (z −48…48). Nada desta estação entra nessa faixa entre os rolos nem
   acima do feixe que sai do H4.

   [estimativa] (não aparece nas fotos): lado de trás (motorredutores,
   correias, juntas rotativas, mangueiras e coletor), mancais e suportes
   do rolo X1, bandeja escura sob os rolos, portas/tampas da caixa,
   veneziana, função dos arcos azuis (quadro da capota) e das barras
   amarelas (pés de apoio).
   ===================================================================== */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GODETS, ROLOS, roloPorId } from '../layout.js';
import { caixa, caixaEntre, cilindroEixo, cilindroEntre, perfil, tuboCurvo, tuboCotovelos, rolo, mancal, motorredutor, botao, placa } from '../pecas.js';
import { mat, matCor } from '../materiais.js';
import { tex } from '../texturas.js';

/* ------------------------------ medidas ------------------------------ */
const CX0 = GODETS.x0;              // 1848 — caixa de acionamento (atrás dos rolos)
const CX1 = 2095;
const ZF = GODETS.zCaixaTras + 17;  // −68: face da frente (os rolos saem daqui)
const ZT = GODETS.zCaixaTras - 15;  // −100: face de trás
const YT = 150;                     // topo da caixa
const Y_RODAPE = 20;                // rodapé escuro (Foto 2: base escura)
const MEIO = GODETS.comp / 2;       // rolos de z −65 a 65

// arcos azuis (quadro da capota) — perfil no plano Y-Z: (y, z)
const Z_TRILHO_TOPO = 56;           // fora do feixe de fitas (|z| ≤ 48)
const Y_TRILHO_TOPO = 150;
const Y_TRILHO_PE = 11.2;
const Z_TRILHO_PE = 68;
const R_ARCO = 2.2;
const ARCO_FRENTE = [
  [Y_TRILHO_TOPO, Z_TRILHO_TOPO], [146.5, 66], [137, 76], [119, 84], [95, 88],
  [70, 87], [46, 82], [28, 75], [16, 70], [Y_TRILHO_PE, Z_TRILHO_PE],
];
const ARCO_TETO = [[151.2, ZF + 2], [152.2, -36], [152.4, 0], [151.8, 34]];
// x dos arcos: pontas e entre colunas (nunca na frente das tampas)
const ARCOS = [
  { x: CX0 + 2, teto: true },   // 1850
  { x: 1915 },
  { x: 1975, teto: true },      // divisa godet 2 / godet 3
  { x: 2035 },
  { x: 2091 },                  // ponta: sem braço de teto (feixe sobe logo acima)
];
const X_PES = [1846, 1975, 2091];  // barras amarelas no piso (Foto 2)

// acionamento atrás (um motorredutor por coluna, correia até o rolo de baixo)
const Z_POLIA = -109;
const R_POLIA = 9;
const R_POLIA_MOTOR = 5;
const Z_FIM_EIXO_L = -112;
const DX_MOTOR = -18;
const Y_MOTOR = 30;
const Z_MOTOR = -113;               // face da saída do redutor
const Z_PRATELEIRA = -166;

/* ----------------------------- auxiliares ----------------------------- */

/** Junta as malhas de um grupo por material (o grupo continua animável). */
function fundirPorMaterial(grupo) {
  grupo.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(grupo.matrixWorld).invert();
  const porMaterial = new Map();
  grupo.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const nome of Object.keys(g.attributes)) {
      if (!['position', 'normal', 'uv'].includes(nome)) g.deleteAttribute(nome);
    }
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.clearGroups();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!porMaterial.has(o.material)) porMaterial.set(o.material, []);
    porMaterial.get(o.material).push(g);
  });
  for (const filho of [...grupo.children]) grupo.remove(filho);
  for (const [material, geos] of porMaterial) {
    const geo = geos.length > 1 ? mergeGeometries(geos, false) : geos[0];
    if (geos.length > 1) geos.forEach((x) => x.dispose());
    const m = new THREE.Mesh(geo, material);
    m.castShadow = true;
    m.receiveShadow = true;
    grupo.add(m);
  }
  return grupo;
}

/** Casco convexo 2D (cadeia monótona) — devolve os pontos em sentido anti-horário. */
function cascoConvexo(pontos) {
  const p = pontos.slice().sort((a, b) => a.x - b.x || a.y - b.y);
  const giroAB = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const baixo = [];
  for (const q of p) {
    while (baixo.length >= 2 && giroAB(baixo[baixo.length - 2], baixo[baixo.length - 1], q) <= 0) baixo.pop();
    baixo.push(q);
  }
  const cima = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (cima.length >= 2 && giroAB(cima[cima.length - 2], cima[cima.length - 1], q) <= 0) cima.pop();
    cima.push(q);
  }
  baixo.pop();
  cima.pop();
  return baixo.concat(cima);
}

/**
 * Correia aberta entre duas polias (plano XY, na cota z), fita de largura
 * `larg`. V cresce no sentido anti-horário (visto de +Z), 1 unidade a cada
 * 40 cm — a textura anda deslocando map.offset.y.
 */
function geoCorreia(c1, r1, c2, r2, z, larg, esp = 0.7) {
  const pts = [];
  const n = 72;
  for (const [c, r] of [[c1, r1 + esp / 2], [c2, r2 + esp / 2]]) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      pts.push(new THREE.Vector2(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r));
    }
  }
  const laco = cascoConvexo(pts);
  const N = laco.length;
  const pos = [];
  const nor = [];
  const uv = [];
  let s = 0;
  for (let i = 0; i <= N; i++) {
    const p = laco[i % N];
    if (i > 0) s += p.distanceTo(laco[i - 1]);
    const ant = laco[(i - 1 + N) % N];
    const prox = laco[(i + 1) % N];
    const t = new THREE.Vector2().subVectors(prox, ant).normalize();
    for (const [k, zz] of [[0, z - larg / 2], [1, z + larg / 2]]) {
      pos.push(p.x, p.y, zz);
      nor.push(t.y, -t.x, 0); // normal para fora (laço anti-horário)
      uv.push(k, s / 40);
    }
  }
  const idx = [];
  for (let i = 0; i < N; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

/** Material próprio da correia (dupla face, textura andando) — um por trecho de velocidade. */
function materialCorreia(nome) {
  const base = mat('correia');
  const m = base.clone();
  m.map = base.map.clone();
  m.map.repeat.set(1, 1);
  m.side = THREE.DoubleSide;
  m.name = nome;
  return m;
}

/**
 * Rolo de godet em balanço: corpo cromado, tampa colorida na frente
 * (Foto 2), eixo atravessando a caixa até atrás. Rolo de baixo leva a
 * polia da correia [estimativa]. Devolve { grupo, giro } (giro já fundido).
 */
function roloGodet(d, inferior) {
  const r = d.r;
  const grupo = new THREE.Group();
  grupo.position.set(d.x, d.y, 0);
  const giro = new THREE.Group();
  grupo.add(giro);

  const corpo = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.comp, 48, 1, true), mat('cromado'));
  corpo.rotation.x = Math.PI / 2;
  giro.add(corpo);
  // borda cromada em volta da tampa (Foto 2: filete prateado)
  const aro = new THREE.Mesh(new THREE.RingGeometry(r * 0.9, r, 48), mat('cromado'));
  aro.position.z = MEIO;
  giro.add(aro);
  // tampa colorida da ponta livre (Foto 2)
  const tampa = cilindroEixo('z', r * 0.9, 1.4, mat(d.tampa), { seg: 48 });
  tampa.position.z = MEIO + 0.5;
  giro.add(tampa);
  const zFace = MEIO + 1.2;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6 + 1 / 12) * Math.PI * 2;
    const p = cilindroEixo('z', 0.75, 0.8, mat('acoEscuro'), { seg: 10 });
    p.position.set(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6, zFace + 0.4);
    giro.add(p);
  }
  const cubo = cilindroEixo('z', r * 0.2, 1.2, mat('acoEscuro'), { seg: 24 });
  cubo.position.z = zFace + 0.6;
  giro.add(cubo);
  // risco branco: deixa ver o giro (mesmo recurso de pecas.rolo)
  const risco = caixa(r * 0.45, 0.9, 0.3, mat('branco'));
  risco.position.set(r * 0.6, 0, zFace + 0.15);
  giro.add(risco);

  // fundo e eixo atravessando a caixa [estimativa]
  const fundo = cilindroEixo('z', r * 0.96, 1, mat('aco'), { seg: 40 });
  fundo.position.z = -MEIO - 0.5;
  giro.add(fundo);
  const zFim = inferior ? Z_FIM_EIXO_L : d.tipo === 'aquecido' ? -106 : -103;
  const compEixo = -MEIO - 1 - zFim;
  const eixo = cilindroEixo('z', 4.2, compEixo, mat('aco'), { seg: 20 });
  eixo.position.z = (-MEIO - 1 + zFim) / 2;
  giro.add(eixo);
  if (inferior) {
    // polia dentada da correia [estimativa]
    const polia = cilindroEixo('z', R_POLIA, 4, mat('acoEscuro'), { seg: 32 });
    polia.position.z = Z_POLIA;
    giro.add(polia);
    for (const dz of [-2.3, 2.3]) {
      const fl = cilindroEixo('z', R_POLIA + 0.9, 0.6, mat('aco'), { seg: 32 });
      fl.position.z = Z_POLIA + dz;
      giro.add(fl);
    }
    const marca = caixa(R_POLIA * 0.7, 1, 0.3, mat('branco'));
    marca.position.set(R_POLIA * 0.5, 0, Z_POLIA - 2.75);
    giro.add(marca);
  }
  fundirPorMaterial(giro);
  return { grupo, giro };
}

/** Junta rotativa (óleo quente) na ponta de trás do eixo — corpo fixo [estimativa]. */
function juntaRotativa(x, y, z0) {
  const g = new THREE.Group();
  const porca = cilindroEixo('z', 3.9, 2, mat('aco'), { seg: 6 });
  porca.position.set(x, y, z0 - 1);
  g.add(porca);
  const corpo = cilindroEixo('z', 3.4, 7, mat('latao'), { seg: 20 });
  corpo.position.set(x, y, z0 - 5.5);
  g.add(corpo);
  const bicoAxial = cilindroEixo('z', 1.1, 3, mat('aco'), { seg: 12 });
  bicoAxial.position.set(x, y, z0 - 10.5);
  g.add(bicoAxial);
  const bicoLado = cilindroEixo('x', 1.1, 3, mat('aco'), { seg: 12 });
  bicoLado.position.set(x + 4.6, y, z0 - 6);
  g.add(bicoLado);
  return g;
}

/** Caixa de comando escura sobre a caixa de acionamento (Foto 2). Sem botão de emergência. */
function caixaComando(x) {
  const g = new THREE.Group();
  const y0 = YT + 2;
  const zFrente = -84;
  g.add(caixaEntre(x - 13, y0, -98, x + 13, y0 + 20, zFrente, mat('grafite'), 1.2));
  // painel claro com botões comuns (Foto 2)
  g.add(caixaEntre(x - 10, y0 + 4, zFrente - 0.2, x + 5, y0 + 16, zFrente + 0.4, mat('cinzaClaro'), 0.3));
  [['#2fb34a', -6.5], ['#1b1d20', -2.2], ['#2b76b6', 2.1]].forEach(([cor, dx]) => {
    const b = botao('pulsador', cor, 1.05);
    b.position.set(x + dx, y0 + 12, zFrente + 0.4);
    g.add(b);
  });
  // lâmpada piloto
  const aro = cilindroEixo('z', 1.3, 0.8, mat('acoEscuro'), { seg: 16 });
  aro.position.set(x - 4, y0 + 7.2, zFrente + 0.8);
  g.add(aro);
  const lente = cilindroEixo('z', 0.95, 1.4, mat('luzVerde'), { seg: 16 });
  lente.position.set(x - 4, y0 + 7.2, zFrente + 1.1);
  g.add(lente);
  // etiqueta amarela lisa (Foto 2) — texto ilegível: fica sem texto
  g.add(caixaEntre(x + 7, y0 + 7.5, zFrente - 0.1, x + 11, y0 + 12.5, zFrente + 0.3, mat('amarelo'), 0.2));
  // prensa-cabos no topo e eletroduto descendo atrás [estimativa]
  for (const dx of [-7, -2]) {
    const pc = cilindroEixo('y', 0.9, 1.6, mat('preto'), { seg: 10 });
    pc.position.set(x + dx, y0 + 20.8, -93);
    g.add(pc);
  }
  g.add(cilindroEntre([x + 9, y0 + 2, -97.5], [x + 9, YT + 1, -97.5], 1.1, mat('preto'), 10));
  return g;
}

/* ------------------------------- estação ------------------------------- */
export default function criar(ctx) {
  const g = new THREE.Group();
  g.name = 'godets';
  const friso = matCor('#8f959b', { metal: 0.3, rug: 0.5 });

  /* ---------- 1. caixa de acionamento (cinza claro, rodapé escuro) ---------- */
  g.add(caixaEntre(CX0 - 2, 0, ZT - 3, CX1 + 2, Y_RODAPE, ZF + 3, mat('grafite'), 1));
  g.add(caixaEntre(CX0, Y_RODAPE, ZT, CX1, YT, ZF, mat('cinzaClaro'), 1.2));
  g.add(caixaEntre(CX0 - 1, YT, ZT - 1, CX1 + 1, YT + 2, ZF + 1, mat('cinzaMedio'), 0.5));
  // emenda dos módulos na face da frente (godet 2 | godet 3)
  g.add(caixaEntre(1974.7, Y_RODAPE + 2, ZF - 0.1, 1975.3, YT - 2, ZF + 0.25, friso));
  // flanges dos mancais na frente e atrás (todos os godets)
  const defsGodet = ROLOS.filter((d) => d.estacao === 'godets' && d.id !== 'X1');
  for (const d of defsGodet) {
    const fF = cilindroEixo('z', 10, 1.5, mat('acoEscuro'), { seg: 32 });
    fF.position.set(d.x, d.y, ZF + 0.75);
    g.add(fF);
    const fT = cilindroEixo('z', 7.5, 2, mat('acoEscuro'), { seg: 28 });
    fT.position.set(d.x, d.y, ZT - 1);
    g.add(fT);
  }
  // tampas de inspeção atrás: frisos e puxadores [estimativa]
  for (const x of [1915, 1975, 2035]) g.add(caixaEntre(x - 0.3, Y_RODAPE + 4, ZT - 0.25, x + 0.3, YT - 4, ZT + 0.1, friso));
  for (const y of [Y_RODAPE + 4, YT - 4]) g.add(caixaEntre(CX0 + 3, y - 0.3, ZT - 0.25, CX1 - 3, y + 0.3, ZT + 0.1, friso));
  for (const xc of GODETS.colunas) {
    for (const dx of [-17, 17]) {
      const p = caixa(9, 2, 2, mat('preto'), 0.6);
      p.position.set(xc + dx, YT - 12, ZT - 1);
      g.add(p);
    }
  }
  // ponta do lado da bobinadeira: porta com veneziana [estimativa]
  const xP = CX1 + 0.2;
  g.add(caixaEntre(xP - 0.1, Y_RODAPE + 6, ZT + 3, xP + 0.3, Y_RODAPE + 6.6, ZF - 3, friso));
  g.add(caixaEntre(xP - 0.1, YT - 6.6, ZT + 3, xP + 0.3, YT - 6, ZF - 3, friso));
  g.add(caixaEntre(xP - 0.1, Y_RODAPE + 6, ZT + 3, xP + 0.3, YT - 6, ZT + 3.6, friso));
  g.add(caixaEntre(xP - 0.1, Y_RODAPE + 6, ZF - 3.6, xP + 0.3, YT - 6, ZF - 3, friso));
  const pux = caixa(2.2, 14, 2.2, mat('preto'), 0.6);
  pux.position.set(xP + 1.2, 85, ZF - 7);
  g.add(pux);
  for (const y of [Y_RODAPE + 18, YT - 18]) {
    const dob = cilindroEixo('y', 0.9, 6, mat('acoEscuro'), { seg: 10 });
    dob.position.set(xP + 0.6, y, ZT + 3.3);
    g.add(dob);
  }
  const veneziana = placa(tex('veneziana', '#c9cdd1'), 22, 34);
  veneziana.rotation.y = Math.PI / 2;
  veneziana.position.set(xP + 0.35, 118, (ZT + ZF) / 2);
  g.add(veneziana);

  /* ---------- 2. rolo guia X1 na saída da estufa (mancais nas duas pontas) ---------- */
  const dX1 = roloPorId.X1;
  const rX1 = rolo({ raio: dX1.r, comp: dX1.comp, tipo: 'cromado', ponta: 5 });
  rX1.grupo.position.set(dX1.x, dX1.y, 0);
  fundirPorMaterial(rX1.giro);
  g.add(rX1.grupo);
  ctx.registrarRolo(rX1.giro, dX1);
  const zMancalX1 = MEIO + 3.7;
  const yBaseMancal = dX1.y - 1.7 * 2.4; // fundo da base do mancal
  for (const lado of [-1, 1]) {
    const mc = mancal(1.7);
    mc.position.set(dX1.x, dX1.y, lado * zMancalX1);
    g.add(mc);
  }
  // atrás: mão-francesa presa na lateral da caixa [estimativa]
  g.add(caixaEntre(dX1.x - 6, yBaseMancal - 7, -zMancalX1 - 2.6, CX0 + 4, yBaseMancal, -zMancalX1 + 2.4, mat('cinzaEscuro')));
  g.add(perfil([CX0 + 1, yBaseMancal - 7, -zMancalX1], [CX0 + 1, Y_RODAPE + 10, -zMancalX1 - 1], 3, 3, mat('cinzaEscuro')));
  // frente: coluna sobre o pé amarelo da ponta [estimativa]
  g.add(perfil([1844, 9, zMancalX1], [1844, yBaseMancal, zMancalX1], 5, 5, mat('cinzaEscuro')));

  /* ---------- 3. rolos dos godets (em balanço, tampas coloridas) ---------- */
  const materiaisCorreia = { v2: materialCorreia('correiaGodet2'), v3: materialCorreia('correiaGodet3') };
  for (const d of defsGodet) {
    const inferior = d.y < (GODETS.yInferior + GODETS.ySuperior) / 2;
    const { grupo, giro } = roloGodet(d, inferior);
    g.add(grupo);
    ctx.registrarRolo(giro, d);
    if (d.tipo === 'aquecido') {
      // juntas rotativas na ponta de trás (L3/H3) [estimativa]
      const z0 = inferior ? Z_FIM_EIXO_L : -106;
      g.add(juntaRotativa(d.x, d.y, z0));
    } else if (!inferior) {
      const tampaEixo = cilindroEixo('z', 5.6, 3, mat('acoEscuro'), { seg: 24 });
      tampaEixo.position.set(d.x, d.y, ZT - 3.5);
      g.add(tampaEixo);
    }
  }

  /* ---------- 4. quadro de tubos azuis (capota) na frente (Foto 2) ---------- */
  const azul = mat('azulArco');
  for (const a of ARCOS) {
    const perfilYZ = a.teto ? [...ARCO_TETO, ...ARCO_FRENTE] : ARCO_FRENTE;
    const pts = perfilYZ.map(([y, z]) => [a.x, y, z]);
    g.add(tuboCurvo(pts, R_ARCO, azul, { seg: 90, radial: 12, tensao: 0.5 }));
  }
  g.add(cilindroEntre([ARCOS[0].x, Y_TRILHO_TOPO, Z_TRILHO_TOPO], [ARCOS[ARCOS.length - 1].x, Y_TRILHO_TOPO, Z_TRILHO_TOPO], R_ARCO, azul, 14));
  g.add(cilindroEntre([CX0 + 2, ARCO_TETO[0][0], ARCO_TETO[0][1]], [CX1, ARCO_TETO[0][0], ARCO_TETO[0][1]], R_ARCO, azul, 14));
  g.add(cilindroEntre([X_PES[0] - 4, Y_TRILHO_PE, Z_TRILHO_PE], [CX1, Y_TRILHO_PE, Z_TRILHO_PE], R_ARCO, azul, 14));

  /* ---------- 5. caixas de comando no topo (Foto 2) ----------
     A do meio fica em x ≈ 1966 para deixar livre o apoio do poste do duto
     em (1990, 150, −84).                                                     */
  for (const x of [1915, 1966, 2035]) g.add(caixaComando(x));

  /* ---------- 6. barras amarelas no piso (Foto 2) e bandeja escura ---------- */
  for (const x of X_PES) {
    g.add(caixaEntre(x - 4, 0, ZF + 3, x + 4, 9, 104, mat('amarelo'), 0.8));
    g.add(caixaEntre(x - 4.3, 0, 104, x + 4.3, 9.4, 106, mat('preto'), 0.5));
  }
  g.add(caixaEntre(CX0 + 2, 0, ZF + 3, 2091, 6, 58, mat('grafite'), 0.6));

  /* ---------- 7. acionamento atrás: motorredutores azuis e correias [estimativa] ---------- */
  g.add(caixaEntre(CX0, 0, Z_PRATELEIRA, CX1, 16, ZT - 3, mat('grafite'), 1));
  for (const xc of GODETS.colunas) {
    const dL = defsGodet.find((d) => d.x === xc && d.y < 90);
    const xm = xc + DX_MOTOR;
    const mr = motorredutor({ raioMotor: 7, compMotor: 22, caixaRed: [18, 18, 14] });
    mr.position.set(xm, Y_MOTOR, Z_MOTOR);
    g.add(mr);
    g.add(caixaEntre(xm - 8, 16, Z_MOTOR - 14, xm + 8, Y_MOTOR - 9, Z_MOTOR, mat('grafite')));
    // polia do motor (gira junto: mesma velocidade de correia)
    const pm = new THREE.Group();
    pm.position.set(xm, Y_MOTOR, Z_POLIA);
    pm.add(cilindroEixo('z', R_POLIA_MOTOR, 4, mat('acoEscuro'), { seg: 24 }));
    const mk = caixa(R_POLIA_MOTOR * 0.75, 0.8, 0.3, mat('branco'));
    mk.position.set(R_POLIA_MOTOR * 0.45, 0, -2.15);
    pm.add(mk);
    g.add(pm);
    ctx.registrarRolo(pm, { r: (GODETS.raio * R_POLIA_MOTOR) / R_POLIA, secao: dL.secao, sentido: dL.sentido });
    // correia (anda com a textura)
    const correia = new THREE.Mesh(geoCorreia([xm, Y_MOTOR], R_POLIA_MOTOR, [xc, dL.y], R_POLIA, Z_POLIA, 3.4), materiaisCorreia[dL.secao]);
    correia.castShadow = true;
    correia.receiveShadow = true;
    g.add(correia);
  }
  ctx.animar((dt) => {
    for (const [secao, m] of Object.entries(materiaisCorreia)) {
      const v = (ctx.velocidade(secao) * (R_POLIA + 0.35)) / GODETS.raio;
      m.map.offset.y = (m.map.offset.y - (v * dt) / 40) % 1;
    }
  });

  // mangueiras das juntas rotativas até um coletor na base [estimativa]
  const xa = GODETS.colunas[2];
  g.add(caixaEntre(xa - 4, 16, -150, xa + 14, 25, -128, mat('acoEscuro'), 0.6));
  const borracha = mat('borracha');
  const yL = GODETS.yInferior;
  const yH = GODETS.ySuperior;
  const mangueiras = [
    [[xa, yL, Z_FIM_EIXO_L - 12], [xa, yL, -128], [xa + 1, yL - 8, -134], [xa + 1, 40, -136], [xa + 1, 25, -136]],
    [[xa + 6.1, yL, Z_FIM_EIXO_L - 6], [xa + 9, yL, Z_FIM_EIXO_L - 6], [xa + 11, yL - 6, -124], [xa + 6, 40, -131], [xa + 5, 25, -131]],
    [[xa, yH, -118], [xa, yH, -126], [xa + 2, yH - 10, -140], [xa + 7, 60, -144], [xa + 8, 25, -144]],
    [[xa + 6.1, yH, -112], [xa + 10, yH, -112], [xa + 13, yH - 8, -122], [xa + 12, 60, -139], [xa + 12, 25, -140]],
  ];
  for (const pts of mangueiras) g.add(tuboCurvo(pts, 1.3, borracha, { seg: 48, radial: 10, tensao: 0.5 }));
  for (const dx of [0, 9]) {
    g.add(tuboCotovelos([[xa + dx, 20, -150], [xa + dx, 20, Z_PRATELEIRA - 6], [xa + dx, 0.5, Z_PRATELEIRA - 6]], 1.6, mat('aco'), 5));
    const fl = cilindroEixo('y', 3.2, 1, mat('acoEscuro'), { seg: 16 });
    fl.position.set(xa + dx, 0.5, Z_PRATELEIRA - 6);
    g.add(fl);
  }

  /* ---------- âncoras ---------- */
  ctx.ancora('godets.saidaFitas', new THREE.Vector3(2056, 130, 0));
  ctx.ancora('godets.caixasComando', new THREE.Vector3(1966, YT + 12, -84));
  ctx.ancora('godets.apoioDuto', new THREE.Vector3(1990, YT + 2, -84));

  return g;
}
