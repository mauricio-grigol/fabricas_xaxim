"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Visualizador } from "@/lib/rafitec-3d/linha/3d/Visualizador.js";
import { CameraTour } from "@/lib/rafitec-3d/linha/3d/cameraTour.js";
import { CamadaSeguranca } from "@/lib/rafitec-3d/linha/3d/seguranca.js";
import { tex } from "@/lib/rafitec-3d/linha/3d/texturas.js";
import { ControladorTour, type EstadoTour, type ParadaTour } from "@/lib/rafitec-3d/linha/tour.js";
import { MAQUINA, FOTOS, EMERGENCIA, CORES } from "@/lib/rafitec-3d/linha/dados.js";
import type { ExtrusoraMachineSpec } from "@/types/extrusao";
import "./extrusao-seguranca-3d.css";

interface ExtrusaoSeguranca3DProps {
  machine: ExtrusoraMachineSpec;
  alreadyConfirmed: boolean;
  onCompleteSafety: () => void;
  onClose: () => void;
}

interface LightboxData {
  foto: keyof typeof FOTOS;
  recorte?: [number, number, number, number];
  legenda?: string;
}

const urlFoto = (id: keyof typeof FOTOS) => `/${FOTOS[id].arquivo}`;

const cacheIcone = new Map<string, string>();
function iconePicto(tipo: string): string {
  if (!cacheIcone.has(tipo)) {
    const t = tex("advertencia", tipo, false);
    const canvas = t.image as HTMLCanvasElement;
    cacheIcone.set(tipo, canvas.toDataURL());
  }
  return cacheIcone.get(tipo) || "";
}

function useJanela() {
  const [tam, setTam] = useState(() => ({
    w: typeof window !== "undefined" ? window.innerWidth : 1280,
    h: typeof window !== "undefined" ? window.innerHeight : 720,
  }));
  useEffect(() => {
    const f = () => setTam({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", f);
    window.addEventListener("orientationchange", f);
    return () => {
      window.removeEventListener("resize", f);
      window.removeEventListener("orientationchange", f);
    };
  }, []);
  return tam;
}

/** Texto com marcação [estimativa] destacada. */
function Texto({ children }: { children: string }) {
  const partes = String(children).split(/(\[estimativa[^\]]*\])/g);
  return (
    <>
      {partes.map((p, i) =>
        p.startsWith("[estimativa") ? (
          <span key={i} className="tag-estimativa" title="Não aparece nas fotos">
            {p.slice(1, -1)}
          </span>
        ) : (
          <React.Fragment key={i}>{p}</React.Fragment>
        )
      )}
    </>
  );
}

const Icone = {
  pausa: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="6" y="5" width="4" height="14" rx="1" />
      <rect x="14" y="5" width="4" height="14" rx="1" />
    </svg>
  ),
  play: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 5.5v13l11-6.5z" />
    </svg>
  ),
  recomecar: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 5a7 7 0 1 1-6.6 4.7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M3.5 4.5v5.5H9" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  geral: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="3" width="7.5" height="7.5" rx="1.5" />
      <rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5" />
      <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5" />
    </svg>
  ),
  escudo: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.5 20 6v6c0 4.8-3.4 8.4-8 9.5C7.4 20.4 4 16.8 4 12V6z" />
    </svg>
  ),
  check: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 13l4 4L19 7" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  anterior: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M15 5 8 12l7 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  proximo: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  fechar: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  ),
  foto: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="6" width="18" height="13" rx="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="12" cy="12.5" r="3.3" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M8.5 6 10 3.8h4L15.5 6" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  ),
};

function Recorte({
  foto,
  recorte,
  altura = 84,
  onAbrir,
  legenda,
}: {
  foto: keyof typeof FOTOS;
  recorte?: [number, number, number, number];
  altura?: number;
  onAbrir?: (d: LightboxData) => void;
  legenda?: string;
}) {
  const f = FOTOS[foto];
  if (!f) return null;
  const [x, y, w, h] = recorte || [0, 0, f.largura, f.altura];
  const largura = Math.round((altura * w) / h);
  const estilo: React.CSSProperties = {
    width: Math.min(largura, 260),
    height: altura,
    backgroundImage: `url(${urlFoto(foto)})`,
    backgroundSize: `${(f.largura / w) * 100}% ${(f.altura / h) * 100}%`,
    backgroundPosition: `${f.largura === w ? 0 : (x / (f.largura - w)) * 100}% ${f.altura === h ? 0 : (y / (f.altura - h)) * 100}%`,
  };
  return (
    <button
      type="button"
      className="recorte"
      onClick={() => onAbrir?.({ foto, recorte, legenda })}
      title={`Ver ${f.titulo} inteira`}
    >
      <span className="recorte-img" style={estilo} />
      <span className="recorte-legenda">
        {Icone.foto}
        {f.titulo}
      </span>
    </button>
  );
}

function Lightbox({ dados, onFechar }: { dados: LightboxData | null; onFechar: () => void }) {
  useEffect(() => {
    if (!dados) return;
    const f = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onFechar();
      }
    };
    window.addEventListener("keydown", f, true);
    return () => window.removeEventListener("keydown", f, true);
  }, [dados, onFechar]);

  if (!dados) return null;
  const f = FOTOS[dados.foto];
  const [x, y, w, h] = dados.recorte || [0, 0, f.largura, f.altura];
  return (
    <div
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={`${f.titulo} – foto de origem`}
      onClick={onFechar}
    >
      <div className="lightbox-caixa" onClick={(e) => e.stopPropagation()}>
        <div className="lightbox-topo">
          <div>
            <strong>{f.titulo}</strong> · {f.descricao}
            {dados.legenda ? <div className="lightbox-sub">Destaque: {dados.legenda}</div> : null}
          </div>
          <button type="button" className="btn-icone" onClick={onFechar} aria-label="Fechar foto">
            {Icone.fechar}
          </button>
        </div>
        <div className="lightbox-img">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={urlFoto(dados.foto)} alt={f.descricao} />
          <span
            className="lightbox-destaque"
            style={{
              left: `${(x / f.largura) * 100}%`,
              top: `${(y / f.altura) * 100}%`,
              width: `${(w / f.largura) * 100}%`,
              height: `${(h / f.altura) * 100}%`,
            }}
          />
        </div>
      </div>
    </div>
  );
}

function Rodape({
  estado,
  ctrl,
  ultimo,
}: {
  estado: EstadoTour;
  ctrl: ControladorTour;
  ultimo: boolean;
}) {
  return (
    <footer className="cartao-pe">
      <div className="barra-progresso" aria-hidden="true">
        <span
          style={{ transform: `scaleX(${estado.emVoo ? 0 : Math.min(1, estado.progresso)})` }}
          className={estado.pausado ? "parada" : ""}
        />
      </div>
      <div className="botoes-cartao">
        <button
          type="button"
          className="btn"
          onClick={() => ctrl.usuario("anterior")}
          disabled={estado.indice <= 0}
        >
          {Icone.anterior}
          <span>Anterior</span>
        </button>
        <button
          type="button"
          className="btn btn-primario"
          onClick={() => ctrl.usuario("proxima")}
        >
          <span>{ultimo ? "Visão geral" : "Próximo"}</span>
          {Icone.proximo}
        </button>
      </div>
      <p className="aviso">{MAQUINA.aviso}</p>
    </footer>
  );
}

function CartaoPonto({
  parada,
  total,
  estado,
  ctrl,
  onFoto,
}: {
  parada: Extract<ParadaTour, { tipo: "ponto" }>;
  total: number;
  estado: EstadoTour;
  ctrl: ControladorTour;
  onFoto: (d: LightboxData) => void;
}) {
  const p = parada.ponto;
  const nivel = p.nivel === "alto" ? "Alto" : "Médio";
  return (
    <>
      <header className="cartao-cabeca">
        <div className="cartao-linha1">
          <span className="numero" style={{ background: CORES.risco[p.nivel] }}>
            {parada.numero}
          </span>
          <span className={`chip chip-${p.nivel}`}>Risco {nivel}</span>
          <span className="contador">
            Ponto {parada.numero} de {total - 1}
          </span>
        </div>
        <div className="cartao-titulo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="picto" src={iconePicto(p.picto || "geral")} alt="" />
          <h2>{p.titulo}</h2>
        </div>
      </header>
      <div className="cartao-corpo">
        <section>
          <h3>Risco</h3>
          <p>
            <Texto>{p.risco}</Texto>
          </p>
        </section>
        <section>
          <h3>O que pode causar</h3>
          <p>
            <Texto>{p.causa}</Texto>
          </p>
        </section>
        <section>
          <h3>Como evitar</h3>
          <ul>
            {p.evitar.map((t, i) => (
              <li key={i}>
                <Texto>{t}</Texto>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h3>Proteção que existe</h3>
          <p>
            <Texto>{p.protecao}</Texto>
          </p>
        </section>
        <section>
          <h3>Fotos de origem</h3>
          <div className="recortes">
            {p.fotos.map((f, i) => (
              <Recorte
                key={i}
                foto={f.foto}
                recorte={f.recorte}
                onAbrir={onFoto}
                legenda={p.titulo}
              />
            ))}
          </div>
        </section>
      </div>
      <Rodape estado={estado} ctrl={ctrl} ultimo={false} />
    </>
  );
}

function CartaoEmergencia({
  parada,
  total,
  estado,
  ctrl,
  onFoto,
}: {
  parada: Extract<ParadaTour, { tipo: "emergencia" }>;
  total: number;
  estado: EstadoTour;
  ctrl: ControladorTour;
  onFoto: (d: LightboxData) => void;
}) {
  return (
    <>
      <header className="cartao-cabeca cabeca-emergencia">
        <div className="cartao-linha1">
          <span className="numero numero-emergencia">!</span>
          <span className="chip chip-neutro">Fim do tour</span>
          <span className="contador">
            Parada {parada.numero} de {total}
          </span>
        </div>
        <div className="cartao-titulo">
          <span className="picto-cogumelo" aria-hidden="true" />
          <h2>{EMERGENCIA.titulo}</h2>
        </div>
      </header>
      <div className="cartao-corpo">
        <section>
          <h3>Confirmadas nas fotos</h3>
          {EMERGENCIA.confirmadas.length ? (
            <ul>
              {EMERGENCIA.confirmadas.map((c, i) => (
                <li key={i}>{typeof c === "string" ? c : c.nome}</li>
              ))}
            </ul>
          ) : (
            <p className="destaque-neutro">{EMERGENCIA.textoConfirmadas}</p>
          )}
        </section>
        <section>
          <h3>Painéis que podem ter botão (não confirmado)</h3>
          <ul className="lista-paineis">
            {EMERGENCIA.possiveis.map((c, i) => (
              <li key={i}>
                <span className="marcador-q">?</span>
                <div>
                  <div>{c.nome}</div>
                  <Recorte
                    foto={c.foto}
                    recorte={c.recorte}
                    altura={56}
                    onAbrir={onFoto}
                    legenda={c.nome}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h3>O que falta verificar na máquina</h3>
          <ul>
            {EMERGENCIA.faltaVerificar.map((t, i) => (
              <li key={i}>
                <Texto>{t}</Texto>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h3>Referência</h3>
          <p>{EMERGENCIA.referencia}</p>
        </section>
      </div>
      <Rodape estado={estado} ctrl={ctrl} ultimo />
    </>
  );
}

function CartaoVisaoGeral({
  estado,
  ctrl,
  paradas,
}: {
  estado: EstadoTour;
  ctrl: ControladorTour;
  paradas: ParadaTour[];
}) {
  const segundos = Math.max(0, Math.ceil(estado.contagem));
  return (
    <>
      <header className="cartao-cabeca cabeca-geral">
        <div className="cartao-linha1">
          <span className="chip chip-neutro">Visão geral</span>
          <span className="contador">{paradas.length - 1} pontos de risco</span>
        </div>
        <div className="cartao-titulo">
          <h2>{estado.jaRodou ? "Todos os pontos" : "Tour de segurança"}</h2>
        </div>
        {estado.autoReinicio ? (
          <p className="contagem" role="status">
            {estado.jaRodou ? "O tour recomeça" : "O tour começa"} em <strong>{segundos} s</strong>
          </p>
        ) : null}
      </header>
      <div className="cartao-corpo">
        <div className="legenda">
          <span>
            <i style={{ background: CORES.risco.alto }} /> Risco alto
          </span>
          <span>
            <i style={{ background: CORES.risco.medio }} /> Risco médio
          </span>
        </div>
        <ol className="lista-pontos">
          {paradas
            .filter((p): p is Extract<ParadaTour, { tipo: "ponto" }> => p.tipo === "ponto")
            .map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => ctrl.usuario("irParaPonto", p.id)}>
                  <span
                    className="numero numero-p"
                    style={{ background: CORES.risco[p.ponto.nivel] }}
                  >
                    {p.numero}
                  </span>
                  <span>{p.ponto.titulo}</span>
                </button>
              </li>
            ))}
        </ol>
        <p className="dica">
          Arraste para girar, role ou pince para aproximar e toque num pino para abrir o ponto.
        </p>
      </div>
      <footer className="cartao-pe">
        <div className="botoes-cartao">
          <button
            type="button"
            className="btn btn-primario btn-largo"
            onClick={() => ctrl.usuario("recomecar")}
          >
            {Icone.play}
            <span>{estado.jaRodou ? "Ver o tour de novo" : "Começar o tour"}</span>
          </button>
        </div>
        <p className="aviso">{MAQUINA.aviso}</p>
      </footer>
    </>
  );
}

export default function ExtrusaoSeguranca3D({
  machine,
  alreadyConfirmed,
  onCompleteSafety,
  onClose,
}: ExtrusaoSeguranca3DProps) {
  const palcoRef = useRef<HTMLDivElement | null>(null);
  const refBarra = useRef<HTMLElement | null>(null);
  const refCartao = useRef<HTMLElement | null>(null);
  const vizRef = useRef<Visualizador | null>(null);
  const inicioToque = useRef<{ x: number; y: number } | null>(null);

  const [ctrl, setCtrl] = useState<ControladorTour | null>(null);
  const [estado, setEstado] = useState<EstadoTour | null>(null);
  const [carga, setCarga] = useState<{ fracao: number; texto: string } | null>({
    fracao: 0,
    texto: "Preparando a cena 3D",
  });
  const [foto, setFoto] = useState<LightboxData | null>(null);

  const { w, h } = useJanela();
  const celular = w < 520 || (w < 900 && h > w * 1.05);
  const compacta = h < 460;

  useEffect(() => {
    const container = palcoRef.current;
    if (!container) return;

    const viz = new Visualizador(container);
    vizRef.current = viz;
    viz.iniciar();

    let vivo = true;
    let desligar: (() => void) | null = null;
    let segRef: CamadaSeguranca | null = null;
    let tourRef: ControladorTour | null = null;

    viz
      .carregar((fracao, texto) => {
        if (vivo) setCarga({ fracao, texto });
      })
      .then(async () => {
        if (!vivo || viz.destruido) return;
        const seg = new CamadaSeguranca(viz);
        const camTour = new CameraTour(viz);
        const c = new ControladorTour({ viz, camTour, seg });
        segRef = seg;
        tourRef = c;

        desligar = viz.on((tipo, dt) => {
          if (tipo === "quadro" && typeof dt === "number") c.tick(dt);
        });

        viz.controles.addEventListener("start", () => {
          const m = c.estado.modo;
          if ((m === "tour" || m === "emergencia") && !c.estado.pausado && !c.estado.emVoo) {
            c.usuario("pausar");
          }
        });

        c.assinar((st) => {
          if (vivo) setEstado(st);
        });

        setCtrl(c);
        setCarga(null);

        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        if (!vivo || viz.destruido) return;
        await c.visaoGeral({ instantaneo: true });
      });

    return () => {
      vivo = false;
      desligar?.();
      tourRef?.destruir();
      segRef?.destruir();
      viz.destruir();
      if (vizRef.current === viz) vizRef.current = null;
    };
  }, []);

  // Área ocupada pela barra e pelo cartão -> centraliza a cena na área livre
  useLayoutEffect(() => {
    const viz = vizRef.current;
    if (!viz || !ctrl) return;
    const medir = () => {
      if (viz.destruido) return;
      const barra = refBarra.current?.getBoundingClientRect();
      const cartao = refCartao.current?.getBoundingClientRect();
      const topo = barra ? barra.bottom : 0;
      const area: { topo: number; base?: number; direita?: number } = { topo };
      if (cartao) {
        if (celular) area.base = Math.max(0, window.innerHeight - cartao.top);
        else area.direita = Math.max(0, window.innerWidth - cartao.left);
      }
      const ant = viz.areaOcupada || {};
      const mudou =
        Math.abs((ant.topo || 0) - (area.topo || 0)) > 2 ||
        Math.abs((ant.base || 0) - (area.base || 0)) > 2 ||
        Math.abs((ant.direita || 0) - (area.direita || 0)) > 2;
      if (!mudou) return;
      viz.definirAreaOcupada(area);
      if (!ctrl.cam.emVoo && !viz.usuarioMexeu) ctrl.cam.reenquadrar(true);
    };
    medir();
    const ro = new ResizeObserver(medir);
    if (refCartao.current) ro.observe(refCartao.current);
    if (refBarra.current) ro.observe(refBarra.current);
    return () => ro.disconnect();
  }, [ctrl, celular, w, h, estado?.modo]);

  // Teclado: espaço pausa, setas navegam, Escape fecha
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (foto) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest?.("input,textarea")) return;
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (!ctrl) return;
      if (e.code === "Space") {
        e.preventDefault();
        ctrl.usuario("alternarPausa");
      } else if (e.key === "ArrowRight") {
        ctrl.usuario("proxima");
      } else if (e.key === "ArrowLeft") {
        ctrl.usuario("anterior");
      }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [ctrl, foto, onClose]);

  const aoClicarCena = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!ctrl || !vizRef.current) return;
      const id = ctrl.seg.pontoNoClique(e.clientX, e.clientY);
      if (id) ctrl.usuario("irParaPonto", id);
    },
    [ctrl]
  );

  const parada = ctrl && estado && estado.indice >= 0 ? ctrl.paradas[estado.indice] : null;
  const modo = estado?.modo;
  const titulo = `${MAQUINA.nome} · Placa #${machine.numero} (${machine.code})`;

  return (
    <div
      className={`ext-seg-3d-shell ${celular ? "celular" : "larga"} ${compacta ? "compacta" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Treinamento 3D de Segurança - ${machine.label}`}
    >
      <div
        className="palco"
        ref={palcoRef}
        onPointerDown={(e) => {
          inicioToque.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const i = inicioToque.current;
          if (i && Math.hypot(e.clientX - i.x, e.clientY - i.y) < 6) {
            aoClicarCena(e);
          }
        }}
      />

      <header className="barra" ref={refBarra}>
        <div className="marca">
          <span className="marca-icone">{Icone.escudo}</span>
          <div className="marca-texto">
            <h1 title={MAQUINA.funcao}>{titulo}</h1>
            <p>Treinamento 3D animado de segurança · NR-12</p>
          </div>
        </div>

        <div className="controles">
          <button
            type="button"
            className="btn-ctrl btn-compact-icon"
            onClick={() => ctrl?.usuario("alternarPausa")}
            disabled={!ctrl}
            aria-label={estado?.pausado ? "Continuar" : "Pausar"}
          >
            {estado?.pausado ? Icone.play : Icone.pausa}
            <span>{estado?.pausado ? "Continuar" : "Pausar"}</span>
          </button>

          <button
            type="button"
            className="btn-ctrl btn-compact-icon"
            onClick={() => ctrl?.usuario("recomecar")}
            disabled={!ctrl}
            aria-label="Recomeçar"
          >
            {Icone.recomecar}
            <span>Recomeçar</span>
          </button>

          <button
            type="button"
            className={`btn-ctrl btn-compact-icon ${modo === "visaoGeral" ? "ativo" : ""}`}
            onClick={() => ctrl?.usuario("visaoGeral")}
            disabled={!ctrl}
            aria-label="Visão geral"
          >
            {Icone.geral}
            <span>Visão geral</span>
          </button>

          <button
            type="button"
            className="btn-ctrl btn-concluir"
            onClick={onCompleteSafety}
            aria-label={alreadyConfirmed ? "Treinamento confirmado" : "Concluir treinamento"}
          >
            {Icone.check}
            <span>{alreadyConfirmed ? "Concluído" : "Concluir Treinamento"}</span>
          </button>

          <button
            type="button"
            className="btn-ctrl btn-fechar btn-compact-icon"
            onClick={onClose}
            aria-label="Fechar treinamento 3D"
          >
            {Icone.fechar}
            <span>Fechar</span>
          </button>
        </div>
      </header>

      {ctrl && estado && modo !== "inicio" ? (
        <aside
          className={`cartao ${modo === "visaoGeral" ? "cartao-geral" : ""} ${
            parada?.tipo === "ponto" ? `nivel-${parada.ponto.nivel}` : ""
          }`}
          ref={refCartao}
          aria-live="polite"
        >
          {modo === "visaoGeral" ? (
            <CartaoVisaoGeral estado={estado} ctrl={ctrl} paradas={ctrl.paradas} />
          ) : parada?.tipo === "emergencia" ? (
            <CartaoEmergencia
              parada={parada}
              total={ctrl.paradas.length}
              estado={estado}
              ctrl={ctrl}
              onFoto={setFoto}
            />
          ) : parada ? (
            <CartaoPonto
              parada={parada}
              total={ctrl.paradas.length}
              estado={estado}
              ctrl={ctrl}
              onFoto={setFoto}
            />
          ) : null}
        </aside>
      ) : null}

      {estado?.pausado && modo !== "visaoGeral" ? (
        <div className="selo-pausa">Pausado · arraste para girar</div>
      ) : null}

      {carga ? (
        <div className="carregando" role="status">
          <div className="carregando-caixa">
            <div className="giro" />
            <p>Montando: {carga.texto}</p>
            <div className="carregando-barra">
              <span style={{ transform: `scaleX(${carga.fracao})` }} />
            </div>
          </div>
        </div>
      ) : null}

      <Lightbox dados={foto} onFechar={() => setFoto(null)} />
    </div>
  );
}
