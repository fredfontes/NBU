import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { CLUB_PALETTES, SKIN_TONES, createBasketballTexture } from '../textures/playerTextures.js';
import { createNbuOfficialPlayer } from '../models/playerNbuModel.js';
import { HAIR_STYLES, HAIR_COLORS } from '../models/playerHairStyles.js';
import { ANIMATION_CATALOG, applyAnimationPose } from '../animations/playerAnimations.js';
import {
  createEmptyPack,
  saveCustomPack,
  loadCustomPack,
  clearCustomPack,
  parseCustomGlb,
  instantiateCustomGlb,
  loadGlbSpriteTexture,
  applyTextureToGlbInstance,
  autoDetectUniformColors,
  createClubRecoloredTexture,
  resolveClubKitColors,
} from '../models/customGlbStore.js';
import { generateBlenderPythonScript } from './blenderScriptGenerator.js';
import { isChristmasEventActive } from '../game/seasonalEvents.js';

const container = document.getElementById('canvas-container');
const animListEl = document.getElementById('anim-list');
const labelsOverlay = document.getElementById('labels-overlay');
const clubSelect = document.getElementById('club-select');
const skinSelect = document.getElementById('skin-select');
const hairStyleSelect = document.getElementById('hair-style-select');
const hairColorSelect = document.getElementById('hair-color-select');
const camButtons = document.querySelectorAll('#cam-buttons button');
const speedButtons = document.querySelectorAll('[data-speed]');
const btnPlay = document.getElementById('btn-play');
const timelineSlider = document.getElementById('timeline-slider');
const animPhaseEl = document.getElementById('anim-phase');
const animExprTagEl = document.getElementById('anim-expr-tag');
const switchWireframe = document.getElementById('switch-wireframe');
const switchTurntable = document.getElementById('switch-turntable');
const switchDarkBg = document.getElementById('switch-dark-bg');
const switchStudioMusic = document.getElementById('switch-studio-music');
const switchCustomEnabled = document.getElementById('switch-custom-enabled');
const switchVarietyModels = document.getElementById('switch-variety-models');
const customPackPanel = document.getElementById('custom-pack-panel');
const glbModelsListEl = document.getElementById('glb-models-list');
const btnImportGlb = document.getElementById('btn-import-glb');
const btnExportBlenderPy = document.getElementById('btn-export-blender-py');
const btnPreviewDefault = document.getElementById('btn-preview-default');
const btnGlbClearAll = document.getElementById('btn-glb-clear-all');
const glbFileInput = document.getElementById('glb-file-input');
const glbMapInput = document.getElementById('glb-map-input');
const glbStatusEl = document.getElementById('glb-status');
const autoUniformBox = document.getElementById('auto-uniform-box');
const glbSpriteMetaEl = document.getElementById('glb-sprite-meta');
const switchAutoUniform = document.getElementById('switch-auto-uniform');
const autoUniformControls = document.getElementById('auto-uniform-controls');
const glbSpriteCanvas = document.getElementById('glb-sprite-canvas');
const autoBaseColorInput = document.getElementById('auto-base-color');
const autoDetailColorInput = document.getElementById('auto-detail-color');
const autoSkinColorInput = document.getElementById('auto-skin-color');
const autoHairColorInput = document.getElementById('auto-hair-color');
const switchAutoSkin = document.getElementById('switch-auto-skin');
const switchAutoHair = document.getElementById('switch-auto-hair');
const btnPickBase = document.getElementById('btn-pick-base');
const btnPickDetail = document.getElementById('btn-pick-detail');
const btnPickSkin = document.getElementById('btn-pick-skin');
const btnPickHair = document.getElementById('btn-pick-hair');
const btnAutoDetect = document.getElementById('btn-auto-detect');
const btnKitToggle = document.getElementById('btn-kit-toggle');
const autoUniformTol = document.getElementById('auto-uniform-tol');
const autoTolVal = document.getElementById('auto-tol-val');

// Musica tema dos menus tocando tambem no Estudio 3D (xmas.mp3 no Evento Natalino | menu.mp3 no resto do ano)
const studioMusic = new Audio(
  isChristmasEventActive() ? './src/sounds/musics/xmas.mp3' : './src/sounds/musics/menu.mp3'
);
studioMusic.loop = true;
studioMusic.volume = 0.45;
let studioMusicEnabled = true;

function playStudioMusic() {
  if (!studioMusicEnabled) return;
  studioMusic.play().catch(() => {});
}
window.addEventListener('pointerdown', playStudioMusic, { passive: true });
window.addEventListener('keydown', playStudioMusic, { passive: true });
playStudioMusic();

if (switchStudioMusic) {
  switchStudioMusic.addEventListener('change', () => {
    studioMusicEnabled = switchStudioMusic.checked;
    if (studioMusicEnabled) playStudioMusic();
    else {
      studioMusic.pause();
      studioMusic.currentTime = 0;
    }
  });
}

for (const [key, pal] of Object.entries(CLUB_PALETTES)) {
  const opt = document.createElement('option');
  opt.value = key;
  opt.textContent = pal.name;
  clubSelect.appendChild(opt);
}

for (const [key, tone] of Object.entries(SKIN_TONES)) {
  const opt = document.createElement('option');
  opt.value = key;
  opt.textContent = tone.name;
  skinSelect.appendChild(opt);
}

for (const st of HAIR_STYLES) {
  const opt = document.createElement('option');
  opt.value = st.id;
  opt.textContent = st.name;
  hairStyleSelect.appendChild(opt);
}

for (const [key, hc] of Object.entries(HAIR_COLORS)) {
  const opt = document.createElement('option');
  opt.value = key;
  opt.textContent = hc.name;
  hairColorSelect.appendChild(opt);
}

const state = {
  camMode: 'ref',
  clubKey: 'UFR-JETS',
  skinToneKey: 'busto',
  hairStyle: 'curto',
  hairColorKey: 'preto',
  animId: 'correndo_bola',
  playing: true,
  speed: 1.0,
  progress: 0.0,
  wireframe: false,
  turntable: false,
  darkBg: true,
  previewKit: 'home', // 'home' | 'away'
  eyedropperTarget: null, // 'base' | 'detail' | null
};
clubSelect.value = state.clubKey;

// Mapeamento dos comandos de jogo para cada movimento do catalogo (quando aplicavel)
const ANIM_COMMANDS = {
  andando: 'Setas (sem bola)',
  correndo: 'W + Setas (ou toques em W p/ Sprint)',
  andando_bola: 'Setas (com bola) • E protege',
  correndo_bola: 'W + Setas (ou toques em W p/ Sprint)',
  drible_giro: 'Q + Seta → (com bola)',
  drible_stepback_perna: 'Q + Seta ← (com bola)',
  drible_esquiva_esq: 'Q + Seta ↑ (com bola)',
  drible_esquiva_dir: 'Q + Seta ↓ (com bola)',
  marcando_defesa: 'Segurar Q (sem bola)',
  toco_defesa: 'D (sem bola) / D no Tip-Off',
  roubo_bola: 'A (sem bola)',
  preparando_passe: 'Segurar S + Setas (com bola)',
  passe_curto_duas_maos: 'Soltar S (com bola)',
  lancamento_longo_uma_mao: 'A (ou E + A p/ Ponte Aérea)',
  arremesso: 'Toque curto D (ou E + D fora p/ Pump Fake)',
  enterrada_duas_maos: 'E + D + ↑ (no garrafão)',
  enterrada_tabela_uma_mao: 'Segurar D 0,8s–1,8s (no garrafão)',
  enterrada_jordan: 'E + D + → (no garrafão)',
  enterrada_debaixo_perna: 'E + D + ↓ (no garrafão)',
  enterrada_costas_180: 'E + D + ← (no garrafão)',
};

// Renderizar lista de movimentos do catalogo com seus respectivos comandos
const animButtons = new Map();
for (const anim of ANIMATION_CATALOG) {
  const btn = document.createElement('button');
  btn.className = 'anim-btn' + (anim.id === state.animId ? ' active' : '');
  const cmd = ANIM_COMMANDS[anim.id];
  btn.innerHTML = `
    <span class="anim-info">
      <span>${anim.name}</span>
      ${cmd ? `<span class="anim-cmd">⌨ ${cmd}</span>` : ''}
    </span>
    <span class="anim-cat">${anim.category}</span>
  `;
  btn.addEventListener('click', () => {
    state.animId = anim.id;
    state.progress = 0;
    state.playing = true;
    btnPlay.textContent = 'Pausar';
    btnPlay.classList.add('active');
    for (const [id, b] of animButtons.entries()) {
      b.classList.toggle('active', id === anim.id);
    }
    if (customGlbState.active && customGlbState.setAnimation) {
      customGlbState.setAnimation(anim.id, 0.12);
    }
    updatePill();
  });
  animListEl.appendChild(btn);
  animButtons.set(anim.id, btn);
}

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0e131f');

const camera = new THREE.PerspectiveCamera(
  32,
  window.innerWidth / window.innerHeight,
  0.05,
  60
);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 0.75;
controls.maxDistance = 8.0;
controls.maxPolarAngle = Math.PI * 0.52;

const hemiLight = new THREE.HemisphereLight('#ffffff', '#d8c2ae', 1.0);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight('#fff9f4', 1.75);
keyLight.position.set(-1.8, 4.0, 3.2);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 14;
keyLight.shadow.camera.left = -2.4;
keyLight.shadow.camera.right = 2.4;
keyLight.shadow.camera.top = 3.2;
keyLight.shadow.camera.bottom = -0.5;
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight('#f4e8dc', 0.85);
fillLight.position.set(2.4, 2.0, 2.4);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight('#ffffff', 0.58);
rimLight.position.set(0.8, 2.4, -3.0);
scene.add(rimLight);

const shadowFloor = new THREE.Mesh(
  new THREE.PlaneGeometry(14, 14),
  new THREE.ShadowMaterial({ opacity: 0.35 })
);
shadowFloor.rotation.x = -Math.PI / 2;
shadowFloor.receiveShadow = true;
scene.add(shadowFloor);

const floorRing = new THREE.Mesh(
  new THREE.RingGeometry(0.48, 0.50, 48),
  new THREE.MeshBasicMaterial({
    color: '#cbd5e1',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.7,
  })
);
floorRing.rotation.x = -Math.PI / 2;
floorRing.position.set(0, 0.002, 0);
scene.add(floorRing);

const stageGroup = new THREE.Group();
scene.add(stageGroup);

let playerModel = null;
// Bola real do jogo no Estudio (aparece acompanhando o modelo .glb personalizado sem fazer parte da animacao do .glb!)
const studioGameBall = new THREE.Mesh(
  new THREE.SphereGeometry(0.125, 16, 12),
  new THREE.MeshStandardMaterial({ map: createBasketballTexture(), flatShading: true, roughness: 0.62 })
);
studioGameBall.castShadow = true;
studioGameBall.visible = false;
stageGroup.add(studioGameBall);

// Rig invisivel leve apenas para calcular a trajetoria exata da bola do jogo quando um .glb esta em preview
const ballGuideModel = createNbuOfficialPlayer({
  clubKey: 'UFR-JETS',
  skinToneKey: 'busto',
  hairStyle: 'raspado',
  hairColorKey: 'preto',
  expression: 'focado',
});
ballGuideModel.group.visible = false;
stageGroup.add(ballGuideModel.group);

let customPack = createEmptyPack();
let pendingMapTargetModelId = null;
let customGlbState = {
  active: false,
  modelId: null,
  mapId: null,
  name: '',
  triangles: 0,
  group: null,
  mixer: null,
  setAnimation: null,
  clipsCount: 0,
};
let wireOverlays = [];

function disposeObject(obj) {
  obj.traverse((child) => {
    if (child.isMesh) {
      if (child.geometry) child.geometry.dispose();
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (!m) continue;
        if (m.map) m.map.dispose();
        m.dispose();
      }
    }
  });
}

function applyWireframeState() {
  for (const overlay of wireOverlays) {
    overlay.visible = state.wireframe;
    overlay.material.color.set(state.darkBg ? '#38bdf8' : '#0f172a');
  }
}

function attachWireOverlay(modelGroup) {
  const wireMat = new THREE.MeshBasicMaterial({
    color: state.darkBg ? '#38bdf8' : '#0f172a',
    wireframe: true,
    transparent: true,
    opacity: 0.30,
  });

  const pairs = [];
  modelGroup.traverse((child) => {
    if (child.isMesh && child.geometry) {
      const wire = new THREE.Mesh(child.geometry, wireMat);
      wire.visible = state.wireframe;
      wire.scale.setScalar(1.0015);
      pairs.push({ parent: child, wire });
    }
  });

  for (const { parent, wire } of pairs) {
    parent.add(wire);
    wireOverlays.push(wire);
  }
}

function applyCameraPreset(mode) {
  state.camMode = mode;
  if (mode === 'busto') {
    camera.position.set(0.0, 1.50, 1.25);
    controls.target.set(0.0, 1.48, 0.0);
  } else if (mode === 'full') {
    camera.position.set(0.0, 1.15, 4.10);
    controls.target.set(0.0, 1.05, 0.0);
  } else if (mode === 'side') {
    camera.position.set(3.85, 1.20, 0.65);
    controls.target.set(0.0, 1.05, 0.20);
  } else {
    camera.position.set(2.25, 1.35, 3.45);
    controls.target.set(0.0, 1.05, 0.15);
  }
  controls.update();
}

function renderCustomPackUI() {
  if (switchCustomEnabled) switchCustomEnabled.checked = Boolean(customPack.enabled);
  if (switchVarietyModels) switchVarietyModels.checked = Boolean(customPack.varietyModels);
  if (customPackPanel) customPackPanel.classList.toggle('hidden', !customPack.enabled);
  if (btnImportGlb) {
    btnImportGlb.textContent = customPack.varietyModels
      ? '+ Adicionar .GLB'
      : customPack.models.length > 0
      ? 'Trocar .GLB Base'
      : '+ Subir .GLB Base';
  }

  if (glbModelsListEl) {
    const visibleModels = customPack.varietyModels
      ? customPack.models
      : customPack.models.slice(0, 1);

    if (visibleModels.length === 0) {
      glbModelsListEl.innerHTML = `<div style="font-size:10px; color:var(--muted); text-align:center; padding:6px;">Nenhum arquivo .GLB adicionado ainda.</div>`;
    } else {
      glbModelsListEl.innerHTML = '';
      for (const mod of visibleModels) {
        const isSelectedModel = customGlbState.active && customGlbState.modelId === mod.id;
        const card = document.createElement('div');
        card.className = `glb-model-card${isSelectedModel ? ' active' : ''}`;

        const head = document.createElement('div');
        head.className = 'glb-model-head';
        const nameEl = document.createElement('span');
        nameEl.className = 'glb-model-name';
        nameEl.title = `Clique para visualizar ${mod.name}`;
        nameEl.textContent = `📦 ${mod.name}`;
        nameEl.addEventListener('click', () => previewPackModel(mod.id, null));

        const delBtn = document.createElement('button');
        delBtn.className = 'glb-mini-btn';
        delBtn.style.color = '#fca5a5';
        delBtn.textContent = '×';
        delBtn.title = 'Remover modelo';
        delBtn.addEventListener('click', async () => {
          customPack.models = customPack.models.filter((x) => x.id !== mod.id);
          await saveCustomPack(customPack);
          if (customGlbState.modelId === mod.id) rebuildModel();
          renderCustomPackUI();
        });
        head.append(nameEl, delBtn);
        card.appendChild(head);

        // Sub-secao de Mapas de Textura (Sprites) propria deste modelo .GLB!
        const mapsSub = document.createElement('div');
        mapsSub.className = 'glb-maps-sub';

        const mapsHead = document.createElement('div');
        mapsHead.className = 'glb-maps-head';
        const mapsTitle = document.createElement('span');
        mapsTitle.textContent = `Mapas / Sprites (${(mod.maps || []).length})`;
        const addMapBtn = document.createElement('button');
        addMapBtn.className = 'glb-mini-btn';
        addMapBtn.textContent = '+ Mapa';
        addMapBtn.title = 'Adicionar sprite/textura (.png/.jpg/.webp) para este modelo';
        addMapBtn.addEventListener('click', () => {
          pendingMapTargetModelId = mod.id;
          if (glbMapInput) glbMapInput.click();
        });
        mapsHead.append(mapsTitle, addMapBtn);
        mapsSub.appendChild(mapsHead);

        const chips = document.createElement('div');
        chips.className = 'glb-map-chips';

        // Chip "Original" (textura embutida do .glb)
        const origChip = document.createElement('span');
        origChip.className = `glb-map-chip${isSelectedModel && !customGlbState.mapId ? ' active' : ''}`;
        origChip.textContent = 'Original';
        origChip.addEventListener('click', () => previewPackModel(mod.id, null));
        chips.appendChild(origChip);

        for (const mp of mod.maps || []) {
          const chip = document.createElement('span');
          chip.className = `glb-map-chip${isSelectedModel && customGlbState.mapId === mp.id ? ' active' : ''}`;
          const img = document.createElement('img');
          img.className = 'glb-map-thumb';
          img.src = mp.dataUrl;
          const lbl = document.createElement('span');
          lbl.textContent = mp.name.replace(/\.[^.]+$/, '').slice(0, 14);
          const xBtn = document.createElement('span');
          xBtn.className = 'glb-chip-del';
          xBtn.textContent = '×';
          xBtn.title = 'Remover mapa';
          xBtn.addEventListener('click', async (ev) => {
            ev.stopPropagation();
            mod.maps = (mod.maps || []).filter((x) => x.id !== mp.id);
            await saveCustomPack(customPack);
            if (customGlbState.mapId === mp.id) previewPackModel(mod.id, null);
            else renderCustomPackUI();
          });
          chip.addEventListener('click', () => previewPackModel(mod.id, mp.id));
          chip.append(img, lbl, xBtn);
          chips.appendChild(chip);
        }

        mapsSub.appendChild(chips);
        card.appendChild(mapsSub);
        glbModelsListEl.appendChild(card);
      }
    }
  }

  if (glbStatusEl) {
    if (!customPack.enabled) {
      glbStatusEl.textContent = 'Usando modelo oficial NBU';
      glbStatusEl.style.color = 'var(--muted)';
    } else if (customGlbState.active) {
      glbStatusEl.textContent = `Preview: ${customGlbState.name} (${customGlbState.triangles.toLocaleString('pt-BR')} tris • ${customGlbState.clipsCount} anim.)`;
      glbStatusEl.style.color = '#86efac';
    } else {
      const mCount = customPack.varietyModels ? customPack.models.length : Math.min(1, customPack.models.length);
      const tCount = customPack.models.reduce((acc, m) => acc + (m.maps ? m.maps.length : 0), 0);
      glbStatusEl.textContent = `Pack ativo: ${mCount} GLB • ${tCount} mapa(s) de textura`;
      glbStatusEl.style.color = '#93c5fd';
    }
  }
}

function updatePill() {
  if (customGlbState.active) {
    labelsOverlay.innerHTML = `
      <div class="model-pill">GLB Personalizado: ${customGlbState.name} • ${customGlbState.triangles.toLocaleString('pt-BR')} tris</div>
    `;
    animExprTagEl.textContent = customGlbState.clipsCount > 0 ? `Animação embutida (${customGlbState.clipsCount} clips)` : 'Modelo estático (.glb)';
    return;
  }
  const meta = ANIMATION_CATALOG.find((a) => a.id === state.animId) || ANIMATION_CATALOG[0];
  const tris = playerModel ? playerModel.stats.triangles.toLocaleString('pt-BR') : '—';
  labelsOverlay.innerHTML = `
    <div class="model-pill">${meta.name} • ${tris} tris (3D Tempo Real)</div>
  `;
  animExprTagEl.textContent = `Expressão: ${meta.expression}`;
}

function clearStageVisuals() {
  if (playerModel) {
    disposeObject(playerModel.group);
    stageGroup.remove(playerModel.group);
    playerModel = null;
  }
  if (customGlbState.group) {
    disposeObject(customGlbState.group);
    stageGroup.remove(customGlbState.group);
    customGlbState.group = null;
    customGlbState.mixer = null;
    customGlbState.setAnimation = null;
  }
  studioGameBall.visible = false;
  wireOverlays = [];
}

function rebuildModel() {
  clearStageVisuals();
  customGlbState.active = false;
  customGlbState.modelId = null;
  customGlbState.mapId = null;

  playerModel = createNbuOfficialPlayer({
    clubKey: state.clubKey,
    skinToneKey: state.skinToneKey,
    hairStyle: state.hairStyle,
    hairColorKey: state.hairColorKey,
    expression: 'focado',
  });

  attachWireOverlay(playerModel.group);
  stageGroup.add(playerModel.group);
  applyWireframeState();
  renderCustomPackUI();
  renderAutoUniformUI();
  updatePill();
}

async function previewPackModel(modelId, mapId = null) {
  const mod = customPack.models.find((m) => m.id === modelId);
  if (!mod || !mod.buffer) return;
  try {
    if (glbStatusEl) {
      glbStatusEl.textContent = `Carregando ${mod.name}...`;
      glbStatusEl.style.color = '#fde047';
    }
    const parsed = await parseCustomGlb(mod.buffer);
    // Se ainda nao tem configuracao autoUniform, detecta automaticamente camisa, detalhe, pele e cabelo!
    if (parsed.baseTextureInfo && !mod.autoUniform) {
      const detected = autoDetectUniformColors(parsed.baseTextureInfo.image);
      mod.autoUniform = {
        enabled: false,
        baseColor: detected.baseColor,
        detailColor: detected.detailColor,
        skinColor: detected.skinColor,
        hairColor: detected.hairColor,
        recolorSkin: true,
        recolorHair: true,
        tolerance: 36,
      };
      await saveCustomPack(customPack);
    } else if (parsed.baseTextureInfo && mod.autoUniform && !mod.autoUniform.skinColor) {
      const detected = autoDetectUniformColors(parsed.baseTextureInfo.image);
      mod.autoUniform.skinColor = detected.skinColor;
      mod.autoUniform.hairColor = detected.hairColor;
      if (mod.autoUniform.recolorSkin === undefined) mod.autoUniform.recolorSkin = true;
      if (mod.autoUniform.recolorHair === undefined) mod.autoUniform.recolorHair = true;
      await saveCustomPack(customPack);
    }

    let overrideTexture = null;
    let mapLabel = '';
    if (mapId) {
      const mp = (mod.maps || []).find((x) => x.id === mapId);
      if (mp) {
        overrideTexture = await loadGlbSpriteTexture(mp.dataUrl);
        mapLabel = ` [${mp.name}]`;
      }
    } else if (parsed.baseTextureInfo && mod.autoUniform && mod.autoUniform.enabled) {
      const pal = CLUB_PALETTES[state.clubKey] || CLUB_PALETTES['UFR-JETS'];
      const { targetBaseHex, targetDetailHex } = resolveClubKitColors(pal, state.previewKit);
      const skinHex = (SKIN_TONES[state.skinToneKey] && SKIN_TONES[state.skinToneKey].hex) || null;
      const hairHex = (HAIR_COLORS[state.hairColorKey] && HAIR_COLORS[state.hairColorKey].hex) || null;
      overrideTexture = createClubRecoloredTexture(parsed.baseTextureInfo.image, {
        targetBaseHex,
        targetDetailHex,
        srcBaseHex: mod.autoUniform.baseColor,
        srcDetailHex: mod.autoUniform.detailColor,
        tolerance: mod.autoUniform.tolerance,
        recolorSkin: Boolean(mod.autoUniform.recolorSkin),
        srcSkinHex: mod.autoUniform.skinColor || '#c99874',
        targetSkinHex: skinHex,
        recolorHair: Boolean(mod.autoUniform.recolorHair),
        srcHairHex: mod.autoUniform.hairColor || '#1f1b18',
        targetHairHex: hairHex,
      });
      mapLabel = ` [${state.clubKey} • ${state.previewKit === 'home' ? 'Titular' : 'Reserva'}]`;
    }
    const inst = instantiateCustomGlb(parsed, { overrideTexture });

    clearStageVisuals();
    customGlbState = {
      active: true,
      modelId: mod.id,
      mapId: mapId || null,
      name: `${mod.name}${mapLabel}`,
      triangles: parsed.triangles,
      group: inst.group,
      mixer: inst.mixer,
      setAnimation: inst.setAnimation,
      clipsCount: parsed.animations.length,
      baseTextureInfo: parsed.baseTextureInfo || null,
    };
    if (inst.setAnimation) {
      inst.setAnimation(state.animId, 0.05);
    }

    attachWireOverlay(inst.group);
    stageGroup.add(inst.group);
    applyWireframeState();
    renderCustomPackUI();
    renderAutoUniformUI();
    updatePill();
  } catch (err) {
    if (glbStatusEl) {
      glbStatusEl.textContent = `Erro ao importar .glb: ${err.message || err}`;
      glbStatusEl.style.color = '#fca5a5';
    }
  }
}

function getActiveCustomModelEntry() {
  if (!customGlbState.active || !customGlbState.modelId) return null;
  return customPack.models.find((m) => m.id === customGlbState.modelId) || null;
}

function drawSpritePreviewCanvas() {
  if (!glbSpriteCanvas || !customGlbState.baseTextureInfo || !customGlbState.baseTextureInfo.image) return;
  const ctx = glbSpriteCanvas.getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, glbSpriteCanvas.width, glbSpriteCanvas.height);
  ctx.drawImage(customGlbState.baseTextureInfo.image, 0, 0, glbSpriteCanvas.width, glbSpriteCanvas.height);
}

function applyLiveAutoUniformToStage() {
  const mod = getActiveCustomModelEntry();
  if (!mod || !customGlbState.group || !customGlbState.baseTextureInfo || customGlbState.mapId) return;
  if (!mod.autoUniform || !mod.autoUniform.enabled) {
    // Volta para a textura original recarregando o modelo do cache em memoria
    previewPackModel(mod.id, null);
    return;
  }
  const pal = CLUB_PALETTES[state.clubKey] || CLUB_PALETTES['UFR-JETS'];
  const { targetBaseHex, targetDetailHex } = resolveClubKitColors(pal, state.previewKit);
  const skinHex = (SKIN_TONES[state.skinToneKey] && SKIN_TONES[state.skinToneKey].hex) || null;
  const hairHex = (HAIR_COLORS[state.hairColorKey] && HAIR_COLORS[state.hairColorKey].hex) || null;
  const recolored = createClubRecoloredTexture(customGlbState.baseTextureInfo.image, {
    targetBaseHex,
    targetDetailHex,
    srcBaseHex: mod.autoUniform.baseColor,
    srcDetailHex: mod.autoUniform.detailColor,
    tolerance: mod.autoUniform.tolerance,
    recolorSkin: Boolean(mod.autoUniform.recolorSkin),
    srcSkinHex: mod.autoUniform.skinColor || '#c99874',
    targetSkinHex: skinHex,
    recolorHair: Boolean(mod.autoUniform.recolorHair),
    srcHairHex: mod.autoUniform.hairColor || '#1f1b18',
    targetHairHex: hairHex,
  });
  applyTextureToGlbInstance(customGlbState.group, recolored);
  customGlbState.name = `${mod.name} [${state.clubKey} • ${state.previewKit === 'home' ? 'Titular' : 'Reserva'}]`;
  updatePill();
  renderCustomPackUI();
}

function renderAutoUniformUI() {
  if (!autoUniformBox) return;
  const mod = getActiveCustomModelEntry();
  const info = customGlbState.baseTextureInfo;
  if (!mod || !info) {
    autoUniformBox.classList.add('hidden');
    return;
  }
  autoUniformBox.classList.remove('hidden');
  if (glbSpriteMetaEl) {
    glbSpriteMetaEl.textContent = `Sprite: ${info.name} (${info.width}×${info.height})`;
  }
  const cfg = mod.autoUniform || {
    enabled: false,
    baseColor: '#ececec',
    detailColor: '#b91c1c',
    skinColor: '#c99874',
    hairColor: '#1f1b18',
    recolorSkin: true,
    recolorHair: true,
    tolerance: 36,
  };
  if (switchAutoUniform) switchAutoUniform.checked = Boolean(cfg.enabled);
  if (autoUniformControls) autoUniformControls.classList.toggle('hidden', !cfg.enabled);
  if (autoBaseColorInput) autoBaseColorInput.value = cfg.baseColor || '#ececec';
  if (autoDetailColorInput) autoDetailColorInput.value = cfg.detailColor || '#b91c1c';
  if (autoSkinColorInput) autoSkinColorInput.value = cfg.skinColor || '#c99874';
  if (autoHairColorInput) autoHairColorInput.value = cfg.hairColor || '#1f1b18';
  if (switchAutoSkin) switchAutoSkin.checked = cfg.recolorSkin !== false;
  if (switchAutoHair) switchAutoHair.checked = cfg.recolorHair !== false;
  if (autoUniformTol) autoUniformTol.value = String(cfg.tolerance || 36);
  if (autoTolVal) autoTolVal.textContent = String(cfg.tolerance || 36);
  if (btnKitToggle) btnKitToggle.textContent = `Kit: ${state.previewKit === 'home' ? 'Titular' : 'Reserva'}`;
  if (btnPickBase) btnPickBase.classList.toggle('active', state.eyedropperTarget === 'base');
  if (btnPickDetail) btnPickDetail.classList.toggle('active', state.eyedropperTarget === 'detail');
  if (btnPickSkin) btnPickSkin.classList.toggle('active', state.eyedropperTarget === 'skin');
  if (btnPickHair) btnPickHair.classList.toggle('active', state.eyedropperTarget === 'hair');
  if (cfg.enabled) drawSpritePreviewCanvas();
}

if (switchAutoUniform) {
  switchAutoUniform.addEventListener('change', async () => {
    const mod = getActiveCustomModelEntry();
    if (!mod) return;
    mod.autoUniform = mod.autoUniform || { enabled: false, baseColor: '#ececec', detailColor: '#b91c1c', tolerance: 36 };
    mod.autoUniform.enabled = switchAutoUniform.checked;
    await saveCustomPack(customPack);
    customGlbState.mapId = null;
    renderAutoUniformUI();
    applyLiveAutoUniformToStage();
  });
}

if (autoBaseColorInput) {
  autoBaseColorInput.addEventListener('input', async () => {
    const mod = getActiveCustomModelEntry();
    if (!mod || !mod.autoUniform) return;
    mod.autoUniform.baseColor = autoBaseColorInput.value;
    await saveCustomPack(customPack);
    applyLiveAutoUniformToStage();
  });
}

if (autoDetailColorInput) {
  autoDetailColorInput.addEventListener('input', async () => {
    const mod = getActiveCustomModelEntry();
    if (!mod || !mod.autoUniform) return;
    mod.autoUniform.detailColor = autoDetailColorInput.value;
    await saveCustomPack(customPack);
    applyLiveAutoUniformToStage();
  });
}

if (autoSkinColorInput) {
  autoSkinColorInput.addEventListener('input', async () => {
    const mod = getActiveCustomModelEntry();
    if (!mod || !mod.autoUniform) return;
    mod.autoUniform.skinColor = autoSkinColorInput.value;
    await saveCustomPack(customPack);
    applyLiveAutoUniformToStage();
  });
}

if (autoHairColorInput) {
  autoHairColorInput.addEventListener('input', async () => {
    const mod = getActiveCustomModelEntry();
    if (!mod || !mod.autoUniform) return;
    mod.autoUniform.hairColor = autoHairColorInput.value;
    await saveCustomPack(customPack);
    applyLiveAutoUniformToStage();
  });
}

if (switchAutoSkin) {
  switchAutoSkin.addEventListener('change', async () => {
    const mod = getActiveCustomModelEntry();
    if (!mod || !mod.autoUniform) return;
    mod.autoUniform.recolorSkin = switchAutoSkin.checked;
    await saveCustomPack(customPack);
    applyLiveAutoUniformToStage();
  });
}

if (switchAutoHair) {
  switchAutoHair.addEventListener('change', async () => {
    const mod = getActiveCustomModelEntry();
    if (!mod || !mod.autoUniform) return;
    mod.autoUniform.recolorHair = switchAutoHair.checked;
    await saveCustomPack(customPack);
    applyLiveAutoUniformToStage();
  });
}

if (autoUniformTol) {
  autoUniformTol.addEventListener('input', async () => {
    const mod = getActiveCustomModelEntry();
    if (!mod || !mod.autoUniform) return;
    mod.autoUniform.tolerance = Number(autoUniformTol.value);
    if (autoTolVal) autoTolVal.textContent = String(mod.autoUniform.tolerance);
    await saveCustomPack(customPack);
    applyLiveAutoUniformToStage();
  });
}

if (btnPickBase) {
  btnPickBase.addEventListener('click', () => {
    state.eyedropperTarget = state.eyedropperTarget === 'base' ? null : 'base';
    renderAutoUniformUI();
  });
}

if (btnPickDetail) {
  btnPickDetail.addEventListener('click', () => {
    state.eyedropperTarget = state.eyedropperTarget === 'detail' ? null : 'detail';
    renderAutoUniformUI();
  });
}

if (btnPickSkin) {
  btnPickSkin.addEventListener('click', () => {
    state.eyedropperTarget = state.eyedropperTarget === 'skin' ? null : 'skin';
    renderAutoUniformUI();
  });
}

if (btnPickHair) {
  btnPickHair.addEventListener('click', () => {
    state.eyedropperTarget = state.eyedropperTarget === 'hair' ? null : 'hair';
    renderAutoUniformUI();
  });
}

if (glbSpriteCanvas) {
  glbSpriteCanvas.addEventListener('click', async (ev) => {
    const mod = getActiveCustomModelEntry();
    if (!mod || !mod.autoUniform) return;
    const rect = glbSpriteCanvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(glbSpriteCanvas.width - 1, Math.floor(((ev.clientX - rect.left) / rect.width) * glbSpriteCanvas.width)));
    const y = Math.max(0, Math.min(glbSpriteCanvas.height - 1, Math.floor(((ev.clientY - rect.top) / rect.height) * glbSpriteCanvas.height)));
    const ctx = glbSpriteCanvas.getContext('2d', { willReadFrequently: true });
    const px = ctx.getImageData(x, y, 1, 1).data;
    const toH = (v) => v.toString(16).padStart(2, '0');
    const hex = `#${toH(px[0])}${toH(px[1])}${toH(px[2])}`;
    const target = state.eyedropperTarget || 'base';
    if (target === 'detail') mod.autoUniform.detailColor = hex;
    else if (target === 'skin') mod.autoUniform.skinColor = hex;
    else if (target === 'hair') mod.autoUniform.hairColor = hex;
    else mod.autoUniform.baseColor = hex;
    state.eyedropperTarget = null;
    await saveCustomPack(customPack);
    renderAutoUniformUI();
    applyLiveAutoUniformToStage();
  });
}

if (btnAutoDetect) {
  btnAutoDetect.addEventListener('click', async () => {
    const mod = getActiveCustomModelEntry();
    if (!mod || !customGlbState.baseTextureInfo) return;
    const detected = autoDetectUniformColors(customGlbState.baseTextureInfo.image);
    mod.autoUniform = {
      ...(mod.autoUniform || {}),
      enabled: true,
      baseColor: detected.baseColor,
      detailColor: detected.detailColor,
      skinColor: detected.skinColor,
      hairColor: detected.hairColor,
    };
    await saveCustomPack(customPack);
    renderAutoUniformUI();
    applyLiveAutoUniformToStage();
  });
}

if (btnKitToggle) {
  btnKitToggle.addEventListener('click', () => {
    state.previewKit = state.previewKit === 'home' ? 'away' : 'home';
    renderAutoUniformUI();
    applyLiveAutoUniformToStage();
  });
}

if (switchCustomEnabled) {
  switchCustomEnabled.addEventListener('change', async () => {
    customPack.enabled = switchCustomEnabled.checked;
    await saveCustomPack(customPack);
    if (!customPack.enabled && customGlbState.active) {
      rebuildModel();
    } else {
      renderCustomPackUI();
    }
  });
}

if (switchVarietyModels) {
  switchVarietyModels.addEventListener('change', async () => {
    customPack.varietyModels = switchVarietyModels.checked;
    await saveCustomPack(customPack);
    renderCustomPackUI();
  });
}

if (btnImportGlb && glbFileInput) {
  btnImportGlb.addEventListener('click', () => glbFileInput.click());
  glbFileInput.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const buffer = await file.arrayBuffer();
    const newEntry = {
      id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: file.name,
      buffer,
      maps: [],
    };
    if (customPack.varietyModels) {
      customPack.models.push(newEntry);
    } else {
      // Modo 1 GLB base: preserva os mapas ja enviados ao trocar o arquivo base!
      const prevMaps = customPack.models[0] ? customPack.models[0].maps || [] : [];
      newEntry.maps = prevMaps;
      customPack.models = [newEntry];
    }
    customPack.enabled = true;
    await saveCustomPack(customPack);
    await previewPackModel(newEntry.id, null);
    glbFileInput.value = '';
  });
}

if (glbMapInput) {
  glbMapInput.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    const mod = customPack.models.find((m) => m.id === pendingMapTargetModelId);
    if (!files.length || !mod) return;
    mod.maps = mod.maps || [];
    let lastAddedId = null;
    for (const file of files) {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      mod.maps.push({ id, name: file.name, dataUrl });
      lastAddedId = id;
    }
    await saveCustomPack(customPack);
    await previewPackModel(mod.id, lastAddedId);
    glbMapInput.value = '';
  });
}

if (btnPreviewDefault) {
  btnPreviewDefault.addEventListener('click', () => rebuildModel());
}

if (btnGlbClearAll) {
  btnGlbClearAll.addEventListener('click', async () => {
    await clearCustomPack();
    customPack = createEmptyPack();
    rebuildModel();
  });
}

if (btnExportBlenderPy) {
  btnExportBlenderPy.addEventListener('click', () => {
    try {
      const pySource = generateBlenderPythonScript(20);
      const blob = new Blob([pySource], { type: 'text/x-python;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'nbu_blender_animador.py';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      if (glbStatusEl) {
        glbStatusEl.textContent = 'Script nbu_blender_animador.py baixado! Rode no Blender (Scripting -> Run Script).';
        glbStatusEl.style.color = '#93c5fd';
      }
    } catch (err) {
      if (glbStatusEl) {
        glbStatusEl.textContent = `Erro ao gerar script: ${err.message || err}`;
        glbStatusEl.style.color = '#fca5a5';
      }
    }
  });
}

camButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    camButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    applyCameraPreset(btn.dataset.cam);
  });
});

speedButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    speedButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.speed = Number(btn.dataset.speed);
  });
});

btnPlay.addEventListener('click', () => {
  state.playing = !state.playing;
  btnPlay.textContent = state.playing ? 'Pausar' : 'Reproduzir';
  btnPlay.classList.toggle('active', state.playing);
});

timelineSlider.addEventListener('input', (e) => {
  state.playing = false;
  btnPlay.textContent = 'Reproduzir';
  btnPlay.classList.remove('active');
  state.progress = Number(e.target.value) / 1000;
});

clubSelect.addEventListener('change', (e) => {
  state.clubKey = e.target.value;
  const mod = getActiveCustomModelEntry();
  if (customGlbState.active && mod && mod.autoUniform && mod.autoUniform.enabled && !customGlbState.mapId) {
    applyLiveAutoUniformToStage();
  } else {
    rebuildModel();
  }
});

skinSelect.addEventListener('change', (e) => {
  state.skinToneKey = e.target.value;
  const mod = getActiveCustomModelEntry();
  if (customGlbState.active && mod && mod.autoUniform && mod.autoUniform.enabled && mod.autoUniform.recolorSkin !== false && !customGlbState.mapId) {
    applyLiveAutoUniformToStage();
  } else {
    rebuildModel();
  }
});

hairStyleSelect.addEventListener('change', (e) => {
  state.hairStyle = e.target.value;
  rebuildModel();
});

hairColorSelect.addEventListener('change', (e) => {
  state.hairColorKey = e.target.value;
  const mod = getActiveCustomModelEntry();
  if (customGlbState.active && mod && mod.autoUniform && mod.autoUniform.enabled && mod.autoUniform.recolorHair !== false && !customGlbState.mapId) {
    applyLiveAutoUniformToStage();
  } else {
    rebuildModel();
  }
});

if (switchWireframe) {
  switchWireframe.addEventListener('change', () => {
    state.wireframe = switchWireframe.checked;
    applyWireframeState();
  });
}

if (switchTurntable) {
  switchTurntable.addEventListener('change', () => {
    state.turntable = switchTurntable.checked;
  });
}

if (switchDarkBg) {
  switchDarkBg.addEventListener('change', () => {
    state.darkBg = switchDarkBg.checked;
    scene.background.set(state.darkBg ? '#0e131f' : '#ffffff');
    shadowFloor.material.opacity = state.darkBg ? 0.35 : 0.16;
    applyWireframeState();
  });
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

rebuildModel();
applyCameraPreset('ref');

// Mantem nosso modelo oficial NBU visivel no Estudio ate que o usuario clique em um .glb do Pack!
loadCustomPack().then((pack) => {
  customPack = pack || createEmptyPack();
  renderCustomPackUI();
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (customGlbState.active && customGlbState.group) {
    const meta = ANIMATION_CATALOG.find((a) => a.id === state.animId) || ANIMATION_CATALOG[0];
    if (state.playing) {
      state.progress = (state.progress + (dt * state.speed) / meta.duration) % 1;
      timelineSlider.value = String(Math.round(state.progress * 1000));
    }
    animPhaseEl.textContent = `Fase: ${Math.round(state.progress * 100)}%`;

    if (customGlbState.mixer && state.playing) {
      customGlbState.mixer.update(dt * state.speed);
    }

    // Bola real do jogo acompanhando o modelo personalizado no Estudio (nao faz parte do .glb!)
    if (meta.hasBall) {
      applyAnimationPose(ballGuideModel.rig, state.animId, state.progress, { autoExpression: false });
      studioGameBall.visible = true;
      studioGameBall.position.copy(ballGuideModel.rig.ball.position);
      studioGameBall.position.y += ballGuideModel.rig.root.position.y;
      studioGameBall.rotation.copy(ballGuideModel.rig.ball.rotation);
    } else {
      studioGameBall.visible = false;
    }

    if (state.turntable) {
      stageGroup.rotation.y += dt * 0.55;
    } else {
      stageGroup.rotation.y = 0;
    }
  } else if (playerModel) {
    const meta = ANIMATION_CATALOG.find((a) => a.id === state.animId) || ANIMATION_CATALOG[0];
    if (state.playing) {
      state.progress = (state.progress + (dt * state.speed) / meta.duration) % 1;
      timelineSlider.value = String(Math.round(state.progress * 1000));
    }
    animPhaseEl.textContent = `Fase: ${Math.round(state.progress * 100)}%`;

    applyAnimationPose(playerModel.rig, state.animId, state.progress, { autoExpression: true });

    if (state.turntable) {
      stageGroup.rotation.y += dt * 0.55;
    } else {
      stageGroup.rotation.y = 0;
    }
  }

  controls.update();
  renderer.render(scene, camera);
}
animate();
