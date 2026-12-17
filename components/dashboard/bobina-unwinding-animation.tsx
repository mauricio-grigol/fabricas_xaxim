"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Activity, Play, Pause, RotateCcw, Maximize2 } from "lucide-react";
import { WasteRecord } from "@/types/waste";
import { DwBobinaTearRecord } from "@/types/dw";
import { normalizeManualBobinaInput } from "@/lib/utils";
import { aggregateWasteByMonth } from "@/lib/utils/aggregation";

interface BobinaUnwindingAnimationProps {
  records: WasteRecord[];
  dwMap?: Map<string, DwBobinaTearRecord>;
  isTvMode?: boolean;
}

interface MesTourData {
  mes: string;
  mesCompleto: string;
  metros: number;
  falhas: number;
  metrosPorFalha: number;
}

interface TourController {
  avancar: (segundos?: number) => {
    L: number;
    total: number;
    fim: boolean;
    auto: boolean;
    veu: number;
    noFim: number;
  };
  alternar: () => void;
  reiniciar: () => void;
  irParaFim: () => void;
  desmontar: () => void;
}

const NOMES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

function nomeDoMes(mes = "") {
  const nome = NOMES.find(
    (n) => n.slice(0, 3).toLowerCase() === mes.slice(0, 3).toLowerCase()
  );
  return nome ? nome + mes.slice(3) : mes;
}

function formatar(n = 0, casas = 2, aparar = true) {
  const [inteiro, fracao = ""] = Math.abs(n).toFixed(casas).split(".");
  const decimais = aparar ? fracao.replace(/0+$/, "") : fracao;
  return (
    (n < 0 ? "-" : "") +
    inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".") +
    (decimais ? `,${decimais}` : "")
  );
}

function formatarMedia(n = 0) {
  if (!(n > 0)) return "0";
  if (n >= 100) return formatar(n, 0);
  if (n >= 1) return formatar(n, 2);
  return formatar(n, Math.min(12, 1 - Math.floor(Math.log10(n))));
}

const falhaOuFalhas = (n = 0) => (n > 0 && n < 2 ? "falha" : "falhas");

const escapar = (t = "") =>
  String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const suave = (a = 0, b = 1, x = 0) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function tetoRedondo(v = 1) {
  if (!(v > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((x) => x >= v * 1.05) || 10 * p;
}

// ---------- Medidas do mundo 3D (y para cima, bobina na origem) ----------
const R = 112; // raio do rolo
const LARG = 96; // largura do rolo
const TUBO = 36;
const FURO = 27;
const ESP = 3; // espessura da fita
const LFITA = 30; // largura da fita
const RROL = 9.5;
const RHO = RROL + ESP / 2;
const PASSO_TRAMA = 12;
const ROL = { x: 165, y: -150 }; // centro do rolete
const Y0 = ROL.y - RHO; // linha da fita esticada (zero do gráfico)
const CHAO = -218;
const X_SENSOR = 215; // começo do trecho medido
const COMP_TRECHO = 600; // unidades de mundo que representam o trecho de 1.000 m
const X_FIM = X_SENSOR + COMP_TRECHO;
const X_MES0 = X_FIM + 230;
const COLUNA = 190;
const ALT_GRAF = 300;
const CAUDA = 240;
const VEL = 300; // unidades por segundo em velocidade cheia
const PAUSA_MES = 1.8;
const PAUSA_FIM = 2.2;
const ESPERA_GERAL = 8; // segundos na visão geral antes de recomeçar sozinho

const CORES = {
  fundo: "#141a1f",
  chao: "#161c21",
  rafia: "#e3a912",
  rafiaEscura: "#a87706",
  tubo: "#b48a5f",
  furo: "#2b231c",
  metal: "#9aa7ad",
  metalEscuro: "#5f6d74",
  falha: "#ef4f4f",
  grade: "#3a4750",
};

// ---------- Texturas procedurais desenhadas em Canvas ----------
function texturaCanvas(
  largura: number,
  altura: number,
  desenhar: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repetir = false
) {
  const canvas = document.createElement("canvas");
  canvas.width = largura;
  canvas.height = altura;
  const ctx = canvas.getContext("2d");
  if (ctx) desenhar(ctx, largura, altura);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repetir) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  return tex;
}

function sorteador(semente = 7) {
  return () => (semente = (semente * 9301 + 49297) % 233280) / 233280;
}

function texturaFace() {
  return texturaCanvas(1024, 1024, (c, w) => {
    const meio = w / 2;
    const escala = meio / R;
    c.fillStyle = CORES.rafia;
    c.fillRect(0, 0, w, w);
    const sorteio = sorteador(11);
    c.strokeStyle = CORES.rafiaEscura;
    for (let r = TUBO + 3; r < R - 1.5; r += 2.4 + sorteio() * 2.4) {
      c.globalAlpha = 0.24 + sorteio() * 0.4;
      c.lineWidth = 1.2 + sorteio() * 1.4;
      c.beginPath();
      c.arc(meio, meio, r * escala, 0, Math.PI * 2);
      c.stroke();
    }
    c.globalAlpha = 0.12;
    c.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      c.beginPath();
      c.moveTo(
        meio + Math.cos(a) * (TUBO + 4) * escala,
        meio + Math.sin(a) * (TUBO + 4) * escala
      );
      c.lineTo(
        meio + Math.cos(a) * (R - 4) * escala,
        meio + Math.sin(a) * (R - 4) * escala
      );
      c.stroke();
    }
    c.globalAlpha = 1;
    c.fillStyle = CORES.furo;
    c.beginPath();
    c.arc(meio, meio, TUBO * escala, 0, Math.PI * 2);
    c.fill();
  });
}

function texturaLateral() {
  const tex = texturaCanvas(
    1024,
    256,
    (c, w, h) => {
      c.fillStyle = CORES.rafia;
      c.fillRect(0, 0, w, h);
      const sorteio = sorteador(3);
      c.strokeStyle = CORES.rafiaEscura;
      for (let y = -h; y < h * 2; y += 14 + sorteio() * 10) {
        c.globalAlpha = 0.18 + sorteio() * 0.25;
        c.lineWidth = 1.5 + sorteio() * 1.5;
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(w, y + h * 0.35);
        c.stroke();
      }
      c.globalAlpha = 0.1;
      for (let x = 0; x < w; x += 8) c.fillRect(x, 0, 4, h);
    },
    true
  );
  tex.repeat.set(6, 1);
  return tex;
}

function texturaTrama() {
  return texturaCanvas(
    64,
    16,
    (c, w, h) => {
      c.fillStyle = CORES.rafia;
      c.fillRect(0, 0, w, h);
      c.fillStyle = CORES.rafiaEscura;
      c.globalAlpha = 0.3;
      c.fillRect(0, 0, w / 2, h);
    },
    true
  );
}

// ---------- Trajeto geométrico contínuo da fita 3D ----------
function montarTrajeto(pontosDoGrafico: { x: number; y: number }[]) {
  const rol = { x: ROL.x, y: -ROL.y };
  const Rb = R + ESP / 2;
  const ang =
    Math.atan2(rol.y, rol.x) - Math.acos((Rb + RHO) / Math.hypot(rol.x, rol.y));
  const saida = { x: Rb * Math.cos(ang), y: Rb * Math.sin(ang) };
  const entrada = {
    x: rol.x - RHO * Math.cos(ang),
    y: rol.y - RHO * Math.sin(ang),
  };
  const aEntrada = Math.atan2(entrada.y - rol.y, entrada.x - rol.x);
  const aFim = Math.PI / 2;

  const pts: THREE.Vector2[] = [];
  const add = (x: number, y: number) => pts.push(new THREE.Vector2(x, -y));
  const reta = (a: { x: number; y: number }, b: { x: number; y: number }, passo = 3) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / passo));
    for (let i = 1; i <= n; i++) {
      add(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n);
    }
  };
  add(saida.x, saida.y);
  reta(saida, entrada);
  for (let i = 1; i <= 40; i++) {
    const a = aEntrada - ((aEntrada - aFim) * i) / 40;
    add(rol.x + RHO * Math.cos(a), rol.y + RHO * Math.sin(a));
  }

  const iniUp = { x: ROL.x, y: Y0 };
  const ultimo = pontosDoGrafico[pontosDoGrafico.length - 1];
  const vs = [
    iniUp,
    { x: X_FIM, y: Y0 },
    ...pontosDoGrafico,
    { x: ultimo.x + CAUDA, y: ultimo.y },
  ];
  const retaUp = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    reta({ x: a.x, y: -a.y }, { x: b.x, y: -b.y });

  const marcos: number[] = [];
  const rolos: { x: number; y: number; sinal: number; iA: number; s: number }[] = [];
  let atual = iniUp;

  for (let i = 1; i < vs.length - 1; i++) {
    const P = vs[i];
    const d1 = new THREE.Vector2(P.x - vs[i - 1].x, P.y - vs[i - 1].y).normalize();
    const d2 = new THREE.Vector2(vs[i + 1].x - P.x, vs[i + 1].y - P.y).normalize();
    const cruz = d1.x * d2.y - d1.y * d2.x;
    const sinal = cruz > 1e-6 ? 1 : -1;
    const phi = Math.acos(Math.min(1, Math.max(-1, d1.dot(d2))));
    const tl = RHO * Math.tan(phi / 2);
    const A = { x: P.x - d1.x * tl, y: P.y - d1.y * tl };
    const C = { x: A.x - d1.y * sinal * RHO, y: A.y + d1.x * sinal * RHO };
    retaUp(atual, A);
    const iA = pts.length - 1;
    const a0 = Math.atan2(A.y - C.y, A.x - C.x);
    const m = Math.max(6, Math.ceil((phi * RHO) / 1.5));
    for (let j = 1; j <= m; j++) {
      const a = a0 + (sinal * phi * j) / m;
      pts.push(new THREE.Vector2(C.x + RHO * Math.cos(a), C.y + RHO * Math.sin(a)));
    }
    marcos.push(iA + Math.round(m / 2));
    rolos.push({ x: C.x, y: C.y, sinal, iA, s: 0 });
    atual = { x: P.x + d2.x * tl, y: P.y + d2.y * tl };
  }
  retaUp(atual, vs[vs.length - 1]);

  const s = [0];
  for (let i = 1; i < pts.length; i++) {
    s.push(s[i - 1] + pts[i].distanceTo(pts[i - 1]));
  }
  const sDoX = (x: number) => {
    const iRol = pts.findIndex(
      (p, i) => i > 6 && p.y <= Y0 + 0.01 && p.x >= ROL.x - 0.01
    );
    return s[iRol] + (x - pts[iRol].x);
  };
  rolos.forEach((r) => {
    r.s = s[r.iA];
  });
  return { pts, s, marcos, rolos, sDoX, total: s[s.length - 1] };
}

function geometriaFita(pts: THREE.Vector2[], s: number[]) {
  const n = pts.length;
  const pos = new Float32Array(n * 8 * 3);
  const nor = new Float32Array(n * 8 * 3);
  const uv = new Float32Array(n * 8 * 2);
  const idx: number[] = [];
  const zf = LFITA / 2;

  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    const t = new THREE.Vector2().subVectors(b, a).normalize();
    const nn = new THREE.Vector2(-t.y, t.x);
    const cima: [number, number] = [
      pts[i].x + nn.x * (ESP / 2),
      pts[i].y + nn.y * (ESP / 2),
    ];
    const baixo: [number, number] = [
      pts[i].x - nn.x * (ESP / 2),
      pts[i].y - nn.y * (ESP / 2),
    ];
    const vs: [[number, number], number, [number, number, number]][] = [
      [cima, zf, [nn.x, nn.y, 0]],
      [cima, -zf, [nn.x, nn.y, 0]],
      [baixo, -zf, [-nn.x, -nn.y, 0]],
      [baixo, zf, [-nn.x, -nn.y, 0]],
      [baixo, zf, [0, 0, 1]],
      [cima, zf, [0, 0, 1]],
      [cima, -zf, [0, 0, -1]],
      [baixo, -zf, [0, 0, -1]],
    ];
    vs.forEach(([p, z, nv], k) => {
      const o = (i * 8 + k) * 3;
      pos.set([p[0], p[1], z], o);
      nor.set(nv, o);
      uv.set([s[i] / PASSO_TRAMA, k % 2], (i * 8 + k) * 2);
    });
    if (i > 0) {
      for (let f = 0; f < 4; f++) {
        const p = (i - 1) * 8 + f * 2;
        const q = i * 8 + f * 2;
        idx.push(p, q, p + 1, p + 1, q, q + 1);
      }
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

// ---------- Montagem da Cena 3D e Tour de Câmera ----------
function montarTour(
  caixa: HTMLDivElement,
  sobreposicao: HTMLDivElement,
  dados: MesTourData[],
  avisos: {
    texto: (t: string) => void;
    progresso: (p: number, tocando: boolean, fim: boolean) => void;
  }
): TourController {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.cssText =
    "position:absolute;inset:0;width:100%;height:100%;display:block";
  caixa.insertBefore(renderer.domElement, caixa.firstChild);

  const veu = document.createElement("div");
  veu.className = "tr-veu";
  caixa.appendChild(veu);

  const cena = new THREE.Scene();
  cena.background = new THREE.Color(CORES.fundo);
  cena.fog = new THREE.Fog(CORES.fundo, 2200, 9000);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const ambiente = pmrem.fromScene(new RoomEnvironment(), 0.04);
  pmrem.dispose();
  cena.environment = ambiente.texture;
  cena.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(38, 16 / 9, 5, 12000);

  cena.add(new THREE.HemisphereLight(0xdfe8ee, 0x1a2024, 0.9));
  const sol = new THREE.DirectionalLight(0xffffff, 2.4);
  sol.position.set(700, 1100, 900);
  sol.target.position.set(1500, CHAO, 0);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, {
    left: -2400,
    right: 2400,
    top: 1400,
    bottom: -1400,
    near: 10,
    far: 4000,
  });
  sol.shadow.bias = -0.0006;
  sol.shadow.normalBias = 1.5;
  cena.add(sol, sol.target);

  const contra = new THREE.DirectionalLight(0xffe2b0, 0.6);
  contra.position.set(-600, 300, -500);
  cena.add(contra);

  // ---------- Dados do gráfico ----------
  const n = dados.length;
  const medias = dados.map((m) => (m.metros > 0 ? (m.falhas / m.metros) * 1000 : 0));
  const maior = Math.max(...medias, 0);
  const menor = Math.min(...medias);
  const topo = tetoRedondo(maior > 0 ? maior : 1);
  const yDe = (v: number) => Y0 + (v / topo) * ALT_GRAF;
  const pontos = medias.map((v, i) => ({ x: X_MES0 + i * COLUNA, y: yDe(v) }));
  const traj = montarTrajeto(pontos);
  const sSensor = traj.sDoX(X_SENSOR);
  const sFim = traj.sDoX(X_FIM);
  const sMes = traj.marcos.slice(1, 1 + n).map((i) => traj.s[i]);
  const ultimoX = pontos[n - 1].x;

  // ---------- Materiais ----------
  const trama = texturaTrama();
  const mat = {
    face: new THREE.MeshPhysicalMaterial({
      map: texturaFace(),
      roughness: 0.55,
      clearcoat: 0.25,
      clearcoatRoughness: 0.6,
    }),
    lateral: new THREE.MeshPhysicalMaterial({
      map: texturaLateral(),
      roughness: 0.5,
      clearcoat: 0.3,
      clearcoatRoughness: 0.5,
    }),
    tubo: new THREE.MeshStandardMaterial({ color: CORES.tubo, roughness: 0.9 }),
    metal: new THREE.MeshStandardMaterial({
      color: CORES.metal,
      metalness: 0.85,
      roughness: 0.32,
    }),
    metalEscuro: new THREE.MeshStandardMaterial({
      color: CORES.metalEscuro,
      metalness: 0.8,
      roughness: 0.45,
    }),
    fita: new THREE.MeshPhysicalMaterial({
      map: trama,
      roughness: 0.45,
      clearcoat: 0.3,
      side: THREE.DoubleSide,
    }),
    falha: new THREE.MeshStandardMaterial({
      color: CORES.falha,
      emissive: CORES.falha,
      emissiveIntensity: 0.35,
      roughness: 0.4,
    }),
    cromado: new THREE.MeshStandardMaterial({
      color: "#d4dde2",
      metalness: 1,
      roughness: 0.18,
    }),
    grade: new THREE.MeshBasicMaterial({ color: CORES.grade }),
    chao: new THREE.ShadowMaterial({ opacity: 0.45 }),
    led: new THREE.MeshStandardMaterial({
      color: "#3a1010",
      emissive: CORES.falha,
      emissiveIntensity: 0,
    }),
  };

  const peca = (
    geo: THREE.BufferGeometry,
    material: THREE.Material | THREE.Material[],
    {
      pos = [0, 0, 0] as [number, number, number],
      rot = [0, 0, 0] as [number, number, number],
      sombra = true,
      pai = cena as THREE.Object3D,
    } = {}
  ) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = sombra;
    m.receiveShadow = true;
    pai.add(m);
    return m;
  };

  const deitado: [number, number, number] = [Math.PI / 2, 0, 0];
  const haste = (
    de: [number, number, number],
    ate: [number, number, number],
    raio = 4,
    material: THREE.Material = mat.metal,
    sombra = true
  ) => {
    const a = new THREE.Vector3(de[0], de[1], de[2]);
    const b = new THREE.Vector3(ate[0], ate[1], ate[2]);
    const dir = new THREE.Vector3().subVectors(b, a);
    const m = peca(new THREE.CylinderGeometry(raio, raio, dir.length(), 20), material, {
      pos: a.clone().add(b).multiplyScalar(0.5).toArray(),
      sombra,
    });
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return m;
  };

  // Chão
  peca(new THREE.PlaneGeometry(30000, 20000), mat.chao, {
    pos: [1500, CHAO, 0],
    rot: [-Math.PI / 2, 0, 0],
    sombra: false,
  });

  // Rolo da Bobina
  const rolo = new THREE.Group();
  cena.add(rolo);
  peca(
    new THREE.CylinderGeometry(R, R, LARG, 160, 1, false),
    [mat.lateral, mat.face, mat.face],
    { rot: deitado, pai: rolo }
  );
  const h = LARG / 2 + 4;
  const perfil = [
    [FURO, -h],
    [TUBO, -h],
    [TUBO, h],
    [FURO, h],
    [FURO, -h],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  peca(new THREE.LatheGeometry(perfil, 96), mat.tubo, { rot: deitado, pai: rolo });
  peca(new THREE.CylinderGeometry(20, 20, LARG + 18, 48), mat.metal, {
    rot: deitado,
    pai: rolo,
  });
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    peca(new THREE.BoxGeometry(14, 7, 8), mat.metalEscuro, {
      pos: [Math.cos(a) * 20.5, Math.sin(a) * 20.5, LARG / 2 + 6],
      rot: [0, 0, a],
      pai: rolo,
    });
  }

  // Cavalete metálico
  const zLado = LARG / 2 + 24;
  const pe = 70;
  const travessa = CHAO + 70;
  const naPerna = (y: number, lado: number) => (lado * pe * y) / (CHAO + 4);
  peca(new THREE.CylinderGeometry(7, 7, zLado * 2 + 16, 32), mat.metalEscuro, {
    rot: deitado,
    sombra: false,
  });
  [1, -1].forEach((z) => {
    peca(new THREE.CylinderGeometry(13, 13, 10, 32), mat.metal, {
      pos: [0, 0, z * zLado],
      rot: deitado,
    });
    haste([0, 0, z * zLado], [-pe, CHAO + 4, z * zLado], 3.8);
    haste([0, 0, z * zLado], [pe, CHAO + 4, z * zLado], 3.8);
    haste(
      [naPerna(travessa, -1), travessa, z * zLado],
      [naPerna(travessa, 1), travessa, z * zLado],
      3
    );
    [-pe, pe].forEach((x) =>
      peca(new THREE.BoxGeometry(30, 6, 22), mat.metalEscuro, {
        pos: [x, CHAO + 3, z * zLado],
      })
    );
  });

  // Rolete guia
  const zPoste = -(LFITA / 2 + 14);
  peca(new THREE.CylinderGeometry(RROL, RROL, LFITA + 14, 40), mat.metal, {
    pos: [ROL.x, ROL.y, 0],
    rot: deitado,
  });
  peca(new THREE.CylinderGeometry(3, 3, -zPoste, 16), mat.metalEscuro, {
    pos: [ROL.x, ROL.y, zPoste / 2],
    rot: deitado,
    sombra: false,
  });
  haste([ROL.x, ROL.y, zPoste], [ROL.x, CHAO + 4, zPoste], 4);
  peca(new THREE.BoxGeometry(24, 6, 20), mat.metalEscuro, {
    pos: [ROL.x, CHAO + 3, zPoste],
  });

  // Pórtico do sensor óptico no começo do trecho
  const zSensor = LFITA / 2 + 12;
  const ySensor = Y0 + 46;
  [1, -1].forEach((z) =>
    haste([X_SENSOR, CHAO + 4, z * zSensor], [X_SENSOR, ySensor, z * zSensor], 3.2)
  );
  peca(new THREE.BoxGeometry(22, 14, zSensor * 2 + 8), mat.metalEscuro, {
    pos: [X_SENSOR, ySensor + 4, 0],
  });
  peca(new THREE.SphereGeometry(4, 20, 12), mat.led, {
    pos: [X_SENSOR, ySensor + 4, zSensor + 5],
    sombra: false,
  });

  // Régua do trecho medido
  const zRegua = LFITA / 2 + 10;
  const yRegua = Y0 - 16;
  haste([X_SENSOR, yRegua, zRegua], [X_FIM, yRegua, zRegua], 1.4, mat.metalEscuro, false)
    .rotation.z = Math.PI / 2;
  for (let k = 0; k <= 10; k++) {
    const x = X_SENSOR + (k * COMP_TRECHO) / 10;
    peca(new THREE.BoxGeometry(1.6, k % 5 === 0 ? 14 : 8, 1.6), mat.metalEscuro, {
      pos: [x, yRegua - (k % 5 === 0 ? 7 : 4), zRegua],
      sombra: false,
    });
  }

  // Fita 3D
  const geoFita = geometriaFita(traj.pts, traj.s);
  peca(geoFita, mat.fita);

  // Objetos revelados conforme a fita avança
  const revelaveis: { obj: THREE.Object3D; s: number }[] = [];
  const revelar = (obj: THREE.Object3D, s: number) => {
    obj.visible = false;
    revelaveis.push({ obj, s });
    return obj;
  };

  // Falhas do mês mais recente no trecho medido de 1.000 m
  const atual = dados[n - 1];
  const espaco = atual.falhas > 0 ? atual.metros / atual.falhas : Infinity;
  const pxPorMetro = COMP_TRECHO / 1000;
  const falhas: { metro: number; x: number; s: number }[] = [];
  if (espaco * pxPorMetro >= 4) {
    for (let k = 0; (k + 0.5) * espaco < 1000 && k < 400; k++) {
      const metro = (k + 0.5) * espaco;
      const x = X_SENSOR + metro * pxPorMetro;
      falhas.push({ metro, x, s: sSensor + metro * pxPorMetro });
    }
  }
  const geoDisco = new THREE.CylinderGeometry(5.5, 5.5, 1.2, 24);
  const geoBandeira = new THREE.BoxGeometry(14, 10, 1.5);
  falhas.forEach((f) => {
    const g = new THREE.Group();
    peca(geoDisco, mat.falha, {
      pos: [f.x, Y0 + ESP / 2 + 0.7, 0],
      sombra: false,
      pai: g,
    });
    const vara = haste([f.x, Y0 + ESP / 2, 0], [f.x, Y0 + 34, 0], 0.9, mat.falha);
    vara.removeFromParent();
    g.add(vara);
    peca(geoBandeira, mat.falha, { pos: [f.x + 7, Y0 + 29, 0], pai: g });
    cena.add(g);
    revelar(g, f.s);
  });

  // Grade do gráfico
  const xGradeIni = X_MES0 - 130;
  const xGradeFim = ultimoX + 90;
  const grade = [0, topo / 2, topo];
  grade.forEach((v) => {
    const m = peca(
      new THREE.BoxGeometry(xGradeFim - xGradeIni, v === 0 ? 1.6 : 0.9, 0.9),
      mat.grade,
      {
        pos: [(xGradeIni + xGradeFim) / 2, yDe(v), -LFITA / 2 - 14],
        sombra: false,
      }
    );
    revelar(m, sFim);
  });

  // Rolos-guia 3D em cada vértice da fita
  const zFlange = LFITA / 2 + 4.5;
  const zPosteRolo = -(LFITA / 2 + 22);
  const geoRolo = {
    corpo: new THREE.CylinderGeometry(RROL, RROL, LFITA + 6, 48),
    borda: new THREE.TorusGeometry(RROL, 1.1, 10, 48),
    flange: new THREE.CylinderGeometry(RROL + 6.5, RROL + 6.5, 2.4, 48),
    cubo: new THREE.CylinderGeometry(4.5, 4.5, 3.5, 24),
    parafuso: new THREE.CylinderGeometry(1.3, 1.3, 1.6, 10),
    eixo: new THREE.CylinderGeometry(2.6, 2.6, zFlange - zPosteRolo + 4, 16),
    mancal: new THREE.BoxGeometry(14, 16, 10),
    sapata: new THREE.BoxGeometry(26, 6, 22),
  };

  const rolosGuia = traj.rolos.map((r, i) => {
    const grupo = new THREE.Group();
    grupo.position.set(r.x, r.y, 0);
    cena.add(grupo);
    const flangeMat = mat.metalEscuro.clone();
    flangeMat.emissive = new THREE.Color(CORES.rafia);
    flangeMat.emissiveIntensity = 0;
    const giro = new THREE.Group();
    grupo.add(giro);
    peca(geoRolo.corpo, mat.cromado, { rot: deitado, pai: giro });
    [1, -1].forEach((z) => {
      peca(geoRolo.borda, mat.cromado, {
        pos: [0, 0, z * (LFITA / 2 + 3)],
        pai: giro,
        sombra: false,
      });
      peca(geoRolo.flange, flangeMat, {
        pos: [0, 0, z * zFlange],
        rot: deitado,
        pai: giro,
      });
    });
    peca(geoRolo.cubo, mat.metal, {
      pos: [0, 0, zFlange + 2.5],
      rot: deitado,
      pai: giro,
      sombra: false,
    });
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      peca(geoRolo.parafuso, mat.metal, {
        pos: [Math.cos(a) * 10, Math.sin(a) * 10, zFlange + 1.6],
        rot: deitado,
        pai: giro,
        sombra: false,
      });
    }
    peca(geoRolo.eixo, mat.metalEscuro, {
      pos: [0, 0, (zFlange + zPosteRolo) / 2],
      rot: deitado,
      pai: grupo,
      sombra: false,
    });
    peca(geoRolo.mancal, mat.metalEscuro, { pos: [0, 0, zPosteRolo], pai: grupo });
    const poste = haste([r.x, r.y - 6, zPosteRolo], [r.x, CHAO + 4, zPosteRolo], 3.4);
    poste.removeFromParent();
    poste.position.sub(grupo.position);
    grupo.add(poste);
    peca(geoRolo.sapata, mat.metalEscuro, {
      pos: [0, CHAO + 3 - r.y, zPosteRolo],
      pai: grupo,
    });
    grupo.visible = false;
    return { ...r, grupo, giro, flangeMat, mes: i - 1 };
  });

  // ---------- Rótulos em HTML projetados sobre a cena 3D ----------
  const rotulos: {
    el: HTMLDivElement;
    pos: THREE.Vector3;
    s: number;
    on: boolean;
  }[] = [];

  const rotulo = (
    html: string,
    pos: [number, number, number],
    s: number,
    cls = ""
  ) => {
    const el = document.createElement("div");
    el.className = `tr-rot ${cls}`;
    el.innerHTML = html;
    sobreposicao.appendChild(el);
    const r = { el, pos: new THREE.Vector3(pos[0], pos[1], pos[2]), s, on: false };
    rotulos.push(r);
    return r;
  };

  rotulo(
    `<b>Sensor Óptico</b><span>início do trecho de 1.000 m</span>`,
    [X_SENSOR, ySensor + 14, 0],
    sSensor - 260,
    "tr-nota"
  );

  for (let k = 0; k <= 10; k++) {
    const x = X_SENSOR + (k * COMP_TRECHO) / 10;
    const extremo = k === 0 || k === 10;
    rotulo(
      `${formatar(k * 100, 0)} m`,
      [x, yRegua - 16, zRegua],
      sSensor + (k * COMP_TRECHO) / 10,
      `tr-regua tr-baixo ${extremo ? "" : "tr-menor"}`
    );
  }

  const muitas = falhas.length > 24;
  falhas.forEach((f, k) => {
    if (muitas && k % Math.ceil(falhas.length / 12) !== 0) return;
    rotulo(
      `${k + 1}ª · ${formatar(f.metro, 0)} m`,
      [f.x + 7, Y0 + 40, 0],
      f.s,
      "tr-falha tr-menor"
    );
  });

  // Cartão do fim do trecho de 1.000 m: exibe ambos ("1 falha a cada X m" e média por 1.000 m)
  const media = medias[n - 1];
  rotulo(
    `<small>${escapar(atual.mesCompleto || nomeDoMes(atual.mes))} · Trecho de 1.000 m</small>` +
      (atual.falhas > 0
        ? `<b>1 falha a cada ${formatar(atual.metrosPorFalha, 0)} m</b>` +
          `<span class="tr-submedia">Média de ${formatarMedia(media)} ${falhaOuFalhas(media)} / 1.000 m</span>` +
          `<span>${formatar(atual.falhas, 0)} falhas em ${formatar(atual.metros, 0)} m</span>`
        : `<b>Nenhuma falha</b><span>em ${formatar(atual.metros, 0)} m</span>`),
    [X_FIM, Y0 + 76, 0],
    sFim,
    "tr-cartao tr-fim"
  );

  grade.forEach((v) => {
    rotulo(formatar(v, 2), [xGradeIni, yDe(v), -LFITA / 2 - 14], sFim, "tr-eixo");
  });
  rotulo(
    "falhas a cada 1.000 m",
    [xGradeIni, yDe(topo) + 34, -LFITA / 2 - 14],
    sFim,
    "tr-eixo tr-titulo-eixo"
  );

  // Cartões de cada mês no gráfico: exibem "1 falha a cada X m" e média por 1.000 m
  const cartoes = pontos.map((p, i) => {
    const m = dados[i];
    const anterior = i > 0 ? medias[i - 1] : null;
    let delta = "";
    if (anterior !== null) {
      const d = medias[i] - anterior;
      const cls = d > 0.0001 ? "pior" : d < -0.0001 ? "melhor" : "igual";
      const seta = d > 0.0001 ? "▲" : d < -0.0001 ? "▼" : "=";
      delta = `<em class="${cls}">${seta} ${formatarMedia(Math.abs(d))} vs ${escapar(dados[i - 1].mes)}</em>`;
    }
    const selo =
      n > 1 && medias[i] === maior
        ? `<i class="pior">maior média</i>`
        : n > 1 && medias[i] === menor
        ? `<i class="melhor">melhor índice</i>`
        : "";

    rotulo(
      escapar(m.mesCompleto || m.mes),
      [p.x, Y0 - 22, LFITA / 2 + 6],
      sMes[i],
      "tr-mes-eixo tr-baixo"
    );

    const tituloCompacto =
      m.falhas > 0
        ? `1 falha / ${formatar(m.metrosPorFalha, 0)} m`
        : "0 falhas";

    return rotulo(
      `<b>${tituloCompacto}</b>` +
        `<span class="tr-submedia">${formatarMedia(medias[i])} ${falhaOuFalhas(medias[i])} / 1.000 m</span>` +
        `<div class="tr-det"><small>${escapar(m.mesCompleto || nomeDoMes(m.mes))}</small>` +
        `<span>${formatar(m.falhas, 0)} ${falhaOuFalhas(m.falhas)} em ${formatar(m.metros, 0)} m</span>${delta}${selo}</div>`,
      [p.x, Math.max(p.y, rolosGuia[i + 1].y) + RROL + 22, LFITA / 2 + 5],
      sMes[i],
      "tr-cartao tr-mes"
    );
  });

  // ---------- Linha do tempo ----------
  const paradas = [
    { s: sFim, t: PAUSA_FIM },
    ...sMes.map((s) => ({ s, t: PAUSA_MES })),
  ];
  const estado = {
    L: 0,
    pausa: 0,
    parada: 0,
    desdePausa: 0,
    tocando: true,
    fim: false,
    mesAtivo: -1,
    auto: true,
    noFim: 0,
    veu: 0,
    fechando: false,
    saltar: false,
  };

  const reiniciar = () =>
    Object.assign(estado, {
      L: 0,
      pausa: 0,
      parada: 0,
      desdePausa: 0,
      fim: false,
      tocando: true,
      noFim: 0,
    });
  const irParaFim = () =>
    Object.assign(estado, {
      L: traj.total,
      pausa: 0,
      parada: paradas.length,
      fim: true,
      noFim: 0,
    });
  const interagir = () => Object.assign(estado, { auto: false, fechando: false });

  const cabeca = new THREE.Vector3();
  const pontoEm = (L: number) => {
    const { s, pts } = traj;
    let lo = 0;
    let hi = s.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (s[m] <= L) lo = m;
      else hi = m;
    }
    const f =
      s[hi] > s[lo]
        ? Math.min(1, Math.max(0, (L - s[lo]) / (s[hi] - s[lo])))
        : 0;
    cabeca.set(
      pts[lo].x + (pts[hi].x - pts[lo].x) * f,
      pts[lo].y + (pts[hi].y - pts[lo].y) * f,
      0
    );
    return { cabeca, segmentos: lo };
  };

  // Câmera adaptativa ao número real de meses
  let largura = 1;
  let altura = 1;
  const camPos = new THREE.Vector3(-260, 120, 900);
  const camAlvo = new THREE.Vector3(40, -40, 0);
  const desejoPos = new THREE.Vector3();
  const desejoAlvo = new THREE.Vector3();

  const visaoGeral = () => {
    const escalaCena = Math.max(0.62, Math.min(1.12, (ultimoX + 350) / 3100));
    const alvo = new THREE.Vector3(ultimoX * 0.36, Y0 + ALT_GRAF * 0.22, 0);
    const largo = Math.max(1, 1.6 / camera.aspect) * escalaCena;
    return {
      alvo,
      pos: alvo
        .clone()
        .add(new THREE.Vector3(-1050 * largo, 650 * largo, 2150 * largo)),
    };
  };

  const ajustar = () => {
    largura = caixa.clientWidth;
    altura = caixa.clientHeight;
    if (largura > 0 && altura > 0) {
      renderer.setSize(largura, altura, false);
      camera.aspect = largura / altura;
      camera.updateProjectionMatrix();
    }
  };
  ajustar();
  const observador = new ResizeObserver(ajustar);
  observador.observe(caixa);

  const tmp = new THREE.Vector3();
  let anterior = -1;
  let pedido = 0;
  let textoHud = "";

  const passo = (dt = 0) => {
    if (estado.tocando && !estado.fim) {
      if (estado.pausa > 0) {
        estado.pausa -= dt;
        if (estado.pausa <= 0) estado.desdePausa = 0;
      } else {
        estado.desdePausa += dt;
        const proxima = paradas[estado.parada];
        const freio = proxima
          ? Math.min(1, Math.max(0.22, (proxima.s - estado.L) / 160))
          : 1;
        const arranque = Math.min(1, 0.25 + estado.desdePausa / 0.7);
        const novo = estado.L + VEL * freio * arranque * dt;
        if (proxima && novo >= proxima.s) {
          estado.L = proxima.s;
          estado.pausa = proxima.t;
          estado.parada += 1;
        } else if (novo >= traj.total) {
          estado.L = traj.total;
          estado.fim = true;
        } else {
          estado.L = novo;
        }
      }
    }

    if (estado.fim && estado.auto && estado.tocando) {
      estado.noFim += dt;
      if (estado.noFim > ESPERA_GERAL) estado.fechando = true;
    }
    estado.veu = Math.min(
      1,
      Math.max(0, estado.veu + ((estado.fechando ? 1 : -1) * dt) / 0.7)
    );
    if (estado.fechando && estado.veu >= 1) {
      reiniciar();
      estado.fechando = false;
      estado.saltar = true;
    }
    veu.style.opacity = estado.veu.toFixed(3);

    const L = estado.L;
    const { segmentos } = pontoEm(L);
    geoFita.setDrawRange(0, segmentos * 24);
    rolo.rotation.z = -L / R;
    trama.offset.x = -((L / PASSO_TRAMA) % 1);
    revelaveis.forEach((r) => {
      r.obj.visible = L >= r.s - 0.01;
    });

    const recente = falhas.some((f) => L - f.s >= 0 && L - f.s < 22);
    mat.led.emissiveIntensity +=
      ((recente ? 4 : 0) - mat.led.emissiveIntensity) * Math.min(1, dt * 18);

    let ativo = -1;
    if (!estado.fim) {
      for (let i = 0; i < n; i++) {
        if (L >= sMes[i] - 0.01) ativo = i;
      }
    }
    if (ativo !== estado.mesAtivo) {
      cartoes.forEach((c, i) => c.el.classList.toggle("ativo", i === ativo));
      estado.mesAtivo = ativo;
    }

    rolosGuia.forEach((r) => {
      const e = suave(r.s - 300, r.s - 110, L);
      r.grupo.visible = e > 0.001;
      r.grupo.scale.setScalar(Math.max(0.001, e));
      r.giro.rotation.z = (r.sinal * Math.max(0, L - r.s)) / RROL;
      const brilho = r.mes === ativo ? 0.6 : 0;
      r.flangeMat.emissiveIntensity +=
        (brilho - r.flangeMat.emissiveIntensity) * Math.min(1, dt * 6);
    });

    let suavidade: number;
    if (estado.fim) {
      const vg = visaoGeral();
      desejoAlvo.copy(vg.alvo);
      desejoPos.copy(vg.pos);
      suavidade = 1.1;
    } else {
      const k = suave(0, 380, L);
      const noGrafico = suave(sFim - 60, sFim + 160, L);
      const adiante = tmp
        .set(110 - 30 * noGrafico, 30 * noGrafico, 0)
        .add(cabeca);
      desejoAlvo.set(60, -50, 0).lerp(adiante, k);
      const perto = estado.pausa > 0 ? 1 : 0;
      desejoPos
        .set(
          THREE.MathUtils.lerp(-280, -150, k),
          THREE.MathUtils.lerp(150, 75 + 25 * noGrafico, k),
          THREE.MathUtils.lerp(820, 430 - 80 * perto + 90 * noGrafico, k)
        )
        .add(desejoAlvo);
      suavidade = 2.4;
    }
    const f = dt === 0 || estado.saltar ? 1 : 1 - Math.exp(-dt * suavidade);
    estado.saltar = false;
    camPos.lerp(desejoPos, f);
    camAlvo.lerp(desejoAlvo, f);
    camera.position.copy(camPos);
    camera.lookAt(camAlvo);
    camera.updateMatrixWorld();

    sobreposicao.classList.toggle("tr-geral", estado.fim);
    rotulos.forEach((r) => {
      const vis = L >= r.s - 0.01;
      if (vis !== r.on) {
        r.el.classList.toggle("on", vis);
        r.on = vis;
      }
      if (!vis) return;
      tmp.copy(r.pos).project(camera);
      const fora = tmp.z > 1 || Math.abs(tmp.x) > 1.3 || Math.abs(tmp.y) > 1.3;
      r.el.style.visibility = fora ? "hidden" : "visible";
      if (!fora) {
        r.el.style.transform = `translate(${((tmp.x + 1) / 2) * largura}px, ${
          ((1 - tmp.y) / 2) * altura
        }px)`;
      }
    });

    let texto: string;
    if (estado.fim) {
      texto = `Visão geral · ${n} ${n === 1 ? "mês" : "meses"}`;
      const falta = Math.ceil(ESPERA_GERAL - estado.noFim);
      if (estado.auto && estado.tocando && falta > 0) {
        texto += ` · recomeça em ${falta} s`;
      }
    } else if (L < sSensor) {
      texto = "Desenrolando a bobina de ráfia";
    } else if (L < sFim) {
      const m = (L - sSensor) / pxPorMetro;
      const vistas = falhas.filter((x) => x.s <= L).length;
      texto = `Trecho medido · ${formatar(m, 0)} de 1.000 m · ${vistas} ${falhaOuFalhas(vistas)}`;
    } else if (ativo < 0) {
      texto = `${atual.mesCompleto || nomeDoMes(atual.mes)}: 1 falha a cada ${formatar(
        atual.metrosPorFalha,
        0
      )} m (${formatarMedia(media)} / 1.000 m)`;
    } else {
      const dAtivo = dados[ativo];
      texto = `${dAtivo.mesCompleto || nomeDoMes(dAtivo.mes)} · 1 falha a cada ${formatar(
        dAtivo.metrosPorFalha,
        0
      )} m (${formatarMedia(medias[ativo])} / 1.000 m)`;
    }

    if (texto !== textoHud) {
      textoHud = texto;
      avisos.texto(texto);
    }
    avisos.progresso(L / traj.total, estado.tocando && !estado.fim, estado.fim);

    renderer.render(cena, camera);
  };

  const quadro = (agora = 0) => {
    const dt =
      anterior < 0 ? 0 : Math.min(Math.max(agora - anterior, 0) / 1000, 0.05);
    anterior = agora;
    passo(dt);
    pedido = requestAnimationFrame(quadro);
  };
  pedido = requestAnimationFrame(quadro);

  return {
    avancar: (segundos = 1) => {
      for (let t = 0; t < segundos; t += 1 / 60) passo(1 / 60);
      return {
        L: Math.round(estado.L),
        total: Math.round(traj.total),
        fim: estado.fim,
        auto: estado.auto,
        veu: Math.round(estado.veu * 100) / 100,
        noFim: Math.round(estado.noFim * 10) / 10,
      };
    },
    alternar: () => {
      interagir();
      if (estado.fim) reiniciar();
      else estado.tocando = !estado.tocando;
    },
    reiniciar: () => {
      interagir();
      reiniciar();
    },
    irParaFim: () => {
      interagir();
      irParaFim();
    },
    desmontar: () => {
      cancelAnimationFrame(pedido);
      observador.disconnect();
      rolosGuia.forEach((r) => r.flangeMat.dispose());
      veu.remove();
      cena.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
      Object.values(mat).forEach((m) => {
        if (m.map) m.map.dispose();
        m.dispose();
      });
      ambiente.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      rotulos.forEach((r) => r.el.remove());
    },
  };
}

export function BobinaUnwindingAnimation({
  records,
  dwMap,
  isTvMode = false,
}: BobinaUnwindingAnimationProps) {
  const caixaRef = useRef<HTMLDivElement | null>(null);
  const sobreposicaoRef = useRef<HTMLDivElement | null>(null);
  const barraRef = useRef<HTMLDivElement | null>(null);
  const textoRef = useRef<HTMLSpanElement | null>(null);
  const motorRef = useRef<TourController | null>(null);

  const [modo, setModo] = useState({ tocando: true, fim: false });
  const [erro, setErro] = useState(false);

  // 1. Cálculo real dos metros cortados e falhas de tecelagem (desconsiderando bobinas sem DW)
  const { totalMetrosValid, totalFalhasTecelagem, validBobinasCount } = useMemo(() => {
    const validBobinasWithDw = new Map<string, number>();

    records.forEach((r) => {
      const raw = r.bobinaNumero?.trim();
      if (!raw) return;
      const clean = normalizeManualBobinaInput(raw).normalized;
      const dwInfo = dwMap?.get(raw) || (clean ? dwMap?.get(clean) : undefined);

      if (
        dwInfo &&
        dwInfo.codigoTear &&
        typeof dwInfo.metrosBobina === "number" &&
        dwInfo.metrosBobina > 0
      ) {
        validBobinasWithDw.set(clean || raw, dwInfo.metrosBobina);
      }
    });

    let totalMetros = 0;
    validBobinasWithDw.forEach((metros) => {
      totalMetros += metros;
    });

    let totalFalhas = 0;
    records.forEach((r) => {
      if (r.wasteType === "falha_tecelagem") {
        const raw = r.bobinaNumero?.trim();
        if (!raw) return;
        const clean = normalizeManualBobinaInput(raw).normalized;
        if (validBobinasWithDw.has(clean) || validBobinasWithDw.has(raw)) {
          totalFalhas += r.quantity;
        }
      }
    });

    return {
      totalMetrosValid: totalMetros,
      totalFalhasTecelagem: totalFalhas,
      validBobinasCount: validBobinasWithDw.size,
    };
  }, [records, dwMap]);

  // 2. Agrega meses reais com apontamento e correspondência no DW
  const monthlyList = useMemo(
    () => aggregateWasteByMonth(records, dwMap),
    [records, dwMap]
  );

  const dados = useMemo<MesTourData[]>(() => {
    if (monthlyList.length > 0) {
      return monthlyList.map((m) => ({
        mes: m.monthLabel.split("/")[0],
        mesCompleto: m.monthLabel,
        metros: m.totalMetros,
        falhas: m.totalFalhasTecelagem,
        metrosPorFalha: m.metrosPorFalha,
      }));
    }
    const totalM = totalMetrosValid > 0 ? totalMetrosValid : 1000;
    return [
      {
        mes: "Atual",
        mesCompleto: "Acumulado",
        metros: totalM,
        falhas: totalFalhasTecelagem,
        metrosPorFalha:
          totalFalhasTecelagem > 0 ? Math.round(totalM / totalFalhasTecelagem) : totalM,
      },
    ];
  }, [monthlyList, totalMetrosValid, totalFalhasTecelagem]);

  // Serializa uma chave representativa do conjunto de dados para evitar re-montagens da cena 3D enquanto os números não mudarem
  const dadosKey = useMemo(() => {
    return dados
      .map((d) => `${d.mes}:${d.metros}:${d.falhas}:${d.metrosPorFalha}`)
      .join("|");
  }, [dados]);

  const ultimoMes = dados[dados.length - 1];
  const mediaUltimo =
    ultimoMes.metros > 0 ? (ultimoMes.falhas / ultimoMes.metros) * 1000 : 0;

  useEffect(() => {
    if (!caixaRef.current || !sobreposicaoRef.current) return;
    let ultimoModo = "";
    setErro(false);

    try {
      motorRef.current = montarTour(
        caixaRef.current,
        sobreposicaoRef.current,
        dados,
        {
          texto: (t) => {
            if (textoRef.current) {
              textoRef.current.textContent = t;
            }
          },
          progresso: (p, tocando, fim) => {
            if (barraRef.current) {
              barraRef.current.style.transform = `scaleX(${p})`;
            }
            const chave = `${tocando}-${fim}`;
            if (chave !== ultimoModo) {
              ultimoModo = chave;
              setModo({ tocando, fim });
            }
          },
        }
      );

      if (
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        motorRef.current.irParaFim();
      }
    } catch {
      setErro(true);
    }

    return () => {
      if (motorRef.current) {
        motorRef.current.desmontar();
        motorRef.current = null;
      }
    };
  }, [dadosKey]);

  return (
    <div
      className={`chrome-card bg-white border border-slate-200/90 shadow-sm overflow-hidden ${
        isTvMode ? "p-2 sm:p-2.5" : "p-3.5 sm:p-5"
      }`}
    >
      <style dangerouslySetInnerHTML={{ __html: ESTILO_PALCO_3D }} />

      {/* Cabeçalho Estúdio Integrado */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 ${
          isTvMode ? "mb-1.5" : "mb-3"
        }`}
      >
        {/* Esquerda: Título + Status em Tempo Real */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`${
              isTvMode ? "w-6 h-6 rounded-lg" : "w-8 h-8 rounded-xl"
            } glossy-pill-blue flex items-center justify-center text-white shrink-0 shadow-xs`}
          >
            <Activity className={isTvMode ? "w-3.5 h-3.5" : "w-4 h-4"} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3
                className={`font-heading font-black text-slate-950 leading-none ${
                  isTvMode ? "text-xs sm:text-sm" : "text-sm sm:text-base"
                }`}
              >
                Desempenho de Tecelagem no Corte (Tour 3D)
              </h3>
              <span className="glossy-pill glossy-pill-navy px-2.5 py-0.5 text-[10px] font-mono font-black text-white shadow-2xs">
                1 falha a cada {formatar(ultimoMes.metrosPorFalha, 0)} m
              </span>
              <span className="glossy-pill glossy-pill-white px-2 py-0.5 text-[10px] font-mono font-black text-slate-800 border border-slate-300">
                {formatarMedia(mediaUltimo)} falhas / 1.000 m
              </span>
            </div>
            <p
              className={`font-mono font-bold text-slate-600 truncate ${
                isTvMode ? "text-[10px] mt-0.5" : "text-xs mt-1"
              }`}
              aria-live="polite"
            >
              <span ref={textoRef}>Desenrolando a bobina de ráfia</span> • {formatar(totalMetrosValid, 0)} m acumulados ({validBobinasCount} bobinas DW)
            </p>
          </div>
        </div>

        {/* Direita: Controles Interativos Glossy 3D */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => motorRef.current?.alternar()}
            className="glossy-pill glossy-pill-blue px-2.5 sm:px-3 py-1 text-[11px] font-black text-white gap-1 cursor-pointer shadow-xs"
          >
            {modo.fim ? (
              <>
                <RotateCcw className="w-3 h-3" />
                <span>Ver de novo</span>
              </>
            ) : modo.tocando ? (
              <>
                <Pause className="w-3 h-3" />
                <span>Pausar</span>
              </>
            ) : (
              <>
                <Play className="w-3 h-3" />
                <span>Continuar</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => motorRef.current?.reiniciar()}
            disabled={modo.fim}
            className="glossy-pill glossy-pill-white px-2.5 py-1 text-[11px] font-black text-slate-900 gap-1 cursor-pointer border border-slate-300 disabled:opacity-40 disabled:pointer-events-none"
          >
            <RotateCcw className="w-3 h-3 text-slate-700" />
            <span className="hidden sm:inline">Recomeçar</span>
          </button>

          <button
            type="button"
            onClick={() => motorRef.current?.irParaFim()}
            disabled={modo.fim}
            className="glossy-pill glossy-pill-white px-2.5 py-1 text-[11px] font-black text-slate-900 gap-1 cursor-pointer border border-slate-300 disabled:opacity-40 disabled:pointer-events-none"
          >
            <Maximize2 className="w-3 h-3 text-sky-700" />
            <span>Visão Geral</span>
          </button>
        </div>
      </div>

      {/* Palco 3D Escuro (#141a1f) com Iluminação e Reflexos Metálicos */}
      <div
        ref={caixaRef}
        className={`tr-palco relative w-full rounded-xl overflow-hidden bg-[#141a1f] border border-slate-800/80 shadow-inner ${
          isTvMode
            ? "h-[33vh] xl:h-[36vh] min-h-[205px] max-h-[460px]"
            : "h-[300px] sm:h-[360px] lg:h-[410px]"
        }`}
      >
        <div ref={sobreposicaoRef} className="tr-sobre" aria-hidden="true" />
        {erro && (
          <p className="tr-erro">
            Não foi possível inicializar a cena 3D WebGL neste dispositivo.
          </p>
        )}

        {/* Barra de Progresso Integrada na Base do Palco 3D */}
        <div
          className="absolute bottom-0 left-0 right-0 h-1 bg-slate-800/90 z-10 overflow-hidden"
          aria-hidden="true"
        >
          <div
            ref={barraRef}
            className="h-full bg-[#e3a912] origin-left scale-x-0 transition-transform duration-75"
          />
        </div>
      </div>
    </div>
  );
}

const ESTILO_PALCO_3D = `
.tr-palco {
  --tr-tinta: #eef2f4;
  --tr-apagado: #95a3ab;
  --tr-painel: #1d262c;
  --tr-linha: #2e3a42;
  --tr-rafia: #e3a912;
  --tr-falha: #ef4f4f;
  --tr-bom: #3fbf7f;
  color: var(--tr-tinta);
}
.tr-sobre { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
.tr-rot { position: absolute; left: 0; top: 0; opacity: 0; transition: opacity .35s ease; white-space: nowrap;
  will-change: transform; font-size: 11.5px; line-height: 1.25; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
.tr-rot.on { opacity: 1; }
.tr-rot > * { display: block; }
.tr-rot { translate: -50% -100%; }
.tr-baixo { translate: -50% 0; }
.tr-regua { color: var(--tr-apagado); font-size: 10.5px; font-variant-numeric: tabular-nums; font-weight: 700; }
.tr-falha { color: #ffd2d2; background: rgba(239,79,79,.24); border: 1px solid rgba(239,79,79,.55);
  padding: 1px 6px; border-radius: 4px; font-size: 10.5px; font-weight: 700; translate: -10% -100%; }
.tr-nota { text-align: center; color: var(--tr-apagado); font-size: 10.5px; }
.tr-nota b { color: var(--tr-tinta); font-size: 11.5px; font-weight: 800; }
.tr-cartao { background: rgba(20,26,31,.92); border: 1px solid var(--tr-linha); border-radius: 8px;
  padding: 5px 9px; text-align: center; backdrop-filter: blur(6px); box-shadow: 0 6px 20px rgba(0,0,0,.4);
  transition: opacity .35s ease, padding .3s ease; }
.tr-cartao small { color: var(--tr-apagado); font-size: 10px; text-transform: uppercase; letter-spacing: .04em; font-weight: 700; }
.tr-cartao b { font-size: 13.5px; font-variant-numeric: tabular-nums; font-weight: 900; color: #ffffff; }
.tr-cartao .tr-submedia { color: #38bdf8; font-size: 10.5px; font-weight: 700; margin-top: 1px; }
.tr-cartao span { color: var(--tr-apagado); font-size: 10.5px; }
.tr-fim { border-color: rgba(227,169,18,.65); translate: -50% -100%; }
.tr-fim b { color: var(--tr-rafia); font-size: 14.5px; }
.tr-mes { padding: 4px 8px; }
.tr-mes b { font-size: 12px; }
.tr-mes .tr-det { display: none; }
.tr-mes.ativo { padding: 7px 11px; border-color: var(--tr-rafia); z-index: 2; }
.tr-mes.ativo b { font-size: 16px; color: var(--tr-rafia); }
.tr-mes.ativo .tr-det { display: block; }
.tr-mes .tr-det > * { display: block; margin-top: 2px; }
.tr-mes em, .tr-mes i { font-style: normal; font-size: 10.5px; font-weight: 700; }
.tr-mes i { display: inline-block !important; padding: 1px 6px; border-radius: 99px; margin-top: 3px !important; }
.pior { color: var(--tr-falha); }
.melhor { color: var(--tr-bom); }
.igual { color: var(--tr-apagado); }
.tr-mes i.pior { background: rgba(239,79,79,.18); }
.tr-mes i.melhor { background: rgba(63,191,127,.18); }
.tr-mes-eixo { color: var(--tr-tinta); font-size: 11px; font-weight: 800; }
.tr-eixo { color: var(--tr-apagado); font-size: 10.5px; translate: -100% -50%; padding-right: 8px; font-variant-numeric: tabular-nums; }
.tr-titulo-eixo { translate: 0 -50%; text-transform: uppercase; letter-spacing: .05em; font-size: 10px; font-weight: 700; }
.tr-geral .tr-menor { opacity: 0 !important; }
.tr-geral .tr-fim, .tr-geral .tr-nota { opacity: 0 !important; }
.tr-veu { position: absolute; inset: 0; background: #141a1f; opacity: 0; pointer-events: none; }
.tr-erro { position: absolute; inset: 0; display: grid; place-items: center; margin: 0; color: var(--tr-apagado); font-size: 12px; }
`;
