import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/SkeletonUtils.js';

/**
 * Armazenamento persistente (IndexedDB) + carregador de modelos .GLB personalizados
 * importados no Estudio 3D (studio.html) para substituir os jogadores padrao nas partidas!
 */
const DB_NAME = 'nbu_custom_models_db';
const STORE_NAME = 'models';
const KEY_PLAYER_GLB = 'custom_player_glb';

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

export async function saveCustomGlb({ name, buffer, useInMatch = true }) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(
      { name, buffer, useInMatch: Boolean(useInMatch), updatedAt: Date.now() },
      KEY_PLAYER_GLB
    );
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadCustomGlbRecord() {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(KEY_PLAYER_GLB);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function setCustomGlbUseInMatch(useInMatch) {
  const rec = await loadCustomGlbRecord();
  if (!rec) return;
  await saveCustomGlb({ name: rec.name, buffer: rec.buffer, useInMatch: Boolean(useInMatch) });
}

export async function clearCustomGlb() {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(KEY_PLAYER_GLB);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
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
  scene.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      if (obj.geometry) {
        const idx = obj.geometry.index;
        const pos = obj.geometry.attributes.position;
        triangles += idx ? idx.count / 3 : pos ? pos.count / 3 : 0;
      }
    }
  });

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
  };
}

/**
 * Clona um modelo GLB ja normalizado (suportando SkinnedMesh via SkeletonUtils.clone)
 * para ser instanciado em cada jogador na partida!
 */
export function instantiateCustomGlb(parsed, teamAccentHex = null) {
  const wrapper = new THREE.Group();
  const cloned = cloneSkinned(parsed.root);
  cloned.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      if (teamAccentHex && obj.material) {
        // Sutilmente diferencia os times caso o modelo GLB seja identico (sem estragar texturas proprias!)
        const tint = new THREE.Color(teamAccentHex);
        if (Array.isArray(obj.material)) {
          obj.material = obj.material.map((m) => {
            const cm = m.clone();
            if (cm.emissive) {
              cm.emissive.copy(tint);
              cm.emissiveIntensity = 0.08;
            }
            return cm;
          });
        } else {
          const cm = obj.material.clone();
          if (cm.emissive) {
            cm.emissive.copy(tint);
            cm.emissiveIntensity = 0.08;
          }
          obj.material = cm;
        }
      }
    }
  });
  wrapper.add(cloned);

  let mixer = null;
  if (parsed.animations && parsed.animations.length > 0) {
    mixer = new THREE.AnimationMixer(cloned);
    const action = mixer.clipAction(parsed.animations[0]);
    action.play();
  }
  return { group: wrapper, mixer };
}
