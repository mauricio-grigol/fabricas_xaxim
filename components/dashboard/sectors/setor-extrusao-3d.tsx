"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { Timer } from "three/addons/misc/Timer.js";
import {
  Activity,
  BarChart3,
  Clock,
  Cpu,
  Maximize2,
  Pause,
  Play,
  ShieldCheck,
  Tablet,
} from "lucide-react";
import {
  criarModeloLinha,
  LinhasExtrusao,
  resetModeloLinha,
} from "@/lib/rafitec-3d/linha/linhas.js";
import {
  criarAmbienteGalpaoExtrusao,
  criarPlacasExtrusoras,
  PlacasExtrusorasCtrl,
} from "@/lib/rafitec-3d/linha/placas.js";
import {
  EXTRUSORAS_CATALOG,
  resolveExtrusoraSpec,
} from "@/lib/pcp/extrusao-catalog";
import {
  computeElapsedSeconds,
  fetchExtrusaoState,
  formatDurationClock,
  subscribeExtrusaoChanges,
} from "@/lib/supabase/extrusao-service";
import { ExtrusaoActiveStoppage, ExtrusaoStoppageRecord } from "@/types/extrusao";
import { cn, getLocalDateKey } from "@/lib/utils";

interface SetorExtrusao3DProps {
  initialExtruder?: number | null;
  onOpenDashboard: () => void;
}

interface StationPreset {
  id: string;
  label: string;
  offsetPos: [number, number, number];
  offsetTarget: [number, number, number];
}

const OVERVIEW_CAMERA = {
  pos: [-14.0, 21.0, 38.0] as [number, number, number],
  target: [11.5, 2.2, 0] as [number, number, number],
};

const FOCUS_EXTRUDER_OFFSET = {
  pos: [-7.5, 6.2, 13.0] as [number, number, number],
  target: [7.0, 3.0, 0] as [number, number, number],
};

function getExtruderFocusPose(bayZMeters: number) {
  return {
    pos: [
      FOCUS_EXTRUDER_OFFSET.pos[0],
      FOCUS_EXTRUDER_OFFSET.pos[1],
      bayZMeters + FOCUS_EXTRUDER_OFFSET.pos[2],
    ] as [number, number, number],
    target: [
      FOCUS_EXTRUDER_OFFSET.target[0],
      FOCUS_EXTRUDER_OFFSET.target[1],
      bayZMeters + FOCUS_EXTRUDER_OFFSET.target[2],
    ] as [number, number, number],
  };
}

const STATION_PRESETS: StationPreset[] = [
  { id: "geral", label: "Visão Geral (8 Linhas)", offsetPos: OVERVIEW_CAMERA.pos, offsetTarget: OVERVIEW_CAMERA.target },
  { id: "extrusora", label: "Extrusora", offsetPos: [3.4, 3.5, 7.8], offsetTarget: [3.7, 1.4, 0] },
  { id: "tanque", label: "Tanque e Torre", offsetPos: [8.6, 3.0, 5.8], offsetTarget: [8.6, 1.4, 0] },
  { id: "fatiador", label: "Fatiador e Godet 1", offsetPos: [11.2, 2.9, 5.5], offsetTarget: [11.2, 1.5, 0] },
  { id: "estufa", label: "Estufa", offsetPos: [15.3, 3.2, 7.6], offsetTarget: [15.3, 1.1, 0] },
  { id: "godets", label: "Godets 2 e 3", offsetPos: [19.7, 2.8, 5.5], offsetTarget: [19.7, 1.2, 0] },
  { id: "bobinadeira", label: "Bobinadeira", offsetPos: [23.8, 3.1, 7.2], offsetTarget: [23.8, 1.3, 0] },
];

export function SetorExtrusao3D({
  initialExtruder = null,
  onOpenDashboard,
}: SetorExtrusao3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [selectedExtruder, setSelectedExtruder] = useState<number | null>(
    initialExtruder && initialExtruder >= 1 && initialExtruder <= 8
      ? initialExtruder
      : null
  );
  const [activeStationId, setActiveStationId] = useState<string>("geral");
  const [paused, setPaused] = useState(false);
  const [loadingStage, setLoadingStage] = useState<string | null>("Carregando 8 extrusoras 3D");
  const [activeStoppages, setActiveStoppages] = useState<ExtrusaoActiveStoppage[]>([]);
  const [stoppages, setStoppages] = useState<ExtrusaoStoppageRecord[]>([]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const pausedRef = useRef(false);
  const selectedRef = useRef<number | null>(selectedExtruder);
  const placasRef = useRef<PlacasExtrusorasCtrl | null>(null);
  const flyRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
    active: boolean;
  }>({
    pos: new THREE.Vector3(...OVERVIEW_CAMERA.pos),
    target: new THREE.Vector3(...OVERVIEW_CAMERA.target),
    active: false,
  });

  useEffect(() => {
    if (!initialExtruder || initialExtruder < 1 || initialExtruder > 8) return;
    const t = setTimeout(() => {
      setSelectedExtruder(initialExtruder);
    }, 0);
    return () => clearTimeout(t);
  }, [initialExtruder]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    let active = true;
    const syncState = () => {
      fetchExtrusaoState()
        .then((snap) => {
          if (!active) return;
          setActiveStoppages(snap.activeStoppages);
          setStoppages(snap.stoppages);
        })
        .catch(() => {});
    };
    syncState();
    const unsub = subscribeExtrusaoChanges(syncState);
    const poll = setInterval(syncState, 5000);
    return () => {
      active = false;
      unsub();
      clearInterval(poll);
    };
  }, []);

  useEffect(() => {
    if (activeStoppages.length === 0) return;
    const tick = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [activeStoppages.length]);

  useEffect(() => {
    selectedRef.current = selectedExtruder;
    const activeNums = new Set(activeStoppages.map((a) => a.machineNumber));
    placasRef.current?.updateStates(selectedExtruder, activeNums);
  }, [selectedExtruder, activeStoppages]);

  const flyToExtruder = (num: number | null, stationId = activeStationId) => {
    if (!num) {
      flyRef.current.pos.set(...OVERVIEW_CAMERA.pos);
      flyRef.current.target.set(...OVERVIEW_CAMERA.target);
      flyRef.current.active = true;
      return;
    }
    const spec = resolveExtrusoraSpec(num);
    const st = STATION_PRESETS.find((s) => s.id === stationId);
    if (!st || st.id === "geral") {
      const pose = getExtruderFocusPose(spec.bayZMeters);
      flyRef.current.pos.set(...pose.pos);
      flyRef.current.target.set(...pose.target);
    } else {
      flyRef.current.pos.set(
        st.offsetPos[0],
        st.offsetPos[1],
        spec.bayZMeters + st.offsetPos[2]
      );
      flyRef.current.target.set(
        st.offsetTarget[0],
        st.offsetTarget[1],
        spec.bayZMeters + st.offsetTarget[2]
      );
    }
    flyRef.current.active = true;
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let width = container.clientWidth || 960;
    let height = container.clientHeight || 560;

    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const cena = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 240);
    if (selectedRef.current) {
      const spec = resolveExtrusoraSpec(selectedRef.current);
      const pose = getExtruderFocusPose(spec.bayZMeters);
      camera.position.set(...pose.pos);
    } else {
      camera.position.set(...OVERVIEW_CAMERA.pos);
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    if (selectedRef.current) {
      const spec = resolveExtrusoraSpec(selectedRef.current);
      const pose = getExtruderFocusPose(spec.bayZMeters);
      controls.target.set(...pose.target);
    } else {
      controls.target.set(...OVERVIEW_CAMERA.target);
    }
    controls.minDistance = 2.8;
    controls.maxDistance = 68;
    controls.maxPolarAngle = Math.PI * 0.48;

    // Matrizes das 8 extrusoras lado a lado
    const lineMatrices = EXTRUSORAS_CATALOG.map((ext) =>
      new THREE.Matrix4().makeTranslation(0, 0, ext.bayZMeters)
    );

    const ambiente = criarAmbienteGalpaoExtrusao(renderer, cena, camera, lineMatrices);

    const placasCtrl = criarPlacasExtrusoras(lineMatrices, {
      placaLocal: [2.45, 4.35, 0],
    });
    placasRef.current = placasCtrl;
    placasCtrl.updateStates(selectedRef.current, new Set());
    cena.add(placasCtrl.group);

    let linhasCtrl: LinhasExtrusao | null = null;
    const timer = new Timer();

    criarModeloLinha(renderer, (nome) => {
      if (!cancelled) setLoadingStage(nome);
    })
      .then((modelo) => {
        if (cancelled || !modelo) return;
        linhasCtrl = new LinhasExtrusao(modelo, lineMatrices);
        linhasCtrl.distDetalhe = 48;
        cena.add(linhasCtrl.group);
        setLoadingStage(null);
      })
      .catch((err) => {
        console.warn("Aviso ao carregar extrusoras 3D:", err);
        if (!cancelled) setLoadingStage(null);
      });

    // Raycast de clique e hover sobre placas 1..8 e extrusoras
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPt: [number, number] | null = null;

    const updatePointer = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (ev: PointerEvent) => {
      downPt = [ev.clientX, ev.clientY];
    };

    const onPointerMove = (ev: PointerEvent) => {
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hitNum = placasCtrl.pick(raycaster);
      renderer.domElement.style.cursor = hitNum ? "pointer" : "grab";
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (!downPt) return;
      const moved = Math.hypot(ev.clientX - downPt[0], ev.clientY - downPt[1]);
      downPt = null;
      if (moved > 6) return;

      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hitNum = placasCtrl.pick(raycaster);
      if (hitNum && hitNum >= 1 && hitNum <= 8) {
        setSelectedExtruder(hitNum);
        setActiveStationId("geral");
        const spec = resolveExtrusoraSpec(hitNum);
        const pose = getExtruderFocusPose(spec.bayZMeters);
        flyRef.current.pos.set(...pose.pos);
        flyRef.current.target.set(...pose.target);
        flyRef.current.active = true;
      }
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    const adjustSize = () => {
      width = container.clientWidth || 960;
      height = container.clientHeight || 560;
      ambiente.resize(width, height);
    };
    adjustSize();
    const ro = new ResizeObserver(adjustSize);
    ro.observe(container);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      timer.update();
      const dt = Math.min(timer.getDelta(), 0.05);

      if (flyRef.current.active) {
        const f = 1 - Math.exp(-dt * 5.2);
        camera.position.lerp(flyRef.current.pos, f);
        controls.target.lerp(flyRef.current.target, f);
        if (
          camera.position.distanceTo(flyRef.current.pos) < 0.08 &&
          controls.target.distanceTo(flyRef.current.target) < 0.08
        ) {
          flyRef.current.active = false;
        }
      }

      controls.update();
      if (linhasCtrl && !pausedRef.current) {
        linhasCtrl.update(dt, camera);
      }
      ambiente.render();
    };
    animate();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      timer.dispose();
      controls.dispose();
      placasCtrl.dispose();
      placasRef.current = null;
      ambiente.dispose();
      cena.traverse((obj) => {
        if ("geometry" in obj && obj.geometry instanceof THREE.BufferGeometry) {
          obj.geometry.dispose();
        }
        if ("material" in obj && obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) m.dispose();
        }
      });
      resetModeloLinha();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, []);

  const selectedSpec = useMemo(
    () => (selectedExtruder ? resolveExtrusoraSpec(selectedExtruder) : null),
    [selectedExtruder]
  );

  const selectedActiveStop = useMemo(
    () =>
      selectedSpec
        ? activeStoppages.find((a) => a.machineId === selectedSpec.id) || null
        : null,
    [selectedSpec, activeStoppages]
  );

  const todayKey = useMemo(() => getLocalDateKey(new Date()), []);
  const selectedTodaySummary = useMemo(() => {
    if (!selectedSpec) return { count: 0, totalSeconds: 0 };
    const filtered = stoppages.filter(
      (s) => s.machineId === selectedSpec.id && s.programDate === todayKey
    );
    return {
      count: filtered.length,
      totalSeconds: filtered.reduce((acc, s) => acc + s.durationSeconds, 0),
    };
  }, [selectedSpec, stoppages, todayKey]);

  const handleSelectExtruderButton = (num: number) => {
    setSelectedExtruder(num);
    setActiveStationId("geral");
    flyToExtruder(num, "geral");
  };

  const handleSelectStation = (preset: StationPreset) => {
    setActiveStationId(preset.id);
    if (preset.id === "geral") {
      setSelectedExtruder(null);
      flyToExtruder(null, "geral");
      return;
    }
    const targetNum = selectedExtruder ?? 1;
    if (!selectedExtruder) setSelectedExtruder(1);
    flyToExtruder(targetNum, preset.id);
  };

  return (
    <div className="space-y-3">
      <div className="relative h-[500px] sm:h-[580px] rounded-2xl overflow-hidden bg-[#cfd5dc] border-2 border-slate-300 shadow-lg">
        <div ref={containerRef} className="w-full h-full" />

        {/* HUD Superior Unificado sem Sobreposição */}
        <div className="absolute top-3 left-3 right-3 z-10 flex items-start justify-between gap-3 pointer-events-none">
          <div className="bg-slate-950/85 backdrop-blur-md border border-slate-700/80 rounded-2xl px-3.5 py-2.5 text-white shadow-xl pointer-events-auto max-w-xs sm:max-w-sm">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="font-heading font-black text-xs sm:text-sm leading-tight">
                8 Linhas de Extrusão 3D — Placas 1 a 8
              </span>
            </div>
            <p className="text-[11px] text-slate-300 mt-1 leading-snug">
              Clique em uma placa (1 a 8) ou extrusora para abrir o <strong>Modo Tablet</strong>.
            </p>
          </div>

          <div className="flex flex-col items-end gap-2 max-w-[320px] w-full shrink-0 pointer-events-none">
            <div className="flex items-center gap-1.5 pointer-events-auto">
              {selectedExtruder && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedExtruder(null);
                    setActiveStationId("geral");
                    flyToExtruder(null, "geral");
                  }}
                  className="glossy-pill glossy-pill-white px-2.5 py-1.5 text-xs font-black text-slate-900 border border-slate-300 gap-1 cursor-pointer shadow-lg"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-sky-700" />
                  <span>Visão Geral</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="glossy-pill glossy-pill-white px-2.5 py-1.5 text-xs font-black text-slate-900 border border-slate-300 gap-1 cursor-pointer shadow-lg"
              >
                {paused ? (
                  <Play className="w-3.5 h-3.5 text-emerald-700" />
                ) : (
                  <Pause className="w-3.5 h-3.5 text-amber-700" />
                )}
                <span>{paused ? "Retomar" : "Pausar"}</span>
              </button>
              <button
                type="button"
                onClick={onOpenDashboard}
                className="glossy-pill glossy-pill-blue px-3 py-1.5 text-xs font-black text-white gap-1 cursor-pointer shadow-lg"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Dashboard</span>
              </button>
            </div>

            {selectedSpec && (
              <div className="w-full bg-white/95 backdrop-blur-md rounded-2xl border-2 border-amber-500 p-3.5 shadow-2xl text-slate-950 pointer-events-auto space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-lg bg-slate-950 text-amber-400 font-heading font-black text-sm grid place-items-center">
                        {selectedSpec.numero}
                      </span>
                      <div>
                        <h3 className="font-heading font-black text-sm leading-none">
                          {selectedSpec.label}
                        </h3>
                        <span className="text-[10px] font-mono font-bold text-slate-500">
                          Placa #{selectedSpec.numero} • {selectedSpec.code}
                        </span>
                      </div>
                    </div>
                  </div>

                  {selectedActiveStop ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 border border-rose-300 text-rose-900 text-[10px] font-black animate-pulse">
                      <Clock className="w-3 h-3" />
                      <span>
                        {formatDurationClock(
                          computeElapsedSeconds(selectedActiveStop.startedAt, nowMs)
                        )}
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-900 text-[10px] font-black">
                      <Activity className="w-3 h-3" />
                      <span>Em Operação</span>
                    </span>
                  )}
                </div>

                {selectedActiveStop && (
                  <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-xs">
                    <div className="font-black text-rose-900">
                      Parada ativa: {selectedActiveStop.reasonLabel}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 bg-slate-50 rounded-xl px-2.5 py-1.5 border border-slate-200">
                  <span>Paradas hoje ({selectedSpec.code}):</span>
                  <span className="font-mono font-black text-slate-900">
                    {selectedTodaySummary.count} ocorr. •{" "}
                    {formatDurationClock(selectedTodaySummary.totalSeconds)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    href={`/terminal/extrusao?extrusora=${selectedSpec.numero}`}
                    className="flex-1 glossy-pill glossy-pill-amber py-2.5 px-3 text-xs font-black text-slate-950 gap-1.5 shadow-md"
                  >
                    <Tablet className="w-4 h-4 stroke-[2.5]" />
                    <span>Modo Tablet da Extrusão</span>
                  </Link>
                  <Link
                    href={`/terminal/extrusao?extrusora=${selectedSpec.numero}&seguranca=1`}
                    className="glossy-pill glossy-pill-white py-2.5 px-2.5 text-xs font-black text-slate-900 border border-slate-300 gap-1"
                    title="Abrir Instrução de Segurança desta Extrusora"
                  >
                    <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>

        {loadingStage && (
          <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-xs flex flex-col items-center justify-center text-white gap-2 z-20">
            <div className="w-7 h-7 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
            <span className="text-xs font-mono font-bold text-amber-200">
              Montando 8 extrusoras: {loadingStage}…
            </span>
          </div>
        )}
      </div>

      {/* Barra Tátil de Seleção das 8 Extrusoras (Placas 1 a 8) + Estações */}
      <div className="chrome-card bg-white p-2.5 border border-slate-200 space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 px-1.5">
              Placas 1–8:
            </span>
            {EXTRUSORAS_CATALOG.map((ext) => {
              const isSel = selectedExtruder === ext.numero;
              const activeStop = activeStoppages.find((a) => a.machineId === ext.id);
              return (
                <button
                  key={ext.id}
                  type="button"
                  onClick={() => handleSelectExtruderButton(ext.numero)}
                  className={cn(
                    "px-2.5 py-1.5 rounded-xl text-xs font-black border-2 transition-all cursor-pointer inline-flex items-center gap-1.5",
                    isSel
                      ? "bg-slate-950 border-amber-500 text-white shadow-sm"
                      : activeStop
                      ? "bg-rose-50 border-rose-400 text-rose-950"
                      : "bg-white border-slate-200 text-slate-800 hover:border-slate-400"
                  )}
                >
                  <span
                    className={cn(
                      "w-2 h-2 rounded-full",
                      activeStop ? "bg-rose-500 animate-pulse" : "bg-emerald-500"
                    )}
                  />
                  <span>#{ext.numero}</span>
                  {activeStop && (
                    <span className="font-mono text-[10px] text-rose-700 font-black">
                      {formatDurationClock(computeElapsedSeconds(activeStop.startedAt, nowMs))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {selectedSpec && (
            <Link
              href={`/terminal/extrusao?extrusora=${selectedSpec.numero}`}
              className="glossy-pill glossy-pill-blue px-3 py-1.5 text-xs font-black text-white gap-1.5"
            >
              <Tablet className="w-3.5 h-3.5" />
              <span>Abrir Modo Tablet ({selectedSpec.code})</span>
            </Link>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap pt-1.5 border-t border-slate-100">
          <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 px-1.5">
            Estações:
          </span>
          {STATION_PRESETS.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => handleSelectStation(st)}
              className={cn(
                "px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer",
                activeStationId === st.id
                  ? "bg-amber-50 border-amber-500 text-amber-950 font-black"
                  : "bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-400"
              )}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
