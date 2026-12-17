/* =====================================================================
   MÁQUINAS 3D DO SETOR DE CORTE BIG-BAG DENTRO DA FÁBRICA 02
   ---------------------------------------------------------------------
   Reaproveita o blueprint LOD-1 fundido da CB-01 (maquina-cb-lod1.ts)
   em escala real em metros dentro do galpão f2-sw da Fábrica 02:
     • 3 máquinas ativas CB-01, CB-02, CB-03 (com tecido ráfia animado,
       sinalizador andon e placas industriais clicáveis no mesmo padrão
       das extrusoras da Fábrica 01)
     • Corredor industrial amarelo + 3 baias demarcadas de expansão
       (MAQ 06–15, CARROSSEL 01–04, FLAP & CV)
     • Hitboxes com visible = false durante render para não interferir
       no GTAOPass (habilitadas apenas no raycast de clique/hover)
   ===================================================================== */
import * as THREE from "three";
import {
  CB_LOD1_SCALE,
  cbPointToBay,
  createMaquinaCbLod1Blueprint,
} from "@/components/terminal/machines-3d/maquina-cb-lod1";

// Converte as unidades do blueprint CB LOD-1 (cm * 0.26) para metros reais (1 unidade = 1 m)
const METER_SCALE = 0.01 / CB_LOD1_SCALE; // ≈ 0.0384615 → 7.2 m × 2.5 m × 2.9 m

export interface CorteFrameLike {
  U: [number, number];
  W: [number, number];
  pt: (u: number, w: number) => [number, number];
}

export interface CorteAtivaConfig {
  id: string;
  code: string;
  label: string;
  numero: number;
  u: number;
  w: number;
  accent: string;
}

export interface CorteExpansaoConfig {
  id: string;
  code: string;
  sub: string;
  u: number;
  w: number;
}

export interface MaquinasCorteConfig {
  part: string;
  setor: string;
  centro: [number, number];
  ativas: CorteAtivaConfig[];
  expansao: CorteExpansaoConfig[];
}

export interface MaquinasCorteCtrl {
  group: THREE.Group;
  machines: Map<string, { matrix: THREE.Matrix4; code: string; numero: number }>;
  pick: (raycaster: THREE.Raycaster) => string | null;
  update: (dt: number, t: number) => void;
  updateStates: (selectedId: string | null, producingIds?: Set<string>) => void;
  dispose: () => void;
}

function makeFabricTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#f4f2eb";
    g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 64; i += 8) {
      g.fillStyle = "rgba(15,23,42,0.09)";
      g.fillRect(i, 0, 2, 64);
      g.fillRect(0, i, 64, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 2);
  return tex;
}

function drawPlacaCorteCanvas(
  canvas: HTMLCanvasElement,
  code: string,
  numero: number,
  { produzindo = false, selecionada = false } = {}
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const bg = selecionada ? "#0b192c" : "#0f172a";
  const accent = selecionada ? "#f59e0b" : produzindo ? "#10b981" : "#38bdf8";
  const statusBg = produzindo ? "#065f46" : "#0c4a6e";
  const statusText = produzindo ? "PRODUZINDO" : "CORTE BIG-BAG";

  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(6, 6, w - 12, h - 12, 22);
  ctx.fill();

  ctx.lineWidth = selecionada ? 12 : 8;
  ctx.strokeStyle = accent;
  ctx.stroke();

  ctx.fillStyle = statusBg;
  ctx.beginPath();
  ctx.roundRect(14, 14, w - 28, 46, 12);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 22px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(statusText, w / 2, 38);

  ctx.fillStyle = "#ffffff";
  ctx.font = "900 84px system-ui, -apple-system, sans-serif";
  ctx.fillText(code, w / 2, 122);

  ctx.fillStyle = accent;
  ctx.font = "900 23px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(`MAQ ${String(numero).padStart(2, "0")} • TOQUE P/ ABRIR`, w / 2, 194);
}

function drawExpansaoCanvas(canvas: HTMLCanvasElement, code: string, sub: string) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = "#1e293b";
  ctx.beginPath();
  ctx.roundRect(8, 8, w - 16, h - 16, 18);
  ctx.fill();

  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = "#e2e8f0";
  ctx.font = "900 34px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(code, w / 2, 54);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "700 22px system-ui, -apple-system, sans-serif";
  ctx.fillText(`${sub} · Expansão`, w / 2, 102);
}

export function criarMaquinasCorte(
  frame: CorteFrameLike,
  config: MaquinasCorteConfig
): MaquinasCorteCtrl {
  const group = new THREE.Group();
  group.name = "maquinas-corte-f2";

  // Base ortonormal destra alinhada ao galpão da Fábrica 02:
  //   X local = +U (ao longo das baias CB-01 → CB-03)
  //   Y local = +Y (altura)
  //   Z local = +W (fluxo da bobina até o empilhador voltado ao corredor)
  const U3 = new THREE.Vector3(frame.U[0], 0, -frame.U[1]).normalize();
  const Y3 = new THREE.Vector3(0, 1, 0);
  const W3 = new THREE.Vector3(frame.W[0], 0, -frame.W[1]).normalize();

  const matrixAt = (u: number, w: number, y = 0.13) => {
    const [x, yN] = frame.pt(u, w);
    return new THREE.Matrix4().makeBasis(U3, Y3, W3).setPosition(x, y, -yN);
  };

  const cbBlueprint = createMaquinaCbLod1Blueprint();
  const disposables: Array<{ dispose: () => void }> = [];

  const padGeo = new THREE.BoxGeometry(5.5, 0.08, 9.6);
  const padMat = new THREE.MeshStandardMaterial({
    color: "#1e293b",
    roughness: 0.85,
    metalness: 0.15,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: "#1e293b",
    metalness: 0.65,
    roughness: 0.35,
  });
  const mastMat = new THREE.MeshStandardMaterial({
    color: "#94a3b8",
    metalness: 0.75,
    roughness: 0.3,
  });
  const hitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const mastGeo = new THREE.CylinderGeometry(0.045, 0.055, 1.4, 10);
  const boardGeo = new THREE.BoxGeometry(1.72, 1.16, 0.08);
  const hitGeo = new THREE.BoxGeometry(5.6, 3.8, 9.6);
  const ringGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(5.8, 0.12, 9.9));
  disposables.push(padGeo, padMat, frameMat, mastMat, hitMat, mastGeo, boardGeo, hitGeo, ringGeo);

  const pickMeshes: THREE.Object3D[] = [];
  const hitboxes: THREE.Mesh[] = [];
  const machines = new Map<string, { matrix: THREE.Matrix4; code: string; numero: number }>();

  interface ActiveItem {
    cfg: CorteAtivaConfig;
    canvas: HTMLCanvasElement;
    tex: THREE.CanvasTexture;
    webTex: THREE.CanvasTexture;
    beaconMat: THREE.MeshStandardMaterial;
    ringMat: THREE.LineBasicMaterial;
    produzindo: boolean;
    selecionada: boolean;
  }

  const activeItems: ActiveItem[] = [];

  // 1) Máquinas CB ativas (CB-01, CB-02, CB-03)
  for (const cfg of config.ativas) {
    const posM = matrixAt(cfg.u, cfg.w, 0.13);
    machines.set(cfg.id, { matrix: posM, code: cfg.code, numero: cfg.numero });

    const bayGroup = new THREE.Group();
    bayGroup.name = `corte-machine-${cfg.id}`;
    bayGroup.matrix.copy(posM);
    bayGroup.matrixAutoUpdate = false;
    bayGroup.updateMatrixWorld(true);

    // Base industrial no piso
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.y = 0.04;
    pad.receiveShadow = true;
    bayGroup.add(pad);

    // Malhas fundidas LOD-1 da CB em escala real em metros
    const modelWrap = new THREE.Group();
    modelWrap.scale.setScalar(METER_SCALE);

    const blueMesh = new THREE.Mesh(
      cbBlueprint.geometries.blueSteel,
      cbBlueprint.materials.blueSteel
    );
    blueMesh.castShadow = true;
    blueMesh.receiveShadow = true;

    const yellowMesh = new THREE.Mesh(
      cbBlueprint.geometries.yellowSafety,
      cbBlueprint.materials.yellowSafety
    );
    yellowMesh.castShadow = true;

    const chromeMesh = new THREE.Mesh(
      cbBlueprint.geometries.chromeSteel,
      cbBlueprint.materials.chromeSteel
    );

    const panelMesh = new THREE.Mesh(
      cbBlueprint.geometries.panelWhite,
      cbBlueprint.materials.panelWhite
    );
    panelMesh.castShadow = true;
    panelMesh.receiveShadow = true;

    const detailMesh = new THREE.Mesh(
      cbBlueprint.geometries.detailColored,
      cbBlueprint.materials.detailColored
    );

    const craftMesh = new THREE.Mesh(
      cbBlueprint.geometries.rafiaCraft,
      cbBlueprint.materials.rafiaCraft
    );
    craftMesh.castShadow = true;

    // Tecido ráfia contínuo animado
    const webTex = makeFabricTexture();
    const webMat = new THREE.MeshStandardMaterial({
      map: webTex,
      roughness: 0.72,
      side: THREE.DoubleSide,
    });
    const webMesh = new THREE.Mesh(cbBlueprint.geometries.fabricRibbon, webMat);
    disposables.push(webTex, webMat);

    // Sinalizador andon no topo do pórtico empilhador
    const beaconMat = new THREE.MeshStandardMaterial({
      color: cfg.accent,
      emissive: new THREE.Color(cfg.accent),
      emissiveIntensity: 0.45,
    });
    const beacon = new THREE.Mesh(cbBlueprint.geometries.beacon, beaconMat);
    const [bx, by, bz] = cbPointToBay(660, 276, 0);
    beacon.position.set(bx, by + 5.5, bz);
    disposables.push(beaconMat);

    modelWrap.add(
      blueMesh,
      yellowMesh,
      chromeMesh,
      panelMesh,
      detailMesh,
      craftMesh,
      webMesh,
      beacon
    );
    bayGroup.add(modelWrap);

    // Placa aérea industrial (padrão Fábrica 01)
    const mast = new THREE.Mesh(mastGeo, mastMat);
    mast.position.set(0, 3.05, 0.2);
    mast.raycast = () => {};
    bayGroup.add(mast);

    const canvas = document.createElement("canvas");
    canvas.width = 360;
    canvas.height = 240;
    drawPlacaCorteCanvas(canvas, cfg.code, cfg.numero);
    const placaTex = new THREE.CanvasTexture(canvas);
    placaTex.colorSpace = THREE.SRGBColorSpace;
    placaTex.anisotropy = 8;

    const faceMat = new THREE.MeshStandardMaterial({
      map: placaTex,
      roughness: 0.42,
      metalness: 0.08,
    });
    disposables.push(placaTex, faceMat);

    const board = new THREE.Mesh(boardGeo, [
      frameMat,
      frameMat,
      frameMat,
      frameMat,
      faceMat,
      faceMat,
    ]);
    board.position.set(0, 4.25, 0.2);
    board.userData = { corteMachineId: cfg.id };
    bayGroup.add(board);
    pickMeshes.push(board);

    // Hitbox invisível (visible = false fora do raycast → zero artefato GTAO)
    const hitbox = new THREE.Mesh(hitGeo, hitMat);
    hitbox.position.set(0, 1.9, 0);
    hitbox.visible = false;
    hitbox.userData = { corteMachineId: cfg.id };
    bayGroup.add(hitbox);
    pickMeshes.push(hitbox);
    hitboxes.push(hitbox);

    // Moldura de destaque no piso ao selecionar
    const ringMat = new THREE.LineBasicMaterial({
      color: "#38bdf8",
      transparent: true,
      opacity: 0.25,
    });
    const ring = new THREE.LineSegments(ringGeo, ringMat);
    ring.position.set(0, 0.1, 0);
    ring.raycast = () => {};
    bayGroup.add(ring);
    disposables.push(ringMat);

    group.add(bayGroup);
    activeItems.push({
      cfg,
      canvas,
      tex: placaTex,
      webTex,
      beaconMat,
      ringMat,
      produzindo: false,
      selecionada: false,
    });
  }

  // 2) Faixas amarelas do corredor industrial central (entre CB-01..03 e baias futuras)
  const laneGeo = new THREE.BoxGeometry(34, 0.03, 0.22);
  const laneMat = new THREE.MeshStandardMaterial({
    color: "#eab308",
    roughness: 0.55,
    metalness: 0.1,
  });
  disposables.push(laneGeo, laneMat);
  for (const laneW of [89.8, 92.4]) {
    const laneWrap = new THREE.Group();
    laneWrap.matrix.copy(matrixAt(config.centro[0], laneW, 0.145));
    laneWrap.matrixAutoUpdate = false;
    laneWrap.updateMatrixWorld(true);
    const lane = new THREE.Mesh(laneGeo, laneMat);
    lane.receiveShadow = true;
    lane.raycast = () => {};
    laneWrap.add(lane);
    group.add(laneWrap);
  }

  // 3) Baias demarcadas para expansão futura (MAQ 06–15, CARROSSEL 01–04, FLAP & CV)
  const futPadGeo = new THREE.BoxGeometry(7.2, 0.05, 6.6);
  const futPadMat = new THREE.MeshStandardMaterial({
    color: "#334155",
    roughness: 0.88,
    transparent: true,
    opacity: 0.55,
  });
  const futEdgeGeo = new THREE.EdgesGeometry(futPadGeo);
  const futEdgeMat = new THREE.LineBasicMaterial({
    color: "#64748b",
    transparent: true,
    opacity: 0.85,
  });
  const futSignGeo = new THREE.BoxGeometry(2.6, 0.9, 0.06);
  disposables.push(futPadGeo, futPadMat, futEdgeGeo, futEdgeMat, futSignGeo);

  for (const fut of config.expansao) {
    const futWrap = new THREE.Group();
    futWrap.matrix.copy(matrixAt(fut.u, fut.w, 0.13));
    futWrap.matrixAutoUpdate = false;
    futWrap.updateMatrixWorld(true);

    const pad = new THREE.Mesh(futPadGeo, futPadMat);
    pad.position.y = 0.025;
    pad.receiveShadow = true;
    pad.raycast = () => {};
    futWrap.add(pad);

    const wire = new THREE.LineSegments(futEdgeGeo, futEdgeMat);
    wire.position.y = 0.06;
    wire.raycast = () => {};
    futWrap.add(wire);

    const c = document.createElement("canvas");
    c.width = 420;
    c.height = 148;
    drawExpansaoCanvas(c, fut.code, fut.sub);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const fMat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.55 });
    disposables.push(t, fMat);

    const sign = new THREE.Mesh(futSignGeo, [frameMat, frameMat, frameMat, frameMat, fMat, fMat]);
    sign.position.set(0, 1.35, 0);
    sign.raycast = () => {};
    futWrap.add(sign);

    group.add(futWrap);
  }

  function updateStates(selectedId: string | null, producingIds: Set<string> = new Set()) {
    for (const item of activeItems) {
      const produzindo = producingIds.has(item.cfg.id);
      const selecionada = selectedId === item.cfg.id;
      if (item.produzindo !== produzindo || item.selecionada !== selecionada) {
        item.produzindo = produzindo;
        item.selecionada = selecionada;
        drawPlacaCorteCanvas(item.canvas, item.cfg.code, item.cfg.numero, {
          produzindo,
          selecionada,
        });
        item.tex.needsUpdate = true;
      }

      const beaconColor = produzindo ? "#10b981" : selecionada ? "#f59e0b" : item.cfg.accent;
      item.beaconMat.color.set(beaconColor);
      item.beaconMat.emissive.set(beaconColor);
      item.beaconMat.emissiveIntensity = produzindo ? 1.0 : selecionada ? 0.85 : 0.4;

      item.ringMat.color.set(selecionada ? "#f59e0b" : produzindo ? "#10b981" : "#38bdf8");
      item.ringMat.opacity = selecionada ? 0.95 : produzindo ? 0.55 : 0.22;
    }
  }

  function update(dt: number, t: number) {
    for (const item of activeItems) {
      // Avança o tecido ráfia nos roletes (mais rápido quando em produção ativa)
      const speed = item.produzindo ? 0.85 : 0.22;
      item.webTex.offset.y = (item.webTex.offset.y - dt * speed) % 1;
      if (item.produzindo) {
        item.beaconMat.emissiveIntensity = 0.85 + 0.35 * Math.sin(t * 4.5);
      }
    }
  }

  function pick(raycaster: THREE.Raycaster): string | null {
    for (const hb of hitboxes) hb.visible = true;
    const hits = raycaster.intersectObjects(pickMeshes, false);
    for (const hb of hitboxes) hb.visible = false;
    if (!hits.length) return null;
    const id = hits[0].object.userData?.corteMachineId;
    return typeof id === "string" ? id : null;
  }

  function dispose() {
    cbBlueprint.dispose();
    for (const d of disposables) {
      d.dispose();
    }
    disposables.length = 0;
  }

  return {
    group,
    machines,
    pick,
    update,
    updateStates,
    dispose,
  };
}
