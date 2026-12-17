"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  BarChart3,
  CheckCircle2,
  Cpu,
  Factory,
  Layers,
  Maximize2,
  ShieldAlert,
  Tablet,
  Tv,
} from "lucide-react";
import { WasteRecord } from "@/types/waste";
import { DwBobinaTearRecord } from "@/types/dw";
import { cn, normalizeManualBobinaInput } from "@/lib/utils";

interface TearBaySummary {
  id: string;
  tearLabel: string;
  totalFalhas: number;
  falhasTecelagem: number;
  falhasCorte: number;
  emendas: number;
  bobinasCount: number;
  latestBobina: string | null;
  position: [number, number, number];
}

interface TearHandle {
  bay: TearBaySummary;
  group: THREE.Group;
  ringMat: THREE.MeshBasicMaterial;
  beaconMat: THREE.MeshStandardMaterial;
  spoolMesh: THREE.Mesh;
  hitMeshes: THREE.Object3D[];
}

interface SetorTecelagem3DProps {
  records: WasteRecord[];
  dwMap: Map<string, DwBobinaTearRecord>;
  onOpenDashboard: () => void;
}

const BAY_SLOTS: Array<[number, number, number]> = [
  [-210, 0, -90],
  [0, 0, -90],
  [210, 0, -90],
  [-210, 0, 105],
  [0, 0, 105],
  [210, 0, 105],
];

function createTearLabelSprite(
  title: string,
  subtitle: string,
  accentHex: string
): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 360;
  canvas.height = 118;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
    ctx.beginPath();
    ctx.roundRect(8, 8, canvas.width - 16, canvas.height - 16, 20);
    ctx.fill();

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.roundRect(14, 14, 16, canvas.height - 28, 8);
    ctx.fill();

    ctx.fillStyle = "#020617";
    ctx.font = "900 34px system-ui, -apple-system, sans-serif";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(title.slice(0, 16), 44, 44);

    ctx.fillStyle = "#334155";
    ctx.font = "700 21px system-ui, -apple-system, sans-serif";
    ctx.fillText(subtitle.slice(0, 28), 44, 82);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(115, 38, 1);
  sprite.renderOrder = 8;
  return sprite;
}

export function SetorTecelagem3D({
  records,
  dwMap,
  onOpenDashboard,
}: SetorTecelagem3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [selectedTearId, setSelectedTearId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const selectedRef = useRef<string | null>(null);

  const bays = useMemo<TearBaySummary[]>(() => {
    const byTear = new Map<
      string,
      {
        tearLabel: string;
        totalFalhas: number;
        falhasTecelagem: number;
        falhasCorte: number;
        emendas: number;
        bobinas: Set<string>;
        latestBobina: string | null;
      }
    >();

    for (const r of records) {
      const clean = r.bobinaNumero?.trim() || "";
      const norm = clean ? normalizeManualBobinaInput(clean).normalized : "";
      const dw = (clean && dwMap.get(clean)) || (norm ? dwMap.get(norm) : undefined);
      const tearLabel = dw?.codigoTear || "Tear Geral";

      let cur = byTear.get(tearLabel);
      if (!cur) {
        cur = {
          tearLabel,
          totalFalhas: 0,
          falhasTecelagem: 0,
          falhasCorte: 0,
          emendas: 0,
          bobinas: new Set<string>(),
          latestBobina: clean || null,
        };
        byTear.set(tearLabel, cur);
      }
      cur.totalFalhas += r.quantity;
      if (r.wasteType === "falha_tecelagem") cur.falhasTecelagem += r.quantity;
      if (r.wasteType === "falha_corte") cur.falhasCorte += r.quantity;
      if (r.wasteType === "emenda") cur.emendas += r.quantity;
      if (clean) cur.bobinas.add(clean);
    }

    const sorted = [...byTear.values()]
      .sort((a, b) => b.totalFalhas - a.totalFalhas)
      .slice(0, BAY_SLOTS.length);

    if (sorted.length < BAY_SLOTS.length) {
      const usedNames = new Set(sorted.map((s) => s.tearLabel));
      let idx = 1;
      while (sorted.length < BAY_SLOTS.length) {
        const candidate = `Tear ${String(idx).padStart(2, "0")}`;
        idx += 1;
        if (!usedNames.has(candidate)) {
          usedNames.add(candidate);
          sorted.push({
            tearLabel: candidate,
            totalFalhas: 0,
            falhasTecelagem: 0,
            falhasCorte: 0,
            emendas: 0,
            bobinas: new Set<string>(),
            latestBobina: null,
          });
        }
      }
    }

    return sorted.map((item, i) => ({
      id: `tear-${i}`,
      tearLabel: item.tearLabel,
      totalFalhas: item.totalFalhas,
      falhasTecelagem: item.falhasTecelagem,
      falhasCorte: item.falhasCorte,
      emendas: item.emendas,
      bobinasCount: item.bobinas.size,
      latestBobina: item.latestBobina,
      position: BAY_SLOTS[i],
    }));
  }, [records, dwMap]);

  const baysRef = useRef<TearBaySummary[]>(bays);
  useEffect(() => {
    baysRef.current = bays;
    selectedRef.current = selectedTearId;
  }, [bays, selectedTearId]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let width = container.clientWidth || 900;
    let height = container.clientHeight || 520;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const cena = new THREE.Scene();
    cena.background = new THREE.Color("#141b22");
    cena.fog = new THREE.Fog("#141b22", 750, 1750);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    cena.environment = envTarget.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 5, 2500);
    cena.add(new THREE.HemisphereLight("#ffffff", "#334155", 1.1));
    const dirLight = new THREE.DirectionalLight("#fffbeb", 1.3);
    dirLight.position.set(220, 420, 260);
    cena.add(dirLight);

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(x: T): T => {
      disposables.push(x);
      return x;
    };

    // Piso epoxi do galpao de Tecelagem
    const floorGeo = track(new THREE.PlaneGeometry(1100, 660));
    const floorMat = track(
      new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.85, metalness: 0.08 })
    );
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    cena.add(floor);

    const aisleGeo = track(new THREE.BoxGeometry(740, 0.8, 44));
    const aisleMat = track(
      new THREE.MeshStandardMaterial({ color: "#eab308", roughness: 0.6, metalness: 0.1 })
    );
    const aisle = new THREE.Mesh(aisleGeo, aisleMat);
    aisle.position.set(0, 0.4, 8);
    cena.add(aisle);

    // Geometrias compartilhadas para teares circulares Big Bag (LOD-1 ultra leve)
    const baseGeo = track(new THREE.CylinderGeometry(36, 40, 14, 16));
    const cageGeo = track(new THREE.CylinderGeometry(24, 28, 54, 12));
    const ringTopGeo = track(new THREE.CylinderGeometry(34, 34, 7, 16));
    const creelGeo = track(new THREE.BoxGeometry(92, 32, 76));
    const spoolGeo = track(new THREE.CylinderGeometry(16, 16, 26, 14));
    const beaconGeo = track(new THREE.CylinderGeometry(4, 4, 10, 10));
    const selRingGeo = track(new THREE.RingGeometry(48, 56, 28));
    selRingGeo.rotateX(-Math.PI / 2);

    const frameBlueMat = track(
      new THREE.MeshStandardMaterial({ color: "#0369a1", roughness: 0.35, metalness: 0.55 })
    );
    const chromeMat = track(
      new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.25, metalness: 0.8 })
    );
    const creelMat = track(
      new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.55, metalness: 0.35 })
    );
    const fabricRollMat = track(
      new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.7, metalness: 0.05 })
    );

    const handles: TearHandle[] = [];

    for (const bay of baysRef.current) {
      const group = new THREE.Group();
      group.position.set(...bay.position);

      const accentHex =
        bay.totalFalhas >= 10 ? "#e11d48" : bay.totalFalhas > 0 ? "#d97706" : "#0284c7";

      const ringMat = track(
        new THREE.MeshBasicMaterial({
          color: accentHex,
          transparent: true,
          opacity: 0.35,
          side: THREE.DoubleSide,
        })
      );
      const ring = new THREE.Mesh(selRingGeo, ringMat);
      ring.position.y = 0.8;
      group.add(ring);

      // Gantries / cantra de urdume ao fundo do tear
      const creel = new THREE.Mesh(creelGeo, creelMat);
      creel.position.set(0, 16, -24);
      group.add(creel);

      const base = new THREE.Mesh(baseGeo, frameBlueMat);
      base.position.set(0, 7, 12);
      group.add(base);

      const cage = new THREE.Mesh(cageGeo, chromeMat);
      cage.position.set(0, 38, 12);
      group.add(cage);

      const topRing = new THREE.Mesh(ringTopGeo, frameBlueMat);
      topRing.position.set(0, 68, 12);
      group.add(topRing);

      const spoolMesh = new THREE.Mesh(spoolGeo, fabricRollMat);
      spoolMesh.rotation.z = Math.PI / 2;
      spoolMesh.position.set(0, 84, 12);
      group.add(spoolMesh);

      const beaconMat = track(
        new THREE.MeshStandardMaterial({
          color: accentHex,
          emissive: new THREE.Color(accentHex),
          emissiveIntensity: 0.4,
          roughness: 0.2,
        })
      );
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.set(34, 72, 12);
      group.add(beacon);

      const labelSub =
        bay.totalFalhas > 0
          ? `${bay.totalFalhas} def. • ${bay.bobinasCount} bob.`
          : "Em operação normal";
      const spr = createTearLabelSprite(bay.tearLabel, labelSub, accentHex);
      spr.position.set(0, 118, 12);
      group.add(spr);
      if (spr.material.map) disposables.push(spr.material.map);
      disposables.push(spr.material);

      cena.add(group);
      handles.push({
        bay,
        group,
        ringMat,
        beaconMat,
        spoolMesh,
        hitMeshes: [base, cage, topRing, spoolMesh, creel, spr],
      });
    }

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const pickTear = (clientX: number, clientY: number): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const targets = handles.flatMap((h) => h.hitMeshes);
      const hits = raycaster.intersectObjects(targets, false);
      if (hits.length === 0) return null;
      const obj = hits[0].object;
      const found = handles.find((h) => h.hitMeshes.includes(obj));
      return found ? found.bay.id : null;
    };

    const handleClick = (e: MouseEvent) => {
      const id = pickTear(e.clientX, e.clientY);
      setSelectedTearId(id);
    };
    const handleMove = (e: MouseEvent) => {
      const id = pickTear(e.clientX, e.clientY);
      setHoverId(id);
      renderer.domElement.style.cursor = id ? "pointer" : "default";
    };

    renderer.domElement.addEventListener("click", handleClick);
    renderer.domElement.addEventListener("mousemove", handleMove);

    const adjustSize = () => {
      width = container.clientWidth || 900;
      height = container.clientHeight || 520;
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
    };
    adjustSize();
    const ro = new ResizeObserver(adjustSize);
    ro.observe(container);

    const camPos = new THREE.Vector3(-320, 390, 510);
    const camTarget = new THREE.Vector3(0, 35, 0);
    const desiredPos = new THREE.Vector3();
    const desiredTarget = new THREE.Vector3();
    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      const selId = selectedRef.current;

      for (const h of handles) {
        h.spoolMesh.rotation.x += dt * 0.9;
        const isSel = h.bay.id === selId;
        h.ringMat.opacity = isSel ? 0.8 + 0.2 * Math.sin(elapsed * 5) : 0.3;
        h.beaconMat.emissiveIntensity = isSel ? 1.5 : 0.4;
      }

      const selBay = handles.find((h) => h.bay.id === selId)?.bay;
      if (selBay) {
        desiredTarget.set(selBay.position[0], 45, selBay.position[2]);
        desiredPos.set(selBay.position[0] - 165, 165, selBay.position[2] + 225);
      } else {
        const aspect = width / Math.max(1, height);
        const pull = Math.max(1, 1.55 / aspect);
        desiredTarget.set(0, 30, 5);
        desiredPos.set(-300 * pull, 360 * pull, 500 * pull);
      }

      const f = 1 - Math.exp(-dt * 4.2);
      camPos.lerp(desiredPos, f);
      camTarget.lerp(desiredTarget, f);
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
      disposables.forEach((d) => d.dispose());
      envTarget.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [bays]);

  const selectedBay = bays.find((b) => b.id === selectedTearId) || null;

  return (
    <div className="space-y-3">
      <div className="relative h-[480px] sm:h-[540px] rounded-2xl overflow-hidden bg-[#141b22] border-2 border-slate-800 shadow-lg">
        <div ref={containerRef} className="w-full h-full" />

        {/* HUD Superior */}
        <div className="absolute top-3 left-3 right-3 flex flex-wrap items-start justify-between gap-2 pointer-events-none">
          <div className="bg-slate-950/85 backdrop-blur-md border border-slate-700/80 rounded-2xl px-3.5 py-2.5 text-white shadow-xl pointer-events-auto max-w-md">
            <div className="flex items-center gap-2">
              <Factory className="w-4 h-4 text-sky-400 shrink-0" />
              <span className="font-heading font-black text-xs sm:text-sm">
                Galpão 3D — Tecelagem Big Bag (Fábrica 1)
              </span>
              <span className="px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/40 text-[9px] font-mono font-black text-sky-300 uppercase">
                LOD-1 60 FPS
              </span>
            </div>
            <p className="text-[11px] text-slate-300 font-medium mt-1">
              Clique em qualquer tear circular para inspecionar bobinas e defeitos rastreados pelo DW.
            </p>
          </div>

          {selectedBay && (
            <button
              type="button"
              onClick={() => setSelectedTearId(null)}
              className="pointer-events-auto glossy-pill glossy-pill-white px-3 py-1.5 text-xs font-black text-slate-900 gap-1.5 shadow-lg cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5 text-sky-700" />
              <span>Visão Geral do Galpão</span>
            </button>
          )}
        </div>

        {/* Cartao Flutuante do Tear Selecionado */}
        {selectedBay && (
          <div className="absolute bottom-3 left-3 right-3 sm:left-auto sm:right-3 sm:w-[400px] bg-white/95 backdrop-blur-md border-2 border-sky-400 rounded-2xl p-4 shadow-2xl space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
              <div>
                <h3 className="font-heading font-black text-base text-slate-950">
                  {selectedBay.tearLabel}
                </h3>
                <span className="text-[11px] font-bold text-slate-600">
                  {selectedBay.bobinasCount} bobina(s) vinculadas no histórico
                </span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-sky-100 border border-sky-300 text-sky-900 font-mono font-black text-xs">
                {selectedBay.totalFalhas} def.
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center font-mono text-xs">
              <div className="p-2 rounded-xl bg-rose-50 border border-rose-200">
                <span className="block text-[9.5px] font-black text-rose-700">FT</span>
                <strong className="text-base text-rose-950">{selectedBay.falhasTecelagem}</strong>
              </div>
              <div className="p-2 rounded-xl bg-amber-50 border border-amber-200">
                <span className="block text-[9.5px] font-black text-amber-700">FC</span>
                <strong className="text-base text-amber-950">{selectedBay.falhasCorte}</strong>
              </div>
              <div className="p-2 rounded-xl bg-sky-50 border border-sky-200">
                <span className="block text-[9.5px] font-black text-sky-700">EM</span>
                <strong className="text-base text-sky-950">{selectedBay.emendas}</strong>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenDashboard}
                className="flex-1 glossy-pill glossy-pill-blue py-2 px-3 text-xs font-black text-white gap-1.5 cursor-pointer"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Ver no Dashboard</span>
              </button>
              <Link
                href="/terminal"
                className="glossy-pill glossy-pill-white py-2 px-3 text-xs font-black text-slate-900 border border-slate-300 gap-1"
              >
                <Tablet className="w-3.5 h-3.5 text-sky-700" />
                <span>Tablet</span>
              </Link>
              <Link
                href="/tv?setor=tecelagem"
                className="glossy-pill glossy-pill-white py-2 px-3 text-xs font-black text-slate-900 border border-slate-300 gap-1"
              >
                <Tv className="w-3.5 h-3.5 text-purple-700" />
                <span>TV</span>
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Barra Inferior de Acesso Rapido aos Teares */}
      <div className="chrome-card bg-white p-2 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          {bays.map((b) => {
            const isSel = selectedTearId === b.id;
            const isHov = hoverId === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setSelectedTearId(isSel ? null : b.id)}
                className={cn(
                  "flex items-center gap-2 px-3 py-1.5 rounded-xl border-2 transition-all cursor-pointer",
                  isSel
                    ? "bg-sky-50 border-sky-600 text-slate-950"
                    : isHov
                    ? "bg-slate-50 border-slate-400 text-slate-950"
                    : "bg-white border-slate-200 text-slate-800 hover:border-slate-300"
                )}
              >
                <Cpu className={cn("w-4 h-4", isSel ? "text-sky-600" : "text-slate-500")} />
                <div className="text-left">
                  <div className="font-heading font-black text-xs leading-none flex items-center gap-1">
                    <span>{b.tearLabel}</span>
                    {b.totalFalhas > 0 ? (
                      <ShieldAlert className="w-3 h-3 text-amber-600" />
                    ) : (
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    )}
                  </div>
                  <div className="text-[10px] font-mono font-bold text-slate-500 mt-0.5">
                    {b.totalFalhas} def. • {b.bobinasCount} bob.
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="hidden lg:flex items-center gap-1.5 text-[11px] font-bold text-slate-500 px-2">
          <Layers className="w-3.5 h-3.5 text-slate-400" />
          <span>Galpão escalável via geometria compartilhada no WebGL</span>
        </div>
      </div>
    </div>
  );
}
