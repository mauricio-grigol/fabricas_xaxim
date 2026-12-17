"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  CheckCircle2,
  Cpu,
  Factory,
  Layers,
  Maximize2,
  Play,
  ShieldAlert,
  ShieldCheck,
  Tablet,
  Tv,
} from "lucide-react";
import { MachineBaySpec, OpBobinaCortada, OrdemProducao } from "@/types/pcp";
import { SECTOR_BAYS_CATALOG } from "@/lib/pcp/cb-safety-it-catalog";
import { computeClosedLoopMassBalance } from "@/lib/pcp/componente-parser";
import {
  cbPointToBay,
  createMaquinaCbLod1Blueprint,
} from "@/components/terminal/machines-3d/maquina-cb-lod1";
import { cn, formatIsoDatePtBr } from "@/lib/utils";

interface SetorCorte3DProps {
  mode?: "tablet" | "supervisor";
  ops: OrdemProducao[];
  bobinaCuts?: OpBobinaCortada[];
  selectedMachineId: string | null;
  safetyCompletedMap: Record<string, boolean>;
  onSelectMachine: (machineId: string) => void;
  onConfirmMachine: (machineId: string) => void;
  onSkipToOps?: (machineId: string) => void;
  onResetOverview?: () => void;
}

interface Machine3DHandle {
  bay: MachineBaySpec;
  group: THREE.Group;
  ringMat: THREE.MeshBasicMaterial;
  beaconMat: THREE.MeshStandardMaterial;
  webTex: THREE.CanvasTexture;
  spr: THREE.Sprite;
  hitMeshes: THREE.Object3D[];
}

function makeLabelSprite(
  title: string,
  subtitle: string,
  accentHex: string,
  muted = false
): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Fundo card industrial
    ctx.fillStyle = muted ? "rgba(30, 41, 59, 0.84)" : "rgba(255, 255, 255, 0.96)";
    ctx.beginPath();
    ctx.roundRect(8, 8, canvas.width - 16, canvas.height - 16, 22);
    ctx.fill();

    ctx.strokeStyle = muted ? "#475569" : accentHex;
    ctx.lineWidth = 6;
    ctx.stroke();

    // Faixa lateral
    ctx.fillStyle = muted ? "#475569" : accentHex;
    ctx.beginPath();
    ctx.roundRect(14, 14, 18, canvas.height - 28, 10);
    ctx.fill();

    ctx.fillStyle = muted ? "#cbd5e1" : "#020617";
    ctx.font =
      title.length > 10
        ? "900 30px system-ui, -apple-system, sans-serif"
        : "900 40px system-ui, -apple-system, sans-serif";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(title, 48, 48);

    ctx.fillStyle = muted ? "#94a3b8" : "#334155";
    ctx.font = "700 22px system-ui, -apple-system, sans-serif";
    ctx.fillText(subtitle.slice(0, 30), 48, 88);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(125, 42, 1);
  sprite.renderOrder = 8;
  return sprite;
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
      g.fillStyle = "rgba(15,23,42,0.08)";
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

/**
 * Palco 3D do Galpao do Setor de Corte (LOD-1 com Malhas Fundidas):
 * Cada familia de maquina compartilha geometrias estaticas fundidas por material (~10 draw calls por baia),
 * entregando a silhueta real da CB-01 sem sacrificar 60 FPS ao escalar para dezenas de maquinas.
 */
export function SetorCorte3D({
  mode = "tablet",
  ops,
  bobinaCuts,
  selectedMachineId,
  safetyCompletedMap,
  onSelectMachine,
  onConfirmMachine,
  onSkipToOps,
}: SetorCorte3DProps) {
  const canvasBoxRef = useRef<HTMLDivElement | null>(null);
  const selectedRef = useRef<string | null>(selectedMachineId);
  const onSelectRef = useRef(onSelectMachine);
  const [hoverId, setHoverId] = useState<string | null>(null);

  useEffect(() => {
    selectedRef.current = selectedMachineId;
    onSelectRef.current = onSelectMachine;
  }, [selectedMachineId, onSelectMachine]);

  // Calcula metricas ao vivo por maquina (OPs, total, % concluido)
  const metricsByMachine = useMemo(() => {
    const map: Record<
      string,
      {
        totalOps: number;
        finishedOps: number;
        activeOp: OrdemProducao | null;
        totalProg: number;
        totalCut: number;
        pct: number;
      }
    > = {};

    for (const bay of SECTOR_BAYS_CATALOG) {
      if (!bay.isAvailable) continue;
      const mOps = ops
        .filter((o) => o.machineId === bay.id)
        .sort((a, b) => a.ordemSequencial - b.ordemSequencial);
      const activeOp =
        mOps.find((o) => o.statusOp === "em_producao") ||
        null;
      const finishedOps = mOps.filter((o) => o.statusOp === "concluida").length;
      const totalProg = mOps.reduce((s, o) => s + o.quantidadeProgramada, 0);
      const totalCut = mOps.reduce((s, o) => s + o.quantidadeCortada, 0);
      const pct = totalProg > 0 ? Math.min(100, (totalCut / totalProg) * 100) : 0;
      map[bay.id] = {
        totalOps: mOps.length,
        finishedOps,
        activeOp,
        totalProg,
        totalCut,
        pct,
      };
    }
    return map;
  }, [ops]);

  useEffect(() => {
    const container = canvasBoxRef.current;
    if (!container) return;

    let width = container.clientWidth || 800;
    let height = container.clientHeight || 450;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    container.appendChild(renderer.domElement);

    const cena = new THREE.Scene();
    cena.background = new THREE.Color("#141b22");
    cena.fog = new THREE.Fog("#141b22", 1200, 3400);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    pmrem.dispose();
    cena.environment = envTarget.texture;
    cena.environmentIntensity = 0.55;

    const camera = new THREE.PerspectiveCamera(40, width / height, 5, 5000);

    cena.add(new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.95));
    const dirLight = new THREE.DirectionalLight(0xffffff, 2.0);
    dirLight.position.set(-420, 680, 520);
    dirLight.target.position.set(0, 0, 0);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    Object.assign(dirLight.shadow.camera, {
      left: -650,
      right: 650,
      top: 550,
      bottom: -550,
      near: 20,
      far: 2200,
    });
    cena.add(dirLight, dirLight.target);

    // Piso do galpao
    const floorGeo = new THREE.PlaneGeometry(3600, 2600);
    const floorMat = new THREE.MeshStandardMaterial({
      color: "#1e2730",
      roughness: 0.9,
      metalness: 0.1,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    cena.add(floor);

    // Linhas de grade sutis + corredor amarelo industrial
    const laneMat = new THREE.MeshStandardMaterial({
      color: "#eab308",
      roughness: 0.55,
      metalness: 0.1,
    });
    const corridorGeo = new THREE.BoxGeometry(920, 0.6, 3);
    const laneTop = new THREE.Mesh(corridorGeo, laneMat);
    laneTop.position.set(0, 0.3, -15);
    const laneBot = new THREE.Mesh(corridorGeo, laneMat);
    laneBot.position.set(0, 0.3, 45);
    cena.add(laneTop, laneBot);

    // Geometrias COMPARTILHADAS na GPU + Blueprint LOD-1 fundido da familia CB
    const cbBlueprint = createMaquinaCbLod1Blueprint();
    const sharedGeo = {
      basePlate: new THREE.BoxGeometry(148, 3, 258),
      ring: new THREE.TorusGeometry(132, 3.0, 8, 56),
      futurePad: new THREE.BoxGeometry(200, 1.5, 190),
    };

    const sharedMat = {
      padBase: new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.82, metalness: 0.2 }),
      futurePad: new THREE.MeshStandardMaterial({
        color: "#1e293b",
        roughness: 0.85,
        transparent: true,
        opacity: 0.72,
      }),
    };

    const handles: Machine3DHandle[] = [];
    const clickableObjects: THREE.Object3D[] = [];
    const disposableExtras: Array<{ dispose: () => void }> = [];

    for (const bay of SECTOR_BAYS_CATALOG) {
      if (!bay.isAvailable) {
        // Baia demarcada para expansao futura sem custo de draw calls
        const futGroup = new THREE.Group();
        futGroup.position.set(bay.position[0], 0, bay.position[2]);
        const pad = new THREE.Mesh(sharedGeo.futurePad, sharedMat.futurePad);
        pad.position.y = 0.8;
        futGroup.add(pad);

        const edgesGeo = new THREE.EdgesGeometry(sharedGeo.futurePad);
        const edgesMat = new THREE.LineBasicMaterial({ color: "#475569" });
        const wire = new THREE.LineSegments(edgesGeo, edgesMat);
        wire.position.y = 1.6;
        futGroup.add(wire);
        disposableExtras.push(edgesGeo, edgesMat);

        const spr = makeLabelSprite(bay.code, "Expansão Futura", "#64748b", true);
        spr.position.set(0, 48, 0);
        spr.scale.set(110, 36, 1);
        futGroup.add(spr);
        disposableExtras.push(spr.material, ...(spr.material.map ? [spr.material.map] : []));

        cena.add(futGroup);
        continue;
      }

      // Maquina CB ativa (LOD-1 fiel a MaquinaCB3D com malhas fundidas por material)
      const g = new THREE.Group();
      g.position.set(bay.position[0], 0, bay.position[2]);
      g.userData = { machineId: bay.id };

      const base = new THREE.Mesh(sharedGeo.basePlate, sharedMat.padBase);
      base.position.y = 1.5;
      base.receiveShadow = true;
      g.add(base);

      const blueMesh = new THREE.Mesh(cbBlueprint.geometries.blueSteel, cbBlueprint.materials.blueSteel);
      blueMesh.castShadow = true;
      blueMesh.receiveShadow = true;

      const yellowMesh = new THREE.Mesh(cbBlueprint.geometries.yellowSafety, cbBlueprint.materials.yellowSafety);
      yellowMesh.castShadow = true;

      const chromeMesh = new THREE.Mesh(cbBlueprint.geometries.chromeSteel, cbBlueprint.materials.chromeSteel);

      const panelMesh = new THREE.Mesh(cbBlueprint.geometries.panelWhite, cbBlueprint.materials.panelWhite);
      panelMesh.castShadow = true;
      panelMesh.receiveShadow = true;

      const detailMesh = new THREE.Mesh(cbBlueprint.geometries.detailColored, cbBlueprint.materials.detailColored);

      const craftMesh = new THREE.Mesh(cbBlueprint.geometries.rafiaCraft, cbBlueprint.materials.rafiaCraft);
      craftMesh.castShadow = true;

      g.add(blueMesh, yellowMesh, chromeMesh, panelMesh, detailMesh, craftMesh);

      // Tecido rafia contínuo animado seguindo o caminho real pelos roletes
      const webTex = makeFabricTexture();
      const webMat = new THREE.MeshStandardMaterial({
        map: webTex,
        roughness: 0.72,
        side: THREE.DoubleSide,
      });
      const web = new THREE.Mesh(cbBlueprint.geometries.fabricRibbon, webMat);
      g.add(web);
      disposableExtras.push(webTex, webMat);

      // Sinalizador luminoso andon no topo do portico empilhador
      const beaconMat = new THREE.MeshStandardMaterial({
        color: bay.accentHex,
        emissive: new THREE.Color(bay.accentHex),
        emissiveIntensity: 0.4,
      });
      const beacon = new THREE.Mesh(cbBlueprint.geometries.beacon, beaconMat);
      const [bx, by, bz] = cbPointToBay(660, 276, 0);
      beacon.position.set(bx, by + 5.5, bz);
      g.add(beacon);
      disposableExtras.push(beaconMat);

      // Anel luminoso de destaque no chao
      const ringMat = new THREE.MeshBasicMaterial({
        color: "#38bdf8",
        transparent: true,
        opacity: 0.18,
      });
      const ring = new THREE.Mesh(sharedGeo.ring, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(0, 3.6, 0);
      g.add(ring);
      disposableExtras.push(ringMat);

      // Totem flutuante
      const spr = makeLabelSprite(bay.code, `${bay.sheetName} · Toque para abrir`, bay.accentHex);
      spr.position.set(0, 128, 0);
      spr.userData = { machineId: bay.id };
      g.add(spr);
      disposableExtras.push(spr.material, ...(spr.material.map ? [spr.material.map] : []));

      const hitMeshes = [base, blueMesh, yellowMesh, panelMesh, craftMesh, spr];
      hitMeshes.forEach((m) => {
        m.userData = { machineId: bay.id };
        clickableObjects.push(m);
      });

      cena.add(g);
      handles.push({
        bay,
        group: g,
        ringMat,
        beaconMat,
        webTex,
        spr,
        hitMeshes,
      });
    }

    // Raycaster para toque/clique direto nas maquinas 3D
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const pickMachine = (clientX: number, clientY: number): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableObjects, true);
      if (hits.length > 0) {
        const id = hits[0].object.userData?.machineId;
        if (typeof id === "string") return id;
      }
      return null;
    };

    const handleClick = (e: MouseEvent) => {
      const id = pickMachine(e.clientX, e.clientY);
      if (id) {
        onSelectRef.current(id);
      }
    };

    const handleMove = (e: MouseEvent) => {
      const id = pickMachine(e.clientX, e.clientY);
      renderer.domElement.style.cursor = id ? "pointer" : "default";
      setHoverId(id);
    };

    renderer.domElement.addEventListener("click", handleClick);
    renderer.domElement.addEventListener("mousemove", handleMove);

    // Camera suave com voo automatico ao destacar maquina selecionada
    const camPos = new THREE.Vector3(-420, 420, 560);
    const camTarget = new THREE.Vector3(0, 45, 0);
    const desiredPos = new THREE.Vector3();
    const desiredTarget = new THREE.Vector3();

    const adjustSize = () => {
      width = container.clientWidth || 800;
      height = container.clientHeight || 450;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    adjustSize();
    const ro = new ResizeObserver(adjustSize);
    ro.observe(container);

    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      const activeId = selectedRef.current;

      // Atualiza animacao das 3 maquinas
      for (const h of handles) {
        const isSel = h.bay.id === activeId;
        h.webTex.offset.x = (h.webTex.offset.x - dt * 0.65) % 1;
        h.ringMat.opacity = isSel
          ? 0.65 + 0.3 * Math.sin(elapsed * 5)
          : activeId
          ? 0.08
          : 0.22;
        h.ringMat.color.setScalar(1);
        if (isSel) {
          h.beaconMat.emissiveIntensity = 1.6 + 0.6 * Math.sin(elapsed * 6);
          h.spr.scale.set(76, 25, 1);
          h.spr.position.y = 104;
        } else {
          h.beaconMat.emissiveIntensity = 0.35;
          h.spr.scale.set(125, 42, 1);
          h.spr.position.y = 128;
        }
      }

      // Define alvo de camera (Visao Geral do Galpao ou Zoom na Maquina Selecionada)
      const selBay = handles.find((h) => h.bay.id === activeId)?.bay;
      if (selBay) {
        desiredTarget.set(selBay.position[0], 42, selBay.position[2] + 6);
        desiredPos.set(
          selBay.position[0] - 205,
          148,
          selBay.position[2] + 250
        );
      } else {
        const aspect = width / Math.max(1, height);
        const pull = Math.max(1, 1.5 / aspect);
        desiredTarget.set(10, 35, 0);
        desiredPos.set(-340 * pull, 385 * pull, 535 * pull);
      }

      const factor = 1 - Math.exp(-dt * 4.2);
      camPos.lerp(desiredPos, factor);
      camTarget.lerp(desiredTarget, factor);
      camera.position.copy(camPos);
      camera.lookAt(camTarget);

      renderer.render(cena, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener("click", handleClick);
      renderer.domElement.removeEventListener("mousemove", handleMove);

      cbBlueprint.dispose();
      Object.values(sharedGeo).forEach((g) => g.dispose());
      Object.values(sharedMat).forEach((m) => m.dispose());
      floorGeo.dispose();
      floorMat.dispose();
      corridorGeo.dispose();
      laneMat.dispose();
      disposableExtras.forEach((d) => d.dispose());
      envTarget.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, []);

  const selectedBay = SECTOR_BAYS_CATALOG.find(
    (b) => b.id === selectedMachineId && b.isAvailable
  );
  const selectedMetrics = selectedBay ? metricsByMachine[selectedBay.id] : null;
  const isSafetyDone = selectedBay ? Boolean(safetyCompletedMap[selectedBay.id]) : false;
  const selectedMachineMass = useMemo(() => {
    if (!selectedBay || !bobinaCuts || bobinaCuts.length === 0) return null;
    const mOps = ops.filter((o) => o.machineId === selectedBay.id);
    const mCuts = bobinaCuts.filter((c) => c.machineId === selectedBay.id);
    const palKg = mOps.reduce(
      (s, o) => s + (o.pesoRealPaletesKg && o.pesoRealPaletesKg > 0 ? o.pesoRealPaletesKg : 0),
      0
    );
    return computeClosedLoopMassBalance({
      cuts: mCuts,
      pesoRealPaletesKg: palKg > 0 ? palKg : null,
    });
  }, [selectedBay, bobinaCuts, ops]);

  return (
    <div className="relative flex-1 min-h-0 flex flex-col gap-2">
      {/* Canvas 3D do Setor */}
      <div className="relative flex-1 min-h-0 rounded-2xl overflow-hidden bg-[#141b22] border-2 border-slate-800 shadow-inner">
        <div ref={canvasBoxRef} className="w-full h-full" />

        {/* HUD Superior Esquerdo: Identificação do Mapa 3D & Escalabilidade */}
        <div className="absolute top-3 left-3 right-3 flex flex-wrap items-start justify-between gap-2 pointer-events-none">
          <div className="bg-slate-950/85 backdrop-blur-md border border-slate-700/80 rounded-2xl px-3.5 py-2.5 text-white shadow-xl pointer-events-auto max-w-md">
            <div className="flex items-center gap-2">
              <Factory className="w-4 h-4 text-sky-400 shrink-0" />
              <span className="font-heading font-black text-xs sm:text-sm tracking-tight">
                Mapa 3D do Setor de Corte Big-Bag
              </span>
              <span className="px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/40 text-[9px] font-mono font-black text-sky-300 uppercase">
                LOD-1 Fundido 60 FPS
              </span>
            </div>
            <p className="text-[11px] text-slate-300 font-medium mt-1 leading-snug">
              Toque em <strong className="text-white">CB-01, CB-02 ou CB-03</strong> no galpão 3D ou abaixo para destacar a máquina e iniciar o turno.
            </p>
          </div>

          {selectedBay && (
            <button
              type="button"
              onClick={() => onSelectMachine("")}
              className="pointer-events-auto glossy-pill glossy-pill-white px-3 py-1.5 text-xs font-black text-slate-900 gap-1.5 shadow-lg cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5 text-sky-700" />
              <span>Visão Geral do Galpão</span>
            </button>
          )}
        </div>

        {/* Cartao Flutuante da Maquina Selecionada / Destacada em 3D */}
        {selectedBay && selectedMetrics && (
          <div className="absolute bottom-3 left-3 right-3 sm:left-auto sm:right-3 sm:w-[420px] bg-white/95 backdrop-blur-md border-2 border-sky-400 rounded-2xl p-3.5 sm:p-4 shadow-2xl animate-in fade-in slide-in-from-bottom-3 duration-200">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl glossy-pill-blue text-white flex items-center justify-center font-mono font-black text-xs shrink-0">
                  {selectedBay.code}
                </div>
                <div>
                  <h3 className="font-heading font-black text-sm sm:text-base text-slate-950 leading-none">
                    {selectedBay.label}
                  </h3>
                  <span className="text-[10px] font-bold text-slate-600 block mt-0.5">
                    Aba PCP: <strong className="text-slate-900">{selectedBay.sheetName}</strong> •{" "}
                    {selectedMetrics.totalOps} OPs na fila ({selectedMetrics.finishedOps} concluídas)
                  </span>
                </div>
              </div>

              <span
                className={cn(
                  "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black border",
                  mode === "supervisor"
                    ? "bg-sky-50 text-sky-900 border-sky-300"
                    : isSafetyDone
                    ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                    : "bg-amber-50 text-amber-800 border-amber-300"
                )}
              >
                {mode === "supervisor" ? (
                  <span>
                    {selectedMetrics.activeOp ? "EM PRODUÇÃO" : "AGUARDANDO"}
                  </span>
                ) : isSafetyDone ? (
                  <>
                    <ShieldCheck className="w-3 h-3 text-emerald-600" />
                    <span>Segurança OK</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-3 h-3 text-amber-600" />
                    <span>Treinamento Obrigatório</span>
                  </>
                )}
              </span>
            </div>

            {/* Info da OP Ativa + % Ao Vivo */}
            <div className="py-2.5 space-y-1.5">
              {selectedMetrics.activeOp ? (
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-black gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-mono text-sky-800 truncate">
                        OP {selectedMetrics.activeOp.numeroOp}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-900 font-mono text-[9px] shrink-0">
                        {formatIsoDatePtBr(selectedMetrics.activeOp.dataProgramacao, true)}
                      </span>
                    </div>
                    <span className="text-slate-900 shrink-0">
                      {selectedMetrics.activeOp.quantidadeCortada.toLocaleString("pt-BR")} /{" "}
                      {selectedMetrics.activeOp.quantidadeProgramada.toLocaleString("pt-BR")} pçs
                    </span>
                  </div>
                  <div className="text-[10px] font-bold text-slate-600 truncate">
                    Cliente: {selectedMetrics.activeOp.cliente || "—"} •{" "}
                    {selectedMetrics.activeOp.comprimentoCm && selectedMetrics.activeOp.larguraCm
                      ? `${selectedMetrics.activeOp.larguraCm}x${selectedMetrics.activeOp.comprimentoCm} cm`
                      : selectedMetrics.activeOp.componenteRaw}
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden mt-1">
                    <div
                      className="h-full bg-sky-600 transition-all"
                      style={{
                        width: `${Math.min(
                          100,
                          (selectedMetrics.activeOp.quantidadeCortada /
                            Math.max(1, selectedMetrics.activeOp.quantidadeProgramada)) *
                            100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              ) : (
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-600">
                  {selectedMetrics.totalOps === 0
                    ? "Nenhuma OP carregada pelo PCP para esta máquina ainda."
                    : selectedMetrics.finishedOps === selectedMetrics.totalOps
                    ? "Todas as OPs programadas desta máquina foram finalizadas."
                    : `Aguardando operador iniciar uma das ${selectedMetrics.totalOps - selectedMetrics.finishedOps} OPs da fila.`}
                </div>
              )}

              {mode === "supervisor" && selectedMachineMass && selectedMachineMass.temDwConsumido && (
                <div className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[10.5px] font-mono font-bold flex items-center justify-between gap-2">
                  <span>Líq. DW: {selectedMachineMass.pesoLiquidoBobinasKg.toFixed(1)} kg</span>
                  {selectedMachineMass.erroFinalPct !== null && (
                    <span
                      className={cn(
                        "font-black",
                        Math.abs(selectedMachineMass.erroFinalPct) <= 5
                          ? "text-emerald-400"
                          : "text-rose-400"
                      )}
                    >
                      Erro: {selectedMachineMass.erroFinalPct >= 0 ? "+" : ""}
                      {selectedMachineMass.erroFinalPct.toFixed(1)}%
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Botoes de Acao */}
            <div className="flex items-center gap-2 pt-0.5">
              {mode === "supervisor" ? (
                <>
                  <Link
                    href="/terminal"
                    className="flex-1 glossy-pill glossy-pill-blue py-2.5 px-4 text-xs font-black text-white gap-1.5 shadow-md"
                  >
                    <Tablet className="w-4 h-4" />
                    <span>Abrir Modo Tablet</span>
                  </Link>
                  <Link
                    href="/tv"
                    className="glossy-pill glossy-pill-white py-2.5 px-3 text-xs font-black text-slate-900 border border-slate-300 gap-1"
                  >
                    <Tv className="w-3.5 h-3.5 text-purple-700" />
                    <span>TV</span>
                  </Link>
                </>
              ) : isSafetyDone && onSkipToOps ? (
                <>
                  <button
                    type="button"
                    onClick={() => onSkipToOps(selectedBay.id)}
                    className="flex-1 glossy-pill glossy-pill-blue py-2.5 px-4 text-xs sm:text-sm font-black text-white gap-1.5 shadow-md cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                    <span>Ir para Seleção de OP</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onConfirmMachine(selectedBay.id)}
                    className="glossy-pill glossy-pill-white py-2.5 px-3 text-xs font-black text-slate-800 border border-slate-300 gap-1 cursor-pointer"
                    title="Assistir novamente ao treinamento 3D de segurança"
                  >
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                    <span>Rever Seg.</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => onConfirmMachine(selectedBay.id)}
                  className="w-full glossy-pill glossy-pill-amber py-3 px-4 text-xs sm:text-sm font-black text-slate-950 gap-2 shadow-md cursor-pointer"
                >
                  <ShieldAlert className="w-4 h-4 stroke-[2.5]" />
                  <span>Iniciar Treinamento de Segurança 3D ({selectedBay.code})</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Barra Tátil Inferior de Acesso Rápido às Máquinas do Setor */}
      <div className="chrome-card bg-white p-2 border border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          {SECTOR_BAYS_CATALOG.filter((b) => b.isAvailable).map((bay) => {
            const m = metricsByMachine[bay.id];
            const isSel = selectedMachineId === bay.id;
            const isHov = hoverId === bay.id;
            const done = Boolean(safetyCompletedMap[bay.id]);

            return (
              <button
                key={bay.id}
                type="button"
                onClick={() => onSelectMachine(bay.id)}
                className={cn(
                  "flex items-center gap-2 px-3 py-1.5 rounded-xl border-2 transition-all cursor-pointer",
                  isSel
                    ? "bg-sky-50 border-sky-600 text-slate-950 shadow-sm ring-1 ring-sky-400/50"
                    : isHov
                    ? "bg-slate-50 border-slate-400 text-slate-950"
                    : "bg-white border-slate-200 text-slate-800 hover:border-slate-300"
                )}
              >
                <Cpu className={cn("w-4 h-4", isSel ? "text-sky-600" : "text-slate-500")} />
                <div className="text-left">
                  <div className="font-heading font-black text-xs leading-none flex items-center gap-1.5">
                    <span>{bay.code}</span>
                    {done && <CheckCircle2 className="w-3 h-3 text-emerald-600" />}
                  </div>
                  <div className="text-[10px] font-mono font-bold text-slate-500 mt-0.5">
                    {m.totalOps} OPs • {m.pct.toFixed(0)}%
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="hidden lg:flex items-center gap-1.5 text-[11px] font-bold text-slate-500 px-2">
          <Layers className="w-3.5 h-3.5 text-slate-400" />
          <span>Baias futuras em stand-by: MAQ 06–15, Carrossel 01–04, Flap/CV</span>
        </div>
      </div>
    </div>
  );
}
