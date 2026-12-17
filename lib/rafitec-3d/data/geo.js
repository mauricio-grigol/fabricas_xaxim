// Sistema de coordenadas local, em metros.
//   x = leste, y = norte, origem no ponto LAT0 / LON0 (entre as fábricas F1 e F2).
// No three.js: X = x, Y = altura, Z = -y (o norte fica para "dentro" da tela na vista inicial).

export const LAT0 = -26.9478;
export const LON0 = -52.5311;
const M_LAT = 111320;
const M_LON = 111320 * Math.cos((LAT0 * Math.PI) / 180);

export const toLatLon = (x, y) => [LAT0 + y / M_LAT, LON0 + x / M_LON];
export const fromLatLon = (lat, lon) => [(lon - LON0) * M_LON, (lat - LAT0) * M_LAT];

/**
 * Referencial alinhado a um prédio.
 *   u = ao longo do eixo `angleDeg` (graus, anti-horário a partir do leste)
 *   w = perpendicular, 90° no sentido horário de u
 */
export function frame(origin, angleDeg) {
  const t = (angleDeg * Math.PI) / 180;
  const U = [Math.cos(t), Math.sin(t)];
  const W = [Math.sin(t), -Math.cos(t)];
  return {
    origin,
    angleDeg,
    U,
    W,
    pt: (u, w) => [origin[0] + u * U[0] + w * W[0], origin[1] + u * U[1] + w * W[1]],
    local: (x, y) => {
      const dx = x - origin[0];
      const dy = y - origin[1];
      return [dx * U[0] + dy * U[1], dx * W[0] + dy * W[1]];
    },
  };
}

export const rect = (u0, w0, u1, w1) => [[u0, w0], [u1, w0], [u1, w1], [u0, w1]];

export function signedArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    a += x1 * y2 - x2 * y1;
  }
  return a / 2;
}
export const polygonArea = (pts) => Math.abs(signedArea(pts));

export function polygonPerimeter(pts) {
  let p = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    p += Math.hypot(x2 - x1, y2 - y1);
  }
  return p;
}

export function centroid(pts) {
  let cx = 0, cy = 0, a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    const f = x1 * y2 - x2 * y1;
    cx += (x1 + x2) * f;
    cy += (y1 + y2) * f;
    a += f;
  }
  a *= 0.5;
  if (Math.abs(a) < 1e-9) return pts[0];
  return [cx / (6 * a), cy / (6 * a)];
}

export function bounds(pts) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY };
}

export function pointInPolygon([x, y], pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function distToSegment([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy;
  let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function distToPolyline(p, pts) {
  let d = Infinity;
  for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, distToSegment(p, pts[i], pts[i + 1]));
  return d;
}

/** Pseudo-aleatório determinístico (o modelo fica igual a cada carregamento). */
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const fmtInt = (n) => Math.round(n).toLocaleString('pt-BR');
export const fmt1 = (n) => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
