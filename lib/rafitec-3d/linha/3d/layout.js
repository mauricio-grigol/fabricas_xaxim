/* =====================================================================
   GEOMETRIA DA LINHA (centímetros)
   ---------------------------------------------------------------------
   Eixos: X = sentido do fluxo (0 = ponta do motor da extrusora)
          Y = altura (0 = piso)
          Z = para a frente da máquina (+Z = lado do corredor/operador)
   O eixo da linha fica em Z = 0.

   Fontes: Foto 1 (desenho com 21.000 × 4.500 × 3.500 mm) e Foto 2
   (foto do fabricante). Medidas de cada peça são ESTIMATIVAS feitas
   por proporção nas fotos. Os 21 m vão da ponta do motor até o fim dos
   godets (como no desenho); a bobinadeira em rack fica depois (só na
   Foto 2).

   Estações, trajeto do filme, zonas de risco e câmera usam estes
   números. Ao mudar uma estação, confira também ROLOS e TRAJETO.
   ===================================================================== */

export const LINHA = {
  comprimentoAteGodets: 2100, // Foto 1
  larguraTotal: 450,          // Foto 1
  alturaTotal: 350,           // Foto 1
  zEixo: 0,
};

/* ---------- Larguras do material (estimativa) ---------- */
export const MATERIAL = {
  larguraFilme: 124,       // filme na saída da matriz
  larguraAparas: 4,        // cada apara de borda (vai para a aspiração)
  larguraFitasEntrada: 116, // conjunto de fitas depois do fatiador
  larguraFitasSaida: 96,    // conjunto de fitas depois da estufa (fitas estiradas ficam mais estreitas)
  // número de fitas = colunas × linhas da bobinadeira (uma fita por posição)
};

/* ---------- 1. Extrusora (x 0–712) ---------- */
export const EXTRUSORA = {
  base: { x0: 10, x1: 690, z0: -45, z1: 45, altura: 22 },
  motor: { x0: 25, x1: 150, y: 52, raio: 31 },               // motor azul (Foto 2)
  acoplamento: { x0: 150, x1: 188, y: 52, raio: 24 },        // capa amarela (Foto 2)
  redutor: { x0: 188, x1: 295, y0: 22, y1: 135, z0: -45, z1: 45 },
  eixoCilindro: { y: 112, z: 0 },
  garganta: { x0: 295, x1: 345, raio: 19 },                  // trecho preto (Foto 2)
  funil: { x: 320, z: 0, yBoca: 131, yCone0: 150, yCone1: 215, yTopo: 268, raio: 34 },
  carregador: { y0: 270, y1: 336, raio: 22 },                 // carregador a vácuo sobre o funil
  ciclone: { x: 370, z: -10, yCone0: 178, yCil0: 232, yTopo: 284, raio: 20 },
  alimentadorAparas: { x: 370, y: 152, raio: 15, z0: -12, z1: 26 },
  cilindro: { x0: 345, x1: 650, raio: 18, zonas: 5 },         // capas prateadas (Foto 2)
  suporteCilindro: { x: 492 },
  trocadorTela: { x0: 650, x1: 702, y0: 84, y1: 140, z0: -32, z1: 34, cursoZ: 60 },
  matriz: { x: 740, yLabio: 100, y0: 101, y1: 136, larguraZ: 150, espessuraX: 30 },
  suporteMatriz: { x0: 600, x1: 712, y1: 84, z0: -40, z1: 40 },
  armario: { x0: 40, x1: 560, z0: -192, z1: -137, altura: 200 }, // armário atrás (só Foto 2)
};

/* ---------- 2. Tanque de água (x 700–915) ---------- */
export const TANQUE = {
  x0: 704, x1: 910, z0: -82, z1: 82,
  y0: 18, y1: 86,          // corpo do tanque sobre o carrinho
  nivelAgua: 78,
  carrinho: { x0: 700, x1: 915, altura: 18, trilhoZ: 70 },
  volante: { x: 760, y: 52 },   // volante na frente (Foto 2)
};

/* ---------- 3. Torre de puxamento (x 886–1008) ---------- */
export const TORRE = {
  x0: 886, x1: 1008,
  zFrente: 92, zTras: -92,      // quadros laterais
  altura: 276,
  armarioIHM: { x0: 948, x1: 1008, z0: 92, z1: 124, y1: 272 }, // poste com IHM (Foto 2)
  ihm: { y0: 150, y1: 186 },
  teclado: { y0: 124, y1: 146 },
  placaGuarda: { y0: 186, y1: 238, x: 897 },  // placa cinza na subida (Foto 2)
};

/* ---------- 4. Fatiador + godet 1 (x 1010–1228) ---------- */
export const FATIADOR = {
  x0: 1010, x1: 1228,
  zFrente: 88, zTras: -88,
  facas: { x: 1058, y: 211, passo: null }, // passo = largura de cada fita (calculado)
  aspiracao: { x: 1100, y: 246, zBocas: 60, raio: 7 }, // coletor com 2 bocas sobre as aparas
  gabineteFrente: { x0: 1015, x1: 1062, y1: 228 },     // gabinete branco junto da IHM
  gabineteGodet: { x0: 1168, x1: 1228, y1: 228 },      // gabinete branco com caixa de botões (Foto 2)
  caixaBotoes: { x: 1172, y: 120 },
  sinaleiro: { x: 1038, y: 228, z: 104 },              // sinaleiro vermelho no topo (Foto 2)
};

/* ---------- 5. Estufa (x 1232–1832) ---------- */
export const ESTUFA = {
  x0: 1232, x1: 1832,
  zFrente: 82, zTras: -82,
  yPes: 10, yCorpo: 65,     // corpo preto até 65 cm
  yFaixa: 100,              // faixa prateada fixa 65–100
  yTopo: 142,               // tampa prateada 100–142 (abre para cima)
  yFita: 101,               // fitas correm na junta da tampa
  motorX: 1490,             // motor no topo (Fotos 1 e 2)
  texto: 'ESTUFA',          // a Foto 2 mostra a marca do fabricante neste lugar; usamos texto neutro
};

/* ---------- 6. Godets 2 e 3 (x 1848–2098) ---------- */
export const GODETS = {
  x0: 1848, x1: 2098,
  colunas: [1885, 1945, 2005, 2065],
  yInferior: 70, ySuperior: 118,
  raio: 15, comp: 130,
  zCaixaTras: -85,          // caixa de acionamento atrás; rolos em balanço para a frente
  coresTampa: ['pretoTampa', 'cinzaTampa', 'vermelhoTampa', 'azulTampa'], // Foto 2
};

/* ---------- 7. Bobinadeira em rack (x 2140–2612) — só Foto 2 ---------- */
export const BOBINADEIRA = {
  x0: 2140, x1: 2612,
  cabeca: { x0: 2140, x1: 2195 },       // gabinete com painel branco
  rack: { x0: 2195, x1: 2530, z0: -45, z1: 45, altura: 218 },
  gabineteFim: { x0: 2530, x1: 2612, z0: -60, z1: 60, altura: 230 },
  exaustor: { x0: 2540, x1: 2602, z0: -40, z1: 20, y0: 230, y1: 262 },
  colunas: 14,                // ~14 colunas (Foto 2) [estimativa]
  linhas: 6,                  // ~6 andares (Foto 2) [estimativa]
  yLinhas: [30, 62, 94, 126, 158, 190],
  zBobina: 30,                // eixo das bobinas (paralelo a X), na frente do rack
  comprimentoBobina: 16,
  raioTubo: 2.6, raioCheia: 10,
  raioRoloArraste: 3.5,       // rolo de arraste sob cada andar [estimativa]
  cursoVaivem: 7,             // meia amplitude da guia de vaivém (cm)
  yTrilhoTopo: 226, zTrilhoTopo: 40,
  entrada: { x: 2185, y: 226 }, // onde o conjunto de fitas chega no topo do rack
  cicloBobina: 70,            // s (tempo de animação) para encher a bobina
};

/* ---------- 8. Duto de aspiração (Fotos 1 e 2) ---------- */
export const DUTO = {
  y: 322, z: -35, raio: 8,
  x0: 440, x1: 2575,          // trecho reto; nas pontas desce (ciclone e exaustor)
  aneis: 150,                 // anel/flange a cada 150 cm
  // "para" = ponto exato onde a descida encaixa no bocal da estação
  descidas: [
    { id: 'ciclone', de: [440, 322, -35], para: [370, 292, -10], tipo: 'rigida' },   // bocal no topo do ciclone (extrusora)
    { id: 'fatiador', de: [1150, 322, -35], para: [1100, 262, 0], tipo: 'espiral' }, // bocal do coletor de aparas (fatiador)
    { id: 'godets', de: [2105, 322, -35], para: [2112, 204, 0], tipo: 'espiral' },   // coifa sobre as fitas (feita junto com o duto)
    { id: 'exaustor', de: [2575, 322, -35], para: [2575, 262, -10], tipo: 'rigida' }, // topo da caixa do exaustor (bobinadeira)
  ],
  suportes: [588, 1003, 1240, 1824, 1990, 2168], // x dos suportes (postes/braços com abraçadeira)
};

/* ---------- Cenário ilustrativo (não aparece nas fotos) ---------- */
export const CENARIO_POS = {
  bigBag: { x0: 140, x1: 240, z0: 105, z1: 200, altura: 100, lanca: [190, 126, 152] }, // matéria-prima do carregador
  palletBobinas: { x0: 2300, x1: 2420, z0: 105, z1: 200 },
};

/* ---------- Rolos (eixo ao longo de Z) ----------
   sentido: +1 = o material contorna o rolo no sentido anti-horário visto de +Z
            -1 = horário. O rolo gira junto com o material.
   secao: trecho de velocidade (ver VELOCIDADES em dados.js)
   encosta: rolo de pressão encostado em outro (gira ao contrário dele)       */
export const ROLOS = [
  // tanque (submersos)
  { id: 'T1', estacao: 'tanque_torre', x: 752, y: 45, r: 12, comp: 160, tipo: 'cromado', sentido: +1, secao: 'v0' },
  { id: 'T2', estacao: 'tanque_torre', x: 858, y: 45, r: 12, comp: 160, tipo: 'cromado', sentido: +1, secao: 'v0' },
  // torre: zigue-zague em 2 colunas + rolo preto de borracha no topo (Foto 2)
  { id: 'U1', estacao: 'tanque_torre', x: 910, y: 98, r: 10, comp: 160, tipo: 'cromado', sentido: -1, secao: 'v0' },
  { id: 'D1', estacao: 'tanque_torre', x: 958, y: 122, r: 10, comp: 160, tipo: 'cromado', sentido: +1, secao: 'v0' },
  { id: 'U2', estacao: 'tanque_torre', x: 910, y: 146, r: 10, comp: 160, tipo: 'cromado', sentido: -1, secao: 'v0' },
  { id: 'D2', estacao: 'tanque_torre', x: 958, y: 170, r: 10, comp: 160, tipo: 'cromado', sentido: +1, secao: 'v0' },
  { id: 'TT', estacao: 'tanque_torre', x: 938, y: 252, r: 12, comp: 160, tipo: 'borracha', sentido: -1, secao: 'v0' },
  { id: 'TN', estacao: 'tanque_torre', x: 934.4, y: 272.7, r: 9, comp: 160, tipo: 'cromado', encosta: 'TT', secao: 'v0' },
  // fatiador
  { id: 'S1', estacao: 'fatiador_godet1', x: 1035, y: 205, r: 6, comp: 160, tipo: 'cromado', sentido: -1, secao: 'v1' },
  { id: 'K',  estacao: 'fatiador_godet1', x: 1058, y: 205, r: 6, comp: 160, tipo: 'estriado', sentido: -1, secao: 'v1', contato: true },
  { id: 'S2', estacao: 'fatiador_godet1', x: 1080, y: 205, r: 6, comp: 160, tipo: 'cromado', sentido: -1, secao: 'v1' },
  // godet 1 (5 rolos em S)
  { id: 'B1', estacao: 'fatiador_godet1', x: 1100, y: 60, r: 12, comp: 150, tipo: 'cromado', sentido: +1, secao: 'v1' },
  { id: 'G1', estacao: 'fatiador_godet1', x: 1128, y: 95, r: 12, comp: 150, tipo: 'cromado', sentido: -1, secao: 'v1' },
  { id: 'B2', estacao: 'fatiador_godet1', x: 1156, y: 60, r: 12, comp: 150, tipo: 'cromado', sentido: +1, secao: 'v1' },
  { id: 'G2', estacao: 'fatiador_godet1', x: 1184, y: 95, r: 12, comp: 150, tipo: 'cromado', sentido: -1, secao: 'v1' },
  { id: 'B3', estacao: 'fatiador_godet1', x: 1212, y: 60, r: 12, comp: 150, tipo: 'cromado', sentido: +1, secao: 'v1' },
  // guias da estufa
  { id: 'E1', estacao: 'estufa', x: 1240, y: 95, r: 6, comp: 140, tipo: 'cromado', sentido: -1, secao: 'v1' },
  { id: 'X1', estacao: 'godets', x: 1842, y: 95, r: 6, comp: 130, tipo: 'cromado', sentido: -1, secao: 'v2' },
  // godets 2 (preto, cinza) e 3 (vermelho, azul) — Foto 2
  { id: 'L1', estacao: 'godets', x: 1885, y: 70, r: 15, comp: 130, tipo: 'cromado', tampa: 'pretoTampa', sentido: +1, secao: 'v2' },
  { id: 'H1', estacao: 'godets', x: 1885, y: 118, r: 15, comp: 130, tipo: 'cromado', tampa: 'pretoTampa', sentido: -1, secao: 'v2' },
  { id: 'L2', estacao: 'godets', x: 1945, y: 70, r: 15, comp: 130, tipo: 'cromado', tampa: 'cinzaTampa', sentido: +1, secao: 'v2' },
  { id: 'H2', estacao: 'godets', x: 1945, y: 118, r: 15, comp: 130, tipo: 'cromado', tampa: 'cinzaTampa', sentido: -1, secao: 'v2' },
  { id: 'L3', estacao: 'godets', x: 2005, y: 70, r: 15, comp: 130, tipo: 'aquecido', tampa: 'vermelhoTampa', sentido: +1, secao: 'v3' },
  { id: 'H3', estacao: 'godets', x: 2005, y: 118, r: 15, comp: 130, tipo: 'aquecido', tampa: 'vermelhoTampa', sentido: -1, secao: 'v3' },
  { id: 'L4', estacao: 'godets', x: 2065, y: 70, r: 15, comp: 130, tipo: 'cromado', tampa: 'azulTampa', sentido: +1, secao: 'v3' },
  { id: 'H4', estacao: 'godets', x: 2065, y: 118, r: 15, comp: 130, tipo: 'cromado', tampa: 'azulTampa', sentido: -1, secao: 'v3' },
];

export const roloPorId = Object.fromEntries(ROLOS.map((r) => [r.id, r]));

/* ---------- Trajeto do material (plano X-Y, largura em Z) ----------
   Sequência de nós: pontos fixos e rolos. As tangentes entre rolos são
   calculadas em trajeto.js. Marcadores:
     corte     → a partir daqui o filme vira fitas (fatiador)
     estiragem → as fitas aceleram de v1 para v2 dentro da estufa      */
export const TRAJETO = [
  { tipo: 'ponto', id: 'labio', x: EXTRUSORA.matriz.x, y: EXTRUSORA.matriz.yLabio },
  { tipo: 'rolo', id: 'T1' },
  { tipo: 'rolo', id: 'T2' },
  { tipo: 'rolo', id: 'U1' },
  { tipo: 'rolo', id: 'D1' },
  { tipo: 'rolo', id: 'U2' },
  { tipo: 'rolo', id: 'D2' },
  { tipo: 'rolo', id: 'TT' },
  { tipo: 'rolo', id: 'S1' },
  { tipo: 'corte', x: FATIADOR.facas.x },
  { tipo: 'rolo', id: 'S2' },
  { tipo: 'rolo', id: 'B1' },
  { tipo: 'rolo', id: 'G1' },
  { tipo: 'rolo', id: 'B2' },
  { tipo: 'rolo', id: 'G2' },
  { tipo: 'rolo', id: 'B3' },
  { tipo: 'rolo', id: 'E1' },
  { tipo: 'estiragem', x0: ESTUFA.x0 + 30, x1: ESTUFA.x1 - 20, de: 'v1', para: 'v2' },
  { tipo: 'rolo', id: 'X1' },
  { tipo: 'rolo', id: 'L1' },
  { tipo: 'rolo', id: 'H1' },
  { tipo: 'rolo', id: 'L2' },
  { tipo: 'rolo', id: 'H2' },
  { tipo: 'rolo', id: 'L3' },
  { tipo: 'rolo', id: 'H3' },
  { tipo: 'rolo', id: 'L4' },
  { tipo: 'rolo', id: 'H4' },
  { tipo: 'ponto', id: 'entradaBobinadeira', x: BOBINADEIRA.entrada.x, y: BOBINADEIRA.entrada.y },
];

export const NUM_FITAS = BOBINADEIRA.colunas * BOBINADEIRA.linhas;
