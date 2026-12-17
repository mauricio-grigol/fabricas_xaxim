/* =====================================================================
   LINHAS DE EXTRUSÃO DE RÁFIA dentro das fábricas
   ---------------------------------------------------------------------
   O modelo da linha vem do projeto "linha-extrusao-rafia-3d" (pasta
   src/linha/3d e src/linha/dados.js, sem alterações). Ele é montado em
   centímetros, UMA vez, como "linha modelo" (fora da cena).

   Cada peça da linha modelo vira um InstancedMesh com uma instância por
   linha na fábrica. Assim 8 linhas custam quase o mesmo que 1 em chamadas
   de desenho. As animações (rolos, fitas, água, bobinas) rodam na linha
   modelo e são copiadas para todas as instâncias a cada quadro.
   ===================================================================== */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ROLOS, roloPorId, LINHA, BOBINADEIRA } from './3d/layout.js';
import { VELOCIDADES, ESCALA_TEMPO } from './dados.js';
import { mat, matCor, matTextura, resetMateriaisCache } from './3d/materiais.js';
import { tex, texRep, resetTexturasCache } from './3d/texturas.js';
import * as pecas from './3d/pecas.js';
import extrusora from './3d/estacoes/extrusora.js';
import tanqueTorre from './3d/estacoes/tanque_torre.js';
import fatiadorGodet1 from './3d/estacoes/fatiador_godet1.js';
import estufa from './3d/estacoes/estufa.js';
import godets from './3d/estacoes/godets.js';
import bobinadeira from './3d/estacoes/bobinadeira.js';
import dutosCenario from './3d/estacoes/dutos_cenario.js';
import trajeto from './3d/trajeto.js';

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

export const ESTACOES = [
  ['extrusora', 'Extrusora', extrusora],
  ['tanque_torre', 'Tanque de água e torre de puxamento', tanqueTorre],
  ['fatiador_godet1', 'Fatiador e godet 1', fatiadorGodet1],
  ['estufa', 'Estufa', estufa],
  ['godets', 'Godets 2 e 3', godets],
  ['bobinadeira', 'Bobinadeira', bobinadeira],
  ['dutos_cenario', 'Duto de aspiração e cenário', dutosCenario],
];

/** Comprimento total da linha, da ponta do motor ao fim da bobinadeira (metros). */
export const COMPRIMENTO_LINHA = BOBINADEIRA.x1 / 100;
export const LARGURA_LINHA = LINHA.larguraTotal / 100;

/* Junta meshes estáticos do mesmo material (copiado do Visualizador do projeto da linha). */
function otimizarEstaticos(grupo) {
  grupo.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(grupo.matrixWorld).invert();
  const porMaterial = new Map();
  const remover = [];
  const visitar = (obj) => {
    if (obj !== grupo && (obj.userData.animado || obj.userData.naoFundir)) return;
    if (obj.isMesh && !obj.isInstancedMesh && !obj.isSkinnedMesh && !Array.isArray(obj.material) && obj.visible) {
      const chave = `${obj.material.uuid}|${obj.castShadow ? 1 : 0}${obj.receiveShadow ? 1 : 0}`;
      if (!porMaterial.has(chave)) porMaterial.set(chave, { material: obj.material, cast: obj.castShadow, rec: obj.receiveShadow, geos: [] });
      const g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
      for (const nome of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(nome)) g.deleteAttribute(nome);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.clearGroups();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, obj.matrixWorld));
      porMaterial.get(chave).geos.push(g);
      remover.push(obj);
    }
    for (const filho of [...obj.children]) visitar(filho);
  };
  visitar(grupo);
  for (const { material, cast, rec, geos } of porMaterial.values()) {
    if (geos.length < 2) {
      const idx = remover.findIndex((o) => o.material === material && o.castShadow === cast && o.receiveShadow === rec);
      if (idx >= 0) remover.splice(idx, 1);
      geos[0]?.dispose();
      continue;
    }
    const geo = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!geo) continue;
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = rec;
    grupo.add(mesh);
  }
  for (const o of remover) {
    const pai = o.parent;
    if (!pai) continue;
    for (const filho of [...o.children]) pai.attach(filho);
    pai.remove(o);
  }
}

let modeloPromise = null;
let modeloEpoch = 0;

/** Monta (uma vez) a linha modelo em centímetros. */
export function criarModeloLinha(renderer, aoProgresso = () => {}) {
  if (modeloPromise) return modeloPromise;
  const myEpoch = modeloEpoch;
  const abortado = () => myEpoch !== modeloEpoch;
  modeloPromise = (async () => {
    const root = new THREE.Group();
    root.name = 'linha-modelo';
    const animacoes = [];
    const rolos = [];
    const ctx = {
      THREE, pecas, mat, matCor, matTextura, tex, texRep,
      qualidade: 'alta',
      animar: (fn) => animacoes.push(fn),
      velocidade: (secao) => (((VELOCIDADES[secao] ?? 0) * 100) / 60) * ESCALA_TEMPO,
      registrarRolo(obj, def) {
        obj.userData.animado = true;
        let sentido = def.sentido ?? 1;
        if (def.encosta) sentido = -(roloPorId[def.encosta]?.sentido ?? 1);
        rolos.push({ obj, raio: def.r ?? def.raio, secao: def.secao, sentido, eixo: def.eixo || 'z' });
      },
      efeito: () => {},
      ancora: () => {},
      colisao: () => {},
      rolos: ROLOS,
      roloPorId,
    };
    const limparParcial = () => {
      root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
    };
    for (const [id, nome, criar] of ESTACOES) {
      if (abortado()) { limparParcial(); return null; }
      aoProgresso(nome);
      await nextFrame();
      if (abortado()) { limparParcial(); return null; }
      try {
        const g = await criar({ ...ctx, estacao: id });
        if (abortado()) { limparParcial(); return null; }
        if (!g) continue;
        g.name = id;
        root.add(g);
        otimizarEstaticos(g);
      } catch (e) {
        console.error(`[linha] erro na estação ${id}`, e);
      }
    }
    if (abortado()) { limparParcial(); return null; }
    try {
      const g = await trajeto({ ...ctx, estacao: 'trajeto' });
      if (abortado()) { limparParcial(); return null; }
      if (g) root.add(g);
    } catch (e) {
      console.error('[linha] erro no trajeto do material', e);
    }
    if (abortado()) { limparParcial(); return null; }
    // reflexos de "ambiente fechado" para as peças metálicas (o céu não chega dentro do galpão)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRoomRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    const envRoom = envRoomRT.texture;
    pmrem.dispose();
    root.traverse((o) => {
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of mats) {
        if ((m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) && !m.envMap) {
          m.envMap = envRoom;
          m.envMapIntensity = Math.min(m.envMapIntensity ?? 1, 0.7);
          m.needsUpdate = true;
        }
      }
    });
    root.updateMatrixWorld(true);
    let tempo = 0;
    const update = (dt) => {
      tempo += dt;
      for (const r of rolos) {
        const v = (((VELOCIDADES[r.secao] ?? 0) * 100) / 60) * ESCALA_TEMPO;
        const w = (r.sentido * v) / r.raio;
        if (r.eixo === 'x') r.obj.rotation.x += w * dt;
        else r.obj.rotation.z += w * dt;
      }
      for (const fn of animacoes) {
        try {
          fn(dt, tempo);
        } catch (e) {
          console.error('[linha] erro na animação', e);
          animacoes.splice(animacoes.indexOf(fn), 1);
          break;
        }
      }
      root.updateMatrixWorld(true);
    };
    const dispose = () => {
      envRoomRT.dispose();
      root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        for (const m of mats) {
          for (const v of Object.values(m)) if (v && v.isTexture) v.dispose();
          m.dispose();
        }
      });
    };
    return { root, update, dispose };
  })();
  return modeloPromise;
}

/** Limpa o cache compartilhado da linha modelo quando o contexto WebGL e desmontado. */
export function resetModeloLinha() {
  modeloEpoch += 1;
  const pending = modeloPromise;
  modeloPromise = null;
  if (pending) {
    pending.then((m) => m?.dispose?.()).catch(() => {});
  }
  resetMateriaisCache();
  resetTexturasCache();
}

const animadoAcima = (obj, root) => {
  for (let o = obj; o && o !== root.parent; o = o.parent) if (o.userData.animado) return true;
  return false;
};
const visivelAte = (obj, root) => {
  for (let o = obj; o && o !== root.parent; o = o.parent) if (!o.visible) return false;
  return true;
};

/**
 * Coloca N cópias da linha modelo.
 * posicoes: Matrix4[] (metros, coordenadas do three) — origem = ponta do motor, X = fluxo, Z = frente.
 */
export class LinhasExtrusao {
  constructor(modelo, posicoes) {
    this.modelo = modelo;
    this.group = new THREE.Group();
    this.group.name = 'linhas-extrusao';
    const escala = new THREE.Matrix4().makeScale(0.01, 0.01, 0.01);
    this.P = posicoes.map((p) => new THREE.Matrix4().multiplyMatrices(p, escala));
    this.reps = [];
    const { root } = modelo;
    root.updateMatrixWorld(true);
    root.traverse((obj) => {
      if (!obj.isMesh && !obj.isLine && !obj.isPoints) return;
      const dinamico = animadoAcima(obj, root) || obj.isInstancedMesh;
      if (!obj.geometry.boundingSphere) obj.geometry.computeBoundingSphere();
      // peça pequena (raio < 35 cm) ou repetida muitas vezes (bobinas, olhais...) = detalhe
      const raioCm = obj.geometry.boundingSphere.radius * obj.matrixWorld.getMaxScaleOnAxis();
      const detalhe = raioCm < (obj.isInstancedMesh ? 40 : 35);
      if (obj.isInstancedMesh) {
        // cada linha ganha uma cópia que usa o MESMO buffer de instâncias (bobinas, lâminas...)
        const copias = this.P.map(() => {
          const im = new THREE.InstancedMesh(obj.geometry, obj.material, obj.count);
          im.instanceMatrix = obj.instanceMatrix;
          if (obj.instanceColor) im.instanceColor = obj.instanceColor;
          im.matrixAutoUpdate = false;
          im.frustumCulled = false;
          im.castShadow = false;
          im.receiveShadow = true;
          this.group.add(im);
          return im;
        });
        this.reps.push({ src: obj, copias, tipo: 'inst', dinamico, detalhe });
      } else if (obj.isMesh) {
        const im = new THREE.InstancedMesh(obj.geometry, obj.material, this.P.length);
        im.frustumCulled = false;
        im.castShadow = false;
        im.receiveShadow = true;
        im.instanceMatrix.setUsage(dinamico ? THREE.DynamicDrawUsage : THREE.StaticDrawUsage);
        this.group.add(im);
        this.reps.push({ src: obj, im, tipo: 'mesh', dinamico, detalhe });
      } else {
        const copias = this.P.map(() => {
          const c = new obj.constructor(obj.geometry, obj.material);
          c.matrixAutoUpdate = false;
          c.frustumCulled = false;
          this.group.add(c);
          return c;
        });
        this.reps.push({ src: obj, copias, tipo: 'obj', dinamico, detalhe });
      }
    });
    this.group.traverse((o) => {
      o.raycast = () => {};
    });
    this._m = new THREE.Matrix4();
    this._pm = new THREE.Matrix4();
    this._frustum = new THREE.Frustum();
    this._esf = new THREE.Sphere();
    // centro e raio de cada linha (para saber se está no campo de visão)
    const caixa = new THREE.Box3().setFromObject(root);
    const centroCm = caixa.getCenter(new THREE.Vector3());
    this.raio = (caixa.getSize(new THREE.Vector3()).length() / 2) * 0.01;
    this.centros = this.P.map((p) => centroCm.clone().applyMatrix4(p));
    this.distDetalhe = 30; // m: peças pequenas só nas linhas mais perto que isto
    this.sincronizar(true);
  }

  /**
   * Copia as matrizes da linha modelo para as instâncias.
   * Só desenha as linhas que estão no campo de visão; peças pequenas só nas linhas próximas.
   */
  sincronizar(tudo = false, camera = null) {
    const { root } = this.modelo;
    const m = this._m;
    const n = this.P.length;
    let ordem = this._todas || (this._todas = [...Array(n).keys()]);
    let perto = n;
    if (camera) {
      this._frustum.setFromProjectionMatrix(this._pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const lista = this.centros
        .map((c, i) => ({ i, d: camera.position.distanceTo(c), vis: this._frustum.intersectsSphere(this._esf.set(c, this.raio)) }))
        .filter((x) => x.vis)
        .sort((a, b) => a.d - b.d);
      ordem = lista.map((x) => x.i);
      perto = lista.filter((x) => x.d < this.distDetalhe).length;
    }
    const chave = `${ordem.join(',')}|${perto}`;
    const mudou = chave !== this._chave;
    this._chave = chave;
    for (const r of this.reps) {
      if (!tudo && !mudou && !r.dinamico) continue;
      const vis = visivelAte(r.src, root);
      const qtd = r.detalhe ? Math.min(perto, ordem.length) : ordem.length;
      if (r.tipo === 'mesh') {
        r.im.visible = vis && qtd > 0;
        if (!r.im.visible) continue;
        for (let k = 0; k < qtd; k++) r.im.setMatrixAt(k, m.multiplyMatrices(this.P[ordem[k]], r.src.matrixWorld));
        r.im.count = qtd;
        r.im.instanceMatrix.needsUpdate = true;
      } else {
        const ativos = new Set(ordem.slice(0, qtd));
        r.copias.forEach((c, i) => {
          c.visible = vis && ativos.has(i);
          if (!c.visible) return;
          c.matrix.multiplyMatrices(this.P[i], r.src.matrixWorld);
          c.matrixWorldNeedsUpdate = true;
          if (r.tipo === 'inst') c.count = r.src.count;
        });
      }
    }
  }

  update(dt, camera = null) {
    this.modelo.update(dt);
    this.sincronizar(false, camera);
  }

  get stats() {
    return { pecas: this.reps.length, linhas: this.P.length };
  }
}
