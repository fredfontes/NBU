import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/SkeletonUtils.js';

/**
 * Armazenamento persistente (IndexedDB) + carregador de Pack de Modelos .GLB personalizados
 * com suporte a:
 * - Switch principal: Modelo Personalizado (enabled)
 * - Sub-switch: Variedade com Modelos (varietyModels: true = varios GLBs | false = 1 GLB base)
 * - Sub-secao de mapas de textura (sprites) propria para CADA modelo .GLB!
 */
const DB_NAME = 'nbu_custom_models_db';
const STORE_NAME = 'models';
const KEY_PACK_V2 = 'custom_pack_v2';
const KEY_LEGACY_V1 = 'custom_player_glb';

export function createEmptyPack() {
  return {
    enabled: false,
    varietyModels: false,
    models: [], // [{ id, name, buffer: ArrayBuffer, maps: [{ id, name, dataUrl }] }]
  };
}

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveCustomPack(pack) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(
      {
        enabled: Boolean(pack.enabled),
        varietyModels: Boolean(pack.varietyModels),
        models: Array.isArray(pack.models) ? pack.models : [],
        updatedAt: Date.now(),
      },
      KEY_PACK_V2
    );
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadCustomPack() {
  try {
    const db = await openDb();
    const rec = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(KEY_PACK_V2);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    if (rec && Array.isArray(rec.models)) {
      return {
        enabled: Boolean(rec.enabled),
        varietyModels: Boolean(rec.varietyModels),
        models: rec.models,
      };
    }

    // Migracao automatica caso exista um .glb salvo no formato antigo (v1)
    const legacy = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(KEY_LEGACY_V1);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    if (legacy && legacy.buffer) {
      const migrated = {
        enabled: legacy.useInMatch !== false,
        varietyModels: false,
        models: [
          {
            id: `m_${Date.now()}`,
            name: legacy.name || 'modelo_custom.glb',
            buffer: legacy.buffer,
            maps: [],
          },
        ],
      };
      await saveCustomPack(migrated);
      return migrated;
    }
    return createEmptyPack();
  } catch {
    return createEmptyPack();
  }
}

export async function clearCustomPack() {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(KEY_PACK_V2);
      tx.objectStore(STORE_NAME).delete(KEY_LEGACY_V1);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

/**
 * Carrega uma imagem (dataUrl) como THREE.Texture com flipY = false (padrao oficial glTF/GLB!).
 */
export function loadGlbSpriteTexture(dataUrl) {
  return new Promise((resolve, reject) => {
    const loader = new THREE.TextureLoader();
    loader.load(
      dataUrl,
      (tex) => {
        tex.flipY = false; // Obrigatorio para UVs de arquivos .glb / glTF 2.0!
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        resolve(tex);
      },
      undefined,
      (err) => reject(err)
    );
  });
}

/**
 * Faz o parse de um ArrayBuffer .glb via GLTFLoader e normaliza altura (~1.88m), pes no chao (y=0) e sombras.
 */
export async function parseCustomGlb(arrayBuffer) {
  const loader = new GLTFLoader();
  const gltf = await new Promise((resolve, reject) => {
    loader.parse(arrayBuffer.slice(0), '', resolve, reject);
  });

  const scene = gltf.scene || (gltf.scenes && gltf.scenes[0]);
  if (!scene) throw new Error('Cena 3D não encontrada dentro do arquivo .glb');

  let triangles = 0;
  let primaryTex = null;
  let primaryTexArea = -1;
  const jsonImages = (gltf.parser && gltf.parser.json && gltf.parser.json.images) || [];
  const firstJsonImgName = (jsonImages[0] && (jsonImages[0].name || jsonImages[0].uri)) || '';

  scene.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      if (obj.geometry) {
        const idx = obj.geometry.index;
        const pos = obj.geometry.attributes.position;
        triangles += idx ? idx.count / 3 : pos ? pos.count / 3 : 0;
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && m.map && m.map.image) {
          const img = m.map.image;
          const area = (img.width || 1) * (img.height || 1);
          if (area > primaryTexArea) {
            primaryTexArea = area;
            primaryTex = m.map;
          }
        }
      }
    }
  });

  let baseTextureInfo = null;
  if (primaryTex && primaryTex.image) {
    const img = primaryTex.image;
    const rawName = primaryTex.name || firstJsonImgName || 'sprite_embutido.png';
    baseTextureInfo = {
      name: rawName,
      image: img,
      width: img.width || 512,
      height: img.height || 512,
    };
  }

  // Medir caixa envolvente e normalizar escala para altura oficial do jogador NBU (~1.88m)
  const box = new THREE.Box3().setFromObject(scene);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const targetHeight = 1.88;
  const scale = size.y > 0.001 ? targetHeight / size.y : 1;

  const normalizedRoot = new THREE.Group();
  scene.scale.multiplyScalar(scale);
  scene.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  normalizedRoot.add(scene);

  return {
    root: normalizedRoot,
    animations: gltf.animations || [],
    triangles: Math.round(triangles),
    baseTextureInfo,
  };
}

// ---------- MOTOR DE RECOLORIZACAO AUTOMATICA DE UNIFORMES POR CLUBE ----------

function hexToRgb(hex) {
  const clean = String(hex || '#ffffff').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = parseInt(full, 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r, g, b) {
  const toH = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${toH(r)}${toH(g)}${toH(b)}`;
}

function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) * 0.5;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return [h * 360, s, l];
}

function hslToRgb(h, s, l) {
  const hh = (((h % 360) + 360) % 360) / 360;
  if (s <= 0.0001) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [
    Math.round(hue2rgb(hh + 1 / 3) * 255),
    Math.round(hue2rgb(hh) * 255),
    Math.round(hue2rgb(hh - 1 / 3) * 255),
  ];
}

function hueDistance(h1, h2) {
  const d = Math.abs(h1 - h2) % 360;
  return d > 180 ? 360 - d : d;
}

function isSkinToneHsl(h, s, l) {
  return h >= 10 && h <= 42 && s >= 0.16 && s <= 0.68 && l >= 0.24 && l <= 0.84;
}

/**
 * Analisa a imagem embutida do .glb e sugere automaticamente:
 * cor base da camisa, cor de detalhe (gola/numero/tenis), cor da pele e cor do cabelo.
 */
export function autoDetectUniformColors(image) {
  if (!image) {
    return {
      baseColor: '#e8e8e8',
      detailColor: '#b91c1c',
      skinColor: '#c99874',
      hairColor: '#1f1b18',
    };
  }
  const maxDim = 160;
  const iw = image.width || 256;
  const ih = image.height || 256;
  const scale = Math.min(1, maxDim / Math.max(iw, ih));
  const w = Math.max(16, Math.round(iw * scale));
  const h = Math.max(16, Math.round(ih * scale));

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;

  let neutralCount = 0;
  let neutralR = 0;
  let neutralG = 0;
  let neutralB = 0;

  let skinCount = 0;
  let skinR = 0;
  let skinG = 0;
  let skinB = 0;

  let hairCount = 0;
  let hairR = 0;
  let hairG = 0;
  let hairB = 0;

  // Histograma de 18 faixas de matiz (20 graus cada) para cores vivas nao-pele
  const bins = Array.from({ length: 18 }, () => ({ count: 0, r: 0, g: 0, b: 0 }));

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const [hue, sat, lum] = rgbToHsl(r, g, b);

    if (isSkinToneHsl(hue, sat, lum)) {
      skinCount += 1;
      skinR += r;
      skinG += g;
      skinB += b;
    } else if (lum >= 0.02 && lum <= 0.24 && sat < 0.38) {
      hairCount += 1;
      hairR += r;
      hairG += g;
      hairB += b;
    } else if (sat < 0.15 && lum > 0.56) {
      neutralCount += 1;
      neutralR += r;
      neutralG += g;
      neutralB += b;
    } else if (sat >= 0.28 && lum >= 0.16 && lum <= 0.80) {
      const idx = Math.floor((hue % 360) / 20) % 18;
      bins[idx].count += 1;
      bins[idx].r += r;
      bins[idx].g += g;
      bins[idx].b += b;
    }
  }

  bins.sort((a, b) => b.count - a.count);
  const topChroma =
    bins[0].count > 12
      ? rgbToHex(bins[0].r / bins[0].count, bins[0].g / bins[0].count, bins[0].b / bins[0].count)
      : '#b91c1c';
  const secondChroma =
    bins[1].count > 12
      ? rgbToHex(bins[1].r / bins[1].count, bins[1].g / bins[1].count, bins[1].b / bins[1].count)
      : '#1d4ed8';

  const skinColor =
    skinCount > 16
      ? rgbToHex(skinR / skinCount, skinG / skinCount, skinB / skinCount)
      : '#c99874';
  const hairColor =
    hairCount > 12
      ? rgbToHex(hairR / hairCount, hairG / hairCount, hairB / hairCount)
      : '#1f1b18';

  const totalSamples = (w * h) || 1;
  if (neutralCount / totalSamples > 0.08) {
    return {
      baseColor: rgbToHex(neutralR / neutralCount, neutralG / neutralCount, neutralB / neutralCount),
      detailColor: topChroma,
      skinColor,
      hairColor,
    };
  }
  return {
    baseColor: topChroma,
    detailColor: secondChroma,
    skinColor,
    hairColor,
  };
}

/**
 * Resolve cor base da camisa e cor de detalhes de acordo com o padrao oficial da NBU
 * ('home' = secondary no corpo, primary nos detalhes | 'away' = invertido).
 */
export function resolveClubKitColors(club, kit = 'home') {
  const primary = (club && club.primary) || '#1b47b8';
  const secondary = (club && club.secondary) || '#f2f3f6';
  if (kit === 'away') {
    return { targetBaseHex: primary, targetDetailHex: secondary };
  }
  return { targetBaseHex: secondary, targetDetailHex: primary };
}

/**
 * Recolore a textura original do .glb preservando sombras, dobras e tons de pele,
 * gerando um THREE.CanvasTexture pronto para UVs de glTF (flipY = false).
 */
export function createClubRecoloredTexture(
  baseImage,
  {
    targetBaseHex = '#f2f3f6',
    targetDetailHex = '#1b47b8',
    srcBaseHex = '#ececec',
    srcDetailHex = '#b91c1c',
    tolerance = 36,
    recolorBase = true,
    recolorDetail = true,
    recolorSkin = false,
    srcSkinHex = '#c99874',
    targetSkinHex = null,
    recolorHair = false,
    srcHairHex = '#1f1b18',
    targetHairHex = null,
  } = {}
) {
  const maxDim = 1024;
  const iw = baseImage.width || 512;
  const ih = baseImage.height || 512;
  const scale = Math.min(1, maxDim / Math.max(iw, ih));
  const w = Math.max(32, Math.round(iw * scale));
  const h = Math.max(32, Math.round(ih * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(baseImage, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  const [sbR, sbG, sbB] = hexToRgb(srcBaseHex);
  const [sbH, sbS, sbL] = rgbToHsl(sbR, sbG, sbB);
  const srcBaseIsNeutral = sbS < 0.16 && sbL > 0.52;
  const srcBaseIsSkin = !srcBaseIsNeutral && isSkinToneHsl(sbH, sbS, sbL);

  const [sdR, sdG, sdB] = hexToRgb(srcDetailHex);
  const [sdH, sdS, sdL] = rgbToHsl(sdR, sdG, sdB);
  const srcDetailIsNeutral = sdS < 0.16;
  const srcDetailIsSkin = !srcDetailIsNeutral && isSkinToneHsl(sdH, sdS, sdL);

  const [tbR, tbG, tbB] = hexToRgb(targetBaseHex);
  const [tbH, tbS, tbL] = rgbToHsl(tbR, tbG, tbB);

  const [tdR, tdG, tdB] = hexToRgb(targetDetailHex);
  const [tdH, tdS, tdL] = rgbToHsl(tdR, tdG, tdB);

  const doSkin = Boolean(recolorSkin && targetSkinHex);
  const [ssR, ssG, ssB] = hexToRgb(srcSkinHex);
  const [ssH, ssS, ssL] = rgbToHsl(ssR, ssG, ssB);
  const [tsR, tsG, tsB] = doSkin ? hexToRgb(targetSkinHex) : [0, 0, 0];

  const doHair = Boolean(recolorHair && targetHairHex);
  const [shR, shG, shB] = hexToRgb(srcHairHex);
  const [shH, shS, shL] = rgbToHsl(shR, shG, shB);
  const srcHairIsDark = shL < 0.24;
  const [thR, thG, thB] = doHair ? hexToRgb(targetHairHex) : [0, 0, 0];

  const tolHue = Math.max(12, Math.min(68, Number(tolerance) || 36));

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 20) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const [hue, sat, lum] = rgbToHsl(r, g, b);
    const pxIsSkin = isSkinToneHsl(hue, sat, lum);

    let wDetail = 0;
    if (recolorDetail && (!pxIsSkin || srcDetailIsSkin)) {
      if (!srcDetailIsNeutral && sat > 0.15 && lum > 0.08 && lum < 0.90) {
        const hd = hueDistance(hue, sdH);
        if (hd < tolHue) {
          const satFactor = Math.min(1, (sat - 0.12) / 0.22);
          wDetail = (1 - hd / tolHue) * satFactor;
        }
      } else if (srcDetailIsNeutral && sat < 0.16 && Math.abs(lum - sdL) < 0.22) {
        wDetail = 1 - Math.abs(lum - sdL) / 0.22;
      }
    }

    let wBase = 0;
    if (recolorBase && wDetail < 0.55 && (!pxIsSkin || srcBaseIsSkin)) {
      if (srcBaseIsNeutral) {
        if (sat < 0.18 && lum > 0.38) {
          const satW = 1 - Math.max(0, sat - 0.06) / 0.12;
          const lumW = Math.min(1, (lum - 0.38) / 0.16);
          wBase = Math.max(0, Math.min(1, satW * lumW));
        }
      } else if (sat > 0.15 && lum > 0.08 && lum < 0.90) {
        const hd = hueDistance(hue, sbH);
        if (hd < tolHue) {
          const satFactor = Math.min(1, (sat - 0.12) / 0.22);
          wBase = (1 - hd / tolHue) * satFactor;
        }
      }
    }

    let wSkin = 0;
    if (doSkin && wDetail < 0.45 && wBase < 0.45 && lum > 0.16 && lum < 0.88) {
      const hd = hueDistance(hue, ssH);
      const skinTol = Math.max(20, tolHue * 0.85);
      if (hd < skinTol && sat >= 0.12 && sat <= 0.75) {
        const hueW = 1 - hd / skinTol;
        const satW = Math.min(1, (sat - 0.10) / 0.14);
        wSkin = Math.max(0, Math.min(1, hueW * satW));
      }
    }

    let wHair = 0;
    if (doHair && wDetail < 0.45 && wBase < 0.45 && wSkin < 0.45) {
      if (srcHairIsDark) {
        // Cabelo escuro/preto: captura pixels escuros de baixa/media saturacao sem tocar na pele
        if (lum >= 0.015 && lum < 0.25 && sat < 0.42 && !pxIsSkin) {
          wHair = Math.max(0, Math.min(1, (0.25 - lum) / 0.14));
        }
      } else {
        const hd = hueDistance(hue, shH);
        if (hd < tolHue * 0.85 && Math.abs(lum - shL) < 0.28) {
          wHair = Math.max(0, Math.min(1, (1 - hd / (tolHue * 0.85)) * (1 - Math.abs(lum - shL) / 0.28)));
        }
      }
    }

    let nr = r;
    let ng = g;
    let nb = b;

    const maxW = Math.max(wDetail, wBase, wSkin, wHair);
    if (maxW > 0.02) {
      if (wDetail === maxW) {
        const shade = Math.max(0.45, Math.min(1.28, lum / Math.max(0.22, sdL)));
        const [rr, gg, bb] =
          tdS < 0.12
            ? [tdR * shade, tdG * shade, tdB * shade]
            : hslToRgb(tdH, Math.min(1, tdS * (0.85 + sat * 0.25)), Math.max(0.06, Math.min(0.94, tdL * shade)));
        const a = Math.min(1, wDetail * 1.15);
        nr = r + (rr - r) * a;
        ng = g + (gg - g) * a;
        nb = b + (bb - b) * a;
      } else if (wBase === maxW) {
        const shade = Math.max(0.42, Math.min(1.12, lum / Math.max(0.45, sbL)));
        const rr = tbR * shade;
        const gg = tbG * shade;
        const bb = tbB * shade;
        const a = Math.min(1, wBase * 1.1);
        nr = r + (rr - r) * a;
        ng = g + (gg - g) * a;
        nb = b + (bb - b) * a;
      } else if (wSkin === maxW) {
        const shade = Math.max(0.42, Math.min(1.22, lum / Math.max(0.28, ssL)));
        const rr = tsR * shade;
        const gg = tsG * shade;
        const bb = tsB * shade;
        const a = Math.min(1, wSkin * 1.15);
        nr = r + (rr - r) * a;
        ng = g + (gg - g) * a;
        nb = b + (bb - b) * a;
      } else if (wHair === maxW) {
        const shade = srcHairIsDark
          ? Math.max(0.55, Math.min(1.25, 0.72 + lum * 2.2))
          : Math.max(0.45, Math.min(1.22, lum / Math.max(0.20, shL)));
        const rr = thR * shade;
        const gg = thG * shade;
        const bb = thB * shade;
        const a = Math.min(1, wHair * 1.1);
        nr = r + (rr - r) * a;
        ng = g + (gg - g) * a;
        nb = b + (bb - b) * a;
      }
    }

    data[i] = Math.max(0, Math.min(255, Math.round(nr)));
    data[i + 1] = Math.max(0, Math.min(255, Math.round(ng)));
    data[i + 2] = Math.max(0, Math.min(255, Math.round(nb)));
  }

  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Aplica uma textura (sprite map) aos materiais de uma instancia clonada de GLB.
 */
export function applyTextureToGlbInstance(group, texture) {
  if (!group || !texture) return;
  group.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const applyOne = (mat) => {
      const cm = mat.clone();
      cm.map = texture;
      cm.needsUpdate = true;
      return cm;
    };
    obj.material = Array.isArray(obj.material) ? obj.material.map(applyOne) : applyOne(obj.material);
  });
}

/**
 * Clona um modelo GLB ja normalizado (suportando SkinnedMesh via SkeletonUtils.clone),
 * opcionalmente aplicando um mapa de textura (sprite) ou leve tint de time,
 * e indexa todas as animacoes nomeadas (idle, correndo_bola, arremesso, enterrada_jordan...).
 */
export function instantiateCustomGlb(parsed, { teamAccentHex = null, overrideTexture = null } = {}) {
  const wrapper = new THREE.Group();
  const cloned = cloneSkinned(parsed.root);
  cloned.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      if (obj.material) {
        const cloneMat = (m) => {
          const cm = m.clone();
          if (overrideTexture) {
            cm.map = overrideTexture;
            cm.needsUpdate = true;
          }
          if (teamAccentHex && !overrideTexture && cm.emissive) {
            cm.emissive.copy(new THREE.Color(teamAccentHex));
            cm.emissiveIntensity = 0.08;
          }
          return cm;
        };
        obj.material = Array.isArray(obj.material) ? obj.material.map(cloneMat) : cloneMat(obj.material);
      }
    }
  });
  wrapper.add(cloned);

  let mixer = null;
  const actions = new Map();
  const clipNames = [];
  let currentAction = null;
  let currentAnimId = null;

  if (parsed.animations && parsed.animations.length > 0) {
    mixer = new THREE.AnimationMixer(cloned);
    for (const clip of parsed.animations) {
      const act = mixer.clipAction(clip);
      actions.set(clip.name, act);
      actions.set(clip.name.toLowerCase(), act);
      clipNames.push(clip.name);
    }
    const initial = actions.get('idle') || mixer.clipAction(parsed.animations[0]);
    initial.play();
    currentAction = initial;
    currentAnimId = initial.getClip().name;
  }

  function setAnimation(animId, fadeSec = 0.12) {
    if (!mixer || actions.size === 0 || !animId) return false;
    if (currentAnimId === animId) return true;
    const next = actions.get(animId) || actions.get(animId.toLowerCase());
    if (!next) return false;
    if (currentAction && currentAction !== next) {
      next.reset();
      next.play();
      currentAction.crossFadeTo(next, fadeSec, false);
    } else {
      next.reset().play();
    }
    currentAction = next;
    currentAnimId = animId;
    return true;
  }

  return { group: wrapper, mixer, actions, clipNames, setAnimation };
}
