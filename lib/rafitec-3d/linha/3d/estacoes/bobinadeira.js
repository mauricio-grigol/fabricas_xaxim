/* =====================================================================
   ESTAÇÃO 6 — Bobinadeira em rack (x 2140–2612) — só aparece na Foto 2
   ---------------------------------------------------------------------
   Foto 2 (p2_e, p2_d): rack escuro com ~14 colunas × 6 andares de bobinas
   vermelhas, fitas chegando por cima e descendo para cada posição, painel
   branco na cabeceira, gabinete escuro com nervuras e exaustor no fim.
   [estimativa]: rolos de arraste, guias de vaivém, braços das bobinas,
   correias, lado de trás, ciclo de troca de bobinas.
   ===================================================================== */
import * as THREE from 'three';
import { BOBINADEIRA as B, MATERIAL } from '../layout.js';
import { CORES } from '../../dados.js';

export default function criar(ctx) {
  const { pecas: P, mat, matCor, tex, texRep } = ctx;
  const g = new THREE.Group();
  g.name = 'bobinadeira';
  const add = (o) => (g.add(o), o);

  const R = B.rack;
  const NC = B.colunas;
  const NL = B.linhas;
  const N = NC * NL;
  const passo = (R.x1 - R.x0) / NC;
  const xc = (c) => R.x0 + passo * (c + 0.5);
  const yRolo = (l) => B.yLinhas[l] - 8;
  const zB = B.zBobina;
  const escuro = mat('grafite');

  /* ------------------------------ cabeceira ------------------------------ */
  const H = B.cabeca;
  add(P.caixaEntre(H.x0, 0, -50, H.x1, 215, 50, escuro, 1.5));
  add(P.caixaEntre(H.x0 - 1, 215, -51, H.x1 + 1, 219, 51, mat('cinzaEscuro')));
  // painel branco na face de montante (Foto 2)
  const moldura = add(P.caixaEntre(H.x0 - 2.5, 98, -21, H.x0, 152, 21, mat('branco'), 0.6));
  moldura.name = 'painelBobinadeira';
  const painel = add(P.placa(tex('painelBobinadeira'), 38, 47.5));
  painel.rotation.y = -Math.PI / 2;
  painel.position.set(H.x0 - 2.6, 125, 0);

  /* --------------------------------- rack --------------------------------- */
  const nPostes = 8;
  for (let i = 0; i < nPostes; i++) {
    const x = R.x0 + ((R.x1 - R.x0) * i) / (nPostes - 1);
    for (const z of [R.z0 + 2.5, R.z1 - 2.5]) add(P.caixaEntre(x - 2.5, 0, z - 2.5, x + 2.5, R.altura, z + 2.5, escuro));
  }
  add(P.caixaEntre(R.x0, 0, R.z0, R.x1, 6, R.z1, mat('cinzaEscuro'))); // base/bandeja
  add(P.caixaEntre(R.x0, R.altura - 5, R.z0, R.x1, R.altura, R.z1, escuro)); // quadro do topo
  add(P.caixaEntre(R.x0, 6, R.z0, R.x1, R.altura - 5, R.z0 + 1.5, escuro)); // fundo fechado
  for (let l = 0; l < NL; l++) {
    const y = yRolo(l) - 6;
    add(P.caixaEntre(R.x0, y - 2, R.z1 - 5, R.x1, y + 2, R.z1, escuro)); // travessa da frente
    add(P.caixaEntre(R.x0, y - 2, R.z0, R.x1, y + 2, R.z0 + 5, escuro));
    // apoios dos rolos de arraste
    for (let i = 0; i < nPostes; i++) {
      const x = R.x0 + ((R.x1 - R.x0) * i) / (nPostes - 1);
      add(P.caixaEntre(x - 1.5, y, R.z0 + 5, x + 1.5, yRolo(l) + 1, zB + 4, mat('cinzaEscuro')));
    }
  }

  /* --------------------- rolos de arraste (um por andar) --------------------- */
  for (let l = 0; l < NL; l++) {
    const giro = new THREE.Group();
    giro.position.set((R.x0 + R.x1) / 2, yRolo(l), zB);
    const eixo = P.cilindroEixo('x', B.raioRoloArraste, R.x1 - R.x0 - 4, mat('aco'), { seg: 16 });
    giro.add(eixo);
    for (let c = 0; c < NC; c++) {
      // anel de borracha sob cada bobina (mostra o giro)
      const anel = P.cilindroEixo('x', B.raioRoloArraste + 0.3, 3, mat('borracha'), { seg: 16 });
      anel.position.x = xc(c) - giro.position.x;
      giro.add(anel);
    }
    add(giro);
    ctx.registrarRolo(giro, { r: B.raioRoloArraste, secao: 'vb', sentido: -1, eixo: 'x' });
  }

  /* --------------------------------- bobinas --------------------------------- */
  const geoBob = new THREE.CylinderGeometry(1, 1, B.comprimentoBobina, 28, 1);
  geoBob.rotateZ(-Math.PI / 2);
  const mapBob = texRep('bobina', 2, 1);
  const matBob = new THREE.MeshStandardMaterial({ color: new THREE.Color(CORES.fita), map: mapBob, roughness: 0.55, metalness: 0 });
  const bobinas = new THREE.InstancedMesh(geoBob, matBob, N);
  bobinas.castShadow = true;
  bobinas.receiveShadow = true;
  bobinas.userData.animado = true;
  bobinas.frustumCulled = false;
  g.add(bobinas);
  const geoTubo = new THREE.CylinderGeometry(B.raioTubo, B.raioTubo, B.comprimentoBobina + 2.4, 18, 1, true);
  geoTubo.rotateZ(-Math.PI / 2);
  const tubos = new THREE.InstancedMesh(geoTubo, matCor('#9aa0a6', { metal: 0.2, rug: 0.5 }), N);
  tubos.userData.animado = true;
  tubos.frustumCulled = false;
  g.add(tubos);
  // tampas laterais dos suportes da bobina [estimativa]
  const geoPonta = new THREE.CylinderGeometry(1.6, 1.6, 1.2, 12);
  geoPonta.rotateZ(-Math.PI / 2);
  const pontas = new THREE.InstancedMesh(geoPonta, mat('acoEscuro'), N * 2);
  pontas.userData.animado = true;
  pontas.frustumCulled = false;
  g.add(pontas);

  /* ---------------------------- guias de vaivém ---------------------------- */
  const vaivem = new THREE.Group();
  vaivem.userData.animado = true;
  const yGuia = (l) => B.yLinhas[l] + 9;
  const zGuia = zB + 13;
  for (let l = 0; l < NL; l++) {
    const haste = P.cilindroEixo('x', 0.6, R.x1 - R.x0 - 6, mat('cromado'), { seg: 10 });
    haste.position.set((R.x0 + R.x1) / 2, yGuia(l) - 1.6, zGuia);
    vaivem.add(haste);
  }
  const geoOlhal = new THREE.TorusGeometry(1.1, 0.35, 8, 16);
  const olhais = new THREE.InstancedMesh(geoOlhal, mat('cromado'), N);
  const m4 = new THREE.Matrix4();
  for (let c = 0; c < NC; c++) {
    for (let l = 0; l < NL; l++) {
      m4.makeTranslation(xc(c), yGuia(l), zGuia);
      olhais.setMatrixAt(c * NL + l, m4);
    }
  }
  vaivem.add(olhais);
  g.add(vaivem);
  // mancais das hastes nas pontas
  for (let l = 0; l < NL; l++) {
    for (const x of [R.x0 + 2, R.x1 - 2]) add(P.caixaEntre(x - 2, yGuia(l) - 4, zGuia - 2, x + 2, yGuia(l) + 1, zGuia + 2, mat('cinzaEscuro')));
  }

  /* --------------------------- trilho do topo --------------------------- */
  const yT = B.yTrilhoTopo;
  const zT = B.zTrilhoTopo;
  const trilho = add(P.cilindroEixo('x', 1, R.x1 - B.entrada.x + 4, mat('cromado'), { seg: 12 }));
  trilho.position.set((B.entrada.x + R.x1) / 2, yT - 2, zT);
  const barraEntrada = add(P.cilindroEixo('z', 1.6, MATERIAL.larguraFitasSaida + 12, mat('cromado'), { seg: 16 }));
  barraEntrada.position.set(B.entrada.x, yT - 1.8, 0);
  for (const x of [B.entrada.x, R.x0 + 2, (R.x0 + R.x1) / 2, R.x1 - 2]) add(P.caixaEntre(x - 1.5, R.altura - 2, zT - 2, x + 1.5, yT - 2, zT + 2, escuro));
  add(P.caixaEntre(B.entrada.x - 1.5, R.altura - 2, -56, B.entrada.x + 1.5, yT - 1, -52, escuro));
  add(P.caixaEntre(B.entrada.x - 1.5, R.altura - 2, 52, B.entrada.x + 1.5, yT - 1, 56, escuro));
  const geoOlhalTopo = new THREE.TorusGeometry(1.2, 0.35, 8, 14);
  geoOlhalTopo.rotateY(Math.PI / 2);
  const olhaisTopo = new THREE.InstancedMesh(geoOlhalTopo, mat('cromado'), NC);
  for (let c = 0; c < NC; c++) {
    m4.makeTranslation(xc(c), yT, zT);
    olhaisTopo.setMatrixAt(c, m4);
  }
  add(olhaisTopo);

  /* --------------- leque de fitas: topo → guia → bobina (dinâmico) --------------- */
  const SEG = 3;
  const posArr = new Float32Array(N * SEG * 4 * 3);
  const uvArr = new Float32Array(N * SEG * 4 * 2);
  const idx = [];
  for (let q = 0; q < N * SEG; q++) {
    const b = q * 4;
    idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
  }
  const geoFitas = new THREE.BufferGeometry();
  geoFitas.setAttribute('position', new THREE.BufferAttribute(posArr, 3).setUsage(THREE.DynamicDrawUsage));
  geoFitas.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2).setUsage(THREE.DynamicDrawUsage));
  geoFitas.setIndex(idx);
  const mapFita = texRep('filme', 1, 1);
  const matFita = new THREE.MeshStandardMaterial({ color: new THREE.Color(CORES.fita), map: mapFita, roughness: 0.45, side: THREE.DoubleSide });
  const fitas = new THREE.Mesh(geoFitas, matFita);
  fitas.userData.animado = true;
  fitas.frustumCulled = false;
  fitas.castShadow = false;
  g.add(fitas);
  const larguraFita = Math.min(0.9, (MATERIAL.larguraFitasSaida / N) * 0.72);
  const zEntrada = (k) => -MATERIAL.larguraFitasSaida / 2 + ((k + 0.5) * MATERIAL.larguraFitasSaida) / N;

  const A = new THREE.Vector3();
  const Bv = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const lado = new THREE.Vector3();
  const FRENTE = new THREE.Vector3(0, 0, 1);
  function quad(q, a, b, vA, vB) {
    dir.subVectors(b, a);
    lado.crossVectors(dir, FRENTE);
    if (lado.lengthSq() < 1e-6) lado.set(1, 0, 0);
    lado.normalize().multiplyScalar(larguraFita / 2);
    const o = q * 12;
    posArr[o] = a.x - lado.x; posArr[o + 1] = a.y - lado.y; posArr[o + 2] = a.z - lado.z;
    posArr[o + 3] = a.x + lado.x; posArr[o + 4] = a.y + lado.y; posArr[o + 5] = a.z + lado.z;
    posArr[o + 6] = b.x - lado.x; posArr[o + 7] = b.y - lado.y; posArr[o + 8] = b.z - lado.z;
    posArr[o + 9] = b.x + lado.x; posArr[o + 10] = b.y + lado.y; posArr[o + 11] = b.z + lado.z;
    const u = q * 8;
    uvArr[u] = 0; uvArr[u + 1] = vA; uvArr[u + 2] = 1; uvArr[u + 3] = vA;
    uvArr[u + 4] = 0; uvArr[u + 5] = vB; uvArr[u + 6] = 1; uvArr[u + 7] = vB;
  }

  /* ------------------------- gabinete do fim + exaustor ------------------------- */
  const F = B.gabineteFim;
  add(P.caixaEntre(F.x0, 0, F.z0, F.x1, F.altura, F.z1, escuro, 1));
  const nerv = texRep('nervuras', 3, 1, '#33373b');
  const faceF = add(P.placa(nerv, F.x1 - F.x0 - 4, F.altura - 12));
  faceF.position.set((F.x0 + F.x1) / 2, F.altura / 2 + 2, F.z1 + 0.15);
  const nervL = texRep('nervuras', 4, 1, '#33373b');
  const faceL = add(P.placa(nervL, F.z1 - F.z0 - 4, F.altura - 12));
  faceL.rotation.y = Math.PI / 2;
  faceL.position.set(F.x1 + 0.15, F.altura / 2 + 2, 0);
  add(P.caixaEntre(F.x0 - 1, 0, F.z0 - 1, F.x1 + 1, 6, F.z1 + 1, mat('preto')));
  const E = B.exaustor;
  add(P.caixaEntre(E.x0, E.y0, E.z0, E.x1, E.y1, E.z1, mat('cinzaEscuro'), 1));
  const voluta = add(P.cilindroEixo('z', 15, 18, mat('cinzaEscuro'), { seg: 28 }));
  voluta.position.set(E.x1 - 6, E.y0 + 16, 34);
  const motorExa = add(P.motorEletrico({ raio: 7, comp: 22, material: mat('cinzaEscuro'), aletas: 12, caixaLigacao: true, pes: false }));
  motorExa.rotation.y = Math.PI / 2;
  motorExa.position.set(E.x1 - 6, E.y0 + 16, 64);
  const bocal = add(P.cilindroEixo('y', 10, 3, mat('aco'), { seg: 24 }));
  bocal.position.set(2575, E.y1 + 1.5, -10);
  const grade = add(P.chapaPerfurada(36, 18, 10));
  grade.position.set((E.x0 + E.x1) / 2, (E.y0 + E.y1) / 2, E.z1 + 0.2);

  // o acionamento dos rolos de arraste fica dentro do gabinete do fim [estimativa]

  /* ------------------------------ animação ------------------------------ */
  const r0 = B.raioTubo;
  const rf = B.raioCheia;
  let fracao = 0.55; // começa com as bobinas pela metade
  let fase = 'enchendo';
  let tFase = 0;
  let giroBob = 0;
  let acelerar = 1;
  let destaque = false;
  let tDestaque = 0;
  let vFita = 0;
  const q4 = new THREE.Quaternion();
  const eixoX = new THREE.Vector3(1, 0, 0);
  const s3 = new THREE.Vector3();
  const p3 = new THREE.Vector3();

  function atualizar(dt, t) {
    const vb = ctx.velocidade('vb');
    // ciclo: encher → troca (bobinas saem para a frente e voltam vazias)
    let saida = 0;
    if (fase === 'enchendo') {
      fracao += (dt * acelerar) / B.cicloBobina;
      if (fracao >= 1) {
        fracao = 1;
        fase = 'troca';
        tFase = 0;
      }
    } else {
      tFase += dt * Math.max(1, acelerar * 0.4);
      saida = Math.min(1, tFase / 1.6);
      if (tFase > 3) {
        fase = 'enchendo';
        fracao = 0;
      }
    }
    const visivel = fase === 'troca' && tFase > 1.6 ? 0 : 1;
    const r = Math.sqrt(r0 * r0 + (rf * rf - r0 * r0) * fracao);
    giroBob += (fase === 'enchendo' ? vb / r : 0) * dt;
    q4.setFromAxisAngle(eixoX, giroBob);
    const off = B.cursoVaivem * Math.sin((2 * Math.PI * t) / 1.2);
    vaivem.position.x = fase === 'enchendo' ? off : 0;

    for (let c = 0; c < NC; c++) {
      for (let l = 0; l < NL; l++) {
        const i = c * NL + l;
        const yC = yRolo(l) + B.raioRoloArraste + r;
        const zC = zB + saida * 28;
        p3.set(xc(c), yC + saida * 4, zC);
        s3.set(1, r * visivel + 1e-4, r * visivel + 1e-4);
        m4.compose(p3, q4, s3);
        bobinas.setMatrixAt(i, m4);
        s3.set(1, visivel + 1e-4, visivel + 1e-4);
        m4.compose(p3, q4, s3);
        tubos.setMatrixAt(i, m4);
        for (const sx of [-1, 1]) {
          m4.makeTranslation(xc(c) + sx * (B.comprimentoBobina / 2 + 1.8), yC, zB);
          pontas.setMatrixAt(i * 2 + (sx > 0 ? 1 : 0), m4);
        }
        // fita k desta posição: entrada (topo) → olhal do trilho → guia → bobina
        const k = i;
        A.set(B.entrada.x, yT, zEntrada(k));
        Bv.set(xc(c), yT, zT);
        quad(k * SEG, A, Bv, 0, A.distanceTo(Bv) / 40);
        const gx = xc(c) + vaivem.position.x;
        const v1 = A.distanceTo(Bv) / 40;
        A.copy(Bv);
        Bv.set(gx, yGuia(l), zGuia);
        const v2 = v1 + A.distanceTo(Bv) / 40;
        quad(k * SEG + 1, A, Bv, v1, v2);
        A.copy(Bv);
        // ponto de contato na bobina (lado voltado para a guia)
        const dy = yGuia(l) - yC;
        const dz = zGuia - zC;
        const n = Math.hypot(dy, dz) || 1;
        const rr = r * visivel;
        Bv.set(gx, yC + (dy / n) * rr, zC + (dz / n) * rr);
        quad(k * SEG + 2, A, Bv, v2, v2 + A.distanceTo(Bv) / 40);
      }
    }
    bobinas.instanceMatrix.needsUpdate = true;
    tubos.instanceMatrix.needsUpdate = true;
    pontas.instanceMatrix.needsUpdate = true;
    geoFitas.attributes.position.needsUpdate = true;
    geoFitas.attributes.uv.needsUpdate = true;
    // textura das fitas correndo na velocidade da bobinadeira
    vFita += (vb * dt) / 40;
    mapFita.offset.y = -vFita;
    // destaque (tour)
    if (destaque) {
      tDestaque += dt;
      matBob.emissive.setRGB(0.55, 0.12, 0.08).multiplyScalar(0.5 + 0.5 * Math.sin(tDestaque * 5));
    } else if (matBob.emissive.r > 0) matBob.emissive.setRGB(0, 0, 0);
  }
  atualizar(0, 0);
  geoFitas.computeBoundingSphere();
  ctx.animar(atualizar);

  ctx.efeito('destacarBobinas', (ativo) => {
    destaque = ativo;
    tDestaque = 0;
    acelerar = ativo ? 7 : 1;
  });

  ctx.ancora('bobinadeira.painel', new THREE.Vector3(H.x0 - 3, 125, 0));
  ctx.ancora('bobinadeira.exaustor', new THREE.Vector3(2575, E.y1, -10));
  return g;
}
