/* =====================================================================
   ESTAÇÃO 2 — Tanque de água + torre de puxamento (x 700–1010)
   ---------------------------------------------------------------------
   Foto 2 (p2_b, p2_f): tanque cinza-claro com volante na frente; pórtico
   com rolos cromados em zigue-zague, rolo preto (borracha) no topo, placa
   cinza na subida e o poste da frente com a IHM (tela azul + teclado).
   Foto 1 (p1_e): carrinho do tanque sobre trilhos.
   [estimativa]: interior do tanque, mancais, acionamentos atrás, cilindros
   do rolo de pressão, guarda das transmissões.
   ===================================================================== */
import * as THREE from 'three';
import { TANQUE, TORRE, roloPorId } from '../layout.js';

export default function criar(ctx) {
  const { pecas: P, mat, tex } = ctx;
  const g = new THREE.Group();
  g.name = 'tanque_torre';
  const add = (o) => (g.add(o), o);

  /* ------------------------- carrinho e trilhos ------------------------- */
  const C = TANQUE.carrinho;
  for (const z of [-C.trilhoZ, C.trilhoZ]) {
    add(P.caixaEntre(690, 0, z - 3, 930, 3, z + 3, mat('aco'))); // trilho [estimativa]
    for (const x of [C.x0 + 20, C.x1 - 20]) {
      const roda = add(P.cilindroEixo('z', 6, 4, mat('acoEscuro'), { seg: 20 }));
      roda.position.set(x, 9, z);
    }
  }
  add(P.caixaEntre(C.x0, 8, -C.trilhoZ - 6, C.x1, 16, C.trilhoZ + 6, mat('cinzaEscuro'))); // chassi
  for (const x of [C.x0 + 10, (C.x0 + C.x1) / 2, C.x1 - 10]) add(P.caixaEntre(x - 4, 8, -78, x + 4, 18, 78, mat('cinzaEscuro')));

  /* ------------------------------ tanque ------------------------------ */
  const T = TANQUE;
  const e = 2; // parede
  const corpo = mat('cinzaClaro');
  add(P.caixaEntre(T.x0, T.y0, T.z0, T.x1, T.y0 + e, T.z1, corpo)); // fundo
  add(P.caixaEntre(T.x0, T.y0, T.z1 - e, T.x1, T.y1, T.z1, corpo)); // frente
  add(P.caixaEntre(T.x0, T.y0, T.z0, T.x1, T.y1, T.z0 + e, corpo)); // trás
  add(P.caixaEntre(T.x0, T.y0, T.z0, T.x0 + e, T.y1, T.z1, corpo)); // montante
  add(P.caixaEntre(T.x1 - e, T.y0, T.z0, T.x1, T.y1, T.z1, corpo)); // jusante
  // borda dobrada
  const borda = mat('cinzaMedio');
  add(P.caixaEntre(T.x0 - 2, T.y1, T.z1 - 4, T.x1 + 2, T.y1 + 2, T.z1 + 2, borda));
  add(P.caixaEntre(T.x0 - 2, T.y1, T.z0 - 2, T.x1 + 2, T.y1 + 2, T.z0 + 4, borda));
  add(P.caixaEntre(T.x0 - 2, T.y1, T.z0, T.x0 + 4, T.y1 + 2, T.z1, borda));
  add(P.caixaEntre(T.x1 - 4, T.y1, T.z0, T.x1 + 2, T.y1 + 2, T.z1, borda));
  // frisos de reforço na frente
  for (const x of [760, 830, 880]) add(P.caixaEntre(x - 1.5, T.y0 + 4, T.z1, x + 1.5, T.y1 - 4, T.z1 + 1.2, borda));

  // volante na frente (Foto 2) com fuso roscado
  const vol = add(P.volante(10, mat('aco')));
  vol.position.set(T.volante.x, T.volante.y, T.z1 + 7);
  const fuso = add(P.cilindroEixo('z', 1.2, 8, mat('rosca'), { seg: 12 }));
  fuso.position.set(T.volante.x, T.volante.y, T.z1 + 3);
  const bucha = add(P.cilindroEixo('z', 3, 3, mat('aco'), { seg: 16 }));
  bucha.position.set(T.volante.x, T.volante.y, T.z1 + 1.5);
  // dreno e ladrão [estimativa]
  const dreno = add(P.cilindroEixo('z', 2, 10, mat('aco'), { seg: 12 }));
  dreno.position.set(890, 26, T.z1 + 5);
  const reg = add(P.caixaEntre(886, 22, T.z1 + 8, 894, 30, T.z1 + 12, mat('vermelhoTampa')));
  reg.name = 'registroDreno';
  add(P.tuboCotovelos([[T.x1 - 10, 74, T.z0 - 2], [T.x1 - 10, 74, T.z0 - 12], [T.x1 - 10, 4, T.z0 - 12]], 2.5, mat('aco')));

  // água com ondulação leve
  const aguaGeo = new THREE.PlaneGeometry(T.x1 - T.x0 - 2 * e, T.z1 - T.z0 - 2 * e, 40, 16);
  aguaGeo.rotateX(-Math.PI / 2);
  const agua = new THREE.Mesh(aguaGeo, mat('agua'));
  agua.position.set((T.x0 + T.x1) / 2, T.nivelAgua, (T.z0 + T.z1) / 2);
  agua.userData.animado = true;
  agua.receiveShadow = true;
  g.add(agua);
  const base = Float32Array.from(aguaGeo.attributes.position.array);
  ctx.animar((dt, t) => {
    const p = aguaGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3];
      const z = base[i * 3 + 2];
      p.setY(i, 0.22 * Math.sin(x * 0.09 + t * 1.6) + 0.16 * Math.sin(z * 0.12 - t * 1.2));
    }
    p.needsUpdate = true;
    aguaGeo.computeVertexNormals();
  });

  /* --------------------------------- rolos --------------------------------- */
  const rolos = {};
  for (const id of ['T1', 'T2', 'U1', 'D1', 'U2', 'D2', 'TT', 'TN']) {
    const d = roloPorId[id];
    const { grupo, giro } = P.rolo({ raio: d.r, comp: d.comp, tipo: d.tipo });
    grupo.position.set(d.x, d.y, 0);
    add(grupo);
    ctx.registrarRolo(giro, d);
    rolos[id] = d;
  }
  // mancais dos rolos submersos: nas paredes do tanque
  for (const id of ['T1', 'T2']) {
    const d = rolos[id];
    for (const s of [-1, 1]) {
      const m = add(P.mancal(1.8, mat('cinzaEscuro')));
      m.position.set(d.x, d.y, s * (T.z1 + 3));
    }
  }

  /* -------------------------------- pórtico -------------------------------- */
  const TR = TORRE;
  const est = mat('cinzaClaro');
  const alt = TR.altura;
  // placas laterais (atrás inteira; na frente até o armário da IHM)
  add(P.caixaEntre(TR.x0 + 4, 70, TR.zTras - 3, TR.x1 - 4, alt - 6, TR.zTras + 1, est));
  add(P.caixaEntre(TR.x0 + 4, 70, TR.zFrente - 1, TR.armarioIHM.x0, alt - 6, TR.zFrente + 3, est));
  // postes
  for (const [x, z] of [
    [TR.x0 + 5, TR.zTras - 6],
    [TR.x1 - 5, TR.zTras - 6],
    [TR.x0 + 5, TR.zFrente + 4],
  ]) {
    add(P.caixaEntre(x - 5, 0, z - 5, x + 5, alt, z + 5, est));
    add(P.caixaEntre(x - 9, 0, z - 9, x + 9, 1.5, z + 9, mat('cinzaEscuro'))); // sapata
  }
  // travessas ao longo de Z no topo e embaixo
  for (const x of [TR.x0 + 5, TR.x1 - 5]) {
    add(P.caixaEntre(x - 4, alt - 8, TR.zTras - 6, x + 4, alt, TR.zFrente + 4, est));
    add(P.caixaEntre(x - 4, 60, TR.zTras - 6, x + 4, 68, TR.zFrente + 4, est));
  }
  // mancais nas placas
  for (const id of ['U1', 'D1', 'U2', 'D2', 'TT']) {
    const d = rolos[id];
    for (const z of [TR.zTras - 4, TR.zFrente + 4]) {
      if (z > 0 && d.x > TR.armarioIHM.x0 - 4) continue; // dentro do armário da IHM
      const tampa = add(P.cilindroEixo('z', d.r * 0.55, 4, mat('cinzaEscuro'), { seg: 20 }));
      tampa.position.set(d.x, d.y, z + Math.sign(z) * 2);
    }
  }

  // placa cinza na face de entrada, cobrindo a subida (Foto 2)
  add(P.caixaEntre(TR.placaGuarda.x - 1, TR.placaGuarda.y0, -84, TR.placaGuarda.x + 1, TR.placaGuarda.y1, 84, mat('cinzaMedio')));
  add(P.caixaEntre(TR.placaGuarda.x - 2, TR.placaGuarda.y1 - 2, -84, TR.placaGuarda.x + 2, TR.placaGuarda.y1, 84, mat('cinzaEscuro')));

  // rolo de pressão TN: braços e cilindros pneumáticos nas duas pontas [estimativa]
  const tn = rolos.TN;
  for (const s of [-1, 1]) {
    const z = s * 86;
    add(P.perfil([tn.x, tn.y, z], [tn.x + 24, tn.y - 14, z], 3, 2, mat('aco'))); // braço
    add(P.perfil([tn.x + 24, tn.y - 14, z], [tn.x + 24, tn.y - 40, z], 2.5, 2, mat('aco')));
    const cil = add(P.cilindroPneumatico({ comp: 18, curso: 10, raio: 2.4, raioHaste: 0.8 }));
    cil.position.set(tn.x + 24, tn.y - 70, z);
    cil.userData.estender(0.6);
    const piv = add(P.cilindroEixo('z', 2, 4, mat('aco'), { seg: 12 }));
    piv.position.set(tn.x + 24, tn.y - 14, z);
  }

  // acionamento atrás: motorredutores azuis (Foto 2: pequeno motor azul no alto do poste de trás)
  const mr1 = add(P.motorredutor({ raioMotor: 6.5, compMotor: 20, caixaRed: [16, 16, 12] }));
  mr1.position.set(rolos.TT.x, rolos.TT.y, TR.zTras - 8);
  const mr2 = add(P.motorredutor({ raioMotor: 6, compMotor: 18, caixaRed: [15, 15, 12] }));
  mr2.position.set(934, 132, TR.zTras - 22);
  // guarda das correntes [estimativa]
  add(P.caixaEntre(900, 88, TR.zTras - 20, 990, 186, TR.zTras - 4, est, 1));

  /* --------------------------- armário da IHM --------------------------- */
  const A = TR.armarioIHM;
  const arm = add(P.gabinete({ larg: A.x1 - A.x0, alt: A.y1, prof: A.z1 - A.z0, material: est, portas: 1, puxador: false }));
  arm.position.set(A.x0, 0, A.z0);
  add(P.caixaEntre(A.x0 - 1, A.y1, A.z0 - 1, A.x1 + 1, A.y1 + 3, A.z1 + 1, mat('cinzaMedio'))); // tampa
  // painel preto com tela azul e teclado (Foto 2)
  const ihm = add(
    P.painel({
      larg: 52,
      alt: 72,
      prof: 2.5,
      material: mat('preto'),
      itens: [
        { tipo: 'tela', textura: tex('ihm'), x: 0, y: 13, larg: 40, alt: 30, brilho: 0.65 },
        { tipo: 'placa', textura: tex('teclado'), x: 0, y: -20, larg: 36, alt: 18 },
      ],
    }),
  );
  ihm.position.set((A.x0 + A.x1) / 2, (TR.ihm.y0 + TR.teclado.y0) / 2 + 12, A.z1);
  // caixinha com venezianas embaixo (Foto 2)
  const cx = add(P.caixaEntre(A.x0 + 12, 22, A.z1, A.x1 - 12, 48, A.z1 + 4, mat('branco'), 0.5));
  cx.name = 'caixaVentilacao';
  const vent = add(P.placa(ctx.texRep('veneziana', 1, 1, '#c9cdd0'), 26, 18));
  vent.position.set((A.x0 + A.x1) / 2, 35, A.z1 + 4.1);

  ctx.ancora('torre.ihm', new THREE.Vector3((A.x0 + A.x1) / 2, 156, A.z1 + 2));
  ctx.ancora('tanque.volante', new THREE.Vector3(T.volante.x, T.volante.y, T.z1 + 8));
  return g;
}
