// Árvores e casas instanciadas + teste de colisão com ruas/prédios.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, pointInPolygon, distToSegment, bounds } from '../data/geo.js';

// ---------- índice espacial simples para ruas e polígonos ----------
export class Obstacles {
  constructor(cell = 40) {
    this.cell = cell;
    this.roadGrid = new Map();
    this.polyGrid = new Map();
  }
  key(i, j) {
    return `${i},${j}`;
  }
  addRoad(road) {
    for (let k = 0; k < road.pts.length - 1; k++) {
      const a = road.pts[k], b = road.pts[k + 1];
      const seg = { a, b, half: road.width / 2 };
      const bb = bounds([a, b]);
      this._insert(this.roadGrid, bb, seg, road.width / 2 + 8);
    }
  }
  addPolygon(poly, pad = 0) {
    const item = { poly, bb: bounds(poly), pad };
    this._insert(this.polyGrid, item.bb, item, pad + 2);
  }
  _insert(grid, bb, item, pad) {
    const c = this.cell;
    for (let i = Math.floor((bb.minX - pad) / c); i <= Math.floor((bb.maxX + pad) / c); i++)
      for (let j = Math.floor((bb.minY - pad) / c); j <= Math.floor((bb.maxY + pad) / c); j++) {
        const k = this.key(i, j);
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(item);
      }
  }
  /** distância livre até a borda da rua mais próxima (negativa = em cima da rua) */
  roadClearance(p) {
    const list = this.roadGrid.get(this.key(Math.floor(p[0] / this.cell), Math.floor(p[1] / this.cell)));
    let d = Infinity;
    if (list) for (const s of list) d = Math.min(d, distToSegment(p, s.a, s.b) - s.half);
    return d;
  }
  inPolygon(p) {
    const list = this.polyGrid.get(this.key(Math.floor(p[0] / this.cell), Math.floor(p[1] / this.cell)));
    if (!list) return false;
    for (const it of list) {
      const { bb, pad } = it;
      if (p[0] < bb.minX - pad || p[0] > bb.maxX + pad || p[1] < bb.minY - pad || p[1] > bb.maxY + pad) continue;
      if (pointInPolygon(p, it.poly)) return true;
      if (pad > 0) {
        for (let i = 0; i < it.poly.length; i++) if (distToSegment(p, it.poly[i], it.poly[(i + 1) % it.poly.length]) < pad) return true;
      }
    }
    return false;
  }
  /** todos os pontos livres de rua (com folga) e fora de prédios */
  isFree(points, roadGap = 1) {
    for (const p of points) {
      if (this.roadClearance(p) < roadGap) return false;
      if (this.inPolygon(p)) return false;
    }
    return true;
  }
}

export function rectCorners(cx, cy, angle, L, W) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const pts = [];
  for (const [u, w] of [[-L / 2, -W / 2], [L / 2, -W / 2], [L / 2, W / 2], [-L / 2, W / 2], [0, 0], [L / 2, 0], [-L / 2, 0]]) {
    pts.push([cx + u * c - w * s, cy + u * s + w * c]);
  }
  return pts;
}

// ---------- árvores ----------
function canopyGeometry(seed, detail = 1) {
  let g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g);
  const r = rng(seed);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  const cache = new Map();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const k = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    if (!cache.has(k)) cache.set(k, 0.82 + r() * 0.3);
    v.multiplyScalar(cache.get(k));
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export function buildTrees(points) {
  // points: [{ x, y, kind: 'broad'|'araucaria'|'euca', scale }]
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5b4632', roughness: 0.95 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82 });
  const kinds = {
    broad: {
      trunk: new THREE.CylinderGeometry(0.16, 0.24, 1, 6).translate(0, 0.5, 0),
      canopy: canopyGeometry(5, 1),
    },
    euca: {
      trunk: new THREE.CylinderGeometry(0.12, 0.2, 1, 5).translate(0, 0.5, 0),
      canopy: canopyGeometry(9, 1),
    },
    araucaria: {
      trunk: new THREE.CylinderGeometry(0.14, 0.3, 1, 6).translate(0, 0.5, 0),
      canopy: (() => {
        const top = new THREE.CylinderGeometry(1, 0.55, 0.35, 10).translate(0, 0.1, 0);
        const under = new THREE.ConeGeometry(0.9, 0.35, 10).rotateX(Math.PI).translate(0, -0.22, 0);
        return mergeGeometries([top.toNonIndexed(), under.toNonIndexed()]);
      })(),
    },
  };
  const r = rng(99);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const col = new THREE.Color();
  const greens = ['#3f6b2f', '#4d7a35', '#577f3a', '#3a5e2b', '#64883f', '#46702f', '#6b8c44'];
  for (const [kind, geo] of Object.entries(kinds)) {
    const list = points.filter((p) => p.kind === kind);
    if (!list.length) continue;
    const trunks = new THREE.InstancedMesh(geo.trunk, trunkMat, list.length);
    const crowns = new THREE.InstancedMesh(geo.canopy, leafMat, list.length);
    list.forEach((p, i) => {
      const sc = p.scale;
      let trunkH, crownY, crownS;
      if (kind === 'araucaria') {
        trunkH = 15 * sc;
        crownY = trunkH;
        crownS = new THREE.Vector3(5.5 * sc, 4 * sc, 5.5 * sc);
      } else if (kind === 'euca') {
        trunkH = 9 * sc;
        crownY = trunkH + 4 * sc;
        crownS = new THREE.Vector3(2.6 * sc, 6 * sc, 2.6 * sc);
      } else {
        trunkH = 3.2 * sc;
        crownY = trunkH + 2.6 * sc;
        crownS = new THREE.Vector3(4.2 * sc * (0.85 + r() * 0.3), 3.6 * sc, 4.2 * sc * (0.85 + r() * 0.3));
      }
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * Math.PI * 2);
      m.compose(new THREE.Vector3(p.x, 0, -p.y), q, new THREE.Vector3(sc * 1.4, trunkH + 0.5, sc * 1.4));
      trunks.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(p.x, crownY, -p.y), q, crownS);
      crowns.setMatrixAt(i, m);
      col.set(kind === 'araucaria' ? '#2f4f2a' : kind === 'euca' ? '#7a8f5a' : greens[(r() * greens.length) | 0]);
      col.offsetHSL(0, 0, (r() - 0.5) * 0.06);
      crowns.setColorAt(i, col);
    });
    for (const im of [trunks, crowns]) {
      im.castShadow = true;
      im.receiveShadow = true;
      im.computeBoundingSphere();
      group.add(im);
    }
  }
  return group;
}

export function scatterInPolygons(polys, density, obstacles, seed, kindPick) {
  const r = rng(seed);
  const out = [];
  for (const poly of polys) {
    const bb = bounds(poly);
    const area = (bb.maxX - bb.minX) * (bb.maxY - bb.minY);
    const n = Math.round(area / density);
    for (let i = 0; i < n; i++) {
      const p = [bb.minX + r() * (bb.maxX - bb.minX), bb.minY + r() * (bb.maxY - bb.minY)];
      if (!pointInPolygon(p, poly)) continue;
      if (obstacles.roadClearance(p) < 2.5 || obstacles.inPolygon(p)) continue;
      out.push({ x: p[0], y: p[1], kind: kindPick(r), scale: 0.75 + r() * 0.55 });
    }
  }
  return out;
}

export function treeLine(pts, spacing, offset, obstacles, seed, kind = 'broad') {
  const r = rng(seed);
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    const L = Math.hypot(x2 - x1, y2 - y1);
    const nx = (y2 - y1) / L, ny = -(x2 - x1) / L;
    for (let d = spacing / 2; d < L; d += spacing * (0.8 + r() * 0.4)) {
      const p = [x1 + ((x2 - x1) * d) / L + nx * offset, y1 + ((y2 - y1) * d) / L + ny * offset];
      if (obstacles.roadClearance(p) < 1.5 || obstacles.inPolygon(p)) continue;
      out.push({ x: p[0], y: p[1], kind, scale: 0.7 + r() * 0.4 });
    }
  }
  return out;
}

// ---------- casas (bairros residenciais em volta) ----------
export function buildHouses(roads, obstacles, exclusion, limit, seed = 4) {
  const r = rng(seed);
  const houses = [];
  const taken = new Map();
  const cell = 10;
  const near = (x, y) => {
    const i = Math.floor(x / cell), j = Math.floor(y / cell);
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
      const l = taken.get(`${a},${b}`);
      if (l) for (const h of l) if (Math.hypot(h[0] - x, h[1] - y) < 10.5) return true;
    }
    return false;
  };
  const resTypes = new Set(['residential', 'unclassified', 'living_street', 'tertiary']);
  for (const road of roads) {
    if (!resTypes.has(road.type)) continue;
    for (let k = 0; k < road.pts.length - 1; k++) {
      const [x1, y1] = road.pts[k];
      const [x2, y2] = road.pts[k + 1];
      const L = Math.hypot(x2 - x1, y2 - y1);
      if (L < 12) continue;
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const nx = -(y2 - y1) / L, ny = (x2 - x1) / L;
      for (let d = 8; d < L - 6; d += 12 + r() * 3) {
        for (const side of [-1, 1]) {
          if (r() < 0.18) continue;
          const w = 7.5 + r() * 4;
          const dep = 8 + r() * 4;
          const off = road.width / 2 + 2 + 2.5 + dep / 2 + r() * 2;
          const cx = x1 + ((x2 - x1) * d) / L + nx * off * side;
          const cy = y1 + ((y2 - y1) * d) / L + ny * off * side;
          if (Math.abs(cx) > limit || Math.abs(cy) > limit) continue;
          if (exclusion.some((p) => pointInPolygon([cx, cy], p))) continue;
          if (near(cx, cy)) continue;
          const corners = rectCorners(cx, cy, ang, w, dep);
          if (!obstacles.isFree(corners, 1.2)) continue;
          houses.push({ cx, cy, ang, w, dep, floors: r() < 0.22 ? 2 : 1 });
          const key = `${Math.floor(cx / cell)},${Math.floor(cy / cell)}`;
          if (!taken.has(key)) taken.set(key, []);
          taken.get(key).push([cx, cy]);
        }
      }
    }
  }
  const group = new THREE.Group();
  if (!houses.length) return { group, houses };
  const wallGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const roofGeo = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).translate(0, 0.5, 0);
  const walls = new THREE.InstancedMesh(wallGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }), houses.length);
  const roofs = new THREE.InstancedMesh(roofGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, flatShading: true }), houses.length);
  const wallCols = ['#f1ece2', '#e9e1cf', '#f3e7c4', '#dfe3e6', '#efd9c8', '#e8eadf', '#f5f2ea', '#d9c9b0'];
  const roofCols = ['#a9532f', '#9a4a2b', '#b8643a', '#8f9599', '#7b8085', '#a05c3b', '#5f6569'];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const col = new THREE.Color();
  houses.forEach((h, i) => {
    const H = h.floors === 2 ? 5.8 : 3.0;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), h.ang);
    m.compose(new THREE.Vector3(h.cx, 0, -h.cy), q, new THREE.Vector3(h.w, H, h.dep));
    walls.setMatrixAt(i, m);
    walls.setColorAt(i, col.set(wallCols[(r() * wallCols.length) | 0]));
    m.compose(new THREE.Vector3(h.cx, H, -h.cy), q, new THREE.Vector3(h.w * 1.12, 1.4 + r() * 0.6, h.dep * 1.12));
    roofs.setMatrixAt(i, m);
    roofs.setColorAt(i, col.set(roofCols[(r() * roofCols.length) | 0]));
  });
  for (const im of [walls, roofs]) {
    im.castShadow = true;
    im.receiveShadow = true;
    im.computeBoundingSphere();
    group.add(im);
  }
  return { group, houses };
}
