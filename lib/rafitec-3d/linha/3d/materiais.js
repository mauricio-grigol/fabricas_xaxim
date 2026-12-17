/* =====================================================================
   MATERIAIS (MeshStandardMaterial) — compartilhados por nome
   ---------------------------------------------------------------------
   mat('cinzaClaro')                → material pronto (cache)
   matCor('#ff0000', {metal, rug})  → material de cor livre (cache)
   Cores vêm de CORES (dados.js), tiradas da Foto 2.
   ===================================================================== */
import * as THREE from 'three';
import { CORES } from '../dados.js';
import { texRep } from './texturas.js';

const cache = new Map();

function std(cor, metal = 0.1, rug = 0.6, extra = {}) {
  return new THREE.MeshStandardMaterial({ color: new THREE.Color(cor), metalness: metal, roughness: rug, ...extra });
}

const RECEITAS = {
  cinzaClaro: () => std(CORES.cinzaClaro, 0.12, 0.5),
  cinzaMedio: () => std(CORES.cinzaMedio, 0.2, 0.5),
  cinzaEscuro: () => std(CORES.cinzaEscuro, 0.3, 0.55),
  grafite: () => std(CORES.grafite, 0.25, 0.6),
  preto: () => std(CORES.preto, 0.2, 0.55),
  estrutura: () => std(CORES.estrutura, 0.3, 0.45),
  branco: () => std(CORES.branco, 0.05, 0.55),
  azulMotor: () => std(CORES.azulMotor, 0.3, 0.42),
  amarelo: () => std(CORES.amarelo, 0.1, 0.45),
  aluminio: () => std(CORES.aluminio, 0.85, 0.34, { roughnessMap: texRep('escovado', 1, 1) }),
  cromado: () => std('#eef0f2', 1.0, 0.1, { roughnessMap: texRep('cromado', 1, 1) }),
  aco: () => std('#9aa1a8', 0.8, 0.36),
  acoEscuro: () => std('#5d646b', 0.7, 0.45),
  latao: () => std('#c9a24a', 0.9, 0.3),
  borracha: () => std('#1c1c1d', 0.0, 0.88, { map: texRep('borracha', 1, 1) }),
  pretoTampa: () => std(CORES.pretoTampa, 0.3, 0.4),
  cinzaTampa: () => std(CORES.cinzaTampa, 0.4, 0.4),
  vermelhoTampa: () => std(CORES.vermelhoTampa, 0.25, 0.4),
  azulTampa: () => std(CORES.azulTampa, 0.25, 0.4),
  azulArco: () => std(CORES.azulArco, 0.35, 0.4),
  tubo: () => std('#e7e9ea', 0.35, 0.38),
  mangueira: () => std('#eef0f0', 0.0, 0.55, { map: texRep('rosca', 1, 12) }),
  madeira: () => std('#b88a55', 0.0, 0.8),
  fita: () =>
    std(CORES.fita, 0.0, 0.42, {
      map: texRep('filme', 1, 1),
      side: THREE.DoubleSide,
    }),
  vidroTela: () => std('#0c1420', 0.1, 0.15),
  agua: () =>
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(CORES.agua),
      metalness: 0.0,
      roughness: 0.08,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  luzVerde: () => std('#1a5e2a', 0, 0.3, { emissive: new THREE.Color('#33ff66'), emissiveIntensity: 1.6 }),
  luzVermelha: () => std('#5e1a1a', 0, 0.3, { emissive: new THREE.Color('#ff3333'), emissiveIntensity: 1.6 }),
  luzAmarela: () => std('#5e521a', 0, 0.3, { emissive: new THREE.Color('#ffd633'), emissiveIntensity: 1.4 }),
  lenteApagada: () => std('#6b6b6b', 0, 0.25, { transparent: true, opacity: 0.85 }),
  chapaPerfurada: () =>
    std('#b9bec3', 0.6, 0.45, {
      alphaMap: texRep('chapaPerfurada', 4, 4),
      alphaTest: 0.5,
      alphaToCoverage: true,
      side: THREE.DoubleSide,
    }),
  telaArame: () =>
    std('#8e959c', 0.7, 0.45, {
      alphaMap: texRep('telaArame', 6, 6),
      alphaTest: 0.5,
      alphaToCoverage: true,
      side: THREE.DoubleSide,
    }),
  correia: () => std('#ffffff', 0.0, 0.85, { map: texRep('correia', 1, 6) }),
  corrente: () => std('#ffffff', 0.7, 0.4, { map: texRep('corrente', 8, 1), alphaTest: 0.5, transparent: false, side: THREE.DoubleSide }),
  rosca: () => std('#ffffff', 0.8, 0.35, { map: texRep('rosca', 1, 4) }),
  zebrado: () => std('#ffffff', 0.1, 0.6, { map: texRep('zebrado', 2, 1) }),
};

export function mat(nome) {
  if (!cache.has(nome)) {
    const receita = RECEITAS[nome];
    if (!receita) throw new Error(`Material desconhecido: ${nome}`);
    const m = receita();
    m.name = nome;
    cache.set(nome, m);
  }
  return cache.get(nome);
}

/** Material de cor livre (cache por cor/parâmetros). */
export function matCor(cor, { metal = 0.15, rug = 0.55, emissivo = null, intensidade = 1 } = {}) {
  const chave = `cor:${cor}:${metal}:${rug}:${emissivo}:${intensidade}`;
  if (!cache.has(chave)) {
    const m = std(cor, metal, rug);
    if (emissivo) {
      m.emissive = new THREE.Color(emissivo);
      m.emissiveIntensity = intensidade;
    }
    m.name = chave;
    cache.set(chave, m);
  }
  return cache.get(chave);
}

/** Material com textura de canvas (placas, telas, adesivos). */
export function matTextura(textura, { metal = 0.05, rug = 0.5, transparente = false, lados = THREE.FrontSide, emissivo = 0 } = {}) {
  const m = new THREE.MeshStandardMaterial({
    map: textura,
    metalness: metal,
    roughness: rug,
    transparent: transparente,
    alphaTest: transparente ? 0.02 : 0,
    side: lados,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  if (emissivo > 0) {
    m.emissive = new THREE.Color('#ffffff');
    m.emissiveMap = textura;
    m.emissiveIntensity = emissivo;
  }
  return m;
}

export function resetMateriaisCache() {
  for (const m of cache.values()) m.dispose();
  cache.clear();
}

export const NOMES_MATERIAIS = Object.keys(RECEITAS);
