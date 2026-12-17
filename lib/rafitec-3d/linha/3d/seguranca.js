/* =====================================================================
   CAMADA DE SEGURANÇA — zonas de risco, pictogramas e pinos numerados
   ---------------------------------------------------------------------
   • Zona: caixa translúcida com listras diagonais que correm e pulsam,
     borda grossa (vermelho = alto, laranja = médio).
   • Pictograma de advertência e pino numerado (tamanho fixo na tela).
   • Marcadores "?" dos painéis que podem ter botão de emergência.
   Os dados vêm de PONTOS / ORDEM_TOUR / EMERGENCIA (dados.js).
   ===================================================================== */
import * as THREE from 'three';
import { PONTOS, ORDEM_TOUR, CORES, EMERGENCIA } from '../dados.js';
import { tex } from './texturas.js';

const VERT = /* glsl */ `
  varying vec3 vMundo;
  void main() {
    vec4 m = modelMatrix * vec4(position, 1.0);
    vMundo = m.xyz;
    gl_Position = projectionMatrix * viewMatrix * m;
  }
`;
const FRAG = /* glsl */ `
  uniform vec3 cor;
  uniform float tempo;
  uniform float intensidade;
  varying vec3 vMundo;
  void main() {
    float s = fract((vMundo.x + vMundo.y - vMundo.z) / 26.0 - tempo * 0.35);
    float faixa = smoothstep(0.46, 0.5, s) - smoothstep(0.96, 1.0, s);
    float pulso = 0.72 + 0.28 * sin(tempo * 4.2);
    float a = mix(0.07, 0.40, faixa) * pulso * intensidade;
    gl_FragColor = vec4(cor, a);
  }
`;

function criarBorda(tam, cor) {
  // 12 arestas como barras finas (linhas de 1 px somem de longe)
  const [sx, sy, sz] = tam;
  const r = Math.max(1.0, Math.min(2.2, Math.max(sx, sy, sz) / 160));
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.95, depthWrite: false });
  const matX = new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.28, depthTest: false, depthWrite: false });
  const hx = sx / 2;
  const hy = sy / 2;
  const hz = sz / 2;
  const arestas = [];
  for (const y of [-hy, hy]) for (const z of [-hz, hz]) arestas.push([[-hx, y, z], [hx, y, z]]);
  for (const x of [-hx, hx]) for (const z of [-hz, hz]) arestas.push([[x, -hy, z], [x, hy, z]]);
  for (const x of [-hx, hx]) for (const y of [-hy, hy]) arestas.push([[x, y, -hz], [x, y, hz]]);
  const eixoY = new THREE.Vector3(0, 1, 0);
  for (const [a, b] of arestas) {
    const pa = new THREE.Vector3(...a);
    const pb = new THREE.Vector3(...b);
    const dir = pb.clone().sub(pa);
    const geo = new THREE.CylinderGeometry(r, r, dir.length() + r * 2, 8, 1);
    for (const m of [mat, matX]) {
      const barra = new THREE.Mesh(geo, m);
      barra.position.copy(pa).addScaledVector(dir, 0.5);
      barra.quaternion.setFromUnitVectors(eixoY, dir.clone().normalize());
      barra.renderOrder = m === matX ? 21 : 20;
      g.add(barra);
    }
  }
  g.userData.materiais = [mat, matX];
  return g;
}

function spriteTela(textura, pxAltura, aspecto = 1) {
  const m = new THREE.SpriteMaterial({ map: textura, sizeAttenuation: false, depthTest: false, depthWrite: false, transparent: true });
  const s = new THREE.Sprite(m);
  s.userData.px = pxAltura;
  s.userData.aspecto = aspecto;
  s.renderOrder = 30;
  return s;
}

export class CamadaSeguranca {
  constructor(viz) {
    this.viz = viz;
    this.grupo = new THREE.Group();
    this.grupo.name = 'seguranca';
    viz.cena.add(this.grupo);
    this.itens = new Map();
    this.tempo = 0;
    this.ativo = null;
    this.sprites = [];
    this.alvosClique = [];
    this._texEmergencia = null;

    const porId = Object.fromEntries(PONTOS.map((p) => [p.id, p]));
    ORDEM_TOUR.forEach((id, i) => {
      const ponto = porId[id];
      if (!ponto) {
        console.warn(`[segurança] ponto "${id}" está em ORDEM_TOUR mas não existe em PONTOS`);
        return;
      }
      this.itens.set(id, this._criarItem(ponto, i + 1));
    });
    this._criarMarcadoresEmergencia();
    this.esconderTudo();
  }

  _criarItem(ponto, numero) {
    const corHex = ponto.nivel === 'alto' ? CORES.risco.alto : CORES.risco.medio;
    const cor = new THREE.Color(corHex);
    const [cx, cy, cz] = ponto.zona.centro;
    const tam = ponto.zona.tamanho;

    const zona = new THREE.Group();
    zona.position.set(cx, cy, cz);
    const uniforms = { cor: { value: cor }, tempo: { value: 0 }, intensidade: { value: 1 } };
    const matZona = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const caixa = new THREE.Mesh(new THREE.BoxGeometry(...tam), matZona);
    caixa.renderOrder = 19;
    zona.add(caixa);
    const borda = criarBorda(tam, cor);
    zona.add(borda);
    this.grupo.add(zona);

    // haste do pino: do topo da zona até o pino
    const [px, py, pz] = ponto.pino;
    const topo = new THREE.Vector3(px, cy + tam[1] / 2, pz);
    const ponta = new THREE.Vector3(px, py, pz);
    const haste = new THREE.Group();
    const dir = ponta.clone().sub(topo);
    const compHaste = Math.max(1, dir.length());
    const matHaste = new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.9, depthWrite: false });
    const cil = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, compHaste, 8), matHaste);
    cil.position.copy(topo).addScaledVector(dir, 0.5);
    cil.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    haste.add(cil);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(4, 10, 16), matHaste);
    cone.rotation.x = Math.PI;
    cone.position.copy(topo).add(new THREE.Vector3(0, 5, 0));
    haste.add(cone);
    this.grupo.add(haste);

    const numeroSpr = spriteTela(tex('pino', numero, corHex), 38);
    numeroSpr.position.copy(ponta);
    numeroSpr.center.set(0.5, 0.15);
    numeroSpr.userData.idPonto = ponto.id;
    this.grupo.add(numeroSpr);
    this.sprites.push(numeroSpr);
    this.alvosClique.push(numeroSpr);

    const picto = spriteTela(tex('advertencia', ponto.picto || 'geral', false), 46);
    picto.position.copy(ponta);
    picto.center.set(-0.35, 0.05);
    picto.userData.idPonto = ponto.id;
    this.grupo.add(picto);
    this.sprites.push(picto);
    this.alvosClique.push(picto);

    return { ponto, numero, zona, caixa, borda, haste, numeroSpr, picto, uniforms, matHaste };
  }

  _criarMarcadoresEmergencia() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.beginPath();
    g.arc(128, 128, 112, 0, Math.PI * 2);
    g.fillStyle = '#ffffff';
    g.fill();
    g.beginPath();
    g.arc(128, 128, 98, 0, Math.PI * 2);
    g.fillStyle = '#6b7280';
    g.fill();
    g.fillStyle = '#fff';
    g.font = 'bold 150px Arial';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('?', 128, 140);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    this._texEmergencia = t;
    this.marcadoresEmergencia = new THREE.Group();
    this.marcadoresEmergencia.name = 'emergencia';
    for (const p of EMERGENCIA.possiveis) {
      const s = spriteTela(t, 34);
      s.position.set(...p.pos);
      s.center.set(0.5, 0.5);
      this.marcadoresEmergencia.add(s);
      this.sprites.push(s);
      const anel = new THREE.Mesh(
        new THREE.TorusGeometry(9, 1.2, 8, 32),
        new THREE.MeshBasicMaterial({ color: '#6b7280', transparent: true, opacity: 0.85, depthTest: false }),
      );
      anel.position.set(...p.pos);
      anel.renderOrder = 25;
      anel.userData.anel = true;
      this.marcadoresEmergencia.add(anel);
    }
    this.grupo.add(this.marcadoresEmergencia);
  }

  /* ------------------------------ modos ------------------------------ */

  esconderTudo() {
    for (const it of this.itens.values()) {
      it.zona.visible = false;
      it.haste.visible = false;
      it.numeroSpr.visible = false;
      it.picto.visible = false;
    }
    this.marcadoresEmergencia.visible = false;
    this.ativo = null;
  }

  /** Mostra um ponto: zona pulsando, pictograma e pino. */
  mostrarPonto(id) {
    this.esconderTudo();
    const it = this.itens.get(id);
    if (!it) return;
    it.zona.visible = true;
    it.haste.visible = true;
    it.numeroSpr.visible = true;
    it.picto.visible = true;
    it.uniforms.intensidade.value = 1;
    it.zona.scale.setScalar(1);
    this.ativo = id;
  }

  /** Visão geral: todos os pinos e zonas bem suaves. */
  mostrarTodos() {
    this.esconderTudo();
    for (const it of this.itens.values()) {
      it.zona.visible = true;
      it.uniforms.intensidade.value = 0.35;
      it.haste.visible = true;
      it.numeroSpr.visible = true;
      it.picto.visible = false;
    }
    this.ativo = '*';
  }

  mostrarEmergencia() {
    this.esconderTudo();
    this.marcadoresEmergencia.visible = true;
    this.ativo = 'emergencia';
  }

  /* --------------------------- animação/quadro --------------------------- */

  atualizar(dt) {
    this.tempo += dt;
    const t = this.tempo;
    for (const it of this.itens.values()) {
      if (!it.zona.visible) continue;
      it.uniforms.tempo.value = t;
      if (this.ativo === it.ponto.id) {
        const s = 1 + 0.018 * Math.sin(t * 4.2);
        it.zona.scale.setScalar(s);
        const op = 0.7 + 0.3 * (0.5 + 0.5 * Math.sin(t * 4.2));
        it.borda.userData.materiais[0].opacity = op;
      }
    }
    if (this.marcadoresEmergencia.visible) {
      const s = 1 + 0.15 * Math.sin(t * 3);
      for (const o of this.marcadoresEmergencia.children) if (o.userData.anel) o.scale.setScalar(s);
    }
    this._ajustarSprites();
  }

  /** Mantém pinos e pictogramas com tamanho constante em pixels. */
  _ajustarSprites() {
    const cam = this.viz.camera;
    const h = this.viz.altura || 800;
    const tanMeio = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
    for (const s of this.sprites) {
      const escala = (2 * tanMeio * s.userData.px) / h;
      s.scale.set(escala * s.userData.aspecto, escala, 1);
    }
  }

  /** Ponto clicado (coordenadas do evento no canvas) ou null. */
  pontoNoClique(xCliente, yCliente) {
    const el = this.viz.renderer.domElement;
    const r = el.getBoundingClientRect();
    const ndc = new THREE.Vector2(((xCliente - r.left) / r.width) * 2 - 1, -((yCliente - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.viz.camera);
    const visiveis = this.alvosClique.filter((s) => s.visible);
    const hits = ray.intersectObjects(visiveis, false);
    return hits.length ? hits[0].object.userData.idPonto : null;
  }

  /** Centro e raio (para enquadrar a câmera) de um ponto, incluindo o pino. */
  esfera(id) {
    const it = this.itens.get(id);
    if (!it) return null;
    const { centro, tamanho } = it.ponto.zona;
    const c = new THREE.Vector3(...centro);
    const meia = new THREE.Vector3(...tamanho).multiplyScalar(0.5);
    let raio = meia.length();
    const pino = new THREE.Vector3(...it.ponto.pino);
    raio = Math.max(raio, c.distanceTo(pino) + 20);
    const pontos = [];
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) pontos.push(new THREE.Vector3(c.x + sx * meia.x, c.y + sy * meia.y, c.z + sz * meia.z));
    pontos.push(pino.clone().add(new THREE.Vector3(0, 30, 0)));
    return { centro: c, raio, pontos };
  }

  destruir() {
    this.grupo.traverse((obj) => {
      if (obj.geometry && typeof obj.geometry.dispose === 'function') obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) m.dispose?.();
      }
    });
    this._texEmergencia?.dispose();
    this._texEmergencia = null;
    this.viz?.cena?.remove(this.grupo);
    this.itens.clear();
    this.sprites.length = 0;
    this.alvosClique.length = 0;
  }
}
