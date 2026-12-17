/* =====================================================================
   PEÇAS — primitivas de modelagem em centímetros
   ---------------------------------------------------------------------
   Todas as funções devolvem Object3D com sombras ligadas.
   Convenções:
     • "Entre" = recebe dois cantos/pontos em coordenadas do grupo pai.
     • Peças com eixo (rolo, motor, cilindro) têm o eixo indicado e ficam
       centradas na origem, salvo quando dito o contrário.
     • Peças planas (placa, adesivo, tela, painel) ficam no plano XY,
       com a face visível para +Z. Gire o objeto para outras faces.
   ===================================================================== */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mat, matCor, matTextura } from './materiais.js';
import { tex, texRep } from './texturas.js';

const EIXO_Y = new THREE.Vector3(0, 1, 0);

export function v3(p) {
  return p instanceof THREE.Vector3 ? p.clone() : new THREE.Vector3(p[0], p[1], p[2]);
}

/** Liga sombras em toda a hierarquia. */
export function sombra(obj, projeta = true, recebe = true) {
  obj.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = projeta;
      o.receiveShadow = recebe;
    }
  });
  return obj;
}

/* --------------------------- caixas --------------------------- */

/** Caixa entre dois cantos (x0,y0,z0) e (x1,y1,z1). */
export function caixaEntre(x0, y0, z0, x1, y1, z1, material = mat('cinzaClaro'), raio = 0) {
  const sx = Math.abs(x1 - x0);
  const sy = Math.abs(y1 - y0);
  const sz = Math.abs(z1 - z0);
  const geo = raio > 0 ? new RoundedBoxGeometry(sx, sy, sz, 2, Math.min(raio, sx / 2, sy / 2, sz / 2)) : new THREE.BoxGeometry(sx, sy, sz);
  const m = new THREE.Mesh(geo, material);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return sombra(m);
}

/** Caixa centrada na origem. */
export function caixa(sx, sy, sz, material = mat('cinzaClaro'), raio = 0) {
  const geo = raio > 0 ? new RoundedBoxGeometry(sx, sy, sz, 2, Math.min(raio, sx / 2, sy / 2, sz / 2)) : new THREE.BoxGeometry(sx, sy, sz);
  return sombra(new THREE.Mesh(geo, material));
}

/**
 * Gabinete: caixa com portas desenhadas (frisos), puxadores e dobradiças.
 * Porta(s) na face +Z. Retorna Group com origem no canto (x0,y0,z0).
 */
export function gabinete({ larg, alt, prof: pz, material = mat('cinzaClaro'), portas = 1, puxador = true, raio = 1.5 }) {
  const g = new THREE.Group();
  const corpo = caixa(larg, alt, pz, material, raio);
  corpo.position.set(larg / 2, alt / 2, pz / 2);
  g.add(corpo);
  const friso = matCor('#8f959b', { metal: 0.3, rug: 0.5 });
  const lp = larg / portas;
  for (let i = 0; i < portas; i++) {
    const x = i * lp;
    // frisos verticais entre portas
    if (i > 0) {
      const f = caixa(0.6, alt - 6, 0.4, friso);
      f.position.set(x, alt / 2, pz + 0.1);
      g.add(f);
    }
    if (puxador) {
      const p = caixa(2.2, 14, 2.2, mat('preto'), 0.6);
      p.position.set(x + lp - 6, alt * 0.55, pz + 1.2);
      g.add(p);
    }
  }
  const topo = caixa(larg, 0.6, 0.4, friso);
  topo.position.set(larg / 2, alt - 3, pz + 0.1);
  g.add(topo);
  const pe = caixa(larg, 0.6, 0.4, friso);
  pe.position.set(larg / 2, 3, pz + 0.1);
  g.add(pe);
  return sombra(g);
}

/* ------------------------- cilindros e tubos ------------------------- */

/** Cilindro centrado na origem, com eixo 'x' | 'y' | 'z'. */
export function cilindroEixo(eixo, raio, comp, material = mat('aco'), { seg = 32, raioTopo = null, aberto = false } = {}) {
  const geo = new THREE.CylinderGeometry(raioTopo ?? raio, raio, comp, seg, 1, aberto);
  if (eixo === 'x') geo.rotateZ(-Math.PI / 2);
  else if (eixo === 'z') geo.rotateX(Math.PI / 2);
  return sombra(new THREE.Mesh(geo, material));
}

/** Cilindro entre dois pontos a e b. */
export function cilindroEntre(a, b, raio, material = mat('aco'), seg = 20) {
  const pa = v3(a);
  const pb = v3(b);
  const dir = new THREE.Vector3().subVectors(pb, pa);
  const comp = dir.length();
  const geo = new THREE.CylinderGeometry(raio, raio, comp, seg);
  const m = new THREE.Mesh(geo, material);
  m.position.copy(pa).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(EIXO_Y, dir.normalize());
  return sombra(m);
}

/** Perfil retangular (tubo quadrado/retangular de aço) entre dois pontos. */
export function perfil(a, b, larg = 6, alt = larg, material = mat('estrutura')) {
  const pa = v3(a);
  const pb = v3(b);
  const dir = new THREE.Vector3().subVectors(pb, pa);
  const comp = dir.length();
  const geo = new THREE.BoxGeometry(larg, comp, alt);
  const m = new THREE.Mesh(geo, material);
  m.position.copy(pa).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(EIXO_Y, dir.normalize());
  return sombra(m);
}

/** Perfil U (canal) ao longo de X, com abertura para +Z. Origem no início. */
export function perfilU(comp, alt = 16, aba = 6, esp = 0.8, material = mat('cinzaEscuro')) {
  const forma = new THREE.Shape();
  forma.moveTo(0, 0);
  forma.lineTo(aba, 0);
  forma.lineTo(aba, esp);
  forma.lineTo(esp, esp);
  forma.lineTo(esp, alt - esp);
  forma.lineTo(aba, alt - esp);
  forma.lineTo(aba, alt);
  forma.lineTo(0, alt);
  forma.closePath();
  const geo = new THREE.ExtrudeGeometry(forma, { depth: comp, bevelEnabled: false });
  geo.rotateY(Math.PI / 2); // extrusão ao longo de +X
  geo.translate(0, 0, aba);
  return sombra(new THREE.Mesh(geo, material));
}

/** Tubo curvo por pontos (CatmullRom). */
export function tuboCurvo(pontos, raio, material = mat('tubo'), { seg = 64, radial = 16, tensao = 0.2, tipo = 'catmullrom' } = {}) {
  const curva = new THREE.CatmullRomCurve3(pontos.map(v3), false, tipo, tensao);
  const geo = new THREE.TubeGeometry(curva, seg, raio, radial, false);
  const m = sombra(new THREE.Mesh(geo, material));
  m.userData.curva = curva;
  return m;
}

/** Tubo com cotovelos: linha poligonal com cantos arredondados (raio de curva). */
export function tuboCotovelos(pontos, raio, material = mat('tubo'), raioCurva = null) {
  const pts = pontos.map(v3);
  const rc = raioCurva ?? raio * 2.5;
  const caminho = new THREE.CurvePath();
  let atual = pts[0].clone();
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    if (i < pts.length - 1) {
      const dIn = new THREE.Vector3().subVectors(p, pts[i - 1]).normalize();
      const dOut = new THREE.Vector3().subVectors(pts[i + 1], p).normalize();
      const lIn = p.distanceTo(pts[i - 1]);
      const lOut = p.distanceTo(pts[i + 1]);
      const r = Math.min(rc, lIn * 0.45, lOut * 0.45);
      const a = p.clone().addScaledVector(dIn, -r);
      const b = p.clone().addScaledVector(dOut, r);
      caminho.add(new THREE.LineCurve3(atual.clone(), a));
      caminho.add(new THREE.QuadraticBezierCurve3(a, p.clone(), b));
      atual = b;
    } else {
      caminho.add(new THREE.LineCurve3(atual.clone(), p.clone()));
    }
  }
  const seg = Math.max(24, pts.length * 24);
  const geo = new THREE.TubeGeometry(caminho, seg, raio, 18, false);
  const m = sombra(new THREE.Mesh(geo, material));
  m.userData.curva = caminho;
  return m;
}

/** Mangueira em espiral (flexível com nervuras) por pontos. */
export function mangueiraEspiral(pontos, raio, { cor = '#eef0f0', passo = 3 } = {}) {
  const curva = new THREE.CatmullRomCurve3(pontos.map(v3), false, 'catmullrom', 0.35);
  const comp = curva.getLength();
  const seg = Math.max(48, Math.ceil(comp / 1.5));
  const geo = new THREE.TubeGeometry(curva, seg, raio, 18, false);
  // relevo de espiral: desloca os vértices radialmente com uma onda helicoidal
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i) * comp; // ao longo
    const ang = uv.getY(i) * Math.PI * 2; // em volta
    const onda = Math.cos((u / passo) * Math.PI * 2 + ang) * 0.5 + 0.5;
    const d = (onda > 0.6 ? 0.05 : -0.03) * raio;
    pos.setXYZ(i, pos.getX(i) + nor.getX(i) * d, pos.getY(i) + nor.getY(i) * d, pos.getZ(i) + nor.getZ(i) * d);
  }
  geo.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ color: new THREE.Color(cor), metalness: 0.0, roughness: 0.5 });
  const m = sombra(new THREE.Mesh(geo, material));
  m.userData.curva = curva;
  return m;
}

/** Flange/anel em volta de um eixo ('x' | 'y' | 'z'). */
export function flange(eixo, raio, esp = 1.5, material = mat('aco')) {
  return cilindroEixo(eixo, raio, esp, material, { seg: 32 });
}

/* ------------------------------- rolos ------------------------------- */

const geoCache = new Map();

function geoRoloEstriado(raio, comp, ranhuras = 24, fundoRanhura = 0.35) {
  const chave = `estr:${raio}:${comp}:${ranhuras}`;
  if (geoCache.has(chave)) return geoCache.get(chave);
  const forma = new THREE.Shape();
  const n = ranhuras * 8;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const f = (i % 8) / 8;
    const r = f < 0.25 ? raio - fundoRanhura : raio;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) forma.moveTo(x, y);
    else forma.lineTo(x, y);
  }
  const geo = new THREE.ExtrudeGeometry(forma, { depth: comp, bevelEnabled: false, curveSegments: 1 });
  geo.translate(0, 0, -comp / 2);
  geoCache.set(chave, geo);
  return geo;
}

/**
 * Rolo com eixo ao longo de Z (centrado na origem).
 * tipo: 'cromado' | 'borracha' | 'estriado' | 'aquecido' | 'aco'
 * tampa: nome do material das tampas das pontas (ex.: 'vermelhoTampa')
 * Retorna { grupo, giro } — gire `giro.rotation.z` para animar.
 * O grupo inclui pontas de eixo; mancais ficam por conta da estação.
 */
export function rolo({ raio, comp, tipo = 'cromado', tampa = null, ponta = 6, raioEixo = null, marcas = true }) {
  const grupo = new THREE.Group();
  const giro = new THREE.Group();
  grupo.add(giro);
  let corpo;
  if (tipo === 'estriado') {
    corpo = new THREE.Mesh(geoRoloEstriado(raio, comp), mat('aco'));
  } else {
    const material = tipo === 'borracha' ? mat('borracha') : tipo === 'aco' ? mat('aco') : mat('cromado');
    corpo = new THREE.Mesh(new THREE.CylinderGeometry(raio, raio, comp, 48, 1), material);
    corpo.rotation.x = Math.PI / 2;
  }
  giro.add(corpo);
  // tampas das pontas (com parafusos para ver a rotação)
  const re = raioEixo ?? Math.max(1.2, raio * 0.28);
  const matTampa = tampa ? mat(tampa) : tipo === 'borracha' ? mat('acoEscuro') : mat('aco');
  for (const lado of [-1, 1]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(raio * 0.98, raio * 0.98, 1.2, 40), matTampa);
    t.rotation.x = Math.PI / 2;
    t.position.z = lado * (comp / 2 + 0.6);
    giro.add(t);
    if (marcas) {
      const nP = raio > 9 ? 6 : 4;
      for (let i = 0; i < nP; i++) {
        const a = (i / nP) * Math.PI * 2;
        const p = new THREE.Mesh(new THREE.CylinderGeometry(raio * 0.07 + 0.25, raio * 0.07 + 0.25, 0.8, 8), mat('acoEscuro'));
        p.rotation.x = Math.PI / 2;
        p.position.set(Math.cos(a) * raio * 0.62, Math.sin(a) * raio * 0.62, lado * (comp / 2 + 1.4));
        giro.add(p);
      }
      // risco radial na tampa (marca visual de rotação)
      const r = new THREE.Mesh(new THREE.BoxGeometry(raio * 0.85, raio * 0.09 + 0.3, 0.3), mat('branco'));
      r.position.set(raio * 0.45, 0, lado * (comp / 2 + 1.35));
      giro.add(r);
    }
    const e = new THREE.Mesh(new THREE.CylinderGeometry(re, re, ponta, 20), mat('aco'));
    e.rotation.x = Math.PI / 2;
    e.position.z = lado * (comp / 2 + 1.2 + ponta / 2);
    giro.add(e);
  }
  if (tipo === 'aquecido') {
    // conexão rotativa (junta para óleo/água quente) na ponta de trás [estimativa]
    const j = new THREE.Mesh(new THREE.CylinderGeometry(re * 1.4, re * 1.4, 6, 20), mat('latao'));
    j.rotation.x = Math.PI / 2;
    j.position.z = -(comp / 2 + ponta + 4);
    grupo.add(j);
  }
  sombra(grupo);
  return { grupo, giro };
}

/** Mancal (bloco com rolamento) — centrado na origem, furo em Z. */
export function mancal(raioEixo = 2, material = mat('cinzaEscuro')) {
  const g = new THREE.Group();
  const base = caixa(raioEixo * 6, raioEixo * 1.6, raioEixo * 2.6, material, 0.4);
  base.position.y = -raioEixo * 1.6;
  g.add(base);
  const corpo = cilindroEixo('z', raioEixo * 2.1, raioEixo * 2.6, material, { seg: 24 });
  g.add(corpo);
  const tampa = cilindroEixo('z', raioEixo * 1.3, raioEixo * 2.8, mat('aco'), { seg: 20 });
  g.add(tampa);
  return sombra(g);
}

/* ------------------------------- motores ------------------------------- */

/**
 * Motor elétrico com aletas, tampa de ventilação perfurada, caixa de
 * ligação e pés. Eixo ao longo de +X: carcaça de x=0 a x=comp, eixo de
 * saída em x=comp. Centro do eixo na origem (y=0,z=0).
 */
export function motorEletrico({ raio = 30, comp = 120, material = mat('azulMotor'), aletas = 24, caixaLigacao = true, pes = true }) {
  const g = new THREE.Group();
  const corpo = cilindroEixo('x', raio, comp * 0.78, material, { seg: 48 });
  corpo.position.x = comp * 0.11 + comp * 0.39;
  g.add(corpo);
  // aletas longitudinais
  const geos = [];
  for (let i = 0; i < aletas; i++) {
    const a = (i / aletas) * Math.PI * 2;
    if (pes && Math.cos(a) < -0.85) continue; // deixa espaço para os pés (embaixo)
    const gA = new THREE.BoxGeometry(comp * 0.74, raio * 0.12, raio * 0.05);
    gA.translate(0, raio * 1.04, 0);
    gA.rotateX(a);
    gA.translate(comp * 0.11 + comp * 0.39, 0, 0);
    geos.push(gA);
  }
  const aletasMesh = new THREE.Mesh(mergeGeometries(geos), material);
  g.add(aletasMesh);
  // tampa traseira com ventilação (chapa perfurada)
  const tampaT = cilindroEixo('x', raio * 1.02, comp * 0.12, material, { seg: 40 });
  tampaT.position.x = comp * 0.06;
  g.add(tampaT);
  const grade = new THREE.Mesh(new THREE.CircleGeometry(raio * 0.86, 40), mat('chapaPerfurada'));
  grade.rotation.y = -Math.PI / 2;
  grade.position.x = -0.15;
  g.add(grade);
  const fundoGrade = new THREE.Mesh(new THREE.CircleGeometry(raio * 0.84, 32), mat('preto'));
  fundoGrade.rotation.y = -Math.PI / 2;
  fundoGrade.position.x = 1.2;
  g.add(fundoGrade);
  // tampa dianteira (flange) e eixo
  const tampaD = cilindroEixo('x', raio * 1.0, comp * 0.1, material, { seg: 40 });
  tampaD.position.x = comp * 0.95;
  g.add(tampaD);
  const eixo = cilindroEixo('x', raio * 0.16, comp * 0.12, mat('aco'), { seg: 16 });
  eixo.position.x = comp + comp * 0.05;
  g.add(eixo);
  if (caixaLigacao) {
    const cx = caixa(raio * 0.9, raio * 0.55, raio * 0.8, material, 1);
    cx.position.set(comp * 0.62, raio + raio * 0.3, 0);
    g.add(cx);
    const pr = cilindroEixo('z', raio * 0.12, raio * 0.3, mat('preto'), { seg: 12 });
    pr.position.set(comp * 0.62, raio + raio * 0.3, raio * 0.5);
    g.add(pr);
  }
  if (pes) {
    for (const x of [comp * 0.25, comp * 0.75]) {
      const p = caixa(comp * 0.16, raio * 0.35, raio * 1.6, material, 0.5);
      p.position.set(x, -raio * 0.95, 0);
      g.add(p);
    }
  }
  return sombra(g);
}

/**
 * Motorredutor compacto (motor pequeno + caixa de engrenagens).
 * Eixo de saída ao longo de +Z a partir da origem; corpo para -Z.
 */
export function motorredutor({ raioMotor = 7, compMotor = 22, material = mat('azulMotor'), caixaRed = [18, 18, 14] } = {}) {
  const g = new THREE.Group();
  const [cx, cy, cz] = caixaRed;
  const red = caixa(cx, cy, cz, material, 1.2);
  red.position.set(0, 0, -cz / 2);
  g.add(red);
  const motor = motorEletrico({ raio: raioMotor, comp: compMotor, material, aletas: 14, caixaLigacao: true, pes: false });
  motor.rotation.y = -Math.PI / 2; // eixo do motor apontando para +Z (para dentro do redutor)
  motor.position.set(cx * 0.12, cy * 0.15, -cz - compMotor * 1.1 - 1);
  g.add(motor);
  const saida = cilindroEixo('z', 1.6, 6, mat('aco'));
  saida.position.z = 3;
  g.add(saida);
  return sombra(g);
}

/* ---------------------------- pneumática ---------------------------- */

/**
 * Cilindro pneumático/hidráulico com haste. Eixo ao longo de +Y:
 * camisa de y=0 a y=comp; haste sai pelo topo. `curso` = curso máximo.
 * Use obj.userData.estender(f) com f de 0 (recolhido) a 1 (estendido).
 */
export function cilindroPneumatico({ comp = 30, curso = 20, raio = 3, raioHaste = 1, material = mat('aluminio'), hidraulico = false }) {
  const g = new THREE.Group();
  const camisa = cilindroEixo('y', raio, comp, hidraulico ? mat('cinzaEscuro') : material, { seg: 24 });
  camisa.position.y = comp / 2;
  g.add(camisa);
  for (const y of [1.2, comp - 1.2]) {
    const cab = caixa(raio * 2.3, 2.4, raio * 2.3, mat('aco'), 0.4);
    cab.position.y = y;
    g.add(cab);
  }
  // tirantes (barras roscadas)
  for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const t = cilindroEixo('y', 0.3, comp, mat('rosca'), { seg: 8 });
    t.position.set(dx * raio * 0.95, comp / 2, dz * raio * 0.95);
    g.add(t);
  }
  // conexões de ar
  for (const y of [2.5, comp - 2.5]) {
    const c = cilindroEixo('z', 0.6, 2.4, mat('latao'), { seg: 10 });
    c.position.set(0, y, raio * 1.2);
    g.add(c);
  }
  const haste = new THREE.Group();
  const h = cilindroEixo('y', raioHaste, curso + 4, mat('cromado'), { seg: 16 });
  h.position.y = (curso + 4) / 2;
  haste.add(h);
  const olhal = cilindroEixo('z', raioHaste * 1.6, raioHaste * 2, mat('aco'), { seg: 16 });
  olhal.position.y = curso + 4;
  haste.add(olhal);
  haste.position.y = comp - curso;
  g.add(haste);
  g.userData.haste = haste;
  g.userData.extensao = 0;
  g.userData.estender = (f) => {
    const ff = Math.min(1, Math.max(0, f));
    g.userData.extensao = ff;
    haste.position.y = comp - curso + curso * ff;
  };
  return sombra(g);
}

/* --------------------- proteções, telas e chapas --------------------- */

/** Tela de proteção com moldura (plano XY, face +Z, canto inferior esquerdo na origem). */
export function telaProtecao(larg, alt, { moldura = 3, tipo = 'tela', materialMoldura = mat('amarelo') } = {}) {
  const g = new THREE.Group();
  const m = moldura;
  const lados = [
    [larg / 2, m / 2, larg, m],
    [larg / 2, alt - m / 2, larg, m],
    [m / 2, alt / 2, m, alt],
    [larg - m / 2, alt / 2, m, alt],
  ];
  for (const [x, y, w, h] of lados) {
    const b = caixa(w, h, m * 0.8, materialMoldura);
    b.position.set(x, y, 0);
    g.add(b);
  }
  const material = (tipo === 'perfurada' ? mat('chapaPerfurada') : mat('telaArame')).clone();
  if (material.alphaMap) {
    material.alphaMap = material.alphaMap.clone();
    const rep = tipo === 'perfurada' ? 8 : 4;
    material.alphaMap.repeat.set((larg / 100) * rep, (alt / 100) * rep);
    material.alphaMap.needsUpdate = true;
  }
  const painel = new THREE.Mesh(new THREE.PlaneGeometry(larg - m, alt - m), material);
  painel.position.set(larg / 2, alt / 2, 0);
  g.add(painel);
  return sombra(g);
}

/** Chapa perfurada solta (plano XY, face +Z, centrada). */
export function chapaPerfurada(larg, alt, furosPor100 = 8) {
  const material = mat('chapaPerfurada').clone();
  material.alphaMap = material.alphaMap.clone();
  material.alphaMap.repeat.set((larg / 100) * furosPor100, (alt / 100) * furosPor100);
  material.alphaMap.needsUpdate = true;
  return sombra(new THREE.Mesh(new THREE.PlaneGeometry(larg, alt), material));
}

/* ------------------------ painéis e comandos ------------------------ */

/**
 * Botão: tipo 'cogumelo' (emergência), 'pulsador' ou 'seletor'.
 * Eixo do botão para +Z (sai da face). Base na origem.
 */
export function botao(tipo = 'pulsador', cor = '#2fb34a', raio = 1.4) {
  const g = new THREE.Group();
  const aro = cilindroEixo('z', raio * 1.35, 0.8, mat('acoEscuro'), { seg: 20 });
  aro.position.z = 0.4;
  g.add(aro);
  if (tipo === 'cogumelo') {
    const base = cilindroEixo('z', raio * 1.9, 0.6, mat('amarelo'), { seg: 24 });
    base.position.z = 0.3;
    g.add(base);
    const haste = cilindroEixo('z', raio * 0.7, 1.6, mat('preto'), { seg: 16 });
    haste.position.z = 1.4;
    g.add(haste);
    const cab = new THREE.Mesh(new THREE.SphereGeometry(raio * 1.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), matCor('#d11f1f', { rug: 0.35 }));
    cab.rotation.x = Math.PI / 2;
    cab.position.z = 2.2;
    g.add(cab);
  } else if (tipo === 'seletor') {
    const corpo = cilindroEixo('z', raio, 1.2, mat('preto'), { seg: 20 });
    corpo.position.z = 1;
    g.add(corpo);
    const alav = caixa(raio * 1.7, raio * 0.45, 1.2, mat('preto'));
    alav.position.z = 1.8;
    g.add(alav);
  } else {
    const cab = cilindroEixo('z', raio, 1.2, matCor(cor, { rug: 0.35 }), { seg: 20 });
    cab.position.z = 1.2;
    g.add(cab);
  }
  return sombra(g);
}

/** Placa plana com textura (face +Z, centrada). */
export function placa(textura, larg, alt, opcoes = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(larg, alt), matTextura(textura, opcoes));
  m.receiveShadow = true;
  return m;
}

/** Adesivo de advertência triangular (face +Z, centrado). */
export function adesivo(tipo = 'geral', tam = 10, comTexto = false) {
  const textura = tex('advertencia', tipo, comTexto);
  const alt = comTexto ? tam * (632 / 512) : tam;
  return placa(textura, tam, alt, { transparente: true });
}

/**
 * Painel de comando: caixa com face frontal (+Z) e itens.
 * itens: [{ tipo:'botao', botao:'pulsador'|'cogumelo'|'seletor', cor, x, y, r }]
 *        [{ tipo:'tela', textura, x, y, larg, alt, brilho }]
 *        [{ tipo:'placa', textura, x, y, larg, alt }]
 * x,y medidos do centro da face. Origem no centro da face traseira.
 */
export function painel({ larg = 30, alt = 40, prof: pz = 12, material = mat('cinzaClaro'), itens = [] }) {
  const g = new THREE.Group();
  const corpo = caixa(larg, alt, pz, material, 1);
  corpo.position.z = pz / 2;
  g.add(corpo);
  for (const it of itens) {
    if (it.tipo === 'botao') {
      const b = botao(it.botao || 'pulsador', it.cor || '#2fb34a', it.r || 1.4);
      b.position.set(it.x, it.y, pz);
      g.add(b);
    } else if (it.tipo === 'tela' || it.tipo === 'placa') {
      const p = placa(it.textura, it.larg, it.alt, { emissivo: it.brilho ?? (it.tipo === 'tela' ? 0.55 : 0) });
      p.position.set(it.x, it.y, pz + 0.12);
      g.add(p);
      if (it.tipo === 'tela') {
        const moldura = caixa(it.larg + 2, it.alt + 2, 0.6, mat('preto'), 0.3);
        moldura.position.set(it.x, it.y, pz - 0.1);
        g.add(moldura);
      }
    }
  }
  return sombra(g);
}

/** Sinaleiro (coluna luminosa). Base na origem, cresce em +Y. */
export function sinaleiro(cores = ['vermelho', 'amarelo', 'verde'], acesa = 'verde') {
  const g = new THREE.Group();
  const base = cilindroEixo('y', 2.6, 3, mat('preto'), { seg: 20 });
  base.position.y = 1.5;
  g.add(base);
  const haste = cilindroEixo('y', 1, 6, mat('aco'), { seg: 12 });
  haste.position.y = 6;
  g.add(haste);
  let y = 9;
  const nomes = { vermelho: 'luzVermelha', amarelo: 'luzAmarela', verde: 'luzVerde' };
  const corApagada = { vermelho: '#7a2626', amarelo: '#7a6a26', verde: '#2b5e35' };
  // `cores` vem de cima para baixo (vermelho no topo); monta de baixo para cima
  for (const c of [...cores].reverse()) {
    const material = c === acesa ? mat(nomes[c]) : matCor(corApagada[c], { rug: 0.3 });
    const s = cilindroEixo('y', 2.6, 4.2, material, { seg: 20 });
    s.position.y = y + 2.1;
    s.castShadow = false;
    g.add(s);
    y += 4.4;
  }
  const topo = cilindroEixo('y', 2.6, 1.2, mat('preto'), { seg: 20 });
  topo.position.y = y + 0.6;
  g.add(topo);
  return sombra(g);
}

/** Volante (manopla) no plano XY, eixo para +Z. */
export function volante(raio = 10, material = mat('aco')) {
  const g = new THREE.Group();
  const aro = new THREE.Mesh(new THREE.TorusGeometry(raio, raio * 0.09, 10, 40), material);
  g.add(aro);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const r = perfil([0, 0, 0], [Math.cos(a) * raio, Math.sin(a) * raio, 0], raio * 0.08, raio * 0.08, material);
    g.add(r);
  }
  const cubo = cilindroEixo('z', raio * 0.18, raio * 0.3, material);
  g.add(cubo);
  const man = cilindroEixo('z', raio * 0.08, raio * 0.5, mat('preto'));
  man.position.set(raio, 0, raio * 0.25);
  g.add(man);
  return sombra(g);
}

/** Manômetro (mostrador redondo) com face para +Z. */
export function manometro(raio = 4) {
  const g = new THREE.Group();
  const corpo = cilindroEixo('z', raio, raio * 0.6, mat('aco'), { seg: 28 });
  g.add(corpo);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.beginPath();
  x.arc(64, 64, 62, 0, Math.PI * 2);
  x.fill();
  x.strokeStyle = '#222';
  x.lineWidth = 3;
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    x.beginPath();
    x.moveTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46);
    x.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56);
    x.stroke();
  }
  x.strokeStyle = '#c00';
  x.lineWidth = 4;
  x.beginPath();
  x.moveTo(64, 64);
  x.lineTo(64 + Math.cos(Math.PI * 1.6) * 44, 64 + Math.sin(Math.PI * 1.6) * 44);
  x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.CircleGeometry(raio * 0.85, 28), matTextura(t));
  face.position.z = raio * 0.31;
  g.add(face);
  return sombra(g);
}

/* ------------------------------ cenário ------------------------------ */

/** Pallet de madeira (120 × 100 × 14), canto na origem, topo em y=14. */
export function pallet(larg = 120, pz = 100) {
  const g = new THREE.Group();
  const madeira = mat('madeira');
  for (let i = 0; i < 7; i++) {
    const t = caixa(larg, 2, 10, madeira);
    t.position.set(larg / 2, 13, 5 + i * (pz - 10) * (1 / 6));
    g.add(t);
  }
  for (const z of [5, pz / 2, pz - 5]) {
    for (const x of [6, larg / 2, larg - 6]) {
      const b = caixa(12, 8, 10, madeira);
      b.position.set(x, 8, z);
      g.add(b);
    }
  }
  for (const z of [5, pz / 2, pz - 5]) {
    const t = caixa(larg, 2, 10, madeira);
    t.position.set(larg / 2, 3, z);
    g.add(t);
  }
  return sombra(g);
}

/** Saco de ráfia (com trama) deitado, centrado, ~60 × 14 × 40. */
export function sacoRafia(comp = 60, alt = 14, larg = 40) {
  const geo = new RoundedBoxGeometry(comp, alt, larg, 4, Math.min(6, alt / 2 - 0.5));
  const material = new THREE.MeshStandardMaterial({ map: texRep('trama', comp / 10, larg / 10), roughness: 0.75, metalness: 0 });
  return sombra(new THREE.Mesh(geo, material));
}

/** Converte graus em radianos. */
export const rad = THREE.MathUtils.degToRad;
