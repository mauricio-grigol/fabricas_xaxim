/* =====================================================================
   CÂMERA DO TOUR
   ---------------------------------------------------------------------
   • Voo suave entre paradas: o alvo anda em linha reta, mas a câmera é
     interpolada em coordenadas esféricas EM VOLTA do alvo (azimute pelo
     menor ângulo, elevação e distância), com um arco para cima. Se algum
     ponto do caminho entrar nas caixas da máquina (com folga), o arco
     cresce até o caminho ficar livre — a câmera dá a volta, não atravessa.
   • Enquadramento: a distância aumenta quando preciso para a zona caber
     na área livre da tela (o cartão ocupa a direita ou a parte de baixo;
     o centro de projeção é deslocado em Visualizador.definirAreaOcupada).
   ===================================================================== */
import * as THREE from 'three';
import { posicaoOrbital } from './Visualizador.js';
import { CAMERA } from '../dados.js';

const rad = THREE.MathUtils.degToRad;
const suave = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);

function paraEsferico(v) {
  const r = Math.max(1e-3, v.length());
  return { r, az: Math.atan2(v.x, v.z), el: Math.asin(THREE.MathUtils.clamp(v.y / r, -1, 1)) };
}

function deEsferico(r, az, el) {
  return new THREE.Vector3(r * Math.sin(az) * Math.cos(el), r * Math.sin(el), r * Math.cos(az) * Math.cos(el));
}

function menorAngulo(de, para) {
  let d = para - de;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class CameraTour {
  constructor(viz) {
    this.viz = viz;
    this.voo = null;
    this.ultimoDestino = null;
  }

  get camera() {
    return this.viz.camera;
  }

  get emVoo() {
    return !!this.voo;
  }

  /** Distância mínima para uma esfera de raio `raio` caber na área livre. */
  distanciaParaCaber(raio) {
    const w = this.viz.largura || 1;
    const h = this.viz.altura || 1;
    const o = this.viz.areaOcupada || {};
    const wl = Math.max(120, w - (o.direita || 0) - (o.esquerda || 0));
    const hl = Math.max(120, h - (o.base || 0) - (o.topo || 0));
    const tanV = Math.tan(rad(this.camera.fov) / 2);
    const tanLivre = Math.min(tanV * (hl / h), tanV * (wl / h));
    return (raio / tanLivre) * 1.06;
  }

  /**
   * Distância mínima para que todos os `pontos` apareçam dentro da área
   * livre, vistos de (az, el) olhando para `alvo` (projeção exata dos cantos).
   */
  distanciaParaPontos(pontos, alvo, az, el, folga = 1.08) {
    const w = this.viz.largura || 1;
    const h = this.viz.altura || 1;
    const o = this.viz.areaOcupada || {};
    const wl = Math.max(120, w - (o.direita || 0) - (o.esquerda || 0));
    const hl = Math.max(120, h - (o.base || 0) - (o.topo || 0));
    const tanV = Math.tan(rad(this.camera.fov) / 2);
    const tanH = (tanV * wl) / h / folga;
    const tanVl = (tanV * hl) / h / folga;
    const tras = deEsferico(1, rad(az), rad(el)); // do alvo para a câmera
    const frente = tras.clone().negate();
    const direita = new THREE.Vector3().crossVectors(frente, new THREE.Vector3(0, 1, 0)).normalize();
    const cima = new THREE.Vector3().crossVectors(direita, frente).normalize();
    let d = 0;
    const v = new THREE.Vector3();
    for (const p of pontos) {
      v.copy(p).sub(alvo);
      const x = Math.abs(v.dot(direita));
      const y = Math.abs(v.dot(cima));
      const z = v.dot(tras); // positivo = mais perto da câmera
      d = Math.max(d, z + x / tanH, z + y / tanVl);
    }
    return d;
  }

  /** Calcula o destino final (alvo, posição) de uma especificação. */
  destino({ alvo, az, el, dist, raio = 0, pontos = null }) {
    const a = alvo.isVector3 ? alvo.clone() : new THREE.Vector3(...alvo);
    let minimo = 0;
    if (pontos?.length) minimo = this.distanciaParaPontos(pontos, a, az, el);
    else if (raio) minimo = this.distanciaParaCaber(raio);
    const d = Math.max(dist, minimo);
    return { alvo: a, az, el, dist: d, pos: posicaoOrbital(a, az, el, d) };
  }

  /** Voa até o destino. Retorna Promise resolvida ao chegar. */
  irPara(spec, { duracao = 2.8, instantaneo = false } = {}) {
    this.ultimoDestino = spec;
    this.viz.usuarioMexeu = false;
    const fim = this.destino(spec);
    if (this.voo) {
      this.voo.resolver?.(false);
      this.voo = null;
    }
    if (instantaneo) {
      this.camera.position.copy(fim.pos);
      this.viz.controles.target.copy(fim.alvo);
      this.camera.lookAt(fim.alvo);
      return Promise.resolve(true);
    }
    const T0 = this.viz.controles.target.clone();
    const P0 = this.camera.position.clone();
    const s0 = paraEsferico(P0.clone().sub(T0));
    const s1 = { r: fim.dist, az: rad(fim.az), el: rad(fim.el) };
    const dAz = menorAngulo(s0.az, s1.az);

    const caixas = this.viz.caixasColisao.map((c) => c.clone().expandByScalar(CAMERA.margemColisao ?? 40));
    let plano = null;
    for (let k = 0; k < 9; k++) {
      const p = { T0, T1: fim.alvo, s0, s1, dAz, elArco: rad(5 + 8 * k), rArco: 0.1 * k };
      plano = p;
      if (!this._colide(p, caixas)) break;
    }
    const percurso = P0.distanceTo(fim.pos) + Math.abs(dAz) * fim.dist * 0.4;
    const dur = THREE.MathUtils.clamp(duracao * (0.55 + percurso / 3200), 1.4, 4.6);
    return new Promise((resolver) => {
      this.voo = { plano, t: 0, dur, resolver };
    });
  }

  _amostra(p, u) {
    const e = suave(u);
    const alvo = new THREE.Vector3().lerpVectors(p.T0, p.T1, e);
    const arco = Math.sin(Math.PI * e);
    const r = Math.exp(Math.log(p.s0.r) * (1 - e) + Math.log(p.s1.r) * e) * (1 + p.rArco * arco);
    const az = p.s0.az + p.dAz * e;
    const el = Math.min(rad(82), p.s0.el + (p.s1.el - p.s0.el) * e + p.elArco * arco);
    const pos = alvo.clone().add(deEsferico(r, az, el));
    if (pos.y < 35) pos.y = 35;
    return { alvo, pos };
  }

  _colide(p, caixas) {
    for (let i = 1; i < 48; i++) {
      const { pos } = this._amostra(p, i / 48);
      for (const c of caixas) if (c.containsPoint(pos)) return true;
    }
    return false;
  }

  atualizar(dt) {
    if (!this.voo) return;
    this.voo.t += dt / this.voo.dur;
    const u = Math.min(1, this.voo.t);
    const { alvo, pos } = this._amostra(this.voo.plano, u);
    this.camera.position.copy(pos);
    this.viz.controles.target.copy(alvo);
    this.camera.lookAt(alvo);
    if (u >= 1) {
      const r = this.voo.resolver;
      this.voo = null;
      r?.(true);
    }
  }

  /** Reaplica o último enquadramento (ex.: tela mudou de tamanho). */
  reenquadrar(instantaneo = true) {
    if (this.ultimoDestino && !this.voo) return this.irPara(this.ultimoDestino, { instantaneo, duracao: 1.2 });
    return Promise.resolve(true);
  }

  cancelar() {
    if (this.voo) {
      this.voo.resolver?.(false);
      this.voo = null;
    }
  }
}
