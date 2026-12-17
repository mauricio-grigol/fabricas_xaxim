// Gerador de galpões a partir de um polígono de planta + perfil de telhado.
// Coordenadas de entrada: metros locais (x leste, y norte). Saída three.js: (x, altura, -y).
import * as THREE from 'three';
import { signedArea } from '../data/geo.js';
import { WALL_TEX_HEIGHT } from './textures.js';

const UP = new THREE.Vector3(0, 1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);

export function axisFrame(angleDeg) {
  const t = (angleDeg * Math.PI) / 180;
  const A = [Math.cos(t), Math.sin(t)]; // direção da cumeeira
  const S = [Math.sin(t), -Math.cos(t)]; // direção do perfil (perpendicular)
  return {
    A,
    S,
    A3: new THREE.Vector3(A[0], 0, -A[1]),
    S3: new THREE.Vector3(S[0], 0, -S[1]),
    toAS: ([x, y]) => [x * A[0] + y * A[1], x * S[0] + y * S[1]],
    toXY: (a, s) => [a * A[0] + s * S[0], a * A[1] + s * S[1]],
  };
}

// ---------- perfil do telhado: lista de [s, z] linear por partes ----------
function makeProfile(roof, eave, s0, s1) {
  const type = roof?.type || 'flat';
  if (type === 'gable') {
    const n = Math.max(1, roof.spans || 1);
    const span = (s1 - s0) / n;
    const pts = [];
    for (let k = 0; k <= 2 * n; k++) pts.push([s0 + (k * span) / 2, eave + (k % 2 ? roof.rise ?? 1.5 : 0)]);
    return pts;
  }
  if (type === 'mono') return [[s0, eave + (roof.rise ?? 0.8)], [s1, eave]];
  if (type === 'sawtooth') {
    const n = Math.max(1, roof.spans || 1);
    const span = (s1 - s0) / n;
    const pts = [];
    for (let k = 0; k < n; k++) {
      const a = s0 + k * span;
      pts.push([a, eave], [a + span * 0.9, eave + roof.rise], [a + span * 0.9 + 0.05, eave]);
    }
    pts.push([s1, eave]);
    return pts;
  }
  return [[s0, eave], [s1, eave]];
}

export function zAt(prof, s) {
  if (s <= prof[0][0]) return prof[0][1];
  for (let i = 0; i < prof.length - 1; i++) {
    const [sa, za] = prof[i];
    const [sb, zb] = prof[i + 1];
    if (s <= sb) return sb - sa < 1e-9 ? zb : za + ((zb - za) * (s - sa)) / (sb - sa);
  }
  return prof[prof.length - 1][1];
}

// ---------- utilidades geométricas 2D ----------
function clipHalf(poly, f) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const P = poly[i];
    const Q = poly[(i + 1) % poly.length];
    const fp = f(P);
    const fq = f(Q);
    if (fp >= 0) out.push(P);
    if (fp >= 0 !== fq >= 0) {
      const t = fp / (fp - fq);
      out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]);
    }
  }
  return out;
}
const clipStrip = (poly, lo, hi) => clipHalf(clipHalf(poly, (p) => p[1] - lo), (p) => hi - p[1]);

function dedupe(poly) {
  const out = [];
  for (const p of poly) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4) out.push(p);
  }
  if (out.length > 2) {
    const a = out[0];
    const b = out[out.length - 1];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-4) out.pop();
  }
  return out;
}

/** Intervalo [aMin, aMax] da planta na linha s = constante. */
export function aRangeAt(polyAS, s) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < polyAS.length; i++) {
    const [a1, s1] = polyAS[i];
    const [a2, s2] = polyAS[(i + 1) % polyAS.length];
    if ((s >= Math.min(s1, s2) - 1e-6) && (s <= Math.max(s1, s2) + 1e-6)) {
      if (Math.abs(s2 - s1) < 1e-9) {
        lo = Math.min(lo, a1, a2);
        hi = Math.max(hi, a1, a2);
      } else {
        const a = a1 + ((a2 - a1) * (s - s1)) / (s2 - s1);
        lo = Math.min(lo, a);
        hi = Math.max(hi, a);
      }
    }
  }
  return lo <= hi ? [lo, hi] : null;
}

// ---------- montagem de BufferGeometry com normais planas ----------
class GeoBuilder {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.uv = [];
  }
  /** p = [x, h, z] (three) ; uv = [u, v] ; want = Vector3 normal desejada (opcional) */
  tri(p1, p2, p3, uv1, uv2, uv3, want) {
    const a = new THREE.Vector3(...p1);
    const b = new THREE.Vector3(...p2);
    const c = new THREE.Vector3(...p3);
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    if (n.lengthSq() < 1e-12) return;
    n.normalize();
    if (want && n.dot(want) < 0) {
      [p2, p3] = [p3, p2];
      [uv2, uv3] = [uv3, uv2];
      n.negate();
    }
    this.pos.push(...p1, ...p2, ...p3);
    for (let i = 0; i < 3; i++) this.nor.push(n.x, n.y, n.z);
    this.uv.push(...uv1, ...uv2, ...uv3);
  }
  quad(p1, p2, p3, p4, uv1, uv2, uv3, uv4, want) {
    this.tri(p1, p2, p3, uv1, uv2, uv3, want);
    this.tri(p1, p3, p4, uv1, uv3, uv4, want);
  }
  get empty() {
    return this.pos.length === 0;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/** Prisma: perfil 2D [ds, dh] (sentido anti-horário) extrudado ao longo da cumeeira de a0 a a1. */
function addPrism(builders, profile, a0, a1, sC, hBase, af, sideIndex) {
  const P = (a, ds, dh) => {
    const [x, y] = af.toXY(a, sC + ds);
    return [x, hBase + dh, -y];
  };
  const n = profile.length;
  for (let i = 0; i < n; i++) {
    const [d1, h1] = profile[i];
    const [d2, h2] = profile[(i + 1) % n];
    const ex = d2 - d1, ey = h2 - h1;
    const want = af.S3.clone().multiplyScalar(ey).add(UP.clone().multiplyScalar(-ex)).normalize();
    const b = builders[sideIndex(i)];
    const L = Math.hypot(ex, ey);
    b.quad(P(a0, d1, h1), P(a1, d1, h1), P(a1, d2, h2), P(a0, d2, h2), [a0 / 4, 0], [a1 / 4, 0], [a1 / 4, L / 4], [a0 / 4, L / 4], want);
  }
  const tris = THREE.ShapeUtils.triangulateShape(profile.map(([d, h]) => new THREE.Vector2(d, h)), []);
  const capB = builders[0];
  for (const [i, j, k] of tris) {
    for (const [a, sign] of [[a0, -1], [a1, 1]]) {
      const want = af.A3.clone().multiplyScalar(sign);
      capB.tri(P(a, ...profile[i]), P(a, ...profile[j]), P(a, ...profile[k]),
        [profile[i][0] / 4, profile[i][1] / 4], [profile[j][0] / 4, profile[j][1] / 4], [profile[k][0] / 4, profile[k][1] / 4], want);
    }
  }
}

/**
 * Constrói um prédio.
 * spec: { worldPoly, ridgeAngle, eave, roof, roofMat, wallMat, edgeMat, extras: { glassMat, skyMat, louverMat, solarMat } }
 */
export function buildBuilding(spec) {
  const { worldPoly, ridgeAngle, eave, roof = { type: 'flat' }, base = -0.3 } = spec;
  const af = axisFrame(ridgeAngle);
  const polyAS = worldPoly.map(af.toAS);
  const ss = polyAS.map((p) => p[1]);
  const s0 = Math.min(...ss), s1 = Math.max(...ss);
  const prof = makeProfile(roof, eave, s0, s1);
  const parapet = roof.type === 'flat' ? roof.parapet ?? 0.8 : 0;
  const wallTop = (s) => zAt(prof, s) + parapet;

  const roofB = new GeoBuilder();
  const glassB = new GeoBuilder();
  const wallB = new GeoBuilder();
  const skyB = new GeoBuilder();
  const louverB = new GeoBuilder();
  const solarB = new GeoBuilder();
  const skyUnderB = new GeoBuilder();

  // --- cobertura ---
  for (let k = 0; k < prof.length - 1; k++) {
    const [sa, za] = prof[k];
    const [sb, zb] = prof[k + 1];
    if (sb - sa < 1e-4) continue;
    const strip = dedupe(clipStrip(polyAS, sa, sb));
    if (strip.length < 3) continue;
    const steep = Math.abs(zb - za) / (sb - sa) > 2.5;
    const target = steep ? glassB : roofB;
    const tris = THREE.ShapeUtils.triangulateShape(strip.map(([a, s]) => new THREE.Vector2(a, s)), []);
    for (const [i, j, l] of tris) {
      const pts = [strip[i], strip[j], strip[l]].map(([a, s]) => {
        const [x, y] = af.toXY(a, s);
        return [x, zAt(prof, s), -y];
      });
      const uvs = [strip[i], strip[j], strip[l]].map(([a, s]) => [a / 4, s / 4]);
      target.tri(pts[0], pts[1], pts[2], uvs[0], uvs[1], uvs[2], UP);
    }
  }

  // --- paredes ---
  const ccw = signedArea(worldPoly) > 0;
  let along = 0;
  const breaks = prof.map((p) => p[0]);
  const edges = [];
  for (let i = 0; i < worldPoly.length; i++) {
    const P = worldPoly[i];
    const Q = worldPoly[(i + 1) % worldPoly.length];
    const dx = Q[0] - P[0], dy = Q[1] - P[1];
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) continue;
    const n2 = ccw ? [dy / len, -dx / len] : [-dy / len, dx / len];
    const want = new THREE.Vector3(n2[0], 0, -n2[1]);
    edges.push({ P, Q, len, n2 });
    const [, sP] = af.toAS(P);
    const [, sQ] = af.toAS(Q);
    const ts = [0, 1];
    // vãos de portão nesta aresta (a parede começa acima do vão)
    const holes = (spec.openings || []).filter((o) => o.edge === i).map((o) => {
      const c = Math.min(Math.max(o.at, 2.8), len - 2.8) / len;
      const hw = o.width / 2 / len;
      ts.push(c - hw, c + hw);
      return { t0: c - hw, t1: c + hw, h: o.height };
    });
    if (Math.abs(sQ - sP) > 1e-9) {
      for (const b of breaks) {
        const t = (b - sP) / (sQ - sP);
        if (t > 1e-6 && t < 1 - 1e-6) ts.push(t);
      }
    }
    ts.sort((a, b) => a - b);
    for (let k = 0; k < ts.length - 1; k++) {
      const t0 = ts[k], t1 = ts[k + 1];
      const A = [P[0] + dx * t0, P[1] + dy * t0];
      const B = [P[0] + dx * t1, P[1] + dy * t1];
      const hA = wallTop(sP + (sQ - sP) * t0);
      const hB = wallTop(sP + (sQ - sP) * t1);
      const uA = (along + len * t0) / 8, uB = (along + len * t1) / 8;
      const H = WALL_TEX_HEIGHT;
      const tm = (t0 + t1) / 2;
      const hole = holes.find((o) => tm > o.t0 && tm < o.t1);
      const bot = hole ? hole.h : base;
      wallB.quad([A[0], bot, -A[1]], [B[0], bot, -B[1]], [B[0], hB, -B[1]], [A[0], hA, -A[1]],
        [uA, bot / H], [uB, bot / H], [uB, hB / H], [uA, hA / H], want);
      if (parapet > 0) {
        // face interna da platibanda
        const hi = eave;
        wallB.quad([A[0], hi, -A[1]], [B[0], hi, -B[1]], [B[0], hB, -B[1]], [A[0], hA, -A[1]],
          [uA, 0.6], [uB, 0.6], [uB, 0.62], [uA, 0.62], want.clone().negate());
      }
    }
    along += len;
  }

  // --- claraboias / ventilação / lanternim / painéis solares ---
  const slopes = [];
  for (let k = 0; k < prof.length - 1; k++) {
    const [sa, za] = prof[k];
    const [sb, zb] = prof[k + 1];
    if (sb - sa < 1e-3) continue;
    const steep = Math.abs(zb - za) / (sb - sa) > 2.5;
    const low = za <= zb ? sa : sb;
    const high = za <= zb ? sb : sa;
    slopes.push({ k, low, high, steep, flat: Math.abs(zb - za) < 1e-6 });
  }
  const slopeRange = (sl, from, to) => {
    const sA = sl.low + (sl.high - sl.low) * from;
    const sB = sl.low + (sl.high - sl.low) * to;
    const r1 = aRangeAt(polyAS, sA);
    const r2 = aRangeAt(polyAS, sB);
    if (!r1 || !r2) return null;
    return { sA, sB, aMin: Math.max(r1[0], r2[0]), aMax: Math.min(r1[1], r2[1]) };
  };
  const roofQuad = (builder, a0, a1, sA, sB, lift, uvScale = [4, 4], want = UP) => {
    const pt = (a, s) => {
      const [x, y] = af.toXY(a, s);
      return [x, zAt(prof, s) + lift, -y];
    };
    builder.quad(pt(a0, sA), pt(a1, sA), pt(a1, sB), pt(a0, sB),
      [0, 0], [(a1 - a0) / uvScale[0], 0], [(a1 - a0) / uvScale[0], Math.abs(sB - sA) / uvScale[1]], [0, Math.abs(sB - sA) / uvScale[1]], want);
  };

  if (roof.skylights) {
    const { step = 5, width = 1.1, from = 0.25, to = 0.75 } = roof.skylights;
    for (const sl of slopes) {
      if (sl.steep || sl.flat) continue;
      const r = slopeRange(sl, from, to);
      if (!r) continue;
      for (let a = r.aMin + 2.5; a + width <= r.aMax - 2; a += step) {
        roofQuad(skyB, a, a + width, r.sA, r.sB, 0.05);
        // face de baixo: claraboia vista de dentro do galpão
        roofQuad(skyUnderB, a, a + width, r.sA, r.sB, -0.05, [4, 4], DOWN);
      }
    }
  }
  if (roof.ridgeVent && roof.type === 'gable') {
    for (let k = 1; k < prof.length - 1; k += 2) {
      const [sr, zr] = prof[k];
      const r = aRangeAt(polyAS, sr);
      if (!r) continue;
      const prof2 = [[-0.7, -0.2], [0.7, -0.2], [0.7, 0.42], [0, 0.72], [-0.7, 0.42]];
      addPrism([roofB, louverB], prof2, r[0] + 2, r[1] - 2, sr, zr, af, (i) => (i === 1 || i === 4 ? 1 : 0));
    }
  }
  if (roof.monitors) {
    for (const m of roof.monitors) {
      const k = 1 + 2 * (m.ridge || 0);
      if (!prof[k]) continue;
      const [sr, zr] = prof[k];
      const r = aRangeAt(polyAS, sr);
      if (!r) continue;
      const w = m.width / 2, h = m.height;
      const prof2 = [[-w, -0.5], [w, -0.5], [w, h * 0.7], [0, h], [-w, h * 0.7]];
      addPrism([roofB, louverB], prof2, r[0] + m.a0, Math.min(r[0] + m.a1, r[1] - 1), sr, zr, af, (i) => (i === 1 || i === 4 ? 1 : 0));
    }
  }
  if (roof.solar) {
    for (const sp of roof.solar) {
      const sl = slopes[sp.slope];
      if (!sl || sl.steep) continue;
      const r = slopeRange(sl, sp.from ?? 0.15, sp.to ?? 0.85);
      if (!r) continue;
      const a0 = Math.max(r.aMin + 1, r.aMin + (sp.a0 ?? 1));
      const a1 = Math.min(r.aMax - 1, r.aMin + (sp.a1 ?? 1e9));
      if (a1 - a0 < 2) continue;
      roofQuad(solarB, a0, a1, r.sA, r.sB, 0.16, [1, 2]);
    }
  }

  // --- malhas ---
  const group = new THREE.Group();
  const pick = [];
  const add = (builder, mat, { cast = true, receive = true, isPick = true } = {}) => {
    if (builder.empty || !mat) return null;
    const m = new THREE.Mesh(builder.build(), mat);
    m.castShadow = cast;
    m.receiveShadow = receive;
    group.add(m);
    if (isPick) pick.push(m);
    return m;
  };
  const roofMesh = add(roofB, spec.roofMat);
  const wallMesh = add(wallB, spec.wallMat);
  add(glassB, spec.extras?.glassMat);
  add(skyB, spec.extras?.skyMat, { cast: false });
  add(louverB, spec.extras?.louverMat);
  add(solarB, spec.extras?.solarMat, { cast: false });
  add(skyUnderB, spec.extras?.skyMat, { cast: false, receive: false, isPick: false });
  if (spec.edgeMat) {
    for (const m of [roofMesh, wallMesh]) {
      if (!m) continue;
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 20), spec.edgeMat);
      e.raycast = () => {};
      group.add(e);
    }
  }
  const ridge = Math.max(...prof.map((p) => p[1])) + parapet;
  return { group, pick, edges, prof, polyAS, af, ridge, eave };
}

// ---------- portas, docas, portões ----------
const shared = {};
function sharedGeo(key, make) {
  if (!shared[key]) shared[key] = make();
  return shared[key];
}

/**
 * Cria a porta numa aresta da planta. Sistema local: X ao longo da parede, Y para cima, Z para fora.
 * Retorna { group, center: [x, y], outward: [nx, ny] }
 */
export function buildDoor(door, worldPoly, mats) {
  const n = worldPoly.length;
  const P = worldPoly[door.edge % n];
  const Q = worldPoly[(door.edge + 1) % n];
  const dx = Q[0] - P[0], dy = Q[1] - P[1];
  const len = Math.hypot(dx, dy);
  const t = Math.min(Math.max(door.at, 2.8), len - 2.8);
  const C = [P[0] + (dx / len) * t, P[1] + (dy / len) * t];
  const ccw = signedArea(worldPoly) > 0;
  const nrm = ccw ? [dy / len, -dx / len] : [-dy / len, dx / len];
  const g = new THREE.Group();
  g.position.set(C[0], 0, -C[1]);
  // +Z local -> normal para fora (three: (nx, 0, -ny))
  g.rotation.y = Math.atan2(nrm[0], -nrm[1]);

  const box = (w, h, d) => sharedGeo(`b${w}_${h}_${d}`, () => new THREE.BoxGeometry(w, h, d));
  const mesh = (geo, mat, x, y, z, cast = false) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };

  if (door.type === 'gate') {
    mesh(box(0.25, 5.25, 0.18), mats.frame, -2.62, 2.62, 0.05);
    mesh(box(0.25, 5.25, 0.18), mats.frame, 2.62, 2.62, 0.05);
    mesh(box(5.5, 0.25, 0.18), mats.frame, 0, 5.12, 0.05);
    mesh(box(0.7, 0.45, 0.45), mats.frame, 0, 5.5, 0.25);
    const panel = mesh(box(5, 5, 0.14), mats.sectional, 0, 2.5, 0.12);
    g.userData.panel = panel;
  } else if (door.type === 'dock') {
    mesh(box(0.4, 3.9, 0.7), mats.rubber, -1.9, 1.2 + 1.9, 0.35, true);
    mesh(box(0.4, 3.9, 0.7), mats.rubber, 1.9, 1.2 + 1.9, 0.35, true);
    mesh(box(4.2, 0.55, 0.7), mats.rubber, 0, 1.2 + 3.9 - 0.27, 0.35, true);
    mesh(box(3.0, 3.2, 0.12), mats.sectional, 0, 1.2 + 1.6, 0.1);
    mesh(box(3.4, 1.2, 0.3), mats.concrete, 0, 0.6, 0.15);
    mesh(box(0.3, 0.45, 0.2), mats.rubber, -1.2, 1.0, 0.4);
    mesh(box(0.3, 0.45, 0.2), mats.rubber, 1.2, 1.0, 0.4);
    const canopy = mesh(box(4.6, 0.14, 3.4), mats.canopy, 0, 5.6, 1.7, true);
    canopy.rotation.x = 0.06;
    mesh(box(0.25, 0.25, 0.25), mats.light, 0, 5.4, 0.3);
  } else if (door.type === 'entrance') {
    mesh(box(4.8, 3.3, 0.1), mats.frame, 0, 1.65, 0.05);
    mesh(box(4.4, 3.0, 0.14), mats.glass, 0, 1.5, 0.1);
    mesh(box(7, 0.3, 3.2), mats.canopy, 0, 3.75, 1.6, true);
    mesh(box(0.18, 3.6, 0.18), mats.frame, -3.2, 1.8, 3.0, true);
    mesh(box(0.18, 3.6, 0.18), mats.frame, 3.2, 1.8, 3.0, true);
  } else {
    mesh(box(1.25, 2.35, 0.08), mats.frame, 0, 1.17, 0.04);
    mesh(box(1.0, 2.2, 0.12), mats.door, 0, 1.1, 0.08);
    mesh(box(1.8, 0.08, 1.0), mats.canopy, 0, 2.65, 0.5, true);
  }
  return { group: g, center: C, outward: nrm };
}
