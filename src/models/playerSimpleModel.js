import * as THREE from 'three';
import {
  buildSculptedLoft,
  createSkinMaterial,
  createClothMaterial,
  computeModelStats,
} from './playerBuilder.js';
import {
  CLUB_PALETTES,
  createUnifiedTorsoTexture,
  createWaistbandTexture,
  createShortsTexture,
  createSockTexture,
  createSneakerTexture,
  createHairTexture,
  createFaceTexture,
} from '../textures/playerTextures.js';

function skinShade(baseColor, mul) {
  return baseColor.clone().multiplyScalar(mul);
}

/**
 * Linha central exata da perna para alinhamento perfeito entre canela, meia e tenis.
 */
function legCenterAtY(side, y) {
  const s = side;
  const ankleX = s * 0.272;
  const ankleZ = s === -1 ? 0.022 : -0.005;
  const kneeX = s * 0.205;
  const kneeZ = s === -1 ? 0.058 : 0.042;
  const thighX = s * 0.145;
  const thighZ = 0.018;

  if (y <= 0.505) {
    const t = THREE.MathUtils.clamp((y - 0.132) / (0.505 - 0.132), 0, 1);
    return [
      THREE.MathUtils.lerp(ankleX, kneeX, t),
      y,
      THREE.MathUtils.lerp(ankleZ, kneeZ, t),
    ];
  }
  const t = THREE.MathUtils.clamp((y - 0.505) / (0.645 - 0.505), 0, 1);
  return [
    THREE.MathUtils.lerp(kneeX, thighX, t),
    y,
    THREE.MathUtils.lerp(kneeZ, thighZ, t),
  ];
}

/**
 * Braco simplificado (6 segmentos radiais x 7 aneis), conectado direto na cava sem vao.
 */
function buildSimpleArm(side, skinBase, skinMat) {
  const s = side;
  const wrist = new THREE.Vector3(s * 0.352, 0.870, 0.086);
  const spec = [
    { pos: wrist, rx: 0.029, rz: 0.024, shade: 0.96 },
    { pos: new THREE.Vector3(s * 0.330, 0.975, 0.042), rx: 0.048, rz: 0.044, shade: 1.05 },
    { pos: new THREE.Vector3(s * 0.295, 1.090, -0.016), rx: 0.043, rz: 0.045, shade: 0.91 },
    { pos: new THREE.Vector3(s * 0.270, 1.190, -0.020), rx: 0.057, rz: 0.061, shade: 1.07 },
    { pos: new THREE.Vector3(s * 0.234, 1.310, -0.012), rx: 0.068, rz: 0.067, shade: 1.09 },
    { pos: new THREE.Vector3(s * 0.194, 1.358, -0.006), rx: 0.064, rz: 0.062, shade: 1.02 },
    { pos: new THREE.Vector3(s * 0.146, 1.372, -0.004), rx: 0.048, rz: 0.050, shade: 0.88 },
  ];

  const rings = spec.map((r) => ({
    center: [r.pos.x, r.pos.y, r.pos.z],
    rx: r.rx,
    rz: r.rz,
    forward: [0, 0, 1],
    profile: (theta) => {
      const isOuter = s * Math.sin(theta) > 0;
      const isFront = Math.cos(theta) < 0;
      return { shade: r.shade * (isOuter ? 1.04 : 0.92) * (isFront ? 1.03 : 0.93) };
    },
    color: () => skinShade(skinBase, 1.0),
  }));

  const mesh = buildSculptedLoft({
    rings,
    radialSegments: 6,
    capBottom: true,
    capTop: true,
    material: skinMat,
  });
  mesh.userData.part = 'Braços';
  return { mesh, wristPos: wrist };
}

/**
 * Mao simplificada proporcional ao antebraco (~20cm), sem frestas no pulso.
 */
function buildSimpleHand(side, wristPos, skinBase, skinMat) {
  const s = side;
  const handGroup = new THREE.Group();
  handGroup.position.copy(wristPos);
  handGroup.rotation.set(0.14, s * 0.24, s * -0.14);
  handGroup.scale.set(1.20, 1.28, 1.24);

  const handRings = [
    { center: [-s * 0.036, -0.142, 0.012], rx: 0.010, rz: 0.032, shade: 0.92 },
    { center: [-s * 0.016, -0.106, 0.010], rx: 0.013, rz: 0.038, shade: 1.00 },
    { center: [0, -0.066, 0.007], rx: 0.016, rz: 0.042, shade: 1.04 },
    { center: [0, -0.022, 0.003], rx: 0.019, rz: 0.036, shade: 1.00 },
    { center: [0, 0.015, 0.0], rx: 0.024, rz: 0.020, shade: 0.94 },
  ].map((r) => ({
    ...r,
    forward: [0, 0, 1],
    color: () => skinShade(skinBase, 1.0),
  }));

  const mitt = buildSculptedLoft({
    rings: handRings,
    radialSegments: 6,
    capBottom: true,
    capTop: true,
    material: skinMat,
  });
  mitt.userData.part = 'Mãos';
  handGroup.add(mitt);

  const thumbRings = [
    { center: [-s * 0.023, -0.072, 0.058], rx: 0.0085, rz: 0.0095, shade: 0.98 },
    { center: [-s * 0.014, -0.046, 0.048], rx: 0.0105, rz: 0.0115, shade: 1.03 },
    { center: [-s * 0.006, -0.022, 0.036], rx: 0.0115, rz: 0.0125, shade: 0.96 },
  ].map((r) => ({
    ...r,
    forward: [0, 0, 1],
    color: () => skinShade(skinBase, 1.0),
  }));
  const thumb = buildSculptedLoft({
    rings: thumbRings,
    radialSegments: 4,
    capBottom: true,
    capTop: false,
    material: skinMat,
  });
  thumb.userData.part = 'Mãos';
  handGroup.add(thumb);

  return handGroup;
}

/**
 * Perna simplificada alinhada com legCenterAtY.
 */
function buildSimpleLeg(side, skinBase, skinMat) {
  const s = side;
  const spec = [
    { y: 0.240, rx: 0.043, rz: 0.044, shade: 0.92, kind: 'ankle' },
    { y: 0.375, rx: 0.062, rz: 0.066, shade: 1.06, kind: 'calf' },
    { y: 0.468, rx: 0.056, rz: 0.060, shade: 0.96, kind: 'subKnee' },
    { y: 0.505, rx: 0.058, rz: 0.063, shade: 1.07, kind: 'knee' },
    { y: 0.578, rx: 0.070, rz: 0.073, shade: 0.95, kind: 'thigh' },
    { y: 0.645, rx: 0.078, rz: 0.079, shade: 0.80, kind: 'top' },
  ];

  const rings = spec.map((r) => ({
    center: legCenterAtY(s, r.y),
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

  const mesh = buildSculptedLoft({
    rings,
    radialSegments: 6,
    capBottom: false,
    capTop: false,
    material: skinMat,
  });
  mesh.userData.part = 'Pernas';
  const anklePt = legCenterAtY(s, 0.132);
  return { mesh, anklePos: new THREE.Vector3(anklePt[0], anklePt[1], anklePt[2]) };
}

/**
 * Meia simplificada alinhada 100% com a canela (legCenterAtY).
 */
function buildSimpleSock(side, sockMat) {
  const s = side;
  const rings = [
    { y: 0.125, rx: 0.045, rz: 0.048, shade: 0.90, vCoord: 0.0 },
    { y: 0.210, rx: 0.046, rz: 0.047, shade: 0.99, vCoord: 0.55 },
    { y: 0.288, rx: 0.049, rz: 0.050, shade: 1.03, vCoord: 0.98 },
  ].map((r) => ({
    center: legCenterAtY(s, r.y),
    rx: r.rx,
    rz: r.rz,
    shade: r.shade,
    vCoord: r.vCoord,
    forward: [0, 0, 1],
    color: () => [1, 1, 1],
  }));

  const mesh = buildSculptedLoft({
    rings,
    radialSegments: 6,
    capBottom: false,
    capTop: false,
    material: sockMat,
  });
  mesh.userData.part = 'Meias';
  return mesh;
}

/**
 * Tenis simplificado (perfil de 6 pontos, 3 niveis, paineis limpos).
 */
function buildSimpleSneaker(side, anklePos, sneakerMat) {
  const s = side;
  const group = new THREE.Group();
  group.position.set(anklePos.x, 0, anklePos.z);
  group.rotation.y = s === -1 ? -0.44 : 0.16;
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

  const prof = [
    [0.0, 0.168, 'toe'],
    [0.052, 0.105, 'ball'],
    [0.046, -0.055, 'heel'],
    [0.0, -0.090, 'heel'],
    [-0.046, -0.055, 'heel'],
    [-0.052, 0.105, 'ball'],
  ];
  const N = prof.length;

  const r0 = prof.map(([x, z]) => [x, 0.0, z]);
  const r1 = prof.map(([x, z, k]) => [x * 1.02, k === 'toe' ? 0.028 : 0.025, z]);
  const r2 = [
    [0.0, 0.058, 0.135],
    [0.046, 0.082, 0.065],
    [0.044, 0.132, -0.042],
    [0.0, 0.130, -0.072],
    [-0.044, 0.132, -0.042],
    [-0.046, 0.082, 0.065],
  ];

  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    const isBlueSole = i === 0 || i === 5 || i === 2 || i === 3;
    pushQuad(r0[i], r0[j], r1[j], r1[i], isBlueSole ? UV_BLUE_SOLE : UV_WHITE_MID, 0.95);
    const isBlueUpper = i === 1 || i === 2 || i === 3 || i === 4;
    pushQuad(r1[i], r1[j], r2[j], r2[i], isBlueUpper ? UV_BLUE_OVERLAY : UV_WHITE_UPPER, 1.0);
  }

  for (let i = 1; i < N - 1; i++) {
    pushTri(r0[0], r0[i + 1], r0[i], UV_BLUE_SOLE, 0.65);
    pushTri(r2[0], r2[i], r2[i + 1], UV_BLUE_OVERLAY, 0.92);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  const mesh = new THREE.Mesh(geom, sneakerMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.part = 'Tênis';
  group.add(mesh);

  return group;
}

/**
 * Calcao simplificado com cos limpo (waistMat sem faixa na frente) e 8 segmentos por perna.
 */
function buildSimpleShorts(waistMat, shortsMat) {
  const group = new THREE.Group();

  const waistRings = [
    { center: [0, 0.765, 0.012], rx: 0.168, rz: 0.124, shade: 0.90, vCoord: 0.15 },
    { center: [0, 0.860, 0.004], rx: 0.172, rz: 0.124, shade: 0.96, vCoord: 0.65 },
    { center: [0, 0.942, 0.0], rx: 0.160, rz: 0.115, shade: 1.02, vCoord: 1.0 },
  ].map((r) => ({ ...r, forward: [0, 0, 1], color: () => [1, 1, 1] }));

  const waist = buildSculptedLoft({
    rings: waistRings,
    radialSegments: 8,
    capBottom: true,
    capTop: true,
    material: waistMat,
  });
  waist.userData.part = 'Calção';
  group.add(waist);

  for (const side of [-1, 1]) {
    const s = side;
    const kneeX = s * 0.200;
    const kneeZ = s === -1 ? 0.044 : 0.032;
    const hipX = s * 0.082;
    const hipZ = 0.006;

    const lerpPt = (t) => [
      THREE.MathUtils.lerp(kneeX, hipX, t),
      THREE.MathUtils.lerp(0.550, 0.895, t),
      THREE.MathUtils.lerp(kneeZ, hipZ, t),
    ];

    const legRings = [
      { t: 0.0, rx: 0.128, rz: 0.130, shade: 0.97, vCoord: 0.0 },
      { t: 0.45, rx: 0.116, rz: 0.116, shade: 1.01, vCoord: 0.42 },
      { t: 1.0, rx: 0.106, rz: 0.107, shade: 0.95, vCoord: 0.88 },
    ].map((r) => ({
      center: lerpPt(r.t),
      rx: r.rx,
      rz: r.rz,
      forward: [0, 0, 1],
      vCoord: r.vCoord,
      color: () => [1, 1, 1],
    }));

    const legMesh = buildSculptedLoft({
      rings: legRings,
      radialSegments: 8,
      capBottom: false,
      capTop: false,
      uOffset: s === 1 ? 0.25 : -0.25,
      material: shortsMat,
    });
    legMesh.userData.part = 'Calção';
    group.add(legMesh);
  }

  return group;
}

/**
 * Tronco simplificado unificado: peitoral com menos subdivisoes atuando como regata ajustada.
 */
function buildSimpleUnifiedTorso(torsoMat) {
  const spec = [
    { y: 0.915, z: 0.000, rx: 0.156, rz: 0.110, shade: 0.88, v: 0.00 },
    { y: 0.960, z: 0.003, rx: 0.168, rz: 0.120, shade: 0.98, v: 0.08 },
    { y: 1.155, z: 0.008, rx: 0.184, rz: 0.128, shade: 1.03, v: 0.45 },
    { y: 1.295, z: 0.006, rx: 0.192, rz: 0.128, shade: 1.04, v: 0.70 },
    { y: 1.402, z: -0.002, rx: 0.166, rz: 0.104, shade: 1.01, v: 0.89 },
    { y: 1.456, z: -0.008, rx: 0.072, rz: 0.066, shade: 0.94, v: 1.00 },
  ];

  const rings = spec.map((r, rIdx) => ({
    center: [0, r.y, r.z],
    rx: r.rx,
    rz: r.rz,
    forward: [0, 0, 1],
    vCoord: r.v,
    profile: (theta) => {
      const cosT = Math.cos(theta);
      let dz = 0;
      if ((rIdx === 2 || rIdx === 3) && cosT < -0.2) dz += 0.007;
      return { dz, shade: r.shade };
    },
    color: () => [1, 1, 1],
  }));

  const mesh = buildSculptedLoft({
    rings,
    radialSegments: 10,
    capBottom: false,
    capTop: false,
    material: torsoMat,
  });
  mesh.userData.part = 'Tronco/Camisa';
  return mesh;
}

/**
 * Cabeca simplificada com pescoco curto proporcional e Hi-Top Fade.
 */
function buildSimpleHead(skinBase, skinMat, faceMat, hairMat) {
  const headRoot = new THREE.Group();
  headRoot.position.set(0, 1.435, -0.008);

  const neckRings = [
    { center: [0, -0.014, 0.0], rx: 0.072, rz: 0.066, shade: 0.94 },
    { center: [0, 0.092, 0.010], rx: 0.058, rz: 0.058, shade: 0.88 },
  ].map((r) => ({
    ...r,
    forward: [0, 0, 1],
    color: () => skinShade(skinBase, 1.0),
  }));

  const neckMesh = buildSculptedLoft({
    rings: neckRings,
    radialSegments: 6,
    capBottom: false,
    capTop: false,
    material: skinMat,
  });
  neckMesh.userData.part = 'Cabeça';
  headRoot.add(neckMesh);

  const skullGroup = new THREE.Group();
  skullGroup.position.set(0, 0.072, 0.012);
  headRoot.add(skullGroup);

  const headSpec = [
    { y: 0.004, z: 0.014, rx: 0.054, rz: 0.068, shade: 0.96, v: 0.14, kind: 'chin' },
    { y: 0.056, z: 0.008, rx: 0.074, rz: 0.085, shade: 1.03, v: 0.345, kind: 'lips' },
    { y: 0.098, z: 0.005, rx: 0.078, rz: 0.090, shade: 1.05, v: 0.52, kind: 'nose' },
    { y: 0.138, z: 0.002, rx: 0.079, rz: 0.092, shade: 1.07, v: 0.665, kind: 'brow' },
    { y: 0.194, z: -0.003, rx: 0.072, rz: 0.088, shade: 0.99, v: 0.87, kind: 'hairline' },
    { y: 0.214, z: -0.006, rx: 0.056, rz: 0.074, shade: 0.92, v: 0.98, kind: 'crown' },
  ];

  const skullRings = headSpec.map((r) => ({
    center: [0, r.y, r.z],
    rx: r.rx,
    rz: r.rz,
    forward: [0, 0, 1],
    vCoord: r.v,
    profile: (theta) => {
      const cosT = Math.cos(theta);
      const absX = Math.abs(Math.sin(theta));
      let dz = 0;
      if (cosT < 0) {
        if (r.kind === 'nose' && absX < 0.24) dz += 0.017;
        if (r.kind === 'brow' && absX < 0.60) dz += 0.010 * (-cosT);
      }
      return { dz, shade: r.shade };
    },
    color: () => [1, 1, 1],
  }));

  const skullMesh = buildSculptedLoft({
    rings: skullRings,
    radialSegments: 8,
    capBottom: true,
    capTop: true,
    material: faceMat,
  });
  skullMesh.userData.part = 'Cabeça';
  skullGroup.add(skullMesh);

  const earGeo = new THREE.BoxGeometry(0.014, 0.036, 0.022);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    const count = ear.geometry.attributes.position.count;
    const cols = new Float32Array(count * 3);
    const c = skinShade(skinBase, 0.94);
    for (let i = 0; i < count; i++) {
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }
    ear.geometry.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    ear.position.set(s * 0.080, 0.107, -0.006);
    ear.userData.part = 'Cabeça';
    skullGroup.add(ear);
  }

  const hairRings = [
    { center: [0, 0.186, -0.003], rx: 0.072, rz: 0.086, shade: 0.96 },
    { center: [0, 0.252, 0.0], rx: 0.074, rz: 0.086, shade: 1.05 },
  ].map((r) => ({
    ...r,
    forward: [0, 0, 1],
    profile: (theta) => ({ rzScale: Math.cos(theta) < -0.5 ? 0.91 : 1.0 }),
    color: () => [1, 1, 1],
  }));

  const hairMesh = buildSculptedLoft({
    rings: hairRings,
    radialSegments: 8,
    capBottom: false,
    capTop: true,
    material: hairMat,
  });
  hairMesh.userData.part = 'Cabelo';
  skullGroup.add(hairMesh);

  return { headRoot, skullGroup };
}

/**
 * Cria o modelo Exemplo 2: Versao Simplificada (menos poligonos, otimizado).
 */
export function createSimplePlayer({
  clubKey = 'REFERENCIA',
  expression = 'focado',
  pose = 'referencia',
} = {}) {
  const palette = CLUB_PALETTES[clubKey] || CLUB_PALETTES.REFERENCIA;
  const skinBase = new THREE.Color(palette.skinBase);

  const root = new THREE.Group();
  root.name = 'NBU_Player_Simplified';

  const torsoTex = createUnifiedTorsoTexture(palette);
  const waistTex = createWaistbandTexture(palette);
  const shortsTex = createShortsTexture(palette);
  const sockTex = createSockTexture();
  const sneakerTex = createSneakerTexture(palette);
  const hairTex = createHairTexture();
  let faceTex = createFaceTexture(palette.skinBase, expression);

  const skinMat = createSkinMaterial();
  const torsoMat = createClothMaterial(torsoTex);
  const waistMat = createClothMaterial(waistTex);
  const shortsMat = createClothMaterial(shortsTex, { doubleSide: true });
  const sockMat = createClothMaterial(sockTex);
  const sneakerMat = createClothMaterial(sneakerTex);
  const hairMat = createClothMaterial(hairTex);
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    vertexColors: true,
    flatShading: true,
    roughness: 0.72,
    metalness: 0.02,
  });

  root.add(buildSimpleUnifiedTorso(torsoMat));
  root.add(buildSimpleShorts(waistMat, shortsMat));

  for (const side of [-1, 1]) {
    const { mesh: armMesh, wristPos } = buildSimpleArm(side, skinBase, skinMat);
    root.add(armMesh);
    root.add(buildSimpleHand(side, wristPos, skinBase, skinMat));
  }

  for (const side of [-1, 1]) {
    const { mesh: legMesh, anklePos } = buildSimpleLeg(side, skinBase, skinMat);
    root.add(legMesh);
    root.add(buildSimpleSock(side, sockMat));
    root.add(buildSimpleSneaker(side, anklePos, sneakerMat));
  }

  const { headRoot, skullGroup } = buildSimpleHead(skinBase, skinMat, faceMat, hairMat);
  root.add(headRoot);

  const applyPose = (poseMode) => {
    if (poseMode === 'referencia') {
      skullGroup.rotation.set(0.02, 0.25, 0);
      root.rotation.set(0, -0.14, 0);
    } else {
      skullGroup.rotation.set(0, 0, 0);
      root.rotation.set(0, 0, 0);
    }
  };
  applyPose(pose);

  const setExpression = (nextExpr) => {
    const nextTex = createFaceTexture(palette.skinBase, nextExpr);
    faceMat.map = nextTex;
    faceMat.needsUpdate = true;
    if (faceTex) faceTex.dispose();
    faceTex = nextTex;
  };

  const stats = computeModelStats(root);

  return {
    group: root,
    skullGroup,
    stats,
    setExpression,
    applyPose,
  };
}
