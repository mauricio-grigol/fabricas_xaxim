/* =====================================================================
   TEXTURAS EM CANVAS (sem arquivos de imagem)
   ---------------------------------------------------------------------
   tex(nome, ...args)          → textura compartilhada (cache)
   texRep(nome, rx, ry, ...a)  → cópia com repetição própria (rx × ry)

   Texturas de cor saem em sRGB; mapas de dados (alpha, rugosidade,
   relevo) saem sem espaço de cor.
   ===================================================================== */
import * as THREE from 'three';

const cache = new Map();

function novoCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finalizar(c, { cor = true, repetir = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = cor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

// gerador pseudoaleatório determinístico (texturas iguais a cada carga)
function rng(semente = 1) {
  let s = semente >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function textoAjustado(g, texto, x, y, larguraMax, tamanho, peso = 'bold', familia = 'Arial, Helvetica, sans-serif') {
  let t = tamanho;
  g.font = `${peso} ${t}px ${familia}`;
  while (g.measureText(texto).width > larguraMax && t > 8) {
    t -= 1;
    g.font = `${peso} ${t}px ${familia}`;
  }
  g.fillText(texto, x, y);
}

/* ------------------------------------------------------------------ */
const GERADORES = {
  /* Fitas: máscara alpha com n faixas claras (fitas) e vãos escuros.
     U = largura (atravessa as fitas), V = comprimento.                */
  fitas(n = 84, ocupacao = 0.72) {
    const px = 8;
    const c = novoCanvas(Math.min(4096, n * px), 32);
    const g = c.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#fff';
    const passo = c.width / n;
    for (let i = 0; i < n; i++) {
      const w = passo * ocupacao;
      g.fillRect(i * passo + (passo - w) / 2, 0, w, c.height);
    }
    const t = finalizar(c, { cor: false });
    t.wrapS = THREE.ClampToEdgeWrapping;
    // mipmaps: de longe as fitas viram uma faixa contínua (sem moiré)
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 16;
    return t;
  },

  /* Filme/fita: base clara com riscos longitudinais e faixas suaves que
     deixam ver o movimento (V = comprimento).                         */
  filme() {
    const c = novoCanvas(256, 512);
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 256, 512);
    const r = rng(7);
    for (let i = 0; i < 90; i++) {
      const x = r() * 256;
      g.fillStyle = `rgba(0,0,0,${0.02 + r() * 0.05})`;
      g.fillRect(x, 0, 1 + r() * 2, 512);
    }
    // faixas transversais suaves (marcas de fluxo)
    for (let k = 0; k < 4; k++) {
      const y = k * 128 + 40;
      const grad = g.createLinearGradient(0, y - 18, 0, y + 18);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.5, 'rgba(0,0,0,0.16)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.fillRect(0, y - 18, 256, 36);
    }
    for (let i = 0; i < 160; i++) {
      g.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.2})`;
      g.fillRect(r() * 256, r() * 512, 1, 2 + r() * 6);
    }
    return finalizar(c);
  },

  /* Trama do tecido de ráfia (urdume × trama). */
  trama(corA = '#f4f2ea', corB = '#e2ded2') {
    const c = novoCanvas(256, 256);
    const g = c.getContext('2d');
    const n = 16;
    const p = 256 / n;
    g.fillStyle = '#c9c4b6';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const sobre = (i + j) % 2 === 0;
        const x = i * p;
        const y = j * p;
        if (sobre) {
          const gr = g.createLinearGradient(x, 0, x + p, 0);
          gr.addColorStop(0, corB);
          gr.addColorStop(0.5, corA);
          gr.addColorStop(1, corB);
          g.fillStyle = gr;
          g.fillRect(x + 1, y + 0.5, p - 2, p - 1);
        } else {
          const gr = g.createLinearGradient(0, y, 0, y + p);
          gr.addColorStop(0, corB);
          gr.addColorStop(0.5, corA);
          gr.addColorStop(1, corB);
          g.fillStyle = gr;
          g.fillRect(x + 0.5, y + 1, p - 1, p - 2);
        }
      }
    }
    return finalizar(c);
  },

  /* Bobina cruzada (fita enrolada com vaivém): losangos finos. */
  bobina() {
    const c = novoCanvas(256, 256);
    const g = c.getContext('2d');
    g.fillStyle = '#f2f2f2';
    g.fillRect(0, 0, 256, 256);
    g.lineWidth = 2;
    for (let k = -256; k < 512; k += 10) {
      g.strokeStyle = 'rgba(0,0,0,0.13)';
      g.beginPath();
      g.moveTo(k, 0);
      g.lineTo(k + 256, 256);
      g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.45)';
      g.beginPath();
      g.moveTo(k + 256, 0);
      g.lineTo(k, 256);
      g.stroke();
    }
    return finalizar(c);
  },

  /* Rosca: filetes helicoidais (barra roscada, fuso, rosca). */
  rosca() {
    const c = novoCanvas(128, 128);
    const g = c.getContext('2d');
    const n = 8;
    for (let y = -128; y < 256; y += 128 / n) {
      const gr = g.createLinearGradient(0, y, 0, y + 128 / n);
      gr.addColorStop(0, '#3b3f44');
      gr.addColorStop(0.35, '#d7dade');
      gr.addColorStop(0.55, '#f6f7f8');
      gr.addColorStop(1, '#4a4f55');
      g.fillStyle = gr;
      g.save();
      g.translate(0, y);
      g.transform(1, 0.12, 0, 1, 0, 0);
      g.fillRect(0, 0, 128, 128 / n + 1);
      g.restore();
    }
    return finalizar(c);
  },

  /* Correia em V / dentada: borracha preta com nervuras transversais. */
  correia() {
    const c = novoCanvas(64, 256);
    const g = c.getContext('2d');
    g.fillStyle = '#1f2022';
    g.fillRect(0, 0, 64, 256);
    for (let y = 0; y < 256; y += 16) {
      g.fillStyle = '#2d2f32';
      g.fillRect(0, y, 64, 8);
      g.fillStyle = 'rgba(255,255,255,0.06)';
      g.fillRect(0, y, 64, 1);
    }
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.fillRect(30, 0, 2, 256);
    return finalizar(c);
  },

  /* Corrente de rolos (cor + alpha no canal A). U = comprimento. */
  corrente() {
    const c = novoCanvas(256, 32);
    const g = c.getContext('2d');
    g.clearRect(0, 0, 256, 32);
    const p = 32;
    for (let x = 0; x < 256; x += p) {
      // placas externas/internas
      g.fillStyle = x % (2 * p) === 0 ? '#5b6168' : '#80878e';
      g.beginPath();
      g.roundRect(x + 2, 7, p - 4, 18, 8);
      g.fill();
      // pinos/rolos
      g.fillStyle = '#c9ced3';
      g.beginPath();
      g.arc(x + 8, 16, 5, 0, Math.PI * 2);
      g.arc(x + p - 8, 16, 5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#3a3e43';
      g.beginPath();
      g.arc(x + 8, 16, 2, 0, Math.PI * 2);
      g.arc(x + p - 8, 16, 2, 0, Math.PI * 2);
      g.fill();
    }
    const t = finalizar(c);
    return t;
  },

  /* Chapa perfurada: máscara alpha com furos redondos em quincôncio. */
  chapaPerfurada(furos = 10) {
    const s = 256;
    const c = novoCanvas(s, s);
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#000';
    const p = s / furos;
    for (let j = 0; j <= furos; j++) {
      for (let i = 0; i <= furos; i++) {
        const x = i * p + (j % 2 ? p / 2 : 0);
        const y = j * p;
        g.beginPath();
        g.arc(x, y, p * 0.3, 0, Math.PI * 2);
        g.fill();
      }
    }
    return finalizar(c, { cor: false });
  },

  /* Tela de arame (malha quadrada) — máscara alpha. */
  telaArame(furos = 8) {
    const s = 256;
    const c = novoCanvas(s, s);
    const g = c.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, s, s);
    g.strokeStyle = '#fff';
    g.lineWidth = 7;
    const p = s / furos;
    for (let i = 0; i <= furos; i++) {
      g.beginPath();
      g.moveTo(i * p, 0);
      g.lineTo(i * p, s);
      g.stroke();
      g.beginPath();
      g.moveTo(0, i * p);
      g.lineTo(s, i * p);
      g.stroke();
    }
    return finalizar(c, { cor: false });
  },

  /* Grade de ventilação (venezianas) — cor. */
  veneziana(base = '#2f3236') {
    const c = novoCanvas(128, 256);
    const g = c.getContext('2d');
    g.fillStyle = base;
    g.fillRect(0, 0, 128, 256);
    for (let y = 8; y < 256; y += 16) {
      g.fillStyle = 'rgba(0,0,0,0.55)';
      g.fillRect(10, y, 108, 6);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(10, y + 6, 108, 2);
    }
    return finalizar(c);
  },

  /* Nervuras verticais (gabinete da bobinadeira, Foto 2). */
  nervuras(base = '#33373b') {
    const c = novoCanvas(256, 64);
    const g = c.getContext('2d');
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 64);
    for (let x = 0; x < 256; x += 32) {
      const gr = g.createLinearGradient(x, 0, x + 32, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0.10)');
      gr.addColorStop(0.2, 'rgba(255,255,255,0.0)');
      gr.addColorStop(0.8, 'rgba(0,0,0,0.25)');
      gr.addColorStop(1, 'rgba(0,0,0,0.45)');
      g.fillStyle = gr;
      g.fillRect(x, 0, 32, 64);
    }
    return finalizar(c);
  },

  /* Metal escovado (mapa de rugosidade). */
  escovado() {
    const c = novoCanvas(512, 64);
    const g = c.getContext('2d');
    g.fillStyle = '#7a7a7a';
    g.fillRect(0, 0, 512, 64);
    const r = rng(3);
    for (let i = 0; i < 600; i++) {
      const v = Math.floor(90 + r() * 90);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(r() * 512, r() * 64, 30 + r() * 140, 1);
    }
    return finalizar(c, { cor: false });
  },

  /* Listras diagonais para a zona de risco (cor + alpha). */
  listras(cor = '#e0262b') {
    const s = 128;
    const c = novoCanvas(s, s);
    const g = c.getContext('2d');
    g.clearRect(0, 0, s, s);
    g.fillStyle = cor;
    for (let k = -s; k < 2 * s; k += 32) {
      g.beginPath();
      g.moveTo(k, 0);
      g.lineTo(k + 16, 0);
      g.lineTo(k + 16 + s, s);
      g.lineTo(k + s, s);
      g.closePath();
      g.fill();
    }
    return finalizar(c);
  },

  /* Zebrado amarelo/preto (faixas de advertência). */
  zebrado() {
    const s = 128;
    const c = novoCanvas(s, s);
    const g = c.getContext('2d');
    g.fillStyle = '#f2c400';
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#151515';
    for (let k = -s; k < 2 * s; k += 32) {
      g.beginPath();
      g.moveTo(k, 0);
      g.lineTo(k + 16, 0);
      g.lineTo(k + 16 + s, s);
      g.lineTo(k + s, s);
      g.closePath();
      g.fill();
    }
    return finalizar(c);
  },

  /* Piso claro (epóxi) com leve variação. */
  piso() {
    const s = 512;
    const c = novoCanvas(s, s);
    const g = c.getContext('2d');
    g.fillStyle = '#d6d9dc';
    g.fillRect(0, 0, s, s);
    const r = rng(11);
    for (let i = 0; i < 2600; i++) {
      const v = 190 + Math.floor(r() * 40);
      g.fillStyle = `rgba(${v},${v},${v + 3},0.35)`;
      g.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 2);
    }
    g.strokeStyle = 'rgba(0,0,0,0.05)';
    g.lineWidth = 2;
    g.strokeRect(0, 0, s, s);
    return finalizar(c);
  },

  /* Placa genérica com linhas de texto. */
  placaTexto({ linhas = [], fundo = '#ffffff', borda = '#222', larg = 512, alt = 256, raio = 18 } = {}) {
    const c = novoCanvas(larg, alt);
    const g = c.getContext('2d');
    g.fillStyle = fundo;
    g.beginPath();
    g.roundRect(0, 0, larg, alt, raio);
    g.fill();
    if (borda) {
      g.strokeStyle = borda;
      g.lineWidth = Math.max(4, larg * 0.012);
      g.beginPath();
      g.roundRect(6, 6, larg - 12, alt - 12, raio * 0.7);
      g.stroke();
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const total = linhas.length || 1;
    linhas.forEach((l, i) => {
      g.fillStyle = l.cor || '#111';
      const y = l.y != null ? l.y * alt : ((i + 0.5) / total) * alt;
      textoAjustado(g, l.texto, larg / 2, y, larg * 0.9, l.tam || alt * 0.28, l.peso || 'bold', l.familia);
    });
    return finalizar(c, { repetir: false });
  },

  /* Texto vermelho com serifa (lugar da marca na estufa — texto neutro). */
  letreiro(texto = 'ESTUFA', cor = '#c8202f') {
    const c = novoCanvas(1024, 128);
    const g = c.getContext('2d');
    g.clearRect(0, 0, 1024, 128);
    g.fillStyle = cor;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    textoAjustado(g, texto, 512, 68, 980, 92, '600', 'Georgia, "Times New Roman", serif');
    return finalizar(c, { repetir: false });
  },

  /* Pictograma de advertência (triângulo amarelo, borda preta). */
  advertencia(tipo = 'geral', comTexto = false) {
    const s = 512;
    const c = novoCanvas(s, comTexto ? s + 120 : s);
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    const m = 30;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(s / 2, m);
    g.lineTo(s - m, s - m * 1.6);
    g.lineTo(m, s - m * 1.6);
    g.closePath();
    g.fillStyle = '#f5c400';
    g.fill();
    g.lineWidth = 34;
    g.strokeStyle = '#111';
    g.stroke();
    g.save();
    g.translate(s / 2, s * 0.6);
    desenharSimbolo(g, tipo, s * 0.36);
    g.restore();
    if (comTexto) {
      g.fillStyle = '#111';
      g.fillRect(0, s - 10, s, 130);
      g.fillStyle = '#f5c400';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      textoAjustado(g, ROTULO_PICTO[tipo] || 'ATENÇÃO', s / 2, s + 52, s * 0.92, 64);
    }
    const t = finalizar(c, { repetir: false });
    return t;
  },

  /* Pino numerado (círculo colorido com número). */
  pino(numero = 1, cor = '#e0262b') {
    const s = 256;
    const c = novoCanvas(s, s);
    const g = c.getContext('2d');
    g.clearRect(0, 0, s, s);
    g.beginPath();
    g.arc(s / 2, s / 2, s * 0.44, 0, Math.PI * 2);
    g.fillStyle = '#ffffff';
    g.fill();
    g.beginPath();
    g.arc(s / 2, s / 2, s * 0.38, 0, Math.PI * 2);
    g.fillStyle = cor;
    g.fill();
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold ${String(numero).length > 1 ? 112 : 132}px Arial, Helvetica, sans-serif`;
    g.fillText(String(numero), s / 2, s / 2 + 8);
    return finalizar(c, { repetir: false });
  },

  /* Tela da IHM (azul, como na Foto 2) — ilustrativa, sem valores. */
  ihm() {
    const w = 512;
    const h = 384;
    const c = novoCanvas(w, h);
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#2a82e4');
    gr.addColorStop(1, '#174f9e');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#0d2f63';
    g.fillRect(0, 0, w, 44);
    g.fillStyle = '#fff';
    g.font = 'bold 22px Arial';
    g.textBaseline = 'middle';
    g.fillText('LINHA DE FITA – VISÃO GERAL', 14, 23);
    // blocos da linha
    const blocos = ['EXTR.', 'TANQUE', 'GODET 1', 'ESTUFA', 'GODET 2', 'BOBIN.'];
    blocos.forEach((b, i) => {
      const x = 16 + i * 81;
      g.fillStyle = 'rgba(255,255,255,0.16)';
      g.fillRect(x, 70, 72, 70);
      g.strokeStyle = 'rgba(255,255,255,0.7)';
      g.lineWidth = 2;
      g.strokeRect(x, 70, 72, 70);
      g.fillStyle = '#fff';
      g.font = 'bold 13px Arial';
      g.textAlign = 'center';
      g.fillText(b, x + 36, 105);
      g.textAlign = 'left';
      if (i < blocos.length - 1) {
        g.fillStyle = '#ffd34d';
        g.fillRect(x + 72, 103, 9, 4);
      }
    });
    // barras genéricas (sem números)
    for (let i = 0; i < 6; i++) {
      g.fillStyle = 'rgba(255,255,255,0.2)';
      g.fillRect(24 + i * 80, 170, 56, 120);
      g.fillStyle = '#7fe08a';
      const hh = 40 + ((i * 37) % 70);
      g.fillRect(24 + i * 80, 290 - hh, 56, hh);
    }
    // botões
    ['INÍCIO', 'ALARMES', 'RECEITA', 'TENDÊNCIA'].forEach((b, i) => {
      const x = 12 + i * 125;
      g.fillStyle = '#e8eef7';
      g.fillRect(x, 322, 115, 48);
      g.fillStyle = '#123a74';
      g.font = 'bold 16px Arial';
      g.textAlign = 'center';
      g.fillText(b, x + 57, 347);
      g.textAlign = 'left';
    });
    return finalizar(c, { repetir: false });
  },

  /* Teclado de membrana ao lado/abaixo da IHM. */
  teclado() {
    const w = 256;
    const h = 128;
    const c = novoCanvas(w, h);
    const g = c.getContext('2d');
    g.fillStyle = '#d9dcdf';
    g.fillRect(0, 0, w, h);
    const cores = ['#f3f3f3', '#f3f3f3', '#f3f3f3', '#f5a623', '#f3f3f3', '#f3f3f3', '#f3f3f3', '#e43c3c'];
    const rot = ['F1', 'F2', 'F3', '▲', 'F4', '◀', '▶', '▼'];
    for (let i = 0; i < 8; i++) {
      const x = 12 + (i % 4) * 60;
      const y = 14 + Math.floor(i / 4) * 56;
      g.fillStyle = cores[i];
      g.fillRect(x, y, 50, 44);
      g.strokeStyle = '#8b9095';
      g.lineWidth = 2;
      g.strokeRect(x, y, 50, 44);
      g.fillStyle = '#222';
      g.font = 'bold 18px Arial';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(rot[i], x + 25, y + 23);
    }
    return finalizar(c, { repetir: false });
  },

  /* Painel com controladores de temperatura (armário da extrusora). */
  controladores(n = 8) {
    const w = 512;
    const h = 256;
    const c = novoCanvas(w, h);
    const g = c.getContext('2d');
    g.fillStyle = '#cfd3d6';
    g.fillRect(0, 0, w, h);
    const cols = 4;
    for (let i = 0; i < n; i++) {
      const x = 16 + (i % cols) * 124;
      const y = 14 + Math.floor(i / cols) * 120;
      g.fillStyle = '#1b1d20';
      g.fillRect(x, y, 108, 104);
      g.fillStyle = '#300';
      g.fillRect(x + 8, y + 10, 92, 36);
      g.fillStyle = '#ff4d3d';
      g.font = 'bold 28px "Courier New", monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('– – –', x + 54, y + 29);
      g.fillStyle = '#062';
      g.fillRect(x + 8, y + 52, 92, 22);
      g.fillStyle = '#6f6';
      g.font = 'bold 16px "Courier New", monospace';
      g.fillText('– – –', x + 54, y + 63);
      g.fillStyle = '#ddd';
      g.font = 'bold 14px Arial';
      g.fillText(`Z${i + 1}`, x + 54, y + 91);
    }
    return finalizar(c, { repetir: false });
  },

  /* Painel branco da bobinadeira (botões e display genérico). */
  painelBobinadeira() {
    const w = 256;
    const h = 320;
    const c = novoCanvas(w, h);
    const g = c.getContext('2d');
    g.fillStyle = '#eef0f1';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#9aa0a6';
    g.lineWidth = 4;
    g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = '#20252b';
    g.fillRect(28, 26, 200, 70);
    g.fillStyle = '#7fd4ff';
    g.font = 'bold 22px "Courier New", monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('BOBINADEIRA', 128, 61);
    const cores = ['#2fb34a', '#e8e8e8', '#f5c400', '#2b76b6', '#e8e8e8', '#2fb34a'];
    for (let i = 0; i < 6; i++) {
      const x = 58 + (i % 3) * 70;
      const y = 140 + Math.floor(i / 3) * 80;
      g.beginPath();
      g.arc(x, y, 22, 0, Math.PI * 2);
      g.fillStyle = '#555';
      g.fill();
      g.beginPath();
      g.arc(x, y, 17, 0, Math.PI * 2);
      g.fillStyle = cores[i];
      g.fill();
    }
    return finalizar(c, { repetir: false });
  },

  /* Placa de identificação genérica (texto miúdo ilegível de propósito). */
  plaqueta() {
    const w = 256;
    const h = 160;
    const c = novoCanvas(w, h);
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#d9dde0');
    gr.addColorStop(1, '#aeb4b9');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a2d31';
    g.fillRect(0, 0, w, 30);
    g.fillStyle = '#e9ecee';
    g.fillRect(16, 9, 120, 12);
    g.fillStyle = '#41464b';
    for (let i = 0; i < 6; i++) {
      g.fillRect(14, 44 + i * 18, 70, 6);
      g.fillRect(100, 44 + i * 18, 40 + ((i * 31) % 90), 6);
    }
    for (const [x, y] of [[8, 8], [w - 8, 8], [8, h - 8], [w - 8, h - 8]]) {
      g.beginPath();
      g.arc(x, y, 4, 0, Math.PI * 2);
      g.fillStyle = '#777';
      g.fill();
    }
    return finalizar(c, { repetir: false });
  },

  /* Faixa de piso amarela com leve desgaste. */
  faixa() {
    const c = novoCanvas(64, 256);
    const g = c.getContext('2d');
    g.fillStyle = '#f2c400';
    g.fillRect(0, 0, 64, 256);
    const r = rng(5);
    for (let i = 0; i < 160; i++) {
      g.fillStyle = `rgba(255,255,255,${r() * 0.25})`;
      g.fillRect(r() * 64, r() * 256, 1 + r() * 3, 1 + r() * 3);
    }
    return finalizar(c);
  },

  /* Borracha (rolo preto) com marca de emenda para ver a rotação. */
  borracha() {
    const c = novoCanvas(256, 64);
    const g = c.getContext('2d');
    g.fillStyle = '#1c1c1d';
    g.fillRect(0, 0, 256, 64);
    const r = rng(9);
    for (let i = 0; i < 500; i++) {
      g.fillStyle = `rgba(255,255,255,${r() * 0.05})`;
      g.fillRect(r() * 256, r() * 64, 1, 1);
    }
    g.fillStyle = 'rgba(255,255,255,0.10)';
    g.fillRect(0, 0, 256, 3);
    return finalizar(c);
  },

  /* Cromado: estrias longitudinais leves (mapa de rugosidade). */
  cromado() {
    const c = novoCanvas(256, 64);
    const g = c.getContext('2d');
    g.fillStyle = '#202020';
    g.fillRect(0, 0, 256, 64);
    const r = rng(13);
    for (let i = 0; i < 140; i++) {
      const v = Math.floor(30 + r() * 60);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(0, r() * 64, 256, 1);
    }
    g.fillStyle = '#5a5a5a';
    g.fillRect(0, 30, 256, 3);
    return finalizar(c, { cor: false });
  },
};

const ROTULO_PICTO = {
  geral: 'ATENÇÃO',
  quente: 'SUPERFÍCIE QUENTE',
  rotacao: 'PARTES GIRANDO',
  rolos: 'RISCO DE PUXAMENTO',
  corte: 'LÂMINA AFIADA',
  eletrico: 'RISCO ELÉTRICO',
  escorregadio: 'PISO ESCORREGADIO',
  succao: 'SUCÇÃO FORTE',
  esmagamento: 'RISCO DE ESMAGAMENTO',
};

/* Símbolos dos pictogramas (origem no centro, tamanho ~s). */
function desenharSimbolo(g, tipo, s) {
  g.fillStyle = '#111';
  g.strokeStyle = '#111';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  switch (tipo) {
    case 'quente': {
      // superfície com ondas de calor
      g.fillRect(-s * 0.55, s * 0.28, s * 1.1, s * 0.14);
      g.lineWidth = s * 0.09;
      for (const dx of [-0.32, 0, 0.32]) {
        g.beginPath();
        g.moveTo(dx * s, s * 0.18);
        g.bezierCurveTo((dx - 0.16) * s, 0, (dx + 0.16) * s, -s * 0.16, dx * s, -s * 0.36);
        g.stroke();
      }
      break;
    }
    case 'rotacao': {
      // engrenagem
      const dentes = 8;
      g.beginPath();
      for (let i = 0; i < dentes * 2; i++) {
        const a = (i / (dentes * 2)) * Math.PI * 2;
        const r = i % 2 === 0 ? s * 0.42 : s * 0.32;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
      g.beginPath();
      g.arc(0, 0, s * 0.13, 0, Math.PI * 2);
      g.fillStyle = '#f5c400';
      g.fill();
      break;
    }
    case 'rolos': {
      // dois rolos com mão sendo puxada
      g.beginPath();
      g.arc(-s * 0.22, s * 0.12, s * 0.22, 0, Math.PI * 2);
      g.arc(s * 0.22, s * 0.12, s * 0.22, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f5c400';
      g.beginPath();
      g.arc(-s * 0.22, s * 0.12, s * 0.06, 0, Math.PI * 2);
      g.arc(s * 0.22, s * 0.12, s * 0.06, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#111';
      g.beginPath();
      g.moveTo(-s * 0.1, -s * 0.5);
      g.lineTo(s * 0.1, -s * 0.5);
      g.lineTo(s * 0.04, -s * 0.06);
      g.lineTo(-s * 0.04, -s * 0.06);
      g.closePath();
      g.fill();
      break;
    }
    case 'corte': {
      // lâmina com dedos
      g.beginPath();
      g.moveTo(-s * 0.5, s * 0.1);
      g.lineTo(s * 0.45, -s * 0.3);
      g.lineTo(s * 0.5, -s * 0.18);
      g.lineTo(-s * 0.42, s * 0.24);
      g.closePath();
      g.fill();
      g.lineWidth = s * 0.08;
      g.beginPath();
      g.moveTo(-s * 0.1, s * 0.42);
      g.lineTo(s * 0.02, s * 0.12);
      g.moveTo(s * 0.08, s * 0.42);
      g.lineTo(s * 0.18, s * 0.08);
      g.stroke();
      break;
    }
    case 'eletrico': {
      g.beginPath();
      g.moveTo(s * 0.08, -s * 0.5);
      g.lineTo(-s * 0.22, s * 0.05);
      g.lineTo(-s * 0.01, s * 0.05);
      g.lineTo(-s * 0.12, s * 0.5);
      g.lineTo(s * 0.24, -s * 0.08);
      g.lineTo(s * 0.03, -s * 0.08);
      g.closePath();
      g.fill();
      break;
    }
    case 'escorregadio': {
      // pessoa escorregando
      g.lineWidth = s * 0.09;
      g.beginPath();
      g.arc(s * 0.12, -s * 0.38, s * 0.09, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.moveTo(s * 0.06, -s * 0.26);
      g.lineTo(-s * 0.06, s * 0.06);
      g.lineTo(s * 0.3, s * 0.2);
      g.moveTo(-s * 0.06, s * 0.06);
      g.lineTo(-s * 0.36, s * 0.22);
      g.moveTo(s * 0.02, -s * 0.16);
      g.lineTo(-s * 0.3, -s * 0.22);
      g.moveTo(s * 0.02, -s * 0.16);
      g.lineTo(s * 0.32, -s * 0.06);
      g.stroke();
      g.fillRect(-s * 0.5, s * 0.33, s, s * 0.07);
      break;
    }
    case 'succao': {
      // setas entrando num círculo
      g.lineWidth = s * 0.08;
      g.beginPath();
      g.arc(0, 0, s * 0.16, 0, Math.PI * 2);
      g.stroke();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const x1 = Math.cos(a) * s * 0.48;
        const y1 = Math.sin(a) * s * 0.48;
        const x2 = Math.cos(a) * s * 0.26;
        const y2 = Math.sin(a) * s * 0.26;
        g.beginPath();
        g.moveTo(x1, y1);
        g.lineTo(x2, y2);
        g.stroke();
        g.beginPath();
        const px = -Math.sin(a) * s * 0.07;
        const py = Math.cos(a) * s * 0.07;
        g.moveTo(x2 + px, y2 + py);
        g.lineTo(x2 - px, y2 - py);
        g.lineTo(Math.cos(a) * s * 0.19, Math.sin(a) * s * 0.19);
        g.closePath();
        g.fill();
      }
      break;
    }
    case 'esmagamento': {
      // mão entre duas peças
      g.fillRect(-s * 0.5, -s * 0.46, s, s * 0.16);
      g.fillRect(-s * 0.5, s * 0.3, s, s * 0.16);
      g.beginPath();
      g.moveTo(-s * 0.08, -s * 0.24);
      g.lineTo(s * 0.08, -s * 0.24);
      g.lineTo(s * 0.06, -s * 0.12);
      g.lineTo(-s * 0.06, -s * 0.12);
      g.fill();
      g.beginPath();
      g.moveTo(-s * 0.08, s * 0.24);
      g.lineTo(s * 0.08, s * 0.24);
      g.lineTo(s * 0.06, s * 0.12);
      g.lineTo(-s * 0.06, s * 0.12);
      g.fill();
      g.beginPath();
      g.ellipse(0, 0, s * 0.3, s * 0.09, 0, 0, Math.PI * 2);
      g.fill();
      break;
    }
    default: {
      // ponto de exclamação
      g.beginPath();
      g.roundRect(-s * 0.08, -s * 0.48, s * 0.16, s * 0.6, s * 0.06);
      g.fill();
      g.beginPath();
      g.arc(0, s * 0.3, s * 0.1, 0, Math.PI * 2);
      g.fill();
    }
  }
}

export function tex(nome, ...args) {
  const chave = nome + JSON.stringify(args);
  if (!cache.has(chave)) {
    const gerador = GERADORES[nome];
    if (!gerador) throw new Error(`Textura desconhecida: ${nome}`);
    cache.set(chave, gerador(...args));
  }
  return cache.get(chave);
}

/** Cópia da textura com repetição própria (compartilha a imagem). */
export function texRep(nome, rx = 1, ry = 1, ...args) {
  const base = tex(nome, ...args);
  const t = base.clone();
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.needsUpdate = true;
  return t;
}

export function resetTexturasCache() {
  for (const t of cache.values()) t.dispose();
  cache.clear();
}

export const NOMES_TEXTURAS = Object.keys(GERADORES);
