"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  CheckCircle2,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  CB_CONSTANTS,
  CB_ETAPAS_IT,
  CB_NOTA_EMERG,
  CB_PARADAS_EMERG,
  CB_PERIGOS,
  CB_TOUR_IT,
  CB_TOUR_SEGURANCA,
} from "@/lib/pcp/cb-safety-it-catalog";
import { IhmScreenSpec, ItStepSpec, SafetyDangerPoint, ZoneBoxOrCyl } from "@/types/pcp";

export interface MaquinaCB3DDados {
  velocidade?: number;
  comprimentoPeca?: number;
  larguraTecido?: number;
  metrosBobina?: number;
  capacidadeBobina?: number;
  pilhaInicial?: number;
  pilhaMax?: number;
  temperaturaCorte?: number;
}

interface MaquinaCB3DProps {
  machineCode?: string;
  modo: "seguranca" | "it";
  dados?: MaquinaCB3DDados;
  fotosBase?: string;
  onCompleteSafety?: () => void;
  onClose?: () => void;
  safetyAlreadyCompleted?: boolean;
}

interface TourController {
  alternar: () => void;
  reiniciar: () => void;
  irParaFim: () => void;
  proximaEtapa: () => void;
  desmontar: () => void;
}

const DEFAULT_DADOS: Required<MaquinaCB3DDados> = {
  velocidade: 30,
  comprimentoPeca: 110,
  larguraTecido: 100,
  metrosBobina: 2140,
  capacidadeBobina: 3000,
  pilhaInicial: 40,
  pilhaMax: 120,
  temperaturaCorte: 380,
};

const {
  ROLO,
  R_CHEIA,
  R_TUBETE,
  ROLO_A,
  ROLO_B,
  ROLO_E,
  BAILARINO,
  ROLO_T,
  MESA,
  X_TRACAO,
  X_RODAS,
  X_CORTE,
  X_PRESSOR,
  X_PILHA,
  TOPO_PILHA,
  ESP_PECA,
  ALT_PALETE,
  Y_TRILHO,
  TILE,
  ESPERA_GERAL,
  PAINEL_C,
} = CB_CONSTANTS;

const COR = {
  fundo: "#e6e3dc",
  chao: "#cbc7bd",
  azul: "#2b5f93",
  azulEsc: "#1f4670",
  amarelo: "#efc21b",
  cinza: "#9aa1a6",
  cinzaEsc: "#3b4247",
  chapa: "#c3c7ca",
  branco: "#e9ebea",
  madeira: "#c99d66",
  tecido: "#f3f1ea",
  alto: "#e0312b",
  medio: "#f08a12",
  seguro: "#1fae5b",
  it: "#2478d6",
};

const suave = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function canvasTex(
  w: number,
  h: number,
  desenha: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  repetir = true
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx) {
    desenha(ctx, w, h);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repetir) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  return t;
}

const texTrama = () =>
  canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = COR.tecido;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 4) {
      g.fillStyle = i % 8 ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.7)";
      g.fillRect(i, 0, 2, h);
      g.fillStyle = i % 8 ? "rgba(0,0,0,0.045)" : "rgba(255,255,255,0.55)";
      g.fillRect(0, i, w, 2);
    }
  });

const texTecidoBigBag = () =>
  canvasTex(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = COR.tecido;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < w; i += 4) {
        g.fillStyle = i % 8 ? "rgba(0,0,0,0.05)" : "rgba(255,255,255,0.7)";
        g.fillRect(i, 0, 2, h);
        g.fillRect(0, i, w, 2);
      }
      g.fillStyle = "rgba(40,40,50,0.55)";
      for (const f of [0.06, 0.1, 0.9, 0.94]) g.fillRect(0, f * h, w, 1.5);
    },
    false
  );

const texTopoBobina = () =>
  canvasTex(
    256,
    256,
    (g, w) => {
      g.fillStyle = "#efede6";
      g.fillRect(0, 0, w, w);
      g.translate(w / 2, w / 2);
      for (let r = 20; r < 128; r += 1.5) {
        g.strokeStyle = `rgba(0,0,0,${0.025 + 0.05 * Math.random()})`;
        g.beginPath();
        g.arc(0, 0, r, 0, Math.PI * 2);
        g.stroke();
      }
      g.fillStyle = "#a87b4f";
      g.beginPath();
      g.arc(0, 0, 21, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#3a3028";
      g.beginPath();
      g.arc(0, 0, 13, 0, Math.PI * 2);
      g.fill();
    },
    false
  );

const texEstriado = () =>
  canvasTex(64, 8, (g, w, h) => {
    for (let i = 0; i < w; i += 4) {
      g.fillStyle = i % 8 ? "#8d969c" : "#d9dee1";
      g.fillRect(i, 0, 4, h);
    }
  });

const texRosca = () =>
  canvasTex(16, 16, (g, w, h) => {
    g.fillStyle = "#7d858a";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#3a4045";
    g.lineWidth = 3;
    for (let i = -16; i < 32; i += 6) {
      g.beginPath();
      g.moveTo(0, i);
      g.lineTo(w, i + 5);
      g.stroke();
    }
  });

const texCorreia = () =>
  canvasTex(32, 8, (g, w, h) => {
    g.fillStyle = "#1c1d1f";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#3a3c40";
    for (let i = 0; i < w; i += 8) g.fillRect(i, 0, 4, h);
  });

const texCorrente = () =>
  canvasTex(8, 32, (g, w, h) => {
    g.fillStyle = "#2b2d30";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#8a9096";
    for (let y = 0; y < h; y += 8) g.fillRect(1, y + 1, w - 2, 5);
  });

const texEsteira = () =>
  canvasTex(32, 32, (g, w, h) => {
    g.fillStyle = "#1f4a3c";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(255,255,255,0.06)";
    for (let i = 0; i < w; i += 8) g.fillRect(i, 0, 2, h);
  });

const texBandeja = () =>
  canvasTex(64, 32, (g, w, h) => {
    g.fillStyle = "#b8bcbf";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#555b60";
    for (let x = 4; x < w; x += 16)
      for (let y = 6; y < h; y += 14) g.fillRect(x, y, 9, 4);
  });

const texPlaca = (texto: string) =>
  canvasTex(
    256,
    140,
    (g, w, h) => {
      g.fillStyle = "#f7f7f5";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#222";
      g.lineWidth = 6;
      g.strokeRect(3, 3, w - 6, h - 6);
      g.fillStyle = "#1b1b1b";
      g.font = "bold 88px system-ui, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(texto, w / 2, h / 2 + 4);
    },
    false
  );

const texAdesivo = (
  cabecalho: string,
  linhas: string[],
  corCab = "#c8261f",
  corTexto = "#ffffff",
  desenharRaio = false
) =>
  canvasTex(
    200,
    150,
    (g, w) => {
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, w, 150);
      g.fillStyle = corCab;
      g.fillRect(6, 6, w - 12, 46);
      g.fillStyle = corTexto;
      g.font = "bold 34px system-ui, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(cabecalho, w / 2, 30);
      g.fillStyle = "#111";
      g.font = "bold 24px system-ui, sans-serif";
      linhas.forEach((l, i) => g.fillText(l, w / 2, 78 + i * 28));
      if (desenharRaio) {
        g.fillStyle = "#eab308";
        g.beginPath();
        g.moveTo(106, 98);
        g.lineTo(88, 122);
        g.lineTo(100, 122);
        g.lineTo(94, 142);
        g.lineTo(116, 114);
        g.lineTo(103, 114);
        g.closePath();
        g.fill();
      }
    },
    false
  );

const texPainel = (temp: number, machineCode: string) =>
  canvasTex(
    280,
    300,
    (g, w, h) => {
      g.fillStyle = "#f1f2f0";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#2b4a8a";
      g.lineWidth = 3;
      g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = "#2b4a8a";
      g.font = "bold 13px system-ui, sans-serif";
      g.textAlign = "center";
      g.fillText("CORTE DE BIG-BAG AUTOMÁTICA", 100, 58);
      g.fillStyle = "#fff";
      g.fillRect(196, 14, 70, 30);
      g.strokeStyle = "#222";
      g.strokeRect(196, 14, 70, 30);
      g.fillStyle = "#111";
      g.font = "bold 18px system-ui, sans-serif";
      g.fillText(machineCode, 231, 35);
      g.fillStyle = "#202428";
      g.fillRect(70, 70, 150, 100);
      g.fillStyle = "#e9eef3";
      g.fillRect(78, 78, 134, 84);
      g.fillStyle = "#8fb6dd";
      for (let i = 0; i < 6; i++) g.fillRect(110, 86 + i * 12, 70, 8);
      g.fillStyle = "#111";
      g.fillRect(28, 210, 56, 40);
      g.font = "bold 16px monospace";
      g.fillStyle = "#ff4a3a";
      g.fillText(String(temp), 56, 228);
      g.fillStyle = "#43e06b";
      g.fillText(String(temp + 55), 56, 246);
      g.fillStyle = "#333";
      g.font = "10px system-ui, sans-serif";
      g.fillText("TEMPERATURA", 56, 264);
      g.fillText("CORTE RETO", 56, 276);
    },
    false
  );

const texContador = () =>
  canvasTex(
    160,
    56,
    (g, w, h) => {
      g.fillStyle = "#0b0b0b";
      g.fillRect(0, 0, w, h);
    },
    false
  );

const texLateralPilha = () =>
  canvasTex(16, 64, (g, w, h) => {
    g.fillStyle = "#f4f2ec";
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) {
      g.fillStyle = `rgba(0,0,0,${0.05 + 0.06 * Math.random()})`;
      g.fillRect(0, y, w, 1);
    }
  });

const texMadeira = () =>
  canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = COR.madeira;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) {
      g.fillStyle = `rgba(90,55,20,${0.08 + 0.1 * Math.random()})`;
      g.fillRect(0, Math.random() * h, w, 1 + Math.random() * 2);
    }
  });

const texTela = () =>
  canvasTex(64, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = COR.amarelo;
    g.lineWidth = 2;
    for (let i = 0; i <= w; i += 8) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, h);
      g.moveTo(0, i);
      g.lineTo(w, i);
      g.stroke();
    }
  });

const texListras = (cor: string) =>
  canvasTex(64, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = cor;
    for (let i = -h; i < w; i += 16) {
      g.beginPath();
      g.moveTo(i, h);
      g.lineTo(i + 8, h);
      g.lineTo(i + 8 + h, 0);
      g.lineTo(i + h, 0);
      g.closePath();
      g.fill();
    }
  });

function texPictograma(tipo: string): THREE.CanvasTexture {
  return canvasTex(
    128,
    116,
    (g) => {
      g.lineJoin = "round";
      g.fillStyle = "#f6c400";
      g.strokeStyle = "#111";
      g.lineWidth = 8;
      g.beginPath();
      g.moveTo(64, 7);
      g.lineTo(122, 109);
      g.lineTo(6, 109);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = "#111";
      g.strokeStyle = "#111";
      g.lineWidth = 5;
      const linha = (pts: [number, number][]) => {
        g.beginPath();
        pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.stroke();
      };
      const poligono = (pts: [number, number][]) => {
        g.beginPath();
        pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.closePath();
        g.fill();
      };
      const circulo = (x: number, y: number, r: number, cheio = false) => {
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        if (cheio) g.fill();
        else g.stroke();
      };
      if (tipo === "eletrico")
        poligono([
          [70, 36],
          [48, 76],
          [62, 76],
          [54, 100],
          [80, 62],
          [66, 62],
          [76, 36],
        ]);
      else if (tipo === "quente") {
        g.fillRect(38, 92, 52, 7);
        for (const x of [48, 64, 80]) {
          g.beginPath();
          g.moveTo(x, 86);
          g.bezierCurveTo(x - 9, 74, x + 9, 64, x, 50);
          g.stroke();
        }
      } else if (tipo === "convergencia") {
        circulo(50, 80, 15);
        circulo(80, 80, 15);
        circulo(50, 80, 3, true);
        circulo(80, 80, 3, true);
        poligono([
          [58, 42],
          [72, 42],
          [65, 60],
        ]);
      } else if (tipo === "enrosco") {
        circulo(64, 78, 18);
        circulo(64, 78, 5, true);
        g.beginPath();
        g.arc(64, 78, 26, -2.6, 0.4);
        g.stroke();
        poligono([
          [88, 82],
          [96, 70],
          [82, 70],
        ]);
      } else if (tipo === "esmagamento") {
        poligono([
          [52, 40],
          [76, 40],
          [76, 60],
          [86, 60],
          [64, 80],
          [42, 60],
          [52, 60],
        ]);
        g.fillRect(36, 88, 56, 9);
      } else if (tipo === "queda") {
        linha([
          [36, 98],
          [36, 84],
          [52, 84],
          [52, 70],
          [68, 70],
          [68, 56],
        ]);
        poligono([
          [80, 54],
          [92, 54],
          [92, 80],
          [100, 80],
          [86, 96],
          [72, 80],
          [80, 80],
        ]);
      } else if (tipo === "carga") {
        linha([
          [64, 36],
          [64, 48],
        ]);
        g.fillRect(48, 48, 32, 22);
        poligono([
          [58, 74],
          [70, 74],
          [70, 86],
          [78, 86],
          [64, 100],
          [50, 86],
          [58, 86],
        ]);
      } else if (tipo === "info") {
        g.clearRect(0, 0, 128, 116);
        g.fillStyle = "#2478d6";
        g.strokeStyle = "#ffffff";
        g.lineWidth = 7;
        circulo(64, 58, 48, true);
        g.beginPath();
        g.arc(64, 58, 48, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = "#ffffff";
        g.font = "bold 64px Georgia, serif";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText("i", 64, 62);
      } else if (tipo === "pneumatico") {
        circulo(64, 78, 21);
        linha([
          [64, 78],
          [76, 64],
        ]);
        circulo(64, 78, 4, true);
        for (let a = -2.6; a <= -0.4; a += 0.55) {
          linha([
            [64 + 15 * Math.cos(a), 78 + 15 * Math.sin(a)],
            [64 + 20 * Math.cos(a), 78 + 20 * Math.sin(a)],
          ]);
        }
      }
    },
    false
  );
}

interface CaminhoTecido {
  pts: { x: number; y: number }[];
  s: number[];
}

function caminhoTecido(
  raioBobina: number,
  yBailarino: number,
  extensao: number
): CaminhoTecido {
  const circ = [
    { x: ROLO.x, y: ROLO.y, r: raioBobina, s: -1 },
    { ...ROLO_A, s: 1 },
    { ...ROLO_B, s: -1 },
    { ...ROLO_E, s: -1 },
    { x: BAILARINO.x, y: yBailarino, r: BAILARINO.r, s: 1 },
    { ...ROLO_T, s: -1 },
    { x: X_CORTE + extensao, y: MESA, r: 0, s: 1 },
  ];
  const pts: { x: number; y: number }[] = [];
  let entrada: { x: number; y: number } | null = null;
  for (let i = 0; i < circ.length - 1; i++) {
    const a = circ[i];
    const b = circ[i + 1];
    const dx0 = b.x - a.x;
    const dy0 = b.y - a.y;
    const d = Math.hypot(dx0, dy0);
    const k = b.s * b.r - a.s * a.r;
    const th = Math.atan2(dy0, dx0) + Math.asin(Math.max(-1, Math.min(1, -k / d)));
    const lx = -Math.sin(th);
    const ly = Math.cos(th);
    const p1 = { x: a.x - a.s * a.r * lx, y: a.y - a.s * a.r * ly };
    const p2 = { x: b.x - b.s * b.r * lx, y: b.y - b.s * b.r * ly };
    if (!entrada) pts.push(p1);
    else {
      const a0 = Math.atan2(entrada.y - a.y, entrada.x - a.x);
      let dA = Math.atan2(p1.y - a.y, p1.x - a.x) - a0;
      if (a.s > 0) while (dA < 0) dA += Math.PI * 2;
      else while (dA > 0) dA -= Math.PI * 2;
      const n = Math.max(2, Math.ceil((Math.abs(dA) * a.r) / 2.5));
      for (let j = 1; j <= n; j++) {
        const ang = a0 + (dA * j) / n;
        pts.push({ x: a.x + a.r * Math.cos(ang), y: a.y + a.r * Math.sin(ang) });
      }
    }
    entrada = p2;
  }
  if (entrada) pts.push(entrada);
  const s = [0];
  for (let i = 1; i < pts.length; i++) {
    s.push(s[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  }
  return { pts, s };
}

function pontoNoCaminho({ pts, s }: CaminhoTecido, alvo: number) {
  if (alvo <= 0) return pts[0];
  for (let i = 1; i < pts.length; i++) {
    if (s[i] >= alvo) {
      const t = (alvo - s[i - 1]) / (s[i] - s[i - 1] || 1);
      return { x: lerp(pts[i - 1].x, pts[i].x, t), y: lerp(pts[i - 1].y, pts[i].y, t) };
    }
  }
  return pts[pts.length - 1];
}

function lerpOff(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): THREE.Vector3 {
  const ra = Math.hypot(a[0], a[2]);
  const rb = Math.hypot(b[0], b[2]);
  const aa = Math.atan2(a[2], a[0]);
  let d = Math.atan2(b[2], b[0]) - aa;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  const ang = aa + d * t;
  const r = lerp(ra, rb, t);
  return new THREE.Vector3(r * Math.cos(ang), lerp(a[1], b[1], t), r * Math.sin(ang));
}

function montarMaquina(
  palco: HTMLDivElement,
  sobre: HTMLDivElement,
  dados: Required<MaquinaCB3DDados>,
  avisar: (estado: {
    tocando: boolean;
    fim: boolean;
    vistosCount: number;
    totalCount: number;
  }) => void,
  modo: "seguranca" | "it",
  fotosBase: string,
  machineCode: string,
  onRevisionNotice: (msg: string) => void
): TourController {
  const IT = modo === "it";
  const PONTOS: Array<(SafetyDangerPoint & { item?: string }) | ItStepSpec> = IT
    ? CB_ETAPAS_IT
    : CB_PERIGOS;
  const ROTEIRO = IT ? CB_TOUR_IT : CB_TOUR_SEGURANCA;
  const V3 = THREE.Vector3;
  const VEL = (dados.velocidade * 100) / 60;
  const COMP = Math.min(140, Math.max(60, dados.comprimentoPeca));
  const LARG = Math.min(120, Math.max(60, dados.larguraTecido));
  const CICLO = COMP / VEL;
  const PILHA_MAX = dados.pilhaMax;

  let W = palco.clientWidth || 800;
  let H = palco.clientHeight || 480;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(W, H);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  palco.insertBefore(renderer.domElement, sobre);

  const cena = new THREE.Scene();
  cena.background = new THREE.Color(COR.fundo);
  cena.fog = new THREE.Fog(COR.fundo, 2200, 6000);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const ambiente = pmrem.fromScene(new RoomEnvironment(), 0.04);
  cena.environment = ambiente.texture;
  cena.environmentIntensity = 0.6;

  const cam = new THREE.PerspectiveCamera(38, W / H, 2, 14000);
  const sol = new THREE.DirectionalLight(0xffffff, 1.7);
  sol.position.set(-250, 900, 550);
  sol.target.position.set(330, 0, 0);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, {
    left: -700,
    right: 700,
    top: 700,
    bottom: -700,
    near: 100,
    far: 2400,
  });
  sol.shadow.bias = -0.0004;
  cena.add(sol, sol.target, new THREE.HemisphereLight(0xffffff, 0x9a958c, 0.55));

  const texturas: THREE.Texture[] = [];
  const T = <Tex extends THREE.Texture>(t: Tex): Tex => {
    texturas.push(t);
    return t;
  };
  const padrao = (cor: string | number, rough = 0.55, metal = 0.25, extra: Record<string, unknown> = {}) =>
    new THREE.MeshStandardMaterial({ color: cor, roughness: rough, metalness: metal, ...extra });

  const texTec = T(texTrama());
  const texPeca = T(texTecidoBigBag());
  const texLat = T(texLateralPilha());
  const texCorr = T(texCorreia());
  const texCad = T(texCorrente());
  texCad.repeat.set(1, 20);
  const texEst = T(texEsteira());
  texEst.repeat.set(3, 4);

  const mat = {
    azul: padrao(COR.azul, 0.5, 0.3),
    azulEsc: padrao(COR.azulEsc, 0.5, 0.3),
    amarelo: padrao(COR.amarelo, 0.45, 0.15),
    cinza: padrao(COR.cinza, 0.4, 0.6),
    cinzaEsc: padrao(COR.cinzaEsc, 0.5, 0.4),
    chapa: padrao(COR.chapa, 0.45, 0.5),
    aco: padrao("#a9b0b5", 0.3, 0.85),
    cromado: padrao("#dfe3e6", 0.18, 1),
    branco: padrao(COR.branco, 0.6, 0.05),
    quadro: padrao("#cfd1cc", 0.65, 0.1),
    preto: padrao("#1d1f21", 0.6, 0.2),
    borracha: padrao("#141516", 0.85, 0),
    verdeRoda: padrao("#6fc7a6", 0.6, 0),
    latao: padrao("#c9a24a", 0.35, 0.8),
    tubete: padrao("#a87b4f", 0.85, 0),
    vermelho: padrao("#c62a22", 0.4, 0.1),
    mangueira: padrao("#3a8ed8", 0.4, 0.05),
    mangueiraVerde: padrao("#2f8f8a", 0.4, 0.05),
    estriado: padrao("#ffffff", 0.3, 0.9, { map: T(texEstriado()) }),
    rosca: padrao("#ffffff", 0.35, 0.8, { map: T(texRosca()) }),
    bandeja: padrao("#ffffff", 0.5, 0.5, { map: T(texBandeja()) }),
    madeira: padrao("#ffffff", 0.85, 0, { map: T(texMadeira()) }),
    tela: padrao("#ffffff", 0.45, 0.15, {
      map: T(texTela()),
      transparent: true,
      alphaTest: 0.3,
      side: THREE.DoubleSide,
    }),
    lamina: padrao("#7a3b1c", 0.35, 0.6, {
      emissive: new THREE.Color("#ff6a1a"),
      emissiveIntensity: 0,
    }),
    plastico: padrao("#ffffff", 0.25, 0, {
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
    verde: padrao("#0f3d1c", 0.3, 0, {
      emissive: new THREE.Color("#25e05a"),
      emissiveIntensity: 1.2,
    }),
    tecido: padrao("#ffffff", 0.75, 0, { map: texTec, side: THREE.DoubleSide }),
    peca: padrao("#ffffff", 0.75, 0, { map: texPeca, side: THREE.DoubleSide }),
    pilhaLado: padrao("#ffffff", 0.8, 0, { map: texLat }),
    correia: padrao("#ffffff", 0.7, 0.1, { map: texCorr }),
    corrente: padrao("#ffffff", 0.4, 0.8, { map: texCad }),
    esteira: padrao("#ffffff", 0.8, 0, { map: texEst }),
  };

  const add = <Obj extends THREE.Object3D>(m: Obj, pai: THREE.Object3D = cena): Obj => {
    m.castShadow = true;
    m.receiveShadow = true;
    pai.add(m);
    return m;
  };
  const caixa = (
    w: number,
    h: number,
    d: number,
    material: THREE.Material | THREE.Material[],
    x: number,
    y: number,
    z: number,
    pai?: THREE.Object3D
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.set(x, y, z);
    return add(m, pai);
  };
  const eixoX = new V3(1, 0, 0);
  const viga = (
    a: [number, number, number],
    b: [number, number, number],
    e: number,
    material: THREE.Material,
    pai?: THREE.Object3D
  ) => {
    const A = new V3(...a);
    const B = new V3(...b);
    const m = new THREE.Mesh(new THREE.BoxGeometry(A.distanceTo(B), e, e), material);
    m.position.copy(A).add(B).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(eixoX, B.clone().sub(A).normalize());
    return add(m, pai);
  };
  const cilZ = (
    r: number,
    len: number,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    pai?: THREE.Object3D,
    seg = 32
  ) => {
    const g = new THREE.CylinderGeometry(r, r, len, seg);
    g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, material);
    m.position.set(x, y, z);
    return add(m, pai);
  };
  const cilX = (
    r: number,
    len: number,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    pai?: THREE.Object3D,
    seg = 24
  ) => {
    const g = new THREE.CylinderGeometry(r, r, len, seg);
    g.rotateZ(Math.PI / 2);
    const m = new THREE.Mesh(g, material);
    m.position.set(x, y, z);
    return add(m, pai);
  };
  const cilY = (
    r: number,
    len: number,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    pai?: THREE.Object3D,
    seg = 24
  ) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), material);
    m.position.set(x, y, z);
    return add(m, pai);
  };
  const placa = (
    tex: THREE.CanvasTexture,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    ry = 0
  ) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: T(tex), roughness: 0.6 })
    );
    m.position.set(x, y, z);
    m.rotation.y = ry;
    cena.add(m);
    return m;
  };
  const motorRedutor = (x: number, y: number, z: number, eixoMotor: "x" | "z" = "x") => {
    caixa(16, 16, 14, mat.cinza, x, y, z);
    cilY(6, 6, mat.cinza, x, y + 10, z);
    if (eixoMotor === "x") {
      cilX(8, 24, mat.cinza, x - 20, y, z, undefined, 20);
      cilX(8.6, 4, mat.cinzaEsc, x - 33, y, z, undefined, 20);
      caixa(9, 6, 8, mat.cinzaEsc, x - 20, y + 10, z);
    } else {
      cilZ(8, 24, mat.cinza, x, y, z + 20, undefined, 20);
      cilZ(8.6, 4, mat.cinzaEsc, x, y, z + 33, undefined, 20);
    }
  };
  const mangueiraEspiral = (
    x0: number,
    x1: number,
    y: number,
    z: number,
    raio = 3.5,
    voltas = 18,
    material: THREE.Material = mat.mangueira
  ) => {
    const pts: THREE.Vector3[] = [];
    const n = voltas * 16;
    for (let i = 0; i <= n; i++) {
      const a = (i / 16) * Math.PI * 2;
      pts.push(new V3(lerp(x0, x1, i / n), y + raio * Math.cos(a), z + raio * Math.sin(a)));
    }
    add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), voltas * 20, 0.7, 6), material));
  };
  const mangueiraLivre = (
    pontos: [number, number, number][],
    material: THREE.Material = mat.mangueira,
    r = 0.6
  ) =>
    add(
      new THREE.Mesh(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(pontos.map((p) => new V3(...p))),
          40,
          r,
          6
        ),
        material
      )
    );
  const cilindroPneu = (x: number, y: number, z: number, curso = 18) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    cena.add(g);
    caixa(7, curso, 7, mat.aco, 0, curso / 2, 0, g);
    caixa(8, 2, 8, mat.cinzaEsc, 0, curso, 0, g);
    const haste = cilY(1.2, curso, mat.cromado, 0, 0, 0, g, 10);
    return { g, haste, curso };
  };
  const botaoEmergencia = (
    x: number,
    y: number,
    z: number,
    ry = 0,
    pai: THREE.Object3D = cena,
    base: THREE.Material = mat.amarelo
  ) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    pai.add(g);
    caixa(9, 9, 5, base, 0, 0, 0, g);
    cilZ(1.6, 3, mat.preto, 0, 0, 3.5, g, 12);
    cilZ(4, 2.4, mat.vermelho, 0, 0, 5.5, g, 20);
    return g;
  };
  const protecao = (x: number, y: number, z: number, w: number, h: number, d: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    cena.add(g);
    const e = 2.5;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        viga([(sx * w) / 2, -h / 2, (sz * d) / 2], [(sx * w) / 2, h / 2, (sz * d) / 2], e, mat.amarelo, g);
      }
    }
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        viga([-w / 2, (sy * h) / 2, (sz * d) / 2], [w / 2, (sy * h) / 2, (sz * d) / 2], e, mat.amarelo, g);
      }
    }
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        viga([(sx * w) / 2, (sy * h) / 2, -d / 2], [(sx * w) / 2, (sy * h) / 2, d / 2], e, mat.amarelo, g);
      }
    }
    for (const [pw, ph, px, pz, ry] of [
      [w, h, 0, d / 2, 0],
      [w, h, 0, -d / 2, 0],
      [d, h, -w / 2, 0, Math.PI / 2],
      [d, h, w / 2, 0, Math.PI / 2],
    ] as [number, number, number, number, number][]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), mat.tela);
      m.position.set(px, 0, pz);
      m.rotation.y = ry;
      g.add(m);
    }
    return g;
  };

  // Chao e faixas amarelas
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), padrao(COR.chao, 0.95, 0));
  chao.rotation.x = -Math.PI / 2;
  chao.receiveShadow = true;
  cena.add(chao);
  const faixa = (x: number, z: number, w: number, d: number, cor = COR.amarelo) => {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), padrao(cor, 0.7, 0));
    f.rotation.x = -Math.PI / 2;
    f.position.set(x, 0.3, z);
    f.receiveShadow = true;
    cena.add(f);
  };
  faixa(300, -240, 1140, 5);
  faixa(300, 250, 1140, 5);
  faixa(-270, 5, 5, 490);
  faixa(870, 5, 5, 490);

  // Desbobinador com fusos
  for (const z of [-80, 80]) {
    viga([-80, 4, z], [345, 4, z], 8, mat.azul);
    for (const x of [-26, 26]) {
      const fuso = cilY(2.6, 120, mat.rosca, x, 64, z * 1.1, undefined, 14);
      const fusoMat = fuso.material as THREE.MeshStandardMaterial;
      fusoMat.map?.repeat.set(1, 20);
      viga([x, 4, z * 1.1], [x, 6, z], 6, mat.azul);
    }
    viga([-34, 126, z * 1.1], [34, 126, z * 1.1], 8, mat.azul);
    motorRedutor(0, 138, z * 1.1, "x");
    caixa(64, 10, 10, mat.azulEsc, 0, ROLO.y, z * 1.1);
    caixa(16, 14, 14, mat.cinzaEsc, 0, ROLO.y, z * 1.1);
    viga([-34, 4, z * 1.1], [-34, 126, z * 1.1], 6, mat.azul);
    viga([34, 4, z * 1.1], [34, 126, z * 1.1], 6, mat.azul);
  }
  for (const x of [-80, 210]) viga([x, 4, -80], [x, 4, 80], 8, mat.azul);
  viga([-34, 4, -88], [-34, 4, 88], 6, mat.azul);
  viga([34, 4, -88], [34, 4, 88], 6, mat.azul);
  caixa(250, 4, 14, mat.bandeja, 80, 6, 0);

  // Bobina em uso
  const bobina = new THREE.Group();
  bobina.position.set(ROLO.x, ROLO.y, 0);
  cena.add(bobina);
  const texTopo = T(texTopoBobina());
  const matTopo = padrao("#ffffff", 0.85, 0, { map: texTopo });
  const texLadoBobina = T(texTrama());
  texLadoBobina.repeat.set(12, LARG / TILE);
  const matLadoBobina = padrao("#ffffff", 0.8, 0, { map: texLadoBobina });
  const geoBobina = new THREE.CylinderGeometry(1, 1, LARG, 64, 1);
  geoBobina.rotateX(Math.PI / 2);
  const corpoBobina = add(new THREE.Mesh(geoBobina, [matLadoBobina, matTopo, matTopo]), bobina);
  cilZ(R_TUBETE, LARG + 10, mat.tubete, 0, 0, 0, bobina);
  cilZ(4, 200, mat.aco, 0, 0, 0, bobina);
  for (const z of [-1, 1]) {
    cilZ(8, 14, mat.aco, 0, 0, z * (LARG / 2 + 14), bobina, 20);
    cilZ(10, 4, mat.cinzaEsc, 0, 0, z * (LARG / 2 + 22), bobina, 8);
  }
  cilZ(12, 1.6, mat.aco, 0, 0, -97, bobina, 32);
  cilZ(4, 6, mat.cinzaEsc, 0, 0, -97, bobina, 12);
  caixa(9, 12, 6, mat.vermelho, 0, ROLO.y + 10, -97);
  caixa(4, 18, 4, mat.cinzaEsc, 0, ROLO.y + 18, -97);
  cilX(7, 20, mat.cinza, 0, ROLO.y - 26, -100, undefined, 18);
  for (const z of [-88, 88]) {
    caixa(16, 6, 12, mat.cinzaEsc, -66, 24, z);
    caixa(3, 12, 12, mat.cinzaEsc, -73, 32, z);
    caixa(3, 12, 12, mat.cinzaEsc, -59, 32, z);
    viga([-66, 4, z], [-66, 21, z], 6, mat.azul);
  }
  cilZ(4, 200, mat.aco, -66, 30, 0);
  cilZ(12, 1.6, mat.aco, -66, 30, -97, undefined, 32);
  caixa(9, 12, 6, mat.vermelho, -66, 40, -97);

  // Bobina reserva no chao
  const reserva = new THREE.Group();
  reserva.position.set(-200, 52, 40);
  cena.add(reserva);
  const geoRes = new THREE.CylinderGeometry(50, 50, LARG, 48);
  geoRes.rotateX(Math.PI / 2);
  add(new THREE.Mesh(geoRes, [matLadoBobina, matTopo, matTopo]), reserva);
  const geoPlast = new THREE.CylinderGeometry(52.5, 52.5, LARG + 14, 48, 1, true);
  geoPlast.rotateX(Math.PI / 2);
  reserva.add(new THREE.Mesh(geoPlast, mat.plastico));
  caixa(7, 30, 0.6, mat.tubete, -20, 38, 59.5, reserva).rotation.z = 0.5;

  // Quadro dos rolos estriados
  for (const z of [-80, 80]) {
    viga([162, 4, z], [162, 200, z], 9, mat.azul);
    viga([162, 40, z], [210, 4, z], 6, mat.azul);
    caixa(12, 14, 10, mat.cinzaEsc, ROLO_A.x, ROLO_A.y, z);
    caixa(12, 14, 10, mat.cinzaEsc, ROLO_B.x, ROLO_B.y, z);
    viga([ROLO_A.x, ROLO_A.y, z], [ROLO_B.x, ROLO_B.y, z], 6, mat.azul);
    viga([162, 200, z], [250, 200, z], 7, mat.azul);
  }
  viga([162, 200, -80], [162, 200, 80], 8, mat.azul);
  const roloA = cilZ(ROLO_A.r, LARG + 34, mat.estriado, ROLO_A.x, ROLO_A.y, 0);
  const roloB = cilZ(ROLO_B.r, LARG + 34, mat.estriado, ROLO_B.x, ROLO_B.y, 0);
  for (const r of [ROLO_A, ROLO_B]) cilZ(2.5, LARG + 60, mat.aco, r.x, r.y, 0);
  const volante = new THREE.Group();
  volante.position.set(ROLO_B.x, ROLO_B.y, 92);
  cena.add(volante);
  add(new THREE.Mesh(new THREE.TorusGeometry(9, 1.3, 10, 28), mat.preto), volante);
  for (let i = 0; i < 3; i++) {
    const r = caixa(18, 1.4, 1.4, mat.preto, 0, 0, 0, volante);
    r.rotation.z = (i / 3) * Math.PI;
  }
  mangueiraEspiral(166, 246, 205, -78);
  const placaCB = new THREE.MeshBasicMaterial({ map: T(texPlaca(machineCode)) });
  const pCB = new THREE.Mesh(new THREE.PlaneGeometry(30, 16), placaCB);
  pCB.position.set(190, 212, 82);
  cena.add(pCB);

  // Acumulador (pulmao)
  const ac = { x0: 245, x1: 335, z: 82, alt: 232 };
  for (const x of [ac.x0, ac.x1])
    for (const z of [-ac.z, ac.z]) viga([x, 0, z], [x, ac.alt, z], 8, mat.azul);
  for (const z of [-ac.z, ac.z]) {
    viga([ac.x0, ac.alt, z], [ac.x1, ac.alt, z], 7, mat.azul);
    viga([ac.x0, 6, z], [ac.x1, 6, z], 8, mat.azul);
    viga([ac.x0, 120, z], [ac.x1, 120, z], 5, mat.azul);
  }
  for (const x of [ac.x0, ac.x1]) {
    viga([x, ac.alt, -ac.z], [x, ac.alt, ac.z], 7, mat.azul);
    viga([x, 6, -ac.z], [x, 6, ac.z], 8, mat.azul);
  }
  const roloE = cilZ(ROLO_E.r, LARG + 26, mat.branco, ROLO_E.x, ROLO_E.y, 0);
  const roloT = cilZ(ROLO_T.r, LARG + 26, mat.branco, ROLO_T.x, ROLO_T.y, 0);
  for (const r of [ROLO_E, ROLO_T]) {
    for (const z of [-ac.z + 6, ac.z - 6]) caixa(10, 10, 8, mat.cinzaEsc, r.x, r.y, z);
  }
  protecao(277, 205, 0, 86, 36, ac.z * 2 + 4);
  placa(texAdesivo("CUIDADO", ["RISCO DE", "ESMAGAMENTO", "DAS MÃOS"], "#f2c200", "#111"), 16, 12, ac.x0 - 2, 205, ac.z + 3, 0);
  placa(texAdesivo("CUIDADO", ["RISCO DE", "ESMAGAMENTO", "DAS MÃOS"], "#f2c200", "#111"), 16, 12, ac.x1 + 2, 205, ac.z + 3, 0);
  for (const z of [-ac.z + 4, ac.z - 4]) viga([BAILARINO.x, 10, z], [BAILARINO.x, 118, z], 3, mat.cinza);
  const bailarino = new THREE.Group();
  cena.add(bailarino);
  cilZ(BAILARINO.r * 0.35, LARG + 30, mat.aco, 0, 0, 0, bailarino);
  cilZ(BAILARINO.r, LARG + 14, mat.cromado, 0, 0, 0, bailarino);
  for (const z of [-ac.z + 4, ac.z - 4]) caixa(10, 12, 8, mat.cinzaEsc, 0, 0, z, bailarino);
  const molaGas = add(new THREE.Mesh(new THREE.BoxGeometry(1, 3.4, 3.4), mat.aco));
  const molaFixo = new V3(ac.x1 - 6, 14, -ac.z + 9);
  const alavanca = add(new THREE.Mesh(new THREE.BoxGeometry(1, 3, 5), mat.cinzaEsc));
  const pivoAlavanca = new V3(ac.x0 + 8, 58, -ac.z + 9);
  caixa(6, 6, 6, mat.cinzaEsc, pivoAlavanca.x, pivoAlavanca.y, pivoAlavanca.z);
  cilZ(6, 18, padrao("#2d5fa8", 0.5, 0.3), ROLO_T.x, ROLO_T.y, -ac.z - 12, undefined, 18);
  caixa(9, 20, 6, mat.cinza, ac.x0 - 2, 128, ac.z + 7);
  cilZ(2.2, 3, mat.preto, ac.x0 - 2, 134, ac.z + 11, undefined, 12);
  cilZ(2.2, 2, mat.vermelho, ac.x0 - 2, 122, ac.z + 10.5, undefined, 12);

  // Painel de comando com tela IHM
  const painel = new THREE.Group();
  painel.position.set(219, 150, ac.z + 12);
  cena.add(painel);
  caixa(70, 76, 14, mat.branco, 0, 0, 0, painel);
  const facePainel = new THREE.Mesh(
    new THREE.PlaneGeometry(68, 74),
    new THREE.MeshStandardMaterial({ map: T(texPainel(dados.temperaturaCorte, machineCode)), roughness: 0.6 })
  );
  facePainel.position.z = 7.1;
  painel.add(facePainel);
  const cvTela = document.createElement("canvas");
  cvTela.width = 320;
  cvTela.height = 200;
  const ctxTela = cvTela.getContext("2d");
  const texTelaPainel = T(new THREE.CanvasTexture(cvTela));
  texTelaPainel.colorSpace = THREE.SRGBColorSpace;
  const telaPainel = new THREE.Mesh(
    new THREE.PlaneGeometry(32, 20),
    new THREE.MeshBasicMaterial({ map: texTelaPainel })
  );
  telaPainel.position.set(-1, 6, 7.3);
  painel.add(telaPainel);
  for (const [bx, by, cor] of [
    [26, 16, "#2a6fe0"],
    [26, 4, "#e7b31a"],
    [26, -8, "#1f9a4a"],
  ] as [number, number, string][]) {
    cilZ(
      2.6,
      2,
      padrao(cor, 0.4, 0, { emissive: new THREE.Color(cor), emissiveIntensity: cor === "#2a6fe0" ? 0.8 : 0.1 }),
      bx,
      by,
      8,
      painel,
      16
    );
  }
  for (let i = 0; i < 6; i++) cilZ(1.8, 2, padrao("#1f9a4a", 0.4, 0), 40, 26 - i * 9, 4, painel, 12);
  caixa(8, 58, 5, mat.branco, 40, 4, 2, painel);
  botaoEmergencia(CB_PARADAS_EMERG[0].pos[0] - 219, CB_PARADAS_EMERG[0].pos[1] - 150, 8, 0, painel);
  viga([ac.x0, 150, ac.z + 4], [ac.x0 - 2, 150, ac.z + 4], 6, mat.cinza);

  // Contador andon
  const texCont = T(texContador());
  const ctxCont = texCont.image.getContext("2d");
  viga([ac.x1 - 20, ac.alt, 0], [ac.x1 - 20, ac.alt + 34, 0], 4, mat.cinzaEsc);
  caixa(64, 22, 6, mat.preto, ac.x1 - 20, ac.alt + 44, 0);
  const telaCont = new THREE.Mesh(new THREE.PlaneGeometry(60, 20), new THREE.MeshBasicMaterial({ map: texCont }));
  telaCont.position.set(ac.x1 - 20, ac.alt + 44, 3.2);
  cena.add(telaCont);
  const telaCont2 = telaCont.clone();
  telaCont2.position.z = -3.2;
  telaCont2.rotation.y = Math.PI;
  cena.add(telaCont2);
  const desenharContador = (n: number) => {
    if (!ctxCont) return;
    ctxCont.fillStyle = "#0b0b0b";
    ctxCont.fillRect(0, 0, 160, 56);
    ctxCont.fillStyle = "#ff3b2f";
    ctxCont.font = "bold 40px monospace";
    ctxCont.textAlign = "center";
    ctxCont.textBaseline = "middle";
    ctxCont.fillText(String(n).padStart(4, "0"), 54, 30);
    ctxCont.fillStyle = "#1fd35a";
    ctxCont.fillRect(110, 6, 44, 44);
    texCont.needsUpdate = true;
  };

  // Corpo: tracao e corte
  const corpo = { x0: 345, x1: 545, z: 85, alt: MESA - 4 };
  for (const x of [corpo.x0, corpo.x1])
    for (const z of [-corpo.z, corpo.z]) viga([x, 4, z], [x, corpo.alt, z], 9, mat.azul);
  for (const z of [-corpo.z, corpo.z]) {
    viga([corpo.x0, corpo.alt, z], [corpo.x1, corpo.alt, z], 8, mat.azul);
    viga([corpo.x0, 110, z], [corpo.x1, 110, z], 7, mat.azul);
    viga([corpo.x0, 30, z], [corpo.x1, 30, z], 7, mat.azul);
    viga([corpo.x0 + 10, 30, z], [corpo.x0 + 100, 110, z], 5, mat.azul);
  }
  for (const x of [corpo.x0, 440, corpo.x1]) viga([x, corpo.alt, -corpo.z], [x, corpo.alt, corpo.z], 8, mat.azul);
  caixa(140, 3, LARG + 40, mat.chapa, 405, MESA - 2.5, 0);
  caixa(200, 60, 2, mat.chapa, 445, 150, -corpo.z - 2);
  const tracaoCima = cilZ(6, LARG + 30, mat.borracha, X_TRACAO, MESA + 6, 0);
  const tracaoBaixo = cilZ(6, LARG + 30, mat.aco, X_TRACAO, MESA - 6, 0);
  viga([X_TRACAO, corpo.alt, -corpo.z], [X_TRACAO, MESA + 42, -corpo.z], 7, mat.azul);
  viga([X_TRACAO, corpo.alt, corpo.z], [X_TRACAO, MESA + 42, corpo.z], 7, mat.azul);
  viga([X_TRACAO, MESA + 42, -corpo.z], [X_TRACAO, MESA + 42, corpo.z], 7, mat.azul);
  const cilTracao = [-58, 58].map((z) => cilindroPneu(X_TRACAO, MESA + 10, z, 22));
  const xReg = X_CORTE - 44;
  caixa(6, 14, 6, mat.cinza, xReg, MESA - 14, corpo.z + 8);
  cilZ(4, 2, mat.branco, xReg, MESA - 4, corpo.z + 12, undefined, 16);
  cilY(3, 6, mat.mangueira, xReg, MESA - 2, corpo.z + 8, undefined, 12);
  mangueiraLivre(
    [
      [xReg, MESA - 20, corpo.z + 8],
      [xReg - 16, MESA - 40, corpo.z + 20],
      [xReg - 46, MESA - 30, corpo.z + 10],
      [X_TRACAO - 10, MESA + 30, corpo.z],
    ],
    mat.mangueiraVerde
  );
  botaoEmergencia(...CB_PARADAS_EMERG[1].pos, 0, cena, mat.branco);
  placa(texAdesivo("PERIGO", ["RISCO DE", "CORTE"]), 14, 10.5, X_CORTE - 12, MESA - 14, corpo.z + 5, 0);
  placa(texAdesivo("CUIDADO", ["LÂMINA DE", "CORTE QUENTE"], "#c8261f"), 12, 9, X_CORTE - 12, MESA - 28, corpo.z + 5, 0);
  caixa(40, 30, 2, mat.chapa, X_CORTE - 20, MESA - 20, corpo.z + 3);
  caixa(12, 7, 5, padrao("#f1ece0", 0.7, 0), X_CORTE - 30, MESA - 30, corpo.z + 6.5);
  for (let i = 0; i < 3; i++) cilZ(1, 2, mat.latao, X_CORTE - 34 + i * 4, MESA - 30, corpo.z + 9.5, undefined, 8);
  mangueiraLivre(
    [
      [X_CORTE - 34, MESA - 33, corpo.z + 9],
      [X_CORTE - 38, MESA - 44, corpo.z + 12],
      [X_CORTE - 50, MESA - 60, corpo.z + 6],
    ],
    mat.vermelho,
    0.5
  );
  mangueiraLivre(
    [
      [X_CORTE - 26, MESA - 33, corpo.z + 9],
      [X_CORTE - 24, MESA - 46, corpo.z + 12],
      [X_CORTE - 30, MESA - 62, corpo.z + 6],
    ],
    mat.preto,
    0.5
  );
  const engrenagem = new THREE.Group();
  engrenagem.position.set(X_CORTE - 40, MESA + 14, -corpo.z - 8);
  cena.add(engrenagem);
  cilZ(8, 3, mat.cinzaEsc, 0, 0, 0, engrenagem, 24);
  for (let i = 0; i < 16; i++) {
    const d = caixa(2.4, 2.4, 3, mat.cinzaEsc, 0, 0, 0, engrenagem);
    const a = (i / 16) * Math.PI * 2;
    d.position.set(Math.cos(a) * 9, Math.sin(a) * 9, 0);
    d.rotation.z = a;
  }
  cilZ(1.6, 30, mat.aco, X_CORTE - 40, MESA + 14, -corpo.z + 6);
  cilZ(5, 22, mat.borracha, X_CORTE - 40, MESA + 14, -corpo.z + 14);
  viga([X_CORTE - 40, MESA + 14, -corpo.z - 12], [X_CORTE - 58, MESA + 30, -corpo.z - 12], 2.4, mat.cinzaEsc);
  cilindroPneu(X_CORTE - 60, MESA - 4, -corpo.z - 12, 22);

  // Rodas verdes
  const eixoRodas = new THREE.Group();
  eixoRodas.position.set(X_RODAS, MESA + 6, 0);
  cena.add(eixoRodas);
  cilZ(2.4, LARG + 40, mat.aco, 0, 0, 0, eixoRodas);
  for (let i = 0; i < 6; i++)
    cilZ(6, 6, mat.verdeRoda, 0, 0, -LARG / 2 + 8 + (i * (LARG - 16)) / 5, eixoRodas, 20);
  const cilRodas = [-40, 0, 40].map((z) => cilindroPneu(X_RODAS, MESA + 14, z, 16));

  // Portico do corte
  for (const z of [-corpo.z, corpo.z]) viga([X_CORTE, corpo.alt, z], [X_CORTE, MESA + 58, z], 8, mat.azul);
  viga([X_CORTE, MESA + 58, -corpo.z], [X_CORTE, MESA + 58, corpo.z], 8, mat.azul);
  caixa(10, 8, LARG + 50, mat.cinzaEsc, X_CORTE, MESA + 16, 0);
  const lamina = caixa(2, 10, LARG + 20, mat.lamina, X_CORTE, MESA + 9, 0);
  const cilCorte = [-48, 48].map((z) => cilindroPneu(X_CORTE, MESA + 22, z, 24));
  for (const c of cilCorte) caixa(9, 4, 9, mat.latao, 0, 6, 0, c.g);
  protecao(X_CORTE - 2, MESA + 20, -corpo.z + 26, 40, 34, 36);
  mangueiraLivre(
    [
      [X_CORTE, MESA + 50, -48],
      [X_CORTE - 20, MESA + 70, -20],
      [X_CORTE - 50, MESA + 62, 30],
      [X_TRACAO, MESA + 44, 58],
    ],
    mat.mangueiraVerde
  );

  // Esteira de saida e braco pressor
  const est = { x0: X_CORTE + 6, x1: 565 };
  caixa(est.x1 - est.x0, 5, LARG + 20, mat.esteira, (est.x0 + est.x1) / 2, MESA - 3, 0);
  for (const x of [est.x0, est.x1]) cilZ(3, LARG + 26, mat.aco, x, MESA - 3, 0);
  for (const z of [-corpo.z, corpo.z])
    viga([X_PRESSOR + 22, corpo.alt, z], [X_PRESSOR + 22, MESA + 62, z], 7, mat.azul);
  viga([X_PRESSOR + 22, MESA + 62, -corpo.z], [X_PRESSOR + 22, MESA + 62, corpo.z], 7, mat.azul);
  const braco = new THREE.Group();
  braco.position.set(X_PRESSOR + 22, MESA + 40, 0);
  cena.add(braco);
  cilZ(1.6, corpo.z * 2, mat.aco, 0, 0, 0, braco);
  for (const z of [-48, 48]) viga([0, 0, z], [-46, -24, z], 3, mat.cinzaEsc, braco);
  cilZ(1.4, 110, mat.aco, -46, -24, 0, braco);
  const rolosPretos = [-24, 24].map((z) => cilZ(6.5, 12, mat.borracha, -46, -24, z, braco, 20));
  const cilBraco = cilindroPneu(X_PRESSOR - 4, MESA + 40, 0, 20);

  // Plataforma e escada do operador
  const plat = { x0: 380, x1: 520, z0: 100, z1: 168, y: 78 };
  const pzc = (plat.z0 + plat.z1) / 2;
  caixa(plat.x1 - plat.x0, 4, plat.z1 - plat.z0, mat.azulEsc, (plat.x0 + plat.x1) / 2, plat.y, pzc);
  for (const x of [plat.x0 + 3, plat.x1 - 3])
    for (const z of [plat.z0 + 3, plat.z1 - 3]) viga([x, 0, z], [x, plat.y, z], 4, mat.azul);
  for (let i = 0; i < 4; i++)
    caixa(15, 3, 58, mat.azulEsc, plat.x1 + 10 + i * 16, plat.y - (i + 1) * 15.6, pzc);
  for (const z of [plat.z0 + 5, plat.z1 - 5])
    viga([plat.x1, plat.y, z], [plat.x1 + 70, 0, z], 4, mat.azul);
  const gc = plat.y + 100;
  for (const x of [plat.x0, (plat.x0 + plat.x1) / 2, plat.x1])
    viga([x, plat.y, plat.z1], [x, gc, plat.z1], 3, mat.amarelo);
  viga([plat.x0, plat.y, plat.z0], [plat.x0, gc, plat.z0], 3, mat.amarelo);
  for (const y of [gc, plat.y + 50]) {
    viga([plat.x0, y, plat.z1], [plat.x1, y, plat.z1], 3, mat.amarelo);
    viga([plat.x0, y, plat.z0], [plat.x0, y, plat.z1], 3, mat.amarelo);
  }
  for (const z of [plat.z0 + 5, plat.z1 - 5]) {
    viga([plat.x1, plat.y, z], [plat.x1, gc, z], 3, mat.amarelo);
    viga([plat.x1, gc, z], [plat.x1 + 70, 100, z], 3, mat.amarelo);
    viga([plat.x1 + 70, 0, z], [plat.x1 + 70, 100, z], 3, mat.amarelo);
  }

  // Quadro eletrico e reservatorio de ar
  const qe = { x: 420, z: -168 };
  caixa(140, 186, 44, mat.quadro, qe.x, 93, qe.z);
  caixa(1.2, 176, 1, mat.cinzaEsc, qe.x, 93, qe.z - 22.4);
  for (const dx of [-30, 30]) {
    caixa(16, 20, 1.5, mat.cinza, qe.x + dx, 60, qe.z - 22.6);
    caixa(3, 14, 3, mat.cinzaEsc, qe.x + (dx > 0 ? -6 : 6), 100, qe.z - 23);
  }
  placa(texAdesivo("PERIGO", ["380V"], "#c8261f", "#ffffff", true), 18, 13.5, qe.x - 40, 150, qe.z - 22.9, Math.PI);
  placa(texAdesivo("PERIGO!", ["ALTA TENSÃO"]), 18, 13.5, qe.x + 40, 120, qe.z - 22.9, Math.PI);
  placa(texAdesivo("CUIDADO", ["RISCO DE", "CHOQUE"], "#f2c200", "#111"), 12, 9, qe.x + 2, 160, qe.z - 22.9, Math.PI);
  cilX(15, 78, mat.aco, qe.x, 214, qe.z, undefined, 28);
  for (const dx of [-30, 30]) caixa(6, 14, 20, mat.cinza, qe.x + dx, 200, qe.z);
  cilY(2.5, 10, mat.latao, qe.x + 20, 232, qe.z, undefined, 10);
  mangueiraLivre(
    [
      [qe.x + 39, 214, qe.z],
      [qe.x + 60, 230, qe.z + 30],
      [qe.x + 60, 210, qe.z + 80],
      [qe.x + 40, 170, -corpo.z - 4],
    ],
    mat.mangueira,
    0.9
  );

  // Empilhador
  const port = { x0: 565, x1: 757, z: 88, alt: 270 };
  for (const x of [port.x0, port.x1])
    for (const z of [-port.z, port.z]) viga([x, 0, z], [x, port.alt, z], 9, mat.azul);
  for (const z of [-port.z, port.z]) {
    viga([port.x0, port.alt, z], [port.x1, port.alt, z], 8, mat.azul);
    viga([port.x0, 4, z], [port.x1, 4, z], 9, mat.azul);
    viga([port.x0, 205, z], [port.x1, 205, z], 6, mat.azul);
    viga([port.x0 + 8, 8, z], [port.x0 + 110, 200, z], 6, mat.azul);
  }
  for (const x of [port.x0, port.x1]) viga([x, port.alt, -port.z], [x, port.alt, port.z], 8, mat.azul);
  viga([port.x1, 4, -port.z], [port.x1, 4, port.z], 9, mat.azul);
  viga([port.x1, 205, -port.z], [port.x1, 205, port.z], 6, mat.azul);
  viga([port.x1, 200, -port.z], [port.x1, 8, 0], 6, mat.azul);
  viga([port.x1, 200, port.z], [port.x1, 8, 0], 6, mat.azul);
  for (const p of [
    [port.x0, -port.z],
    [port.x0, port.z],
    [port.x1, -port.z],
    [port.x1, port.z],
  ])
    cilZ(4, 2, mat.cinzaEsc, p[0], 0.8, p[1]);
  caixa(port.x1 - port.x0 + 40, 5, 34, mat.bandeja, (port.x0 + port.x1) / 2, port.alt + 7, -58);
  const pCB2 = new THREE.Mesh(new THREE.PlaneGeometry(36, 20), placaCB);
  pCB2.position.set(port.x1 + 5, 246, port.z - 20);
  pCB2.rotation.y = Math.PI / 2;
  cena.add(pCB2);
  const xCx = port.x1 - 40;
  caixa(36, 30, 14, mat.branco, xCx, 150, port.z + 14);
  for (const [bx, cor] of [
    [-10, "#c62a22"],
    [0, "#1f9a4a"],
    [10, "#2a6fe0"],
  ] as [number, string][])
    cilZ(2, 2, padrao(cor, 0.4, 0), xCx + bx, 158, port.z + 21.5, undefined, 12);
  botaoEmergencia(...CB_PARADAS_EMERG[2].pos);
  viga([xCx, 134, port.z + 5], [xCx, 134, port.z], 4, mat.cinza);

  // Carro da pinca e correia
  for (const z of [-62, 62]) {
    caixa(port.x1 - X_CORTE + 20, 10, 6, mat.aco, (X_CORTE + port.x1) / 2, Y_TRILHO, z);
    caixa(port.x1 - X_CORTE + 10, 3, 2, mat.correia, (X_CORTE + port.x1) / 2, Y_TRILHO + 7, z * 0.88);
    texCorr.repeat.set((port.x1 - X_CORTE) / 8, 1);
    for (const x of [X_CORTE - 2, port.x1]) cilZ(4.5, 4, mat.cinzaEsc, x, Y_TRILHO + 4, z * 0.88, undefined, 16);
  }
  for (const z of [-62, 62]) viga([X_CORTE - 2, Y_TRILHO, z], [X_CORTE - 2, MESA + 58, z * 1.37], 5, mat.cinzaEsc);
  for (const z of [-62, 62]) viga([port.x1, Y_TRILHO, z], [port.x1, port.alt, z * 1.4], 5, mat.cinzaEsc);
  motorRedutor(port.x1 + 16, Y_TRILHO + 4, -62, "z");
  mangueiraEspiral(X_CORTE + 20, port.x1 - 10, Y_TRILHO + 14, 70, 3, 40);
  const pinca = new THREE.Group();
  cena.add(pinca);
  caixa(26, 4, 140, mat.aco, 0, 4, 0, pinca);
  caixa(10, 8, 136, mat.cinzaEsc, 0, -2, 0, pinca);
  for (const z of [-30, 30]) cilX(2.6, 22, mat.aco, 0, 8, z, pinca, 14);
  const garras: { haste: THREE.Mesh; ponta: THREE.Mesh }[] = [];
  for (const z of [-50, -17, 17, 50]) {
    const gr = new THREE.Group();
    gr.position.set(0, -6, z);
    pinca.add(gr);
    const haste = caixa(2.5, 1, 2.5, mat.cromado, 0, -0.5, 0, gr);
    const ponta = caixa(6, 3, 7, mat.cinzaEsc, 0, -1, 0, gr);
    garras.push({ haste, ponta });
  }

  // Elevador e pallets
  const colZ = -port.z - 14;
  caixa(26, 245, 22, mat.amarelo, X_PILHA, 122, colZ);
  for (const dx of [-14, 14]) {
    const t = new THREE.Mesh(new THREE.PlaneGeometry(22, 230), mat.tela);
    t.position.set(X_PILHA + dx, 125, colZ);
    t.rotation.y = Math.PI / 2;
    cena.add(t);
  }
  const rodaDentada: THREE.Mesh[] = [];
  for (const dz of [-6, 6]) {
    rodaDentada.push(cilZ(7, 2, mat.cinzaEsc, X_PILHA + 18, 252, colZ + dz, undefined, 18));
  }
  cilZ(1.6, 26, mat.aco, X_PILHA + 18, 252, colZ);
  for (const dz of [-6, 6])
    for (const dx of [11, 25]) caixa(1.6, 240, 1.4, mat.corrente, X_PILHA + dx, 132, colZ + dz);
  caixa(18, 14, 16, padrao("#2d5fa8", 0.5, 0.3), X_PILHA + 20, 12, colZ - 2);
  cilX(7, 20, padrao("#2d5fa8", 0.5, 0.3), X_PILHA + 40, 12, colZ - 2);
  const elevador = new THREE.Group();
  cena.add(elevador);
  caixa(34, 22, 12, mat.amarelo, X_PILHA, 0, colZ + 16, elevador);
  for (const dx of [-38, 38])
    caixa(8, 6, LARG + 40, mat.amarelo, X_PILHA + dx, -6, colZ + 16 + (LARG + 40) / 2, elevador);

  const palete = new THREE.Group();
  cena.add(palete);
  const construirPalete = (pai: THREE.Object3D) => {
    for (const z of [-45, 0, 45]) caixa(120, 2, 12, mat.madeira, 0, 1, z, pai);
    for (const x of [-54, 0, 54])
      for (const z of [-45, 0, 45]) caixa(12, 7, 12, mat.madeira, x, 5.5, z, pai);
    for (const x of [-54, 0, 54]) caixa(12, 2, 100, mat.madeira, x, 10, 0, pai);
    for (const x of [-54, -27, 0, 27, 54]) caixa(13, 2.5, 100, mat.madeira, x, 11.25, 0, pai);
  };
  construirPalete(palete);
  palete.rotation.y = Math.PI / 2;
  palete.position.x = X_PILHA;
  const pilha = add(
    new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), [
      mat.pilhaLado,
      mat.pilhaLado,
      mat.peca,
      mat.pilhaLado,
      mat.pilhaLado,
      mat.pilhaLado,
    ])
  );
  pilha.scale.set(COMP, 1, LARG);
  pilha.position.x = X_PILHA;
  const folhaVerde = caixa(COMP - 6, 0.5, LARG + 14, padrao("#3db28c", 0.7, 0), X_PILHA, 0, 0);
  const encostado = new THREE.Group();
  encostado.position.set(port.x1 + 40, 0, 70);
  encostado.rotation.set(0, Math.PI / 2, Math.PI / 2 - 0.22);
  cena.add(encostado);
  construirPalete(encostado);
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    g.position.set(850, i * 14.5, 185);
    g.rotation.y = 0.05 * Math.sin(i * 3);
    cena.add(g);
    construirPalete(g);
  }

  // Ventilador
  const vent = new THREE.Group();
  vent.position.set(port.x1 + 4, port.alt + 18, -port.z + 6);
  vent.rotation.y = Math.PI * 0.8;
  cena.add(vent);
  cilX(7, 18, mat.preto, -10, 0, 0, vent, 20);
  const aro = new THREE.Mesh(new THREE.TorusGeometry(25, 0.6, 6, 48), mat.preto);
  aro.rotation.y = Math.PI / 2;
  add(aro, vent);
  for (let i = 0; i < 8; i++) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.6, 50, 0.6), mat.preto);
    r.rotation.x = (i / 8) * Math.PI;
    r.position.x = 2;
    vent.add(r);
  }
  const pas = new THREE.Group();
  vent.add(pas);
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.8, 20, 9), mat.preto);
    p.geometry.translate(0, 11, 0);
    p.rotation.x = (i / 3) * Math.PI * 2;
    p.rotation.y = 0.35;
    pas.add(p);
  }
  viga([port.x1, port.alt, -port.z], [port.x1 + 4, port.alt + 12, -port.z + 6], 3, mat.cinzaEsc);

  // Tecido continuo
  const MAXP = 900;
  const posA = new Float32Array(MAXP * 2 * 3);
  const norA = new Float32Array(MAXP * 2 * 3);
  const uvA = new Float32Array(MAXP * 2 * 2);
  const idx: number[] = [];
  for (let i = 0; i < MAXP - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geoTecido = new THREE.BufferGeometry();
  geoTecido.setAttribute("position", new THREE.BufferAttribute(posA, 3));
  geoTecido.setAttribute("normal", new THREE.BufferAttribute(norA, 3));
  geoTecido.setAttribute("uv", new THREE.BufferAttribute(uvA, 2));
  geoTecido.setIndex(idx);
  const tecido = new THREE.Mesh(geoTecido, mat.tecido);
  tecido.castShadow = true;
  tecido.receiveShadow = true;
  tecido.frustumCulled = false;
  cena.add(tecido);

  const atualizarTecido = (camTec: CaminhoTecido, fluxo: number) => {
    const { pts, s } = camTec;
    const n = Math.min(pts.length, MAXP);
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const q = pts[Math.min(n - 1, i + 1)];
      const o = pts[Math.max(0, i - 1)];
      let tx = q.x - o.x;
      let ty = q.y - o.y;
      const l = Math.hypot(tx, ty) || 1;
      tx /= l;
      ty /= l;
      for (let k = 0; k < 2; k++) {
        const j = i * 2 + k;
        posA.set([p.x, p.y, (k - 0.5) * LARG], j * 3);
        norA.set([-ty, tx, 0], j * 3);
        uvA.set([(s[i] - fluxo) / TILE, (k * LARG) / TILE], j * 2);
      }
    }
    geoTecido.setDrawRange(0, (n - 1) * 6);
    geoTecido.attributes.position.needsUpdate = true;
    geoTecido.attributes.normal.needsUpdate = true;
    geoTecido.attributes.uv.needsUpdate = true;
  };

  const peca = add(new THREE.Mesh(new THREE.BoxGeometry(COMP, 0.6, LARG), mat.peca));
  peca.visible = false;

  // Zonas e pictogramas
  const zonas = PONTOS.map((p, i) => {
    const grupo = new THREE.Group();
    cena.add(grupo);
    const nivel = IT ? "it" : (p as SafetyDangerPoint).nivel;
    const icone = IT ? "info" : (p as SafetyDangerPoint).icone;
    const corHex = nivel === "alto" ? COR.alto : nivel === "it" ? COR.it : COR.medio;
    const cor = new THREE.Color(corHex);
    const matZona = new THREE.MeshBasicMaterial({
      color: cor,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const texL = T(
      texListras(
        nivel === "alto"
          ? "rgba(224,49,43,0.95)"
          : nivel === "it"
          ? "rgba(36,120,214,0.9)"
          : "rgba(240,138,18,0.95)"
      )
    );
    const matListra = new THREE.MeshBasicMaterial({
      map: texL,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const matBorda = new THREE.LineBasicMaterial({ color: cor, transparent: true, opacity: 0 });
    const partes = p.zona.map((z: ZoneBoxOrCyl) => {
      let geo: THREE.BufferGeometry;
      if (z.cil) {
        geo = new THREE.CylinderGeometry(z.cil, z.cil, z.t as number, 40, 1, true);
        geo.rotateX(Math.PI / 2);
      } else if (z.cilX) {
        geo = new THREE.CylinderGeometry(z.cilX, z.cilX, z.t as number, 32, 1, true);
        geo.rotateZ(Math.PI / 2);
      } else {
        const [bx, by, bz] = z.t as [number, number, number];
        geo = new THREE.BoxGeometry(bx, by, bz);
      }
      const m = new THREE.Mesh(geo, matZona);
      const l = new THREE.Mesh(geo, matListra);
      const b = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), matBorda);
      for (const o of z.contorno ? [b] : [m, l, b]) {
        o.position.set(...z.c);
        o.renderOrder = 5;
        grupo.add(o);
      }
      texL.repeat.set(4, 2);
      return { z, objs: [m, l, b] };
    });
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: T(texPictograma(icone)),
        depthTest: false,
        transparent: true,
        opacity: 0,
      })
    );
    sprite.scale.set(26, 23.5, 1);
    sprite.position.set(p.ancora[0], p.ancora[1] + (IT ? 16 : -30), p.ancora[2]);
    sprite.renderOrder = 10;
    cena.add(sprite);
    return {
      p,
      nivel,
      n: "item" in p && p.item ? p.item : String(i + 1),
      grupo,
      matZona,
      matListra,
      matBorda,
      texL,
      partes,
      sprite,
      brilho: 0,
    };
  });
  const zonaPorId = Object.fromEntries(zonas.map((z) => [z.p.id, z]));
  const aneisEmerg = CB_PARADAS_EMERG.map((e) => {
    const m = new THREE.Mesh(
      new THREE.TorusGeometry(10, 1.4, 10, 36),
      new THREE.MeshBasicMaterial({
        color: COR.seguro,
        transparent: true,
        opacity: 0,
        depthTest: false,
      })
    );
    m.position.set(...e.pos);
    m.renderOrder = 9;
    cena.add(m);
    return m;
  });

  // Extras IT (sensores, regulador, gancho, etc.)
  const seta = (a: [number, number, number], b: [number, number, number], cor = COR.it) => {
    const g = new THREE.Group();
    const A = new V3(...a);
    const B = new V3(...b);
    const m = new THREE.MeshBasicMaterial({ color: cor, depthTest: false });
    const dir = B.clone().sub(A);
    const len = dir.length();
    dir.normalize();
    const haste = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, Math.max(1, len - 6), 8), m);
    haste.position.copy(A).add(B).multiplyScalar(0.5);
    haste.quaternion.setFromUnitVectors(new V3(0, 1, 0), dir);
    g.add(haste);
    for (const [p, d] of [
      [A, dir.clone().negate()],
      [B, dir],
    ] as [THREE.Vector3, THREE.Vector3][]) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(2, 6, 12), m);
      c.position.copy(p).addScaledVector(d, -3);
      c.quaternion.setFromUnitVectors(new V3(0, 1, 0), d);
      g.add(c);
    }
    g.children.forEach((o) => (o.renderOrder = 11));
    return g;
  };

  const textoSprite = (texto: string) => {
    const tex = T(
      canvasTex(
        256,
        64,
        (g, w, h) => {
          g.fillStyle = "rgba(255,255,255,0.95)";
          g.beginPath();
          g.roundRect(2, 2, w - 4, h - 4, 14);
          g.fill();
          g.strokeStyle = COR.it;
          g.lineWidth = 4;
          g.stroke();
          g.fillStyle = "#123a66";
          g.font = "bold 30px system-ui, sans-serif";
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.fillText(texto, w / 2, h / 2 + 1);
        },
        false
      )
    );
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
    sp.scale.set(44, 11, 1);
    sp.renderOrder = 12;
    return sp;
  };

  viga([130, 118, -80], [130, 118, 80], 3.5, mat.aco);
  caixa(8, 7, 8, mat.cinzaEsc, 130, 118, -40);
  cilY(1.8, 6, mat.preto, 130, 112, -40, undefined, 10);
  for (const z of [-52, -26]) caixa(1.2, 6, 1.2, mat.amarelo, 130, 121, z);
  caixa(8, 16, 8, mat.cinza, 42, 100, -96);
  cilY(3, 4, mat.amarelo, 42, 110, -96, undefined, 12);
  cilZ(5, 2, mat.branco, 42, 92, -101, undefined, 20);
  caixa(0.6, 4, 0.6, mat.vermelho, 42, 93, -102.2).rotation.z = 0.6;
  mangueiraLivre(
    [
      [42, 92, -96],
      [30, 80, -100],
      [10, ROLO.y + 16, -98],
    ],
    mat.mangueira,
    0.6
  );
  const xSensor1 = X_CORTE + COMP + 2;
  const zSensor = -LARG / 2 - 8;
  const texRegua = T(
    canvasTex(
      256,
      16,
      (g, w) => {
        g.fillStyle = "#e9e6c9";
        g.fillRect(0, 0, w, 16);
        g.fillStyle = "#222";
        for (let i = 0; i <= w; i += 8) g.fillRect(i, 0, 1, i % 32 ? 6 : 11);
      },
      false
    )
  );
  const xR0 = X_CORTE + 10;
  const xR1 = xSensor1 + 30;
  caixa(xR1 - xR0, 4, 6, mat.aco, (xR0 + xR1) / 2, MESA + 34, zSensor);
  const regua = new THREE.Mesh(
    new THREE.PlaneGeometry(xR1 - xR0, 4),
    new THREE.MeshBasicMaterial({ map: texRegua })
  );
  regua.rotation.x = -Math.PI / 2;
  regua.position.set((xR0 + xR1) / 2, MESA + 36.1, zSensor);
  cena.add(regua);
  for (const x of [X_CORTE + 4, xR1]) viga([x, MESA + 34, zSensor], [x, MESA - 2, zSensor - 6], 3, mat.cinzaEsc);
  for (const x of [xSensor1, xSensor1 + 10]) {
    caixa(6, 6, 6, mat.cinzaEsc, x, MESA + 29, zSensor);
    cilY(2, 6, mat.preto, x, MESA + 23, zSensor, undefined, 12);
  }

  const extras: Record<string, THREE.Group> = {};
  const marcador = new THREE.Group();
  if (IT) {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(4, 20, 14),
      new THREE.MeshBasicMaterial({ color: "#7fc0ff", depthTest: false })
    );
    m.renderOrder = 12;
    marcador.add(m);
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(8, 20, 14),
      new THREE.MeshBasicMaterial({ color: COR.it, transparent: true, opacity: 0.3, depthTest: false })
    );
    halo.renderOrder = 12;
    marcador.add(halo);
    extras.alocacao = new THREE.Group();
    extras.alocacao.add(seta([0, ROLO.y + 64, 100], [0, ROLO.y + 64, LARG / 2]));
    const r1 = textoSprite("recuo ~ 20 cm");
    r1.position.set(0, ROLO.y + 76, 76);
    extras.alocacao.add(r1);

    extras.emenda = new THREE.Group();
    for (const z of [-LARG / 2 + 12, 0, LARG / 2 - 12]) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(3, 4, 7), mat.vermelho);
      c.position.set(62, 123, z);
      c.rotation.z = 0.19;
      extras.emenda.add(c);
    }
    const r2 = textoSprite("emenda: 3 pontos");
    r2.position.set(62, 140, 0);
    extras.emenda.add(r2);

    extras.gancho = new THREE.Group();
    const curva = new THREE.CatmullRomCurve3([
      new V3(0, 0, 0),
      new V3(0, -28, 0),
      new V3(0, -36, 4),
      new V3(0, -32, 9),
      new V3(0, -26, 8),
    ]);
    extras.gancho.add(new THREE.Mesh(new THREE.TubeGeometry(curva, 30, 0.7, 8), mat.aco));
    const cabo = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 14, 10), mat.azulEsc);
    cabo.position.y = 6;
    extras.gancho.add(cabo);
    extras.gancho.position.set(X_RODAS - 16, MESA + 34, 40);
    extras.gancho.rotation.z = -0.5;
    const r3 = textoSprite("use o gancho");
    r3.position.set(0, 26, 0);
    extras.gancho.add(r3);

    extras.sensorTamanho = new THREE.Group();
    extras.sensorTamanho.add(seta([X_CORTE, MESA + 16, zSensor], [xSensor1, MESA + 16, zSensor]));
    const r4 = textoSprite("peça + 1 a 2 cm");
    r4.position.set((X_CORTE + xSensor1) / 2, MESA + 4, zSensor);
    extras.sensorTamanho.add(r4);

    extras.liberacao = new THREE.Group();
    extras.liberacao.add(
      seta([X_PILHA - COMP / 2, TOPO_PILHA + 6, LARG / 2 + 6], [X_PILHA + COMP / 2, TOPO_PILHA + 6, LARG / 2 + 6])
    );
    const r5 = textoSprite("conferir medidas");
    r5.position.set(X_PILHA, TOPO_PILHA + 18, LARG / 2 + 6);
    extras.liberacao.add(r5);

    for (const g of [marcador, ...Object.values(extras)]) {
      g.visible = false;
      cena.add(g);
    }
  }

  const desenharTelaPainel = (tela: IhmScreenSpec | null) => {
    const g = ctxTela;
    if (!g) return;
    g.fillStyle = "#eef2f6";
    g.fillRect(0, 0, 320, 200);
    g.fillStyle = "#dfe6ee";
    g.fillRect(0, 0, 320, 34);
    g.fillStyle = "#1c5aa6";
    g.font = "bold 16px system-ui, sans-serif";
    g.textBaseline = "middle";
    g.textAlign = "left";
    g.fillText("Rafitec", 12, 17);
    g.textAlign = "center";
    g.fillStyle = "#222";
    g.font = "bold 15px system-ui, sans-serif";
    const t: IhmScreenSpec = tela || {
      titulo: machineCode,
      linhas: [
        { label: "PRODUÇÃO PARCIAL", value: (pilhaVal) => pilhaVal },
        { label: "RESTAM PRODUZIR", value: (pilhaVal, max) => Math.max(0, max - pilhaVal) },
        { label: "SACOS POR MIN.", value: "15" },
        { label: "PEÇAS DE RESÍDUO", value: "5" },
      ],
    };
    g.fillText(t.titulo, 180, 17);
    if (t.botoes) {
      t.botoes.forEach((b, k) => {
        g.fillStyle = "#9aa7c7";
        g.fillRect(90, 42 + k * 30, 140, 24);
        g.fillStyle = "#fff";
        g.font = "bold 13px system-ui, sans-serif";
        g.fillText(b, 160, 54 + k * 30);
      });
    } else if (t.linhas) {
      const numLinhas = t.linhas.length;
      const passoY = Math.min(34, 150 / numLinhas);
      t.linhas.forEach((item, k) => {
        const y = 52 + k * passoY;
        g.textAlign = "right";
        g.fillStyle = "#222";
        g.font = "12px system-ui, sans-serif";
        g.fillText(String(item.label).slice(0, 28), 228, y);
        g.fillStyle = "#fff";
        g.fillRect(236, y - 11, 70, 22);
        g.strokeStyle = "#1c5aa6";
        g.lineWidth = 2;
        g.strokeRect(236, y - 11, 70, 22);
        g.fillStyle = "#123";
        g.textAlign = "center";
        g.font = "bold 13px monospace";
        const valStr =
          typeof item.value === "function" ? item.value(maq.pilha, PILHA_MAX) : item.value;
        g.fillText(String(valStr), 271, y + 1);
      });
    }
    texTelaPainel.needsUpdate = true;
  };

  const maq = {
    metros: dados.metrosBobina,
    fluxo: 0,
    fase: 0.2,
    pilha: dados.pilhaInicial,
    contador: 312,
    elevY: TOPO_PILHA - dados.pilhaInicial * ESP_PECA,
    brilhoLamina: 0,
    temPeca: true,
    yBailarino: 52,
    caminho: null as CaminhoTecido | null,
  };
  const raioBobina = () => {
    const f = Math.max(0, Math.min(1, maq.metros / dados.capacidadeBobina));
    const r0 = R_TUBETE * 2.2;
    return Math.sqrt(r0 * r0 + (R_CHEIA * R_CHEIA - r0 * r0) * f);
  };
  desenharContador(maq.contador);
  desenharTelaPainel(null);

  const geral = () => {
    const aspecto = W > 0 && H > 0 ? W / H : 1.6;
    const largo = Math.max(1, 1.55 / aspecto);
    return {
      alvo: [330, 100, 0] as [number, number, number],
      off: [-470 * largo, 330 * largo, 720 * largo] as [number, number, number],
    };
  };
  const segs: { tipo: "pausa" | "trecho"; i: number; ini: number; fim: number }[] = [];
  let total = 0;
  ROTEIRO.forEach((p, i) => {
    segs.push({ tipo: "pausa", i, ini: total, fim: (total += p.pausa) });
    const prox = ROTEIRO[i + 1];
    const d = prox ? new V3(...p.alvo).distanceTo(new V3(...prox.alvo)) : 0;
    const dur = !prox ? 3.6 : d < 40 ? 1.2 : Math.min(3.4, Math.max(1.8, d / 110));
    segs.push({ tipo: "trecho", i, ini: total, fim: (total += dur) });
  });

  const nAlto = PONTOS.filter((p) => !IT && (p as SafetyDangerPoint).nivel === "alto").length;
  const nMedio = PONTOS.filter((p) => !IT && (p as SafetyDangerPoint).nivel === "medio").length;
  sobre.innerHTML = IT
    ? `
    <div class="cb-hud"><div class="cb-maq">${machineCode} · instrução de trabalho IT 027 06 · rev. 11</div><div class="cb-etapa"></div></div>
    <div class="cb-stats">
      <div class="cb-chip it"><span>Etapas</span><b>${PONTOS.length}</b></div>
      <div class="cb-chip"><span>Vistas</span><b data-k="vistos"></b></div>
    </div>
    <div class="cb-rots"></div>
    <div class="cb-doca"></div>
    <div class="cb-legenda"><span class="l-it">Etapa da IT (número do item)</span></div>
    <div class="cb-veu"></div>
    <div class="cb-barra"></div>`
    : `
    <div class="cb-hud"><div class="cb-maq">${machineCode} · corte de big-bag automática · pontos de perigo</div><div class="cb-etapa"></div></div>
    <div class="cb-stats">
      <div class="cb-chip alto"><span>Risco alto</span><b>${nAlto}</b></div>
      <div class="cb-chip medio"><span>Risco médio</span><b>${nMedio}</b></div>
      <div class="cb-chip seguro"><span>Emergências</span><b>${CB_PARADAS_EMERG.length}</b></div>
      <div class="cb-chip"><span>Vistos</span><b data-k="vistos"></b></div>
    </div>
    <div class="cb-rots"></div>
    <div class="cb-doca"></div>
    <div class="cb-legenda"><span class="l-alto">Risco alto</span><span class="l-medio">Risco médio</span><span class="l-seguro">Parada de emergência</span></div>
    <div class="cb-veu"></div>
    <div class="cb-barra"></div>`;

  const elEtapa = sobre.querySelector(".cb-etapa") as HTMLDivElement;
  const elVistos = sobre.querySelector("[data-k=vistos]") as HTMLElement;
  const elVeu = sobre.querySelector(".cb-veu") as HTMLDivElement;
  const elBarra = sobre.querySelector(".cb-barra") as HTMLDivElement;
  const elRots = sobre.querySelector(".cb-rots") as HTMLDivElement;
  const elDoca = sobre.querySelector(".cb-doca") as HTMLDivElement;

  const esc = (s: unknown) =>
    String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] || c);

  const htmlTela = (tela?: IhmScreenSpec) => {
    if (!tela) return "";
    const corpo = tela.botoes
      ? `<div class="tela-botoes">${tela.botoes.map((b) => `<span>${esc(b)}</span>`).join("")}</div>`
      : (tela.linhas || [])
          .map(
            (item, k) =>
              `<div class="tela-linha"><span>${esc(item.label)}</span><b data-v="${k}">${
                typeof item.value === "function" ? "" : esc(item.value)
              }</b></div>`
          )
          .join("");
    return `<div class="tela"><div class="tela-topo"><span>Rafitec</span><span>${esc(tela.titulo)}</span></div>${corpo}</div>`;
  };

  const NIVEL_LABEL: Record<string, string> = {
    alto: "Risco alto",
    medio: "Risco médio",
    it: "Instrução de trabalho",
  };

  const cartaoEtapa = (z: (typeof zonas)[number]) => {
    const itStep = z.p as ItStepSpec;
    const isLast = itStep.id === ROTEIRO[ROTEIRO.length - 1].pontos[0];
    return `<div class="topo"><span class="num">${esc(z.n)}</span><div><h4>${esc(
      itStep.titulo
    )}</h4><span class="tag">Item ${esc(itStep.item)} da IT</span></div></div>
      <div class="cb-rolagem">${htmlTela(itStep.tela)}<ul>${itStep.texto
      .map((t) => `<li>${esc(t)}</li>`)
      .join("")}</ul>${itStep.alerta ? `<p class="alerta">${esc(itStep.alerta)}</p>` : ""}</div>
      <div class="cb-rodape">${
        itStep.fotosReais.length
          ? `<button type="button" class="cb-ver-foto" data-id="${esc(itStep.id)}">Ver foto real${
              itStep.fotosReais.length > 1 ? ` (${itStep.fotosReais.length})` : ""
            }</button>`
          : ""
      }<p class="fotos">IT 027 06 · item ${esc(itStep.item)}</p></div>
      <div class="cb-acoes"><button type="button" class="cb-prox">${
        isLast ? "Concluir IT" : "Próxima etapa ->"
      }</button><button type="button" class="cb-rev" data-item="${esc(
      itStep.item
    )}" title="Pedir revisão desta etapa da IT">Solicitar revisão</button></div>`;
  };

  const rotulos = zonas.map((z) => {
    const el = document.createElement("div");
    el.className = `cb-rot ${z.nivel}`;
    el.innerHTML = `<div class="pin">${esc(z.n)}</div><div class="corpo"><h4>${esc(z.p.titulo)}</h4></div>`;
    elRots.appendChild(el);
    const card = document.createElement("div");
    card.className = `cb-card ${z.nivel}`;
    if (IT) {
      card.innerHTML = cartaoEtapa(z);
    } else {
      const segPt = z.p as SafetyDangerPoint;
      card.innerHTML = `<div class="topo"><span class="num">${esc(z.n)}</span><div><h4>${esc(
        segPt.titulo
      )}</h4><span class="tag">${NIVEL_LABEL[segPt.nivel]}</span></div></div>
      <dl><dt>Risco</dt><dd>${esc(segPt.risco)}</dd><dt>Pode causar</dt><dd>${esc(
        segPt.efeito
      )}</dd><dt>Como evitar</dt><dd>${esc(segPt.medida)}</dd><dt>Na máquina</dt><dd>${esc(
        segPt.protecao
      )}</dd></dl><p class="fotos">Visto nas fotos ${segPt.fotos.join(", ")}</p>`;
    }
    elDoca.appendChild(card);
    return { z, el, card, ancora: new V3(...z.p.ancora), dentro: false };
  });

  const cardEmerg = document.createElement("div");
  cardEmerg.className = "cb-card seguro";
  cardEmerg.innerHTML = `<div class="topo"><span class="num">OK</span><div><h4>Paradas de emergência</h4><span class="tag">${CB_PARADAS_EMERG.length} confirmados</span></div></div><ul>${CB_PARADAS_EMERG.map(
    (e) => `<li>${esc(e.nome)}</li>`
  ).join("")}</ul><p><b>Atenção:</b> ${esc(CB_NOTA_EMERG)}</p>`;
  elDoca.appendChild(cardEmerg);

  // Visualizador da foto real
  const modal = document.createElement("div");
  modal.className = "cb-foto-modal";
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.setAttribute("aria-label", "Foto real da etapa");
  modal.innerHTML = `<div class="cb-foto-caixa"><button type="button" class="cb-foto-fechar" aria-label="Fechar foto">X</button>
    <div class="cb-foto-area"><button type="button" class="cb-foto-ant" aria-label="Foto anterior">&lt;</button><img alt=""><button type="button" class="cb-foto-prox" aria-label="Próxima foto">&gt;</button></div>
    <div class="cb-foto-legenda"><b></b><span></span></div></div>`;
  sobre.appendChild(modal);
  const fotoImg = modal.querySelector("img") as HTMLImageElement;
  const fotoTitulo = modal.querySelector(".cb-foto-legenda b") as HTMLElement;
  const fotoTexto = modal.querySelector(".cb-foto-legenda span") as HTMLElement;

  const estado = {
    t: 0,
    tocando: true,
    fim: false,
    auto: true,
    noFim: 0,
    veu: 0,
    fechando: false,
    saltar: true,
    relogio: 0,
    vistos: new Set<string>(),
    parada: null as { tipo: "pausa" | "trecho"; i: number; ini: number; fim: number } | null,
    ultima: null as number | null,
    aguardando: null as number | null,
    passe: null as number | null,
    desloc: 0,
    deslocY: 0,
  };

  const foto = { etapa: null as ItStepSpec | null, i: 0, tocandoAntes: true };
  const mostrarFoto = () => {
    if (!foto.etapa) return;
    const lista = foto.etapa.fotosReais;
    const [arq, legenda] = lista[foto.i];
    fotoImg.src = fotosBase + arq;
    fotoImg.alt = legenda;
    fotoTitulo.textContent = `Item ${foto.etapa.item} · ${foto.etapa.titulo}`;
    fotoTexto.textContent = `${legenda}${lista.length > 1 ? ` · ${foto.i + 1} de ${lista.length}` : ""}`;
    modal.classList.toggle("varias", lista.length > 1);
  };
  const abrirFoto = (id: string) => {
    const etapa = CB_ETAPAS_IT.find((p) => p.id === id);
    if (!etapa || !etapa.fotosReais.length) return;
    foto.etapa = etapa;
    foto.i = 0;
    foto.tocandoAntes = estado.tocando;
    estado.tocando = false;
    mostrarFoto();
    modal.classList.add("aberto");
    (modal.querySelector(".cb-foto-fechar") as HTMLElement)?.focus();
  };
  const fecharFoto = () => {
    if (!modal.classList.contains("aberto")) return;
    modal.classList.remove("aberto");
    estado.tocando = foto.tocandoAntes;
    notificar();
  };
  const passarFoto = (d: number) => {
    if (!foto.etapa) return;
    const n = foto.etapa.fotosReais.length;
    foto.i = (foto.i + d + n) % n;
    mostrarFoto();
  };
  modal.addEventListener("click", (e) => {
    const target = e.target as HTMLElement;
    if (target === modal || target.closest(".cb-foto-fechar")) fecharFoto();
    else if (target.closest(".cb-foto-ant")) passarFoto(-1);
    else if (target.closest(".cb-foto-prox")) passarFoto(1);
  });
  const teclaFoto = (e: KeyboardEvent) => {
    if (!modal.classList.contains("aberto")) return;
    if (e.key === "Escape") fecharFoto();
    else if (e.key === "ArrowLeft") passarFoto(-1);
    else if (e.key === "ArrowRight") passarFoto(1);
  };
  window.addEventListener("keydown", teclaFoto);

  const camPos = new V3();
  const camAlvo = new V3();
  let ultimoAviso = "";
  const notificar = () => {
    const nVistos = PONTOS.filter((p) => estado.vistos.has(p.id)).length;
    const chave = `${estado.tocando}|${estado.fim}|${nVistos}`;
    if (chave !== ultimoAviso) {
      ultimoAviso = chave;
      avisar({
        tocando: estado.tocando,
        fim: estado.fim,
        vistosCount: nVistos,
        totalCount: PONTOS.length,
      });
    }
  };
  const proximaEtapa = () => {
    if (estado.aguardando === null || estado.aguardando === undefined) return;
    interagir();
    estado.passe = estado.aguardando;
    estado.aguardando = null;
    estado.tocando = true;
    notificar();
  };
  const reiniciar = () => {
    estado.aguardando = null;
    estado.passe = null;
    estado.t = 0;
    estado.fim = false;
    estado.tocando = true;
    estado.noFim = 0;
    estado.vistos.clear();
    estado.ultima = null;
    notificar();
  };
  const irParaFim = () => {
    estado.t = total;
    estado.fim = true;
    PONTOS.forEach((p) => estado.vistos.add(p.id));
    estado.vistos.add("emergencia");
    notificar();
  };
  const interagir = () => {
    estado.auto = false;
    estado.fechando = false;
  };

  elDoca.addEventListener("click", (e) => {
    const target = e.target as HTMLElement;
    const bf = target.closest(".cb-ver-foto") as HTMLElement | null;
    if (bf && bf.dataset.id) abrirFoto(bf.dataset.id);
    if (target.closest(".cb-prox")) proximaEtapa();
    const rev = target.closest(".cb-rev") as HTMLElement | null;
    if (rev) {
      onRevisionNotice(`Solicitação de revisão anotada para o Item ${rev.dataset.item || "IT"}.`);
    }
  });

  const tmpV = new V3();
  let acumTexto = 1;

  function passoMaquina(dt: number) {
    const avanco = VEL * dt;
    maq.fluxo += avanco;
    maq.metros = Math.max(0, maq.metros - avanco / 100);
    if (maq.metros <= 0) maq.metros = dados.capacidadeBobina;
    const R = raioBobina();
    corpoBobina.scale.set(R, R, 1);
    bobina.rotation.z -= avanco / R;
    roloA.rotation.z += avanco / ROLO_A.r;
    roloB.rotation.z -= avanco / ROLO_B.r;
    volante.rotation.z = roloB.rotation.z;
    roloE.rotation.z -= avanco / ROLO_E.r;
    roloT.rotation.z -= avanco / ROLO_T.r;
    tracaoCima.rotation.z -= avanco / 6;
    tracaoBaixo.rotation.z += avanco / 6;
    eixoRodas.rotation.z -= avanco / 6;
    bailarino.rotation.z += avanco / BAILARINO.r;
    maq.yBailarino = 40;
    bailarino.position.set(BAILARINO.x, maq.yBailarino, 0);
    {
      const ponta = new V3(ac.x1 - 8, 50 + 9 * Math.sin(estado.relogio * 0.55), molaFixo.z);
      const liga = (obj: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) => {
        obj.position.copy(a).add(b).multiplyScalar(0.5);
        obj.scale.x = a.distanceTo(b);
        obj.quaternion.setFromUnitVectors(eixoX, b.clone().sub(a).normalize());
      };
      liga(alavanca, pivoAlavanca, ponta);
      liga(
        molaGas,
        molaFixo,
        new V3(lerp(pivoAlavanca.x, ponta.x, 0.6), lerp(pivoAlavanca.y, ponta.y, 0.6), ponta.z)
      );
    }
    engrenagem.rotation.z -= avanco / 9;

    const faseAntes = maq.fase;
    maq.fase += dt / CICLO;
    if (maq.fase >= 1) {
      maq.fase -= 1;
      maq.brilhoLamina = 1;
      maq.temPeca = true;
    }
    const u = maq.fase;
    if (faseAntes < 0.7 && u >= 0.7 && maq.temPeca) {
      maq.temPeca = false;
      maq.pilha += 1;
      maq.contador += 1;
      desenharContador(maq.contador);
      if (maq.pilha >= PILHA_MAX) maq.pilha = 0;
    }
    const xIni = X_CORTE + COMP;
    const xFim = X_PILHA + COMP / 2;
    let xGarra: number;
    let yPeca = MESA + 0.5;
    if (u < 0.55) xGarra = lerp(xIni, xFim, suave(0, 0.55, u));
    else if (u < 0.7) {
      xGarra = xFim;
      yPeca = lerp(MESA + 0.5, TOPO_PILHA + 0.4, suave(0.55, 0.7, u));
    } else xGarra = lerp(xFim, xIni, suave(0.72, 1, u));
    peca.visible = maq.temPeca && u < 0.7;
    peca.position.set(xGarra - COMP / 2, yPeca, 0);
    pinca.position.set(xGarra, Y_TRILHO - 12, 0);
    const alcance = Y_TRILHO - 20 - (peca.visible ? yPeca : MESA + 20);
    garras.forEach((g) => {
      g.haste.scale.y = Math.max(1, alcance);
      g.haste.position.y = -alcance / 2;
      g.ponta.position.y = -alcance;
    });
    texCorr.offset.x = -xGarra / 8;

    atualizarTecido(caminhoTecido(R, maq.yBailarino, Math.min(COMP, u * COMP)), maq.fluxo);
    if (IT) maq.caminho = caminhoTecido(R, maq.yBailarino, 0);
    texEst.offset.y = (texEst.offset.y + dt * 0.8) % 1;

    const corteAtivo = u < 0.06;
    maq.brilhoLamina = Math.max(0, maq.brilhoLamina - dt * 1.6);
    lamina.position.y = corteAtivo ? MESA + 4 : MESA + 9;
    mat.lamina.emissiveIntensity = 0.45 + maq.brilhoLamina * 2.2;
    const extCorte = corteAtivo ? 1 : 0.6;
    cilCorte.forEach((c) => {
      c.haste.scale.y = extCorte;
      c.haste.position.y = -(c.curso * extCorte) / 2 + 2;
    });
    cilTracao.forEach((c) => {
      c.haste.position.y = -c.curso * 0.2;
      c.haste.scale.y = 0.4;
    });
    cilRodas.forEach((c) => {
      c.haste.position.y = -c.curso * 0.15;
      c.haste.scale.y = 0.3;
    });
    const pressiona = u > 0.9 || u < 0.12 ? 1 : 0;
    braco.rotation.z = lerp(braco.rotation.z, pressiona ? -0.08 : 0.32, 1 - Math.exp(-dt * 10));
    cilBraco.haste.scale.y = 0.4 + pressiona * 0.5;
    cilBraco.haste.position.y = -(cilBraco.curso * cilBraco.haste.scale.y) / 2;
    rolosPretos.forEach((r) => (r.rotation.z -= pressiona ? avanco / 6.5 : 0));

    const alvoElev = TOPO_PILHA - maq.pilha * ESP_PECA;
    const antesElev = maq.elevY;
    maq.elevY = lerp(maq.elevY, alvoElev, 1 - Math.exp(-dt * (maq.pilha === 0 ? 1.5 : 6)));
    palete.position.y = maq.elevY - ALT_PALETE;
    elevador.position.y = maq.elevY - ALT_PALETE - 4;
    texCad.offset.y += (maq.elevY - antesElev) / 12;
    rodaDentada.forEach((r) => (r.rotation.z += (maq.elevY - antesElev) / 7));
    const h = Math.max(0.01, maq.pilha * ESP_PECA);
    pilha.visible = maq.pilha > 0;
    pilha.scale.y = h;
    pilha.position.y = maq.elevY + 0.4 + h / 2;
    texLat.repeat.set(1, (h * 1.1) / 16);
    folhaVerde.position.y = maq.elevY + 0.3;

    mat.verde.emissiveIntensity = 1.0 + 0.25 * Math.sin(estado.relogio * 3);
    pas.rotation.x += dt * 22;
    vent.rotation.y = Math.PI * 0.8 + 0.35 * Math.sin(estado.relogio * 0.35);
  }

  function atualizarZonas(dt: number) {
    const ativos = new Set(estado.parada ? ROTEIRO[estado.parada.i].pontos : []);
    const emergAtiva = Boolean(estado.parada && ROTEIRO[estado.parada.i].emergencia);
    const pulso = 0.5 + 0.5 * Math.sin(estado.relogio * 5);
    for (const z of zonas) {
      const ativo = ativos.has(z.p.id);
      const visto = estado.vistos.has(z.p.id);
      const alvo = ativo ? 1 : estado.fim && visto ? 0.55 : visto ? 0.3 : 0;
      z.brilho = lerp(z.brilho, alvo, 1 - Math.exp(-dt * 6));
      const b = z.brilho;
      z.matZona.opacity = b * (ativo ? 0.12 + 0.12 * pulso : 0.1);
      z.matListra.opacity = b * (ativo ? 0.35 + 0.35 * pulso : 0.28);
      z.matBorda.opacity = b * (ativo ? 0.7 + 0.3 * pulso : 0.6);
      z.texL.offset.x = (z.texL.offset.x + dt * 0.25) % 1;
      z.grupo.visible = b > 0.01;
      z.sprite.material.opacity = Math.min(1, b * 1.2);
      z.sprite.visible = b > 0.01;
      z.sprite.material.depthTest = !ativo;
      const escala = (IT ? 0.55 : 1) * (ativo ? 1 + 0.08 * pulso : 0.75);
      if (IT && !ativo) z.sprite.visible = false;
      z.sprite.scale.set(26 * escala, 23.5 * escala, 1);
      for (const parte of z.partes) {
        if (parte.z.bailarino) parte.objs.forEach((o) => (o.position.y = maq.yBailarino));
        if (parte.z.noPalete) parte.objs.forEach((o) => (o.position.y = maq.elevY - ALT_PALETE / 2));
        if (parte.z.naPilha) {
          const h = Math.max(1, maq.pilha * ESP_PECA);
          parte.objs.forEach((o) => {
            o.scale.y = h + 2;
            o.position.y = maq.elevY + h / 2;
          });
        }
        if (parte.z.sobPalete) {
          const alt = Math.max(1, maq.elevY - ALT_PALETE - 10);
          parte.objs.forEach((o) => {
            o.scale.y = alt;
            o.position.y = alt / 2;
          });
        }
      }
    }
    for (const [id, obj] of Object.entries(extras)) obj.visible = ativos.has(id);
    if (extras.gancho) extras.gancho.position.x = X_RODAS - 16 - 6 * Math.max(0, Math.sin(estado.relogio * 2));
    marcador.visible = Boolean(estado.parada && ROTEIRO[estado.parada.i].seguirTecido);
    const visEmerg = emergAtiva ? 0.65 + 0.35 * pulso : estado.fim || estado.vistos.has("emergencia") ? 0.55 : 0;
    aneisEmerg.forEach((a) => {
      (a.material as THREE.Material).opacity = visEmerg;
      a.visible = visEmerg > 0.01;
      a.lookAt(cam.position);
      const s = emergAtiva ? 1 + 0.25 * pulso : 1;
      a.scale.set(s, s, s);
    });
  }

  function passo(dt: number) {
    if (estado.tocando) {
      estado.relogio += dt;
      passoMaquina(dt);
      if (!estado.fim) {
        let novoT = estado.t + dt;
        estado.aguardando = null;
        if (IT) {
          const seg = segs.find((sg) => estado.t < sg.fim);
          if (seg && seg.tipo === "pausa" && novoT >= seg.fim && estado.passe !== seg.i) {
            novoT = seg.fim - 1e-6;
            estado.aguardando = seg.i;
          }
        }
        estado.t = novoT;
        if (estado.t >= total) {
          estado.t = total;
          estado.fim = true;
          estado.noFim = 0;
          notificar();
        }
      } else if (estado.auto) {
        estado.noFim += dt;
        if (estado.noFim > ESPERA_GERAL) estado.fechando = true;
      }
    }
    if (estado.fechando) {
      estado.veu = Math.min(1, estado.veu + dt / 0.7);
      if (estado.veu >= 1) {
        estado.fechando = false;
        reiniciar();
        estado.saltar = true;
      }
    } else estado.veu = Math.max(0, estado.veu - dt / 0.7);

    let alvo: THREE.Vector3;
    let off: THREE.Vector3;
    estado.parada = null;
    if (estado.fim) {
      const g = geral();
      alvo = new V3(...g.alvo);
      off = new V3(...g.off);
    } else {
      const seg = segs.find((s) => estado.t < s.fim) || segs[segs.length - 1];
      const p = ROTEIRO[seg.i];
      if (seg.tipo === "pausa") {
        alvo = new V3(...p.alvo);
        off = new V3(...p.off);
        if (p.seguirTecido && maq.caminho) {
          const caminho = maq.caminho;
          const u = suave(0.05, 0.92, (estado.t - seg.ini) / (seg.fim - seg.ini));
          const pt = pontoNoCaminho(caminho, u * caminho.s[caminho.s.length - 1]);
          marcador.position.set(pt.x, pt.y + 1, 0);
          alvo = new V3(pt.x, pt.y, 0);
        }
        estado.parada = seg;
        estado.ultima = seg.i;
        p.pontos.forEach((id) => estado.vistos.add(id));
        if (p.emergencia) estado.vistos.add("emergencia");
      } else {
        const u = suave(0, 1, (estado.t - seg.ini) / (seg.fim - seg.ini));
        const q = ROTEIRO[seg.i + 1] || geral();
        alvo = new V3(...p.alvo).lerp(new V3(...q.alvo), u);
        off = lerpOff(p.off, q.off, u);
      }
      off.applyAxisAngle(new V3(0, 1, 0), 0.06 * Math.sin(estado.relogio * 0.45));
      const aspecto = W > 0 && H > 0 ? W / H : 1.6;
      off.multiplyScalar(Math.max(1, Math.pow(1.3 / aspecto, 0.85)));
    }

    const desejada = tmpV.copy(alvo).add(off);
    const f = estado.saltar || !Number.isFinite(camPos.x) ? 1 : 1 - Math.exp(-dt * 3.2);
    estado.saltar = false;
    if (f === 1) {
      camPos.copy(desejada);
      camAlvo.copy(alvo);
    } else {
      camPos.lerp(desejada, f);
      camAlvo.lerp(alvo, f);
    }
    cam.position.copy(camPos);
    cam.lookAt(camAlvo);

    const estreito = W < 760;
    const temCartao = !estado.fim && estado.ultima !== null;
    const alvoDesloc = temCartao && !estreito ? 150 : 0;
    const alvoDeslocY = temCartao && estreito ? Math.min(H * 0.3, (elDoca.offsetHeight || 0) / 2) : 0;
    estado.desloc = lerp(estado.desloc || 0, alvoDesloc, f);
    estado.deslocY = lerp(estado.deslocY || 0, alvoDeslocY, f);
    cam.setViewOffset(W, H, estado.desloc, estado.deslocY, W, H);
    cam.updateMatrixWorld();
    atualizarZonas(dt);

    acumTexto += dt;
    if (acumTexto > 0.2) {
      acumTexto = 0;
      const nVistos = PONTOS.filter((p) => estado.vistos.has(p.id)).length;
      elVistos.textContent = `${nVistos}/${PONTOS.length}`;
      notificar();
      if (!IT) desenharTelaPainel(null);
      if (IT) {
        const ult = estado.ultima !== null && !estado.fim ? ROTEIRO[estado.ultima] : null;
        const etapa = ult ? zonaPorId[ult.pontos[0]] : null;
        const etapaIt = etapa?.p as ItStepSpec | undefined;
        const tela =
          etapaIt?.tela &&
          etapaIt.tela.titulo !== "Regulador do freio" &&
          ult?.alvo === PAINEL_C
            ? etapaIt.tela
            : null;
        desenharTelaPainel(tela);
        if (etapaIt?.tela?.linhas) {
          const rotulo = rotulos.find((r) => r.z === etapa);
          if (rotulo) {
            etapaIt.tela.linhas.forEach((item, k) => {
              if (typeof item.value === "function") {
                const cel = rotulo.card.querySelector(`[data-v="${k}"]`);
                if (cel) cel.textContent = String(item.value(maq.pilha, PILHA_MAX));
              }
            });
          }
        }
      }
      const p = estado.parada ? ROTEIRO[estado.parada.i] : null;
      elEtapa.textContent = estado.fim
        ? `Visão geral${
            estado.auto ? ` · recomeça em ${Math.max(1, Math.ceil(ESPERA_GERAL - estado.noFim))} s` : ""
          }`
        : p
        ? p.titulo
        : "Indo para o próximo ponto...";
      if (IT && estado.aguardando !== null && estado.aguardando !== undefined && !estado.fim) {
        elEtapa.textContent += " · leia e avance quando quiser";
      }
    }

    sobre.classList.toggle("cb-geral", estado.fim);
    sobre.classList.toggle(
      "cb-aguardando",
      IT && !estado.fim && estado.aguardando !== null && estado.aguardando !== undefined
    );
    elVeu.style.opacity = String(estado.veu);
    elBarra.style.width = `${(estado.t / total) * 100}%`;
    const ultima = estado.ultima !== null ? ROTEIRO[estado.ultima] : null;
    const posicionar = (el: HTMLElement, v: THREE.Vector3) => {
      const pr = tmpV.copy(v).project(cam);
      const x = ((pr.x + 1) / 2) * W;
      const y = ((1 - pr.y) / 2) * H;
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      return pr.z < 1 && x > -40 && x < W + 40 && y > -40 && y < H + 40;
    };
    sobre.classList.toggle("cb-estreito", W < 760);
    sobre.classList.toggle("cb-baixo", H < 620);
    for (const r of rotulos) {
      r.dentro = posicionar(r.el, r.ancora);
      const ativo = Boolean(!estado.fim && ultima && ultima.pontos.includes(r.z.p.id));
      r.el.classList.toggle("on", estado.vistos.has(r.z.p.id) && r.dentro);
      r.el.classList.toggle("ativo", ativo);
      r.card.classList.toggle("on", ativo);
    }
    if (estado.fim) {
      const ocupados: { x0: number; x1: number; y0: number; y1: number }[] = [];
      const ordem = [...rotulos].sort((a, b) => {
        if (a.z.nivel === b.z.nivel) return Number(a.z.n) - Number(b.z.n);
        return a.z.nivel === "alto" ? -1 : 1;
      });
      for (const r of ordem) {
        if (!r.dentro) continue;
        const pr = tmpV.copy(r.ancora).project(cam);
        const x = ((pr.x + 1) / 2) * W;
        const y = ((1 - pr.y) / 2) * H;
        const caixaR = {
          x0: x - 12,
          x1: x + 18 + r.z.p.titulo.length * 6.3,
          y0: y - 13,
          y1: y + 13,
        };
        const bate = ocupados.some(
          (o) => caixaR.x0 < o.x1 && caixaR.x1 > o.x0 && caixaR.y0 < o.y1 && caixaR.y1 > o.y0
        );
        r.el.classList.toggle("sem-titulo", bate);
        ocupados.push(bate ? { x0: x - 12, x1: x + 12, y0: y - 12, y1: y + 12 } : caixaR);
      }
    } else rotulos.forEach((r) => r.el.classList.remove("sem-titulo"));
    cardEmerg.classList.toggle("on", Boolean(!estado.fim && ultima && ultima.emergencia));
  }

  const relogio = new THREE.Clock();
  let quadro = 0;
  const laco = () => {
    quadro = requestAnimationFrame(laco);
    const dt = Math.min(relogio.getDelta(), 0.05);
    if (!W || !H) return;
    passo(dt);
    renderer.render(cena, cam);
  };
  if (W && H) passo(0);
  laco();
  notificar();

  const ro = new ResizeObserver(() => {
    W = palco.clientWidth;
    H = palco.clientHeight;
    if (!W || !H) return;
    renderer.setSize(W, H);
    cam.aspect = W / H;
    cam.updateProjectionMatrix();
  });
  ro.observe(palco);

  return {
    proximaEtapa,
    alternar() {
      interagir();
      if (estado.fim) reiniciar();
      else {
        estado.tocando = !estado.tocando;
        notificar();
      }
    },
    reiniciar() {
      interagir();
      reiniciar();
    },
    irParaFim() {
      interagir();
      irParaFim();
    },
    desmontar() {
      cancelAnimationFrame(quadro);
      ro.disconnect();
      window.removeEventListener("keydown", teclaFoto);
      cena.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        ms.forEach((m) => m.dispose());
      });
      texturas.forEach((t) => t.dispose());
      ambiente.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      sobre.innerHTML = "";
    },
  };
}

export default function MaquinaCB3D({
  machineCode = "CB-01",
  modo = "seguranca",
  dados,
  fotosBase = "/fotos-it/",
  onCompleteSafety,
  onClose,
  safetyAlreadyCompleted = false,
}: MaquinaCB3DProps) {
  const palcoRef = useRef<HTMLDivElement | null>(null);
  const sobreRef = useRef<HTMLDivElement | null>(null);
  const motorRef = useRef<TourController | null>(null);
  const [ui, setUi] = useState({
    tocando: true,
    fim: false,
    vistosCount: 0,
    totalCount: modo === "it" ? CB_ETAPAS_IT.length : CB_PERIGOS.length,
  });
  const [revisionToast, setRevisionToast] = useState<string | null>(null);

  useEffect(() => {
    if (!palcoRef.current || !sobreRef.current) return;
    const mergedDados: Required<MaquinaCB3DDados> = {
      ...DEFAULT_DADOS,
      ...dados,
    };
    const m = montarMaquina(
      palcoRef.current,
      sobreRef.current,
      mergedDados,
      setUi,
      modo,
      fotosBase,
      machineCode,
      (msg) => {
        setRevisionToast(msg);
        setTimeout(() => setRevisionToast(null), 4000);
      }
    );
    motorRef.current = m;
    return () => {
      m.desmontar();
      motorRef.current = null;
    };
  }, [dados, modo, fotosBase, machineCode]);

  const progressPct = Math.round((ui.vistosCount / Math.max(1, ui.totalCount)) * 100);

  return (
    <div className="cb-raiz flex-1 min-h-0 flex flex-col gap-2">
      <style dangerouslySetInnerHTML={{ __html: ESTILO_MAQUINA_CB }} />

      {revisionToast && (
        <div className="px-3 py-2 rounded-xl bg-amber-100 border border-amber-400 text-amber-950 text-xs font-black">
          {revisionToast}
        </div>
      )}

      <div className="cb-palco flex-1 min-h-[300px] border-2 border-slate-300 shadow-inner" ref={palcoRef}>
        <div className="cb-sobre" ref={sobreRef} />
      </div>

      {/* Barra Inferior de Controles + Conclusão do Treinamento */}
      <div className="chrome-card bg-white px-3 py-2 border border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => motorRef.current?.alternar()}
            className="glossy-pill glossy-pill-white px-3 py-1.5 text-xs font-black text-slate-900 border border-slate-300 gap-1 cursor-pointer"
          >
            {ui.fim ? (
              <>
                <RotateCcw className="w-3.5 h-3.5 text-sky-700" />
                <span>Ver de novo</span>
              </>
            ) : ui.tocando ? (
              <>
                <Pause className="w-3.5 h-3.5 text-slate-700" />
                <span>Pausar</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 text-emerald-700" />
                <span>Continuar</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => motorRef.current?.reiniciar()}
            className="glossy-pill glossy-pill-white px-3 py-1.5 text-xs font-black text-slate-900 border border-slate-300 gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-700" />
            <span>Recomeçar</span>
          </button>

          <button
            type="button"
            onClick={() => motorRef.current?.irParaFim()}
            className="glossy-pill glossy-pill-white px-3 py-1.5 text-xs font-black text-slate-900 border border-slate-300 gap-1 cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5 text-sky-700" />
            <span>Visão Geral</span>
          </button>

          <span className="text-[11px] font-mono font-bold text-slate-600 ml-1">
            Pontos visualizados: <strong className="text-slate-950">{ui.vistosCount}/{ui.totalCount}</strong> ({progressPct}%)
          </span>
        </div>

        <div className="flex items-center gap-2">
          {modo === "seguranca" && onCompleteSafety && (
            <button
              type="button"
              onClick={onCompleteSafety}
              className="glossy-pill glossy-pill-blue px-4 py-2 text-xs sm:text-sm font-black text-white gap-1.5 shadow-md cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 stroke-[2.5]" />
              <span>
                {safetyAlreadyCompleted || ui.fim
                  ? `Liberar OPs da ${machineCode}`
                  : `Concluir Segurança e Liberar ${machineCode}`}
              </span>
            </button>
          )}

          {modo === "it" && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="glossy-pill glossy-pill-navy px-4 py-2 text-xs sm:text-sm font-black text-white gap-1.5 shadow-md cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Fechar IT e Voltar ao Corte</span>
            </button>
          )}

          {modo === "seguranca" && !onCompleteSafety && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="glossy-pill glossy-pill-navy px-4 py-2 text-xs font-black text-white gap-1 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Voltar</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

const ESTILO_MAQUINA_CB = `
.cb-raiz{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#1d262c}
.cb-palco{position:relative;width:100%;height:100%;border-radius:12px;overflow:hidden;background:${COR.fundo}}
.cb-palco canvas{display:block;width:100%;height:100%}
.cb-sobre{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.cb-hud{position:absolute;left:12px;top:10px;background:rgba(255,255,255,.94);border-radius:10px;padding:7px 12px;box-shadow:0 2px 10px rgba(0,0,0,.1);z-index:3;border:1px solid rgba(203,213,225,.8)}
.cb-maq{font-size:11px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:.03em}
.cb-etapa{font-size:15px;font-weight:800;margin-top:1px;color:#020617}
.cb-stats{position:absolute;right:12px;top:10px;display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;max-width:56%;z-index:3}
.cb-chip{background:rgba(255,255,255,.94);border-radius:8px;padding:4px 9px;font-size:10px;font-weight:700;color:#475569;box-shadow:0 2px 10px rgba(0,0,0,.08);border-top:3px solid #9aa1a6}
.cb-chip b{display:block;font-size:14px;font-weight:900;color:#020617;font-variant-numeric:tabular-nums}
.cb-chip.alto{border-top-color:${COR.alto}}.cb-chip.medio{border-top-color:${COR.medio}}.cb-chip.seguro{border-top-color:${COR.seguro}}.cb-chip.it{border-top-color:${COR.it}}
.cb-rot{position:absolute;left:0;top:0;opacity:0;transition:opacity .4s;display:flex;align-items:center;gap:4px;width:max-content;pointer-events:none}
.cb-rot.on{opacity:.92}
.cb-rot .pin{flex:none;width:24px;height:24px;border-radius:50%;background:${COR.alto};color:#fff;font-weight:800;font-size:12px;display:grid;place-items:center;box-shadow:0 0 0 3px rgba(255,255,255,.9),0 3px 10px rgba(0,0,0,.25);transform:translate(-50%,-50%)}
.cb-rot.medio .pin{background:${COR.medio}}
.cb-rot .corpo{background:rgba(255,255,255,.94);border-radius:6px;padding:3px 7px;box-shadow:0 3px 10px rgba(0,0,0,.14);transform:translate(-6px,-50%);max-width:170px}
.cb-rot h4{margin:0;font-size:11.5px;font-weight:700;line-height:1.25}
.cb-rot.ativo{z-index:2;opacity:1}
.cb-rot.ativo .pin{animation:cb-pulso 1.2s ease-in-out infinite}
@keyframes cb-pulso{0%,100%{box-shadow:0 0 0 3px rgba(255,255,255,.9),0 0 0 6px rgba(224,49,43,.0)}50%{box-shadow:0 0 0 3px rgba(255,255,255,.9),0 0 0 10px rgba(224,49,43,.35)}}
.cb-geral .cb-rot.on{opacity:1}
.cb-rot.sem-titulo .corpo{display:none}
.cb-sobre:not(.cb-geral) .cb-rot:not(.ativo) .corpo{display:none}
.cb-sobre:not(.cb-geral) .cb-rot:not(.ativo) .pin{width:20px;height:20px;font-size:10.5px}
.cb-doca{position:absolute;right:12px;top:68px;bottom:12px;width:300px;overflow:hidden;display:flex;flex-direction:column;gap:8px;justify-content:flex-start;z-index:3}
.cb-card{display:none;background:#fff;border-radius:10px;padding:10px 12px 11px;box-shadow:0 8px 24px rgba(0,0,0,.22);border-left:5px solid ${COR.alto};animation:cb-entra .35s ease-out}
.cb-card.on{display:block;max-height:100%;overflow-y:auto;pointer-events:auto;scrollbar-width:thin}
.cb-card.it.on{display:flex;flex-direction:column;min-height:0;overflow:hidden}
.cb-card.it .topo,.cb-card.it .cb-rodape,.cb-card.it .cb-acoes{flex:none}
.cb-rolagem{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;margin-right:-6px;padding-right:6px}
.cb-rodape{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px}
.cb-rodape .fotos{margin:0!important;text-align:right}
.cb-card.medio{border-left-color:${COR.medio}}
.cb-card.seguro{border-left-color:${COR.seguro}}
@keyframes cb-entra{from{opacity:0;transform:translateX(16px)}to{opacity:1;transform:none}}
.cb-card .topo{display:flex;gap:9px;align-items:flex-start}
.cb-card .num{flex:none;width:28px;height:28px;border-radius:50%;background:${COR.alto};color:#fff;font-weight:800;display:grid;place-items:center;font-size:13px}
.cb-card.medio .num{background:${COR.medio}}
.cb-card.seguro .num{background:${COR.seguro};font-size:10px}
.cb-card h4{margin:0;font-size:14.5px;font-weight:800;line-height:1.2;color:#020617}
.cb-card .tag{display:inline-block;margin-top:3px;font-size:10px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#fff;background:${COR.alto};border-radius:4px;padding:1px 6px}
.cb-card.medio .tag{background:${COR.medio}}
.cb-card.seguro .tag{background:${COR.seguro}}
.cb-card dl{margin:5px 0 0;font-size:11.5px;line-height:1.34}
.cb-card dt{font-weight:800;color:#475569;font-size:10px;text-transform:uppercase;letter-spacing:.03em;margin-top:5px}
.cb-card dd{margin:0;color:#0f172a;font-weight:500}
.cb-card ul{margin:7px 0 0;padding-left:18px;font-size:12px;line-height:1.45;color:#0f172a}
.cb-card p{margin:6px 0 0;font-size:11.5px;line-height:1.36;color:#334155}
.cb-card .fotos{font-size:10.5px;color:#64748b;margin-top:5px;font-weight:600}
.cb-baixo .cb-card dt:nth-of-type(4),.cb-baixo .cb-card dd:nth-of-type(4),.cb-baixo .cb-card .fotos{display:none}
.cb-estreito .cb-stats{display:none}
.cb-estreito .cb-doca{left:10px;right:10px;top:auto;bottom:10px;width:auto;max-height:46%;flex-direction:column;justify-content:flex-end;overflow:hidden}
.cb-estreito .cb-rot .corpo{display:none}
.cb-rot.it .pin{background:${COR.it};width:auto;min-width:24px;padding:0 6px;border-radius:12px}
.cb-sobre:not(.cb-geral) .cb-rot.it:not(.ativo) .pin{width:auto;min-width:20px;padding:0 5px}
@keyframes cb-pulso-it{0%,100%{box-shadow:0 0 0 3px rgba(255,255,255,.9),0 0 0 6px rgba(36,120,214,0)}50%{box-shadow:0 0 0 3px rgba(255,255,255,.9),0 0 0 10px rgba(36,120,214,.35)}}
.cb-rot.it.ativo .pin{animation:cb-pulso-it 1.2s ease-in-out infinite}
.cb-card.it{border-left-color:${COR.it}}
.cb-card.it .num{background:${COR.it};width:auto;min-width:28px;padding:0 6px;border-radius:14px}
.cb-card.it .tag{background:${COR.it}}
.cb-ver-foto{pointer-events:auto;margin:0;white-space:nowrap;font:inherit;font-size:12px;font-weight:700;padding:6px 11px;border-radius:7px;border:1px solid #b9cfe8;background:#eef5fd;color:#174c86;cursor:pointer}
.cb-ver-foto:hover{background:#e0eefc}
.cb-foto-modal{position:absolute;inset:0;z-index:6;display:none;align-items:center;justify-content:center;background:rgba(15,22,28,.78);pointer-events:auto;padding:16px}
.cb-foto-modal.aberto{display:flex;animation:cb-entra .25s ease-out}
.cb-foto-caixa{position:relative;background:#fff;border-radius:12px;padding:10px;width:min(92%,760px);max-height:100%;display:flex;flex-direction:column;box-shadow:0 18px 50px rgba(0,0,0,.45)}
.cb-foto-area{position:relative;display:flex;align-items:center;justify-content:center;min-height:0;flex:1 1 auto;background:#111;border-radius:8px;overflow:hidden}
.cb-foto-area img{display:block;width:100%;height:calc(min(68vh,620px) - 100px);object-fit:contain}
.cb-foto-legenda{padding:8px 4px 2px;font-size:13px;line-height:1.35;color:#46515a}
.cb-foto-legenda b{display:block;color:#020617;font-size:14px}
.cb-foto-fechar{position:absolute;top:-10px;right:-10px;width:32px;height:32px;border-radius:50%;border:2px solid #fff;background:#0f172a;color:#fff;font-size:14px;font-weight:900;cursor:pointer;box-shadow:0 3px 10px rgba(0,0,0,.35);z-index:2}
.cb-foto-ant,.cb-foto-prox{display:none;position:absolute;top:50%;transform:translateY(-50%);width:38px;height:48px;border:none;border-radius:8px;background:rgba(255,255,255,.9);color:#020617;font-size:22px;font-weight:900;line-height:1;cursor:pointer}
.cb-foto-ant{left:8px}.cb-foto-prox{right:8px}
.cb-foto-modal.varias .cb-foto-ant,.cb-foto-modal.varias .cb-foto-prox{display:block}
.cb-acoes{display:none;gap:6px;margin-top:9px;flex-wrap:nowrap;pointer-events:auto}
.cb-aguardando .cb-card.on .cb-acoes{display:flex;animation:cb-entra .35s ease-out}
.cb-acoes button{font:inherit;font-size:12px;font-weight:700;padding:7px 10px;white-space:nowrap;border-radius:7px;cursor:pointer;border:1px solid transparent}
.cb-prox{flex:1 1 auto;background:${COR.it};color:#fff}
.cb-prox:hover{filter:brightness(1.08)}
.cb-rev{flex:none;background:#fff6db;color:#6b4e00;border-color:#f0c94a!important}
.cb-rev:hover{background:#ffefbf}
.cb-card .alerta{margin-top:7px;padding:6px 8px;border-radius:6px;background:#fff6db;border:1px solid #f0c94a;color:#5a4300;font-size:11.5px;font-weight:700}
.tela{margin-top:8px;border:2px solid #2b2f33;border-radius:6px;background:#eef2f6;overflow:hidden;font-size:11px}
.tela-topo{display:flex;justify-content:space-between;background:#dfe6ee;padding:3px 7px;font-weight:700;color:#1c5aa6}
.tela-topo span:last-child{color:#222}
.tela-linha{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:3px 7px}
.tela-linha b{min-width:52px;text-align:center;background:#fff;border:1.5px solid #1c5aa6;border-radius:3px;padding:1px 4px;font-family:ui-monospace,monospace}
.tela-botoes{display:flex;flex-direction:column;align-items:center;gap:3px;padding:6px}
.tela-botoes span{background:#9aa7c7;color:#fff;font-weight:700;padding:2px 0;width:62%;text-align:center;border-radius:3px}
.cb-legenda{position:absolute;left:12px;bottom:12px;display:none;gap:12px;background:rgba(255,255,255,.92);border-radius:8px;padding:6px 10px;font-size:11.5px;font-weight:700;box-shadow:0 2px 10px rgba(0,0,0,.08)}
.cb-geral .cb-legenda{display:flex}
.cb-legenda span::before{content:"";display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px;vertical-align:-1px}
.l-alto::before{background:${COR.alto}}.l-medio::before{background:${COR.medio}}.l-seguro::before{background:${COR.seguro}}.l-it::before{background:${COR.it}}
.cb-veu{position:absolute;inset:0;background:#1d262c;opacity:0;z-index:4;pointer-events:none}
.cb-barra{position:absolute;left:0;bottom:0;height:4px;background:${COR.alto};width:0;z-index:4}
@media (max-width:640px){.cb-geral .cb-legenda{display:none}}
`;
