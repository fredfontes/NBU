import * as THREE from 'three';

/**
 * Constroi uma malha esculpida por aneis (edge-loops) ao longo de uma trajetoria 3D.
 * Cada anel especifica:
 * - center: [x, y, z]
 * - rx, rz: raios base
 * - forward (opcional): [fx, fy, fz] para orientar o eixo frontal do anel
 * - profile(theta, u, ringIdx): opcional { rScale, dx, dy, dz, shade }
 * - color(theta, u, ringIdx, worldPos): opcional THREE.Color ou [r, g, b]
 * - vCoord: coordenada V da textura (padrao: normalizada 0..1)
 */
export function buildSculptedLoft({
  rings,
  radialSegments = 10,
  capBottom = false,
  capTop = false,
  uOffset = 0,
  uScale = 1,
  symmetricDiagonals = true,
  defaultColor = '#a9653b',
  material = null,
}) {
  const numRings = rings.length;
  const cols = radialSegments + 1;
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  const baseCol = new THREE.Color(defaultColor);
  const tmpCol = new THREE.Color();

  // Calcular tangentes (up) suaves ao longo dos centros dos aneis
  const centers = rings.map((r) => new THREE.Vector3(...r.center));
  const tangents = centers.map((_, idx) => {
    const t = new THREE.Vector3();
    if (idx === 0) {
      t.subVectors(centers[1], centers[0]);
    } else if (idx === numRings - 1) {
      t.subVectors(centers[numRings - 1], centers[numRings - 2]);
    } else {
      t.subVectors(centers[idx + 1], centers[idx - 1]);
    }
    if (t.lengthSq() < 1e-8) t.set(0, 1, 0);
    return t.normalize();
  });

  // Gerar vertices de cada anel
  for (let rIdx = 0; rIdx < numRings; rIdx++) {
    const ring = rings[rIdx];
    const center = centers[rIdx];
    const up = ring.up ? new THREE.Vector3(...ring.up).normalize() : tangents[rIdx];

    let fwdHint = ring.forward
      ? new THREE.Vector3(...ring.forward).normalize()
      : new THREE.Vector3(0, 0, 1);

    // Garantir ortogonalidade para base destra: right x up = forward
    if (Math.abs(up.dot(fwdHint)) > 0.98) {
      fwdHint = new THREE.Vector3(0, 1, 0);
      if (Math.abs(up.dot(fwdHint)) > 0.98) fwdHint = new THREE.Vector3(1, 0, 0);
    }

    const right = new THREE.Vector3().crossVectors(up, fwdHint).normalize();
    const forward = new THREE.Vector3().crossVectors(right, up).normalize();

    const v = ring.vCoord !== undefined ? ring.vCoord : rIdx / (numRings - 1);

    for (let i = 0; i <= radialSegments; i++) {
      const uRaw = i / radialSegments;
      const theta = uRaw * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      let rx = ring.rx;
      let rz = ring.rz;
      let dx = 0;
      let dy = 0;
      let dz = 0;
      let shade = ring.shade !== undefined ? ring.shade : 1.0;

      if (ring.profile) {
        const p = ring.profile(theta, uRaw, rIdx);
        if (p) {
          if (p.rScale !== undefined) {
            rx *= p.rScale;
            rz *= p.rScale;
          }
          if (p.rxScale !== undefined) rx *= p.rxScale;
          if (p.rzScale !== undefined) rz *= p.rzScale;
          if (p.dx !== undefined) dx += p.dx;
          if (p.dy !== undefined) dy += p.dy;
          if (p.dz !== undefined) dz += p.dz;
          if (p.shade !== undefined) shade *= p.shade;
        }
      }

      const localX = sinT * rx + dx;
      const localZ = -cosT * rz + dz;

      const pos = new THREE.Vector3()
        .copy(center)
        .addScaledVector(right, localX)
        .addScaledVector(up, dy)
        .addScaledVector(forward, localZ);

      positions.push(pos.x, pos.y, pos.z);
      uvs.push(uOffset + uRaw * uScale, v);

      if (ring.color) {
        const c = ring.color(theta, uRaw, rIdx, pos);
        if (c instanceof THREE.Color) {
          tmpCol.copy(c);
        } else if (Array.isArray(c)) {
          tmpCol.setRGB(c[0], c[1], c[2]);
        } else {
          tmpCol.set(c);
        }
      } else {
        tmpCol.copy(baseCol);
      }

      tmpCol.multiplyScalar(shade);
      colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
    }
  }

  // Triangular quads garantindo normais externas e diagonais simetricas
  for (let rIdx = 0; rIdx < numRings - 1; rIdx++) {
    for (let i = 0; i < radialSegments; i++) {
      const a = rIdx * cols + i;
      const b = rIdx * cols + (i + 1);
      const c = (rIdx + 1) * cols + i;
      const d = (rIdx + 1) * cols + (i + 1);

      let flip = (rIdx + i) % 2 === 0;
      if (symmetricDiagonals) {
        const half = radialSegments / 2;
        if (i >= half) {
          flip = !flip;
        }
      }

      if (flip) {
        indices.push(a, c, d);
        indices.push(a, d, b);
      } else {
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }
  }

  // Tampas opcionais
  if (capBottom) {
    const cIdx = positions.length / 3;
    const c0 = centers[0];
    positions.push(c0.x, c0.y, c0.z);
    uvs.push(0.5, 0);
    const botCol = rings[0].color
      ? new THREE.Color(rings[0].color(0, 0, 0, c0))
      : baseCol.clone();
    botCol.multiplyScalar((rings[0].shade ?? 1.0) * 0.85);
    colors.push(botCol.r, botCol.g, botCol.b);

    for (let i = 0; i < radialSegments; i++) {
      indices.push(cIdx, i + 1, i);
    }
  }

  if (capTop) {
    const cIdx = positions.length / 3;
    const last = numRings - 1;
    const c1 = centers[last];
    positions.push(c1.x, c1.y, c1.z);
    uvs.push(0.5, 1);
    const topCol = rings[last].color
      ? new THREE.Color(rings[last].color(0, 0, last, c1))
      : baseCol.clone();
    topCol.multiplyScalar((rings[last].shade ?? 1.0) * 1.04);
    colors.push(topCol.r, topCol.g, topCol.b);

    const baseOff = last * cols;
    for (let i = 0; i < radialSegments; i++) {
      indices.push(cIdx, baseOff + i, baseOff + i + 1);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  if (!material) return geom;
  const mesh = new THREE.Mesh(geom, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Constroi uma fita fechada (como gola em V ou aro da cava da regata).
 */
export function buildTrimLoop({
  loopPoints,
  thickness = 0.013,
  depth = 0.012,
  color = '#1d398f',
  material,
}) {
  const n = loopPoints.length;
  const positions = [];
  const colors = [];
  const uvs = [];
  const indices = [];
  const col = new THREE.Color(color);

  // Centro medio da alca
  const center = new THREE.Vector3();
  for (const p of loopPoints) center.add(p);
  center.divideScalar(n);

  const ringProfile = [
    [-thickness * 0.5, -depth * 0.4],
    [thickness * 0.5, -depth * 0.4],
    [thickness * 0.5, depth * 0.65],
    [-thickness * 0.5, depth * 0.65],
  ];

  for (let i = 0; i <= n; i++) {
    const pPrev = loopPoints[(i - 1 + n) % n];
    const pCurr = loopPoints[i % n];
    const pNext = loopPoints[(i + 1) % n];

    const tangent = new THREE.Vector3().subVectors(pNext, pPrev).normalize();
    const out = new THREE.Vector3().subVectors(pCurr, center).normalize();
    const side = new THREE.Vector3().crossVectors(tangent, out).normalize();
    const normalOut = new THREE.Vector3().crossVectors(side, tangent).normalize();

    for (let j = 0; j < 4; j++) {
      const [sOff, oOff] = ringProfile[j];
      const v = new THREE.Vector3()
        .copy(pCurr)
        .addScaledVector(side, sOff)
        .addScaledVector(normalOut, oOff);
      positions.push(v.x, v.y, v.z);
      uvs.push(i / n, j / 4);
      const shade = j === 2 || j === 3 ? 1.02 : 0.85;
      colors.push(col.r * shade, col.g * shade, col.b * shade);
    }
  }

  for (let i = 0; i < n; i++) {
    const b0 = i * 4;
    const b1 = (i + 1) * 4;
    for (let j = 0; j < 4; j++) {
      const jNext = (j + 1) % 4;
      const a = b0 + j;
      const b = b1 + j;
      const c = b0 + jNext;
      const d = b1 + jNext;
      indices.push(a, b, d);
      indices.push(a, d, c);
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

/**
 * Cria material de pele low-poly com facetamento limpo e sem brilho plastico.
 */
export function createSkinMaterial() {
  return new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.72,
    metalness: 0.02,
  });
}

/**
 * Cria material de tecido texturizado low-poly (camisa, calcao, meias).
 */
export function createClothMaterial(texture, { doubleSide = false } = {}) {
  return new THREE.MeshStandardMaterial({
    map: texture,
    vertexColors: true,
    flatShading: true,
    roughness: 0.86,
    metalness: 0.0,
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  });
}

/**
 * Conta exatamente triangulos, vertices e partes nomeadas de um modelo Three.js.
 */
export function computeModelStats(rootGroup) {
  let triangles = 0;
  let vertices = 0;
  let meshes = 0;
  const breakdown = {};

  rootGroup.traverse((obj) => {
    if (obj.isMesh && obj.geometry) {
      const g = obj.geometry;
      const vCount = g.attributes.position ? g.attributes.position.count : 0;
      const tCount = g.index ? g.index.count / 3 : vCount / 3;
      triangles += Math.round(tCount);
      vertices += vCount;
      meshes += 1;

      const part = obj.userData.part || 'Outros';
      if (!breakdown[part]) breakdown[part] = { triangles: 0, vertices: 0 };
      breakdown[part].triangles += Math.round(tCount);
      breakdown[part].vertices += vCount;
    }
  });

  return { triangles, vertices, meshes, breakdown };
}
