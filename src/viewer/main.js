import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { CLUB_PALETTES, SKIN_TONES } from '../textures/playerTextures.js';
import { createNbuOfficialPlayer } from '../models/playerNbuModel.js';
import { HAIR_STYLES, HAIR_COLORS } from '../models/playerHairStyles.js';
import { ANIMATION_CATALOG, applyAnimationPose } from '../animations/playerAnimations.js';
import {
  saveCustomGlb,
  loadCustomGlbRecord,
  setCustomGlbUseInMatch,
  clearCustomGlb,
  parseCustomGlb,
  instantiateCustomGlb,
} from '../models/customGlbStore.js';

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
const btnWireframe = document.getElementById('btn-wireframe');
const btnTurntable = document.getElementById('btn-turntable');
const btnBg = document.getElementById('btn-bg');
const btnStudioMusic = document.getElementById('btn-studio-music');
const btnImportGlb = document.getElementById('btn-import-glb');
const btnGlbUseMatch = document.getElementById('btn-glb-use-match');
const btnGlbReset = document.getElementById('btn-glb-reset');
const glbFileInput = document.getElementById('glb-file-input');
const glbStatusEl = document.getElementById('glb-status');

// Musica tema dos menus tocando tambem no Estudio 3D (src/sounds/musics/menu.mp3)
const studioMusic = new Audio('./src/sounds/musics/menu.mp3');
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

if (btnStudioMusic) {
  btnStudioMusic.addEventListener('click', (e) => {
    e.stopPropagation();
    studioMusicEnabled = !studioMusicEnabled;
    btnStudioMusic.textContent = `Música: ${studioMusicEnabled ? 'ON' : 'OFF'}`;
    btnStudioMusic.classList.toggle('active', studioMusicEnabled);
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
  darkBg: false,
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
    updatePill();
  });
  animListEl.appendChild(btn);
  animButtons.set(anim.id, btn);
}

const scene = new THREE.Scene();
scene.background = new THREE.Color('#ffffff');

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
  new THREE.ShadowMaterial({ opacity: 0.16 })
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
let customGlbState = {
  active: false,
  name: '',
  triangles: 0,
  useInMatch: true,
  group: null,
  mixer: null,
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

function updateGlbControlsUI() {
  if (!glbStatusEl) return;
  if (customGlbState.active) {
    glbStatusEl.textContent = `GLB ativo: ${customGlbState.name} (${customGlbState.triangles.toLocaleString('pt-BR')} tris${customGlbState.clipsCount > 0 ? ` • ${customGlbState.clipsCount} anim.` : ''})`;
    glbStatusEl.style.color = '#86efac';
    if (btnGlbUseMatch) {
      btnGlbUseMatch.style.display = 'inline-block';
      btnGlbUseMatch.textContent = `Na Partida: ${customGlbState.useInMatch ? 'ON' : 'OFF'}`;
      btnGlbUseMatch.classList.toggle('active', customGlbState.useInMatch);
    }
    if (btnGlbReset) btnGlbReset.style.display = 'inline-block';
  } else {
    glbStatusEl.textContent = 'Usando modelo oficial NBU';
    glbStatusEl.style.color = 'var(--muted)';
    if (btnGlbUseMatch) btnGlbUseMatch.style.display = 'none';
    if (btnGlbReset) btnGlbReset.style.display = 'none';
  }
}

function updatePill() {
  if (customGlbState.active) {
    labelsOverlay.innerHTML = `
      <div class="model-pill">GLB Personalizado: ${customGlbState.name} • ${customGlbState.triangles.toLocaleString('pt-BR')} tris</div>
    `;
    animExprTagEl.textContent = customGlbState.clipsCount > 0 ? 'Animação embutida (.glb)' : 'Modelo estático (.glb)';
    return;
  }
  const meta = ANIMATION_CATALOG.find((a) => a.id === state.animId) || ANIMATION_CATALOG[0];
  const tris = playerModel ? playerModel.stats.triangles.toLocaleString('pt-BR') : '—';
  labelsOverlay.innerHTML = `
    <div class="model-pill">${meta.name} • ${tris} tris (3D Tempo Real)</div>
  `;
  animExprTagEl.textContent = `Expressão: ${meta.expression}`;
}

function rebuildModel() {
  if (playerModel) {
    disposeObject(playerModel.group);
    playerModel = null;
  }
  if (customGlbState.group) {
    disposeObject(customGlbState.group);
    customGlbState.group = null;
    customGlbState.mixer = null;
  }
  customGlbState.active = false;
  stageGroup.clear();
  wireOverlays = [];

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
  updateGlbControlsUI();
  updatePill();
}

async function mountCustomGlb(name, arrayBuffer, useInMatch = true) {
  try {
    if (glbStatusEl) {
      glbStatusEl.textContent = `Carregando ${name}...`;
      glbStatusEl.style.color = '#fde047';
    }
    const parsed = await parseCustomGlb(arrayBuffer);
    const inst = instantiateCustomGlb(parsed);

    if (playerModel) {
      disposeObject(playerModel.group);
      playerModel = null;
    }
    if (customGlbState.group) {
      disposeObject(customGlbState.group);
    }
    stageGroup.clear();
    wireOverlays = [];

    customGlbState = {
      active: true,
      name,
      triangles: parsed.triangles,
      useInMatch: Boolean(useInMatch),
      group: inst.group,
      mixer: inst.mixer,
      clipsCount: parsed.animations.length,
    };

    attachWireOverlay(inst.group);
    stageGroup.add(inst.group);
    applyWireframeState();
    updateGlbControlsUI();
    updatePill();
  } catch (err) {
    if (glbStatusEl) {
      glbStatusEl.textContent = `Erro ao importar .glb: ${err.message || err}`;
      glbStatusEl.style.color = '#fca5a5';
    }
  }
}

if (btnImportGlb && glbFileInput) {
  btnImportGlb.addEventListener('click', () => glbFileInput.click());
  glbFileInput.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const buffer = await file.arrayBuffer();
    await saveCustomGlb({ name: file.name, buffer, useInMatch: true });
    await mountCustomGlb(file.name, buffer, true);
    glbFileInput.value = '';
  });
}

if (btnGlbUseMatch) {
  btnGlbUseMatch.addEventListener('click', async () => {
    customGlbState.useInMatch = !customGlbState.useInMatch;
    await setCustomGlbUseInMatch(customGlbState.useInMatch);
    updateGlbControlsUI();
  });
}

if (btnGlbReset) {
  btnGlbReset.addEventListener('click', async () => {
    await clearCustomGlb();
    rebuildModel();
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
  rebuildModel();
});

skinSelect.addEventListener('change', (e) => {
  state.skinToneKey = e.target.value;
  rebuildModel();
});

hairStyleSelect.addEventListener('change', (e) => {
  state.hairStyle = e.target.value;
  rebuildModel();
});

hairColorSelect.addEventListener('change', (e) => {
  state.hairColorKey = e.target.value;
  rebuildModel();
});

btnWireframe.addEventListener('click', () => {
  state.wireframe = !state.wireframe;
  btnWireframe.textContent = `Wireframe: ${state.wireframe ? 'ON' : 'OFF'}`;
  btnWireframe.classList.toggle('active', state.wireframe);
  applyWireframeState();
});

btnTurntable.addEventListener('click', () => {
  state.turntable = !state.turntable;
  btnTurntable.textContent = `Girar: ${state.turntable ? 'ON' : 'OFF'}`;
  btnTurntable.classList.toggle('active', state.turntable);
});

btnBg.addEventListener('click', () => {
  state.darkBg = !state.darkBg;
  btnBg.textContent = `Fundo: ${state.darkBg ? 'Escuro' : 'Claro'}`;
  scene.background.set(state.darkBg ? '#0e131f' : '#ffffff');
  shadowFloor.material.opacity = state.darkBg ? 0.35 : 0.16;
  applyWireframeState();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

rebuildModel();
applyCameraPreset('ref');

// Mantem nosso modelo oficial NBU visivel no Estudio ate que o usuario importe um .glb!
// Se ja houver um .glb salvo para partidas, apenas atualiza o status e os controles.
loadCustomGlbRecord().then((rec) => {
  if (rec && rec.buffer && glbStatusEl) {
    customGlbState.name = rec.name;
    customGlbState.useInMatch = rec.useInMatch !== false;
    glbStatusEl.textContent = `GLB salvo p/ partida: ${rec.name}`;
    glbStatusEl.style.color = '#93c5fd';
    if (btnGlbUseMatch) {
      btnGlbUseMatch.style.display = 'inline-block';
      btnGlbUseMatch.textContent = `Na Partida: ${customGlbState.useInMatch ? 'ON' : 'OFF'}`;
      btnGlbUseMatch.classList.toggle('active', customGlbState.useInMatch);
    }
    if (btnGlbReset) btnGlbReset.style.display = 'inline-block';
  }
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (customGlbState.active && customGlbState.group) {
    if (customGlbState.mixer && state.playing) {
      customGlbState.mixer.update(dt * state.speed);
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
