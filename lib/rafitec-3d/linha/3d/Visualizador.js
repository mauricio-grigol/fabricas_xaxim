/* =====================================================================
   VISUALIZADOR — motor 3D do treinamento de segurança (three.js puro)
   ---------------------------------------------------------------------
   • Cena, luzes, ambiente (RoomEnvironment + PMREM), sombras PCF suaves
   • Piso claro com faixas amarelas
   • Carrega as 7 estações de lib/rafitec-3d/linha/3d/estacoes/*.js
   • Carrega o trajeto do material (lib/rafitec-3d/linha/3d/trajeto.js)
   • Laço de animação: rolos girando na velocidade certa (ω = v / r)
   • Adaptado para Next.js 16 (imports estáticos, StrictMode e cleanup GPU)
   ===================================================================== */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CORES, VELOCIDADES, ESCALA_TEMPO, CAMERA } from '../dados.js';
import { ROLOS, roloPorId } from './layout.js';
import { mat, matCor, matTextura, resetMateriaisCache } from './materiais.js';
import { tex, texRep, resetTexturasCache } from './texturas.js';
import * as pecas from './pecas.js';

import extrusora from './estacoes/extrusora.js';
import tanqueTorre from './estacoes/tanque_torre.js';
import fatiadorGodet1 from './estacoes/fatiador_godet1.js';
import estufa from './estacoes/estufa.js';
import godets from './estacoes/godets.js';
import bobinadeira from './estacoes/bobinadeira.js';
import dutosCenario from './estacoes/dutos_cenario.js';
import criarTrajeto from './trajeto.js';

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));

/* Estações na ordem do fluxo */
export const ESTACOES = [
  { id: 'extrusora', nome: 'Extrusora', criar: extrusora },
  { id: 'tanque_torre', nome: 'Tanque de água e torre de puxamento', criar: tanqueTorre },
  { id: 'fatiador_godet1', nome: 'Fatiador e godet 1', criar: fatiadorGodet1 },
  { id: 'estufa', nome: 'Estufa', criar: estufa },
  { id: 'godets', nome: 'Godets 2 e 3', criar: godets },
  { id: 'bobinadeira', nome: 'Bobinadeira', criar: bobinadeira },
  { id: 'dutos_cenario', nome: 'Duto de aspiração e cenário', criar: dutosCenario, semColisao: true },
];

/** Posição da câmera a partir de alvo + azimute/elevação/distância. */
export function posicaoOrbital(alvo, az, el, dist) {
  const a = THREE.MathUtils.degToRad(az);
  const e = THREE.MathUtils.degToRad(el);
  return new THREE.Vector3(
    alvo.x + dist * Math.sin(a) * Math.cos(e),
    alvo.y + dist * Math.sin(e),
    alvo.z + dist * Math.cos(a) * Math.cos(e),
  );
}

export class Visualizador {
  constructor(container, opcoes = {}) {
    this.container = container;
    this.congelado = Boolean(opcoes.congelado);
    this.semFundir = Boolean(opcoes.semFundir);
    const celular = Math.min(window.innerWidth, window.innerHeight) < 600 || /Mobi|Android/i.test(navigator.userAgent);
    this.qualidade = opcoes.qualidade ?? (celular ? 'baixa' : 'alta');

    this.animacoes = [];
    this.rolos = [];
    this.efeitos = {};
    this.ancoras = {};
    this.caixasColisao = [];
    this.grupos = {};
    this.tempo = 0;
    this.ultimo = performance.now();
    this.pronto = false;
    this.destruido = false;
    this.ouvintes = new Set();
    this._intervaloSombra = 0;
    this._frames = 0;
    this._raf = 0;
    this._ro = null;
    this._envRT = null;
    this._pisoDisposables = [];

    this._criarRenderizador();
    this._criarCena();
  }

  /* --------------------------- inicialização --------------------------- */

  _criarRenderizador() {
    const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.qualidade === 'alta' ? 2 : 1.5));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    r.shadowMap.needsUpdate = true;
    r.domElement.className = 'cena3d';
    this.container.appendChild(r.domElement);
    this.renderer = r;
  }

  _criarCena() {
    const cena = new THREE.Scene();
    cena.background = new THREE.Color(CORES.fundo);
    cena.fog = new THREE.Fog(CORES.fundo, 4500, 9000);
    this.cena = cena;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const amb = new RoomEnvironment();
    this._envRT = pmrem.fromScene(amb, 0.04);
    cena.environment = this._envRT.texture;
    cena.environmentIntensity = 0.6;
    amb.dispose?.();
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight('#ffffff', '#b9bdc2', 0.3);
    cena.add(hemi);

    const sol = new THREE.DirectionalLight('#fffaf2', 2.6);
    sol.position.set(900, 2200, 1500);
    sol.target.position.set(1300, 0, 0);
    sol.castShadow = true;
    const tam = this.qualidade === 'alta' ? 4096 : 2048;
    sol.shadow.mapSize.set(tam, tam);
    const sc = sol.shadow.camera;
    sc.left = -1650;
    sc.right = 1650;
    sc.top = 900;
    sc.bottom = -900;
    sc.near = 100;
    sc.far = 5000;
    sol.shadow.bias = -0.0004;
    sol.shadow.normalBias = 1.2;
    sol.shadow.radius = 4;
    cena.add(sol, sol.target);
    this.sol = sol;

    const fill = new THREE.DirectionalLight('#eef3ff', 0.45);
    fill.position.set(-800, 900, -1400);
    cena.add(fill);

    this.camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 5, 30000);
    this.camera.position.set(-300, 900, 2400);

    this.controles = new OrbitControls(this.camera, this.renderer.domElement);
    this.controles.enableDamping = true;
    this.controles.dampingFactor = 0.08;
    this.controles.maxPolarAngle = THREE.MathUtils.degToRad(88);
    this.controles.minDistance = 80;
    this.controles.maxDistance = 6000;
    this.controles.target.set(1300, 90, 0);
    this.controles.enabled = false;
    this.usuarioMexeu = false;
    this.controles.addEventListener('start', () => {
      this.usuarioMexeu = true;
    });

    this.grupoMaquina = new THREE.Group();
    this.grupoMaquina.name = 'maquina';
    cena.add(this.grupoMaquina);

    this._criarPiso();
  }

  _criarPiso() {
    const larg = 9000;
    const prof = 5000;
    const geo = new THREE.PlaneGeometry(larg, prof);
    geo.rotateX(-Math.PI / 2);
    const pisoTex = texRep('piso', larg / 400, prof / 400);
    const pisoMat = new THREE.MeshStandardMaterial({ map: pisoTex, roughness: 0.82, metalness: 0.0 });
    const piso = new THREE.Mesh(geo, pisoMat);
    piso.position.set(1300, 0, 0);
    piso.receiveShadow = true;
    piso.name = 'piso';
    this.cena.add(piso);
    this._pisoDisposables.push(geo, pisoTex, pisoMat);

    // faixas amarelas: contorno da área da máquina e corredor da frente
    const faixas = new THREE.Group();
    faixas.name = 'faixasPiso';
    const w = 10;
    const x0 = -90;
    const x1 = 2700;
    const zF = 205;
    const zT = -250;
    const add = (xa, za, xb, zb) => {
      const comp = Math.hypot(xb - xa, zb - za);
      const g = new THREE.PlaneGeometry(w, comp);
      g.rotateX(-Math.PI / 2);
      const t = texRep('faixa', 1, comp / 120);
      const matF = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 });
      const m = new THREE.Mesh(g, matF);
      m.position.set((xa + xb) / 2, 0.15, (za + zb) / 2);
      m.rotation.y = Math.atan2(xb - xa, zb - za);
      m.receiveShadow = true;
      faixas.add(m);
      this._pisoDisposables.push(g, t, matF);
    };
    add(x0, zF, x1, zF);
    add(x0, zT, x1, zT);
    add(x0, zT, x0, zF);
    add(x1, zT, x1, zF);
    // corredor de pedestres na frente (segunda linha)
    add(x0 - 200, zF + 150, x1 + 200, zF + 150);
    // zebrado nas pontas do corredor
    for (const x of [x0 - 60, x1 + 60]) {
      const g = new THREE.PlaneGeometry(120, 40);
      g.rotateX(-Math.PI / 2);
      const t = texRep('zebrado', 3, 1);
      const matZ = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 });
      const m = new THREE.Mesh(g, matZ);
      m.position.set(x, 0.16, zF + 75);
      m.rotation.y = Math.PI / 2;
      m.receiveShadow = true;
      faixas.add(m);
      this._pisoDisposables.push(g, t, matZ);
    }
    this.cena.add(faixas);
  }

  /* ------------------------------- carga ------------------------------- */

  /** Contexto entregue às estações. */
  _ctx(estacaoId) {
    return {
      THREE,
      cena: this.cena,
      pecas,
      mat,
      matCor,
      matTextura,
      tex,
      texRep,
      qualidade: this.qualidade,
      estacao: estacaoId,
      /** Registra função chamada a cada quadro: fn(dt, t) — dt e t em segundos. */
      animar: (fn) => {
        this.animacoes.push(fn);
      },
      /** Velocidade de um trecho (cm/s no tempo da animação). */
      velocidade: (secao) => ((VELOCIDADES[secao] ?? 0) * 100) / 60 * ESCALA_TEMPO,
      /**
       * Registra um rolo para girar: obj.rotation.z += sentido · v/r · dt.
       * def: item de ROLOS (layout.js) ou { r, secao, sentido }.
       */
      registrarRolo: (obj, def) => {
        obj.userData.animado = true;
        let sentido = def.sentido ?? 1;
        if (def.encosta) sentido = -(roloPorId[def.encosta]?.sentido ?? 1);
        this.rolos.push({ obj, raio: def.r ?? def.raio, secao: def.secao, sentido, eixo: def.eixo || 'z' });
      },
      /** Efeito acionado pelo tour: fn(ativo:boolean). */
      efeito: (nome, fn) => {
        this.efeitos[nome] = fn;
      },
      /** Guarda uma posição nomeada (Vector3 em coordenadas do mundo). */
      ancora: (nome, pos) => {
        this.ancoras[nome] = pos.clone ? pos.clone() : new THREE.Vector3(...pos);
      },
      /** Caixa extra de colisão para a câmera (Box3 em coordenadas do mundo). */
      colisao: (caixa) => {
        this.caixasColisao.push(caixa);
      },
      rolos: ROLOS,
      roloPorId,
    };
  }

  async carregar(aoProgresso) {
    let i = 0;
    for (const est of ESTACOES) {
      if (this.destruido) return;
      i++;
      aoProgresso?.(i / (ESTACOES.length + 1), est.nome);
      await nextFrame();
      if (this.destruido) return;
      try {
        const grupo = await est.criar(this._ctx(est.id));
        if (this.destruido) return;
        if (!grupo) continue;
        grupo.name = grupo.name || est.id;
        this.grupoMaquina.add(grupo);
        this.grupos[est.id] = grupo;
        grupo.updateMatrixWorld(true);
        if (!this.semFundir) otimizarEstaticos(grupo);
        if (!est.semColisao) {
          const caixa = new THREE.Box3().setFromObject(grupo);
          if (!caixa.isEmpty()) this.caixasColisao.push(caixa);
        }
      } catch (erro) {
        console.error(`[3D] erro ao montar a estação ${est.id}:`, erro);
      }
    }

    if (this.destruido) return;
    aoProgresso?.(ESTACOES.length / (ESTACOES.length + 1), 'Trajeto do filme e fitas');
    await nextFrame();
    if (this.destruido) return;
    try {
      const ctx = this._ctx('trajeto');
      ctx.isolado = false;
      const grupo = await criarTrajeto(ctx);
      if (this.destruido) return;
      if (grupo) {
        grupo.name = 'trajeto';
        this.grupoMaquina.add(grupo);
        this.grupos.trajeto = grupo;
      }
    } catch (erro) {
      console.error('[3D] erro ao montar o trajeto:', erro);
    }

    if (this.destruido) return;
    aoProgresso?.(1, 'Pronto');

    this.renderer.shadowMap.needsUpdate = true;
    this.pronto = true;
    this._emitir('pronto');
  }

  /* ------------------------------ câmera ------------------------------ */

  /** Posiciona a câmera na hora. */
  posicionarCamera({ alvo, az, el, dist }) {
    const a = alvo.isVector3 ? alvo : new THREE.Vector3(...alvo);
    this.camera.position.copy(posicaoOrbital(a, az, el, dist));
    this.controles.target.copy(a);
    this.camera.lookAt(a);
  }

  /** Caixa envolvente de um grupo/estação (ou da máquina toda). */
  caixaDe(id) {
    const obj = id ? this.grupos[id] : this.grupoMaquina;
    return obj ? new THREE.Box3().setFromObject(obj) : null;
  }

  /**
   * Área ocupada por painéis da interface (px). A cena desloca o centro
   * de projeção para o meio da área livre.
   */
  definirAreaOcupada({ direita = 0, base = 0, esquerda = 0, topo = 0 } = {}) {
    this.areaOcupada = { direita, base, esquerda, topo };
    this._ajustarAspecto();
  }

  _ajustarAspecto() {
    if (this.destruido || !this.container) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    const o = this.areaOcupada;
    if (o && (o.direita || o.base || o.esquerda || o.topo)) {
      const dx = (o.direita - o.esquerda) / 2;
      const dy = (o.base - o.topo) / 2;
      this.camera.setViewOffset(w, h, dx, dy, w, h);
    } else {
      this.camera.clearViewOffset();
    }
    this.camera.updateProjectionMatrix();
    this.largura = w;
    this.altura = h;
  }

  /* ------------------------------- laço ------------------------------- */

  iniciar() {
    if (this.destruido) return;
    this._ajustarAspecto();
    this._ro = new ResizeObserver(() => this._ajustarAspecto());
    this._ro.observe(this.container);
    const laco = (agora) => {
      if (this.destruido) return;
      this._raf = requestAnimationFrame(laco);
      const dt = Math.min(0.05, Math.max(0, (agora - this.ultimo) / 1000));
      this.ultimo = agora;
      this.passo(this.congelado ? 0 : dt);
    };
    this._raf = requestAnimationFrame(laco);
  }

  passo(dt) {
    if (this.destruido) return;
    this.tempo += dt;
    if (dt > 0) {
      for (const r of this.rolos) {
        const v = ((VELOCIDADES[r.secao] ?? 0) * 100) / 60 * ESCALA_TEMPO;
        const w = (r.sentido * v) / r.raio;
        if (r.eixo === 'x') r.obj.rotation.x += w * dt;
        else r.obj.rotation.z += w * dt;
      }
      for (const fn of this.animacoes) {
        try {
          fn(dt, this.tempo);
        } catch (erro) {
          console.error('[3D] erro na animação:', erro);
          this.animacoes.splice(this.animacoes.indexOf(fn), 1);
          break;
        }
      }
      this._intervaloSombra += dt;
      if (this._intervaloSombra > 0.12) {
        this._intervaloSombra = 0;
        this.renderer.shadowMap.needsUpdate = true;
      }
    }
    this._emitir('quadro', dt);
    if (this.controles.enabled) this.controles.update();
    this.renderer.render(this.cena, this.camera);
    this._frames++;
  }

  /** Liga/desliga um efeito registrado por uma estação. */
  ativarEfeito(nome, ativo) {
    const fn = this.efeitos[nome];
    if (fn) {
      try {
        fn(ativo);
      } catch (e) {
        console.error(e);
      }
    }
  }

  /* ------------------------------ eventos ------------------------------ */

  on(fn) {
    this.ouvintes.add(fn);
    return () => this.ouvintes.delete(fn);
  }

  _emitir(tipo, dado) {
    for (const fn of this.ouvintes) fn(tipo, dado);
  }

  destruir() {
    if (this.destruido) return;
    this.destruido = true;
    cancelAnimationFrame(this._raf);
    this._ro?.disconnect();
    this._ro = null;
    this.ouvintes.clear();
    this.controles?.dispose();

    // Libera geometrias e recursos locais da cena
    this.grupoMaquina?.traverse((obj) => {
      if (obj.geometry && typeof obj.geometry.dispose === 'function') {
        obj.geometry.dispose();
      }
    });
    for (const item of this._pisoDisposables) {
      item?.dispose?.();
    }
    this._pisoDisposables.length = 0;

    if (this._envRT) {
      this._envRT.dispose();
      this._envRT = null;
    }

    resetMateriaisCache();
    resetTexturasCache();

    this.renderer?.dispose();
    this.renderer?.forceContextLoss?.();
    this.renderer?.domElement?.remove();
  }
}

/* =====================================================================
   Junta meshes estáticos do mesmo material (menos chamadas de desenho).
   Ignora subárvores com userData.animado ou userData.naoFundir, e
   objetos que não são Mesh comuns.
   ===================================================================== */
export function otimizarEstaticos(grupo) {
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
      for (const nome of Object.keys(g.attributes)) {
        if (!['position', 'normal', 'uv'].includes(nome)) g.deleteAttribute(nome);
      }
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.clearGroups();
      const m = new THREE.Matrix4().multiplyMatrices(inv, obj.matrixWorld);
      g.applyMatrix4(m);
      porMaterial.get(chave).geos.push(g);
      remover.push(obj);
    }
    for (const filho of [...obj.children]) visitar(filho);
  };
  visitar(grupo);
  let juntados = 0;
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
    mesh.name = `fundido:${material.name || material.uuid.slice(0, 6)}`;
    grupo.add(mesh);
    juntados++;
  }
  for (const o of remover) {
    const pai = o.parent;
    if (!pai) continue;
    for (const filho of [...o.children]) pai.attach(filho);
    pai.remove(o);
  }
  return juntados;
}
