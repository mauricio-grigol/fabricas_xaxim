/* =====================================================================
   TRAJETO DO MATERIAL — filme → fitas, percorrendo o caminho real
   ---------------------------------------------------------------------
   • Caminho no plano X-Y (largura em Z) pela sequência TRAJETO (layout.js).
   • Tangente entre dois rolos (círculos com sentido): fórmula do "círculo
     com sinal": k = sB·rB − sA·rA; θ = atan2(d) + acos(k/|d|);
     n = (cos θ, sin θ); TA = CA − sA·rA·n; TB = CB − sB·rB·n.
     sentido +1 = o material contorna o rolo no sentido anti-horário
     (rolo à esquerda de quem anda junto com o material).
   • Em cada rolo: arco do ponto de chegada ao ponto de saída.
   • Velocidade por trecho (VELOCIDADES); dentro da estufa sobe de v1 a v2.
   • Coordenada do material M(s) = ∫ v_ref / v(s) ds: a textura anda na
     velocidade local, mais rápida depois da estufa, e se estica onde a
     fita é estirada — como na máquina.
   ===================================================================== */
import * as THREE from 'three';
import { TRAJETO, ROLOS, roloPorId, MATERIAL, NUM_FITAS, FATIADOR } from './layout.js';
import { CORES } from '../dados.js';
import { tex, texRep } from './texturas.js';

const ESP = 0.3; // meia espessura do filme: afasta da superfície do rolo
const L_TEX = 40; // cm de material por repetição da textura

/* ------------------------- geometria do caminho ------------------------- */

function tangente(A, B) {
  const dx = B.x - A.x;
  const dy = B.y - A.y;
  const D = Math.hypot(dx, dy);
  const k = B.s * B.r - A.s * A.r;
  let c = k / D;
  if (Math.abs(c) >= 1) c = Math.sign(c) * 0.999; // não deveria acontecer com o layout atual
  const th = Math.atan2(dy, dx) + Math.acos(c);
  const nx = Math.cos(th);
  const ny = Math.sin(th);
  return {
    a: { x: A.x - A.s * A.r * nx, y: A.y - A.s * A.r * ny },
    b: { x: B.x - B.s * B.r * nx, y: B.y - B.s * B.r * ny },
  };
}

function normAng(a) {
  const d = Math.PI * 2;
  return ((a % d) + d) % d;
}

/** Monta as amostras {x, y, secao, trecho} do caminho todo. */
export function calcularCaminho() {
  const nos = [];
  const marcas = {};
  for (const n of TRAJETO) {
    if (n.tipo === 'ponto') nos.push({ id: n.id, x: n.x, y: n.y, r: 0, s: 1, secao: null });
    else if (n.tipo === 'rolo') {
      const d = roloPorId[n.id];
      nos.push({ id: d.id, x: d.x, y: d.y, r: d.r + ESP, s: d.sentido, secao: d.secao });
    } else marcas[n.tipo] = { ...n, apos: nos.length - 1 };
  }
  const tg = [];
  for (let i = 0; i < nos.length - 1; i++) tg.push(tangente(nos[i], nos[i + 1]));

  const pts = [];
  const push = (x, y, secao, trecho) => {
    const u = pts[pts.length - 1];
    if (u && Math.hypot(u.x - x, u.y - y) < 0.05) return;
    pts.push({ x, y, secao, trecho });
  };
  let secaoAtual = 'v0';
  for (let i = 0; i < nos.length - 1; i++) {
    const a = tg[i].a;
    const b = tg[i].b;
    const destino = nos[i + 1];
    const secReta = destino.secao || secaoAtual;
    // reta de saída do nó i até a chegada no nó i+1
    const comp = Math.hypot(b.x - a.x, b.y - a.y);
    const n = Math.max(1, Math.ceil(comp / 3));
    for (let j = 0; j <= n; j++) {
      const x = a.x + ((b.x - a.x) * j) / n;
      // inclui o ponto exato do corte (fatiador) na reta S1 → S2
      if (marcas.corte && marcas.corte.apos === i && j > 0) {
        const xa = a.x + ((b.x - a.x) * (j - 1)) / n;
        if (xa < marcas.corte.x && x > marcas.corte.x) {
          const f = (marcas.corte.x - a.x) / (b.x - a.x);
          push(marcas.corte.x, a.y + (b.y - a.y) * f, secReta, i);
        }
      }
      push(x, a.y + ((b.y - a.y) * j) / n, secReta, i);
    }
    secaoAtual = secReta;
    // arco sobre o rolo i+1
    if (i + 1 < nos.length - 1 && destino.r > 0) {
      const sai = tg[i + 1].a;
      const a0 = Math.atan2(b.y - destino.y, b.x - destino.x);
      const a1 = Math.atan2(sai.y - destino.y, sai.x - destino.x);
      const varr = destino.s > 0 ? normAng(a1 - a0) : -normAng(a0 - a1);
      const passos = Math.max(2, Math.ceil(Math.abs(varr) / THREE.MathUtils.degToRad(4)));
      for (let j = 1; j <= passos; j++) {
        const ang = a0 + (varr * j) / passos;
        push(destino.x + destino.r * Math.cos(ang), destino.y + destino.r * Math.sin(ang), destino.secao, `arco${i + 1}`);
      }
    }
  }
  return { pts, marcas, nos };
}

/* ------------------------------ fita (malha) ------------------------------ */

/**
 * Faixa extrudada em Z ao longo de uma polilinha do plano X-Y.
 * largura(i) dá a largura no ponto i; M[i] é a coordenada do material.
 */
function malhaFaixa(pts, M, largura, zCentro = 0) {
  const n = pts.length;
  const pos = new Float32Array(n * 2 * 3);
  const nor = new Float32Array(n * 2 * 3);
  const uv = new Float32Array(n * 2 * 2);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    let tx = b.x - a.x;
    let ty = b.y - a.y;
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl;
    ty /= tl;
    const w = largura(i) / 2;
    for (let k = 0; k < 2; k++) {
      const o = (i * 2 + k) * 3;
      pos[o] = p.x;
      pos[o + 1] = p.y;
      pos[o + 2] = zCentro + (k === 0 ? -w : w);
      nor[o] = -ty;
      nor[o + 1] = tx;
      nor[o + 2] = 0;
      const q = (i * 2 + k) * 2;
      uv[q] = k;
      uv[q + 1] = M[i] / L_TEX;
    }
  }
  const idx = [];
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return geo;
}

/* --------------------------------- criar --------------------------------- */

export default function criar(ctx) {
  const g = new THREE.Group();
  g.name = 'trajeto';
  g.userData.animado = true;
  const { pts, marcas } = calcularCaminho();
  const vel = (s) => ctx.velocidade(s);
  const vRef = vel('v0');

  // velocidade em cada amostra (rampa dentro da estufa)
  const est = marcas.estiragem;
  const v = pts.map((p) => {
    if (est && p.trecho === est.apos) {
      if (p.x <= est.x0) return vel(est.de);
      if (p.x >= est.x1) return vel(est.para);
      const f = (p.x - est.x0) / (est.x1 - est.x0);
      return vel(est.de) + (vel(est.para) - vel(est.de)) * f;
    }
    return vel(p.secao || 'v0');
  });

  // coordenada do material
  const M = new Float32Array(pts.length);
  for (let i = 1; i < pts.length; i++) {
    const ds = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    M[i] = M[i - 1] + (ds * vRef) / ((v[i] + v[i - 1]) / 2);
  }

  // divide em filme (antes do corte) e fitas (depois)
  const xCorte = marcas.corte ? marcas.corte.x : FATIADOR.facas.x;
  let iCorte = pts.findIndex((p) => p.trecho === marcas.corte?.apos && p.x >= xCorte);
  if (iCorte < 0) iCorte = Math.floor(pts.length / 3);
  const ptsFilme = pts.slice(0, iCorte + 1);
  const MFilme = M.slice(0, iCorte + 1);
  const ptsFitas = pts.slice(iCorte);
  const MFitas = M.slice(iCorte);

  const mapFilme = texRep('filme', 1, 1);
  const matFilme = new THREE.MeshStandardMaterial({
    color: new THREE.Color(CORES.fita),
    map: mapFilme,
    roughness: 0.42,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  const filme = new THREE.Mesh(malhaFaixa(ptsFilme, MFilme, () => MATERIAL.larguraFilme), matFilme);
  filme.castShadow = true;
  filme.receiveShadow = true;
  filme.name = 'filme';
  g.add(filme);

  // fitas: largura cai de 116 para 96 cm dentro da zona de estiragem
  const larguraFitas = (i) => {
    const p = ptsFitas[i];
    const e0 = MATERIAL.larguraFitasEntrada;
    const e1 = MATERIAL.larguraFitasSaida;
    if (!est || p.trecho !== est.apos) return p.x > (est?.x1 ?? 0) ? e1 : e0;
    if (p.x <= est.x0) return e0;
    if (p.x >= est.x1) return e1;
    return e0 + ((e1 - e0) * (p.x - est.x0)) / (est.x1 - est.x0);
  };
  const mapFitas = texRep('filme', 1, 1);
  const matFitas = new THREE.MeshStandardMaterial({
    color: new THREE.Color(CORES.fita),
    map: mapFitas,
    alphaMap: tex('fitas', NUM_FITAS, 0.7),
    alphaTest: 0.5,
    alphaToCoverage: true,
    roughness: 0.4,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  const fitas = new THREE.Mesh(malhaFaixa(ptsFitas, MFitas, larguraFitas), matFitas);
  fitas.castShadow = true;
  fitas.receiveShadow = true;
  fitas.name = 'fitas';
  g.add(fitas);

  // aparas das bordas: sobem do corte até as bocas de aspiração
  const A = FATIADOR.aspiracao;
  const yCorte = ptsFitas[0].y;
  const yBoca = A.y - A.raio;
  const ptsApara = [];
  const nA = 24;
  for (let j = 0; j <= nA; j++) {
    const f = j / nA;
    // sobe em curva suave: sai quase na horizontal e entra na vertical na boca
    const x = xCorte + (A.x - xCorte) * Math.sin((f * Math.PI) / 2);
    const y = yCorte + (yBoca - yCorte) * (1 - Math.cos((f * Math.PI) / 2));
    ptsApara.push({ x, y });
  }
  const MA = new Float32Array(ptsApara.length);
  const v1 = vel('v1');
  for (let i = 1; i < ptsApara.length; i++) MA[i] = MA[i - 1] + (Math.hypot(ptsApara[i].x - ptsApara[i - 1].x, ptsApara[i].y - ptsApara[i - 1].y) * vRef) / v1;
  for (const s of [-1, 1]) {
    const zc = s * (MATERIAL.larguraFilme / 2 - MATERIAL.larguraAparas / 2);
    const apara = new THREE.Mesh(malhaFaixa(ptsApara, MA, () => MATERIAL.larguraAparas, zc), matFilme);
    apara.name = 'apara';
    g.add(apara);
  }

  // anima: textura correndo na velocidade local
  let deslocamento = 0;
  ctx.animar((dt) => {
    deslocamento += (vRef * dt) / L_TEX;
    mapFilme.offset.y = -deslocamento;
    mapFitas.offset.y = -deslocamento;
  });

  // modo isolado (?estacao=trajeto): rolos de referência
  if (ctx.isolado) {
    const mref = new THREE.MeshStandardMaterial({ color: '#9aa1a8', metalness: 0.6, roughness: 0.4 });
    for (const r of ROLOS) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(r.r, r.r, r.comp, 32), mref);
      c.rotation.x = Math.PI / 2;
      c.position.set(r.x, r.y, 0);
      g.add(c);
    }
  }

  g.userData.amostras = pts.length;
  return g;
}
