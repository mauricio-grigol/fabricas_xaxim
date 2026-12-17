/* =====================================================================
   CONTROLADOR DO TOUR DE SEGURANÇA (sem React)
   ---------------------------------------------------------------------
   Paradas: um ponto por item de ORDEM_TOUR + a parada final de
   emergência. No fim, visão geral com todos os pinos; ela recomeça
   sozinha em TOUR.reinicioAutomatico segundos até alguém clicar num
   botão (qualquer ação do usuário desliga o recomeço automático).
   ===================================================================== */
import * as THREE from 'three';
import { PONTOS, ORDEM_TOUR, TOUR, CAMERA, EMERGENCIA } from './dados.js';

function cantos(caixa) {
  const r = [];
  for (const x of [caixa.min.x, caixa.max.x]) for (const y of [caixa.min.y, caixa.max.y]) for (const z of [caixa.min.z, caixa.max.z]) r.push(new THREE.Vector3(x, y, z));
  return r;
}

export class ControladorTour {
  constructor({ viz, camTour, seg }) {
    this.viz = viz;
    this.cam = camTour;
    this.seg = seg;
    const porId = Object.fromEntries(PONTOS.map((p) => [p.id, p]));
    this.paradas = ORDEM_TOUR.filter((id) => porId[id]).map((id, i) => ({ tipo: 'ponto', id, numero: i + 1, ponto: porId[id] }));
    this.paradas.push({ tipo: 'emergencia', id: 'emergencia', numero: this.paradas.length + 1 });
    this.estado = {
      modo: 'inicio', // inicio | tour | emergencia | visaoGeral
      indice: -1,
      pausado: false,
      autoReinicio: true,
      jaRodou: false,
      progresso: 0,
      contagem: TOUR.reinicioAutomatico,
      emVoo: false,
      total: this.paradas.length,
    };
    this.ouvintes = new Set();
    this.efeitoAtivo = null;
    this._acumUI = 0;
    this._seq = 0;
  }

  assinar(fn) {
    this.ouvintes.add(fn);
    fn(this.estado);
    return () => this.ouvintes.delete(fn);
  }

  _emitir() {
    this.estado = { ...this.estado };
    for (const fn of this.ouvintes) fn(this.estado);
  }

  _mudar(parcial) {
    Object.assign(this.estado, parcial);
    this._emitir();
  }

  get paradaAtual() {
    return this.paradas[this.estado.indice] || null;
  }

  _especCamera(p) {
    if (p.tipo === 'ponto') {
      const esf = this.seg.esfera(p.id);
      const c = p.ponto.camera;
      const alvo = p.ponto.alvo ? new THREE.Vector3(...p.ponto.alvo) : esf.centro;
      return { alvo, az: c.az, el: c.el, dist: c.dist, pontos: esf.pontos };
    }
    const e = EMERGENCIA.camera;
    const pontos = EMERGENCIA.possiveis.map((m) => new THREE.Vector3(...m.pos));
    const caixa = this._caixaMaquina();
    if (caixa) pontos.push(...cantos(caixa));
    return { alvo: new THREE.Vector3(...e.alvo), az: e.az, el: e.el, dist: e.dist, pontos };
  }

  _caixaMaquina() {
    if (!this._caixa) {
      const c = new THREE.Box3();
      for (const b of this.viz.caixasColisao) c.union(b);
      this._caixa = c.isEmpty() ? null : c;
    }
    return this._caixa;
  }

  _efeito(nome) {
    if (this.efeitoAtivo && this.efeitoAtivo !== nome) this.viz.ativarEfeito(this.efeitoAtivo, false);
    if (nome && this.efeitoAtivo !== nome) this.viz.ativarEfeito(nome, true);
    this.efeitoAtivo = nome || null;
  }

  /* ------------------------------ navegação ------------------------------ */

  async irParaParada(i, { instantaneo = false } = {}) {
    const p = this.paradas[i];
    if (!p) return;
    const seq = ++this._seq;
    this._mudar({ modo: p.tipo === 'emergencia' ? 'emergencia' : 'tour', indice: i, progresso: 0, emVoo: !instantaneo, jaRodou: true });
    if (p.tipo === 'ponto') this.seg.mostrarPonto(p.id);
    else this.seg.mostrarEmergencia();
    this._efeito(p.tipo === 'ponto' ? p.ponto.efeito : null);
    this.viz.controles.enabled = false;
    const chegou = await this.cam.irPara(this._especCamera(p), { duracao: TOUR.tempoTransicao, instantaneo });
    if (!chegou || seq !== this._seq) return;
    this._mudar({ emVoo: false });
    this.viz.controles.enabled = true;
  }

  async visaoGeral({ instantaneo = false } = {}) {
    const seq = ++this._seq;
    this._efeito(null);
    this._mudar({ modo: 'visaoGeral', indice: -1, progresso: 0, contagem: TOUR.reinicioAutomatico, emVoo: !instantaneo });
    this.seg.mostrarTodos();
    this.viz.controles.enabled = false;
    const retrato = (this.viz.altura || 1) > (this.viz.largura || 1) * 1.1;
    const v = retrato && CAMERA.visaoGeralRetrato ? CAMERA.visaoGeralRetrato : CAMERA.visaoGeral;
    const caixa = this._caixaMaquina();
    const pontos = caixa ? cantos(caixa) : null;
    const ok = await this.cam.irPara(
      { alvo: new THREE.Vector3(...v.alvo), az: v.az, el: v.el, dist: v.dist, raio: 1350, pontos },
      { duracao: TOUR.tempoTransicao, instantaneo },
    );
    if (!ok || seq !== this._seq) return;
    this._mudar({ emVoo: false });
    this.viz.controles.enabled = true;
  }

  proxima() {
    const i = this.estado.indice + 1;
    if (i >= this.paradas.length) return this.visaoGeral();
    return this.irParaParada(i);
  }

  anterior() {
    return this.irParaParada(Math.max(0, this.estado.indice - 1));
  }

  recomecar() {
    this.estado.pausado = false;
    return this.irParaParada(0);
  }

  pausar() {
    this._mudar({ pausado: true });
    if (!this.cam.emVoo) this.viz.controles.enabled = true;
  }

  continuar() {
    this._mudar({ pausado: false });
    if (this.estado.modo === 'visaoGeral' || this.estado.modo === 'inicio') return this.recomecar();
    const i = this.estado.indice;
    const p = this.paradas[i];
    if (!p) return;
    this.viz.controles.enabled = false;
    const seq = ++this._seq;
    this._mudar({ emVoo: true });
    return this.cam.irPara(this._especCamera(p), { duracao: 1.6 }).then((ok) => {
      if (ok && seq === this._seq) {
        this._mudar({ emVoo: false });
        this.viz.controles.enabled = true;
      }
    });
  }

  alternarPausa() {
    return this.estado.pausado ? this.continuar() : this.pausar();
  }

  irParaPonto(id) {
    const i = this.paradas.findIndex((p) => p.id === id);
    if (i < 0) return;
    this.estado.pausado = false;
    return this.irParaParada(i);
  }

  /** Ação vinda de um botão: desliga o recomeço automático. */
  usuario(acao, ...args) {
    this.estado.autoReinicio = false;
    return this[acao](...args);
  }

  /* -------------------------------- quadro -------------------------------- */

  tick(dt) {
    this.cam.atualizar(dt);
    this.seg.atualizar(dt);
    const e = this.estado;
    if (e.emVoo || dt <= 0) return;
    if ((e.modo === 'tour' || e.modo === 'emergencia') && !e.pausado) {
      const p = this.paradas[e.indice];
      const tempo = p?.tipo === 'emergencia' ? TOUR.tempoEmergencia : p?.ponto?.tempo ?? TOUR.tempoParada;
      e.progresso += dt / tempo;
      if (e.progresso >= 1) {
        this.proxima();
        return;
      }
    } else if (e.modo === 'visaoGeral' && e.autoReinicio) {
      e.contagem -= dt;
      if (e.contagem <= 0) {
        this.recomecar();
        return;
      }
    } else return;
    this._acumUI += dt;
    if (this._acumUI > 0.08) {
      this._acumUI = 0;
      this._emitir();
    }
  }

  destruir() {
    this._seq++;
    this._efeito(null);
    this.cam?.cancelar();
    this.ouvintes.clear();
  }
}
