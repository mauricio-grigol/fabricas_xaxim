// Texturas procedurais (canvas) — nada é baixado da internet.
import * as THREE from 'three';
import { rng } from '../data/geo.js';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTexture(c, { srgb = true, repeat = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = aniso;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Normal map a partir de um mapa de altura 1D ao longo de x (nervuras). */
function ribNormalCanvas(w, h, heightAt, strength) {
  const c = canvas(w, h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const row = new Uint8ClampedArray(w * 4);
  for (let x = 0; x < w; x++) {
    const dh = (heightAt((x + 1) % w) - heightAt((x - 1 + w) % w)) * 0.5;
    let nx = -dh * strength;
    let nz = 1;
    const l = Math.hypot(nx, nz);
    nx /= l;
    nz /= l;
    row[x * 4] = (nx * 0.5 + 0.5) * 255;
    row[x * 4 + 1] = 128;
    row[x * 4 + 2] = (nz * 0.5 + 0.5) * 255;
    row[x * 4 + 3] = 255;
  }
  for (let y = 0; y < h; y++) img.data.set(row, y * w * 4);
  ctx.putImageData(img, 0, 0);
  return c;
}

// Telha metálica trapezoidal: 512 px = 4 m ao longo da cumeeira, nervura a cada 0,25 m
export function metalRoofTextures() {
  const W = 512, H = 512, P = 32;
  const c = canvas(W, H);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d4d6d8';
  ctx.fillRect(0, 0, W, H);
  const r = rng(11);
  // manchas de sujeira / escorrimento de chuva (ao longo da descida)
  for (let i = 0; i < 260; i++) {
    const x = r() * W;
    const w = 2 + r() * 12;
    const g = r() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${g},${g},${g},${0.015 + r() * 0.035})`;
    ctx.fillRect(x, 0, w, H);
  }
  for (let i = 0; i < 900; i++) {
    const g = 90 + r() * 80;
    ctx.fillStyle = `rgba(${g},${g},${g - 6},${0.03 + r() * 0.05})`;
    ctx.beginPath();
    ctx.arc(r() * W, r() * H, 1 + r() * 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // emenda de chapas (a cada 4 m ao longo da descida)
  ctx.fillStyle = 'rgba(60,60,60,0.25)';
  ctx.fillRect(0, H - 2, W, 2);
  const map = toTexture(c);
  // normal suavizada (perfil senoidal) para não gerar moiré à distância
  const smooth = (x) => 0.5 + 0.5 * Math.cos((2 * Math.PI * x) / P);
  const normalMap = toTexture(ribNormalCanvas(W, 64, smooth, 1.4), { srgb: false });
  return { map, normalMap, metersPerRepeat: 4 };
}

// Fechamento lateral: 512 x 896 px = 8 m x 14 m (v = altura / 14 m)
// 0–3 m placas de concreto pré-moldado | 3–6,2 m chapa metálica | 6,2–7,4 m faixa translúcida | 7,4+ chapa
export const WALL_TEX_HEIGHT = 14;
export function wallTextures() {
  const W = 512, H = 896, PXM = 64;
  const yOf = (h) => H - h * PXM;
  const c = canvas(W, H);
  const ctx = c.getContext('2d');
  const r = rng(23);
  // chapa
  ctx.fillStyle = '#e4e6e7';
  ctx.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 16) {
    ctx.fillStyle = 'rgba(0,0,0,0.07)';
    ctx.fillRect(x + 11, 0, 2, H);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x + 2, 0, 3, H);
  }
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = `rgba(80,80,70,${0.02 + r() * 0.04})`;
    const x = r() * W;
    ctx.fillRect(x, yOf(WALL_TEX_HEIGHT), 1 + r() * 4, r() * H * 0.6);
  }
  // faixa translúcida (policarbonato) 6,2–7,4 m
  const y0 = yOf(7.4), y1 = yOf(6.2);
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, '#d8e7ee');
  g.addColorStop(1, '#b9cfd9');
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, W, y1 - y0);
  ctx.fillStyle = 'rgba(70,80,90,0.55)';
  for (let x = 0; x < W; x += PXM) ctx.fillRect(x, y0, 3, y1 - y0);
  ctx.fillRect(0, y0, W, 3);
  ctx.fillRect(0, y1 - 3, W, 3);
  // rufo / pingadeira em 3 m
  ctx.fillStyle = '#8d9296';
  ctx.fillRect(0, yOf(3.08), W, 6);
  // concreto pré-moldado 0–3 m
  const cy = yOf(3.0);
  ctx.fillStyle = '#bdb9b0';
  ctx.fillRect(0, cy, W, H - cy);
  for (let i = 0; i < 2600; i++) {
    const v = 140 + r() * 70;
    ctx.fillStyle = `rgba(${v},${v - 3},${v - 10},${0.08 + r() * 0.12})`;
    ctx.fillRect(r() * W, cy + r() * (H - cy), 1 + r() * 3, 1 + r() * 3);
  }
  ctx.fillStyle = 'rgba(60,58,52,0.55)';
  ctx.fillRect(0, yOf(1.5), W, 2); // junta horizontal
  ctx.fillRect(0, cy, W, 2);
  ctx.fillRect(W / 2, cy, 2, H - cy); // junta vertical a cada 4 m
  ctx.fillRect(0, cy, 2, H - cy);
  // respingo de barro na base
  const gb = ctx.createLinearGradient(0, yOf(0.6), 0, H);
  gb.addColorStop(0, 'rgba(120,80,50,0)');
  gb.addColorStop(1, 'rgba(120,80,50,0.35)');
  ctx.fillStyle = gb;
  ctx.fillRect(0, yOf(0.6), W, H - yOf(0.6));
  const map = toTexture(c);
  map.wrapT = THREE.ClampToEdgeWrapping;

  // normal: nervuras verticais só na parte metálica
  const nc = canvas(W, H);
  const nctx = nc.getContext('2d');
  nctx.fillStyle = 'rgb(128,128,255)';
  nctx.fillRect(0, 0, W, H);
  const rib = ribNormalCanvas(W, 4, (x) => {
    const p = x % 16;
    if (p < 3) return 1;
    if (p < 5) return 1 - (p - 3) / 2;
    if (p < 14) return 0;
    return (p - 14) / 2;
  }, 1.6);
  nctx.drawImage(rib, 0, 0, W, 4, 0, 0, W, yOf(7.4));
  nctx.drawImage(rib, 0, 0, W, 4, 0, yOf(6.2), W, yOf(3.0) - yOf(6.2));
  const normalMap = toTexture(nc, { srgb: false });
  normalMap.wrapT = THREE.ClampToEdgeWrapping;
  return { map, normalMap, metersPerRepeat: 8 };
}

// Portão seccional (4 m x 4 m na textura)
export function sectionalDoorTexture() {
  const c = canvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e9ebec';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6; i++) {
    const y = i * (256 / 6);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, y, 256, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillRect(0, y + 3, 256, 2);
    for (let x = 0; x < 256; x += 16) {
      ctx.fillStyle = 'rgba(0,0,0,0.04)';
      ctx.fillRect(x, y + 6, 8, 256 / 6 - 8);
    }
  }
  // visores
  ctx.fillStyle = '#5d6f7c';
  for (let x = 24; x < 240; x += 52) ctx.fillRect(x, 256 / 6 * 2 + 10, 36, 18);
  return toTexture(c, { repeat: false });
}

// Módulo fotovoltaico 1 m x 2 m
export function solarTexture() {
  const c = canvas(128, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c9ced3';
  ctx.fillRect(0, 0, 128, 256);
  const g = ctx.createLinearGradient(0, 0, 128, 256);
  g.addColorStop(0, '#22345e');
  g.addColorStop(1, '#16223f');
  ctx.fillStyle = g;
  ctx.fillRect(4, 4, 120, 248);
  ctx.strokeStyle = 'rgba(140,160,200,0.35)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(4 + i * 20, 4);
    ctx.lineTo(4 + i * 20, 252);
    ctx.stroke();
  }
  for (let j = 1; j < 12; j++) {
    ctx.beginPath();
    ctx.moveTo(4, 4 + j * 20.6);
    ctx.lineTo(124, 4 + j * 20.6);
    ctx.stroke();
  }
  return toTexture(c);
}

// Venezianas (lanternim / ventilação de cumeeira)
export function louverTexture() {
  const c = canvas(64, 64);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3b4146';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    ctx.fillStyle = '#6d757b';
    ctx.fillRect(0, y, 64, 3);
  }
  return toTexture(c);
}

// Lateral do baú da carreta
export function trailerTexture(color = '#f2f2f0') {
  const c = canvas(512, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 512, 128);
  for (let x = 0; x < 512; x += 22) {
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, 0, 3, 128);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(0, 0, 512, 4);
  ctx.fillRect(0, 124, 512, 4);
  return toTexture(c, { repeat: false });
}
