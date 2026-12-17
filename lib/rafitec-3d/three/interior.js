// Interior ILUSTRATIVO de um galpão (o satélite não mostra o lado de dentro):
// piso de concreto com faixas de segurança, pilares com proteção, treliças, terças,
// luminárias, extintores e placas de saída. As linhas de produção ainda não foram modeladas.
import * as THREE from 'three';
import { aRangeAt, zAt } from './buildings.js';
import { signedArea, rng } from '../data/geo.js';

const UNIT = new THREE.BoxGeometry(1, 1, 1);
const Y = new THREE.Vector3(0, 1, 0);

/** Desloca um polígono (meia-esquadria). d > 0 = para fora, d < 0 = para dentro. */
export function offsetPolygon(poly, d) {
  const ccw = signedArea(poly) > 0;
  const n = poly.length;
  const nrm = (a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    return ccw ? [dy / l, -dx / l] : [-dy / l, dx / l];
  };
  return poly.map((p, i) => {
    const n1 = nrm(poly[(i - 1 + n) % n], p);
    const n2 = nrm(p, poly[(i + 1) % n]);
    const k = d / Math.max(0.2, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [p[0] + (n1[0] + n2[0]) * k, p[1] + (n1[1] + n2[1]) * k];
  });
}

let MATS = null;
function mats() {
  if (MATS) return MATS;
  const r = rng(3);
  // piso: placa de 6 m x 6 m com junta serrada
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#aeb0ac';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const v = 150 + r() * 60;
    ctx.fillStyle = `rgba(${v},${v},${v - 4},${0.05 + r() * 0.08})`;
    ctx.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 3);
  }
  for (let i = 0; i < 14; i++) {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 40 + r() * 70);
    g.addColorStop(0, 'rgba(90,90,85,0.10)');
    g.addColorStop(1, 'rgba(90,90,85,0)');
    ctx.save();
    ctx.translate(r() * 512, r() * 512);
    ctx.fillStyle = g;
    ctx.fillRect(-120, -120, 240, 240);
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(60,60,58,0.55)';
  ctx.fillRect(0, 0, 512, 2);
  ctx.fillRect(0, 0, 2, 512);
  const floorTex = new THREE.CanvasTexture(c);
  floorTex.colorSpace = THREE.SRGBColorSpace;
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.anisotropy = 8;

  // placa "SAÍDA"
  const e = document.createElement('canvas');
  e.width = 256;
  e.height = 80;
  const ex = e.getContext('2d');
  ex.fillStyle = '#0b8a3e';
  ex.fillRect(0, 0, 256, 80);
  ex.fillStyle = '#ffffff';
  ex.font = '700 46px system-ui, Arial, sans-serif';
  ex.textAlign = 'center';
  ex.textBaseline = 'middle';
  ex.fillText('SAÍDA', 150, 42);
  ex.beginPath();
  ex.moveTo(18, 40); ex.lineTo(46, 18); ex.lineTo(46, 30); ex.lineTo(66, 30); ex.lineTo(66, 50); ex.lineTo(46, 50); ex.lineTo(46, 62);
  ex.closePath();
  ex.fill();
  const exitTex = new THREE.CanvasTexture(e);
  exitTex.colorSpace = THREE.SRGBColorSpace;

  MATS = {
    floor: new THREE.MeshStandardMaterial({ map: floorTex, color: '#c3c5c0', roughness: 0.45, metalness: 0.05 }),
    steel: new THREE.MeshStandardMaterial({ color: '#7c8994', roughness: 0.45, metalness: 0.55 }),
    column: new THREE.MeshStandardMaterial({ color: '#bdbab2', roughness: 0.85 }),
    yellow: new THREE.MeshStandardMaterial({ color: '#f1c232', roughness: 0.55, emissive: '#3a2a00', emissiveIntensity: 0.4 }),
    lamp: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff4dc', emissiveIntensity: 1.8 }),
    red: new THREE.MeshStandardMaterial({ color: '#c41d1d', roughness: 0.4, metalness: 0.2 }),
    exit: new THREE.MeshStandardMaterial({ map: exitTex, emissive: '#ffffff', emissiveMap: exitTex, emissiveIntensity: 0.9 }),
  };
  return MATS;
}

class Beams {
  constructor() {
    this.list = [];
  }
  add(a, b, w = 0.15, h = w) {
    this.list.push([a, b, w, h]);
  }
  build(mat) {
    const im = new THREE.InstancedMesh(UNIT, mat, Math.max(1, this.list.length));
    // base: Y ao longo da barra, X sempre horizontal (largura w), Z = altura h
    const m = new THREE.Matrix4(), dir = new THREE.Vector3(), mid = new THREE.Vector3();
    const X = new THREE.Vector3(), Z = new THREE.Vector3();
    this.list.forEach(([a, b, w, h], i) => {
      dir.subVectors(b, a);
      const len = dir.length();
      if (len < 1e-3) {
        im.setMatrixAt(i, m.makeScale(0, 0, 0));
        return;
      }
      dir.divideScalar(len);
      X.crossVectors(dir, Y);
      if (X.lengthSq() < 1e-6) X.set(1, 0, 0);
      X.normalize();
      Z.crossVectors(X, dir).normalize();
      mid.addVectors(a, b).multiplyScalar(0.5);
      m.makeBasis(X.clone().multiplyScalar(w), dir.clone().multiplyScalar(len), Z.clone().multiplyScalar(h));
      m.setPosition(mid);
      im.setMatrixAt(i, m);
    });
    if (!this.list.length) im.count = 0;
    im.receiveShadow = true;
    im.computeBoundingSphere();
    return im;
  }
}

class Quads {
  constructor() {
    this.pos = [];
  }
  /** retângulo no chão: centro (x,y), comprimento L na direção dir (unitário), largura W */
  strip(a, b, width, h = 0.15) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const nx = (-dy / l) * (width / 2), ny = (dx / l) * (width / 2);
    const p = [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]];
    const v = p.map(([x, y]) => [x, h, -y]);
    // normal para cima
    const cross = (v[1][0] - v[0][0]) * (v[2][2] - v[0][2]) - (v[1][2] - v[0][2]) * (v[2][0] - v[0][0]);
    const order = cross > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
    for (const k of order) this.pos.push(...v[k]);
  }
  build(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    return m;
  }
}

/**
 * parts: [{ poly (planta em metros), b (resultado de buildBuilding), eave }]
 * doors: [{ part, center:[x,y], outward:[nx,ny], type }]
 */
export function buildInterior(parts, doors, zones = []) {
  const M = mats();
  const group = new THREE.Group();
  group.name = 'interior';
  const steel = new Beams();
  const cols = new Beams();
  const guards = new Beams();
  const lamps = new Beams();
  const marks = new Quads();
  const reds = [];
  const signs = [];

  parts.forEach((part) => {
    const { poly, b, id } = part;
    const { prof, polyAS, af } = b;
    const P3 = (a, s, h) => {
      const [x, y] = af.toXY(a, s);
      return new THREE.Vector3(x, h, -y);
    };
    const XY = (a, s) => af.toXY(a, s);

    // piso
    const contour = poly.map(([x, y]) => new THREE.Vector2(x, y));
    const tris = THREE.ShapeUtils.triangulateShape(contour, []);
    const fp = [], fu = [];
    for (const [i, j, k] of tris) {
      let tri = [poly[i], poly[j], poly[k]];
      const cr = (tri[1][0] - tri[0][0]) * (tri[2][1] - tri[0][1]) - (tri[1][1] - tri[0][1]) * (tri[2][0] - tri[0][0]);
      if (cr < 0) tri = [tri[0], tri[2], tri[1]];
      for (const [x, y] of tri) {
        fp.push(x, 0.12, -y);
        fu.push(x / 6, y / 6);
      }
    }
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
    fg.setAttribute('uv', new THREE.Float32BufferAttribute(fu, 2));
    fg.computeVertexNormals();
    const floor = new THREE.Mesh(fg, M.floor);
    floor.receiveShadow = true;
    group.add(floor);

    // vãos: entre pontos baixos do perfil (beirais / calhas)
    const lows = [];
    prof.forEach((p, i) => {
      const prev = prof[i - 1], next = prof[i + 1];
      if (!prev || !next || (p[1] <= prev[1] && p[1] <= next[1])) lows.push(p[0]);
    });
    const spans = [];
    for (let i = 0; i < lows.length - 1; i++) if (lows[i + 1] - lows[i] > 4) spans.push([lows[i], lows[i + 1]]);
    const as = polyAS.map((p) => p[0]);
    const aMin = Math.min(...as), aMax = Math.max(...as);
    const inside = (a, s, m = 0.6) => {
      const r = aRangeAt(polyAS, s);
      return r && a > r[0] + m && a < r[1] - m;
    };
    const step = 9;
    const stations = [];
    for (let a = aMin + 4.5; a < aMax - 1; a += step) stations.push(a);
    const lowest = Math.min(...prof.map((p) => p[1]));
    const zonesAS = zones.map((zp) => {
      const pts = zp.map(af.toAS);
      return { a0: Math.min(...pts.map((p) => p[0])), a1: Math.max(...pts.map((p) => p[0])), s0: Math.min(...pts.map((p) => p[1])), s1: Math.max(...pts.map((p) => p[1])) };
    });
    const bottom = lowest - 1.4;

    for (const [s0, s1] of spans) {
      const sm = (s0 + s1) / 2;
      let N = Math.max(4, Math.round((s1 - s0) / 3));
      if (N % 2) N++;
      const ss = Array.from({ length: N + 1 }, (_, i) => s0 + 0.3 + ((s1 - s0 - 0.6) * i) / N);
      const top = (s) => zAt(prof, s) - 0.35;
      for (const a of stations) {
        if (!inside(a, s0 + 0.4) || !inside(a, sm) || !inside(a, s1 - 0.4)) continue;
        // treliça
        for (let i = 0; i < N; i++) steel.add(P3(a, ss[i], top(ss[i])), P3(a, ss[i + 1], top(ss[i + 1])), 0.2, 0.28);
        steel.add(P3(a, ss[0], bottom), P3(a, ss[N], bottom), 0.18, 0.22);
        for (let i = 0; i <= N; i++) steel.add(P3(a, ss[i], bottom), P3(a, ss[i], top(ss[i])), 0.08);
        for (let i = 0; i < N; i++) {
          const up = i < N / 2;
          steel.add(P3(a, ss[i], up ? bottom : top(ss[i])), P3(a, ss[i + 1], up ? top(ss[i + 1]) : bottom), 0.07);
        }
        // pilares nas linhas de calha
        for (const s of [s0, s1]) {
          const sIn = s === lows[0] ? s + 0.4 : s === lows[lows.length - 1] ? s - 0.4 : s;
          if (!inside(a, sIn, 0.5)) continue;
          cols.add(P3(a, sIn, 0), P3(a, sIn, zAt(prof, s) - 0.1), 0.45);
          guards.add(P3(a, sIn, 0), P3(a, sIn, 1.1), 0.52);
        }
      }
      // luminárias penduradas, entre as treliças
      for (const a0 of stations) {
        const a = a0 + step / 2;
        for (const s of [sm - (s1 - s0) / 4, sm + (s1 - s0) / 4]) {
          if (!inside(a, s, 1)) continue;
          lamps.add(P3(a - 0.6, s, bottom - 0.7), P3(a + 0.6, s, bottom - 0.7), 0.45, 0.12);
          steel.add(P3(a, s, bottom - 0.65), P3(a, s, bottom), 0.03);
        }
      }
      // corredor de pedestres (faixa amarela dupla) no meio do vão — interrompido onde há máquinas
      for (const off of [-1.75, 1.75]) {
        const s = sm + off;
        const r = aRangeAt(polyAS, s);
        if (!r || r[1] - r[0] <= 12) continue;
        let segs = [[r[0] + 4, r[1] - 4]];
        for (const z of zonesAS) {
          if (s < z.s0 || s > z.s1) continue;
          segs = segs.flatMap(([a0, a1]) => [[a0, Math.min(a1, z.a0 - 1)], [Math.max(a0, z.a1 + 1), a1]]).filter(([a0, a1]) => a1 - a0 > 2);
        }
        for (const [a0, a1] of segs) marks.strip(XY(a0, s), XY(a1, s), 0.12);
      }
    }
    // terças ao longo da cobertura
    for (let k = 0; k < prof.length - 1; k++) {
      const [sa, za] = prof[k], [sb, zb] = prof[k + 1];
      if (sb - sa < 2 || Math.abs(zb - za) / (sb - sa) > 2) continue;
      const n = Math.max(2, Math.round((sb - sa) / 2.4));
      for (let i = 1; i < n; i++) {
        const s = sa + ((sb - sa) * i) / n;
        const r = aRangeAt(polyAS, s);
        if (!r) continue;
        steel.add(P3(r[0] + 0.3, s, zAt(prof, s) - 0.24), P3(r[1] - 0.3, s, zAt(prof, s) - 0.24), 0.12, 0.22);
      }
    }
    // faixa amarela de contorno (1,5 m das paredes)
    const ring = offsetPolygon(poly, -1.5);
    for (let i = 0; i < ring.length; i++) marks.strip(ring[i], ring[(i + 1) % ring.length], 0.12);

    // extintores nas paredes + placas de saída nas portas
    const ccw = signedArea(poly) > 0;
    const partDoors = doors.filter((d) => d.part === id);
    for (let i = 0; i < poly.length; i++) {
      const A = poly[i], B = poly[(i + 1) % poly.length];
      const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy);
      const nIn = ccw ? [-dy / L, dx / L] : [dy / L, -dx / L];
      for (let t = 7; t < L - 4; t += 22) {
        const p = [A[0] + (dx / L) * t + nIn[0] * 0.18, A[1] + (dy / L) * t + nIn[1] * 0.18];
        if (partDoors.some((d) => Math.hypot(d.center[0] - p[0], d.center[1] - p[1]) < 5)) continue;
        reds.push({ p, nIn });
      }
    }
    for (const d of partDoors) {
      const h = d.type === 'gate' ? 5.85 : d.type === 'dock' ? 5.3 : d.type === 'entrance' ? 3.5 : 2.75;
      signs.push({ p: [d.center[0] - d.outward[0] * 0.12, d.center[1] - d.outward[1] * 0.12], nIn: [-d.outward[0], -d.outward[1]], h });
      if (d.type === 'gate') {
        // faixa zebrada na passagem do portão
        for (let k = -2; k <= 2; k++) {
          const along = [d.outward[1], -d.outward[0]];
          const c = [d.center[0] - d.outward[0] * 2.2 + along[0] * k * 1.0, d.center[1] - d.outward[1] * 2.2 + along[1] * k * 1.0];
          marks.strip([c[0] + d.outward[0] * 1.6, c[1] + d.outward[1] * 1.6], [c[0] - d.outward[0] * 1.6, c[1] - d.outward[1] * 1.6], 0.45);
        }
      }
    }
  });

  // demarcação amarela em volta de cada máquina
  for (const zp of zones) for (let i = 0; i < zp.length; i++) marks.strip(zp[i], zp[(i + 1) % zp.length], 0.1);
  group.add(steel.build(M.steel), cols.build(M.column), guards.build(M.yellow), lamps.build(M.lamp), marks.build(M.yellow));

  // extintores (cilindro + placa)
  if (reds.length) {
    const cyl = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.1, 0.55, 10), M.red, reds.length);
    const plate = new THREE.InstancedMesh(UNIT, M.red, reds.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    reds.forEach(({ p, nIn }, i) => {
      q.setFromAxisAngle(Y, Math.atan2(nIn[0], -nIn[1]));
      m.compose(new THREE.Vector3(p[0], 1.05, -p[1]), q, new THREE.Vector3(1, 1, 1));
      cyl.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(p[0] - nIn[0] * 0.08, 1.95, -(p[1] - nIn[1] * 0.08)), q, new THREE.Vector3(0.4, 0.4, 0.02));
      plate.setMatrixAt(i, m);
    });
    group.add(cyl, plate);
  }
  for (const s of signs) {
    const m = new THREE.Mesh(UNIT, [M.steel, M.steel, M.steel, M.steel, M.exit, M.exit]);
    m.scale.set(1.1, 0.34, 0.06);
    m.position.set(s.p[0], s.h, -s.p[1]);
    m.rotation.y = Math.atan2(s.nIn[0], -s.nIn[1]);
    group.add(m);
  }
  group.traverse((o) => {
    o.raycast = () => {};
  });
  return group;
}
