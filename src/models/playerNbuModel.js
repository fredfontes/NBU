import * as THREE from 'three';
import {
  buildSculptedLoft,
  createSkinMaterial,
  createClothMaterial,
  computeModelStats,
} from './playerBuilder.js';
import {
  CLUB_PALETTES,
  SKIN_TONES,
  createUnifiedTorsoTexture,
  createWaistbandTexture,
  createShortsTexture,
  createSockTexture,
  createSneakerTexture,
  createBustoFaceTexture,
  createBasketballTexture,
} from '../textures/playerTextures.js';
import { buildHairStyle, HAIR_COLORS } from './playerHairStyles.js';

function skinShade(baseColor, mul) {
  return baseColor.clone().multiplyScalar(mul);
}

/**
 * Cria uma esfera facetada low-poly para preencher articulacoes (cotovelos, joelhos, quadris, ombros e pulsos)
 * sem abrir frestas ao dobrar os membros.
 */
function createJointSphere({ radius, wSegs = 8, hSegs = 6, material, color = null, part = 'Articulações', scale = [1, 1, 1] }) {
  const geom = new THREE.SphereGeometry(radius, wSegs, hSegs);
  const count = geom.attributes.position.count;
  const cols = new Float32Array(count * 3);
  const c = color ? color : new THREE.Color(1, 1, 1);
  for (let i = 0; i < count; i++) {
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  geom.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const mesh = new THREE.Mesh(geom, material);
  mesh.scale.set(scale[0], scale[1], scale[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.part = part;
  return mesh;
}

/**
 * Constroi malha simetrica a partir de aneis explicitos de 10 vertices anti-horario (visto de +Y).
 */
function buildExplicitSymmetricMesh(rows, { uvFn, colorFn, capBottom = false, capTop = false, material }) {
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  const cols = rows[0].pts.length;
  const pushVert = (p, uv, col) => {
    positions.push(p[0], p[1], p[2]);
    uvs.push(uv[0], uv[1]);
    colors.push(col[0], col[1], col[2]);
  };

  for (let r = 0; r < rows.length - 1; r++) {
    const row0 = rows[r];
    const row1 = rows[r + 1];
    for (let i = 0; i < cols; i++) {
      const j = (i + 1) % cols;
      const p00 = row0.pts[i];
      const p10 = row0.pts[j];
      const p11 = row1.pts[j];
      const p01 = row1.pts[i];

      const base = positions.length / 3;
      pushVert(p00, uvFn(p00, r, i, i), colorFn(p00, r, i));
      pushVert(p10, uvFn(p10, r, j, i), colorFn(p10, r, j));
      pushVert(p11, uvFn(p11, r + 1, j, i), colorFn(p11, r + 1, j));
      pushVert(p01, uvFn(p01, r + 1, i, i), colorFn(p01, r + 1, i));

      const mirror = i >= cols / 2;
      if (!mirror) {
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      } else {
        indices.push(base, base + 1, base + 3, base + 1, base + 2, base + 3);
      }
    }
  }

  if (capBottom) {
    const row0 = rows[0];
    const center = [0, row0.y, 0];
    for (let i = 0; i < cols; i++) {
      const j = (i + 1) % cols;
      const base = positions.length / 3;
      const c = colorFn(center, 0, i);
      pushVert(center, [0.05, 0.5], c);
      pushVert(row0.pts[j], [0.05, 0.5], c);
      pushVert(row0.pts[i], [0.05, 0.5], c);
      indices.push(base, base + 1, base + 2);
    }
  }

  if (capTop) {
    const rowTop = rows[rows.length - 1];
    const center = [0, rowTop.y + 0.016, -0.008];
    for (let i = 0; i < cols; i++) {
      const j = (i + 1) % cols;
      const base = positions.length / 3;
      const c = colorFn(center, rows.length - 1, i);
      pushVert(center, [0.05, 0.5], c);
      pushVert(rowTop.pts[i], [0.05, 0.5], c);
      pushVert(rowTop.pts[j], [0.05, 0.5], c);
      indices.push(base, base + 1, base + 2);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  const mesh = new THREE.Mesh(geom, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function symmetricRing(y, leftFivePts) {
  const rightFive = [...leftFivePts].reverse().map(([x, z]) => [-x, z]);
  const all = [...leftFivePts, ...rightFive].map(([x, z]) => [x, y, z]);
  return { y, pts: all };
}

/**
 * BUSTO — CABECA, FACE, NARIZ 3D, SOBRANCELHAS 3D, ORELHAS, CABELO FACETADO E PESCOCO
 * Retorna neckGroup (em espaco local do torso) e skullGroup (filho de neckGroup).
 */
function buildReferenceBustoHead(skinBase, skinMat, faceMat, browMat, hairStyle, hairColorHex) {
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.305, -0.006); // relativo a rig.chest (y=1.125) -> world y = 1.430

  const neckRings = [
    { center: [0, -0.015, 0.0], rx: 0.066, rz: 0.062, shade: 0.96 },
    { center: [0, 0.036, 0.003], rx: 0.057, rz: 0.056, shade: 0.92 },
    { center: [0, 0.088, 0.006], rx: 0.054, rz: 0.055, shade: 0.76 },
  ].map((r) => ({
    ...r,
    forward: [0, 0, 1],
    color: () => skinShade(skinBase, 1.0),
  }));
  const neckMesh = buildSculptedLoft({
    rings: neckRings,
    radialSegments: 8,
    capBottom: false,
    capTop: false,
    material: skinMat,
  });
  neckMesh.userData.part = 'Cabeça';
  neckGroup.add(neckMesh);

  const skullGroup = new THREE.Group();
  skullGroup.position.set(0, 0.065, 0.008);
  neckGroup.add(skullGroup);

  const headRows = [
    symmetricRing(0.000, [
      [0.016, 0.056],
      [0.034, 0.034],
      [0.048, -0.002],
      [0.046, -0.052],
      [0.022, -0.068],
    ]),
    symmetricRing(0.016, [
      [0.019, 0.078],
      [0.043, 0.047],
      [0.058, 0.002],
      [0.055, -0.060],
      [0.024, -0.078],
    ]),
    symmetricRing(0.048, [
      [0.024, 0.081],
      [0.053, 0.054],
      [0.066, 0.004],
      [0.063, -0.070],
      [0.026, -0.086],
    ]),
    symmetricRing(0.084, [
      [0.026, 0.083],
      [0.060, 0.066],
      [0.073, 0.009],
      [0.070, -0.078],
      [0.028, -0.092],
    ]),
    symmetricRing(0.114, [
      [0.034, 0.079],
      [0.059, 0.064],
      [0.073, 0.017],
      [0.072, -0.084],
      [0.029, -0.096],
    ]),
    symmetricRing(0.138, [
      [0.042, 0.084],
      [0.065, 0.056],
      [0.074, 0.020],
      [0.072, -0.085],
      [0.029, -0.096],
    ]),
    symmetricRing(0.176, [
      [0.043, 0.080],
      [0.065, 0.048],
      [0.072, 0.006],
      [0.068, -0.080],
      [0.027, -0.090],
    ]),
    symmetricRing(0.205, [
      [0.036, 0.052],
      [0.055, 0.012],
      [0.055, -0.030],
      [0.050, -0.064],
      [0.022, -0.072],
    ]),
  ];

  const headMesh = buildExplicitSymmetricMesh(headRows, {
    uvFn: (p, _r, _col, quadIdx) => {
      // Apenas os 3 quads frontais da face (8, 9, 0) recebem UV facial; laterais e nuca recebem pele lisa!
      const isFrontFaceQuad = quadIdx === 8 || quadIdx === 9 || quadIdx === 0;
      if (isFrontFaceQuad) {
        const u = THREE.MathUtils.clamp(0.5 + p[0] / 0.160, 0.02, 0.98);
        const v = THREE.MathUtils.clamp(p[1] / 0.180, 0.02, 0.98);
        return [u, v];
      }
      return [0.03, 0.50];
    },
    colorFn: (_p, r, i) => {
      let shade = 1.0;
      if (r === 0) shade = 0.76;
      else if (r === 1 && (i === 0 || i === 9)) shade = 1.03;
      else if ((r === 1 || r === 2) && (i === 1 || i === 2 || i === 7 || i === 8)) shade = 0.89;
      else if (r === 3 && (i === 1 || i === 8)) shade = 1.04;
      return [shade, shade, shade];
    },
    capBottom: true,
    capTop: true,
    material: faceMat,
  });
  headMesh.userData.part = 'Cabeça';
  skullGroup.add(headMesh);

  // Nariz 3D prismatico
  const nosePos = [];
  const noseCol = [];
  const noseIdx = [];
  const addNoseTri = (a, b, c, shadeMul) => {
    const base = nosePos.length / 3;
    nosePos.push(...a, ...b, ...c);
    const col = skinShade(skinBase, shadeMul);
    noseCol.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b);
    noseIdx.push(base, base + 1, base + 2);
  };
  const addNoseQuad = (a, b, c, d, shadeMul) => {
    addNoseTri(a, b, c, shadeMul);
    addNoseTri(a, c, d, shadeMul);
  };

  const nTopL = [0.0055, 0.135, 0.088];
  const nTopR = [-0.0055, 0.135, 0.088];
  const nTipL = [0.010, 0.084, 0.103];
  const nTipR = [-0.010, 0.084, 0.103];
  const nBaseL = [0.012, 0.075, 0.085];
  const nBaseR = [-0.012, 0.075, 0.085];
  const nWingL = [0.016, 0.083, 0.082];
  const nWingR = [-0.016, 0.083, 0.082];
  const nRootL = [0.011, 0.126, 0.078];
  const nRootR = [-0.011, 0.126, 0.078];

  addNoseQuad(nTipR, nTipL, nTopL, nTopR, 1.05);
  addNoseQuad(nBaseR, nBaseL, nTipL, nTipR, 0.68);
  addNoseQuad(nTipL, nWingL, nRootL, nTopL, 0.88);
  addNoseQuad(nWingR, nTipR, nTopR, nRootR, 0.88);
  addNoseTri(nBaseL, nWingL, nTipL, 0.78);
  addNoseTri(nWingR, nBaseR, nTipR, 0.78);

  const noseGeom = new THREE.BufferGeometry();
  noseGeom.setAttribute('position', new THREE.Float32BufferAttribute(nosePos, 3));
  noseGeom.setAttribute('color', new THREE.Float32BufferAttribute(noseCol, 3));
  noseGeom.setIndex(noseIdx);
  noseGeom.computeVertexNormals();
  const noseMesh = new THREE.Mesh(noseGeom, skinMat);
  noseMesh.castShadow = true;
  noseMesh.userData.part = 'Cabeça';
  skullGroup.add(noseMesh);

  // Sobrancelhas 3D
  const browGroup = new THREE.Group();
  for (const s of [-1, 1]) {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.0085, 0.009), browMat);
    brow.position.set(s * 0.032, 0.134, 0.083);
    brow.rotation.y = s * -0.26;
    brow.rotation.z = s * 0.07;
    brow.userData.part = 'Cabeça';
    browGroup.add(brow);
  }
  skullGroup.add(browGroup);

  // Orelhas
  for (const s of [-1, 1]) {
    const earRings = [
      { center: [s * 0.073, 0.074, 0.002], rx: 0.007, rz: 0.011, shade: 0.86 },
      { center: [s * 0.084, 0.098, -0.002], rx: 0.009, rz: 0.016, shade: 1.00 },
      { center: [s * 0.079, 0.118, 0.000], rx: 0.007, rz: 0.012, shade: 0.92 },
    ].map((r) => ({
      ...r,
      forward: [0, 0, 1],
      color: () => skinShade(skinBase, 0.95),
    }));
    const earMesh = buildSculptedLoft({
      rings: earRings,
      radialSegments: 5,
      capBottom: true,
      capTop: true,
      material: skinMat,
    });
    earMesh.userData.part = 'Cabeça';
    skullGroup.add(earMesh);
  }

  // Cabelo modular (7 estilos oficiais)
  const hairGroup = buildHairStyle(hairStyle, hairColorHex);
  skullGroup.add(hairGroup);

  return { neckGroup, skullGroup, browGroup };
}

/**
 * Helper interno para construir uma secao da malha simetrica do tronco com UVs cilindricos continuos.
 */
function buildTorsoSection(rows, torsoMat, partName) {
  const colU = [0.55, 0.65, 0.75, 0.85, 0.95, 0.05, 0.15, 0.25, 0.35, 0.45];
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  const pushV = (p, u, v, shade) => {
    positions.push(p[0], p[1], p[2]);
    uvs.push(u, v);
    colors.push(shade, shade, shade);
  };

  for (let r = 0; r < rows.length - 1; r++) {
    const r0 = rows[r];
    const r1 = rows[r + 1];
    for (let i = 0; i < 10; i++) {
      const j = (i + 1) % 10;
      let u0 = colU[i];
      let u1 = colU[j];
      if (i === 4 && j === 5) u1 = 1.05;

      const base = positions.length / 3;
      pushV(r0.pts[i], u0, r0.v, r0.shade);
      pushV(r0.pts[j], u1, r0.v, r0.shade);
      pushV(r1.pts[j], u1, r1.v, r1.shade);
      pushV(r1.pts[i], u0, r1.v, r1.shade);

      const mirror = i >= 5;
      if (!mirror) {
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      } else {
        indices.push(base, base + 1, base + 3, base + 1, base + 2, base + 3);
      }
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  const mesh = new THREE.Mesh(geom, torsoMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.part = partName;
  return mesh;
}

/**
 * BUSTO ARTICULADO EM 2 SEGMENTOS:
 * - abdomenMesh (em rig.abdomen, y = 0.915..1.145)
 * - chestMesh (em rig.chest, pivo em y = 1.125 -> sobrepoe o abdomen em -0.020 para dobrar sem fresta!)
 */
function buildArticulatedTorsoMeshes(torsoMat) {
  const yHips = 0.90;
  const yPivot = 1.125;

  const abdomenRows = [
    {
      ...symmetricRing(0.915 - yHips, [
        [0.044, 0.106],
        [0.112, 0.084],
        [0.154, 0.002],
        [0.110, -0.084],
        [0.044, -0.104],
      ]),
      v: 0.00,
      shade: 0.88,
    },
    {
      ...symmetricRing(0.975 - yHips, [
        [0.048, 0.116],
        [0.122, 0.092],
        [0.164, 0.004],
        [0.118, -0.088],
        [0.046, -0.108],
      ]),
      v: 0.12,
      shade: 0.96,
    },
    {
      ...symmetricRing(1.125 - yHips, [
        [0.052, 0.114],
        [0.130, 0.094],
        [0.176, 0.004],
        [0.128, -0.092],
        [0.050, -0.112],
      ]),
      v: 0.40,
      shade: 0.91,
    },
    // Anel interno de sobreposicao entrando no peitoral (evita qualquer fresta ao inclinar/torcer!)
    {
      ...symmetricRing(1.150 - yHips, [
        [0.050, 0.110],
        [0.126, 0.090],
        [0.170, 0.004],
        [0.124, -0.088],
        [0.048, -0.108],
      ]),
      v: 0.44,
      shade: 0.88,
    },
  ];

  const chestRows = [
    // Saia inferior do peitoral encaixada por fora/sobre o abdomen (-0.022 local)
    {
      ...symmetricRing(1.103 - yPivot, [
        [0.053, 0.117],
        [0.133, 0.097],
        [0.179, 0.004],
        [0.131, -0.095],
        [0.051, -0.115],
      ]),
      v: 0.36,
      shade: 0.92,
    },
    {
      ...symmetricRing(1.125 - yPivot, [
        [0.053, 0.116],
        [0.132, 0.096],
        [0.178, 0.004],
        [0.130, -0.094],
        [0.051, -0.114],
      ]),
      v: 0.40,
      shade: 0.90,
    },
    {
      ...symmetricRing(1.225 - yPivot, [
        [0.056, 0.134],
        [0.144, 0.108],
        [0.194, 0.006],
        [0.142, -0.100],
        [0.056, -0.122],
      ]),
      v: 0.58,
      shade: 1.04,
    },
    {
      ...symmetricRing(1.335 - yPivot, [
        [0.052, 0.124],
        [0.140, 0.096],
        [0.186, 0.002],
        [0.138, -0.094],
        [0.052, -0.112],
      ]),
      v: 0.78,
      shade: 1.03,
    },
    {
      ...symmetricRing(1.404 - yPivot, [
        [0.046, 0.098],
        [0.124, 0.072],
        [0.168, -0.002],
        [0.120, -0.074],
        [0.046, -0.092],
      ]),
      v: 0.895,
      shade: 1.01,
    },
    {
      ...symmetricRing(1.448 - yPivot, [
        [0.020, 0.048],
        [0.044, 0.032],
        [0.052, -0.004],
        [0.044, -0.038],
        [0.020, -0.048],
      ]),
      v: 1.00,
      shade: 0.96,
    },
  ];

  return {
    abdomenMesh: buildTorsoSection(abdomenRows, torsoMat, 'Abdômen/Camisa'),
    chestMesh: buildTorsoSection(chestRows, torsoMat, 'Peitoral/Camisa'),
  };
}

/**
 * Braco articulado em 3 niveis: shoulder -> elbow -> wrist (mao detalhada).
 * Pivots locais garantem dobra limpa ate 130° sem frestas no cotovelo ou ombro.
 */
function buildArticulatedArm(side, skinBase, skinMat) {
  const s = side;
  const shoulderGroup = new THREE.Group();
  shoulderGroup.position.set(s * 0.184, 0.210, -0.004); // relativo a rig.chest (y=1.125) -> world y=1.335

  // Esfera de preenchimento do ombro/deltoide
  shoulderGroup.add(
    createJointSphere({
      radius: 0.061,
      wSegs: 7,
      hSegs: 5,
      material: skinMat,
      color: skinShade(skinBase, 1.01),
      part: 'Braços',
    })
  );

  // 1. Braco superior (deltoide -> biceps -> cotovelo)
  const upperSpec = [
    { pos: [s * 0.056, -0.255, -0.008], rx: 0.042, rz: 0.044, shade: 0.92, kind: 'elbow' },
    { pos: [s * 0.042, -0.145, -0.010], rx: 0.055, rz: 0.059, shade: 1.05, kind: 'bicep' },
    { pos: [s * 0.032, -0.042, -0.004], rx: 0.065, rz: 0.064, shade: 1.07, kind: 'deltoid' },
    { pos: [0.0, 0.000, 0.0], rx: 0.060, rz: 0.059, shade: 1.02, kind: 'shoulder' },
    { pos: [s * -0.046, 0.012, 0.002], rx: 0.048, rz: 0.049, shade: 0.90, kind: 'socket' },
  ];

  const upperRings = upperSpec.map((r) => ({
    center: r.pos,
    rx: r.rx,
    rz: r.rz,
    forward: [0, 0, 1],
    profile: (theta) => {
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const isOuter = s * sinT > 0;
      const isFront = cosT < 0;
      const innerShadow = !isOuter && (r.kind === 'deltoid' || r.kind === 'shoulder') ? 0.82 : 1.0;
      return {
        rScale: r.kind === 'deltoid' && isOuter ? 1.07 : 1.0,
        shade: r.shade * innerShadow * (isOuter ? 1.04 : 0.93) * (isFront ? 1.03 : 0.93),
      };
    },
    color: () => skinShade(skinBase, 1.0),
  }));

  const upperMesh = buildSculptedLoft({
    rings: upperRings,
    radialSegments: 6,
    capBottom: true,
    capTop: true,
    material: skinMat,
  });
  upperMesh.userData.part = 'Braços';
  shoulderGroup.add(upperMesh);

  // 2. Cotovelo + Antebraco (com sobreposicao limpa na junta)
  const elbowGroup = new THREE.Group();
  elbowGroup.position.set(s * 0.056, -0.255, -0.008);
  shoulderGroup.add(elbowGroup);

  elbowGroup.add(
    createJointSphere({
      radius: 0.045,
      wSegs: 8,
      hSegs: 6,
      material: skinMat,
      color: skinShade(skinBase, 0.97),
      part: 'Braços',
    })
  );

  const foreSpec = [
    { pos: [s * 0.020, -0.228, 0.006], rx: 0.029, rz: 0.024, shade: 0.96 },
    { pos: [s * 0.012, -0.118, 0.004], rx: 0.047, rz: 0.043, shade: 1.04 },
    { pos: [0.0, 0.018, 0.0], rx: 0.043, rz: 0.044, shade: 0.95 }, // sobrepoe o cotovelo
  ];
  const foreRings = foreSpec.map((r) => ({
    center: r.pos,
    rx: r.rx,
    rz: r.rz,
    forward: [0, 0, 1],
    profile: (theta) => {
      const isOuter = s * Math.sin(theta) > 0;
      const isFront = Math.cos(theta) < 0;
      return { shade: r.shade * (isOuter ? 1.04 : 0.93) * (isFront ? 1.03 : 0.93) };
    },
    color: () => skinShade(skinBase, 1.0),
  }));
  const foreMesh = buildSculptedLoft({
    rings: foreRings,
    radialSegments: 6,
    capBottom: true,
    capTop: true,
    material: skinMat,
  });
  foreMesh.userData.part = 'Braços';
  elbowGroup.add(foreMesh);

  // 3. Pulso + Mao detalhada (palma + polegar + 4 dedos articulados)
  const wristGroup = new THREE.Group();
  wristGroup.position.set(s * 0.020, -0.228, 0.006);
  elbowGroup.add(wristGroup);

  // Esfera discreta no pulso para giro de 90° sem fresta
  wristGroup.add(
    createJointSphere({
      radius: 0.027,
      wSegs: 6,
      hSegs: 5,
      material: skinMat,
      color: skinShade(skinBase, 0.97),
      part: 'Mãos',
    })
  );

  const handInner = buildDetailedHand(s, skinBase, skinMat);
  wristGroup.add(handInner);

  return { shoulderGroup, elbowGroup, wristGroup };
}

/**
 * Mao detalhada em espaco local do pulso (0,0,0).
 */
function buildDetailedHand(side, skinBase, skinMat) {
  const s = side;
  const handGroup = new THREE.Group();
  handGroup.rotation.set(0.06, s * 0.16, s * -0.06);
  handGroup.scale.set(1.20, 1.28, 1.24);

  const palmRings = [
    { center: [0, -0.078, 0.008], rx: 0.014, rz: 0.039, shade: 0.97 },
    { center: [0, -0.046, 0.006], rx: 0.016, rz: 0.043, shade: 1.04 },
    { center: [0, -0.015, 0.002], rx: 0.019, rz: 0.036, shade: 1.00 },
    { center: [0, 0.015, 0.0], rx: 0.024, rz: 0.020, shade: 0.94 },
  ].map((r) => ({
    ...r,
    forward: [0, 0, 1],
    profile: (theta) => ({
      shade: r.shade * (s * Math.sin(theta) < 0 ? 0.90 : 1.05),
    }),
    color: () => skinShade(skinBase, 1.0),
  }));

  const palm = buildSculptedLoft({
    rings: palmRings,
    radialSegments: 8,
    capBottom: true,
    capTop: true,
    material: skinMat,
  });
  palm.userData.part = 'Mãos';
  handGroup.add(palm);

  const buildFinger = ({ base, length, radius, curlAngles, splayZ, yaw = 0 }) => {
    const segs = 3;
    const fRings = [];
    let curr = new THREE.Vector3(...base);
    let pitch = 0;
    const dir = new THREE.Vector3(0, -1, 0);

    for (let k = 0; k <= segs; k++) {
      const t = k / segs;
      const rad = radius * (1.0 - t * 0.34);
      fRings.push({
        center: [curr.x, curr.y, curr.z],
        rx: rad,
        rz: rad * 1.05,
        forward: [0, 0, 1],
        shade: 1.03 - t * 0.06,
        color: () => skinShade(skinBase, 1.0 - t * 0.03),
      });
      if (k < segs) {
        pitch += curlAngles[k];
        const segLen = (length / segs) * (k === 0 ? 1.15 : k === 1 ? 1.0 : 0.85);
        dir.set(-s * Math.sin(pitch), -Math.cos(pitch), splayZ + yaw).normalize();
        curr = curr.clone().addScaledVector(dir, segLen);
      }
    }

    fRings.reverse();
    const fingerMesh = buildSculptedLoft({
      rings: fRings,
      radialSegments: 4,
      capBottom: true,
      capTop: false,
      material: skinMat,
    });
    fingerMesh.userData.part = 'Mãos';
    handGroup.add(fingerMesh);
  };

  buildFinger({
    base: [-s * 0.008, -0.024, 0.037],
    length: 0.062,
    radius: 0.0108,
    curlAngles: [0.35, 0.38, 0.32],
    splayZ: 0.56,
    yaw: 0.1,
  });

  const fingers = [
    { z: 0.028, len: 0.078, r: 0.0089, curls: [0.28, 0.42, 0.32], splay: 0.10 },
    { z: 0.010, len: 0.086, r: 0.0092, curls: [0.32, 0.46, 0.34], splay: 0.02 },
    { z: -0.009, len: 0.079, r: 0.0085, curls: [0.36, 0.48, 0.35], splay: -0.06 },
    { z: -0.027, len: 0.065, r: 0.0076, curls: [0.40, 0.50, 0.38], splay: -0.15 },
  ];
  for (const f of fingers) {
    buildFinger({
      base: [0, -0.072, f.z],
      length: f.len,
      radius: f.r,
      curlAngles: f.curls,
      splayZ: f.splay,
    });
  }

  return handGroup;
}

/**
 * Quadril / pelvis em formato de sungao (V-cut estilo action figure) preso em rig.hips (yOff = -0.90),
 * criando encaixes diagonais limpos para as coxas articuladas girarem sem abrir frestas.
 */
function buildWaistband(waistMat) {
  const y0 = 0.90;
  const waistRings = [
    // Base do entrepernas estreita lateralmente (formato V do sungao)
    { center: [0, 0.725 - y0, 0.004], rx: 0.048, rz: 0.086, shade: 0.82, vCoord: 0.02 },
    // Afina nas laterais formando o corte diagonal do quadril
    { center: [0, 0.790 - y0, 0.008], rx: 0.104, rz: 0.112, shade: 0.90, vCoord: 0.28 },
    // Quadril largo na altura do encaixe das pernas
    { center: [0, 0.868 - y0, 0.004], rx: 0.168, rz: 0.123, shade: 0.98, vCoord: 0.68 },
    // Cos superior
    { center: [0, 0.942 - y0, 0.000], rx: 0.160, rz: 0.115, shade: 1.02, vCoord: 1.00 },
  ].map((r) => ({ ...r, forward: [0, 0, 1], color: () => [1, 1, 1] }));

  const waist = buildSculptedLoft({
    rings: waistRings,
    radialSegments: 10,
    capBottom: true,
    capTop: true,
    material: waistMat,
  });
  waist.userData.part = 'Calção';
  return waist;
}

/**
 * Perna articulada em 3 niveis: hip (calcao + coxa) -> knee (joelho + panturrilha + meia) -> ankle (tenis).
 * Alinhamento 100% coaxial entre canela, meia e tenis.
 */
function buildArticulatedLeg(side, skinBase, skinMat, shortsMat, sockMat, sneakerMat, palette) {
  const s = side;
  const hipGroup = new THREE.Group();
  hipGroup.position.set(s * 0.098, -0.030, 0.004); // world (s*0.098, 0.870, 0.004)

  // Esfera arredondada da coxa encaixada no corte em V do sungao/pelvis
  const hipCap = createJointSphere({
    radius: 0.111,
    wSegs: 8,
    hSegs: 6,
    material: new THREE.MeshStandardMaterial({
      color: palette.secondary,
      vertexColors: true,
      flatShading: true,
      roughness: 0.86,
    }),
    color: new THREE.Color(0.97, 0.97, 0.97),
    part: 'Calção',
    scale: [1.0, 0.98, 1.05],
  });
  hipCap.position.set(s * -0.004, 0.010, 0.002);
  hipGroup.add(hipCap);

  // 1. Perna do calcao acompanhando a coxa (com sobreposicao limpa no quadril)
  const shortsRings = [
    { center: [s * 0.054, -0.320, 0.012], rx: 0.126, rz: 0.128, shade: 0.97, vCoord: 0.0 },
    { center: [s * 0.026, -0.165, 0.006], rx: 0.115, rz: 0.115, shade: 1.01, vCoord: 0.44 },
    { center: [s * -0.006, 0.032, 0.000], rx: 0.107, rz: 0.109, shade: 0.95, vCoord: 0.88 },
  ].map((r) => ({ ...r, forward: [0, 0, 1], color: () => [1, 1, 1] }));

  const shortsLeg = buildSculptedLoft({
    rings: shortsRings,
    radialSegments: 8,
    capBottom: false,
    capTop: false,
    uOffset: s === 1 ? 0.25 : -0.25,
    material: shortsMat,
  });
  shortsLeg.userData.part = 'Calção';
  hipGroup.add(shortsLeg);

  // 2. Coxa distal sob o calcao ate o joelho (local y = -0.365 -> world y = 0.505)
  const thighRings = [
    { center: [s * 0.056, -0.365, 0.014], rx: 0.058, rz: 0.062, shade: 1.05 },
    { center: [s * 0.044, -0.290, 0.010], rx: 0.069, rz: 0.072, shade: 0.94 },
    { center: [s * 0.032, -0.220, 0.006], rx: 0.077, rz: 0.078, shade: 0.80 },
  ].map((r) => ({ ...r, forward: [0, 0, 1], color: () => skinShade(skinBase, 1.0) }));

  const thighMesh = buildSculptedLoft({
    rings: thighRings,
    radialSegments: 6,
    capBottom: true,
    capTop: false,
    material: skinMat,
  });
  thighMesh.userData.part = 'Pernas';
  hipGroup.add(thighMesh);

  // 3. Joelho + Panturrilha + Meia (coaxiais ao longo de shinCenterAtY)
  const kneeGroup = new THREE.Group();
  kneeGroup.position.set(s * 0.056, -0.365, 0.014); // world y = 0.505
  hipGroup.add(kneeGroup);

  // Esfera facetada no pivo do joelho (preenche completamente o vao ao flexionar a perna)
  kneeGroup.add(
    createJointSphere({
      radius: 0.060,
      wSegs: 8,
      hSegs: 6,
      material: skinMat,
      color: skinShade(skinBase, 1.00),
      part: 'Pernas',
      scale: [0.96, 1.0, 1.05],
    })
  );

  const shinCenterAtY = (localY) => {
    const t = THREE.MathUtils.clamp((localY - -0.373) / (0 - -0.373), 0, 1);
    return [THREE.MathUtils.lerp(s * 0.032, 0, t), localY, THREE.MathUtils.lerp(-0.012, 0, t)];
  };

  const calfSpec = [
    { y: -0.265, rx: 0.043, rz: 0.044, shade: 0.92, kind: 'ankle' },
    { y: -0.130, rx: 0.062, rz: 0.066, shade: 1.06, kind: 'calf' },
    { y: -0.038, rx: 0.056, rz: 0.060, shade: 0.96, kind: 'subKnee' },
    { y: 0.018, rx: 0.058, rz: 0.063, shade: 1.07, kind: 'knee' },
  ];
  const calfRings = calfSpec.map((r) => ({
    center: shinCenterAtY(r.y),
    rx: r.rx,
    rz: r.rz,
    forward: [0, 0, 1],
    profile: (theta) => {
      const cosT = Math.cos(theta);
      const isFront = cosT < 0;
      let dz = 0;
      if (r.kind === 'knee' && isFront) dz += 0.011;
      if (r.kind === 'calf' && !isFront) dz -= 0.012;
      return { dz, shade: r.shade * (isFront ? 1.05 : 0.91) };
    },
    color: () => skinShade(skinBase, 1.0),
  }));
  const calfMesh = buildSculptedLoft({
    rings: calfRings,
    radialSegments: 6,
    capBottom: false,
    capTop: true,
    material: skinMat,
  });
  calfMesh.userData.part = 'Pernas';
  kneeGroup.add(calfMesh);

  // Meia alinhada 100% com a canela
  const sockRings = [
    { y: -0.378, rx: 0.045, rz: 0.048, shade: 0.90, vCoord: 0.0 },
    { y: -0.295, rx: 0.046, rz: 0.047, shade: 0.99, vCoord: 0.55 },
    { y: -0.217, rx: 0.049, rz: 0.050, shade: 1.03, vCoord: 0.98 },
  ].map((r) => ({
    center: shinCenterAtY(r.y),
    rx: r.rx,
    rz: r.rz,
    shade: r.shade,
    vCoord: r.vCoord,
    forward: [0, 0, 1],
    color: () => [1, 1, 1],
  }));
  const sockMesh = buildSculptedLoft({
    rings: sockRings,
    radialSegments: 6,
    capBottom: false,
    capTop: false,
    material: sockMat,
  });
  sockMesh.userData.part = 'Meias';
  kneeGroup.add(sockMesh);

  // 4. Tornozelo + Esfera de preenchimento da meia + Tenis detalhado (sola em local y = -0.132 -> world y = 0)
  const ankleGroup = new THREE.Group();
  const ankleLocal = shinCenterAtY(-0.373);
  ankleGroup.position.set(ankleLocal[0], ankleLocal[1], ankleLocal[2]);
  kneeGroup.add(ankleGroup);

  ankleGroup.add(
    createJointSphere({
      radius: 0.042,
      wSegs: 6,
      hSegs: 5,
      material: sockMat,
      color: new THREE.Color(0.96, 0.96, 0.96),
      part: 'Meias',
    })
  );

  const sneaker = buildDetailedSneaker(s, sneakerMat, palette);
  sneaker.position.set(0, -0.132, 0);
  ankleGroup.add(sneaker);

  return { hipGroup, kneeGroup, ankleGroup };
}

/**
 * Tenis detalhado da versao complexa em espaco local (sola em y = 0).
 */
function buildDetailedSneaker(side, sneakerMat, palette) {
  const s = side;
  const group = new THREE.Group();
  group.rotation.y = s * 0.08;
  group.scale.set(1.06, 1.02, 1.08);

  const UV_WHITE_UPPER = [0.25, 0.25];
  const UV_BLUE_OVERLAY = [0.75, 0.25];
  const UV_WHITE_MID = [0.25, 0.75];
  const UV_BLUE_SOLE = [0.75, 0.75];

  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  const pushTri = (a, b, c, uv, shade = 1.0) => {
    const base = positions.length / 3;
    positions.push(...a, ...b, ...c);
    uvs.push(...uv, ...uv, ...uv);
    colors.push(shade, shade, shade, shade, shade, shade, shade, shade, shade);
    indices.push(base, base + 1, base + 2);
  };
  const pushQuad = (a, b, c, d, uv, shade = 1.0) => {
    pushTri(a, b, c, uv, shade);
    pushTri(a, c, d, uv, shade);
  };

  const profile = [
    [0.0, 0.172, 'toe'],
    [0.044, 0.152, 'toe'],
    [0.056, 0.095, 'ball'],
    [0.048, 0.025, 'arch'],
    [0.045, -0.055, 'heel'],
    [0.0, -0.092, 'heel'],
    [-0.045, -0.055, 'heel'],
    [-0.048, 0.025, 'arch'],
    [-0.056, 0.095, 'ball'],
    [-0.044, 0.152, 'toe'],
  ];

  const N = profile.length;
  const soleRing0 = profile.map(([x, z, k]) => [x, k === 'arch' ? 0.009 : 0.0, z]);
  const soleRing1 = profile.map(([x, z, k]) => [
    x * 1.02,
    k === 'toe' ? 0.026 : k === 'heel' ? 0.028 : 0.022,
    z,
  ]);
  const soleRing2 = profile.map(([x, z]) => [x * 0.96, 0.032, z * 0.97]);

  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    const isToeFace = i === 0 || i === 9;
    const isHeelFace = i === 4 || i === 5;
    pushQuad(
      soleRing0[i],
      soleRing0[j],
      soleRing1[j],
      soleRing1[i],
      isToeFace || isHeelFace ? UV_BLUE_SOLE : UV_WHITE_MID,
      0.94
    );
    pushQuad(
      soleRing1[i],
      soleRing1[j],
      soleRing2[j],
      soleRing2[i],
      isToeFace ? UV_BLUE_SOLE : UV_WHITE_MID,
      1.0
    );
  }

  for (let i = 1; i < N - 1; i++) {
    pushTri(soleRing0[0], soleRing0[i + 1], soleRing0[i], UV_BLUE_SOLE, 0.65);
  }

  const upperLow = soleRing2;
  const upperMid = [
    [0.0, 0.056, 0.145],
    [0.038, 0.058, 0.128],
    [0.051, 0.072, 0.082],
    [0.047, 0.088, 0.020],
    [0.045, 0.095, -0.048],
    [0.0, 0.098, -0.080],
    [-0.045, 0.095, -0.048],
    [-0.047, 0.088, 0.020],
    [-0.051, 0.072, 0.082],
    [-0.038, 0.058, 0.128],
  ];

  const collarTop = [
    [0.0, 0.068, 0.112],
    [0.030, 0.078, 0.092],
    [0.038, 0.105, 0.050],
    [0.045, 0.136, 0.008],
    [0.044, 0.140, -0.042],
    [0.0, 0.132, -0.068],
    [-0.044, 0.140, -0.042],
    [-0.045, 0.136, 0.008],
    [-0.038, 0.105, 0.050],
    [-0.030, 0.078, 0.092],
  ];

  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    const isBlueLower = i === 2 || i === 7 || i === 4 || i === 5;
    pushQuad(
      upperLow[i],
      upperLow[j],
      upperMid[j],
      upperMid[i],
      isBlueLower ? UV_BLUE_OVERLAY : UV_WHITE_UPPER,
      isBlueLower ? 0.98 : 1.03
    );

    if (i !== 0 && i !== 9) {
      const isBlueCollar = i === 3 || i === 4 || i === 5 || i === 6;
      pushQuad(
        upperMid[i],
        upperMid[j],
        collarTop[j],
        collarTop[i],
        isBlueCollar ? UV_BLUE_OVERLAY : UV_WHITE_UPPER,
        0.99
      );
    }
  }

  pushQuad(upperMid[9], upperMid[0], collarTop[0], collarTop[9], UV_WHITE_UPPER, 1.04);
  pushQuad(upperMid[0], upperMid[1], collarTop[1], collarTop[0], UV_WHITE_UPPER, 1.04);

  const innerRim = collarTop.map(([x, y, z], idx) => {
    if (idx === 0 || idx === 1 || idx === 9) return [x * 0.72, y - 0.005, z];
    return [x * 0.78, y - 0.008, z * 0.85];
  });
  for (let i = 1; i < N - 1; i++) {
    const j = i + 1;
    if (j < N) {
      pushQuad(collarTop[i], collarTop[j], innerRim[j], innerRim[i], UV_BLUE_OVERLAY, 0.86);
    }
  }

  const tonguePts = [
    [-0.022, 0.068, 0.105],
    [0.022, 0.068, 0.105],
    [0.025, 0.145, 0.032],
    [-0.025, 0.145, 0.032],
  ];
  pushQuad(tonguePts[0], tonguePts[1], tonguePts[2], tonguePts[3], UV_BLUE_SOLE, 0.95);
  pushQuad(
    tonguePts[3],
    tonguePts[2],
    [0.024, 0.146, 0.022],
    [-0.024, 0.146, 0.022],
    UV_BLUE_SOLE,
    0.85
  );

  const shoeGeom = new THREE.BufferGeometry();
  shoeGeom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shoeGeom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  shoeGeom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  shoeGeom.setIndex(indices);
  shoeGeom.computeVertexNormals();

  const shoeMesh = new THREE.Mesh(shoeGeom, sneakerMat);
  shoeMesh.castShadow = true;
  shoeMesh.receiveShadow = true;
  shoeMesh.userData.part = 'Tênis';
  group.add(shoeMesh);

  const laceMat = new THREE.MeshStandardMaterial({
    color: palette.secondary,
    flatShading: true,
    roughness: 0.8,
  });
  for (let k = 0; k < 5; k++) {
    const t = k / 4;
    const ly = THREE.MathUtils.lerp(0.078, 0.130, t);
    const lz = THREE.MathUtils.lerp(0.098, 0.044, t);
    const lw = THREE.MathUtils.lerp(0.046, 0.056, t);
    const lace = new THREE.Mesh(new THREE.BoxGeometry(lw, 0.0055, 0.008), laceMat);
    lace.position.set(0, ly, lz);
    lace.rotation.x = -0.68;
    lace.castShadow = true;
    lace.userData.part = 'Tênis';
    group.add(lace);
  }

  return group;
}

/**
 * Cria o Modelo Oficial NBU (Mix Aprovado) com rig hierarquico completo e bola de basquete.
 */
export function createNbuOfficialPlayer({
  clubKey = 'REFERENCIA',
  kit = 'home', // 'home' (titular) | 'away' (reserva / cores invertidas)
  skinToneKey = 'busto',
  hairStyle = 'curto',
  hairColorKey = 'preto',
  expression = 'focado',
  jerseyNumber = 11,
} = {}) {
  const basePalette = CLUB_PALETTES[clubKey] || CLUB_PALETTES.REFERENCIA;
  // Se kit === 'away', inverte cor dominante (secondary) com cor de detalhe (primary)!
  const palette =
    kit === 'away'
      ? { ...basePalette, primary: basePalette.secondary, secondary: basePalette.primary }
      : basePalette;
  const skinHex = (SKIN_TONES[skinToneKey] && SKIN_TONES[skinToneKey].hex) || palette.skinBase;
  const hairColorHex = (HAIR_COLORS[hairColorKey] && HAIR_COLORS[hairColorKey].hex) || '#241c17';
  const skinBase = new THREE.Color(skinHex);

  const root = new THREE.Group();
  root.name = 'NBU_Player_Official_Rig';

  const torsoTex = createUnifiedTorsoTexture(palette, skinHex, jerseyNumber);
  const waistTex = createWaistbandTexture(palette);
  const shortsTex = createShortsTexture(palette);
  const sockTex = createSockTexture();
  const sneakerTex = createSneakerTexture(palette);
  const ballTex = createBasketballTexture();
  let faceTex = createBustoFaceTexture(skinHex, expression);

  const skinMat = createSkinMaterial();
  const torsoMat = createClothMaterial(torsoTex);
  const waistMat = createClothMaterial(waistTex);
  const shortsMat = createClothMaterial(shortsTex, { doubleSide: true });
  const sockMat = createClothMaterial(sockTex);
  const sneakerMat = createClothMaterial(sneakerTex);
  const hairMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0.0,
  });
  const browMat = new THREE.MeshStandardMaterial({
    color: '#221914',
    flatShading: true,
    roughness: 0.88,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    vertexColors: true,
    flatShading: true,
    roughness: 0.72,
    metalness: 0.02,
  });
  const ballMat = new THREE.MeshStandardMaterial({
    map: ballTex,
    flatShading: true,
    roughness: 0.65,
    metalness: 0.02,
  });

  // Hierarquia articulada (rig)
  const hips = new THREE.Group();
  hips.position.set(0, 0.90, 0);
  root.add(hips);

  // Cos do calcao preso nos quadris
  hips.add(buildWaistband(waistMat));

  // Tronco articulado em 2 segmentos: abdomen (em hips) -> chest/peitoral (pivo em y = 0.225 -> world 1.125)
  const { abdomenMesh, chestMesh } = buildArticulatedTorsoMeshes(torsoMat);
  const abdomen = new THREE.Group();
  abdomen.add(abdomenMesh);
  hips.add(abdomen);

  const chest = new THREE.Group();
  chest.position.set(0, 0.225, 0);
  chest.add(chestMesh);
  abdomen.add(chest);

  // Pescoco + Cabeca + Cabelo modular presos no peitoral (chest)
  const { neckGroup, skullGroup, browGroup } = buildReferenceBustoHead(
    skinBase,
    skinMat,
    faceMat,
    browMat,
    hairStyle,
    hairColorHex
  );
  chest.add(neckGroup);

  // Bracos articulados (+1 esquerdo, -1 direito) presos no peitoral (chest)
  const armL = buildArticulatedArm(1, skinBase, skinMat);
  const armR = buildArticulatedArm(-1, skinBase, skinMat);
  chest.add(armL.shoulderGroup, armR.shoulderGroup);

  // Pernas articuladas (+1 esquerda, -1 direita)
  const legL = buildArticulatedLeg(1, skinBase, skinMat, shortsMat, sockMat, sneakerMat, palette);
  const legR = buildArticulatedLeg(-1, skinBase, skinMat, shortsMat, sockMat, sneakerMat, palette);
  hips.add(legL.hipGroup, legR.hipGroup);

  // Bola de basquete oficial (raio 0.122m)
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.122, 14, 10), ballMat);
  ball.castShadow = true;
  ball.receiveShadow = true;
  ball.visible = false;
  ball.userData.part = 'Bola';
  root.add(ball);

  let currentExpr = expression;
  const setExpression = (nextExpr) => {
    if (nextExpr === currentExpr && faceMat.map) return;
    currentExpr = nextExpr;
    const nextTex = createBustoFaceTexture(skinHex, nextExpr);
    faceMat.map = nextTex;
    faceMat.needsUpdate = true;
    if (faceTex) faceTex.dispose();
    faceTex = nextTex;

    const tilt =
      nextExpr === 'esforco' ? 0.18 :
      nextExpr === 'intenso' ? 0.22 :
      nextExpr === 'comemoracao' ? -0.06 : 0.07;
    const yOff = nextExpr === 'comemoracao' ? 0.005 : 0;
    browGroup.children.forEach((b, idx) => {
      const s = idx === 0 ? -1 : 1;
      b.rotation.z = s * tilt;
      b.position.y = 0.134 + yOff;
    });
  };
  setExpression(expression);

  const rig = {
    root,
    hips,
    abdomen,
    chest,
    torso: chest,
    neck: neckGroup,
    head: skullGroup,
    shoulderL: armL.shoulderGroup,
    elbowL: armL.elbowGroup,
    wristL: armL.wristGroup,
    shoulderR: armR.shoulderGroup,
    elbowR: armR.elbowGroup,
    wristR: armR.wristGroup,
    hipL: legL.hipGroup,
    kneeL: legL.kneeGroup,
    ankleL: legL.ankleGroup,
    hipR: legR.hipGroup,
    kneeR: legR.kneeGroup,
    ankleR: legR.ankleGroup,
    ball,
    setExpression,
  };

  // Calcular estatisticas apenas do atleta (sem contar a bola)
  ball.visible = false;
  const stats = computeModelStats(hips);

  return {
    group: root,
    rig,
    skullGroup,
    stats,
    setExpression,
  };
}
