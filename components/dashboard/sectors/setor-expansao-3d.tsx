"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { BarChart3, Clock, Layers } from "lucide-react";
import { FactorySectorSpec } from "@/types/pcp";

interface SetorExpansao3DProps {
  sector: FactorySectorSpec;
  onOpenDashboard: () => void;
}

export function SetorExpansao3D({
  sector,
  onOpenDashboard,
}: SetorExpansao3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const accentHex = sector.id === "extrusao" ? "#d97706" : "#7c3aed";

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let width = container.clientWidth || 900;
    let height = container.clientHeight || 480;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const cena = new THREE.Scene();
    cena.background = new THREE.Color("#111827");
    cena.fog = new THREE.Fog("#111827", 650, 1500);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    cena.environment = envTarget.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 5, 2200);
    cena.add(new THREE.HemisphereLight("#ffffff", "#334155", 1.1));

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(x: T): T => {
      disposables.push(x);
      return x;
    };

    const floorGeo = track(new THREE.PlaneGeometry(950, 560));
    const floorMat = track(
      new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.9, metalness: 0.05 })
    );
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    cena.add(floor);

    const grid = track(new THREE.GridHelper(900, 18, accentHex, "#334155"));
    grid.position.y = 0.5;
    cena.add(grid);

    const bayGeo = track(new THREE.BoxGeometry(150, 48, 220));
    const edgeGeo = track(new THREE.EdgesGeometry(bayGeo));
    const fillMat = track(
      new THREE.MeshStandardMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.14,
        roughness: 0.5,
      })
    );
    const edgeMat = track(
      new THREE.LineBasicMaterial({ color: accentHex, transparent: true, opacity: 0.85 })
    );

    const xs = [-220, 0, 220];
    for (const x of xs) {
      const box = new THREE.Mesh(bayGeo, fillMat);
      box.position.set(x, 24, 0);
      cena.add(box);

      const wire = new THREE.LineSegments(edgeGeo, edgeMat);
      wire.position.set(x, 24, 0);
      cena.add(wire);
    }

    const adjustSize = () => {
      width = container.clientWidth || 900;
      height = container.clientHeight || 480;
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
    };
    adjustSize();
    const ro = new ResizeObserver(adjustSize);
    ro.observe(container);

    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const aspect = width / Math.max(1, height);
      const pull = Math.max(1, 1.55 / aspect);
      camera.position.set(
        Math.sin(t * 0.18) * 90 - 260 * pull,
        290 * pull,
        420 * pull
      );
      camera.lookAt(0, 20, 0);
      renderer.render(cena, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      disposables.forEach((d) => d.dispose());
      envTarget.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [accentHex]);

  return (
    <div className="relative h-[480px] sm:h-[540px] rounded-2xl overflow-hidden bg-[#111827] border-2 border-dashed border-slate-700 shadow-lg">
      <div ref={containerRef} className="w-full h-full" />

      <div className="absolute inset-x-4 bottom-4 sm:inset-x-auto sm:left-6 sm:bottom-6 sm:max-w-lg bg-white/95 backdrop-blur-md border-2 border-slate-300 rounded-2xl p-4 sm:p-5 shadow-2xl space-y-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-black uppercase">
            <Clock className="w-3 h-3 text-amber-400" />
            Vaga em Expansão
          </span>
          <span className="text-xs font-mono font-bold text-slate-600">
            {sector.machinesLabel}
          </span>
        </div>

        <h3 className="font-heading font-black text-lg text-slate-950">
          Galpão 3D — {sector.name}
        </h3>
        <p className="text-xs font-medium text-slate-600 leading-relaxed">
          {sector.description} Baias demarcadas em wireframe aguardando os modelos 3D das máquinas reais.
        </p>

        <div className="pt-1 flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenDashboard}
            className="glossy-pill glossy-pill-blue px-4 py-2 text-xs font-black text-white gap-1.5 cursor-pointer"
          >
            <BarChart3 className="w-4 h-4" />
            <span>Abrir Painel da Vaga (Dashboard)</span>
          </button>
          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-bold text-slate-500">
            <Layers className="w-3.5 h-3.5" />
            <span>0% carga até ativação</span>
          </span>
        </div>
      </div>
    </div>
  );
}
