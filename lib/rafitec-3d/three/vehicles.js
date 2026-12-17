// Caminhões (carretas), carros estacionados e tráfego animado.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { trailerTexture } from './textures.js';
import { rng } from '../data/geo.js';

const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

let truckParts = null;
function getTruckParts() {
  if (truckParts) return truckParts;
  const wheel = new THREE.CylinderGeometry(0.5, 0.5, 0.35, 12).rotateZ(Math.PI / 2);
  const wheels = [];
  // eixos: cavalo (dianteiro e traseiro) + 3 eixos da carreta. +Z = frente
  for (const z of [7.0, 4.6, 4.0, -4.6, -5.9, -7.2]) for (const x of [-1.05, 1.05]) wheels.push(wheel.clone().translate(x, 0.5, z));
  truckParts = {
    cab: mergeGeometries([box(2.5, 2.2, 2.3, 0, 2.0, 7.0), box(2.5, 0.9, 2.3, 0, 0.75, 7.0)]),
    glass: box(2.3, 0.9, 0.08, 0, 2.45, 8.17),
    chassis: mergeGeometries([box(1.2, 0.35, 4.4, 0, 0.75, 5.4), box(2.0, 0.5, 13.4, 0, 1.15, -1.5)]),
    trailer: box(2.6, 2.8, 13.4, 0, 2.8, -1.5),
    wheels: mergeGeometries(wheels),
    mats: {
      wheel: new THREE.MeshStandardMaterial({ color: '#1d1f22', roughness: 0.9 }),
      chassis: new THREE.MeshStandardMaterial({ color: '#2a2d31', roughness: 0.8, metalness: 0.3 }),
      glass: new THREE.MeshStandardMaterial({ color: '#1b2633', roughness: 0.15, metalness: 0.6 }),
      trailers: ['#f2f2f0', '#e7e9ea', '#d9dcde', '#f4efe2'].map((c) => {
        const t = trailerTexture(c);
        return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, metalness: 0.1 });
      }),
      cabs: ['#c8102e', '#f2f2f2', '#1f4f9a', '#2a2a2a', '#e0a100', '#5b6770'].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, metalness: 0.3 })),
    },
  };
  return truckParts;
}

/** Carreta completa (16,5 m). Origem no centro, +Z = frente do cavalo. */
export function createTruck(seed = 1, { withCab = true } = {}) {
  const P = getTruckParts();
  const r = rng(seed);
  const g = new THREE.Group();
  const add = (geo, mat) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };
  add(P.trailer, P.mats.trailers[(r() * P.mats.trailers.length) | 0]);
  add(P.chassis, P.mats.chassis);
  add(P.wheels, P.mats.wheel);
  if (withCab) {
    add(P.cab, P.mats.cabs[(r() * P.mats.cabs.length) | 0]);
    add(P.glass, P.mats.glass);
  }
  return g;
}

// ---------- carros (instanciados) ----------
const CAR_COLORS = ['#f4f4f4', '#d9d9d9', '#9ea3a8', '#2b2e33', '#1c1d20', '#7a1f1f', '#244a7a', '#c7c2b5', '#5c6670', '#e9e9e9', '#8b0000'];

export function carGeometries() {
  const body = mergeGeometries([box(1.78, 0.7, 4.3, 0, 0.55, 0), box(1.6, 0.12, 4.1, 0, 0.95, 0)]);
  const cabin = box(1.55, 0.55, 2.2, 0, 1.25, -0.25);
  return { body, cabin };
}

export function buildCars(list, maxCount = list.length, dynamic = false) {
  const { body, cabin } = carGeometries();
  const count = Math.max(1, maxCount);
  const bodies = new THREE.InstancedMesh(body, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35, metalness: 0.45 }), count);
  const cabins = new THREE.InstancedMesh(cabin, new THREE.MeshStandardMaterial({ color: '#1e2a36', roughness: 0.12, metalness: 0.7 }), count);
  const r = rng(321);
  const col = new THREE.Color();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  for (let i = 0; i < count; i++) {
    bodies.setColorAt(i, col.set(CAR_COLORS[(r() * CAR_COLORS.length) | 0]));
    const c = list[i];
    if (c) {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), c.heading);
      m.compose(new THREE.Vector3(c.x, 0, -c.y), q, new THREE.Vector3(1, 1, 1));
    } else m.makeScale(0, 0, 0);
    bodies.setMatrixAt(i, m);
    cabins.setMatrixAt(i, m);
  }
  for (const im of [bodies, cabins]) {
    im.castShadow = true;
    im.receiveShadow = true;
    if (dynamic) im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.computeBoundingSphere();
  }
  const group = new THREE.Group();
  group.add(bodies, cabins);
  return { group, bodies, cabins };
}

// ---------- tráfego ----------
class Path {
  constructor(pts) {
    this.pts = pts;
    this.cum = [0];
    for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    this.length = this.cum[this.cum.length - 1];
  }
  sample(d) {
    d = ((d % this.length) + this.length) % this.length;
    let i = 1;
    while (i < this.cum.length - 1 && this.cum[i] < d) i++;
    const a = this.pts[i - 1], b = this.pts[i];
    const seg = this.cum[i] - this.cum[i - 1] || 1;
    const t = (d - this.cum[i - 1]) / seg;
    return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, dx: (b[0] - a[0]) / seg, dy: (b[1] - a[1]) / seg };
  }
}

function offsetPts(pts, d) {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    return [p[0] + (dy / l) * d, p[1] - (dx / l) * d];
  });
}

export class Traffic {
  constructor(roads, scene) {
    const r = rng(77);
    this.agents = [];
    const lanes = [];
    for (const road of roads) {
      if (!['trunk', 'secondary', 'tertiary'].includes(road.type) && !/Cândido|Dedonatti|Curitiba|Odilo|Ermelindo/.test(road.name)) continue;
      const p = new Path(road.pts);
      if (p.length < 120) continue;
      if (road.oneway) lanes.push({ path: new Path(offsetPts(road.pts, 0)), speed: road.type === 'trunk' ? 16 : 11, weight: p.length });
      else {
        const off = road.width / 4;
        lanes.push({ path: new Path(offsetPts(road.pts, off)), speed: road.type === 'trunk' ? 16 : 10, weight: p.length });
        lanes.push({ path: new Path(offsetPts([...road.pts].reverse(), off)), speed: road.type === 'trunk' ? 16 : 10, weight: p.length });
      }
    }
    const carSlots = [];
    for (const lane of lanes) {
      const n = Math.max(1, Math.round(lane.weight / (lane.speed > 12 ? 70 : 110)));
      for (let i = 0; i < n; i++) {
        const isTruck = lane.speed > 12 ? r() < 0.35 : r() < 0.1;
        carSlots.push({ lane, d: r() * lane.path.length, v: lane.speed * (0.8 + r() * 0.35), isTruck });
      }
    }
    const cars = carSlots.filter((s) => !s.isTruck);
    const trucks = carSlots.filter((s) => s.isTruck).slice(0, 26);
    this.cars = cars;
    this.carMesh = buildCars([], cars.length, true);
    this.trucks = trucks.map((t, i) => {
      const g = createTruck(500 + i);
      scene.add(g);
      return { ...t, g };
    });
    scene.add(this.carMesh.group);
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.Y = new THREE.Vector3(0, 1, 0);
    this.one = new THREE.Vector3(1, 1, 1);
    this.tmp = new THREE.Vector3();
    this.visible = true;
    this.update(0);
  }
  setVisible(v) {
    this.visible = v;
    this.carMesh.group.visible = v;
    for (const t of this.trucks) t.g.visible = v;
  }
  update(dt) {
    if (!this.visible) return;
    const { m, q, Y, one, tmp } = this;
    this.cars.forEach((c, i) => {
      c.d += c.v * dt;
      const s = c.lane.path.sample(c.d);
      // +Z do carro = frente; no three a direção é (dx, -dy)
      q.setFromAxisAngle(Y, Math.atan2(s.dx, -s.dy));
      m.compose(tmp.set(s.x, 0, -s.y), q, one);
      this.carMesh.bodies.setMatrixAt(i, m);
      this.carMesh.cabins.setMatrixAt(i, m);
    });
    this.carMesh.bodies.instanceMatrix.needsUpdate = true;
    this.carMesh.cabins.instanceMatrix.needsUpdate = true;
    for (const t of this.trucks) {
      t.d += t.v * dt;
      const s = t.lane.path.sample(t.d);
      t.g.position.set(s.x, 0, -s.y);
      t.g.rotation.y = Math.atan2(s.dx, -s.dy);
    }
  }
  dispose(scene) {
    scene.remove(this.carMesh.group);
    for (const t of this.trucks) scene.remove(t.g);
  }
}
