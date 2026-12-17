/* =====================================================================
   ESTAÇÃO 4 — FATIADOR + GODET 1 (x 1010–1228)
   ---------------------------------------------------------------------
   Fatiador: rolos S1 – K (ranhurado) – S2. Sobre o filme, no x da linha
   de corte, a barra de facas com uma lâmina por corte (84 fitas + 2
   aparas). A barra fica pendurada em 2 cilindros pneumáticos (engatada)
   e coberta por uma tampa articulada.
   Aspiração das aparas: coletor ao longo de Z sobre a capota, 2 bocas
   viradas para baixo (z = ±60) e bocal vertical onde encaixa a mangueira
   em espiral do duto (DUTO.descidas 'fatiador').
   Godet 1: 5 rolos cromados em S (B1 G1 B2 G2 B3).
   Frente (Foto 2): gabinete branco junto da IHM com sinaleiro, viga entre
   os gabinetes (vão aberto embaixo: as fitas aparecem) e gabinete do
   godet com caixa pequena de botões vermelhos (botões comuns, função não
   confirmada — não são de emergência).
   Trás: chapa lateral com mancais, motorredutores azuis, corrente e tela
   de proteção [estimativa: a Foto 2 não mostra o lado de trás].

   Coordenadas absolutas em cm (layout.js). O grupo fica na origem.
   ===================================================================== */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FATIADOR, ROLOS, MATERIAL, NUM_FITAS, DUTO } from '../layout.js';
import * as pecas from '../pecas.js';
import { mat, matCor } from '../materiais.js';
import { texRep } from '../texturas.js';

/* ------------------------------ medidas ------------------------------ */
const XE = FATIADOR.x0 + 2; // 1012: borda de entrada dos quadros
const XD = FATIADOR.x1 - 2; // 1226: borda de saída dos quadros
const ZQF = FATIADOR.zFrente; // 88: face interna do quadro da frente
const ZQT = FATIADOR.zTras; // -88: face interna da chapa de trás
const ESP = 4; // espessura dos quadros laterais
const Y_BASE = 8; // topo das longarinas do piso
const Y_TETO = 240; // topo dos quadros = apoio da capota
const Y_TOPO = Y_TETO + 1.5; // face de cima da capota
const GF = FATIADOR.gabineteFrente; // gabinete junto da IHM
const GG = FATIADOR.gabineteGodet; // gabinete com a caixa de botões
const Z_GAB0 = ZQF + 0.6; // fundo dos gabinetes (0,6 evita faces coincidentes com o quadro)
const Z_GAB1 = 120; // frente dos gabinetes
const Y_VIGA = 194; // base da viga da frente entre os gabinetes (vão aberto embaixo)
const FACA = FATIADOR.facas; // linha de corte (x 1058, filme em y 211)
const ASP = FATIADOR.aspiracao; // coletor das aparas (x 1100, y 246)
const BOCAL = (DUTO.descidas.find((d) => d.id === 'fatiador') || { para: [ASP.x, 262, 0] }).para; // [1100, 262, 0]
const Y_BOCA = 239; // boca das 2 bocas de aspiração (logo abaixo da capota)
const Z_COROA = -100; // plano das coroas e da corrente (atrás da chapa)
const R_COROA = 7; // raio primitivo das coroas dos rolos do godet [estimativa]
const ABERTURA_TAMPA = THREE.MathUtils.degToRad(78); // tampa das facas aberta (efeito)

/* Lâminas: uma por corte. 84 fitas entre as 2 aparas → 85 cortes. */
const LARG_FITAS = MATERIAL.larguraFitasEntrada; // 116
const PASSO_FACA = LARG_FITAS / NUM_FITAS; // ≈ 1,38 cm (largura de cada fita)
const Z_LAMINAS = Array.from({ length: NUM_FITAS + 1 }, (_, i) => -LARG_FITAS / 2 + i * PASSO_FACA);

/* ------------------------------ utilidades ------------------------------ */

/** Junta (por material) os meshes de um grupo que gira inteiro: menos chamadas de desenho. */
function fundirFilhos(raiz) {
  raiz.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(raiz.matrixWorld).invert();
  const porMaterial = new Map();
  const remover = [];
  raiz.traverse((o) => {
    if (o === raiz || !o.isMesh || o.isInstancedMesh || Array.isArray(o.material)) return;
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const nome of Object.keys(geo.attributes)) {
      if (nome !== 'position' && nome !== 'normal' && nome !== 'uv') geo.deleteAttribute(nome);
    }
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    geo.clearGroups();
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!porMaterial.has(o.material)) porMaterial.set(o.material, []);
    porMaterial.get(o.material).push(geo);
    remover.push(o);
  });
  for (const o of remover) o.removeFromParent();
  for (const [material, geos] of porMaterial) {
    const geo = geos.length > 1 ? mergeGeometries(geos, false) : geos[0];
    if (geos.length > 1) geos.forEach((x) => x.dispose());
    const m = new THREE.Mesh(geo, material);
    m.castShadow = true;
    m.receiveShadow = true;
    raiz.add(m);
  }
  return raiz;
}

/** Mancal de flange (rolamento) preso numa chapa: flange em z 0–1, caixa saindo para +Z. */
function mancalFlange(re) {
  const g = new THREE.Group();
  const s = re * 4.6;
  const fl = pecas.caixa(s, s, 1, mat('acoEscuro'), 0.4);
  fl.position.z = 0.5;
  g.add(fl);
  const corpo = pecas.cilindroEixo('z', re * 1.85, 2.4, mat('acoEscuro'), { seg: 24 });
  corpo.position.z = 2.2;
  g.add(corpo);
  const anel = pecas.cilindroEixo('z', re * 1.25, 0.6, mat('aco'), { seg: 20 });
  anel.position.z = 3.5;
  g.add(anel);
  for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const p = pecas.cilindroEixo('z', re * 0.22 + 0.2, 0.7, mat('aco'), { seg: 8 });
    p.position.set(dx * s * 0.36, dy * s * 0.36, 1.3);
    g.add(p);
  }
  return g;
}

/** Corpo do rolo K com ranhuras circunferenciais (uma por lâmina). Torno em Y (pecas.rolo gira para Z). */
function geoRoloRanhurado(raio, comp, zs, largura = 0.36, profundidade = 1.7) {
  const fundo = raio - profundidade;
  const p = [new THREE.Vector2(0.001, -comp / 2), new THREE.Vector2(raio, -comp / 2)];
  for (const z of zs) {
    p.push(
      new THREE.Vector2(raio, z - largura / 2),
      new THREE.Vector2(fundo, z - largura / 2),
      new THREE.Vector2(fundo, z + largura / 2),
      new THREE.Vector2(raio, z + largura / 2),
    );
  }
  p.push(new THREE.Vector2(raio, comp / 2), new THREE.Vector2(0.001, comp / 2));
  return new THREE.LatheGeometry(p, 32);
}

/** Lâmina de barbear de fatiador (perfil no plano XY, espessura em Z). Origem = base da barra na linha de corte. */
function geoLamina() {
  const f = new THREE.Shape();
  f.moveTo(-3, 1); // topo preso dentro da barra
  f.lineTo(3, 1);
  f.lineTo(3, -1.6);
  f.lineTo(0.2, -4.4); // ponta dentro da ranhura do rolo K
  f.lineTo(-3, -0.8); // gume virado para o filme que chega
  f.closePath();
  const geo = new THREE.ExtrudeGeometry(f, { depth: 0.06, bevelEnabled: false });
  geo.translate(0, 0, -0.03);
  return geo;
}

/** Coroa dentada (engrenagem de corrente) com eixo Z, centrada. */
function geoCoroa(r, dentes, esp = 0.8) {
  const f = new THREE.Shape();
  const passoAng = (Math.PI * 2) / dentes;
  for (let i = 0; i < dentes; i++) {
    const a = i * passoAng;
    const pts = [
      [a, r - 0.55],
      [a + passoAng * 0.3, r + 0.5],
      [a + passoAng * 0.55, r + 0.5],
      [a + passoAng * 0.85, r - 0.55],
    ];
    pts.forEach(([ang, rr], k) => {
      const x = Math.cos(ang) * rr;
      const y = Math.sin(ang) * rr;
      if (i === 0 && k === 0) f.moveTo(x, y);
      else f.lineTo(x, y);
    });
  }
  f.closePath();
  const geo = new THREE.ExtrudeGeometry(f, { depth: esp, bevelEnabled: false, curveSegments: 1 });
  geo.translate(0, 0, -esp / 2);
  return geo;
}

/**
 * Percurso fechado de uma corrente em volta de círculos (plano XY).
 * circulos: [{x, y, r, s}] na ordem do movimento; s = +1 anti-horário, -1 horário.
 * Devolve a lista de pontos (Vector2), fechada (último = primeiro).
 */
function percursoCorrente(circulos, passoArco = 0.5) {
  const n = circulos.length;
  const tang = [];
  for (let i = 0; i < n; i++) {
    const A = circulos[i];
    const B = circulos[(i + 1) % n];
    const sA = A.s * A.r;
    const sB = B.s * B.r;
    const dx = B.x - A.x;
    const dy = B.y - A.y;
    const L = Math.hypot(dx, dy);
    const th = Math.atan2(dy, dx) - Math.acos(THREE.MathUtils.clamp((sA - sB) / L, -1, 1));
    const mx = Math.cos(th);
    const my = Math.sin(th);
    tang.push({ ax: A.x + sA * mx, ay: A.y + sA * my, bx: B.x + sB * mx, by: B.y + sB * my });
  }
  const pts = [];
  for (let i = 0; i < n; i++) {
    const C = circulos[i];
    const chegada = tang[(i - 1 + n) % n];
    const saida = tang[i];
    const a0 = Math.atan2(chegada.by - C.y, chegada.bx - C.x);
    const a1 = Math.atan2(saida.ay - C.y, saida.ax - C.x);
    let da = a1 - a0;
    if (C.s > 0) while (da < 0) da += Math.PI * 2;
    else while (da > 0) da -= Math.PI * 2;
    const k = Math.max(2, Math.ceil((Math.abs(da) * C.r) / passoArco));
    for (let j = 0; j <= k; j++) {
      const a = a0 + da * (j / k);
      pts.push(new THREE.Vector2(C.x + C.r * Math.cos(a), C.y + C.r * Math.sin(a)));
    }
  }
  pts.push(pts[0].clone());
  return pts;
}

/** Faixa plana (no plano z) que segue um laço fechado — a corrente vista de lado. u = comprimento / cmPorRep. */
function geoFaixaFechada(pts, larg, z, cmPorRep) {
  const n = pts.length;
  const pos = [];
  const uv = [];
  const idx = [];
  let s = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const ant = i === 0 ? pts[n - 2] : pts[i - 1];
    const prox = i === n - 1 ? pts[1] : pts[i + 1];
    let tx = prox.x - ant.x;
    let ty = prox.y - ant.y;
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl;
    ty /= tl;
    if (i > 0) s += p.distanceTo(pts[i - 1]);
    pos.push(p.x - ty * (larg / 2), p.y + tx * (larg / 2), z, p.x + ty * (larg / 2), p.y - tx * (larg / 2), z);
    uv.push(s / cmPorRep, 1, s / cmPorRep, 0);
    if (i > 0) {
      const a = (i - 1) * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return { geo, comprimento: s };
}

/* =============================== estação =============================== */

export default function criar(ctx) {
  const { THREE: T } = ctx;
  const g = new T.Group();
  g.name = 'fatiador_godet1';
  const add = (o) => {
    g.add(o);
    return o;
  };
  const caixa = (x0, y0, z0, x1, y1, z1, material, raio = 0) => add(pecas.caixaEntre(x0, y0, z0, x1, y1, z1, material, raio));

  const M = {
    claro: mat('cinzaClaro'),
    medio: mat('cinzaMedio'),
    escuro: mat('cinzaEscuro'),
    aco: mat('aco'),
    acoEscuro: mat('acoEscuro'),
    preto: mat('preto'),
    tubo: mat('tubo'),
    aluminio: mat('aluminio'),
    amarelo: mat('amarelo'),
    friso: matCor('#8f959b', { metal: 0.3, rug: 0.5 }), // mesmo friso de pecas.gabinete (junta no mesmo mesh)
    lamina: matCor('#e3e7ea', { metal: 0.92, rug: 0.16 }),
  };

  const defs = ROLOS.filter((r) => r.estacao === 'fatiador_godet1');
  const rolo = Object.fromEntries(defs.map((d) => [d.id, d]));

  /* ------------------------- base e quadros laterais ------------------------- */
  // longarinas no piso e travessas [estimativa]
  caixa(FATIADOR.x0, 0, -96, FATIADOR.x1, Y_BASE, -84, M.escuro);
  caixa(FATIADOR.x0, 0, 84, FATIADOR.x1, Y_BASE, 96, M.escuro);
  caixa(XE, 0, -84, XE + 12, Y_BASE, 84, M.escuro);
  caixa(XD - 12, 0, -84, XD, Y_BASE, 84, M.escuro);
  caixa(rolo.G1.x - 5, 0, -84, rolo.G1.x + 5, Y_BASE, 84, M.escuro);

  // chapa lateral de trás: leva todos os mancais [estimativa]
  caixa(XE, Y_BASE, ZQT - ESP, XD, Y_TETO, ZQT, M.claro);

  // quadro da frente, aberto: travessa alta (mancais do fatiador), montantes, travessa baixa
  caixa(XE, Y_VIGA, ZQF, XD, Y_TETO, ZQF + ESP, M.claro);
  caixa(XE, Y_BASE, ZQF, XE + 8, Y_VIGA, ZQF + ESP, M.medio);
  caixa(XD - 8, Y_BASE, ZQF, XD, Y_VIGA, ZQF + ESP, M.medio);
  caixa(XE, Y_BASE, ZQF, XD, 30, ZQF + ESP, M.medio);
  // montantes com placa de mancal para cada rolo do godet [estimativa]
  for (const id of ['B1', 'G1', 'B2', 'G2', 'B3']) {
    const d = rolo[id];
    caixa(d.x - 4, 30, ZQF, d.x + 4, d.y - 8, ZQF + ESP, M.medio);
    caixa(d.x - 9, d.y - 9, ZQF, d.x + 9, d.y + 9, ZQF + ESP, M.medio, 1);
  }

  /* ------------------------------- rolos ------------------------------- */
  const geoCoroaGodet = geoCoroa(R_COROA, 22);
  for (const d of defs) {
    const godet = d.r >= 10;
    const ehK = d.tipo === 'estriado';
    const ponta = godet ? 10 : 6;
    const re = Math.max(1.2, d.r * 0.28);
    const { grupo, giro } = pecas.rolo({ raio: d.r, comp: d.comp, tipo: ehK ? 'aco' : d.tipo, tampa: d.tampa ?? null, ponta });
    if (ehK) {
      // ranhuras circunferenciais alinhadas com as lâminas (as pontas entram nelas)
      giro.children[0].geometry = geoRoloRanhurado(d.r, d.comp, Z_LAMINAS);
    }
    const zPonta = d.comp / 2 + 1.2 + ponta; // fim da ponta de eixo de pecas.rolo
    if (godet) {
      // eixo atravessa a chapa de trás até a coroa da corrente [estimativa]
      const zFim = Z_COROA - 1.6;
      const e = pecas.cilindroEixo('z', re, zPonta + zFim, M.aco, { seg: 16 });
      e.position.z = (-zPonta + zFim) / 2;
      giro.add(e);
      const coroa = new T.Mesh(geoCoroaGodet, M.acoEscuro);
      coroa.position.z = Z_COROA;
      giro.add(coroa);
      const cubo = pecas.cilindroEixo('z', re * 1.5, 2.6, M.aco, { seg: 16 });
      cubo.position.z = Z_COROA + 1.6;
      giro.add(cubo);
    } else if (ehK) {
      // K acionado direto por motorredutor atrás (luva de acoplamento) [estimativa]
      const e = pecas.cilindroEixo('z', re, 96 - zPonta, M.aco, { seg: 16 });
      e.position.z = -(zPonta + 96) / 2;
      giro.add(e);
      const luva = pecas.cilindroEixo('z', 2.4, 4, M.acoEscuro, { seg: 16 });
      luva.position.z = -97;
      giro.add(luva);
    }
    fundirFilhos(giro);
    grupo.position.set(d.x, d.y, 0);
    add(grupo);
    ctx.registrarRolo(giro, d);

    // mancais: dentro da chapa de trás, dentro do quadro da frente e por fora da chapa de trás
    const mT = mancalFlange(re);
    mT.position.set(d.x, d.y, ZQT);
    add(mT);
    const mF = mancalFlange(re);
    mF.rotation.y = Math.PI;
    mF.position.set(d.x, d.y, ZQF);
    add(mF);
    const mE = mancalFlange(re);
    mE.rotation.y = Math.PI;
    mE.position.set(d.x, d.y, ZQT - ESP);
    add(mE);
  }

  /* --------------------------- barra de facas --------------------------- */
  const xF = FACA.x;
  // barra porta-lâminas acima do filme (y 214–224), ao longo de Z
  caixa(xF - 4, 214, -62, xF + 3, 224, 62, M.aluminio);
  // régua de fixação das lâminas (lado de saída) e parafusos
  caixa(xF + 3, 214.8, -57, xF + 4.2, 220, 57, M.acoEscuro);
  for (let z = -54; z <= 54.1; z += 12) {
    const p = pecas.cilindroEixo('x', 0.45, 0.6, M.preto, { seg: 8 });
    p.position.set(xF + 4.5, 218, z);
    add(p);
  }
  // lâminas: uma por corte (InstancedMesh)
  const laminas = new T.InstancedMesh(geoLamina(), M.lamina, Z_LAMINAS.length);
  const mInst = new T.Matrix4();
  Z_LAMINAS.forEach((z, i) => laminas.setMatrixAt(i, mInst.makeTranslation(xF, 214, z)));
  laminas.instanceMatrix.needsUpdate = true;
  laminas.castShadow = false;
  laminas.receiveShadow = true;
  laminas.name = 'laminas';
  add(laminas);
  // pontas da barra → garfos dos 2 cilindros pneumáticos (z = ±78)
  for (const lado of [-1, 1]) {
    caixa(xF - 4, 216, lado * 62, xF + 4, 221, lado * 82, M.acoEscuro);
    caixa(xF - 2.5, 221, lado * 76.5, xF + 2.5, 223.6, lado * 79.5, M.acoEscuro);
    // suporte do cilindro preso no quadro lateral, logo abaixo da tampa
    caixa(xF - 6, 238, lado * 72, xF + 6, 239.6, lado * 88, M.medio);
    const cil = pecas.cilindroPneumatico({ comp: 9, curso: 3, raio: 2.2, raioHaste: 0.7 });
    cil.userData.estender(1); // engatado: lâminas dentro do filme
    cil.rotation.z = Math.PI; // de cabeça para baixo: haste desce até a barra
    cil.position.set(xF, 238, lado * 78);
    add(cil);
  }

  /* --------------------------- aspiração das aparas --------------------------- */
  // coletor ao longo de Z sobre a capota
  const coletor = pecas.cilindroEixo('z', 4, 132, M.tubo, { seg: 24 });
  coletor.position.set(ASP.x, ASP.y, 0);
  add(coletor);
  for (const lado of [-1, 1]) {
    const tampa = pecas.cilindroEixo('z', 4.4, 1.2, M.tubo, { seg: 24 });
    tampa.position.set(ASP.x, ASP.y, lado * 66);
    add(tampa);
    // boca virada para baixo (funil) sobre a apara da borda
    const funil = new T.Mesh(new T.CylinderGeometry(4, 6, 5.5, 24, 1, true), M.tubo);
    funil.position.set(ASP.x, Y_BOCA + 2.75, lado * ASP.zBocas);
    add(pecas.sombra(funil));
    const aro = new T.Mesh(new T.TorusGeometry(6, 0.45, 8, 32), M.tubo);
    aro.rotation.x = Math.PI / 2;
    aro.position.set(ASP.x, Y_BOCA, lado * ASP.zBocas);
    add(pecas.sombra(aro));
    const fundoBoca = new T.Mesh(new T.CircleGeometry(5.6, 24), M.preto);
    fundoBoca.rotation.x = Math.PI / 2; // face para baixo
    fundoBoca.position.set(ASP.x, Y_BOCA + 0.4, lado * ASP.zBocas);
    add(fundoBoca);
    // apoio do coletor na capota
    caixa(ASP.x - 3.5, Y_TOPO, lado * 35 - 2.5, ASP.x + 3.5, ASP.y - 3, lado * 35 + 2.5, M.medio);
  }
  // caixa central + funil + bocal vertical até o encaixe da mangueira (BOCAL)
  caixa(ASP.x - 10, Y_TOPO, -11, ASP.x + 10, 250, 11, M.tubo, 1.5);
  const transicao = new T.Mesh(new T.CylinderGeometry(ASP.raio, 10, 6, 32), M.tubo);
  transicao.position.set(BOCAL[0], 253, BOCAL[2]);
  add(pecas.sombra(transicao));
  const bocal = pecas.cilindroEixo('y', ASP.raio, BOCAL[1] - 256, M.tubo, { seg: 32 });
  bocal.position.set(BOCAL[0], (BOCAL[1] + 256) / 2, BOCAL[2]);
  add(bocal);
  const abracadeira = pecas.cilindroEixo('y', ASP.raio + 0.45, 1.4, M.aco, { seg: 32 });
  abracadeira.position.set(BOCAL[0], BOCAL[1] - 3.4, BOCAL[2]);
  add(abracadeira);

  /* ------------------------------- capota ------------------------------- */
  // parte fixa sobre o godet e a aspiração
  caixa(1076, Y_TETO, ZQT - ESP, XD, Y_TOPO, ZQF + ESP, M.claro);
  // tampa articulada sobre a barra de facas (dobradiça ao longo de Z na borda de entrada) [estimativa]
  const tampaFacas = new T.Group();
  tampaFacas.name = 'tampaFacas';
  tampaFacas.userData.animado = true;
  tampaFacas.position.set(XE, Y_TOPO, 0);
  const larguraTampa = 1076 - XE;
  tampaFacas.add(pecas.caixaEntre(0, -1.5, ZQT - ESP, larguraTampa, 0, ZQF + ESP, M.claro));
  tampaFacas.add(pecas.caixaEntre(0, -5.5, ZQT - ESP, 1.2, -1.5, ZQF + ESP, M.claro)); // aba de entrada
  tampaFacas.add(pecas.caixaEntre(0, -5.5, ZQF + ESP, GF.x1 - XE, 0, ZQF + ESP + 1.2, M.claro)); // aba da frente
  tampaFacas.add(pecas.caixaEntre(0, -5.5, ZQT - ESP - 1.2, larguraTampa, 0, ZQT - ESP, M.claro)); // aba de trás
  tampaFacas.add(pecas.caixaEntre(GF.x1 - XE - 16, -4.4, ZQF + ESP + 1.2, GF.x1 - XE - 4, -2.6, ZQF + ESP + 3.2, M.preto, 0.5)); // puxador
  const avisoTampa = pecas.adesivo('geral', 9); // texto ilegível/inexistente → triângulo genérico [estimativa]
  avisoTampa.rotation.x = -Math.PI / 2;
  avisoTampa.position.set(larguraTampa * 0.55, 0.06, 62);
  tampaFacas.add(avisoTampa);
  add(tampaFacas);
  for (const z of [-70, 70]) {
    const dob = pecas.cilindroEixo('z', 1.1, 8, M.acoEscuro, { seg: 12 });
    dob.position.set(XE, Y_TOPO, z);
    add(dob);
  }

  /* --------------------------- frente (Foto 2) --------------------------- */
  // gabinete junto da IHM da torre
  const gabF = pecas.gabinete({ larg: GF.x1 - GF.x0, alt: GF.y1, prof: Z_GAB1 - Z_GAB0, material: M.claro, portas: 1, puxador: false });
  gabF.position.set(GF.x0, 0, Z_GAB0);
  add(gabF);
  // gabinete do godet: faixa estreita com a caixa de botões + porta de cima e porta de baixo (Foto 2)
  const gabG = pecas.gabinete({ larg: GG.x1 - GG.x0, alt: GG.y1, prof: Z_GAB1 - Z_GAB0, material: M.claro, portas: 1, puxador: false });
  gabG.position.set(GG.x0, 0, Z_GAB0);
  add(gabG);
  const xFaixa = GG.x0 + 15;
  caixa(xFaixa - 0.3, 4, Z_GAB1, xFaixa + 0.3, GG.y1 - 4, Z_GAB1 + 0.4, M.friso);
  caixa(xFaixa, 117.7, Z_GAB1, GG.x1 - 1, 118.3, Z_GAB1 + 0.4, M.friso);
  // fechos (pontos escuros nos cantos das portas, Foto 2) e puxadores
  const fechos = [
    [GF.x1 - 4, 214], [GF.x1 - 4, 16],
    [GG.x1 - 4, 214], [GG.x1 - 4, 126], [GG.x1 - 4, 110], [GG.x1 - 4, 16],
    [GG.x0 + 4, 214], [GG.x0 + 4, 16],
  ];
  for (const [x, y] of fechos) {
    const f = pecas.cilindroEixo('z', 1, 0.8, M.preto, { seg: 12 });
    f.position.set(x, y, Z_GAB1 + 0.4);
    add(f);
  }
  for (const [x, y] of [[GF.x1 - 6, 125], [GG.x1 - 6, 168], [GG.x1 - 6, 70]]) {
    const p = pecas.caixa(2.2, 14, 2.2, M.preto, 0.6);
    p.position.set(x, y, Z_GAB1 + 1.2);
    add(p);
  }
  // caixa pequena com 3 botões redondos vermelho/laranja (botões comuns; NÃO são de emergência)
  const caixaBotoes = pecas.painel({
    larg: 9,
    alt: 25,
    prof: 4,
    material: M.escuro,
    itens: [
      { tipo: 'botao', botao: 'pulsador', cor: '#d3261d', x: 0, y: 7.5, r: 1.6 },
      { tipo: 'botao', botao: 'pulsador', cor: '#b81f1a', x: 0, y: 0, r: 1.6 },
      { tipo: 'botao', botao: 'pulsador', cor: '#ef7d1a', x: 0, y: -7.5, r: 1.6 },
    ],
  });
  caixaBotoes.position.set(GG.x0 + 7.5, FATIADOR.caixaBotoes.y, Z_GAB1);
  add(caixaBotoes);
  // viga/capota da frente entre os gabinetes; embaixo fica o vão aberto (fitas à vista, Foto 2)
  caixa(GF.x1, Y_VIGA, ZQF + ESP, GG.x0, GF.y1, Z_GAB1, M.claro, 1);
  // sinaleiro no topo do gabinete da frente (Foto 2)
  const sin = pecas.sinaleiro(['vermelho', 'amarelo', 'verde'], 'verde');
  sin.position.set(FATIADOR.sinaleiro.x, FATIADOR.sinaleiro.y, FATIADOR.sinaleiro.z);
  add(sin);

  /* ---------------------- acionamento atrás [estimativa] ---------------------- */
  // corrente única em S nas coroas do godet (mesmo sentido de giro dos rolos) + motora e esticador no alto
  const D = { x: 1205, y: 128, r: 5, s: 1 }; // coroa do motorredutor
  const I = { x: 1090, y: 128, r: 4.5, s: 1 }; // coroa esticadora
  const circulos = [
    ...['B1', 'G1', 'B2', 'G2', 'B3'].map((id) => ({ x: rolo[id].x, y: rolo[id].y, r: R_COROA, s: rolo[id].sentido })),
    D,
    I,
  ];
  const pts = percursoCorrente(circulos);
  let comprimentoLaco = 0;
  for (let i = 1; i < pts.length; i++) comprimentoLaco += pts[i].distanceTo(pts[i - 1]);
  const cmPorRep = comprimentoLaco / Math.round(comprimentoLaco / 12.8); // 8 elos de ~1,6 cm por repetição
  const { geo: geoCorrente } = geoFaixaFechada(pts, 2.4, Z_COROA, cmPorRep);
  const matCorrente = mat('corrente').clone();
  matCorrente.map = texRep('corrente', 1, 1);
  matCorrente.name = 'correnteGodet1';
  const corrente = new T.Mesh(geoCorrente, matCorrente);
  corrente.castShadow = true;
  corrente.receiveShadow = true;
  corrente.name = 'correnteGodet1';
  add(corrente);
  const vCorrente = ctx.velocidade('v1') * (R_COROA / rolo.B1.r); // cm/s da corrente
  ctx.animar((dt) => {
    matCorrente.map.offset.x -= (vCorrente * dt) / cmPorRep;
  });
  // coroas motora e esticadora (giram com a corrente)
  for (const c of [D, I]) {
    const gc = new T.Group();
    const dentes = Math.round((22 * c.r) / R_COROA);
    gc.add(new T.Mesh(geoCoroa(c.r, dentes), M.acoEscuro));
    const cubo = pecas.cilindroEixo('z', 1.8, 2.4, M.aco, { seg: 16 });
    cubo.position.z = -1.4;
    gc.add(cubo);
    pecas.sombra(gc);
    fundirFilhos(gc);
    gc.position.set(c.x, c.y, Z_COROA);
    add(gc);
    ctx.registrarRolo(gc, { r: (rolo.B1.r * c.r) / R_COROA, secao: 'v1', sentido: c.s });
  }
  // eixo fixo do esticador
  const eixoI = pecas.cilindroEixo('z', 1.2, 8.4, M.aco, { seg: 12 });
  eixoI.position.set(I.x, I.y, ZQT - ESP - 4.2);
  add(eixoI);
  // motorredutor azul do godet (eixo de saída para +Z até a coroa motora)
  const mrGodet = pecas.motorredutor({ raioMotor: 7, compMotor: 22, caixaRed: [18, 18, 14] });
  mrGodet.position.set(D.x, D.y, -105.5);
  add(mrGodet);
  caixa(D.x - 9, D.y - 11, -119.5, D.x + 9, D.y - 9, ZQT - ESP, M.medio); // console do motor
  // motorredutor azul do rolo K (direto, atrás da chapa)
  const K = rolo.K;
  const mrK = pecas.motorredutor({ raioMotor: 5, compMotor: 16, caixaRed: [13, 13, 10] });
  mrK.position.set(K.x, K.y, -99);
  add(mrK);
  caixa(K.x - 6.5, K.y - 8.5, -109, K.x + 6.5, K.y - 6.5, ZQT - ESP, M.medio);
  // tela de proteção da corrente (caixa: fundo em tela, laterais e tampo em chapa amarela)
  const xT0 = 1080;
  const yT0 = 44;
  const yT1 = 142;
  const zT = -104;
  const tela = pecas.telaProtecao(XD - xT0, yT1 - yT0, { moldura: 3 });
  tela.rotation.y = Math.PI; // face para fora (−Z)
  tela.position.set(XD, yT0, zT);
  add(tela);
  caixa(xT0, yT1 - 1.5, zT, XD, yT1, ZQT - ESP, M.amarelo);
  caixa(xT0, yT0, zT, XD, yT0 + 1.5, ZQT - ESP, M.amarelo);
  caixa(xT0 - 1.4, yT0, zT, xT0, yT1, ZQT - ESP, M.amarelo);
  caixa(XD, yT0, zT, XD + 1.4, yT1, ZQT - ESP, M.amarelo);
  // conjunto de ar (filtro/regulador com manômetro) para os cilindros das facas [estimativa]
  caixa(1018, 128, ZQT - ESP - 1.2, 1046, 176, ZQT - ESP, M.medio);
  caixa(1022, 150, ZQT - ESP - 2.4, 1042, 158, ZQT - ESP - 1.2, M.escuro);
  const copo = pecas.cilindroEixo('y', 2.6, 10, M.aco, { seg: 20 });
  copo.position.set(1027, 145, ZQT - ESP - 5.6);
  add(copo);
  const cab1 = pecas.caixa(6, 5, 6.4, M.preto, 0.6);
  cab1.position.set(1027, 153, ZQT - ESP - 5.6);
  add(cab1);
  const cab2 = pecas.caixa(6, 6, 6.4, M.preto, 0.6);
  cab2.position.set(1038, 153.5, ZQT - ESP - 5.6);
  add(cab2);
  const manip = pecas.cilindroEixo('y', 1.8, 2.6, M.preto, { seg: 16 });
  manip.position.set(1038, 157.8, ZQT - ESP - 5.6);
  add(manip);
  const tuboAr = pecas.cilindroEixo('x', 0.6, 5, M.latao, { seg: 10 });
  tuboAr.position.set(1032.5, 153, ZQT - ESP - 5.6);
  add(tuboAr);
  const mano = pecas.manometro(2.3);
  mano.rotation.y = Math.PI;
  mano.position.set(1038, 153.5, ZQT - ESP - 9.6);
  add(mano);
  // aviso genérico atrás, acima da tela (texto não visível nas fotos) [estimativa]
  const avisoTras = pecas.adesivo('geral', 10);
  avisoTras.rotation.y = Math.PI;
  avisoTras.position.set(1150, 170, ZQT - ESP - 0.06);
  add(avisoTras);

  /* ---------------------------- efeitos e âncoras ---------------------------- */
  // tour: abre a tampa das facas para mostrar as lâminas
  let alvoTampa = 0;
  let fracaoTampa = 0;
  ctx.efeito('abrirCapaFacas', (ativo) => {
    alvoTampa = ativo ? 1 : 0;
  });
  ctx.animar((dt) => {
    if (fracaoTampa === alvoTampa) return;
    const passo = dt * 0.7;
    fracaoTampa = alvoTampa > fracaoTampa ? Math.min(alvoTampa, fracaoTampa + passo) : Math.max(alvoTampa, fracaoTampa - passo);
    const s = fracaoTampa * fracaoTampa * (3 - 2 * fracaoTampa);
    tampaFacas.rotation.z = s * ABERTURA_TAMPA;
  });

  ctx.ancora('fatiador.facas', new T.Vector3(FACA.x, FACA.y, 0));
  ctx.ancora('fatiador.bocal', new T.Vector3(BOCAL[0], BOCAL[1], BOCAL[2]));
  ctx.ancora('fatiador.bocaApara+', new T.Vector3(ASP.x, Y_BOCA, ASP.zBocas));
  ctx.ancora('fatiador.bocaApara-', new T.Vector3(ASP.x, Y_BOCA, -ASP.zBocas));
  ctx.ancora('fatiador.botoes', new T.Vector3(GG.x0 + 7.5, FATIADOR.caixaBotoes.y, Z_GAB1 + 3));
  ctx.ancora('fatiador.sinaleiro', new T.Vector3(FATIADOR.sinaleiro.x, FATIADOR.sinaleiro.y + 24, FATIADOR.sinaleiro.z));

  return g;
}
