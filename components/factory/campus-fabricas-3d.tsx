"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Compass as CompassIcon, DoorOpen, Layers, LogOut, SlidersHorizontal, Tablet } from "lucide-react";
import {
  SceneHoverInfo,
  SceneManager,
  SceneOptions,
  SEDE_ID,
} from "@/lib/rafitec-3d/three/SceneManager.js";
import { FACTORIES } from "@/lib/rafitec-3d/data/factories.js";
import { EXTRUSORAS_CATALOG } from "@/lib/pcp/extrusao-catalog";
import { SECTOR_BAYS_CATALOG } from "@/lib/pcp/cb-safety-it-catalog";
import { fetchExtrusaoState, subscribeExtrusaoChanges } from "@/lib/supabase/extrusao-service";
import { fetchPcpState, subscribePcpChanges } from "@/lib/supabase/pcp-service";
import { ExtrusaoActiveStoppage } from "@/types/extrusao";
import { FactoryId, SectorId } from "@/types/pcp";
import "./rafitec-3d.css";

const ACTIVE_CORTE_BAYS = SECTOR_BAYS_CATALOG.filter((b) => b.isAvailable);

interface CampusFabricas3DProps {
  onSelectFactory: (
    factoryId: FactoryId,
    initialSectorId: SectorId,
    initialExtruder?: number | null
  ) => void;
}

const DEFAULT_OPTS: SceneOptions = {
  labels: true,
  neighbors: true,
  traffic: true,
  autoRotate: false,
  quality: "high",
  shadows: true,
  dimensions: true,
};

const TOGGLES: Array<[keyof Omit<SceneOptions, "quality">, string]> = [
  ["labels", "Rótulos e cotas"],
  ["neighbors", "Prédios vizinhos"],
  ["traffic", "Tráfego animado"],
  ["shadows", "Sombras"],
  ["autoRotate", "Giro automático"],
];

const TO_FACTORY_ID: Record<"F1" | "F2" | "F3", FactoryId> = {
  F1: "f1",
  F2: "f2",
  F3: "f3",
};

function fmtHour(h: number): string {
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60);
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

export function CampusFabricas3D({ onSelectFactory }: CampusFabricas3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mgrRef = useRef<SceneManager | null>(null);
  const onSelectFactoryRef = useRef(onSelectFactory);

  const [loading, setLoading] = useState<string | null>("Iniciando");
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [hover, setHover] = useState<SceneHoverInfo | null>(null);
  const [bearing, setBearing] = useState(0);
  const [hour, setHour] = useState(15.5);
  const [sun, setSun] = useState<{ el: number; az: number } | null>(null);
  const [opts, setOpts] = useState<SceneOptions>(DEFAULT_OPTS);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [near, setNear] = useState<string | null>(null);
  const [inside, setInside] = useState<string | null>(null);
  const [sector, setSector] = useState<string | null>(null);
  const [selectedExtruder, setSelectedExtruder] = useState<number | null>(null);
  const [activeStoppages, setActiveStoppages] = useState<ExtrusaoActiveStoppage[]>([]);
  const [selectedCorteMachine, setSelectedCorteMachine] = useState<string | null>(null);
  const [producingCorteIds, setProducingCorteIds] = useState<string[]>([]);

  const ready = loading === null;
  const optsRef = useRef(opts);
  const hourRef = useRef(hour);

  useEffect(() => {
    optsRef.current = opts;
    hourRef.current = hour;
    onSelectFactoryRef.current = onSelectFactory;
  }, [opts, hour, onSelectFactory]);

  const selectUnit = useCallback((id: string | null) => {
    const mgr = mgrRef.current;
    if (mgr?.inside) {
      mgr.exitFactory({ instant: true });
    }
    setSelected(id || null);
    mgr?.select(id || null);
  }, []);

  const enterFactory = useCallback((id: string) => {
    void mgrRef.current?.enterFactory(id);
  }, []);

  const exitFactory = useCallback(() => {
    mgrRef.current?.exitFactory();
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    let mgr: SceneManager;
    try {
      mgr = new SceneManager(host, {
        onSelect: (id) => selectUnit(id),
        onHover: setHover,
        onCamera: (c) => setBearing(c.bearing),
        onNear: setNear,
        onInside: setInside,
        onSector: setSector,
        onExtruder: setSelectedExtruder,
        onCorteMachine: setSelectedCorteMachine,
      });
    } catch (e) {
      const errMsg = e instanceof Error ? e.message : String(e);
      const t = setTimeout(() => setError(errMsg), 0);
      return () => clearTimeout(t);
    }

    mgrRef.current = mgr;
    mgr
      .init((step) => {
        if (!cancelled) setLoading(step);
      })
      .then(() => {
        if (cancelled || mgr.disposed) return;
        mgr.setOptions(optsRef.current);
        setSun(mgr.updateSun(hourRef.current));
        setLoading(null);
      })
      .catch((e) => {
        if (cancelled) return;
        const msg = e instanceof Error ? e.message : String(e);
        setError(
          /webgl/i.test(msg)
            ? "Este navegador não conseguiu iniciar o WebGL."
            : msg
        );
      });

    return () => {
      cancelled = true;
      mgr.dispose();
      mgrRef.current = null;
    };
  }, [selectUnit]);

  useEffect(() => {
    if (ready) mgrRef.current?.setOptions(opts);
  }, [opts, ready]);

  useEffect(() => {
    if (ready && mgrRef.current) setSun(mgrRef.current.updateSun(hour));
  }, [hour, ready]);

  useEffect(() => {
    if (inside !== "F1") return;
    let active = true;
    const loadStops = () => {
      fetchExtrusaoState()
        .then((snap) => {
          if (active) setActiveStoppages(snap.activeStoppages);
        })
        .catch(() => {});
    };
    loadStops();
    const unsub = subscribeExtrusaoChanges(loadStops);
    return () => {
      active = false;
      unsub();
    };
  }, [inside]);

  useEffect(() => {
    if (!ready || !mgrRef.current) return;
    mgrRef.current.setExtrudersStatus(
      selectedExtruder,
      activeStoppages.map((a) => a.machineNumber)
    );
  }, [selectedExtruder, activeStoppages, inside, ready]);

  useEffect(() => {
    if (inside !== "F2") return;
    let active = true;
    const loadCorteOps = () => {
      fetchPcpState()
        .then((snap) => {
          if (!active) return;
          const prodIds = Array.from(
            new Set(
              snap.ops
                .filter((o) => o.statusOp === "em_producao")
                .map((o) => o.machineId)
            )
          );
          setProducingCorteIds(prodIds);
        })
        .catch(() => {});
    };
    loadCorteOps();
    const unsub = subscribePcpChanges(loadCorteOps);
    return () => {
      active = false;
      unsub();
    };
  }, [inside]);

  useEffect(() => {
    if (!ready || !mgrRef.current) return;
    mgrRef.current.setCorteMachinesStatus(selectedCorteMachine, producingCorteIds);
  }, [selectedCorteMachine, producingCorteIds, inside, ready]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "1" || e.key === "2" || e.key === "3") {
        selectUnit(`F${e.key}`);
      }
      if (e.key === "0") selectUnit(null);
      if (e.key === "Escape") {
        if (mgrRef.current?.inside) exitFactory();
        else if (!mgrRef.current?.locked) selectUnit(null);
      }
      if (e.key === "Enter" && near && !inside) enterFactory(near);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectUnit, enterFactory, exitFactory, near, inside]);

  const takePhoto = () => {
    const url = mgrRef.current?.screenshot();
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = `rafitec-3d${selected ? `-${selected}` : ""}.png`;
    a.click();
  };

  const hoverFactory = hover?.factoryId
    ? FACTORIES.find((f) => f.id === hover.factoryId) || null
    : null;
  const selectedFactory = selected
    ? FACTORIES.find((f) => f.id === selected) || null
    : null;
  const nearFactory = near
    ? FACTORIES.find((f) => f.id === near) || null
    : null;
  const actionFactory = nearFactory || selectedFactory;
  const insideFactory = inside
    ? FACTORIES.find((f) => f.id === inside) || null
    : null;
  const preparing =
    typeof inside === "string" && inside.startsWith("preparando")
      ? inside.split(":")[1] || ""
      : null;

  const resolveValidSector = (candidate?: string | null): SectorId | null => {
    if (
      candidate === "extrusao" ||
      candidate === "tecelagem" ||
      candidate === "corte" ||
      candidate === "laminacao"
    ) {
      return candidate;
    }
    return null;
  };

  const openSectorInApp = (
    unitId: "F1" | "F2" | "F3",
    sectorId: SectorId,
    preferredExtruder?: number | null
  ) => {
    const mappedFactory = TO_FACTORY_ID[unitId];
    onSelectFactoryRef.current(mappedFactory, sectorId, preferredExtruder ?? null);
  };

  const targetInsideSector: SectorId | null =
    resolveValidSector(sector) ??
    (selectedExtruder && insideFactory?.id === "F1" ? "extrusao" : null) ??
    (insideFactory?.setores?.length === 1
      ? resolveValidSector(insideFactory.setores[0]?.id)
      : null);

  return (
    <div
      className="relative w-full h-[100dvh] overflow-hidden rafitec-3d-shell select-none"
      aria-label="Complexo Industrial 3D Rafitec"
    >
      {/* Viewport 3D Principal */}
      <div className="viewport" ref={hostRef} />

      {/* Titulo e Subtitulo Minimalista no Canto Superior Esquerdo */}
      <header className="pointer-events-none absolute top-3.5 left-3.5 sm:top-5 sm:left-5 z-[3] max-w-xl">
        <div className="r3d-glass inline-flex flex-col px-4 py-2.5 sm:px-5 sm:py-3">
          <h1 className="font-heading font-black text-lg sm:text-2xl tracking-tight text-white leading-none">
            Rafitec
          </h1>
          <p className="text-[11px] sm:text-xs font-medium text-slate-300 mt-1">
            Complexo Industrial • Desenvolvido por{" "}
            <strong className="text-white font-bold">Mauricio Grigol</strong>
          </p>
        </div>
      </header>

      {/* Controles Compactos de Exibicao e Sol (recolhidos por padrao para manter a tela limpa) */}
      <section className="r3d-glass absolute left-3.5 bottom-3.5 z-[3] w-auto max-w-[260px]">
        <button
          type="button"
          onClick={() => setControlsOpen((o) => !o)}
          aria-expanded={controlsOpen}
          className="flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-slate-100 cursor-pointer hover:text-white"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
          <span>Exibição</span>
          <span className="text-[10px] text-slate-400">{controlsOpen ? "▾" : "▸"}</span>
        </button>

        {controlsOpen && (
          <div className="px-3.5 pb-3.5 pt-1 grid gap-3 w-[248px] border-t border-white/10">
            <label className="grid gap-1.5 text-xs">
              <span className="flex justify-between text-slate-300">
                <span>Hora do sol</span>
                <b className="text-white tabular-nums">
                  {fmtHour(hour)}
                  {sun ? ` · ${Math.max(0, Math.round(sun.el))}°` : ""}
                </b>
              </span>
              <input
                type="range"
                min={6}
                max={18.5}
                step={0.25}
                value={hour}
                onChange={(e) => setHour(Number(e.target.value))}
                className="w-full accent-amber-500"
              />
            </label>

            <div className="grid gap-1.5">
              {TOGGLES.map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer relative"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(opts[key])}
                    onChange={(e) =>
                      setOpts((prev) => ({ ...prev, [key]: e.target.checked }))
                    }
                    className="sr-only"
                  />
                  <span className="r3d-switch" />
                  <span>{label}</span>
                </label>
              ))}
              <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer relative">
                <input
                  type="checkbox"
                  checked={opts.quality === "high"}
                  onChange={(e) =>
                    setOpts((prev) => ({
                      ...prev,
                      quality: e.target.checked ? "high" : "low",
                    }))
                  }
                  className="sr-only"
                />
                <span className="r3d-switch" />
                <span>Alta qualidade</span>
              </label>
            </div>

            <button
              type="button"
              onClick={takePhoto}
              className="w-full py-1.5 px-3 rounded-lg border border-white/15 bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
            >
              Salvar imagem (PNG)
            </button>
          </div>
        )}
      </section>

      {/* Bussola no Canto Inferior Direito */}
      <button
        type="button"
        onClick={() => selectUnit(selected)}
        title="Recentralizar a vista"
        className="r3d-glass absolute right-3.5 bottom-3.5 z-[3] w-12 h-12 rounded-full flex items-center justify-center cursor-pointer text-slate-100 hover:text-white"
      >
        <div
          className="flex flex-col items-center justify-center transition-transform duration-75"
          style={{ transform: `rotate(${-bearing}deg)` }}
        >
          <span className="text-[8px] font-black text-rose-400 leading-none">N</span>
          <CompassIcon className="w-5 h-5 text-slate-200" />
        </div>
      </button>

      {/* Tooltip Flutuante no Hover 3D */}
      {hover && ready && hover.x !== undefined && hover.y !== undefined && (
        <div
          className="r3d-tooltip"
          style={{ left: hover.x + 16, top: hover.y + 14 }}
        >
          {hoverFactory ? (
            <>
              <b style={{ color: hoverFactory.color }}>{hoverFactory.id}</b>{" "}
              {hoverFactory.name}
              {hover.part && <div className="r3d-tt-sub">{hover.part}</div>}
              {selected !== hoverFactory.id && (
                <div className="r3d-tt-hint">clique para selecionar</div>
              )}
            </>
          ) : hover.sede ? (
            <>
              <b>Sede</b>
              {selected !== SEDE_ID && (
                <div className="r3d-tt-hint">clique para selecionar</div>
              )}
            </>
          ) : (
            <span className="r3d-tt-sub">{hover.neighbor}</span>
          )}
        </div>
      )}

      {/* Acoes Flutuantes ao Selecionar Fabrica no Exterior */}
      {ready && actionFactory && !inside && (
        <div className="absolute left-1/2 bottom-6 -translate-x-1/2 z-[3] flex flex-wrap items-center justify-center gap-2.5 px-3 max-w-full">
          <button
            type="button"
            className="r3d-enter-btn"
            style={{ "--c": actionFactory.color } as React.CSSProperties}
            onClick={() => enterFactory(actionFactory.id)}
          >
            <span className="r3d-enter-icon" aria-hidden>
              <DoorOpen className="w-4 h-4" />
            </span>
            <span>
              <span className="r3d-enter-title">Entrar na fábrica</span>
              <span className="r3d-enter-sub">{actionFactory.name}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => selectUnit(null)}
            className="r3d-glass px-3.5 py-3 rounded-full text-xs font-bold text-slate-300 hover:text-white cursor-pointer"
          >
            Visão geral
          </button>
        </div>
      )}

      {/* Barra de Status Durante Transicao / Carga das Maquinas */}
      {(inside === "entering" || inside === "leaving" || preparing !== null) && (
        <div className="r3d-glass absolute left-1/2 bottom-6 -translate-x-1/2 z-[3] flex items-center gap-3 px-4 py-2.5">
          {preparing !== null && <span className="r3d-spinner small" />}
          <span className="text-xs sm:text-sm font-bold text-white">
            {preparing !== null
              ? `Preparando máquinas…${preparing ? ` (${preparing})` : ""}`
              : inside === "entering"
              ? "Entrando na fábrica…"
              : "Saindo da fábrica…"}
          </span>
        </div>
      )}

      {/* Pilha Unificada Inferior Dentro da Fabrica (Setores + Maquinas + Barra de Acao, sem sobreposicao) */}
      {(insideFactory?.setores?.length || insideFactory) && (
        <div className="absolute left-1/2 bottom-4 -translate-x-1/2 z-[3] flex flex-col items-center gap-2 w-[calc(100%-24px)] max-w-3xl pointer-events-none">
          {insideFactory?.setores && insideFactory.setores.length > 0 && (
            <div
              className="grid gap-1.5 justify-items-center w-full pointer-events-auto"
              role="group"
              aria-label="Setores da fábrica"
            >
              <div className="text-[11px] font-bold text-slate-200 bg-slate-950/80 px-3 py-1 rounded-full">
                {insideFactory.id === "F1"
                  ? selectedExtruder
                    ? `Extrusora ${String(selectedExtruder).padStart(2, "0")} selecionada • clique nas placas 1 a 8 ou abra o Modo Tablet`
                    : `Setores da ${insideFactory.name} (clique para focar ou toque em uma extrusora 1..8)`
                  : insideFactory.id === "F2"
                  ? selectedCorteMachine
                    ? `${ACTIVE_CORTE_BAYS.find((b) => b.id === selectedCorteMachine)?.code || "CB"} selecionada • clique nas placas CB-01..CB-03 ou abra o Modo Tablet`
                    : `Setores da ${insideFactory.name} (clique no setor ou toque em uma máquina CB-01..CB-03)`
                  : `Setores da ${insideFactory.name}`}
              </div>

              {insideFactory.id === "F1" && (
                <div className="flex flex-wrap justify-center gap-1.5 bg-slate-950/80 border border-white/15 px-2.5 py-1.5 rounded-full">
                  {EXTRUSORAS_CATALOG.map((ext) => {
                    const isSel = selectedExtruder === ext.numero;
                    const isStopped = activeStoppages.some((s) => s.machineNumber === ext.numero);
                    return (
                      <button
                        key={ext.id}
                        type="button"
                        onClick={() => mgrRef.current?.focusExtruder(ext.numero)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-black cursor-pointer transition-all inline-flex items-center gap-1 ${
                          isSel
                            ? "bg-amber-500 text-slate-950 shadow-md scale-105"
                            : isStopped
                            ? "bg-rose-900/90 text-rose-100 border border-rose-400"
                            : "bg-slate-800/90 text-slate-200 hover:bg-slate-700"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isStopped ? "bg-rose-400 animate-pulse" : "bg-emerald-400"
                          }`}
                        />
                        <span>EXT {ext.numero}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {insideFactory.id === "F2" && (
                <div className="flex flex-wrap justify-center gap-1.5 bg-slate-950/80 border border-white/15 px-2.5 py-1.5 rounded-full">
                  {ACTIVE_CORTE_BAYS.map((bay) => {
                    const isSel = selectedCorteMachine === bay.id;
                    const isProducing = producingCorteIds.includes(bay.id);
                    return (
                      <button
                        key={bay.id}
                        type="button"
                        onClick={() => mgrRef.current?.focusCorteMachine(bay.id)}
                        className={`px-3 py-1 rounded-full text-[11px] font-black cursor-pointer transition-all inline-flex items-center gap-1.5 ${
                          isSel
                            ? "bg-amber-500 text-slate-950 shadow-md scale-105"
                            : isProducing
                            ? "bg-emerald-900/90 text-emerald-100 border border-emerald-400"
                            : "bg-slate-800/90 text-slate-200 hover:bg-slate-700"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isProducing ? "bg-emerald-400 animate-pulse" : "bg-sky-400"
                          }`}
                        />
                        <span>{bay.code}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap justify-center gap-2 w-full">
                {insideFactory.setores.map((s) => (
                  <button
                    type="button"
                    key={s.id}
                    onClick={() => {
                      if (s.id !== "extrusao") setSelectedExtruder(null);
                      if (s.id !== "corte") setSelectedCorteMachine(null);
                      mgrRef.current?.focusSector(s.id);
                    }}
                    className={`r3d-glass flex items-center gap-3 px-3.5 py-2 text-left cursor-pointer border-2 transition-all ${
                      sector === s.id
                        ? "border-white bg-slate-900/95 scale-[1.02]"
                        : "border-transparent hover:border-white/40"
                    }`}
                  >
                    <span
                      className="w-6 h-6 rounded-lg shrink-0"
                      style={{ background: s.cor }}
                    />
                    <span>
                      <span className="block font-extrabold text-xs sm:text-sm text-white leading-tight">
                        {s.nome}
                      </span>
                      <span className="block text-[11px] text-slate-300 leading-tight mt-0.5">
                        {s.info}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {insideFactory && (
            <div
              className="r3d-glass pointer-events-auto flex items-center gap-2 sm:gap-2.5 px-3 py-2 max-w-full flex-wrap justify-center"
              style={{ borderTopWidth: 3, borderTopColor: insideFactory.color }}
            >
              <span
                className="w-8 h-8 rounded-lg font-extrabold text-xs grid place-items-center shrink-0 text-slate-950"
                style={{ background: insideFactory.color }}
              >
                {insideFactory.id}
              </span>
              <div className="min-w-0 hidden sm:block">
                <div className="font-bold text-xs text-white truncate">
                  {selectedExtruder && insideFactory.id === "F1"
                    ? `Extrusora ${String(selectedExtruder).padStart(2, "0")} • ${insideFactory.name}`
                    : selectedCorteMachine && insideFactory.id === "F2"
                    ? `${ACTIVE_CORTE_BAYS.find((b) => b.id === selectedCorteMachine)?.code || "CB"} • ${insideFactory.name}`
                    : `Dentro da ${insideFactory.name}`}
                </div>
                <div className="text-[11px] text-slate-300 truncate max-w-[230px]">
                  {insideFactory.interiorNote || "Interior da unidade"}
                </div>
              </div>
              {selectedExtruder && insideFactory.id === "F1" && (
                <Link
                  href={`/terminal/extrusao?extrusora=${selectedExtruder}`}
                  className="px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0 shadow-md whitespace-nowrap"
                >
                  <Tablet className="w-3.5 h-3.5" />
                  <span>Modo Tablet EXT-{String(selectedExtruder).padStart(2, "0")}</span>
                </Link>
              )}
              {selectedCorteMachine && insideFactory.id === "F2" && (
                <Link
                  href={`/terminal?maquina=${selectedCorteMachine}`}
                  className="px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0 shadow-md whitespace-nowrap"
                >
                  <Tablet className="w-3.5 h-3.5" />
                  <span>
                    Modo Tablet{" "}
                    {ACTIVE_CORTE_BAYS.find((b) => b.id === selectedCorteMachine)?.code || "CB"}
                  </span>
                </Link>
              )}
              {targetInsideSector && (
                <button
                  type="button"
                  onClick={() => openSectorInApp(insideFactory.id, targetInsideSector, selectedExtruder)}
                  className="px-3 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Abrir Painel do Setor</span>
                </button>
              )}
              <button
                type="button"
                onClick={exitFactory}
                className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-white text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sair</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Overlay Inicial de Compilacao dos Shaders */}
      {(loading || error) && (
        <div className="absolute inset-0 z-[5] grid place-items-center bg-[radial-gradient(circle_at_50%_40%,#1a2733,#0b1117)]">
          <div className="r3d-glass px-7 py-6 text-center min-w-[260px] flex flex-col items-center gap-3">
            {error ? (
              <>
                <div className="font-bold text-sm text-rose-300">
                  Não foi possível abrir o modelo 3D
                </div>
                <div className="text-xs text-slate-300 max-w-xs">{error}</div>
              </>
            ) : (
              <>
                <span className="r3d-spinner" />
                <div className="font-bold text-sm text-white">
                  Montando complexo industrial 3D
                </div>
                <div className="text-xs text-slate-300">{loading}…</div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
