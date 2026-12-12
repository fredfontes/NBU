import * as THREE from 'three';
import { buildSculptedLoft } from './playerBuilder.js';

export const HAIR_STYLES = [
  { id: 'curto', name: '1. Curto (Referência)' },
  { id: 'raspado', name: '2. Careca / Raspado' },
  { id: 'black_power', name: '3. Black Power' },
  { id: 'tranca_nago', name: '4. Trança Nagô / Cornrows' },
  { id: 'rabo_de_cavalo', name: '5. Rabo de Cavalo' },
  { id: 'social_exercito', name: '6. Social / Exército (Lateral Raspada)' },
  { id: 'topete', name: '7. Topete' },
];

export const HAIR_COLORS = {
  preto: { name: 'Preto / Café', hex: '#241c17' },
  castanho: { name: 'Castanho Escuro', hex: '#3d281c' },
  castanho_claro: { name: 'Castanho Claro', hex: '#6e472b' },
  loiro: { name: 'Loiro', hex: '#c29b4d' },
  descolorido: { name: 'Nevou (Platinado)', hex: '#e4dfd3' },
  ruivo: { name: 'Ruivo', hex: '#8f391b' },
};

function symmetricRing(y, leftFivePts) {
  const rightFive = [...leftFivePts].reverse().map(([x, z]) => [-x, z]);
  const all = [...leftFivePts, ...rightFive].map(([x, z]) => [x, y, z]);
  return { y, pts: all };
}

function makeHairMat() {
  return new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.86,
    metalness: 0.0,
  });
}

/**
 * Constroi touca de cabelo com cobertura traseira limpa descendo ate a nuca (sem atravessar o cranio).
 * Todos os aneis garantem Z traseiro <= -0.101 nas zonas occipitais (cranio vai ate -0.096).
 */
function buildCapFromRings(hairRows, topPeak, hairBaseCol, mat, { includeSideburns = true, skipFrontRows = 2 } = {}) {
  const hPos = [];
  const hCol = [];
  const hIdx = [];

  const pushHQuad = (a, b, c, d, shadeMul = 1.0, mirror = false) => {
    const base = hPos.length / 3;
    hPos.push(...a, ...b, ...c, ...d);
    const col = hairBaseCol.clone().multiplyScalar(shadeMul);
    for (let k = 0; k < 4; k++) hCol.push(col.r, col.g, col.b);
    if (!mirror) {
      hIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    } else {
      hIdx.push(base, base + 1, base + 3, base + 1, base + 2, base + 3);
    }
  };

  for (let r = 0; r < hairRows.length - 1; r++) {
    const r0 = hairRows[r].pts;
    const r1 = hairRows[r + 1].pts;
    for (let i = 0; i < 10; i++) {
      // Abrir apenas a janela da face (indices 8, 9, 0) nos aneis abaixo da testa
      if (r < skipFrontRows && (i === 9 || i === 0 || i === 8)) continue;
      // Na faixa da nuca (r === 0), pular tambem laterais das orelhas (1 e 7) deixando apenas a nuca limpa
      if (r === 0 && skipFrontRows >= 2 && (i === 1 || i === 7)) continue;
      const j = (i + 1) % 10;
      const shadeMul =
        r === hairRows.length - 2 ? 1.15 :
        r === hairRows.length - 3 ? 1.04 : 0.90;
      pushHQuad(r0[i], r0[j], r1[j], r1[i], shadeMul, i >= 5);
    }
  }

  const rTop = hairRows[hairRows.length - 1].pts;
  for (let i = 0; i < 10; i++) {
    const j = (i + 1) % 10;
    const base = hPos.length / 3;
    hPos.push(...topPeak, ...rTop[i], ...rTop[j]);
    const col = hairBaseCol.clone().multiplyScalar(1.22);
    for (let k = 0; k < 3; k++) hCol.push(col.r, col.g, col.b);
    hIdx.push(base, base + 1, base + 2);
  }

  if (includeSideburns) {
    for (const s of [-1, 1]) {
      const sb0 = [s * 0.075, 0.172, 0.036];
      const sb1 = [s * 0.077, 0.172, 0.015];
      const sb2 = [s * 0.076, 0.114, 0.017];
      const sb3 = [s * 0.074, 0.122, 0.030];
      if (s === 1) pushHQuad(sb0, sb1, sb2, sb3, 0.90, false);
      else pushHQuad(sb1, sb0, sb3, sb2, 0.90, false);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(hPos, 3));
  geom.setAttribute('color', new THREE.Float32BufferAttribute(hCol, 3));
  geom.setIndex(hIdx);
  geom.computeVertexNormals();

  const mesh = new THREE.Mesh(geom, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.part = 'Cabelo';
  return mesh;
}

/**
 * Aneis padrao da nuca + contorno traseiro limpo (sem atravessar o occipital -0.096).
 */
function baseLowerRows() {
  return [
    // Row 0: Base da nuca (fecha rente atras do pescoco)
    symmetricRing(0.088, [
      [0.068, 0.030],
      [0.074, 0.012],
      [0.076, -0.016],
      [0.073, -0.086],
      [0.030, -0.100],
    ]),
    // Row 1: Altura das orelhas / occipital traseiro
    symmetricRing(0.134, [
      [0.068, 0.038],
      [0.076, 0.022],
      [0.079, -0.010],
      [0.077, -0.090],
      [0.032, -0.104],
    ]),
    // Row 2: Linha frontal da testa (hairline)
    symmetricRing(0.174, [
      [0.045, 0.083],
      [0.070, 0.051],
      [0.079, 0.008],
      [0.077, -0.088],
      [0.032, -0.103],
    ]),
  ];
}

/**
 * Constroi um dos 7 estilos oficiais de cabelo low-poly em espaco local de skullGroup.
 */
export function buildHairStyle(styleId = 'curto', colorHex = '#241c17') {
  const group = new THREE.Group();
  const baseCol = new THREE.Color(colorHex);
  const mat = makeHairMat();

  switch (styleId) {
    case 'raspado': {
      // Careca limpo (sem malha de cabelo — cranio low-poly liso estilo MJ/Kobe)
      break;
    }

    case 'black_power': {
      // 1) Base colada ao cranio para zero frestas nas temporas/nuca
      const snugRows = [
        ...baseLowerRows(),
        symmetricRing(0.205, [
          [0.044, 0.078],
          [0.065, 0.044],
          [0.075, 0.002],
          [0.074, -0.084],
          [0.031, -0.100],
        ]),
      ];
      group.add(buildCapFromRings(snugRows, [0, 0.220, -0.008], baseCol, mat, { includeSideburns: true, skipFrontRows: 2 }));

      // 2) Grande esfera redondona estilo microfone classico (bem redonda em 360°, encaixada na cabeca)
      const micGeo = new THREE.SphereGeometry(0.140, 14, 10);
      const posAttr = micGeo.attributes.position;
      const colArr = new Float32Array(posAttr.count * 3);
      for (let i = 0; i < posAttr.count; i++) {
        const y = posAttr.getY(i);
        const shade = 0.88 + ((y + 0.14) / 0.28) * 0.30;
        const c = baseCol.clone().multiplyScalar(shade);
        colArr[i * 3] = c.r;
        colArr[i * 3 + 1] = c.g;
        colArr[i * 3 + 2] = c.b;
      }
      micGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
      micGeo.computeVertexNormals();

      const mic = new THREE.Mesh(micGeo, mat);
      mic.position.set(0, 0.226, -0.028);
      mic.scale.set(1.04, 1.02, 1.04);
      mic.castShadow = true;
      mic.receiveShadow = true;
      mic.userData.part = 'Cabelo';
      group.add(mic);
      break;
    }

    case 'tranca_nago': {
      // Base escura bem justa + 7 fileiras de trancas em relevo da testa ate a nuca
      const base = baseLowerRows();
      const scalpRows = [
        ...base,
        symmetricRing(0.210, [
          [0.040, 0.058],
          [0.060, 0.018],
          [0.060, -0.028],
          [0.056, -0.072],
          [0.025, -0.084],
        ]),
      ];
      group.add(
        buildCapFromRings(scalpRows, [0, 0.224, -0.010], baseCol.clone().multiplyScalar(0.76), mat, {
          includeSideburns: false,
          skipFrontRows: 2,
        })
      );

      const offsetsX = [0, -0.020, 0.020, -0.040, 0.040, -0.058, 0.058];
      for (const ox of offsetsX) {
        const sideFactor = Math.abs(ox) / 0.065;
        const yDrop = sideFactor * sideFactor * 0.024;
        const zPull = sideFactor * 0.022;
        const rBraid = 0.0095 - sideFactor * 0.0014;

        const braidRings = [
          { center: [ox * 0.85, 0.082, -0.104 + zPull], rx: rBraid * 0.72, rz: rBraid * 0.72, shade: 0.90 },
          { center: [ox * 0.92, 0.138, -0.107 + zPull], rx: rBraid * 0.95, rz: rBraid * 0.95, shade: 0.96 },
          { center: [ox * 0.98, 0.194 - yDrop, -0.082 + zPull], rx: rBraid, rz: rBraid, shade: 1.05 },
          { center: [ox, 0.228 - yDrop, -0.014], rx: rBraid * 1.06, rz: rBraid * 1.06, shade: 1.15 },
          { center: [ox * 0.95, 0.214 - yDrop, 0.046 - zPull * 0.6], rx: rBraid, rz: rBraid, shade: 1.08 },
          { center: [ox * 0.85, 0.178 - yDrop * 0.6, 0.082 - zPull], rx: rBraid * 0.82, rz: rBraid * 0.82, shade: 0.98 },
        ].map((r) => ({
          ...r,
          forward: [0, 1, 0],
          color: () => baseCol.clone(),
        }));

        const braid = buildSculptedLoft({
          rings: braidRings,
          radialSegments: 5,
          capBottom: true,
          capTop: true,
          material: mat,
        });
        braid.userData.part = 'Cabelo';
        group.add(braid);
      }
      break;
    }

    case 'rabo_de_cavalo': {
      // Cabelo puxado para tras com cobertura traseira completa + prendedor + rabo caindo atras da nuca
      const rows = [
        ...baseLowerRows(),
        symmetricRing(0.206, [
          [0.044, 0.075],
          [0.065, 0.042],
          [0.074, 0.000],
          [0.073, -0.082],
          [0.031, -0.098],
        ]),
        symmetricRing(0.228, [
          [0.028, 0.050],
          [0.048, 0.016],
          [0.050, -0.026],
          [0.046, -0.064],
          [0.020, -0.076],
        ]),
      ];
      group.add(buildCapFromRings(rows, [0, 0.236, -0.012], baseCol, mat, { includeSideburns: true, skipFrontRows: 2 }));

      const tieGeo = new THREE.CylinderGeometry(0.020, 0.020, 0.014, 8);
      const tieMat = new THREE.MeshStandardMaterial({ color: '#141418', flatShading: true, roughness: 0.7 });
      const tie = new THREE.Mesh(tieGeo, tieMat);
      tie.position.set(0, 0.158, -0.108);
      tie.rotation.x = Math.PI * 0.42;
      tie.userData.part = 'Cabelo';
      group.add(tie);

      const tailRings = [
        { center: [0, 0.014, -0.136], rx: 0.012, rz: 0.012, shade: 0.90 },
        { center: [0, 0.062, -0.150], rx: 0.028, rz: 0.024, shade: 1.02 },
        { center: [0, 0.118, -0.146], rx: 0.032, rz: 0.028, shade: 1.12 },
        { center: [0, 0.154, -0.122], rx: 0.022, rz: 0.022, shade: 1.04 },
        { center: [0, 0.160, -0.098], rx: 0.016, rz: 0.016, shade: 0.92 },
      ].map((r) => ({
        ...r,
        forward: [0, 0, 1],
        color: () => baseCol.clone(),
      }));
      const tail = buildSculptedLoft({
        rings: tailRings,
        radialSegments: 7,
        capBottom: true,
        capTop: false,
        material: mat,
      });
      tail.userData.part = 'Cabelo';
      group.add(tail);
      break;
    }

    case 'social_exercito': {
      // Laterais e nuca 100% raspadas (pele aparente nas laterais) + topo militar/social cheio e bem recortado!
      const rows = [
        // Encaixe inferior rente ao topo da testa/temporas (deixa laterais das orelhas e nuca raspadas!)
        symmetricRing(0.174, [
          [0.044, 0.082],
          [0.064, 0.050],
          [0.068, 0.004],
          [0.065, -0.078],
          [0.028, -0.092],
        ]),
        // Volume lateral superior bem alinhado
        symmetricRing(0.208, [
          [0.044, 0.080],
          [0.062, 0.046],
          [0.067, -0.002],
          [0.064, -0.076],
          [0.028, -0.090],
        ]),
        // Topo reto chanfrado (corte militar/social)
        symmetricRing(0.232, [
          [0.036, 0.066],
          [0.052, 0.034],
          [0.056, -0.008],
          [0.052, -0.064],
          [0.023, -0.076],
        ]),
      ];

      group.add(
        buildCapFromRings(rows, [0, 0.236, -0.008], baseCol, mat, {
          includeSideburns: false,
          skipFrontRows: 0,
        })
      );
      break;
    }

    case 'topete': {
      // Topete integrado a malha do cabelo (laterais curtas, frente sobe em onda estilosa e cai suave atras!)
      const rows = [
        ...baseLowerRows(),
        // Volume medio acompanhando as laterais aparadas e subindo na frente
        symmetricRing(0.206, [
          [0.046, 0.088], // frente projeta ligeiramente a frente da testa
          [0.065, 0.050],
          [0.074, 0.002],
          [0.073, -0.084],
          [0.031, -0.100],
        ]),
        // Crista do topete bem marcada na frente e descendo suave para tras
        {
          y: 0.246,
          pts: [
            // Lado esquerdo (+X) -> frente alta (y=0.256), tras mais baixo (y=0.228)
            [0.034, 0.258, 0.086],
            [0.052, 0.246, 0.046],
            [0.054, 0.236, -0.008],
            [0.048, 0.228, -0.064],
            [0.022, 0.226, -0.078],
            // Lado direito (-X) espelhado
            [-0.022, 0.226, -0.078],
            [-0.048, 0.228, -0.064],
            [-0.054, 0.236, -0.008],
            [-0.052, 0.246, 0.046],
            [-0.034, 0.258, 0.086],
          ],
        },
      ];

      group.add(
        buildCapFromRings(rows, [0, 0.264, 0.032], baseCol, mat, {
          includeSideburns: true,
          skipFrontRows: 2,
        })
      );
      break;
    }

    case 'curto':
    default: {
      // Corte curto facetado da referencia com cobertura traseira limpa ate a nuca
      const rows = [
        ...baseLowerRows(),
        symmetricRing(0.205, [
          [0.044, 0.078],
          [0.065, 0.044],
          [0.075, 0.002],
          [0.074, -0.084],
          [0.031, -0.100],
        ]),
        symmetricRing(0.230, [
          [0.028, 0.054],
          [0.050, 0.018],
          [0.052, -0.022],
          [0.046, -0.064],
          [0.020, -0.076],
        ]),
      ];
      group.add(buildCapFromRings(rows, [0, 0.244, -0.008], baseCol, mat, { includeSideburns: true, skipFrontRows: 2 }));
      break;
    }
  }

  return group;
}
