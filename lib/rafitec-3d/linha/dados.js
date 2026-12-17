/* =====================================================================
   DADOS EDITÁVEIS DO MODELO 3D
   ---------------------------------------------------------------------
   Tudo o que você pode querer mudar sem mexer no 3D fica aqui:
     MAQUINA ........ nome, código e função
     FOTOS .......... fotos de origem (arquivos em public/fotos)
     PONTOS ......... pontos de risco: textos do cartão, zona, pino,
                      pictograma, enquadramento da câmera e fotos
     ORDEM_TOUR ..... ordem das paradas do tour de segurança
     EMERGENCIA ..... parada final: emergências confirmadas e o que falta
     CAMERA / TOUR .. visão geral, tempos e transições
     VELOCIDADES .... velocidades da linha usadas na animação
     CORES .......... cores tiradas da Foto 2
   A geometria (posição de cada peça, rolos e trajeto do material) fica
   em src/3d/layout.js.

   Unidades: centímetros (cm), segundos (s) e graus.
   Eixos: X = sentido do fluxo (0 = ponta do motor da extrusora),
          Y = altura (0 = piso), Z = para a frente (+Z = corredor).

   Convenção dos textos:
     (Foto 1) / (Foto 2) → aparece na foto citada
     [estimativa]        → não aparece nas fotos; detalhe ou valor estimado
   ===================================================================== */

/* ------------------------------ MÁQUINA ------------------------------ */
export const MAQUINA = {
  nome: 'Linha de Extrusão de Fita de Ráfia',
  codigo: '', // código interno, ex.: 'EXT-01' (aparece ao lado do nome)
  funcao:
    'Derrete grânulos de PP, forma um filme, corta o filme em fitas, estira as fitas na estufa e enrola cada fita em uma bobina.',
  medidas: 'Desenho do fabricante: 21,0 × 4,5 × 3,5 m até os godets (Foto 1). A bobinadeira fica depois [estimativa: +4,7 m].',
  aviso: 'Apoio visual. Não substitui a apreciação de risco formal (NR-12).',
};

/* ------------------------------- FOTOS -------------------------------
   recorte: [x, y, largura, altura] em pixels da foto original.          */
export const FOTOS = {
  foto1: {
    arquivo: 'fotos/foto1.png',
    titulo: 'Foto 1',
    descricao: 'Desenho do fabricante com as medidas gerais (21.000 × 4.500 × 3.500 mm).',
    largura: 803,
    altura: 414,
  },
  foto2: {
    arquivo: 'fotos/foto2.png',
    titulo: 'Foto 2',
    descricao: 'Foto de catálogo do fabricante (linha completa, vista pela frente).',
    largura: 1003,
    altura: 250,
  },
};

/* ------------------------------- CORES -------------------------------
   Tiradas da Foto 2 (aproximadas).                                       */
export const CORES = {
  fundo: '#eef0f2',
  piso: '#e2e4e6',
  faixaPiso: '#f2c400',
  cinzaClaro: '#d8dbdd',   // painéis e gabinetes claros
  cinzaMedio: '#a9aeb3',
  cinzaEscuro: '#4f555b',  // base da extrusora
  grafite: '#2f3236',      // corpo da estufa, rack da bobinadeira
  preto: '#18191b',
  estrutura: '#c4c8cb',
  azulMotor: '#3e7ca6',    // motor principal e motorredutores
  amarelo: '#f1c21b',      // capa do acoplamento
  aluminio: '#c9cdd1',     // capas das resistências
  branco: '#eceeef',
  fita: '#d0263a',         // filme e fitas vermelhas (Foto 2)
  pretoTampa: '#1e2023',
  cinzaTampa: '#8b9095',
  vermelhoTampa: '#c4282e',
  azulTampa: '#2b76b6',
  azulArco: '#2c69b0',
  telaIHM: '#1f6fd0',
  agua: '#7fbad3',
  risco: { alto: '#e0262b', medio: '#f08a00' },
};

/* ---------------------------- VELOCIDADES ----------------------------
   Valores típicos de linhas de ráfia [estimativa], em m/min. A animação
   usa ESCALA_TEMPO para ficar legível (0,12 = 12% da velocidade real).
   O que importa é a proporção: o godet 2 puxa ~6× mais rápido que o
   godet 1, e é isso que estira a fita dentro da estufa.                */
export const VELOCIDADES = {
  v0: 30,  // filme: matriz → tanque → torre
  v1: 31,  // fatiador e godet 1
  v2: 180, // godet 2 (estiragem)
  v3: 172, // godet 3 (recozimento, um pouco mais lento)
  vb: 172, // bobinadeira
};
export const ESCALA_TEMPO = 0.12;

/* --------------------------- PONTOS DE RISCO --------------------------
   nivel: 'alto' (vermelho) | 'medio' (laranja)
   zona:   { centro: [x,y,z], tamanho: [dx,dy,dz] } — caixa destacada
   pino:   [x,y,z] — onde fica o pino numerado
   picto:  quente | rotacao | rolos | corte | eletrico | escorregadio | succao | esmagamento
   camera: { az, el, dist } — azimute (0 = de frente, +90 = do lado da
           bobinadeira, -90 = do lado do motor), elevação e distância (cm)
           medidos a partir de `alvo` (padrão: centro da zona)
   efeito: animação extra ao chegar no ponto (opcional)
   fotos:  fotos de origem com o recorte que mostra o ponto              */
export const PONTOS = [
  {
    id: 'acoplamento',
    titulo: 'Motor e acoplamento',
    nivel: 'medio',
    picto: 'rotacao',
    zona: { centro: [150, 78, 0], tamanho: [290, 150, 110] },
    pino: [140, 175, 0],
    camera: { az: -38, el: 20, dist: 540 },
    risco: 'Eixo e acoplamento girando entre o motor e o redutor.',
    causa: 'Roupa, luva ou cabelo podem ser puxados: fraturas e amputação.',
    evitar: [
      'Nunca tire a capa amarela com o motor ligado.',
      'Manutenção só com a linha desligada e bloqueada (cadeado e etiqueta).',
      'Use roupa justa e cabelo preso.',
    ],
    protecao: 'Capa amarela sobre o acoplamento (Foto 2).',
    fotos: [
      { foto: 'foto2', recorte: [10, 148, 100, 72] },
      { foto: 'foto1', recorte: [628, 282, 84, 84] },
    ],
  },
  {
    id: 'funil',
    titulo: 'Funil e alimentação',
    nivel: 'medio',
    picto: 'rotacao',
    zona: { centro: [345, 238, -2], tamanho: [120, 210, 90] },
    pino: [330, 372, 0],
    camera: { az: -28, el: 24, dist: 560 },
    risco: 'Rosca girando na boca do funil e alimentador de aparas com motor.',
    causa: 'A mão dentro do funil pode ser esmagada ou cortada pela rosca.',
    evitar: [
      'Não coloque a mão nem ferramentas dentro do funil.',
      'Limpeza só com a extrusora parada e bloqueada.',
      'O topo fica a cerca de 3,4 m [estimativa]: use plataforma ou escada segura.',
    ],
    protecao: 'Funil fechado, com carregador e ciclone em cima (Fotos 1 e 2). Grade interna: não visível.',
    fotos: [
      { foto: 'foto2', recorte: [76, 62, 72, 104] },
      { foto: 'foto1', recorte: [608, 228, 68, 84] },
    ],
  },
  {
    id: 'eletrico',
    titulo: 'Armário elétrico da extrusora',
    nivel: 'medio',
    picto: 'eletrico',
    zona: { centro: [300, 102, -164], tamanho: [530, 205, 64] },
    pino: [300, 232, -164],
    camera: { az: 200, el: 16, dist: 720 },
    risco: 'Partes energizadas dentro do armário que alimenta o motor e as resistências.',
    causa: 'Choque elétrico e queimadura por arco.',
    evitar: [
      'Só eletricista autorizado (NR-10) abre o armário.',
      'Mantenha as portas fechadas e a frente livre.',
      'Não lave nem molhe perto do armário.',
    ],
    protecao: 'Armário fechado atrás da extrusora (Foto 2). Ele não aparece no desenho (Foto 1).',
    fotos: [{ foto: 'foto2', recorte: [44, 122, 164, 84] }],
  },
  {
    id: 'cilindro',
    titulo: 'Cilindro e resistências',
    nivel: 'alto',
    picto: 'quente',
    zona: { centro: [497, 112, 0], tamanho: [320, 62, 62] },
    pino: [497, 168, 0],
    camera: { az: 12, el: 20, dist: 470 },
    risco: 'Cilindro muito quente, por volta de 200 a 260 °C [estimativa], com bornes elétricos nas resistências.',
    causa: 'Queimadura grave ao encostar; choque se uma capa estiver aberta.',
    evitar: [
      'Não encoste nem apoie objetos no cilindro.',
      'Use luva térmica e manga longa perto da extrusora quente.',
      'Não abra as capas com a máquina ligada.',
    ],
    protecao: 'Capas prateadas cobrem as resistências (Foto 2). Há um adesivo amarelo perto da ponta, com texto ilegível (Foto 2).',
    fotos: [
      { foto: 'foto2', recorte: [96, 142, 164, 50] },
      { foto: 'foto1', recorte: [538, 258, 110, 70] },
    ],
  },
  {
    id: 'matriz',
    titulo: 'Trocador de tela e matriz',
    nivel: 'alto',
    picto: 'quente',
    zona: { centro: [706, 116, 12], tamanho: [118, 84, 196] },
    pino: [706, 182, 0],
    camera: { az: 32, el: 24, dist: 400 },
    efeito: 'trocarTela',
    risco: 'Plástico derretido sob pressão. O trocador de tela se move ao trocar a tela [estimativa: acionamento hidráulico].',
    causa: 'Queimadura grave por respingo; mão esmagada no curso do trocador.',
    evitar: [
      'Use protetor facial, luva térmica e manga longa na troca de tela e na limpeza da matriz.',
      'Fique fora do curso do trocador ao acioná-lo.',
      'Limpe os lábios da matriz só com a ferramenta própria, nunca com a mão.',
    ],
    protecao: 'Não visível nas fotos.',
    fotos: [
      { foto: 'foto2', recorte: [234, 128, 88, 58] },
      { foto: 'foto1', recorte: [503, 258, 64, 70] },
    ],
  },
  {
    id: 'tanque',
    titulo: 'Tanque de água',
    nivel: 'medio',
    picto: 'escorregadio',
    zona: { centro: [808, 52, 0], tamanho: [216, 104, 176] },
    pino: [822, 128, 0],
    camera: { az: 24, el: 34, dist: 450 },
    risco: 'Piso molhado e borda do tanque, com a matriz quente logo acima da água.',
    causa: 'Escorregão e queda; queimadura ao passar o filme perto da matriz.',
    evitar: [
      'Mantenha o piso seco e limpe respingos na hora.',
      'Use calçado antiderrapante.',
      'Passe o filme com ferramenta, longe dos lábios da matriz.',
    ],
    protecao: 'Não visível nas fotos.',
    fotos: [
      { foto: 'foto2', recorte: [260, 166, 94, 40] },
      { foto: 'foto1', recorte: [468, 264, 78, 64] },
    ],
  },
  {
    id: 'torre',
    titulo: 'Torre de puxamento',
    nivel: 'alto',
    picto: 'rolos',
    zona: { centro: [934, 178, 0], tamanho: [112, 196, 172] },
    pino: [934, 300, 0],
    camera: { az: -42, el: 14, dist: 500 },
    risco: 'Filme entrando entre rolos girando (ponto de puxamento) na subida do tanque.',
    causa: 'Mão ou braço puxados e esmagados entre o filme e o rolo.',
    evitar: [
      'Passe o filme só com a linha em velocidade baixa.',
      'Nunca segure o filme perto da entrada dos rolos.',
      'Antes de começar, saiba onde fica a parada de emergência mais próxima.',
    ],
    protecao: 'Placa cinza cobre parte da subida (Foto 2). O lado de entrada dos rolos aparece aberto na Foto 2.',
    fotos: [
      { foto: 'foto2', recorte: [274, 76, 128, 144] },
      { foto: 'foto1', recorte: [438, 176, 110, 136] },
    ],
  },
  {
    id: 'fatiador',
    titulo: 'Fatiador e aspiração das aparas',
    nivel: 'alto',
    picto: 'corte',
    zona: { centro: [1062, 218, 0], tamanho: [96, 70, 172] },
    pino: [1062, 290, 0],
    camera: { az: 28, el: 32, dist: 400 },
    efeito: 'abrirCapaFacas',
    risco: 'Lâminas afiadas cortam o filme em fitas; bocas de aspiração puxam as aparas das bordas.',
    causa: 'Cortes profundos nos dedos; mão ou roupa puxadas para a boca de aspiração.',
    evitar: [
      'Troque lâminas só com a linha parada, usando luva anticorte.',
      'Descarte lâminas usadas em recipiente fechado.',
      'Não aproxime a mão das bocas de aspiração.',
    ],
    protecao: 'Gabinete branco cobre a parte de cima e a mangueira de aspiração entra nele (Foto 2). As lâminas não aparecem nas fotos.',
    fotos: [
      { foto: 'foto2', recorte: [388, 86, 68, 122] },
      { foto: 'foto1', recorte: [383, 148, 80, 170] },
    ],
  },
  {
    id: 'godet1',
    titulo: 'Godet 1',
    nivel: 'alto',
    picto: 'rolos',
    zona: { centro: [1156, 78, 0], tamanho: [150, 92, 162] },
    pino: [1156, 152, 0],
    camera: { az: -34, el: 16, dist: 430 },
    risco: 'Rolos girando com as fitas enroladas: pontos de puxamento entre fita e rolo.',
    causa: 'Dedos, mão ou roupa agarrados e esmagados.',
    evitar: [
      'Passe as fitas com a linha em velocidade baixa.',
      'Não use pano ou estopa perto de rolos em movimento.',
      'Não alcance os rolos por cima ou por baixo com a linha rodando.',
    ],
    protecao: 'Caixa pequena com botões vermelhos no gabinete branco, função não confirmada (Foto 2). Proteção na frente dos rolos: não visível.',
    fotos: [{ foto: 'foto2', recorte: [388, 86, 68, 122] }],
  },
  {
    id: 'estufa',
    titulo: 'Estufa de ar quente',
    nivel: 'medio',
    picto: 'quente',
    zona: { centro: [1532, 78, 0], tamanho: [604, 156, 172] },
    pino: [1532, 200, 0],
    camera: { az: 16, el: 28, dist: 980 },
    efeito: 'abrirTampa',
    risco: 'Ar e chapas quentes dentro da estufa; tampa pesada que abre para passar as fitas.',
    causa: 'Queimadura nas mãos e braços; esmagamento se a tampa descer.',
    evitar: [
      'Abra a tampa só com a linha parada e espere esfriar.',
      'Não ponha a mão sob a tampa aberta sem trava.',
      'Use luva térmica para passar as fitas.',
    ],
    protecao: 'Tampa fechada e 2 adesivos amarelos de advertência, com texto ilegível (Foto 2). Trava da tampa: não visível. O interior mostrado é [estimativa].',
    fotos: [
      { foto: 'foto2', recorte: [438, 78, 218, 134] },
      { foto: 'foto1', recorte: [213, 126, 214, 166] },
    ],
  },
  {
    id: 'godets',
    titulo: 'Godets 2 e 3',
    nivel: 'alto',
    picto: 'rolos',
    zona: { centro: [1975, 96, 0], tamanho: [244, 112, 142] },
    pino: [1975, 178, 0],
    camera: { az: 12, el: 18, dist: 540 },
    risco: 'Rolos em alta velocidade, cerca de 6× mais rápidos que o godet 1 [estimativa]. Tampas vermelhas podem indicar rolos aquecidos [estimativa].',
    causa: 'Agarramento e amputação; queimadura se o rolo estiver quente.',
    evitar: [
      'Nunca toque nos rolos nem nas fitas com a linha rodando.',
      'Para emendar ou passar fitas, use o modo lento.',
      'Confirme a temperatura dos rolos antes de encostar.',
    ],
    protecao: 'Caixas de comando sobre os godets (Foto 2). Proteção na frente dos rolos: não visível.',
    fotos: [
      { foto: 'foto2', recorte: [643, 116, 114, 82] },
      { foto: 'foto1', recorte: [83, 108, 170, 124] },
    ],
  },
  {
    id: 'bobinadeira',
    titulo: 'Bobinadeira',
    nivel: 'medio',
    picto: 'esmagamento',
    zona: { centro: [2362, 112, 34], tamanho: [340, 224, 40] },
    pino: [2362, 262, 34],
    camera: { az: 22, el: 14, dist: 680 },
    efeito: 'destacarBobinas',
    risco: 'Bobinas girando, guias de vaivém e fitas em alta velocidade; troca de bobinas repetitiva.',
    causa: 'Dedos presos entre a bobina e o rolo de arraste [estimativa]; cortes por fita; dor por esforço repetitivo.',
    evitar: [
      'Troque a bobina só com a posição parada.',
      'Não enrole fita nos dedos nem na mão.',
      'Descarregue as bobinas em carrinho ou pallet na altura da cintura.',
    ],
    protecao: 'Painel branco na ponta do rack (Foto 2). Proteções das posições: não visíveis.',
    fotos: [{ foto: 'foto2', recorte: [748, 98, 218, 82] }],
  },
  {
    id: 'aspiracao',
    titulo: 'Exaustor e bocas de aspiração',
    nivel: 'medio',
    picto: 'succao',
    zona: { centro: [2571, 250, -10], tamanho: [96, 52, 96] },
    pino: [2571, 360, -10],
    camera: { az: 48, el: 22, dist: 560 },
    risco: 'Sucção forte nas bocas do duto e ventilador sobre o gabinete do fim da linha [estimativa: exaustor].',
    causa: 'Mão, luva ou roupa puxadas; ruído alto.',
    evitar: [
      'Não ponha a mão nas bocas de aspiração.',
      'Manutenção do exaustor só com a linha bloqueada.',
      'Use protetor auricular onde o ruído for alto.',
    ],
    protecao: 'Duto fechado ao longo da linha (Fotos 1 e 2).',
    fotos: [
      { foto: 'foto2', recorte: [860, 78, 90, 40] },
      { foto: 'foto2', recorte: [430, 56, 530, 72] },
      { foto: 'foto1', recorte: [40, 20, 600, 130] },
    ],
  },
];

/* ---------------------------- ORDEM DO TOUR ----------------------------
   O número do pino segue esta ordem.                                     */
export const ORDEM_TOUR = [
  'acoplamento',
  'funil',
  'eletrico',
  'cilindro',
  'matriz',
  'tanque',
  'torre',
  'fatiador',
  'godet1',
  'estufa',
  'godets',
  'bobinadeira',
  'aspiracao',
];

/* ------------------------- PARADAS DE EMERGÊNCIA -------------------------
   Última parada do tour.                                                 */
export const EMERGENCIA = {
  titulo: 'Paradas de emergência',
  camera: { alvo: [1300, 110, 40], az: 0, el: 30, dist: 2350 },
  confirmadas: [], // nenhuma: as fotos não deixam ver botões de emergência
  textoConfirmadas: 'Nenhuma confirmada. A resolução das fotos não deixa ver botões de emergência.',
  possiveis: [
    { nome: 'IHM da torre (teclado abaixo da tela)', pos: [978, 136, 126], foto: 'foto2', recorte: [350, 118, 52, 60] },
    { nome: 'Caixa com botões vermelhos no gabinete do godet 1', pos: [1176, 122, 126], foto: 'foto2', recorte: [404, 146, 24, 30] },
    { nome: 'Caixas de comando sobre os godets 2 e 3', pos: [1966, 172, -84], foto: 'foto2', recorte: [668, 116, 88, 30] },
    { nome: 'Painel branco da bobinadeira', pos: [2138, 128, 0], foto: 'foto2', recorte: [764, 120, 34, 42] },
  ],
  faltaVerificar: [
    'Botão de emergência ao alcance em cada posto: extrusora e matriz, torre, fatiador, godets, estufa e bobinadeira.',
    'Bobinadeira longa: botões nas duas pontas ou cabo de emergência ao longo do rack.',
    'Rearme manual: depois da emergência, a linha não pode voltar a girar sozinha.',
    'Teste periódico das emergências, com registro.',
  ],
  referencia: 'NR-12, item 12.6 – dispositivos de parada de emergência.',
};

/* ------------------------------- CÂMERA -------------------------------- */
export const CAMERA = {
  fov: 40,
  visaoGeral: { alvo: [1300, 95, 0], az: -24, el: 30, dist: 2700 },
  visaoGeralRetrato: { alvo: [1300, 95, 0], az: -64, el: 36, dist: 2700 }, // celular em pé: linha vista mais de ponta
  margemColisao: 40, // cm de folga ao contornar a máquina
};

/* -------------------------------- TOUR -------------------------------- */
export const TOUR = {
  tempoParada: 16,       // s em cada ponto antes de avançar sozinho
  tempoEmergencia: 20,   // s na parada final de emergência
  tempoTransicao: 2.8,   // s de voo da câmera entre pontos
  reinicioAutomatico: 8, // s na visão geral antes de recomeçar o tour
};

/* ------------------------------- CENÁRIO -------------------------------
   Itens ilustrativos que NÃO aparecem nas fotos.                          */
export const CENARIO = {
  palletBobinas: true, // pallet com bobinas cheias perto da bobinadeira
  bigBag: true,        // big bag de matéria-prima no pallet, ligado ao carregador do funil
};
