// Cena three.js pura. O React só cria/destrói e conversa por métodos e callbacks.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutlinePass } from 'three/addons/postprocessing/OutlinePass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { Timer } from 'three/addons/misc/Timer.js';
import { resetModeloLinha } from '../linha/linhas.js';
import { criarPlacasExtrusoras } from '../linha/placas.js';

import { FACTORIES, partWorldPoly, factoryMetrics } from '../data/factories.js';
import { NEIGHBORS, SEDE, FORESTS, DIRT, PASTURE, YARDS, PARKINGS, FIELD, TRAILER_YARD, INDUSTRIAL_ZONE } from '../data/site.js';
import SITE_OSM from '../data/site-osm.json';
import { rng, fmtInt, centroid, pointInPolygon } from '../data/geo.js';
import { metalRoofTextures, wallTextures, sectionalDoorTexture, solarTexture, louverTexture } from './textures.js';
import { buildBuilding, buildDoor } from './buildings.js';
import { buildGround } from './ground.js';
import { Obstacles, rectCorners, buildTrees, scatterInPolygons, treeLine, buildHouses } from './scatter.js';
import { createTruck, buildCars, Traffic } from './vehicles.js';
import { buildInterior, offsetPolygon } from './interior.js';
import { BOBINADEIRA } from '../linha/3d/layout.js';

// comprimento da linha de extrusão (m); o modelo completo só é carregado ao entrar na fábrica
const COMPRIMENTO_LINHA = BOBINADEIRA.x1 / 100;

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const LAT = -26.95;
const SEDE_ID = 'SEDE';
const SEDE_COLOR = '#e2e8f0';

export const OVERVIEW = { target: [-15, 35], az: 168, el: 40, dist: 760, h: 0 };
const DEFAULT_VIEWS = {
  F1: { az: 48, el: 30 },
  F2: { az: 118, el: 32 },
  F3: { az: 112, el: 31 },
};

/** Posição do sol (graus) para Xaxim, no dia do ano informado e na hora solar. */
export function sunPosition(hour, dayOfYear) {
  const d2r = Math.PI / 180;
  const decl = 23.44 * Math.sin(((2 * Math.PI) / 365) * (284 + dayOfYear)) * d2r;
  const H = 15 * (hour - 12) * d2r;
  const lat = LAT * d2r;
  const sinEl = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(H);
  const el = Math.asin(sinEl);
  const az = Math.atan2(-Math.cos(decl) * Math.sin(H), Math.sin(decl) * Math.cos(lat) - Math.cos(decl) * Math.sin(lat) * Math.cos(H));
  return { el: el / d2r, az: ((az / d2r) + 360) % 360 };
}

let GRAD = null;
function gradientTexture() {
  if (GRAD) return GRAD;
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 256, 0, 0); // v=0 (base) opaco -> v=1 transparente
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, '#e0e0e0');
  g.addColorStop(0.6, '#5a5a5a');
  g.addColorStop(1, '#000000');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  GRAD = new THREE.CanvasTexture(c);
  return GRAD;
}

const v3 = (x, y, h = 0) => new THREE.Vector3(x, h, -y);

export class SceneManager {
  constructor(container, cb = {}) {
    this.container = container;
    this.cb = cb;
    this.selected = null;
    this.hovered = null;
    this.inside = null;
    this.locked = false;
    this.selectedExtruder = null;
    this.activeStopExtruders = new Set();
    this.selectedCorteMachine = null;
    this.producingCorteMachines = new Set();
    this.opts = { labels: true, neighbors: true, traffic: true, autoRotate: false, quality: 'high', shadows: true, dimensions: true };
    this.disposed = false;
    this.timer = new Timer();
    this.pointer = new THREE.Vector2();
    this.pointerDirty = false;
    this.raycaster = new THREE.Raycaster();
    this.factoryGroups = {};
    this.factoryInfo = {};
    this.factoryPick = [];
    this.neighborPick = [];
    this.labels = {};
    this.highlights = {};
    this.ownerMats = {};
    this.dim = {};
    this.animQueue = [];
    this.anim = null;
    this.doorAnims = new Map();
    this.metrics = Object.fromEntries(FACTORIES.map((f) => [f.id, factoryMetrics(f)]));
  }

  async init(onProgress = () => {}) {
    const { container } = this;
    const w = container.clientWidth || window.innerWidth || 960;
    const h = container.clientHeight || window.innerHeight || 540;

    // ---------- renderer ----------
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setSize(w, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    // o mapa de sombra só é refeito quando algo muda (ver loop)
    renderer.shadowMap.autoUpdate = false;
    this.shadowDirty = true;
    this.lastShadow = 0;
    // não força a compilação síncrona de cada shader (carrega bem mais rápido)
    renderer.debug.checkShaderErrors = false;
    container.appendChild(renderer.domElement);
    this.renderer = renderer;

    const css = new CSS2DRenderer();
    css.setSize(w, h);
    css.domElement.className = 'css2d-layer';
    container.appendChild(css.domElement);
    this.css = css;

    const scene = new THREE.Scene();
    this.scene = scene;
    const camera = new THREE.PerspectiveCamera(38, w / h, 1.5, 14000);
    this.camera = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.minDistance = 25;
    controls.maxDistance = 2200;
    controls.screenSpacePanning = false;
    controls.zoomToCursor = true;
    controls.autoRotateSpeed = 0.5;
    controls.addEventListener('start', () => {
      if (this.locked) return;
      this.anim = null;
      this.animQueue = [];
    });
    this.controls = controls;

    // ---------- céu, sol, luz ----------
    const sky = new Sky();
    sky.scale.setScalar(10000);
    // desenhado depois dos objetos opacos: o shader do céu só roda onde ele aparece
    sky.renderOrder = 10;
    const su = sky.material.uniforms;
    su.turbidity.value = 4;
    su.rayleigh.value = 1.4;
    su.mieCoefficient.value = 0.004;
    su.mieDirectionalG.value = 0.8;
    scene.add(sky);
    this.sky = sky;
    this.envSky = new Sky();
    this.envSky.scale.setScalar(900);
    this.envSky.material.uniforms.turbidity.value = 4;
    this.envScene = new THREE.Scene();
    this.envScene.add(this.envSky);
    this.pmrem = new THREE.PMREMGenerator(renderer);

    const hemi = new THREE.HemisphereLight('#cfe0ff', '#5d5a45', 0.55);
    scene.add(hemi);
    this.hemi = hemi;
    // luz geral de dentro do galpão (fica em 0 do lado de fora; existe desde o início para não recompilar shaders)
    this.interiorLight = new THREE.HemisphereLight('#fff5e4', '#9b968c', 0);
    this.interiorLightTarget = 0;
    scene.add(this.interiorLight);
    const sun = new THREE.DirectionalLight('#fff4e5', 3.0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    const sc = sun.shadow.camera;
    sc.left = -390; sc.right = 390; sc.top = 390; sc.bottom = -390; sc.near = 10; sc.far = 2600;
    sc.updateProjectionMatrix();
    sun.shadow.bias = -0.00025;
    sun.shadow.normalBias = 0.35;
    sun.shadow.radius = 2.5;
    sun.target.position.set(-5, 0, -35);
    scene.add(sun, sun.target);
    this.sun = sun;
    scene.fog = new THREE.Fog('#c9d6e2', 1800, 7000);
    onProgress('Texturas');
    await nextFrame();
    if (this.disposed) return;

    // ---------- materiais (um conjunto por dono: F1, F2, F3, sede, vizinhos) ----------
    const roofTex = metalRoofTextures();
    const wallTex = wallTextures();
    this.tex = { roofTex, wallTex, sectional: sectionalDoorTexture(), solar: solarTexture(), louver: louverTexture() };
    const matCache = new Map();
    const own = (owner, k, make) => {
      const key = `${owner}|${k}`;
      if (!matCache.has(key)) {
        const m = make();
        m.userData.baseColor = m.color.clone();
        matCache.set(key, m);
        (this.ownerMats[owner] ||= []).push(m);
      }
      return matCache.get(key);
    };
    this.roofMat = (color, translucent = false, owner = 'n') => own(owner, `r${color}${translucent}`, () => (translucent
      ? new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.05, emissive: '#9fb2ba', emissiveIntensity: 0.12, normalMap: roofTex.normalMap, normalScale: new THREE.Vector2(0.6, 0.6) })
      : new THREE.MeshStandardMaterial({ color, map: roofTex.map, normalMap: roofTex.normalMap, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.55, metalness: 0.35, envMapIntensity: 0.9 })));
    this.wallMat = (color, owner = 'n') => own(owner, `w${color}`, () => new THREE.MeshStandardMaterial({ color, map: wallTex.map, normalMap: wallTex.normalMap, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.62, metalness: 0.12 }));
    this.extras = {
      glassMat: new THREE.MeshStandardMaterial({ color: '#9fb6c4', roughness: 0.1, metalness: 0.6 }),
      skyMat: new THREE.MeshStandardMaterial({ color: '#f2f8fa', roughness: 0.25, metalness: 0, emissive: '#c3d3da', emissiveIntensity: 0.28, side: THREE.DoubleSide }),
      louverMat: new THREE.MeshStandardMaterial({ map: this.tex.louver, roughness: 0.6, metalness: 0.35 }),
      solarMat: new THREE.MeshStandardMaterial({ map: this.tex.solar, roughness: 0.18, metalness: 0.55, envMapIntensity: 1.2 }),
    };
    this.edgeMat = new THREE.LineBasicMaterial({ color: '#252b31', transparent: true, opacity: 0.32, depthWrite: false });
    this.doorMats = {
      frame: new THREE.MeshStandardMaterial({ color: '#5c646b', roughness: 0.5, metalness: 0.5 }),
      sectional: new THREE.MeshStandardMaterial({ map: this.tex.sectional, roughness: 0.45, metalness: 0.35 }),
      rubber: new THREE.MeshStandardMaterial({ color: '#17181a', roughness: 0.95 }),
      concrete: new THREE.MeshStandardMaterial({ color: '#a39f96', roughness: 0.9 }),
      canopy: new THREE.MeshStandardMaterial({ color: '#c3c8cc', roughness: 0.4, metalness: 0.6 }),
      glass: new THREE.MeshStandardMaterial({ color: '#1f2d3a', roughness: 0.06, metalness: 0.85 }),
      door: new THREE.MeshStandardMaterial({ color: '#7b848b', roughness: 0.5, metalness: 0.4 }),
      light: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff3d6', emissiveIntensity: 0.6 }),
    };

    // ---------- obstáculos (para posicionar árvores, casas, caminhões) ----------
    const obstacles = new Obstacles(40);
    for (const r of SITE_OSM.roads) obstacles.addRoad(r);
    const allBuildingPolys = [];
    for (const f of FACTORIES) for (const p of f.parts) allBuildingPolys.push({ poly: partWorldPoly(f, p), pad: 4 });
    for (const n of NEIGHBORS) allBuildingPolys.push({ poly: n.poly, pad: 2.5 });
    for (const b of SITE_OSM.buildings) allBuildingPolys.push({ poly: b.pts.slice(0, -1), pad: 1.5 });
    for (const b of allBuildingPolys) obstacles.addPolygon(b.poly, b.pad);
    for (const y of YARDS) obstacles.addPolygon(y, 0);
    for (const P of PARKINGS) obstacles.addPolygon(P.poly.map(([u, w]) => P.frame.pt(u, w)), 1);
    obstacles.addPolygon(TRAILER_YARD.poly, 1);
    {
      const t = (FIELD.angle * Math.PI) / 180;
      obstacles.addPolygon(rectCorners(FIELD.center[0], FIELD.center[1], t, FIELD.length + 8, FIELD.width + 8).slice(0, 4), 0);
    }
    this.obstacles = obstacles;

    // ---------- terreno ----------
    onProgress('Terreno e ruas');
    await nextFrame();
    if (this.disposed) return;
    const aprons = [
      ...FACTORIES.flatMap((f) => f.parts.map((p) => ({ poly: partWorldPoly(f, p), offset: 5, color: '#bab7af' }))),
      ...NEIGHBORS.map((n) => ({ poly: n.poly, offset: n.sede ? 5 : 3, color: n.sede ? '#bab7af' : '#b0ada5' })),
    ];
    const ground = buildGround({
      roads: SITE_OSM.roads, forests: FORESTS, dirt: DIRT, pasture: PASTURE, yards: YARDS, parkings: PARKINGS,
      field: FIELD, trailerYard: TRAILER_YARD.poly, aprons, osmAreas: SITE_OSM.areas,
    }, renderer);
    scene.add(ground);

    // ---------- fábricas ----------
    onProgress('Fábricas 01, 02 e 03');
    await nextFrame();
    if (this.disposed) return;
    for (const f of FACTORIES) this.buildFactory(f);

    // ---------- sede e vizinhos ----------
    const neighbors = new THREE.Group();
    neighbors.name = 'neighbors';
    const sedeGroup = new THREE.Group();
    sedeGroup.name = 'sede';
    for (const n of NEIGHBORS) {
      const owner = n.sede ? 'sede' : 'n';
      const b = buildBuilding({
        worldPoly: n.poly, ridgeAngle: n.angle ?? 0, eave: n.eave, roof: n.roof,
        roofMat: this.roofMat(n.roofColor || '#c9cdd0', n.translucent, owner), wallMat: this.wallMat(n.wallColor || '#d6d8d9', owner), edgeMat: this.edgeMat, extras: this.extras,
      });
      for (const m of b.pick) {
        if (n.sede) m.userData.sede = true;
        else m.userData.neighbor = n.label || 'Prédio vizinho';
        this.neighborPick.push(m);
      }
      (n.sede ? sedeGroup : neighbors).add(b.group);
    }
    for (const ob of SITE_OSM.buildings) {
      const poly = ob.pts.slice(0, -1);
      if (poly.length < 3) continue;
      const lv = ob.levels || 1;
      const b = buildBuilding({ worldPoly: poly, ridgeAngle: 0, eave: 3.2 * lv, roof: { type: 'flat', parapet: 0.5 }, roofMat: this.roofMat('#b8bcbf'), wallMat: this.wallMat('#dedfe0'), edgeMat: this.edgeMat, extras: this.extras });
      for (const m of b.pick) {
        m.userData.neighbor = 'Prédio vizinho';
        this.neighborPick.push(m);
      }
      neighbors.add(b.group);
    }
    scene.add(neighbors, sedeGroup);
    this.neighbors = neighbors;
    this.sedeGroup = sedeGroup;
    this.buildSedeLabel();

    // ---------- vegetação e bairros ----------
    onProgress('Vegetação e bairros');
    await nextFrame();
    if (this.disposed) return;
    const kindForest = (r) => { const v = r(); return v < 0.1 ? 'araucaria' : v < 0.2 ? 'euca' : 'broad'; };
    let trees = scatterInPolygons(FORESTS, 34, obstacles, 12, kindForest);
    const lines = [
      { pts: [[-30, -35], [87, 147]], off: 9, sp: 11 },
      { pts: [[-30, -35], [87, 147]], off: -10, sp: 14 },
      { pts: [[-193, 48], [-70, 228]], off: -9, sp: 12 },
      { pts: [[-193, 48], [-70, 228], [29, 356]], off: 10, sp: 16 },
      { pts: [[-266, 89], [-193, 48], [-30, -35]], off: 10, sp: 13 },
      { pts: [[86, 144], [282, 2]], off: 10, sp: 15 },
      { pts: [[29, 356], [169, 255]], off: 9, sp: 10 },
    ];
    lines.forEach((l, i) => { trees = trees.concat(treeLine(l.pts, l.sp, l.off, obstacles, 40 + i)); });
    trees = trees.concat(scatterInPolygons([
      [[-40, 175], [30, 165], [40, 200], [-10, 222], [-45, 215]],
      [[-60, 160], [-20, 150], [-15, 170], [-55, 182]],
      [[60, 112], [84, 112], [84, 150], [62, 160]],
    ], 60, obstacles, 77, () => 'broad'));
    trees = trees.concat(scatterInPolygons(PASTURE, 900, obstacles, 31, (r) => (r() < 0.3 ? 'araucaria' : 'broad')));
    this.trees = buildTrees(trees);
    scene.add(this.trees);

    const houses = buildHouses(SITE_OSM.roads, obstacles, [INDUSTRIAL_ZONE, ...FORESTS], 1150);
    scene.add(houses.group);
    this.houses = houses.group;
    houses.group.traverse((o) => {
      if (o.isMesh) {
        o.material.userData.baseColor = o.material.color.clone();
        (this.ownerMats.n ||= []).push(o.material);
      }
    });
    const yardTrees = [];
    const r = rng(5);
    for (const hs of houses.houses) {
      if (r() < 0.35) {
        const p = [hs.cx + (r() - 0.5) * 14, hs.cy + (r() - 0.5) * 14];
        if (obstacles.roadClearance(p) > 2 && !obstacles.inPolygon(p)) yardTrees.push({ x: p[0], y: p[1], kind: 'broad', scale: 0.55 + r() * 0.35 });
      }
    }
    this.yardTrees = buildTrees(yardTrees);
    scene.add(this.yardTrees);

    // ---------- veículos ----------
    onProgress('Veículos');
    await nextFrame();
    if (this.disposed) return;
    this.buildParkedVehicles();
    this.traffic = new Traffic(SITE_OSM.roads, scene);

    // ---------- pós-processamento ----------
    this.setupComposer(w, h);
    this.updateSun(15.5);

    // ---------- eventos ----------
    const el = renderer.domElement;
    this._onMove = (e) => {
      const rect = el.getBoundingClientRect();
      this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      this.pointerPx = [e.clientX - rect.left, e.clientY - rect.top];
      this.pointerDirty = true;
    };
    this._onDown = (e) => { this.downAt = [e.clientX, e.clientY]; };
    this._onUp = (e) => {
      if (!this.downAt) return;
      const moved = Math.hypot(e.clientX - this.downAt[0], e.clientY - this.downAt[1]);
      this.downAt = null;
      if (moved > 5 || this.locked) return;
      if (this.inside) {
        this._onMove(e);
        const extrNum = this.pickExtruder();
        if (extrNum) {
          this.focusExtruder(extrNum);
          return;
        }
        const corteId = this.pickCorteMachine();
        if (corteId) this.focusCorteMachine(corteId);
        return;
      }
      this._onMove(e);
      const hit = this.pick();
      if (hit?.factoryId) this.cb.onSelect?.(hit.factoryId);
      else if (hit?.sede) this.cb.onSelect?.(SEDE_ID);
    };
    this._onLeave = () => {
      this.pointerDirty = false;
      this.setHover(null);
    };
    el.addEventListener('pointermove', this._onMove);
    el.addEventListener('pointerdown', this._onDown);
    el.addEventListener('pointerup', this._onUp);
    el.addEventListener('pointerleave', this._onLeave);
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(container);

    this.setView(OVERVIEW, false);
    this.updateSun(this.hour || 15.5);
    onProgress('Preparando shaders');
    await nextFrame();
    if (this.disposed) return;
    this.composer.render();
    onProgress('Pronto');
    this.loop();
  }

  // ---------------------------------------------------------------- fábricas
  buildFactory(f) {
    const g = new THREE.Group();
    g.name = f.id;
    const polys = {};
    const builds = {};
    let maxRidge = 0;
    for (const p of f.parts) {
      const worldPoly = partWorldPoly(f, p);
      polys[p.id] = worldPoly;
      const ridgeAngle = f.frame.angleDeg + (p.roof.axis === 'w' ? -90 : 0);
      const openings = f.doors.filter((d) => d.part === p.id && d.type === 'gate').map((d) => ({ edge: d.edge, at: d.at, width: 5, height: 5 }));
      const b = buildBuilding({
        worldPoly, ridgeAngle, eave: p.eave, roof: p.roof, openings,
        roofMat: this.roofMat(p.roofColor, false, f.id), wallMat: this.wallMat(p.wallColor, f.id), edgeMat: this.edgeMat, extras: this.extras,
      });
      builds[p.id] = b;
      maxRidge = Math.max(maxRidge, b.ridge);
      for (const m of b.pick) {
        m.userData.factoryId = f.id;
        m.userData.partLabel = p.label;
        this.factoryPick.push(m);
      }
      g.add(b.group);
    }
    const doors = [];
    for (const d of f.doors) {
      const door = buildDoor(d, polys[d.part], this.doorMats);
      door.group.traverse((o) => { if (o.isMesh) { o.userData.factoryId = f.id; this.factoryPick.push(o); } });
      g.add(door.group);
      doors.push({ ...door, part: d.part, type: d.type });
    }
    // carretas encostadas nas docas
    f.trucks.forEach((t, i) => {
      const poly = polys[t.part];
      const P = poly[t.edge], Q = poly[(t.edge + 1) % poly.length];
      const dx = Q[0] - P[0], dy = Q[1] - P[1], L = Math.hypot(dx, dy);
      const C = [P[0] + (dx / L) * t.at, P[1] + (dy / L) * t.at];
      const ccw = (() => { let a = 0; for (let k = 0; k < poly.length; k++) { const [x1, y1] = poly[k], [x2, y2] = poly[(k + 1) % poly.length]; a += x1 * y2 - x2 * y1; } return a > 0; })();
      const n = ccw ? [dy / L, -dx / L] : [-dy / L, dx / L];
      const len = 16.6;
      const cx = C[0] + n[0] * (0.5 + len / 2), cy = C[1] + n[1] * (0.5 + len / 2);
      const corners = rectCorners(cx, cy, Math.atan2(n[1], n[0]), len - 1, 2.6);
      if (!corners.every((p) => this.obstacles.roadClearance(p) > 0.3)) return;
      const truck = createTruck(f.id.charCodeAt(1) * 10 + i);
      truck.position.set(cx, 0, -cy);
      truck.rotation.y = Math.atan2(n[0], -n[1]);
      g.add(truck);
    });
    this.scene.add(g);
    this.factoryGroups[f.id] = g;
    const partList = f.parts.map((p) => ({ id: p.id, poly: polys[p.id], b: builds[p.id], eave: p.eave }));
    // linhas de produção (posição de cada linha e área demarcada no piso)
    const posLinhas = [];
    const zonas = [];
    if (f.linhas) {
      const { u0, ws } = f.linhas;
      const sentido = f.linhas.sentido ?? 1;
      // sentido -1 = linha girada 180° (fluxo para -u): começa no fim da área e a frente fica do outro lado
      const U3 = new THREE.Vector3(f.frame.U[0], 0, -f.frame.U[1]).multiplyScalar(sentido);
      const Y3 = new THREE.Vector3(0, 1, 0);
      const Z3 = new THREE.Vector3().crossVectors(U3, Y3);
      const uIni = sentido > 0 ? u0 : u0 + COMPRIMENTO_LINHA;
      for (const w of ws) {
        const [x, y] = f.frame.pt(uIni, w);
        posLinhas.push(new THREE.Matrix4().makeBasis(U3, Y3, Z3).setPosition(x, 0.13, -y));
        zonas.push([[u0 - 1.2, w - 2.4], [u0 + COMPRIMENTO_LINHA + 1.2, w - 2.4], [u0 + COMPRIMENTO_LINHA + 1.2, w + 2.4], [u0 - 1.2, w + 2.4]].map(([u, ww]) => f.frame.pt(u, ww)));
      }
    }
    if (f.maquinasCorte) {
      for (const m of f.maquinasCorte.ativas || []) {
        zonas.push(
          [
            [m.u - 3.2, m.w - 5.2],
            [m.u + 3.2, m.w - 5.2],
            [m.u + 3.2, m.w + 5.2],
            [m.u - 3.2, m.w + 5.2],
          ].map(([u, ww]) => f.frame.pt(u, ww))
        );
      }
    }
    // setores (cards ao entrar): área no piso + rótulo
    const setores = (f.setores || []).map((s) => {
      const [a0, b0, a1, b1] = s.area;
      const poly = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map(([u, w]) => f.frame.pt(u, w));
      const centro = f.frame.pt((a0 + a1) / 2, (b0 + b1) / 2);
      const P = ([u, w, h]) => {
        const [x, y] = f.frame.pt(u, w);
        return v3(x, y, h);
      };
      const vista = s.vista
        ? { pos: P(s.vista.de), alvo: P(s.vista.alvo) }
        : { pos: v3(centro[0], centro[1], 8), alvo: v3(centro[0], centro[1], 1) };
      return { ...s, poly, centro, vista, ...this.buildSectorOverlay(poly, centro, s) };
    });
    this.factoryInfo[f.id] = {
      frame: f.frame,
      parts: partList,
      doors,
      insidePolys: partList.map((p) => offsetPolygon(p.poly, -1.0)),
      ceil: Math.min(...f.parts.map((p) => p.eave)),
      interiorPart: f.interiorPart || f.parts[0].id,
      posLinhas,
      maquinasCorteConfig: f.maquinasCorte || null,
      zonas,
      setores,
      target: f.interiorTarget ? f.frame.pt(...f.interiorTarget) : null,
    };
    this.highlights[f.id] = this.buildHighlight(Object.values(polys), f.color);
    this.dim[f.id] = { cur: 1, target: 1 };

    // rótulo flutuante
    const m = this.metrics[f.id];
    const label = this.makePin(f.id, f.shortName, f.color, () => this.cb.onSelect?.(f.id));
    label.position.set(m.center[0], maxRidge + 10, -m.center[1]);
    this.labels[f.id] = label;
    this.metrics[f.id].ridgeTop = maxRidge;
  }

  makePin(chip, name, color, onClick) {
    const el = document.createElement('button');
    el.className = 'pin';
    el.type = 'button';
    el.style.setProperty('--c', color);
    el.innerHTML = `<span class="pin-chip">${chip}</span><span class="pin-name">${name}</span>`;
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      onClick();
    });
    const label = new CSS2DObject(el);
    label.center.set(0.5, 1);
    this.scene.add(label);
    return label;
  }

  buildSedeLabel() {
    const pts = SEDE.flatMap((s) => s.poly);
    const c = centroid(pts.length ? SEDE[0].poly : [[0, 0]]);
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length || c[0];
    const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length || c[1];
    this.sedeCenter = [cx, cy];
    const top = Math.max(...SEDE.map((s) => s.eave + (s.roof?.rise || 0)));
    const label = this.makePin('S', 'Sede', SEDE_COLOR, () => this.cb.onSelect?.(SEDE_ID));
    label.element.classList.add('pin-sede');
    label.position.set(cx, top + 8, -cy);
    this.labels[SEDE_ID] = label;
    this.highlights[SEDE_ID] = this.buildHighlight(SEDE.map((s) => s.poly), SEDE_COLOR);
  }

  /** Faixa luminosa no chão + "cortina" de luz em volta do prédio selecionado. */
  buildHighlight(polys, color) {
    const grad = gradientTexture();
    const band = { pos: [], uv: [] };
    const curtain = { pos: [], uv: [] };
    const quad = (T, a, b, c, d, uvs) => {
      T.pos.push(...a, ...b, ...c, ...a, ...c, ...d);
      T.uv.push(...uvs[0], ...uvs[1], ...uvs[2], ...uvs[0], ...uvs[2], ...uvs[3]);
    };
    for (const poly of polys) {
      const inner = offsetPolygon(poly, 0.8);
      const outer = offsetPolygon(poly, 15);
      const mid = offsetPolygon(poly, 5);
      for (let i = 0; i < poly.length; i++) {
        const j = (i + 1) % poly.length;
        quad(band, [inner[i][0], 0.16, -inner[i][1]], [inner[j][0], 0.16, -inner[j][1]], [outer[j][0], 0.16, -outer[j][1]], [outer[i][0], 0.16, -outer[i][1]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
        quad(curtain, [mid[i][0], 0.1, -mid[i][1]], [mid[j][0], 0.1, -mid[j][1]], [mid[j][0], 12, -mid[j][1]], [mid[i][0], 12, -mid[i][1]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
      }
    }
    const mk = (T, opacity) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(T.pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(T.uv, 2));
      const mat = new THREE.MeshBasicMaterial({
        color, alphaMap: grad, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false,
        polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6,
      });
      const m = new THREE.Mesh(geo, mat);
      m.renderOrder = 5;
      m.raycast = () => {};
      m.userData.baseOpacity = opacity;
      return m;
    };
    const g = new THREE.Group();
    g.add(mk(band, 1), mk(curtain, 0.75));
    g.visible = false;
    g.userData.fade = 0;
    this.scene.add(g);
    return g;
  }

  buildParkedVehicles() {
    const r = rng(8);
    const cars = [];
    for (const P of PARKINGS) {
      for (const row of P.rows) {
        for (let u = row.u0 + 1.3; u < row.u1; u += 2.6) {
          if (r() > P.fill) continue;
          const [x, y] = P.frame.pt(u, row.w + (r() - 0.5) * 0.3);
          const W = P.frame.W;
          const dir = r() < 0.5 ? W : [-W[0], -W[1]];
          cars.push({ x, y, heading: Math.atan2(dir[0], -dir[1]) + (r() - 0.5) * 0.06 });
        }
      }
    }
    this.parked = new THREE.Group();
    this.parked.add(buildCars(cars).group);
    this.scene.add(this.parked);

    const T = TRAILER_YARD;
    const t = (T.angle * Math.PI) / 180;
    const U = [Math.cos(t), Math.sin(t)], W = [Math.sin(t), -Math.cos(t)];
    let k = 0;
    for (let row = 0; row < T.rows; row++) {
      for (let i = 0; i < T.perRow; i++) {
        if (r() < 0.22) continue;
        const u = (i - (T.perRow - 1) / 2) * T.spacing;
        const w = (row - (T.rows - 1) / 2) * T.rowGap;
        const x = T.center[0] + U[0] * u + W[0] * w, y = T.center[1] + U[1] * u + W[1] * w;
        const tr = createTruck(900 + k++, { withCab: r() < 0.25 });
        tr.position.set(x, 0, -y);
        const dir = row % 2 ? W : [-W[0], -W[1]];
        tr.rotation.y = Math.atan2(dir[0], -dir[1]);
        this.parked.add(tr);
      }
    }
  }

  // ---------------------------------------------------------------- pós
  setupComposer(w, h) {
    const { renderer, scene, camera } = this;
    const pr = renderer.getPixelRatio();
    const rt = new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, samples: 4 });
    const composer = new EffectComposer(renderer, rt);
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    composer.addPass(new RenderPass(scene, camera));
    const gtao = new GTAOPass(scene, camera, w * pr, h * pr);
    gtao.output = GTAOPass.OUTPUT.Default;
    gtao.blendIntensity = 0.75;
    gtao.updateGtaoMaterial({ radius: 6, distanceExponent: 1.6, thickness: 6, scale: 1.1, samples: 16, distanceFallOff: 1 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 });
    gtao.setSceneClipBox(new THREE.Box3(new THREE.Vector3(-420, -2, -440), new THREE.Vector3(420, 40, 360)));
    // o destaque translúcido não entra no cálculo de oclusão
    const gtaoRender = gtao.render.bind(gtao);
    gtao.render = (...args) => {
      const hl = Object.values(this.highlights).concat(this.sectorOverlays || []);
      const vis = hl.map((o) => o.visible);
      hl.forEach((o) => { o.visible = false; });
      gtaoRender(...args);
      hl.forEach((o, i) => { o.visible = vis[i]; });
    };
    composer.addPass(gtao);
    const sel = new OutlinePass(new THREE.Vector2(w, h), scene, camera);
    sel.edgeStrength = 10;
    sel.edgeThickness = 3;
    sel.edgeGlow = 1.6;
    sel.pulsePeriod = 2.4;
    sel.visibleEdgeColor.set('#ffb020');
    sel.hiddenEdgeColor.set('#5a3a00');
    composer.addPass(sel);
    const hov = new OutlinePass(new THREE.Vector2(w, h), scene, camera);
    hov.edgeStrength = 3;
    hov.edgeThickness = 1.0;
    hov.edgeGlow = 0;
    hov.visibleEdgeColor.set('#ffffff');
    hov.hiddenEdgeColor.set('#404040');
    composer.addPass(hov);
    composer.addPass(new OutputPass());
    this.composer = composer;
    this.gtao = gtao;
    this.outlineSel = sel;
    this.outlineHover = hov;
  }

  /** desloca o centro da imagem para a esquerda (px) quando o painel lateral cobre a direita */
  setViewShift(px) {
    this.viewShiftTarget = px;
  }

  applyViewOffset() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h) return;
    const s = this.viewShift || 0;
    if (Math.abs(s) < 0.5) this.camera.clearViewOffset();
    else this.camera.setViewOffset(w, h, s, 0, w, h);
  }

  resize() {
    if (this.disposed) return;
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.applyViewOffset();
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    this.css.setSize(w, h);
  }

  // ---------------------------------------------------------------- sol
  updateSun(hour) {
    this.hour = hour;
    const now = new Date();
    const doy = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
    const { el, az } = sunPosition(hour, doy);
    const elR = (Math.max(el, -4) * Math.PI) / 180, azR = (az * Math.PI) / 180;
    const dir = new THREE.Vector3(Math.sin(azR) * Math.cos(elR), Math.sin(elR), -Math.cos(azR) * Math.cos(elR));
    const day = THREE.MathUtils.smoothstep(el, -2, 12);
    const warm = 1 - THREE.MathUtils.smoothstep(el, 4, 35);
    this.sun.position.copy(this.sun.target.position).addScaledVector(dir, 1300);
    this.shadowDirty = true;
    this.sun.intensity = 2.7 * day;
    this.sun.color.setRGB(1, 0.96 - warm * 0.22, 0.9 - warm * 0.42);
    // dentro do galpão o telhado bloqueia o céu: reduz luz do céu e reflexos do ambiente
    const indoor = this.insideVisual ? 1 : 0;
    this.hemi.intensity = (0.12 + 0.28 * day) * (indoor ? 0.45 : 1);
    this.sky.material.uniforms.sunPosition.value.copy(dir);
    this.envSky.material.uniforms.sunPosition.value.copy(dir);
    this.renderer.toneMappingExposure = 0.5 + 0.35 * day;
    const fogDay = new THREE.Color('#c9d6e2'), fogWarm = new THREE.Color('#e3c6a8'), fogNight = new THREE.Color('#1b2533');
    this.scene.fog.color.copy(fogDay).lerp(fogWarm, warm * 0.6).lerp(fogNight, 1 - day);
    clearTimeout(this._envT);
    const applyEnv = () => {
      if (this.disposed) return;
      const rt = this.pmrem.fromScene(this.envScene, 0, 1, 2000);
      this.envRT?.dispose();
      this.envRT = rt;
      this.scene.environment = rt.texture;
      this.scene.environmentIntensity = (0.12 + 0.16 * day) * (this.insideVisual ? 0.3 : 1);
    };
    if (!this.envRT) {
      applyEnv();
    } else {
      this._envT = setTimeout(applyEnv, 120);
    }
    return { el, az };
  }

  // ---------------------------------------------------------------- opções
  setOptions(o) {
    Object.assign(this.opts, o);
    const { opts } = this;
    this.updatePins();
    if (this.neighbors) this.neighbors.visible = opts.neighbors && !this.insideVisual;
    this.traffic?.setVisible(opts.traffic && !this.insideVisual);
    this.controls.autoRotate = opts.autoRotate && !this.inside;
    this.sun.castShadow = opts.shadows;
    this.shadowDirty = true;
    const hi = opts.quality === 'high';
    if (this.gtao) this.gtao.enabled = hi;
    // MSAA: 4 amostras em alta qualidade, 2 em baixa
    const samples = hi ? 4 : 2;
    for (const rt of [this.composer?.renderTarget1, this.composer?.renderTarget2]) {
      if (rt && rt.samples !== samples) {
        rt.samples = samples;
        rt.dispose();
      }
    }
    this.applyQualityDetail();
    if (this.selected && !this.inside) this.showDimensions(this.selected);
  }

  /** Resolução e nível de detalhe conforme qualidade e se está dentro de um galpão. */
  applyQualityDetail() {
    const hi = this.opts.quality === 'high';
    // em qualidade baixa, dentro do galpão (muita geometria) a imagem é renderizada a 80%
    const pr = hi ? Math.min(window.devicePixelRatio, 1.75) : this.insideVisual ? 0.8 : 1;
    if (Math.abs(this.renderer.getPixelRatio() - pr) > 0.01) {
      this.renderer.setPixelRatio(pr);
      this.resize();
    }
    for (const info of Object.values(this.factoryInfo)) {
      if (info.linhas) {
        info.linhas.distDetalhe = hi ? 30 : 14;
        info.linhas._chave = null;
      }
    }
  }

  updatePins() {
    const show = this.opts.labels && !this.inside && !this.entering;
    for (const [k, l] of Object.entries(this.labels)) {
      l.visible = show;
      l.element.classList.toggle('active', k === this.selected);
      l.element.classList.toggle('faded', !!this.selected && k !== this.selected);
    }
    if (this.dimGroup) this.dimGroup.visible = show;
    for (const [fid, info] of Object.entries(this.factoryInfo)) {
      for (const s of info.setores || []) s.label.visible = this.opts.labels && this.insideVisual === fid;
    }
  }

  // ---------------------------------------------------------------- câmera
  viewFor(id) {
    if (!id) return OVERVIEW;
    if (id === SEDE_ID) return { target: this.sedeCenter, h: 3, az: 235, el: 32, dist: 165 };
    const f = FACTORIES.find((x) => x.id === id);
    const m = this.metrics[id];
    const v = { ...DEFAULT_VIEWS[id], ...(f.view || {}) };
    return { target: m.center, h: 4, az: v.az, el: v.el, dist: Math.max(m.length, m.depth) * 1.35 + 75 };
  }

  viewPose(v) {
    const d2r = Math.PI / 180;
    const [tx, ty] = v.target;
    const target = new THREE.Vector3(tx, v.h || 0, -ty);
    const e = Math.sin(v.az * d2r) * Math.cos(v.el * d2r) * v.dist;
    const n = Math.cos(v.az * d2r) * Math.cos(v.el * d2r) * v.dist;
    const pos = new THREE.Vector3(tx + e, Math.sin(v.el * d2r) * v.dist + (v.h || 0), -(ty + n));
    return { pos, target };
  }

  setView(v, animate = true) {
    const { pos, target } = this.viewPose(v);
    this.animQueue = [];
    this.anim = null;
    if (!animate) {
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this.controls.update();
      return;
    }
    this.animateTo(pos, target, 1700, { lift: true });
  }

  animateTo(pos, target, dur, opts = {}) {
    this.animQueue.push({ p1: pos, t1: target, dur, lift: opts.lift ?? true, onStart: opts.onStart, onEnd: opts.onEnd });
    if (!this.anim) this._nextAnim();
  }

  _nextAnim() {
    const a = this.animQueue.shift();
    if (!a) {
      this.anim = null;
      return;
    }
    a.p0 = this.camera.position.clone();
    a.t0 = this.controls.target.clone();
    a.start = performance.now();
    this.anim = a;
    a.onStart?.();
  }

  select(id, fly = true) {
    this.selected = id || null;
    if (this._near) {
      this._near = null;
      this.cb.onNear?.(null);
    }
    const isFactory = !!id && id !== SEDE_ID;
    const obj = id === SEDE_ID ? this.sedeGroup : id ? this.factoryGroups[id] : null;
    this.outlineSel.selectedObjects = obj ? [obj] : [];
    const color = id === SEDE_ID ? SEDE_COLOR : isFactory ? FACTORIES.find((f) => f.id === id).color : '#ffb020';
    this.outlineSel.visibleEdgeColor.set(color);
    this.outlineSel.hiddenEdgeColor.set(color).multiplyScalar(0.35);
    for (const [k, hl] of Object.entries(this.highlights)) {
      if (k === id) hl.visible = true;
    }
    for (const fid of Object.keys(this.dim)) this.dim[fid].target = id && fid !== id ? 0.8 : 1;
    this.dimOthers = { cur: this.dimOthers?.cur ?? 1, target: id ? 0.74 : 1 };
    for (const owner of Object.keys(this.ownerMats)) {
      if (!this.dim[owner] && owner !== 'n') this.dim[owner] = { cur: 1, target: 1 };
    }
    if (this.dim.sede) this.dim.sede.target = id && id !== SEDE_ID ? 0.8 : 1;
    this.updatePins();
    this.showDimensions(isFactory ? id : null);
    if (fly) this.setView(this.viewFor(id));
  }

  showDimensions(id) {
    if (this.dimGroup) {
      this.dimGroup.traverse((o) => { if (o.isCSS2DObject) o.element.remove(); });
      this.scene.remove(this.dimGroup);
      this.dimGroup = null;
    }
    if (!id || !this.opts.dimensions) return;
    const f = FACTORIES.find((x) => x.id === id);
    const g = new THREE.Group();
    const mat = new THREE.LineBasicMaterial({ color: f.color, depthTest: false, transparent: true, opacity: 0.95 });
    const main = f.parts[0];
    const poly = partWorldPoly(f, main);
    let a = 0;
    for (let k = 0; k < poly.length; k++) { const [x1, y1] = poly[k], [x2, y2] = poly[(k + 1) % poly.length]; a += x1 * y2 - x2 * y1; }
    const ccw = a > 0;
    const pts = [];
    for (let k = 0; k < poly.length; k++) {
      const P = poly[k], Q = poly[(k + 1) % poly.length];
      const dx = Q[0] - P[0], dy = Q[1] - P[1], L = Math.hypot(dx, dy);
      if (L < 12) continue;
      const n = ccw ? [dy / L, -dx / L] : [-dy / L, dx / L];
      const off = 13;
      const A = [P[0] + n[0] * off, P[1] + n[1] * off], B = [Q[0] + n[0] * off, Q[1] + n[1] * off];
      const y = 0.4;
      pts.push(A[0], y, -A[1], B[0], y, -B[1]);
      for (const E of [[P, A], [Q, B]]) pts.push(E[0][0] + n[0] * 2, y, -(E[0][1] + n[1] * 2), E[1][0] + n[0] * 1.5, y, -(E[1][1] + n[1] * 1.5));
      const el = document.createElement('div');
      el.className = 'dim';
      el.style.setProperty('--c', f.color);
      el.textContent = `${fmtInt(L)} m`;
      const lab = new CSS2DObject(el);
      lab.position.set((A[0] + B[0]) / 2, 1, -(A[1] + B[1]) / 2);
      g.add(lab);
    }
    const P0 = poly[0];
    pts.push(P0[0], 0, -P0[1], P0[0], main.eave, -P0[1]);
    const hl = document.createElement('div');
    hl.className = 'dim dim-h';
    hl.style.setProperty('--c', f.color);
    hl.textContent = `beiral ≈ ${main.eave} m`;
    const hlo = new CSS2DObject(hl);
    hlo.position.set(P0[0], main.eave + 1.5, -P0[1]);
    g.add(hlo);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const lines = new THREE.LineSegments(geo, mat);
    lines.renderOrder = 999;
    lines.raycast = () => {};
    g.add(lines);
    this.scene.add(g);
    this.dimGroup = g;
    this.updatePins();
  }

  // ---------------------------------------------------------------- entrar / sair
  setDoor(door, open, dur = 1100) {
    const panel = door?.group.userData.panel;
    if (!panel) return;
    this.doorAnims.set(panel, {
      from: { sy: panel.scale.y, y: panel.position.y },
      to: open ? { sy: 0.05, y: 4.88 } : { sy: 1, y: 2.5 },
      start: performance.now(),
      dur,
    });
  }

  setFactoryDoubleSide(id, on) {
    for (const m of this.ownerMats[id] || []) {
      const side = on ? THREE.DoubleSide : THREE.FrontSide;
      if (m.side !== side) {
        m.side = side;
        m.needsUpdate = true;
      }
    }
  }

  applyInteriorControls(on) {
    const c = this.controls;
    if (on) {
      if (!this._ctrlSaved) this._ctrlSaved = { minDistance: c.minDistance, maxDistance: c.maxDistance, minPolarAngle: c.minPolarAngle, maxPolarAngle: c.maxPolarAngle, zoomToCursor: c.zoomToCursor, panSpeed: c.panSpeed };
      Object.assign(c, { minDistance: 0.3, maxDistance: 70, minPolarAngle: Math.PI * 0.05, maxPolarAngle: Math.PI * 0.92, zoomToCursor: false, panSpeed: 0.6 });
      c.autoRotate = false;
    } else if (this._ctrlSaved) {
      Object.assign(c, this._ctrlSaved);
      this._ctrlSaved = null;
      c.autoRotate = this.opts.autoRotate;
    }
  }

  /** Esconde o que não se vê de dentro do galpão (árvores, casas, tráfego, outros prédios). */
  setExteriorVisible(visible, keepId) {
    for (const o of [this.trees, this.yardTrees, this.houses, this.parked]) if (o) o.visible = visible;
    if (this.neighbors) this.neighbors.visible = visible && this.opts.neighbors;
    if (this.sedeGroup) this.sedeGroup.visible = visible;
    this.traffic?.setVisible(visible && this.opts.traffic);
    for (const [fid, g] of Object.entries(this.factoryGroups)) g.visible = visible || fid === keepId;
    this.shadowDirty = true;
  }

  setInsideVisuals(id, on) {
    this.setExteriorVisible(!on, id);
    const info = this.factoryInfo[id];
    if (on && !info.interior) {
      info.interior = buildInterior(info.parts, info.doors, info.zonas);
      this.scene.add(info.interior);
    }
    if (info.interior) info.interior.visible = on;
    if (info.linhas) info.linhas.group.visible = on;
    if (info.placas) info.placas.group.visible = on;
    if (info.corteMachines) info.corteMachines.group.visible = on;
    for (const s of info.setores) {
      s.overlay.visible = on;
      s.label.visible = on && this.opts.labels;
    }
    if (!on) {
      this.setActiveSector(null);
      this.selectedExtruder = null;
      this.selectedCorteMachine = null;
      info.placas?.updateStates(null, this.activeStopExtruders);
      info.corteMachines?.updateStates(null, this.producingCorteMachines);
      this.cb.onExtruder?.(null);
      this.cb.onCorteMachine?.(null);
    }
    this.insideVisual = on ? id : null;
    for (const hl of Object.values(this.highlights)) if (on) hl.visible = false;
    this.outlineSel.selectedObjects = on ? [] : this.selected && this.factoryGroups[this.selected] ? [this.factoryGroups[this.selected]] : [];
    this.interiorLightTarget = on ? 1.25 : 0;
    this.updateSun(this.hour);
    this.camera.near = on ? 0.3 : 1.5;
    this.camera.updateProjectionMatrix();
    this.gtao.updateGtaoMaterial({ radius: on ? 2.5 : 6, thickness: on ? 2 : 6 });
    this.applyQualityDetail();
    this.updatePins();
  }

  /** Área do setor pintada no piso (com borda) + rótulo flutuante. */
  buildSectorOverlay(poly, centro, s) {
    const overlay = new THREE.Group();
    overlay.name = `setor-${s.id}`;
    const tris = THREE.ShapeUtils.triangulateShape(poly.map(([x, y]) => new THREE.Vector2(x, y)), []);
    const pos = [];
    for (const t of tris) {
      let tri = t.map((i) => poly[i]);
      const cr = (tri[1][0] - tri[0][0]) * (tri[2][1] - tri[0][1]) - (tri[1][1] - tri[0][1]) * (tri[2][0] - tri[0][0]);
      if (cr < 0) tri = [tri[0], tri[2], tri[1]];
      for (const [x, y] of tri) pos.push(x, 0.135, -y);
    }
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const fill = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color: s.cor, transparent: true, opacity: 0.1, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    fill.userData.baseOpacity = 0.1;
    // borda: faixa de 0,35 m
    const inner = offsetPolygon(poly, -0.35);
    const bp = [];
    for (let i = 0; i < poly.length; i++) {
      const j = (i + 1) % poly.length;
      const q = [poly[i], poly[j], inner[j], inner[i]].map(([x, y]) => [x, 0.14, -y]);
      bp.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]);
    }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
    const border = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: s.cor, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    border.userData.baseOpacity = 0.85;
    overlay.add(fill, border);
    overlay.traverse((o) => { o.raycast = () => {}; });
    overlay.visible = false;
    this.scene.add(overlay);
    (this.sectorOverlays ||= []).push(overlay);
    const el = document.createElement('div');
    el.className = 'sector-label';
    el.style.setProperty('--c', s.cor);
    el.textContent = s.nome;
    const label = new CSS2DObject(el);
    label.position.set(centro[0], 6.5, -centro[1]);
    label.visible = false;
    this.scene.add(label);
    return { overlay, label };
  }

  setActiveSector(sectorId) {
    this.activeSector = sectorId || null;
    for (const info of Object.values(this.factoryInfo)) {
      for (const s of info.setores || []) s.label.element.classList.toggle('active', s.id === this.activeSector);
    }
    this.cb.onSector?.(this.activeSector);
  }

  /** Voa até um setor (só dentro do galpão). */
  focusSector(sectorId) {
    const id = this.inside;
    if (!id || this.locked) return;
    const s = this.factoryInfo[id].setores.find((x) => x.id === sectorId);
    if (!s) return;
    this.setActiveSector(sectorId);
    this.animQueue = [];
    this.anim = null;
    this.animateTo(s.vista.pos.clone(), s.vista.alvo.clone(), 1500, { lift: false });
  }

  nearestGate(id, from) {
    const info = this.factoryInfo[id];
    // prefere os portões do bloco principal de entrada (f1-main na F1, f2-sw na F2), depois qualquer portão
    const targetPart = info.interiorPart || info.parts[0].id;
    const mainGates = info.doors.filter((d) => d.type === 'gate' && d.part === targetPart);
    const gates = info.doors.filter((d) => d.type === 'gate');
    const list = mainGates.length ? mainGates : gates.length ? gates : info.doors;
    return list.slice().sort((a, b) => Math.hypot(a.center[0] - from[0], a.center[1] - from[1]) - Math.hypot(b.center[0] - from[0], b.center[1] - from[1]))[0];
  }

  /** Monta (na 1ª entrada) as linhas/máquinas de produção da fábrica. */
  async prepararLinhas(id) {
    const info = this.factoryInfo[id];
    if (info.posLinhas.length && !info.linhas) {
      const { criarModeloLinha, LinhasExtrusao } = await import('../linha/linhas.js');
      const modelo = await criarModeloLinha(this.renderer, (nome) => this.cb.onInside?.(`preparando:${nome}`));
      if (this.disposed || !modelo) return;
      const linhas = new LinhasExtrusao(modelo, info.posLinhas);
      linhas.group.visible = false;
      this.scene.add(linhas.group);
      info.linhas = linhas;
      const placas = criarPlacasExtrusoras(info.posLinhas, { placaLocal: [2.45, 4.35, 0] });
      placas.group.visible = false;
      this.scene.add(placas.group);
      info.placas = placas;
      placas.updateStates(this.selectedExtruder || null, this.activeStopExtruders);
      this.applyQualityDetail();
      if (process.env.NODE_ENV !== 'production') console.info(`[linhas] ${id}: ${linhas.stats.pecas} peças × ${linhas.stats.linhas} linhas`);
    }
    if (info.maquinasCorteConfig && !info.corteMachines) {
      this.cb.onInside?.('preparando:Máquinas Corte BB');
      const { criarMaquinasCorte } = await import('../corte/maquinas-corte');
      if (this.disposed) return;
      const corte = criarMaquinasCorte(info.frame, info.maquinasCorteConfig);
      corte.group.visible = false;
      this.scene.add(corte.group);
      info.corteMachines = corte;
      corte.updateStates(this.selectedCorteMachine || null, this.producingCorteMachines);
      this.shadowDirty = true;
    }
  }

  pickCorteMachine() {
    if (!this.insideVisual) return null;
    const info = this.factoryInfo[this.insideVisual];
    if (!info?.corteMachines) return null;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    return info.corteMachines.pick(this.raycaster);
  }

  focusCorteMachine(machineId) {
    const id = this.inside;
    if (!id || this.locked) return;
    const info = this.factoryInfo[id];
    const entry = info?.corteMachines?.machines?.get(machineId);
    if (!entry) return;

    this.selectedCorteMachine = machineId;
    info.corteMachines.updateStates(machineId, this.producingCorteMachines);
    this.setActiveSector('corte');
    this.cb.onCorteMachine?.(machineId);

    const camPos = new THREE.Vector3(-4.2, 4.1, 8.6).applyMatrix4(entry.matrix);
    const camAlvo = new THREE.Vector3(0, 1.5, 0.2).applyMatrix4(entry.matrix);
    this.animQueue = [];
    this.anim = null;
    this.animateTo(camPos, camAlvo, 1100, { lift: false });
  }

  setCorteMachinesStatus(selectedId, producingIds = []) {
    if (selectedId !== undefined) this.selectedCorteMachine = selectedId;
    this.producingCorteMachines = new Set(producingIds || []);
    for (const info of Object.values(this.factoryInfo)) {
      info.corteMachines?.updateStates(this.selectedCorteMachine || null, this.producingCorteMachines);
    }
  }

  pickExtruder() {
    if (!this.insideVisual) return null;
    const info = this.factoryInfo[this.insideVisual];
    if (!info?.placas) return null;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    return info.placas.pick(this.raycaster);
  }

  focusExtruder(numero) {
    const id = this.inside;
    if (!id || this.locked) return;
    const info = this.factoryInfo[id];
    const idx = numero - 1;
    const posM = info?.posLinhas?.[idx];
    if (!posM) return;

    this.selectedExtruder = numero;
    info.placas?.updateStates(numero, this.activeStopExtruders);
    this.setActiveSector('extrusao');
    this.cb.onExtruder?.(numero);

    const sideZ = idx >= 6 ? -7.8 : 8.2;
    const camPos = new THREE.Vector3(-1.8, 4.6, sideZ).applyMatrix4(posM);
    const camAlvo = new THREE.Vector3(7.2, 2.0, 0).applyMatrix4(posM);
    this.animQueue = [];
    this.anim = null;
    this.animateTo(camPos, camAlvo, 1100, { lift: false });
  }

  setExtrudersStatus(selectedNum, activeNums = []) {
    if (selectedNum !== undefined) this.selectedExtruder = selectedNum;
    this.activeStopExtruders = new Set(activeNums || []);
    for (const info of Object.values(this.factoryInfo)) {
      info.placas?.updateStates(this.selectedExtruder || null, this.activeStopExtruders);
    }
  }

  async enterFactory(id) {
    if (this.inside || this.locked || !this.factoryInfo[id]) return;
    if (this.selected !== id) this.select(id, false);
    const info = this.factoryInfo[id];
    const precisaPreparar =
      (info.posLinhas.length && !info.linhas) ||
      (info.maquinasCorteConfig && !info.corteMachines);
    if (precisaPreparar) {
      this.locked = true;
      this.controls.enabled = false;
      this.cb.onNear?.(null);
      this._near = null;
      this.cb.onInside?.('preparando');
      await this.prepararLinhas(id);
      this.locked = false;
      this.controls.enabled = true;
      if (this.disposed || this.selected !== id) {
        this.cb.onInside?.(null);
        return;
      }
    }
    const cam = [this.camera.position.x, -this.camera.position.z];
    const door = this.nearestGate(id, cam);
    if (!door) return;
    this.entry = door;
    this.locked = true;
    this.entering = true;
    this.controls.enabled = false;
    this.cb.onNear?.(null);
    this._near = null;
    this.cb.onInside?.('entering');
    this.applyInteriorControls(true);
    this.setFactoryDoubleSide(id, true);
    this.setDoor(door, true);
    this.showDimensions(null);
    this.updatePins();
    const C = door.center, n = door.outward;
    const part = info.parts.find((p) => p.id === door.part) || info.parts[0];
    const pc = info.target || centroid(part.poly);
    this.animQueue = [];
    this.anim = null;
    this.animateTo(v3(C[0] + n[0] * 24, C[1] + n[1] * 24, 3.2), v3(C[0] - n[0] * 6, C[1] - n[1] * 6, 2.8), 1700, {
      lift: true,
      onEnd: () => this.setInsideVisuals(id, true),
    });
    this.animateTo(v3(C[0] - n[0] * 9, C[1] - n[1] * 9, 2.0), v3(pc[0], pc[1], 3.2), 1800, {
      lift: false,
      onEnd: () => {
        this.inside = id;
        this.entering = false;
        this.locked = false;
        this.controls.enabled = true;
        this.updatePins();
        this.cb.onInside?.(id);
      },
    });
  }

  exitFactory({ instant = false } = {}) {
    const id = this.inside || this.insideVisual;
    if (!id) return;
    const cam = [this.camera.position.x, -this.camera.position.z];
    const door = this.nearestGate(id, cam) || this.entry;
    const finish = () => {
      this.setInsideVisuals(id, false);
      this.setDoor(door, false, instant ? 1 : 1100);
      this.setFactoryDoubleSide(id, false);
      this.applyInteriorControls(false);
      this.inside = null;
      this.entering = false;
      this.highlights[id].visible = this.selected === id;
      this.showDimensions(this.selected && this.selected !== SEDE_ID ? this.selected : null);
      this.cb.onInside?.(null);
    };
    this.animQueue = [];
    this.anim = null;
    if (instant) {
      finish();
      this.locked = false;
      this.controls.enabled = true;
      return;
    }
    this.locked = true;
    this.controls.enabled = false;
    this.inside = null;
    this.cb.onInside?.('leaving');
    this.setDoor(door, true);
    const C = door.center, n = door.outward;
    this.animateTo(v3(C[0] - n[0] * 7, C[1] - n[1] * 7, 2.4), v3(C[0] + n[0] * 12, C[1] + n[1] * 12, 2.6), 1300, { lift: false });
    this.animateTo(v3(C[0] + n[0] * 26, C[1] + n[1] * 26, 4.5), v3(C[0], C[1], 3), 1500, {
      lift: false,
      onEnd: () => {
        finish();
        const { pos, target } = this.viewPose(this.viewFor(id));
        this.animateTo(pos, target, 1700, {
          lift: true,
          onEnd: () => {
            this.locked = false;
            this.controls.enabled = true;
          },
        });
      },
    });
  }

  /** mantém câmera e alvo dentro do galpão */
  clampInside() {
    const info = this.factoryInfo[this.inside];
    if (!info) return;
    const polys = info.insidePolys;
    const inP = (v) => polys.some((p) => pointInPolygon([v.x, -v.z], p));
    const t = this.controls.target;
    const cam = this.camera.position;
    const pull = (from, to) => {
      // traz "to" para dentro, andando na direção de "from" (que está dentro)
      let lo = 0, hi = 1;
      const tmp = new THREE.Vector3();
      for (let i = 0; i < 14; i++) {
        const mid = (lo + hi) / 2;
        tmp.lerpVectors(from, to, mid);
        if (inP(tmp)) lo = mid;
        else hi = mid;
      }
      to.lerpVectors(from, to.clone(), lo);
    };
    if (!inP(t)) {
      const c = info.target || centroid(info.parts[0].poly);
      pull(v3(c[0], c[1], t.y), t);
    }
    t.y = THREE.MathUtils.clamp(t.y, 1.2, info.ceil - 1.2);
    if (!inP(cam)) pull(t.clone(), cam);
    cam.y = THREE.MathUtils.clamp(cam.y, 0.6, info.ceil - 0.4);
  }

  // ---------------------------------------------------------------- picking
  pick() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const list = this.factoryPick.concat(this.neighborPick.filter((m) => this.opts.neighbors || m.userData.sede));
    const hits = this.raycaster.intersectObjects(list, false);
    if (!hits.length) return null;
    const o = hits[0].object.userData;
    if (o.factoryId) return { factoryId: o.factoryId, part: o.partLabel };
    if (o.sede) return { sede: true };
    if (o.neighbor) return { neighbor: o.neighbor };
    return null;
  }

  setHover(hit) {
    const keyOf = (h) => (h ? h.factoryId || (h.sede ? SEDE_ID : h.neighbor) : null);
    const key = keyOf(hit);
    const prevKey = keyOf(this.hovered);
    this.hovered = hit;
    if (key !== prevKey) {
      const obj = hit?.factoryId ? this.factoryGroups[hit.factoryId] : hit?.sede ? this.sedeGroup : null;
      this.outlineHover.selectedObjects = obj && key !== this.selected ? [obj] : [];
      this.renderer.domElement.style.cursor = obj ? 'pointer' : '';
    }
    this.cb.onHover?.(hit ? { ...hit, x: this.pointerPx?.[0], y: this.pointerPx?.[1] } : null);
  }

  // ---------------------------------------------------------------- loop
  updateEffects(dt, t) {
    // destaque pulsante
    for (const [id, hl] of Object.entries(this.highlights)) {
      const want = id === this.selected && !this.insideVisual && !this.entering;
      hl.userData.fade = THREE.MathUtils.clamp(hl.userData.fade + (want ? dt * 2.5 : -dt * 3), 0, 1);
      hl.visible = hl.userData.fade > 0.001;
      if (!hl.visible) continue;
      const pulse = 0.8 + 0.2 * Math.sin(t * 2.6);
      for (const m of hl.children) m.material.opacity = m.userData.baseOpacity * hl.userData.fade * pulse;
    }
    // brilho na cor da fábrica selecionada
    const glow = 0.1 + 0.08 * (0.5 + 0.5 * Math.sin(t * 2.6));
    for (const f of FACTORIES) {
      const on = f.id === this.selected && !this.insideVisual;
      for (const m of this.ownerMats[f.id] || []) {
        if (on) {
          m.emissive.set(f.color);
          m.emissiveIntensity = glow;
        } else if (m.emissiveIntensity !== 0 && m.emissive.getHex() !== 0) {
          m.emissive.setHex(0);
          m.emissiveIntensity = 0;
        }
      }
    }
    // escurece o resto
    const step = (d) => {
      if (Math.abs(d.cur - d.target) < 0.002) return false;
      d.cur += (d.target - d.cur) * Math.min(1, dt * 4);
      return true;
    };
    for (const [owner, d] of Object.entries(this.dim)) {
      if (!step(d)) continue;
      for (const m of this.ownerMats[owner] || []) m.color.copy(m.userData.baseColor).multiplyScalar(d.cur);
    }
    if (this.dimOthers && step(this.dimOthers)) {
      for (const m of this.ownerMats.n || []) m.color.copy(m.userData.baseColor).multiplyScalar(this.dimOthers.cur);
    }
    // setor ativo: área do piso pulsando
    if (this.insideVisual) {
      for (const s of this.factoryInfo[this.insideVisual].setores || []) {
        const ativo = s.id === this.activeSector;
        const [fill, border] = s.overlay.children;
        fill.material.opacity = ativo ? 0.2 + 0.1 * Math.sin(t * 3) : 0.07;
        border.material.opacity = ativo ? 1 : 0.55;
      }
    }
    // luz interna
    this.interiorLight.intensity += (this.interiorLightTarget - this.interiorLight.intensity) * Math.min(1, dt * 3);
    // portões
    const now = performance.now();
    for (const [panel, a] of this.doorAnims) {
      const k = Math.min(1, (now - a.start) / a.dur);
      const e = easeInOut(k);
      panel.scale.y = a.from.sy + (a.to.sy - a.from.sy) * e;
      panel.position.y = a.from.y + (a.to.y - a.from.y) * e;
      if (k >= 1) this.doorAnims.delete(panel);
    }
  }

  loop = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 0.1);
    const t = this.timer.getElapsed();
    if (this.anim) {
      const a = this.anim;
      const k = Math.min(1, (performance.now() - a.start) / a.dur);
      const e = easeInOut(k);
      this.controls.target.lerpVectors(a.t0, a.t1, e);
      this.camera.position.lerpVectors(a.p0, a.p1, e);
      if (a.lift) this.camera.position.y += Math.sin(Math.PI * e) * Math.min(260, a.p0.distanceTo(a.p1) * 0.25);
      if (k >= 1) {
        this.anim = null;
        a.onEnd?.();
        if (!this.anim) this._nextAnim();
      }
    }
    const vsT = this.viewShiftTarget || 0;
    if (Math.abs((this.viewShift || 0) - vsT) > 0.5) {
      this.viewShift = (this.viewShift || 0) + (vsT - (this.viewShift || 0)) * Math.min(1, dt * 8);
      this.applyViewOffset();
    }
    // durante as animações a câmera só mira o alvo (os limites do OrbitControls não interferem)
    if (this.anim) this.camera.lookAt(this.controls.target);
    else this.controls.update();
    if (this.inside && !this.anim) this.clampInside();
    this.updateEffects(dt, t);
    if (this.insideVisual) {
      this.factoryInfo[this.insideVisual]?.linhas?.update(dt, this.camera);
      this.factoryInfo[this.insideVisual]?.corteMachines?.update(dt, t);
    }
    this.traffic?.update(dt);
    if (this.pointerDirty) {
      this.pointerDirty = false;
      if (this.inside && !this.locked) {
        const hoverMachine = this.pickExtruder() || this.pickCorteMachine();
        this.renderer.domElement.style.cursor = hoverMachine ? 'pointer' : '';
      } else {
        this.setHover(this.inside || this.locked ? null : this.pick());
      }
    }
    // botão "Entrar na fábrica": aparece quando a câmera chegou perto da fábrica selecionada
    let near = null;
    const sel = this.selected;
    if (sel && sel !== SEDE_ID && !this.inside && !this.locked && !this.anim) {
      const v = this.viewFor(sel);
      const c = this.metrics[sel].center;
      if (this.camera.position.distanceTo(v3(c[0], c[1], 5)) < v.dist * 1.3) near = sel;
    }
    if (near !== this._near) {
      this._near = near;
      this.cb.onNear?.(near);
    }
    // bússola
    const dv = new THREE.Vector3().subVectors(this.controls.target, this.camera.position);
    const bearing = (Math.atan2(dv.x, -dv.z) * 180) / Math.PI;
    if (this._lastBearing === undefined || Math.abs(bearing - this._lastBearing) > 0.5) {
      this._lastBearing = bearing;
      this.cb.onCamera?.({ bearing });
    }
    // sombras: refaz quando algo muda; fora do galpão, também a cada 0,4 s (tráfego)
    if (this.shadowDirty || (!this.insideVisual && this.opts.traffic && t - this.lastShadow > 0.4)) {
      this.renderer.shadowMap.needsUpdate = true;
      this.shadowDirty = false;
      this.lastShadow = t;
    }
    this.composer.render();
    this.css.render(this.scene, this.camera);
  };

  /** Mede quadros por segundo (para escolher a qualidade automaticamente). */
  measureFps(ms = 1500) {
    return new Promise((res) => {
      let n = 0;
      const s = performance.now();
      const f = () => {
        if (this.disposed) return res(60);
        n++;
        if (performance.now() - s < ms) requestAnimationFrame(f);
        else res((n * 1000) / (performance.now() - s));
      };
      requestAnimationFrame(f);
    });
  }

  screenshot() {
    return this.renderer.domElement.toDataURL('image/png');
  }

  dispose() {
    this.disposed = true;
    clearTimeout(this._envT);
    cancelAnimationFrame(this.raf);
    this.timer?.dispose?.();
    this.resizeObs?.disconnect();
    const el = this.renderer?.domElement;
    if (el) {
      el.removeEventListener('pointermove', this._onMove);
      el.removeEventListener('pointerdown', this._onDown);
      el.removeEventListener('pointerup', this._onUp);
      el.removeEventListener('pointerleave', this._onLeave);
    }
    this.scene?.traverse((o) => {
      if (o.isCSS2DObject) o.element.remove();
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          for (const v of Object.values(m)) if (v && v.isTexture) v.dispose();
          m.dispose();
        }
      }
    });
    for (const info of Object.values(this.factoryInfo || {})) {
      info.placas?.dispose?.();
      info.corteMachines?.dispose?.();
    }
    resetModeloLinha();
    this.envRT?.dispose();
    this.pmrem?.dispose();
    this.composer?.dispose?.();
    this.controls?.dispose();
    this.renderer?.dispose();
    this.renderer?.forceContextLoss?.();
    el?.remove();
    this.css?.domElement.remove();
  }
}

export { fmtInt, SEDE_ID };
