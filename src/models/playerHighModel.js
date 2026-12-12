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

function skinShadeColor(baseColor, mul, warmShift = 0) {
  const c = baseColor.clone().multiplyScalar(mul);
  if (warmShift !== 0) {
    c.r = Math.min(1, c.r + warmShift * 0.045);
    c.g = Math.min(1, c.g + warmShift * 0.018);
  }
  return c;
}

/**
 * Linha central exata da perna do joelho ate o tornozelo para alinhamento perfeito entre canela, meia e tenis.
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
 * Braco esquerdo (+1) ou direito (-1) continuo: encaixado dentro da cava do tronco.
 */
function buildHighArm(side, skinBase, skinMat) {
  const s = side;

  const shoulderSocket = new THREE.Vector3(s * 0.148, 1.372, -0.004);
  const shoulder = new THREE.Vector3(s * 0.194, 1.358, -0.006);
  const deltoidMid = new THREE.Vector3(s * 0.234, 1.310, -0.012);
  const bicepTop = new THREE.Vector3(s * 0.252, 1.250, -0.018);
  const bicepMid = new THREE.Vector3(s * 0.270, 1.190, -0.020);
  const elbowTop = new THREE.Vector3(s * 0.286, 1.132, -0.022);
  const elbow = new THREE.Vector3(s * 0.295, 1.090, -0.016);
  const foreTop = new THREE.Vector3(s * 0.312, 1.040, 0.010);
  const foreMid = new THREE.Vector3(s * 0.328, 0.980, 0.040);
  const foreLow = new THREE.Vector3(s * 0.342, 0.922, 0.066);
  const wrist = new THREE.Vector3(s * 0.352, 0.870, 0.086);

  const ringSpecs = [
    { pos: wrist, rx: 0.029, rz: 0.024, shade: 0.96, kind: 'wrist' },
    { pos: foreLow, rx: 0.037, rz: 0.033, shade: 1.00, kind: 'foreLow' },
    { pos: foreMid, rx: 0.048, rz: 0.045, shade: 1.06, kind: 'foreMid' },
    { pos: foreTop, rx: 0.052, rz: 0.049, shade: 1.04, kind: 'foreTop' },
    { pos: elbow, rx: 0.043, rz: 0.045, shade: 0.91, kind: 'elbow' },
    { pos: elbowTop, rx: 0.047, rz: 0.048, shade: 0.96, kind: 'elbowTop' },
    { pos: bicepMid, rx: 0.058, rz: 0.063, shade: 1.07, kind: 'bicep' },
    { pos: bicepTop, rx: 0.055, rz: 0.058, shade: 0.99, kind: 'bicepTop' },
    { pos: deltoidMid, rx: 0.069, rz: 0.068, shade: 1.09, kind: 'deltoid' },
    { pos: shoulder, rx: 0.065, rz: 0.063, shade: 1.03, kind: 'shoulder' },
    { pos: shoulderSocket, rx: 0.048, rz: 0.050, shade: 0.88, kind: 'socket' },
  ];

  const rings = ringSpecs.map((spec) => ({
    center: [spec.pos.x, spec.pos.y, spec.pos.z],
    rx: spec.rx,
    rz: spec.rz,
    forward: [0, 0, 1],
    profile: (theta) => {
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const isOuter = s * sinT > 0;
      const isFront = cosT < 0;

      let rScale = 1.0;
      let dz = 0;
      if (spec.kind === 'deltoid' && isOuter) {
        rScale = 1.12;
      } else if (spec.kind === 'bicep') {
        if (isFront) dz += 0.008;
        else dz -= 0.006;
      } else if (spec.kind === 'elbow' && !isFront) {
        dz -= 0.007;
      } else if (spec.kind === 'foreMid' && isOuter) {
        rScale = 1.08;
      }

      const facetContrast = (isOuter ? 1.04 : 0.92) * (isFront ? 1.03 : 0.93);
      return { rScale, dz, shade: spec.shade * facetContrast };
    },
    color: () => skinShadeColor(skinBase, 1.0, 0.25),
  }));

  const mesh = buildSculptedLoft({
    rings,
    radialSegments: 10,
    capBottom: true,
    capTop: true,
    symmetricDiagonals: true,
    material: skinMat,
  });
  mesh.userData.part = 'Braços';
  return { mesh, wristPos: wrist };
}

/**
 * Mao atletica proporcional ao antebraco (~20cm da base ao dedo medio), sem frestas no pulso.
 */
function buildHighHand(side, wristPos, skinBase, skinMat) {
  const s = side;
  const handGroup = new THREE.Group();
  handGroup.position.copy(wristPos);
  handGroup.rotation.set(0.14, s * 0.24, s * -0.14);
  handGroup.scale.set(1.20, 1.28, 1.24);

  const palmRings = [
    { center: [0, -0.078, 0.008], rx: 0.014, rz: 0.039, shade: 0.97 },
    { center: [0, -0.046, 0.006], rx: 0.016, rz: 0.043, shade: 1.04 },
    { center: [0, -0.015, 0.002], rx: 0.019, rz: 0.036, shade: 1.00 },
    { center: [0, 0.015, 0.0], rx: 0.024, rz: 0.020, shade: 0.94 },
  ].map((r) => ({
    ...r,
    forward: [0, 0, 1],
    profile: (theta) => {
      const towardInner = s * Math.sin(theta) < 0;
      return { shade: r.shade * (towardInner ? 0.90 : 1.05) };
    },
    color: () => skinShadeColor(skinBase, 1.0, 0.18),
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
        shade: 1.04 - t * 0.06,
        color: () => skinShadeColor(skinBase, 1.0 - t * 0.03, 0.2),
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
 * Perna exposta compartilhando exatamente a linha central legCenterAtY com a meia.
 */
function buildHighLeg(side, skinBase, skinMat) {
  const s = side;

  const spec = [
    { y: 0.240, rx: 0.043, rz: 0.044, shade: 0.92, kind: 'ankle' },
    { y: 0.312, rx: 0.052, rz: 0.054, shade: 0.97, kind: 'achilles' },
    { y: 0.388, rx: 0.064, rz: 0.068, shade: 1.07, kind: 'calfPeak' },
    { y: 0.448, rx: 0.059, rz: 0.063, shade: 1.01, kind: 'calfTop' },
    { y: 0.488, rx: 0.056, rz: 0.060, shade: 0.95, kind: 'subKnee' },
    { y: 0.505, rx: 0.058, rz: 0.063, shade: 1.08, kind: 'knee' },
    { y: 0.554, rx: 0.066, rz: 0.070, shade: 0.99, kind: 'supraKnee' },
    { y: 0.606, rx: 0.075, rz: 0.077, shade: 0.90, kind: 'distalThigh' },
    { y: 0.645, rx: 0.079, rz: 0.080, shade: 0.78, kind: 'hiddenThigh' },
  ];

  const rings = spec.map((r) => ({
    center: legCenterAtY(s, r.y),
    rx: r.rx,
    rz: r.rz,
    forward: [0, 0, 1],
    profile: (theta) => {
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const isFront = cosT < 0;
      const isBack = cosT > 0;
      const isOuter = s * sinT > 0;
      let dz = 0;
      let rScale = 1.0;

      if (r.kind === 'knee' && isFront) dz += 0.012;
      else if (r.kind === 'calfPeak') {
        if (isBack) dz -= 0.014;
        if (isOuter) rScale = 1.05;
      } else if (r.kind === 'achilles' && isFront) dz += 0.004;

      const facetBoost = (isFront ? 1.05 : 0.91) * (isOuter ? 1.04 : 0.93);
      return { dz, rScale, shade: r.shade * facetBoost };
    },
    color: () => skinShadeColor(skinBase, 1.0, 0.2),
  }));

  const mesh = buildSculptedLoft({
    rings,
    radialSegments: 10,
    capBottom: false,
    capTop: false,
    material: skinMat,
  });
  mesh.userData.part = 'Pernas';
  const anklePt = legCenterAtY(s, 0.132);
  return { mesh, anklePos: new THREE.Vector3(anklePt[0], anklePt[1], anklePt[2]) };
}

/**
 * Meia canelada branca alinhada 100% com a canela (legCenterAtY).
 */
function buildHighSock(side, sockMat) {
  const s = side;
  const rings = [
    { y: 0.125, rx: 0.045, rz: 0.049, shade: 0.90, vCoord: 0.0 },
    { y: 0.180, rx: 0.044, rz: 0.046, shade: 0.97, vCoord: 0.35 },
    { y: 0.240, rx: 0.047, rz: 0.048, shade: 1.01, vCoord: 0.72 },
    { y: 0.284, rx: 0.050, rz: 0.051, shade: 1.03, vCoord: 0.92 },
    { y: 0.289, rx: 0.044, rz: 0.045, shade: 0.88, vCoord: 1.0 },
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
    radialSegments: 10,
    capBottom: false,
    capTop: false,
    material: sockMat,
  });
  mesh.userData.part = 'Meias';
  return mesh;
}

/**
 * Tenis retro de cano alto com paineis limpos e 5 cadarcos modelados.
 */
function buildHighSneaker(side, anklePos, sneakerMat, palette) {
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
    const isBlueBottom = isToeFace || isHeelFace;
    pushQuad(
      soleRing0[i],
      soleRing0[j],
      soleRing1[j],
      soleRing1[i],
      isBlueBottom ? UV_BLUE_SOLE : UV_WHITE_MID,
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
    const isBlueLowerPanel = i === 2 || i === 7 || i === 4 || i === 5;
    pushQuad(
      upperLow[i],
      upperLow[j],
      upperMid[j],
      upperMid[i],
      isBlueLowerPanel ? UV_BLUE_OVERLAY : UV_WHITE_UPPER,
      isBlueLowerPanel ? 0.98 : 1.03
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
 * Calcao largo com volume (ao contrario da camisa ajustada), cos limpo e fenda lateral.
 */
function buildHighShorts(waistMat, shortsMat, palette) {
  const group = new THREE.Group();

  const waistRings = [
    { center: [0, 0.755, 0.014], rx: 0.168, rz: 0.125, shade: 0.88, vCoord: 0.05 },
    { center: [0, 0.825, 0.006], rx: 0.175, rz: 0.126, shade: 0.95, vCoord: 0.45 },
    { center: [0, 0.892, 0.002], rx: 0.166, rz: 0.119, shade: 1.00, vCoord: 0.78 },
    { center: [0, 0.942, 0.0], rx: 0.160, rz: 0.115, shade: 1.03, vCoord: 1.00 },
  ].map((r) => ({
    ...r,
    forward: [0, 0, 1],
    profile: (theta) => ({ rScale: 1 + 0.02 * Math.cos(theta * 8) }),
    color: () => [1, 1, 1],
  }));

  const waistMesh = buildSculptedLoft({
    rings: waistRings,
    radialSegments: 16,
    capBottom: true,
    capTop: true,
    material: waistMat,
  });
  waistMesh.userData.part = 'Calção';
  group.add(waistMesh);

  for (const side of [-1, 1]) {
    const s = side;
    const kneeX = s * 0.200;
    const kneeZ = s === -1 ? 0.044 : 0.032;
    const hipX = s * 0.082;
    const hipZ = 0.006;

    const lerpPt = (t) => [
      THREE.MathUtils.lerp(kneeX, hipX, t),
      THREE.MathUtils.lerp(0.545, 0.895, t),
      THREE.MathUtils.lerp(kneeZ, hipZ, t),
    ];

    const legSpec = [
      { t: 0.0, rx: 0.130, rz: 0.132, shade: 0.97, vCoord: 0.0 },
      { t: 0.12, rx: 0.125, rz: 0.124, shade: 1.02, vCoord: 0.10 },
      { t: 0.38, rx: 0.118, rz: 0.117, shade: 0.98, vCoord: 0.34 },
      { t: 0.68, rx: 0.113, rz: 0.112, shade: 1.01, vCoord: 0.65 },
      { t: 1.0, rx: 0.108, rz: 0.108, shade: 0.95, vCoord: 0.88 },
    ];

    const legRings = legSpec.map((r, rIdx) => ({
      center: lerpPt(r.t),
      rx: r.rx,
      rz: r.rz,
      forward: [0, 0, 1],
      vCoord: r.vCoord,
      profile: (theta) => {
        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta);
        const fold =
          1 +
          0.042 * Math.sin(theta * 3 + rIdx * 0.7) +
          (cosT < 0 ? 0.025 * Math.cos(theta * 2) : 0);
        let dy = 0;
        if (rIdx === 0 && s * sinT > 0.82) {
          dy += 0.015;
        }
        return { rScale: fold, dy, shade: r.shade };
      },
      color: () => [1, 1, 1],
    }));

    const legMesh = buildSculptedLoft({
      rings: legRings,
      radialSegments: 12,
      capBottom: false,
      capTop: false,
      uOffset: s === 1 ? 0.25 : -0.25,
      material: shortsMat,
    });
    legMesh.userData.part = 'Calção';
    group.add(legMesh);

    const slitMat = new THREE.MeshStandardMaterial({
      color: palette.primary,
      flatShading: true,
      roughness: 0.84,
      side: THREE.DoubleSide,
    });
    const slitGeom = new THREE.BufferGeometry();
    const outerX = kneeX + s * 0.123;
    const slitVerts = new Float32Array([
      outerX - s * 0.005, 0.548, kneeZ - 0.028,
      outerX - s * 0.005, 0.548, kneeZ + 0.028,
      outerX - s * 0.007, 0.605, kneeZ,
    ]);
    slitGeom.setAttribute('position', new THREE.BufferAttribute(slitVerts, 3));
    slitGeom.computeVertexNormals();
    const slitMesh = new THREE.Mesh(slitGeom, slitMat);
    slitMesh.userData.part = 'Calção';
    group.add(slitMesh);
  }

  return group;
}

/**
 * Tronco unificado: o proprio peitoral esculpido com subdivisoes recebe a regata ajustada,
 * decote em V, cavas e trapezio sem camadas extras ou frisos flutuantes.
 */
function buildHighUnifiedTorso(torsoMat) {
  const torsoSpec = [
    { y: 0.915, z: 0.000, rx: 0.156, rz: 0.110, shade: 0.88, v: 0.00 }, // Enfiado no cos
    { y: 0.948, z: 0.003, rx: 0.168, rz: 0.120, shade: 0.98, v: 0.06 }, // Dobra sutil na barra
    { y: 1.015, z: 0.004, rx: 0.164, rz: 0.118, shade: 0.97, v: 0.19 }, // Abdominais
    { y: 1.095, z: 0.006, rx: 0.172, rz: 0.122, shade: 1.01, v: 0.34 }, // Costelas
    { y: 1.185, z: 0.009, rx: 0.188, rz: 0.130, shade: 1.03, v: 0.51 }, // Base do peitoral
    { y: 1.265, z: 0.008, rx: 0.194, rz: 0.130, shade: 1.04, v: 0.65 }, // Ponta do V / axila
    { y: 1.335, z: 0.004, rx: 0.184, rz: 0.118, shade: 1.03, v: 0.78 }, // Peitoral superior
    { y: 1.402, z: -0.002, rx: 0.168, rz: 0.104, shade: 1.01, v: 0.89 }, // Alcas / claviculas
    { y: 1.430, z: -0.006, rx: 0.128, rz: 0.088, shade: 0.99, v: 0.94 }, // Trapezio
    { y: 1.456, z: -0.008, rx: 0.072, rz: 0.066, shade: 0.94, v: 1.00 }, // Base do pescoco
  ];

  const rings = torsoSpec.map((r, rIdx) => ({
    center: [0, r.y, r.z],
    rx: r.rx,
    rz: r.rz,
    forward: [0, 0, 1],
    vCoord: r.v,
    profile: (theta) => {
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const isFront = cosT < 0;
      let dz = 0;
      let rScale = 1.0;

      // Volume anatomico dos peitorais e sulco central do esterno
      if ((rIdx === 4 || rIdx === 5 || rIdx === 6) && isFront) {
        const absX = Math.abs(sinT);
        if (absX < 0.18) {
          dz -= 0.007; // sulco entre os peitorais
        } else if (absX < 0.72) {
          dz += 0.009; // volume do peitoral
        }
      }
      // Leves dobras diagonais da malha na regiao abdominal
      if (rIdx >= 1 && rIdx <= 3) {
        rScale += 0.020 * Math.sin(theta * 4 + rIdx * 0.9);
      }

      return { rScale, dz, shade: r.shade };
    },
    color: () => [1, 1, 1],
  }));

  const mesh = buildSculptedLoft({
    rings,
    radialSegments: 16,
    capBottom: false,
    capTop: false,
    material: torsoMat,
  });
  mesh.userData.part = 'Tronco/Camisa';
  return mesh;
}

/**
 * Pescoco curto e forte, cranio esculpido, orelhas e cabelo Hi-Top Fade.
 */
function buildHighHead(skinBase, skinMat, faceMat, hairMat) {
  const headRoot = new THREE.Group();
  headRoot.position.set(0, 1.435, -0.008);

  const neckRings = [
    { center: [0, -0.014, 0.0], rx: 0.073, rz: 0.067, shade: 0.94 },
    { center: [0, 0.024, 0.004], rx: 0.064, rz: 0.062, shade: 0.98 },
    { center: [0, 0.060, 0.008], rx: 0.060, rz: 0.060, shade: 0.95 },
    { center: [0, 0.092, 0.010], rx: 0.058, rz: 0.058, shade: 0.86 },
  ].map((r) => ({
    ...r,
    forward: [0, 0, 1],
    profile: (theta) => {
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      let dz = 0;
      if (cosT < -0.4 && Math.abs(sinT) > 0.25 && Math.abs(sinT) < 0.7) dz += 0.004;
      return { dz, shade: r.shade * (cosT < 0 ? 0.98 : 0.88) };
    },
    color: () => skinShadeColor(skinBase, 1.0, 0.15),
  }));

  const neckMesh = buildSculptedLoft({
    rings: neckRings,
    radialSegments: 10,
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
    { y: -0.014, z: 0.022, rx: 0.026, rz: 0.032, shade: 0.80, v: 0.05, kind: 'chinBase' },
    { y: 0.006, z: 0.014, rx: 0.054, rz: 0.068, shade: 0.96, v: 0.14, kind: 'chin' },
    { y: 0.032, z: 0.010, rx: 0.068, rz: 0.080, shade: 1.00, v: 0.25, kind: 'jaw' },
    { y: 0.056, z: 0.008, rx: 0.074, rz: 0.085, shade: 1.03, v: 0.345, kind: 'lips' },
    { y: 0.084, z: 0.006, rx: 0.078, rz: 0.089, shade: 1.06, v: 0.452, kind: 'cheek' },
    { y: 0.112, z: 0.004, rx: 0.079, rz: 0.091, shade: 1.04, v: 0.575, kind: 'eyes' },
    { y: 0.138, z: 0.002, rx: 0.079, rz: 0.092, shade: 1.08, v: 0.665, kind: 'brow' },
    { y: 0.168, z: 0.0, rx: 0.077, rz: 0.092, shade: 1.05, v: 0.77, kind: 'forehead' },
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
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const absX = Math.abs(sinT);
      let dz = 0;
      let rxScale = 1.0;

      if (cosT < 0) {
        const frontCenter = Math.max(0, -cosT);
        if (r.kind === 'chin') {
          dz += Math.pow(frontCenter, 2) * 0.011;
        } else if (r.kind === 'jaw') {
          if (absX > 0.52) rxScale = 1.07;
        } else if (r.kind === 'lips') {
          dz += Math.pow(frontCenter, 3) * 0.009;
        } else if (r.kind === 'cheek') {
          if (absX < 0.18) {
            dz += 0.020 * Math.pow(1 - absX / 0.18, 1.2);
          } else if (absX > 0.42 && absX < 0.75) {
            dz += 0.008;
            rxScale = 1.04;
          }
        } else if (r.kind === 'eyes') {
          if (absX < 0.16) dz += 0.013;
          else if (absX < 0.52) dz -= 0.007;
        } else if (r.kind === 'brow') {
          if (absX < 0.65) dz += 0.011 * frontCenter;
        }
      } else if (r.kind === 'eyes' || r.kind === 'brow') {
        dz -= 0.006;
      }

      return { dz, rxScale, shade: r.shade };
    },
    color: () => [1, 1, 1],
  }));

  const skullMesh = buildSculptedLoft({
    rings: skullRings,
    radialSegments: 14,
    capBottom: true,
    capTop: true,
    material: faceMat,
  });
  skullMesh.userData.part = 'Cabeça';
  skullGroup.add(skullMesh);

  for (const s of [-1, 1]) {
    const earRings = [
      { center: [s * 0.077, 0.088, -0.004], rx: 0.008, rz: 0.013, shade: 0.88 },
      { center: [s * 0.087, 0.107, -0.008], rx: 0.009, rz: 0.017, shade: 1.04 },
      { center: [s * 0.082, 0.125, -0.006], rx: 0.007, rz: 0.012, shade: 0.94 },
    ].map((r) => ({
      ...r,
      forward: [0, 0, 1],
      color: () => skinShadeColor(skinBase, 0.95),
    }));

    const earMesh = buildSculptedLoft({
      rings: earRings,
      radialSegments: 6,
      capBottom: true,
      capTop: true,
      material: skinMat,
    });
    earMesh.userData.part = 'Cabeça';
    skullGroup.add(earMesh);
  }

  const hairRings = [
    { center: [0, 0.184, -0.003], rx: 0.072, rz: 0.087, shade: 0.95 },
    { center: [0, 0.220, -0.001], rx: 0.074, rz: 0.088, shade: 1.01 },
    { center: [0, 0.248, 0.0], rx: 0.075, rz: 0.087, shade: 1.05 },
    { center: [0, 0.254, 0.0], rx: 0.068, rz: 0.080, shade: 1.08 },
  ].map((r) => ({
    ...r,
    forward: [0, 0, 1],
    profile: (theta) => ({
      rzScale: Math.cos(theta) < -0.5 ? 0.91 : 1.0,
    }),
    color: () => [1, 1, 1],
  }));

  const hairMesh = buildSculptedLoft({
    rings: hairRings,
    radialSegments: 12,
    capBottom: false,
    capTop: true,
    material: hairMat,
  });
  hairMesh.userData.part = 'Cabelo';
  skullGroup.add(hairMesh);

  return { headRoot, skullGroup };
}

/**
 * Cria o modelo Exemplo 1: Alta Fidelidade (mesma densidade poligonal da referencia).
 */
export function createReferencePlayer({
  clubKey = 'REFERENCIA',
  expression = 'focado',
  pose = 'referencia',
} = {}) {
  const palette = CLUB_PALETTES[clubKey] || CLUB_PALETTES.REFERENCIA;
  const skinBase = new THREE.Color(palette.skinBase);

  const root = new THREE.Group();
  root.name = 'NBU_Player_Reference_High';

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

  root.add(buildHighUnifiedTorso(torsoMat));
  root.add(buildHighShorts(waistMat, shortsMat, palette));

  for (const side of [-1, 1]) {
    const { mesh: armMesh, wristPos } = buildHighArm(side, skinBase, skinMat);
    root.add(armMesh);
    root.add(buildHighHand(side, wristPos, skinBase, skinMat));
  }

  for (const side of [-1, 1]) {
    const { mesh: legMesh, anklePos } = buildHighLeg(side, skinBase, skinMat);
    root.add(legMesh);
    root.add(buildHighSock(side, sockMat));
    root.add(buildHighSneaker(side, anklePos, sneakerMat, palette));
  }

  const { headRoot, skullGroup } = buildHighHead(skinBase, skinMat, faceMat, hairMat);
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
