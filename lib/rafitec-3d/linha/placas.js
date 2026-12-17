/* =====================================================================
   PLACAS INDUSTRIAIS DE IDENTIFICAÇÃO (1 a 8) + AMBIENTE 3D DE GALPÃO
   ---------------------------------------------------------------------
   Usado tanto dentro da Fábrica 01 (SceneManager) quanto no Nível 3
   (SetorExtrusao3D) para identificar cada uma das 8 extrusoras,
   permitir clique sem afetar o GTAOPass e replicar a iluminação/oclusão
   fotorrealista do motor rafitec-3d.
   ===================================================================== */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { rng } from '../data/geo.js';
import { BOBINADEIRA } from './3d/layout.js';

const COMPRIMENTO_LINHA = BOBINADEIRA.x1 / 100;

function drawPlacaCanvas(canvas, numero, { parada = false, selecionada = false } = {}) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const bg = selecionada ? '#0b192c' : '#0f172a';
  const accent = parada ? '#ef4444' : selecionada ? '#38bdf8' : '#f97316';
  const statusBg = parada ? '#991b1b' : '#065f46';
  const statusText = parada ? 'PARADA ATIVA' : 'EXTRUSORA';

  // Fundo principal com cantos arredondados
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(6, 6, w - 12, h - 12, 22);
  ctx.fill();

  ctx.lineWidth = selecionada ? 12 : 8;
  ctx.strokeStyle = accent;
  ctx.stroke();

  // Faixa superior com título
  ctx.fillStyle = statusBg;
  ctx.beginPath();
  ctx.roundRect(14, 14, w - 28, 46, 12);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 24px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(statusText, w / 2, 38);

  // Número gigante central 1..8
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 116px system-ui, -apple-system, sans-serif';
  ctx.fillText(String(numero), w / 2, 124);

  // Rodapé identificador EXT-0X
  ctx.fillStyle = accent;
  ctx.font = '900 24px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(`EXT-${String(numero).padStart(2, '0')}`, w / 2, 198);
}

/**
 * Cria o grupo de placas numeradas (1..N) e hitboxes de clique para N linhas de extrusão.
 * As hitboxes ficam com visible = false por padrão para não interferir no GTAOPass.
 * @param {THREE.Matrix4[]} posicoes - Matrizes em metros de cada linha (X = fluxo, Z = frente)
 * @param {{ placaLocal?: [number, number, number], alturaBaseHaste?: number }} [opts]
 */
export function criarPlacasExtrusoras(posicoes, opts = {}) {
  const [lx, ly, lz] = opts.placaLocal || [2.45, 4.35, 0];
  const yBaseHaste = opts.alturaBaseHaste ?? 1.55;

  const group = new THREE.Group();
  group.name = 'placas-extrusoras';

  const pickMeshes = [];
  const hitboxes = [];
  const items = [];

  const frameMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    metalness: 0.65,
    roughness: 0.35,
  });
  const mastMat = new THREE.MeshStandardMaterial({
    color: '#94a3b8',
    metalness: 0.75,
    roughness: 0.3,
  });
  const hitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });

  const mastAltura = Math.max(0.5, ly - 0.52 - yBaseHaste);
  const mastGeo = new THREE.CylinderGeometry(0.045, 0.055, mastAltura, 10);
  const boardGeo = new THREE.BoxGeometry(1.56, 1.08, 0.08);
  const hitGeo = new THREE.BoxGeometry(27.0, 4.4, 4.3);

  posicoes.forEach((posM, idx) => {
    const numero = idx + 1;
    const machineId = `ext-${String(numero).padStart(2, '0')}`;

    const linhaGrp = new THREE.Group();
    linhaGrp.name = `extruder-badge-${numero}`;
    linhaGrp.matrix.copy(posM);
    linhaGrp.matrixAutoUpdate = false;
    linhaGrp.updateMatrixWorld(true);

    // Poste de sustentação acima da extrusora
    const mast = new THREE.Mesh(mastGeo, mastMat);
    mast.position.set(lx, yBaseHaste + mastAltura / 2, lz);
    mast.raycast = () => {};
    linhaGrp.add(mast);

    // Canvas compartilhado para frente e verso da placa
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 224;
    drawPlacaCanvas(canvas, numero);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;

    const faceMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.42,
      metalness: 0.08,
    });
    // Ordem BoxGeometry: [+X, -X, +Y, -Y, +Z, -Z]
    const materials = [frameMat, frameMat, frameMat, frameMat, faceMat, faceMat];
    const board = new THREE.Mesh(boardGeo, materials);
    board.position.set(lx, ly, lz);
    board.userData = { extrusoraNumber: numero, extrusoraId: machineId };
    linhaGrp.add(board);
    pickMeshes.push(board);

    // Hitbox invisível e oculta do render normal/GTAO, habilitada apenas no raycast
    const hitbox = new THREE.Mesh(hitGeo, hitMat);
    hitbox.position.set(13.2, 2.1, 0);
    hitbox.visible = false;
    hitbox.userData = { extrusoraNumber: numero, extrusoraId: machineId };
    linhaGrp.add(hitbox);
    pickMeshes.push(hitbox);
    hitboxes.push(hitbox);

    // Moldura de destaque no piso (visível quando selecionada)
    const ringGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(27.2, 0.08, 4.6));
    const ringMat = new THREE.LineBasicMaterial({
      color: '#f97316',
      transparent: true,
      opacity: 0,
    });
    const ring = new THREE.LineSegments(ringGeo, ringMat);
    ring.position.set(13.2, 0.05, 0);
    ring.raycast = () => {};
    linhaGrp.add(ring);

    group.add(linhaGrp);
    items.push({
      numero,
      machineId,
      canvas,
      tex,
      faceMat,
      ring,
      ringMat,
      lastKey: '0|0',
    });
  });

  const pick = (raycaster) => {
    for (const h of hitboxes) h.visible = true;
    const hits = raycaster.intersectObjects(pickMeshes, false);
    for (const h of hitboxes) h.visible = false;
    return hits.length ? (hits[0].object.userData?.extrusoraNumber || null) : null;
  };

  const updateStates = (selectedNum, activeNumsSet) => {
    for (const item of items) {
      const sel = selectedNum === item.numero;
      const parada = activeNumsSet ? activeNumsSet.has(item.numero) : false;
      const key = `${parada ? 1 : 0}|${sel ? 1 : 0}`;
      item.ringMat.opacity = sel ? 0.95 : parada ? 0.65 : 0;
      item.ringMat.color.set(parada ? '#ef4444' : sel ? '#38bdf8' : '#f97316');
      if (key !== item.lastKey) {
        item.lastKey = key;
        drawPlacaCanvas(item.canvas, item.numero, { parada, selecionada: sel });
        item.tex.needsUpdate = true;
      }
    }
  };

  const dispose = () => {
    mastGeo.dispose();
    boardGeo.dispose();
    hitGeo.dispose();
    frameMat.dispose();
    mastMat.dispose();
    hitMat.dispose();
    for (const item of items) {
      item.tex.dispose();
      item.faceMat.dispose();
      item.ring.geometry.dispose();
      item.ringMat.dispose();
    }
  };

  return { group, pickMeshes, pick, updateStates, dispose };
}

function buildConcreteFloorTexture() {
  const r = rng(3);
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
  floorTex.repeat.set(11, 11);
  floorTex.anisotropy = 8;
  return floorTex;
}

function addYellowBorderStrip(posAttrList, a, b, width = 0.14, h = 0.025) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dz) || 1;
  const nx = (-dz / len) * (width / 2);
  const nz = (dx / len) * (width / 2);
  const p = [
    [a.x + nx, h, a.z + nz],
    [b.x + nx, h, b.z + nz],
    [b.x - nx, h, b.z - nz],
    [a.x - nx, h, a.z - nz],
  ];
  const v1x = p[1][0] - p[0][0];
  const v1z = p[1][2] - p[0][2];
  const v2x = p[2][0] - p[0][0];
  const v2z = p[2][2] - p[0][2];
  // Normal apontando para cima (+Y): (v1z * v2x - v1x * v2z) > 0 no sistema XZ
  const upCross = v1z * v2x - v1x * v2z;
  const order = upCross > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
  for (const k of order) posAttrList.push(...p[k]);
}

/**
 * Configura pós-processamento (EffectComposer + GTAOPass + OutputPass), iluminação
 * interna da Fábrica 01, exposição (0.85), sombras e piso industrial para o Nível 3.
 */
export function criarAmbienteGalpaoExtrusao(renderer, cena, camera, posicoes) {
  const pr = Math.min(window.devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(pr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  cena.background = new THREE.Color('#cfd5dc');
  cena.fog = new THREE.Fog('#cfd5dc', 65, 160);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  cena.environment = envRT.texture;
  cena.environmentIntensity = 0.12;
  pmrem.dispose();

  cena.add(new THREE.HemisphereLight('#cfe0ff', '#5d5a45', 0.18));
  cena.add(new THREE.HemisphereLight('#fff5e4', '#9b968c', 1.25));

  const sun = new THREE.DirectionalLight('#fff4e5', 2.2);
  sun.position.set(20, 34, 18);
  sun.target.position.set(13, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -40;
  sc.right = 40;
  sc.top = 40;
  sc.bottom = -40;
  sc.near = 2;
  sc.far = 110;
  sc.updateProjectionMatrix();
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.05;
  cena.add(sun, sun.target);

  // Piso de concreto polido idêntico ao galpão da Fábrica 01
  const floorTex = buildConcreteFloorTexture();
  const floorGeo = new THREE.PlaneGeometry(66, 66);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    color: '#c3c5c0',
    roughness: 0.45,
    metalness: 0.05,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(13, 0, 0);
  floor.receiveShadow = true;
  cena.add(floor);

  // Demarcação amarela de segurança ao redor de cada baia (1..8)
  const yellowPos = [];
  const xMin = -1.2;
  const xMax = COMPRIMENTO_LINHA + 1.2;
  const zHalf = 2.4;
  for (const posM of posicoes) {
    const c = [
      new THREE.Vector3(xMin, 0, -zHalf).applyMatrix4(posM),
      new THREE.Vector3(xMax, 0, -zHalf).applyMatrix4(posM),
      new THREE.Vector3(xMax, 0, zHalf).applyMatrix4(posM),
      new THREE.Vector3(xMin, 0, zHalf).applyMatrix4(posM),
    ];
    for (let i = 0; i < 4; i++) {
      addYellowBorderStrip(yellowPos, c[i], c[(i + 1) % 4]);
    }
  }
  const marksGeo = new THREE.BufferGeometry();
  marksGeo.setAttribute('position', new THREE.Float32BufferAttribute(yellowPos, 3));
  marksGeo.computeVertexNormals();
  const marksMat = new THREE.MeshStandardMaterial({
    color: '#f1c232',
    roughness: 0.55,
    emissive: '#3a2a00',
    emissiveIntensity: 0.4,
  });
  const marksMesh = new THREE.Mesh(marksGeo, marksMat);
  marksMesh.receiveShadow = true;
  cena.add(marksMesh);

  // Pós-processamento idêntico ao SceneManager: RenderPass + GTAOPass + OutputPass
  const sz = renderer.getSize(new THREE.Vector2());
  const w = Math.max(1, sz.x);
  const h = Math.max(1, sz.y);
  const rt = new THREE.WebGLRenderTarget(w * pr, h * pr, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(pr);
  composer.setSize(w, h);
  composer.addPass(new RenderPass(cena, camera));

  const gtao = new GTAOPass(cena, camera, w * pr, h * pr);
  gtao.output = GTAOPass.OUTPUT.Default;
  gtao.blendIntensity = 0.75;
  gtao.updateGtaoMaterial({
    radius: 2.5,
    distanceExponent: 1.6,
    thickness: 2,
    scale: 1.1,
    samples: 16,
    distanceFallOff: 1,
  });
  gtao.updatePdMaterial({
    lumaPhi: 10,
    depthPhi: 2,
    normalPhi: 3,
    radius: 5,
    rings: 2,
    samples: 12,
  });
  gtao.setSceneClipBox(
    new THREE.Box3(new THREE.Vector3(-15, -1, -35), new THREE.Vector3(45, 12, 35))
  );
  composer.addPass(gtao);
  composer.addPass(new OutputPass());

  const resize = (nextW, nextH) => {
    const safeW = Math.max(1, nextW);
    const safeH = Math.max(1, nextH);
    renderer.setSize(safeW, safeH, false);
    camera.aspect = safeW / safeH;
    camera.updateProjectionMatrix();
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(safeW, safeH);
  };

  const render = () => {
    composer.render();
  };

  const dispose = () => {
    envRT.dispose();
    floorTex.dispose();
    floorGeo.dispose();
    floorMat.dispose();
    marksGeo.dispose();
    marksMat.dispose();
    gtao.dispose?.();
    composer.dispose?.();
    rt.dispose();
  };

  return { render, resize, dispose };
}
