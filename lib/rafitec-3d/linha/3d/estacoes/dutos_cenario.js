/* =====================================================================
   DUTO DE ASPIRAÇÃO + CENÁRIO
   ---------------------------------------------------------------------
   Fotos 1 e 2: duto claro a ~3,2 m ao longo da linha, com anéis, descida
   inclinada até o ciclone do funil, mangueira branca entrando no topo do
   fatiador, descida perto dos godets e chegada no exaustor do fim; braços
   escuros sobre a estufa e postes de apoio.
   Cenário (big bag e pallet de bobinas): ilustrativo, não está nas fotos.
   ===================================================================== */
import * as THREE from 'three';
import { DUTO, CENARIO_POS, BOBINADEIRA } from '../layout.js';
import { CENARIO, CORES } from '../../dados.js';

export default function criar(ctx) {
  const { pecas: P, mat, matCor, texRep } = ctx;
  const g = new THREE.Group();
  g.name = 'dutos_cenario';
  const add = (o) => (g.add(o), o);
  const D = DUTO;
  const V = (a) => new THREE.Vector3(...a);

  /* ------------------------------ duto principal ------------------------------ */
  const reto = add(P.cilindroEixo('x', D.raio, D.x1 - D.x0, mat('tubo'), { seg: 24 }));
  reto.position.set((D.x0 + D.x1) / 2, D.y, D.z);
  for (let x = D.x0 + 60; x < D.x1 - 20; x += D.aneis) {
    const anel = add(P.cilindroEixo('x', D.raio + 1.2, 2.4, mat('aco'), { seg: 24 }));
    anel.position.set(x, D.y, D.z);
  }
  for (const x of [D.x0 + 2, D.x1 - 2]) {
    const tampa = add(P.cilindroEixo('x', D.raio + 0.6, 3, mat('tubo'), { seg: 24 }));
    tampa.position.set(x, D.y, D.z);
  }

  const desc = Object.fromEntries(D.descidas.map((d) => [d.id, d]));
  const flange = (p, eixo = 'y', r = D.raio + 1.4) => {
    const f = add(P.cilindroEixo(eixo, r, 2.2, mat('aco'), { seg: 24 }));
    f.position.copy(V(p));
    return f;
  };
  const te = (x) => {
    const t = add(P.cilindroEixo('y', D.raio - 0.5, 10, mat('tubo'), { seg: 20 }));
    t.position.set(x, D.y - 7, D.z);
    flange([x, D.y - 11, D.z], 'y', D.raio + 0.8);
  };

  // descida rígida inclinada até o ciclone (Foto 1 mostra o trecho inclinado)
  {
    const d = desc.ciclone;
    const [px, py, pz] = d.para;
    add(P.tuboCurvo([[d.de[0] + 8, D.y, D.z], [d.de[0] - 14, D.y - 1, D.z + 2], [px + 26, py + 18, pz - 6], [px + 4, py + 7, pz - 1], [px, py + 1, pz]], D.raio, mat('tubo'), { seg: 48 }));
    flange([px, py + 1, pz]);
  }
  // mangueira espiral até o coletor de aparas do fatiador (Foto 2)
  {
    const d = desc.fatiador;
    const [px, py, pz] = d.para;
    te(d.de[0]);
    add(P.mangueiraEspiral([[d.de[0], D.y - 11, D.z], [d.de[0] - 6, D.y - 30, D.z + 6], [px + 18, py + 26, pz - 10], [px + 2, py + 8, pz - 1], [px, py, pz]], 7));
    flange([px, py + 1, pz], 'y', 8.5);
  }
  // mangueira espiral até a coifa sobre as fitas, entre godets e bobinadeira (Foto 2)
  {
    const d = desc.godets;
    const [px, py, pz] = d.para;
    te(d.de[0]);
    add(P.mangueiraEspiral([[d.de[0], D.y - 11, D.z], [d.de[0] + 3, D.y - 50, D.z + 8], [px, py + 40, pz - 8], [px, py + 8, pz], [px, py, pz]], 7));
    // coifa achatada com a boca para baixo, larga ao longo de Z
    const geo = new THREE.CylinderGeometry(0.16, 1, 1, 4, 1, true);
    geo.rotateY(Math.PI / 4);
    geo.scale(22 / Math.SQRT2, 12, 104 / Math.SQRT2);
    const coifa = new THREE.Mesh(geo, mat('tubo').clone());
    coifa.material.side = THREE.DoubleSide;
    coifa.position.set(px, py - 6, pz);
    coifa.castShadow = true;
    add(coifa);
    add(P.caixaEntre(px - 11.5, py - 13, pz - 52.5, px + 11.5, py - 11.5, pz + 52.5, mat('aco')));
  }
  // chegada no exaustor do fim da linha
  {
    const d = desc.exaustor;
    const [px, py, pz] = d.para;
    add(P.tuboCurvo([[d.de[0] - 18, D.y, D.z], [d.de[0] - 3, D.y - 1, D.z + 1], [px + 1, D.y - 18, (D.z + pz) / 2], [px, py + 14, pz], [px, py, pz]], D.raio, mat('tubo'), { seg: 40 }));
    flange([px, py + 2, pz]);
  }

  /* ---------------------------------- suportes ---------------------------------- */
  const escuro = mat('cinzaEscuro');
  const abracadeira = (x) => {
    const geo = new THREE.TorusGeometry(D.raio + 1.3, 0.9, 8, 20, Math.PI);
    const a = new THREE.Mesh(geo, mat('aco'));
    a.rotation.set(0, Math.PI / 2, Math.PI); // meia-volta por baixo do duto, no plano YZ
    a.position.set(x, D.y, D.z);
    a.castShadow = true;
    add(a);
    add(P.caixaEntre(x - 2, D.y - D.raio - 4, D.z - 12, x + 2, D.y - D.raio - 1.5, D.z + 12, escuro));
  };
  const poste = (x, y0, z0) => {
    add(P.perfil([x, y0, z0], [x, D.y - D.raio - 4, D.z], 6, 6, escuro));
    add(P.caixaEntre(x - 7, y0, z0 - 7, x + 7, y0 + 1.2, z0 + 7, escuro));
    abracadeira(x);
  };
  const braco = (x, y0, z0) => {
    // "taco de hóquei": sobe na vertical e inclina até o duto (Foto 2: braços escuros sobre a estufa)
    const meio = [x, D.y - 40, z0 + 6];
    add(P.perfil([x, y0, z0], meio, 5, 5, mat('grafite')));
    add(P.perfil(meio, [x, D.y - D.raio - 4, D.z], 5, 5, mat('grafite')));
    add(P.caixaEntre(x - 6, y0, z0 - 6, x + 6, y0 + 1.2, z0 + 6, mat('grafite')));
    abracadeira(x);
  };
  const [sExt, sTorre, sEst1, sEst2, sGod, sBob] = D.suportes;
  poste(sExt, 22, D.z); // sobre a base da extrusora
  poste(sTorre, 276, D.z); // sobre a travessa do topo da torre
  braco(sEst1, 142, -70); // faixa traseira fixa da estufa
  braco(sEst2, 142, -70);
  poste(sGod, 150, -84); // caixa dos godets
  poste(sBob, 219, D.z); // cabeceira da bobinadeira

  /* ---------------------------------- cenário ---------------------------------- */
  if (CENARIO.bigBag) {
    const b = CENARIO_POS.bigBag;
    const pal = add(P.pallet(b.x1 - b.x0, b.z1 - b.z0));
    pal.position.set(b.x0, 0, b.z0);
    const lx = b.x1 - b.x0 - 6;
    const lz = b.z1 - b.z0 - 6;
    const geo = new THREE.BoxGeometry(lx, b.altura, lz, 6, 6, 6);
    // incha um pouco as paredes (saco cheio)
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / (lx / 2);
      const y = p.getY(i) / (b.altura / 2);
      const z = p.getZ(i) / (lz / 2);
      const k = 1 + 0.07 * (1 - y * y);
      p.setX(i, p.getX(i) * (Math.abs(x) > 0.99 ? k : 1 + 0.03 * (1 - x * x)));
      p.setZ(i, p.getZ(i) * (Math.abs(z) > 0.99 ? k : 1 + 0.03 * (1 - z * z)));
    }
    geo.computeVertexNormals();
    const saco = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#f1eee4', map: texRep('trama', 6, 6), roughness: 0.8 }));
    saco.position.set((b.x0 + b.x1) / 2, 14 + b.altura / 2, (b.z0 + b.z1) / 2);
    saco.castShadow = saco.receiveShadow = true;
    add(saco);
    // alças e bocal de carga em volta da lança
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const alca = new THREE.Mesh(new THREE.TorusGeometry(5, 0.8, 6, 14, Math.PI), new THREE.MeshStandardMaterial({ color: '#e6e1d2', roughness: 0.8 }));
      alca.position.set(saco.position.x + sx * (lx / 2 - 6), 14 + b.altura, saco.position.z + sz * (lz / 2 - 6));
      alca.rotation.y = Math.PI / 4 * (sx * sz);
      add(alca);
    }
    const bocal = add(P.cilindroEixo('y', 13, 10, new THREE.MeshStandardMaterial({ color: '#ece8dc', map: texRep('trama', 3, 1), roughness: 0.8, side: THREE.DoubleSide }), { seg: 20, aberto: true }));
    bocal.position.set(b.lanca[0], 14 + b.altura + 4, b.lanca[2]);
  }

  if (CENARIO.palletBobinas) {
    const pb = CENARIO_POS.palletBobinas;
    const pal = add(P.pallet(pb.x1 - pb.x0, pb.z1 - pb.z0));
    pal.position.set(pb.x0, 0, pb.z0);
    const rB = BOBINADEIRA.raioCheia;
    const cB = BOBINADEIRA.comprimentoBobina;
    const geo = new THREE.CylinderGeometry(rB, rB, cB, 24);
    geo.rotateZ(-Math.PI / 2);
    const matB = new THREE.MeshStandardMaterial({ color: CORES.fita, map: texRep('bobina', 2, 1), roughness: 0.55 });
    const porLinha = Math.floor((pb.x1 - pb.x0) / (cB + 1));
    const linhas = Math.floor((pb.z1 - pb.z0) / (2 * rB + 1));
    const camadas = [linhas * porLinha, linhas * porLinha, Math.floor(linhas * porLinha * 0.5)];
    const total = camadas.reduce((a, b) => a + b, 0);
    const inst = new THREE.InstancedMesh(geo, matB, total);
    const m = new THREE.Matrix4();
    let i = 0;
    camadas.forEach((qtd, cam) => {
      for (let k = 0; k < qtd; k++) {
        const col = k % porLinha;
        const lin = Math.floor(k / porLinha);
        m.makeTranslation(pb.x0 + 4 + (cB + 1) * (col + 0.5), 14 + rB + cam * (2 * rB + 1.2), pb.z0 + 3 + (2 * rB + 1) * (lin + 0.5));
        inst.setMatrixAt(i++, m);
      }
      if (cam < 2) add(P.caixaEntre(pb.x0 + 2, 14 + (cam + 1) * (2 * rB + 1.2) - 0.8, pb.z0 + 2, pb.x1 - 2, 14 + (cam + 1) * (2 * rB + 1.2) - 0.2, pb.z1 - 2, matCor('#b98a52', { rug: 0.9 })));
    });
    inst.castShadow = inst.receiveShadow = true;
    add(inst);
  }

  return g;
}
