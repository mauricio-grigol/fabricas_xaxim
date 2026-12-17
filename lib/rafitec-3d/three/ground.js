// Terreno desenhado em canvas: grama, mata, terra, pátios, estacionamentos, ruas com faixas e nomes.
// Duas camadas: uma de alta resolução em volta das fábricas e outra larga para o entorno.
import * as THREE from 'three';
import { rng } from '../data/geo.js';

export const CORE = { x0: -330, x1: 330, y0: -320, y1: 340, px: 4096 };
export const OUTER = { x0: -1300, x1: 1300, y0: -1300, y1: 1300, px: 2048 };

// ilha da rótula / trevo da BR-282 (contorno interno das pistas do OSM)
const ISLAND = [[114, -164], [134, -149], [151, -141], [170, -134], [188, -131], [214, -128], [246, -124], [224, -136], [203, -149], [185, -175], [171, -189], [155, -197], [135, -202], [126, -204], [102, -210], [34, -232], [48, -222], [58, -215], [69, -206], [83, -195], [93, -185], [108, -169]];

const ROAD_STYLE = {
  trunk: { asphalt: '#3a3c3f', sidewalk: false, prio: 5 },
  trunk_link: { asphalt: '#3d3f42', sidewalk: false, prio: 4 },
  secondary: { asphalt: '#3e4043', sidewalk: true, prio: 4 },
  secondary_link: { asphalt: '#3e4043', sidewalk: false, prio: 3 },
  tertiary: { asphalt: '#404245', sidewalk: true, prio: 3 },
  tertiary_link: { asphalt: '#404245', sidewalk: false, prio: 3 },
  residential: { asphalt: '#434548', sidewalk: true, prio: 2 },
  unclassified: { asphalt: '#46484a', sidewalk: true, prio: 2 },
  living_street: { asphalt: '#46484a', sidewalk: true, prio: 2 },
  service: { asphalt: '#4b4c4e', sidewalk: false, prio: 1 },
  track: { asphalt: '#9a7550', sidewalk: false, prio: 0 },
};

function makeCtx(L) {
  const c = document.createElement('canvas');
  c.width = L.px;
  c.height = Math.round((L.px * (L.y1 - L.y0)) / (L.x1 - L.x0));
  const ctx = c.getContext('2d');
  const s = L.px / (L.x1 - L.x0);
  const X = (x) => (x - L.x0) * s;
  const Y = (y) => (L.y1 - y) * s;
  return { c, ctx, s, X, Y };
}

function pathPoly(g, pts) {
  const { ctx, X, Y } = g;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
  ctx.closePath();
}
function pathLine(g, pts) {
  const { ctx, X, Y } = g;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
}

function speckle(g, polyOrNull, count, colors, rMin, rMax, alpha, seed) {
  const { ctx, c } = g;
  const r = rng(seed);
  ctx.save();
  if (polyOrNull) {
    pathPoly(g, polyOrNull);
    ctx.clip();
  }
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = alpha * (0.4 + r() * 0.6);
    ctx.fillStyle = colors[(r() * colors.length) | 0];
    ctx.beginPath();
    ctx.arc(r() * c.width, r() * c.height, rMin + r() * (rMax - rMin), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function fillSoft(g, pts, color, blurM = 3) {
  const { ctx, s } = g;
  // borda suave sem ctx.filter (blur em canvas grande é muito lento)
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineJoin = 'round';
  pathPoly(g, pts);
  ctx.fill();
  for (let i = 4; i >= 1; i--) {
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = Math.max(1, blurM * s * i * 0.5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRoadNames(g, roads, L, fontM, maxPerName) {
  const { ctx, s, X, Y } = g;
  const used = {};
  const fontPx = Math.max(10, fontM * s);
  ctx.save();
  ctx.font = `600 ${fontPx}px system-ui, "Segoe UI", Roboto, Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const named = roads.filter((r) => r.name).sort((a, b) => (ROAD_STYLE[b.type]?.prio ?? 0) - (ROAD_STYLE[a.type]?.prio ?? 0));
  for (const r of named) {
    if ((used[r.name] || 0) >= maxPerName) continue;
    // segmento mais longo dentro da camada
    let best = null;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [x1, y1] = r.pts[i];
      const [x2, y2] = r.pts[i + 1];
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      if (mx < L.x0 + 20 || mx > L.x1 - 20 || my < L.y0 + 20 || my > L.y1 - 20) continue;
      const len = Math.hypot(x2 - x1, y2 - y1);
      if (!best || len > best.len) best = { len, x1, y1, x2, y2, mx, my };
    }
    if (!best) continue;
    const text = r.name;
    const tw = ctx.measureText(text).width / s;
    if (tw + 8 > best.len) continue;
    let ang = Math.atan2(-(best.y2 - best.y1), best.x2 - best.x1);
    if (ang > Math.PI / 2) ang -= Math.PI;
    if (ang < -Math.PI / 2) ang += Math.PI;
    ctx.save();
    ctx.translate(X(best.mx), Y(best.my));
    ctx.rotate(ang);
    ctx.lineWidth = Math.max(2, fontPx * 0.18);
    ctx.strokeStyle = 'rgba(20,22,25,0.75)';
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillText(text, 0, 0);
    ctx.restore();
    used[r.name] = (used[r.name] || 0) + 1;
  }
  ctx.restore();
}

function drawRoads(g, roads, detail) {
  const { ctx, s } = g;
  const sorted = [...roads].sort((a, b) => (ROAD_STYLE[a.type]?.prio ?? 0) - (ROAD_STYLE[b.type]?.prio ?? 0));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // calçadas
  for (const r of sorted) {
    const st = ROAD_STYLE[r.type] || ROAD_STYLE.service;
    if (!st.sidewalk) continue;
    ctx.strokeStyle = '#c4c0b6';
    ctx.lineWidth = (r.width + 3.6) * s;
    pathLine(g, r.pts);
    ctx.stroke();
    if (detail) {
      ctx.strokeStyle = '#9d998f';
      ctx.lineWidth = (r.width + 0.5) * s;
      pathLine(g, r.pts);
      ctx.stroke();
    }
  }
  // asfalto
  for (const r of sorted) {
    const st = ROAD_STYLE[r.type] || ROAD_STYLE.service;
    ctx.strokeStyle = st.asphalt;
    ctx.lineWidth = r.width * s;
    pathLine(g, r.pts);
    ctx.stroke();
  }
  if (!detail) return;
  // sinalização horizontal
  for (const r of sorted) {
    if (r.type === 'service' || r.type === 'track' || r.width < 7) continue;
    ctx.save();
    if (r.oneway) {
      // linhas de bordo brancas
      ctx.strokeStyle = 'rgba(235,235,230,0.85)';
      ctx.lineWidth = Math.max(1, 0.15 * s);
      ctx.setLineDash([]);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        offsetLine(r.pts, side * (r.width / 2 - 0.5)).forEach(([x, y], i) => (i ? ctx.lineTo(g.X(x), g.Y(y)) : ctx.moveTo(g.X(x), g.Y(y))));
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = 'rgba(232,184,60,0.95)';
      ctx.lineWidth = Math.max(1, 0.14 * s);
      if (r.type === 'trunk') {
        for (const side of [-0.12, 0.12]) {
          ctx.beginPath();
          offsetLine(r.pts, side).forEach(([x, y], i) => (i ? ctx.lineTo(g.X(x), g.Y(y)) : ctx.moveTo(g.X(x), g.Y(y))));
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(235,235,230,0.85)';
        for (const side of [-1, 1]) {
          ctx.beginPath();
          offsetLine(r.pts, side * (r.width / 2 - 0.5)).forEach(([x, y], i) => (i ? ctx.lineTo(g.X(x), g.Y(y)) : ctx.moveTo(g.X(x), g.Y(y))));
          ctx.stroke();
        }
      } else {
        ctx.setLineDash([3 * s, 5 * s]);
        pathLine(g, r.pts);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function offsetLine(pts, d) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    out.push([p[0] + (dy / l) * d, p[1] - (dx / l) * d]);
  }
  return out;
}

function drawParking(g, P, detail) {
  const { ctx, s, X, Y } = g;
  const fr = P.frame;
  const poly = P.poly.map(([u, w]) => fr.pt(u, w));
  ctx.fillStyle = '#4a4c4f';
  pathPoly(g, poly);
  ctx.fill();
  if (!detail) return;
  ctx.strokeStyle = 'rgba(240,240,235,0.9)';
  ctx.lineWidth = Math.max(1, 0.12 * s);
  for (const row of P.rows) {
    for (let u = row.u0; u <= row.u1 + 0.01; u += 2.6) {
      const a = fr.pt(u, row.w - row.depth / 2);
      const b = fr.pt(u, row.w + row.depth / 2);
      ctx.beginPath();
      ctx.moveTo(X(a[0]), Y(a[1]));
      ctx.lineTo(X(b[0]), Y(b[1]));
      ctx.stroke();
    }
  }
}

function drawField(g, F) {
  const { ctx, s, X, Y } = g;
  const t = (F.angle * Math.PI) / 180;
  ctx.save();
  ctx.translate(X(F.center[0]), Y(F.center[1]));
  ctx.rotate(-t);
  const L = F.length * s, W = F.width * s;
  ctx.fillStyle = '#3f8a3a';
  ctx.fillRect(-L / 2 - 3 * s, -W / 2 - 3 * s, L + 6 * s, W + 6 * s);
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 ? '#4a9a44' : '#3f8a3a';
    ctx.fillRect(-L / 2 + (i * L) / 10, -W / 2, L / 10, W);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = Math.max(1, 0.12 * s);
  ctx.strokeRect(-L / 2, -W / 2, L, W);
  ctx.beginPath();
  ctx.moveTo(0, -W / 2);
  ctx.lineTo(0, W / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 3 * s, 0, Math.PI * 2);
  ctx.stroke();
  for (const sx of [-1, 1]) ctx.strokeRect(sx > 0 ? L / 2 - 6 * s : -L / 2, -5 * s, 6 * s, 10 * s);
  // alambrado
  ctx.strokeStyle = 'rgba(40,45,40,0.6)';
  ctx.strokeRect(-L / 2 - 3 * s, -W / 2 - 3 * s, L + 6 * s, W + 6 * s);
  ctx.restore();
}

function drawLayer(L, site, detail) {
  const g = makeCtx(L);
  const { ctx, c, s } = g;
  // grama base
  ctx.fillStyle = '#7b9550';
  ctx.fillRect(0, 0, c.width, c.height);
  const area = c.width * c.height;
  speckle(g, null, area / (detail ? 260 : 120), ['#6d8a45', '#87a15a', '#91a862', '#718c48', '#a3ae6a', '#5f7d3c'], 2, detail ? 14 : 6, 0.35, 7);
  // pasto e terra
  for (const p of site.pasture) fillSoft(g, p, '#a8ad6a', 4);
  for (const p of site.dirt) fillSoft(g, p, '#a8714a', 3);
  for (const p of site.dirt) speckle(g, p, detail ? 9000 : 1500, ['#9b6440', '#b98458', '#8e5a38'], 1, detail ? 6 : 3, 0.4, 3);
  // chão de mata
  for (const p of site.forests) fillSoft(g, p, '#3f5a2c', 5);
  // água (represas do OSM)
  for (const a of site.osmAreas) {
    if (a.kind === 'reservoir' || a.kind === 'water') {
      ctx.fillStyle = '#4b7180';
      pathPoly(g, a.pts);
      ctx.fill();
    }
  }
  // calçadas de concreto em volta dos prédios (platô)
  ctx.lineJoin = 'miter';
  for (const b of site.aprons) {
    ctx.fillStyle = b.color;
    ctx.strokeStyle = b.color;
    ctx.lineWidth = b.offset * 2 * s;
    pathPoly(g, b.poly);
    ctx.fill();
    ctx.stroke();
  }
  for (const y of site.yards) {
    ctx.fillStyle = '#b6b3ab';
    pathPoly(g, y);
    ctx.fill();
  }
  for (const P of site.parkings) drawParking(g, P, detail);
  ctx.fillStyle = '#6f6a62';
  pathPoly(g, site.trailerYard);
  ctx.fill();
  drawField(g, site.field);
  // ilha do trevo
  ctx.fillStyle = '#6f9548';
  pathPoly(g, ISLAND);
  ctx.fill();
  drawRoads(g, site.roads, detail);
  // rótula: círculo gramado
  ctx.fillStyle = '#6a9446';
  ctx.beginPath();
  ctx.arc(g.X(166), g.Y(-166), 16 * s, 0, Math.PI * 2);
  ctx.fill();
  if (detail) {
    drawRoadNames(g, site.roads, L, 3.4, 2);
  } else {
    drawRoadNames(g, site.roads.filter((r) => r.type === 'trunk' || r.type === 'secondary' || r.type === 'tertiary'), L, 14, 2);
  }
  return c;
}

export function buildGround(site, renderer) {
  const maxTex = renderer.capabilities.maxTextureSize;
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const core = { ...CORE, px: Math.min(CORE.px, maxTex) };
  const outer = { ...OUTER, px: Math.min(OUTER.px, maxTex) };
  const group = new THREE.Group();
  const mk = (L, canvas, y, offset) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = aniso;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    const w = L.x1 - L.x0, h = L.y1 - L.y0;
    const geo = new THREE.PlaneGeometry(w, h);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.96, metalness: 0, polygonOffset: true, polygonOffsetFactor: offset, polygonOffsetUnits: offset });
    const m = new THREE.Mesh(geo, mat);
    m.position.set((L.x0 + L.x1) / 2, y, -(L.y0 + L.y1) / 2);
    m.receiveShadow = true;
    m.name = 'ground';
    group.add(m);
    return m;
  };
  mk(outer, drawLayer(outer, site, false), -0.25, 0);
  mk(core, drawLayer(core, site, true), 0, -2);
  // chão infinito para o horizonte
  const far = new THREE.Mesh(new THREE.CircleGeometry(9000, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#6f8a4a', roughness: 1 }));
  far.position.y = -0.6;
  far.receiveShadow = false;
  group.add(far);
  return group;
}
