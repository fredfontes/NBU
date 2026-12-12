import {
  NBU_CLUBS,
  getClubByKey,
  buildClubShieldSVG,
  computeClubRatings,
  resolveMatchKits,
} from '../data/clubs.js';
import { NbuMatchEngine } from './matchEngine.js';
import { loadSave, persistSave, resetAllProgress } from './storage.js';
import {
  ROUND_LABELS,
  createTournament,
  getPlayerCurrentMatch,
  recordPlayerTournamentResult,
} from './tournament.js';
import { isChristmasEventActive, isSnowSeasonActive } from './seasonalEvents.js';

// ============================================================
// 1. PERSISTÊNCIA PWA & REGISTRO DO SERVICE WORKER
// ============================================================
let save = loadSave();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

let deferredInstallPrompt = null;
const btnMenuInstall = document.getElementById('btn-menu-install');

function isRunningStandalonePWA() {
  return (
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

// Quando instalado como PWA (Desktop ou Mobile), ativa Fullscreen real no primeiro toque/clique!
function tryEnterPwaFullscreen() {
  if (!isRunningStandalonePWA()) return;
  if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
    document.documentElement.requestFullscreen().catch(() => {});
  }
}
window.addEventListener('pointerdown', tryEnterPwaFullscreen, { once: true });
window.addEventListener('keydown', tryEnterPwaFullscreen, { once: true });

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  if (!isRunningStandalonePWA() && btnMenuInstall) {
    btnMenuInstall.classList.remove('hidden');
  }
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  if (btnMenuInstall) btnMenuInstall.classList.add('hidden');
});

if (btnMenuInstall) {
  if (isRunningStandalonePWA()) btnMenuInstall.classList.add('hidden');
  btnMenuInstall.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice.catch(() => {});
    deferredInstallPrompt = null;
    btnMenuInstall.classList.add('hidden');
  });
}

// ============================================================
// 2. ÁUDIO GLOBAL (MÚSICA DE MENU & TORCIDA + EVENTO NATALINO)
// ============================================================
const isXmasEvent = isChristmasEventActive();
const menuMusic = new Audio(isXmasEvent ? './src/sounds/musics/xmas.mp3' : './src/sounds/musics/menu.mp3');
menuMusic.loop = true;

const supportersAudio = new Audio('./src/sounds/musics/supporters.mp3');
supportersAudio.loop = true;

const cityAudio = new Audio('./src/sounds/musics/city.mp3');
cityAudio.loop = true;

const bellsAudio = new Audio('./src/sounds/musics/bells.mp3');
bellsAudio.loop = true;

function usesCityAmbience() {
  return Boolean(
    activeMatchContext &&
      (activeMatchContext.mode === 'clandestino' || activeMatchContext.mode === 'suburbio')
  );
}

function getActiveAmbientAudio() {
  return usesCityAmbience() ? cityAudio : supportersAudio;
}

function syncBellsAmbience(resetTime = false) {
  const shouldPlay =
    isXmasEvent &&
    usesCityAmbience() &&
    save.settings.crowdOn &&
    currentScreen === 'match' &&
    (!engine || !engine.paused);
  if (shouldPlay) {
    bellsAudio.volume = Math.min(1, Math.max(0.22, save.settings.crowdVol * 0.78));
    if (resetTime) bellsAudio.currentTime = 0;
    bellsAudio.play().catch(() => {});
  } else {
    bellsAudio.pause();
    if (resetTime) bellsAudio.currentTime = 0;
  }
}

const crowdStartAudio = new Audio('./src/sounds/effects/crowd_start.mp3');
crowdStartAudio.preload = 'auto';

const crowdEndAudio = new Audio('./src/sounds/effects/crowd_end.mp3');
crowdEndAudio.preload = 'auto';

let crowdFadeInterval = null;

function stopCrowdFade() {
  if (crowdFadeInterval) {
    clearInterval(crowdFadeInterval);
    crowdFadeInterval = null;
  }
  crowdStartAudio.pause();
  crowdStartAudio.currentTime = 0;
  crowdEndAudio.pause();
  crowdEndAudio.currentTime = 0;
}

/**
 * Toca crowd_start.mp3 na abertura da partida e faz fade suave para o som continuo da torcida (supporters.mp3)!
 */
function playMatchStartCrowdSequence() {
  stopCrowdFade();
  supportersAudio.pause();
  supportersAudio.currentTime = 0;
  cityAudio.pause();
  cityAudio.currentTime = 0;
  bellsAudio.pause();
  bellsAudio.currentTime = 0;
  if (!save.settings.crowdOn) return;
  const targetVol = save.settings.crowdVol;

  // No cenario Cyberpunk (Rooftop) e na Quadra de Bairro, toca o ruido ambiente da cidade (city.mp3) + bells.mp3 no Natal!
  if (usesCityAmbience()) {
    cityAudio.volume = Math.min(1, Math.max(0.28, targetVol * 1.25));
    cityAudio.currentTime = 0;
    cityAudio.play().catch(() => {});
    syncBellsAmbience(true);
    return;
  }

  crowdStartAudio.volume = Math.min(1, Math.max(0.45, targetVol * 1.5));
  crowdStartAudio.currentTime = 0;
  crowdStartAudio.play().catch(() => {});

  supportersAudio.volume = 0.01;
  supportersAudio.play().catch(() => {});

  let step = 0;
  const totalSteps = 24; // ~2.4s de cross-fade suave
  crowdFadeInterval = setInterval(() => {
    step++;
    const u = Math.min(1, step / totalSteps);
    if (save.settings.crowdOn && currentScreen === 'match' && (!engine || !engine.paused)) {
      supportersAudio.volume = Math.max(0.01, targetVol * u);
      if (u > 0.55) {
        const outU = (u - 0.55) / 0.45;
        crowdStartAudio.volume = Math.max(0, Math.min(1, targetVol * 1.5) * (1 - outU));
      }
    }
    if (step >= totalSteps) {
      clearInterval(crowdFadeInterval);
      crowdFadeInterval = null;
      supportersAudio.volume = targetVol;
    }
  }, 100);
}

function playMatchEndCrowdSound() {
  if (!save.settings.crowdOn) return;
  if (usesCityAmbience()) {
    // No Cyberpunk Rooftop e na Quadra de Bairro, mantem ambiente urbano (city.mp3) + bells.mp3 no Natal
    cityAudio.volume = Math.min(1, Math.max(0.28, save.settings.crowdVol * 1.25));
    cityAudio.play().catch(() => {});
    syncBellsAmbience(false);
    return;
  }
  // Mantem supporters.mp3 tocando junto com crowd_end.mp3!
  supportersAudio.volume = save.settings.crowdVol;
  supportersAudio.play().catch(() => {});
  crowdEndAudio.volume = Math.min(1, Math.max(0.65, save.settings.crowdVol * 1.8));
  crowdEndAudio.currentTime = 0;
  crowdEndAudio.play().catch(() => {});
}

function applyAudioSettings() {
  menuMusic.volume = save.settings.musicVol;
  supportersAudio.volume = save.settings.crowdVol;
  cityAudio.volume = Math.min(1, Math.max(0.28, save.settings.crowdVol * 1.25));
  if (!save.settings.musicOn) {
    menuMusic.pause();
  } else if (currentScreen !== 'match' && currentScreen !== 'exit') {
    menuMusic.play().catch(() => {});
  }
  if (!save.settings.crowdOn) {
    supportersAudio.pause();
    cityAudio.pause();
    bellsAudio.pause();
  } else if (currentScreen === 'match') {
    getActiveAmbientAudio().play().catch(() => {});
    syncBellsAmbience(false);
  }
  if (engine) {
    engine.setSfxSettings(save.settings.sfxOn, save.settings.sfxVol);
  }
}

function unlockMenuMusicOnGesture() {
  if (save.settings.musicOn && currentScreen !== 'match' && currentScreen !== 'exit') {
    menuMusic.play().catch(() => {});
  }
}
window.addEventListener('pointerdown', unlockMenuMusicOnGesture, { once: true });
window.addEventListener('keydown', unlockMenuMusicOnGesture, { once: true });

// ============================================================
// 3. ELEMENTOS DOM E GERENCIADOR DE TELAS
// ============================================================
const bgDemoLayer = document.getElementById('bg-demo-layer');
const bgDemoCanvas = document.getElementById('bg-demo-canvas');
const menuSnowCanvas = document.getElementById('menu-snow-canvas');

// Neve 2D suave nos menus (Novembro a Fevereiro) acumulando na base inferior da janela!
const menuSnowController = (() => {
  if (!menuSnowCanvas || !isSnowSeasonActive()) {
    return { setActive() {} };
  }
  const ctx = menuSnowCanvas.getContext('2d');
  const BIN_COUNT = 64;
  const MAX_SNOW_H = 30;
  let w = window.innerWidth;
  let h = window.innerHeight;
  let active = false;
  let rafId = null;
  let lastT = 0;

  const bins = new Float32Array(BIN_COUNT);
  function initBins() {
    for (let i = 0; i < BIN_COUNT; i++) {
      const u = i / (BIN_COUNT - 1);
      const cornerBoost = Math.pow(Math.abs(u - 0.5) * 2, 2.2) * 7;
      const wave = Math.sin(u * Math.PI * 5) * 2.2 + Math.cos(u * Math.PI * 9) * 1.1;
      bins[i] = Math.max(4, 7 + cornerBoost + wave);
    }
  }
  initBins();

  const flakes = Array.from({ length: 110 }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    r: 0.9 + Math.random() * 1.7,
    vy: 24 + Math.random() * 40,
    vx: (Math.random() - 0.5) * 14,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.45 + Math.random() * 0.45,
  }));

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    menuSnowCanvas.width = w;
    menuSnowCanvas.height = h;
  }
  resize();
  window.addEventListener('resize', resize);

  function depositSnow(x, r) {
    const idx = Math.max(0, Math.min(BIN_COUNT - 1, Math.floor((x / Math.max(1, w)) * BIN_COUNT)));
    const amt = r * 0.22;
    bins[idx] = Math.min(MAX_SNOW_H, bins[idx] + amt);
    if (idx > 0) bins[idx - 1] = Math.min(MAX_SNOW_H, bins[idx - 1] + amt * 0.55);
    if (idx < BIN_COUNT - 1) bins[idx + 1] = Math.min(MAX_SNOW_H, bins[idx + 1] + amt * 0.55);
  }

  function frame(ts) {
    if (!active) return;
    const dt = lastT ? Math.min(0.05, (ts - lastT) / 1000) : 0.016;
    lastT = ts;
    const tSec = ts * 0.001;

    ctx.clearRect(0, 0, w, h);

    // 1) Desenhar flocos caindo
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.y += f.vy * dt;
      f.x += (f.vx + Math.sin(tSec * 1.1 + f.phase) * 18) * dt;
      if (f.x < -8) f.x = w + 8;
      if (f.x > w + 8) f.x = -8;

      const binIdx = Math.max(0, Math.min(BIN_COUNT - 1, Math.floor((f.x / Math.max(1, w)) * BIN_COUNT)));
      const groundY = h - bins[binIdx];
      if (f.y >= groundY) {
        depositSnow(f.x, f.r);
        f.y = -6 - Math.random() * 24;
        f.x = Math.random() * w;
      }

      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(241, 245, 249, ${f.alpha})`;
      ctx.fill();
    }

    // Suavizacao sutil entre colunas para manter o monte organico e macio
    for (let i = 1; i < BIN_COUNT - 1; i++) {
      bins[i] = bins[i] * 0.96 + (bins[i - 1] + bins[i + 1]) * 0.02;
    }

    // 2) Desenhar camada de neve acumulada na base inferior da janela
    const stepX = w / (BIN_COUNT - 1);
    const grad = ctx.createLinearGradient(0, h - MAX_SNOW_H - 4, 0, h);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
    grad.addColorStop(0.55, 'rgba(226, 238, 252, 0.90)');
    grad.addColorStop(1, 'rgba(191, 219, 254, 0.85)');

    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h - bins[0]);
    for (let i = 0; i < BIN_COUNT - 1; i++) {
      const x0 = i * stepX;
      const y0 = h - bins[i];
      const x1 = (i + 1) * stepX;
      const y1 = h - bins[i + 1];
      ctx.quadraticCurveTo(x0, y0, (x0 + x1) * 0.5, (y0 + y1) * 0.5);
    }
    ctx.lineTo(w, h - bins[BIN_COUNT - 1]);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    rafId = requestAnimationFrame(frame);
  }

  return {
    setActive(on) {
      const next = Boolean(on);
      if (next === active) return;
      active = next;
      menuSnowCanvas.classList.toggle('hidden', !active);
      if (active) {
        lastT = 0;
        rafId = requestAnimationFrame(frame);
      } else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    },
  };
})();

const screens = {
  title: document.getElementById('title-screen'),
  quick: document.getElementById('quick-screen'),
  tourneySelect: document.getElementById('tourney-select-screen'),
  bracket: document.getElementById('bracket-screen'),
  options: document.getElementById('options-screen'),
  exit: document.getElementById('exit-screen'),
  match: document.getElementById('match-screen'),
};

let currentScreen = 'title';
let demoEngine = null;
let engine = null;
let activeMatchContext = null; // { type: 'quick' | 'tournament', homeKey, awayKey, mode, format, halfMinutes, roundLabel }
let bannerTimeout = null;

function startBackgroundDemo() {
  if (demoEngine || !bgDemoCanvas) return;
  const shuffled = [...NBU_CLUBS].sort(() => Math.random() - 0.5);
  demoEngine = new NbuMatchEngine({
    container: bgDemoCanvas,
    homeClub: shuffled[0],
    awayClub: shuffled[1],
    mode: 'oficial',
    format: '5v5',
    halfDurationSeconds: 180,
    renderFilter: save.settings.renderFilter,
    courtReflection: save.settings.courtReflection,
    sfxEnabled: false,
    demoMode: true,
  });
}

function stopBackgroundDemo() {
  if (demoEngine) {
    demoEngine.dispose();
    demoEngine = null;
  }
}

function showScreen(name) {
  currentScreen = name;
  Object.entries(screens).forEach(([k, el]) => {
    if (el) el.classList.toggle('hidden', k !== name);
  });

  if (name === 'match') {
    stopBackgroundDemo();
    menuSnowController.setActive(false);
    bgDemoLayer.classList.add('hidden');
    menuMusic.pause();
    menuMusic.currentTime = 0;
    playMatchStartCrowdSequence();
  } else {
    stopCrowdFade();
    supportersAudio.pause();
    supportersAudio.currentTime = 0;
    cityAudio.pause();
    cityAudio.currentTime = 0;
    bellsAudio.pause();
    bellsAudio.currentTime = 0;
    bgDemoLayer.classList.remove('hidden');
    menuSnowController.setActive(name !== 'exit');
    if (name === 'exit') {
      menuMusic.pause();
      stopBackgroundDemo();
    } else {
      startBackgroundDemo();
      if (save.settings.musicOn) menuMusic.play().catch(() => {});
    }
  }

  if (name === 'title') {
    titleFocusIdx = 0;
    refreshTitleScreen();
    syncTitleFocus();
  }
  if (name === 'quick') {
    quickZone = 'home';
    quickFocusSide = 'home';
    quickFooterIdx = 0;
    // Time do jogador permanece salvo na memoria; adversario CPU e sorteado aleatoriamente ao abrir Partida Rapida!
    const others = NBU_CLUBS.filter((c) => c.key !== save.quickMatch.homeKey);
    save.quickMatch.awayKey = others[Math.floor(Math.random() * others.length)].key;
    refreshQuickScreen();
    syncQuickFocus();
  }
  if (name === 'tourneySelect') {
    tourneyFocusZone = 'club';
    tourneyHeaderIdx = 0;
    refreshTourneySelectScreen();
    syncTourneySelectFocus();
  }
  if (name === 'bracket') {
    bracketFocusZone = 'center';
    bracketHeaderIdx = 0;
    renderBracketScreen();
    syncBracketFocus();
  }
  if (name === 'options') {
    optionsFocusIdx = 0;
    syncOptionsUI();
    syncOptionsFocus();
  }
}

document.querySelectorAll('[data-nav]').forEach((btn) => {
  btn.addEventListener('click', () => showScreen(btn.dataset.nav));
});

// ============================================================
// 4. COMPONENTES REUTILIZÁVEIS (SHOWCASE CLÁSSICO DE TIMES)
// ============================================================
const FILTER_ORDER = ['ps2', 'clean', 'pixel', 'psx'];
const FILTER_LABELS = {
  ps2: 'PS2 Arcade',
  clean: 'Low-Poly HD',
  pixel: 'Bordas Pixeladas',
  psx: 'PSX (PS1)',
};
const CAMERA_LABELS = {
  lateral: 'Lateral',
  jogo: 'Jogo (Próxima)',
  live: 'Live (Diagonal)',
};

const SKILL_META = [
  { key: 'ataque', label: 'Ataque', color: 'linear-gradient(90deg, #f97316, #ef4444)' },
  { key: 'defesa', label: 'Defesa', color: 'linear-gradient(90deg, #3b82f6, #06b6d4)' },
  { key: 'velocidade', label: 'Velocidade', color: 'linear-gradient(90deg, #22c55e, #84cc16)' },
  { key: 'fisico', label: 'Físico', color: 'linear-gradient(90deg, #a855f7, #ec4899)' },
  { key: 'passe', label: 'Passe', color: 'linear-gradient(90deg, #eab308, #f59e0b)' },
];

function buildStarSVG(state, uid) {
  if (state === 'full') {
    return `<svg class="star-icon" viewBox="0 0 24 24"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" fill="#facc15" stroke="#fef08a" stroke-width="1.2"/></svg>`;
  }
  if (state === 'half') {
    return `<svg class="star-icon" viewBox="0 0 24 24"><defs><linearGradient id="half_${uid}"><stop offset="50%" stop-color="#facc15"/><stop offset="50%" stop-color="rgba(255,255,255,0.16)"/></linearGradient></defs><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" fill="url(#half_${uid})" stroke="#facc15" stroke-width="1.1"/></svg>`;
  }
  return `<svg class="star-icon" viewBox="0 0 24 24"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.28)" stroke-width="1.1"/></svg>`;
}

function buildStarsHTML(stars, prefix) {
  let html = '';
  for (let i = 1; i <= 5; i++) {
    const state = stars >= i ? 'full' : stars >= i - 0.5 ? 'half' : 'empty';
    html += buildStarSVG(state, `${prefix}_${i}`);
  }
  return html;
}

function cycleClubKey(currentKey, blockedKey, dir) {
  const len = NBU_CLUBS.length;
  let idx = NBU_CLUBS.findIndex((c) => c.key === currentKey);
  for (let step = 0; step < len; step++) {
    idx = (idx + dir + len) % len;
    if (NBU_CLUBS[idx].key !== blockedKey) return NBU_CLUBS[idx].key;
  }
  return currentKey;
}

function renderTeamShowcase(containerEl, { sideLabel, club, kitLabel, isReserve, onSelect, onStep }) {
  const { skills, ovr, stars } = computeClubRatings(club);
  containerEl.style.setProperty('--club-glow', `${club.primary}44`);

  const skillsHTML = SKILL_META.map(
    (m) => `
      <div class="skill-row">
        <span class="skill-name">${m.label}</span>
        <div class="skill-track">
          <div class="skill-fill" style="width:${skills[m.key]}%; background:${m.color};"></div>
        </div>
        <span class="skill-val">${skills[m.key]}</span>
      </div>
    `
  ).join('');

  const miniStripHTML = NBU_CLUBS.map(
    (c) => `
      <button class="mini-club-btn${c.key === club.key ? ' active' : ''}" data-pick="${c.key}" title="${c.sigla} — ${c.mascote}">
        ${buildClubShieldSVG(c, 26)}
      </button>
    `
  ).join('');

  containerEl.innerHTML = `
    <div class="showcase-side-tag">
      <span>${sideLabel}</span>
      <span class="kit-pill${isReserve ? ' reserve' : ''}">${kitLabel}</span>
    </div>
    <div class="showcase-name-block">
      <div class="showcase-name">${club.sigla}</div>
      <div class="showcase-mascot">Grupo ${club.group} • ${club.mascote} (${club.parodia})</div>
    </div>
    <div class="showcase-shield-row">
      <button class="arrow-nav-btn" data-step="-1" title="Time anterior"><span class="mi mi-lg">chevron_left</span></button>
      <div class="showcase-shield-big">${buildClubShieldSVG(club, 128)}</div>
      <button class="arrow-nav-btn" data-step="1" title="Próximo time"><span class="mi mi-lg">chevron_right</span></button>
    </div>
    <div class="showcase-stars-row" title="Média Geral ${ovr} (${stars.toFixed(1)} de 5 estrelas)">
      ${buildStarsHTML(stars, `${containerEl.id}_${club.key}`)}
      <span class="ovr-badge">${ovr} OVR</span>
    </div>
    <div class="showcase-skills">${skillsHTML}</div>
    <div class="mini-strip">${miniStripHTML}</div>
  `;

  containerEl.querySelectorAll('[data-step]').forEach((btn) => {
    btn.addEventListener('click', () => onStep(Number(btn.dataset.step)));
  });
  containerEl.querySelectorAll('[data-pick]').forEach((btn) => {
    btn.addEventListener('click', () => onSelect(btn.dataset.pick));
  });
}

// ============================================================
// 5. TELA INICIAL
// ============================================================
const statTitles = document.getElementById('stat-titles');
const statWins = document.getElementById('stat-wins');
const statLosses = document.getElementById('stat-losses');
const tourneyStatusPill = document.getElementById('tourney-status-pill');
const titleClubPreview = document.getElementById('title-club-preview');

function refreshTitleScreen() {
  statTitles.textContent = String(save.career.titles);
  statWins.textContent = String(save.career.wins);
  statLosses.textContent = String(save.career.losses);
  if (save.tournament && save.tournament.status === 'active') {
    const club = getClubByKey(save.tournament.playerClubKey);
    tourneyStatusPill.textContent = `EM ANDAMENTO • ${club.sigla}`;
  } else {
    tourneyStatusPill.textContent = '16 TIMES';
  }

  // Destaque flutuante do clube salvo no lado direito da Tela Inicial (estilo Opcao 2!)
  if (titleClubPreview) {
    const club = getClubByKey(save.quickMatch.homeKey);
    const { skills, ovr, stars } = computeClubRatings(club);
    const barsHTML = SKILL_META.map(
      (m) => `
        <div class="skill-row">
          <span class="skill-name">${m.label}</span>
          <div class="skill-track"><div class="skill-fill" style="width:${skills[m.key]}%;"></div></div>
          <span class="skill-val">${skills[m.key]}</span>
        </div>
      `
    ).join('');
    titleClubPreview.innerHTML = `
      <div class="showcase-stars-row">
        ${buildStarsHTML(stars, `title_${club.key}`)}
        <span class="ovr-badge">${ovr} OVR</span>
      </div>
      <div class="title-club-name">${club.sigla}</div>
      <div class="title-club-sub">Grupo ${club.group} • ${club.mascote} (${club.parodia})</div>
      <div class="title-club-shield">${buildClubShieldSVG(club, 162)}</div>
      <div class="showcase-skills" style="max-width:370px; background:rgba(7,13,28,0.52);">${barsHTML}</div>
    `;
  }
}

document.getElementById('btn-menu-quick').addEventListener('click', () => showScreen('quick'));
document.getElementById('btn-menu-tourney').addEventListener('click', () => {
  if (save.tournament && save.tournament.status === 'active') {
    showScreen('bracket');
  } else {
    showScreen('tourneySelect');
  }
});
document.getElementById('btn-menu-options').addEventListener('click', () => showScreen('options'));
const btnMenuExit = document.getElementById('btn-menu-exit');
if (btnMenuExit) {
  btnMenuExit.addEventListener('click', () => {
    persistSave(save);
    showScreen('exit');
  });
}

// ============================================================
// 6. PARTIDA RÁPIDA (VERSUS)
// ============================================================
const homeShowcase = document.getElementById('home-showcase');
const awayShowcase = document.getElementById('away-showcase');
const modeButtons = document.querySelectorAll('[data-mode]');
const formatButtons = document.querySelectorAll('[data-format]');
const timeButtons = document.querySelectorAll('[data-time]');
let quickFocusSide = 'home'; // 'home' | 'away'
let quickZone = 'home'; // 'header' | 'home' | 'away' | 'footer'
let quickFooterIdx = 0; // 0: Arena | 1: Jogadores | 2: Tempo | 3: Iniciar Partida

function syncQuickFocus() {
  const backBtn = document.querySelector('#quick-screen .sub-header [data-nav]');
  const footerGroups = Array.from(document.querySelectorAll('#quick-screen .lobby-footer .option-group'));
  const startBtn = document.getElementById('btn-start-quick');

  if (backBtn) backBtn.classList.toggle('kbd-active', quickZone === 'header');
  homeShowcase.classList.toggle('kbd-focus', quickZone === 'home');
  awayShowcase.classList.toggle('kbd-focus', quickZone === 'away');

  footerGroups.forEach((g, idx) => g.classList.toggle('kbd-active', quickZone === 'footer' && quickFooterIdx === idx));
  if (startBtn) startBtn.classList.toggle('kbd-active', quickZone === 'footer' && quickFooterIdx === 3);
}

// Producao: Bairro (1º/2º no Campeonato) e Cyberpunk (1º no Campeonato) ficam bloqueadas em cinza ate desbloquear!
// Atalhos de URL para testes rapidos: #neighborhood, #dystopia (ou #cyberpunk), ou combinados (#neighborhood,dystopia / #neighborhood,cyberpunk)
const ARENA_TEST_UNLOCK_ALL = false;

function getHashUnlockFlags() {
  const raw = decodeURIComponent((window.location.hash || '').replace(/^#/, '')).toLowerCase();
  const tokens = raw.split(/[,&+\s/|#]+/).filter(Boolean);
  return {
    suburbio: tokens.includes('neighborhood') || tokens.includes('bairro') || tokens.includes('suburbio'),
    clandestino: tokens.includes('dystopia') || tokens.includes('cyberpunk'),
  };
}

let quickArenaCursor = 0;

function isArenaUnlocked(mode) {
  if (ARENA_TEST_UNLOCK_ALL) return true;
  if (mode === 'oficial') return true;
  const hashFlags = getHashUnlockFlags();
  if (mode === 'suburbio') return Boolean(save.career.suburbioUnlocked || hashFlags.suburbio);
  if (mode === 'clandestino') return Boolean(save.career.clandestinoUnlocked || hashFlags.clandestino);
  return true;
}

window.addEventListener('hashchange', () => {
  if (currentScreen === 'quick') {
    refreshQuickScreen();
    syncQuickFocus();
  }
});

let lockToastTimer = null;
function showArenaLockNotice(mode) {
  let toast = document.getElementById('quick-lock-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'quick-lock-toast';
    toast.className = 'quick-lock-toast';
    document.body.appendChild(toast);
  }
  if (mode === 'suburbio') {
    toast.textContent = '🔒 Quadra de Bairro bloqueada! Termine o Campeonato em 1º ou 2º lugar para liberar.';
  } else {
    toast.textContent = '🔒 Arena Cyberpunk bloqueada! Vença o Campeonato (1º lugar) para liberar.';
  }
  toast.classList.add('show');
  clearTimeout(lockToastTimer);
  lockToastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
}

function refreshQuickScreen() {
  const q = save.quickMatch;
  const homeClub = getClubByKey(q.homeKey);
  const awayClub = getClubByKey(q.awayKey);
  const kits = resolveMatchKits(homeClub, awayClub);

  homeShowcase.classList.toggle('kbd-focus', quickFocusSide === 'home');
  awayShowcase.classList.toggle('kbd-focus', quickFocusSide === 'away');

  renderTeamShowcase(homeShowcase, {
    sideLabel: quickFocusSide === 'home' ? 'Seu Time • Mandante [◀ ▶ / ENTER]' : 'Seu Time • Mandante (Confirmado)',
    club: homeClub,
    kitLabel: 'Uniforme Titular',
    isReserve: false,
    onStep: (dir) => {
      quickFocusSide = 'home';
      q.homeKey = cycleClubKey(q.homeKey, q.awayKey, dir);
      persistSave(save);
      refreshQuickScreen();
    },
    onSelect: (key) => {
      quickFocusSide = 'home';
      q.homeKey = key;
      if (q.awayKey === key) q.awayKey = NBU_CLUBS.find((c) => c.key !== key).key;
      persistSave(save);
      refreshQuickScreen();
    },
  });

  renderTeamShowcase(awayShowcase, {
    sideLabel: quickFocusSide === 'away' ? 'Visitante CPU [◀ ▶ / ENTER P/ JOGAR]' : 'Adversário CPU • Visitante',
    club: awayClub,
    kitLabel: kits.awaySwapped ? 'Uniforme Reserva (Contraste)' : 'Uniforme Titular',
    isReserve: kits.awaySwapped,
    onStep: (dir) => {
      quickFocusSide = 'away';
      q.awayKey = cycleClubKey(q.awayKey, q.homeKey, dir);
      persistSave(save);
      refreshQuickScreen();
    },
    onSelect: (key) => {
      quickFocusSide = 'away';
      q.awayKey = key;
      if (q.homeKey === key) q.homeKey = NBU_CLUBS.find((c) => c.key !== key).key;
      persistSave(save);
      refreshQuickScreen();
    },
  });

  modeButtons.forEach((b) => {
    const m = b.dataset.mode;
    const unlocked = isArenaUnlocked(m);
    if (!unlocked && q.mode === m) {
      q.mode = 'oficial';
    }
    b.classList.toggle('locked', !unlocked);
    b.classList.toggle('active', m === q.mode && unlocked);
    if (m === 'suburbio') {
      b.innerHTML = save.career.suburbioUnlocked
        ? 'Bairro'
        : ARENA_TEST_UNLOCK_ALL
        ? 'Bairro (Teste)'
        : '<span class="mi mi-sm">lock</span> Bairro';
    } else if (m === 'clandestino') {
      b.innerHTML = save.career.clandestinoUnlocked
        ? 'Cyberpunk'
        : ARENA_TEST_UNLOCK_ALL
        ? 'Cyberpunk (Teste)'
        : '<span class="mi mi-sm">lock</span> Cyberpunk';
    }
  });
  formatButtons.forEach((b) => b.classList.toggle('active', b.dataset.format === q.format));
  timeButtons.forEach((b) => b.classList.toggle('active', Number(b.dataset.time) === q.halfMinutes));
  syncQuickFocus();
}

modeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const targetMode = btn.dataset.mode;
    if (!isArenaUnlocked(targetMode)) {
      showArenaLockNotice(targetMode);
      return;
    }
    save.quickMatch.mode = targetMode;
    persistSave(save);
    refreshQuickScreen();
  });
});
formatButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    save.quickMatch.format = btn.dataset.format;
    persistSave(save);
    refreshQuickScreen();
  });
});
timeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    save.quickMatch.halfMinutes = Number(btn.dataset.time);
    persistSave(save);
    refreshQuickScreen();
  });
});

document.getElementById('btn-start-quick').addEventListener('click', () => {
  const q = save.quickMatch;
  if (!isArenaUnlocked(q.mode)) {
    q.mode = 'oficial';
    persistSave(save);
  }
  launchMatch({
    type: 'quick',
    homeKey: q.homeKey,
    awayKey: q.awayKey,
    mode: q.mode,
    format: q.format,
    halfMinutes: q.halfMinutes,
    roundLabel:
      q.mode === 'clandestino'
        ? 'ROOFTOP CYBERPUNK • SEM REGRAS'
        : q.mode === 'suburbio'
        ? 'QUADRA DE BAIRRO • SUBÚRBIO'
        : 'PARTIDA RÁPIDA • OFICIAL',
  });
});

// ============================================================
// 7. CAMPEONATO NBU (16 TIMES — PLAYOFFS ESTILO NBA)
// ============================================================
const tourneyClubShowcase = document.getElementById('tourney-club-showcase');
const btnResumeTourney = document.getElementById('btn-resume-tourney');
const tourneyTimeButtons = document.querySelectorAll('[data-ttime]');
let selectedTourneyClubKey = save.quickMatch.homeKey || 'UFR-JETS';
let selectedTourneyMinutes = 2;

function refreshTourneySelectScreen() {
  const club = getClubByKey(selectedTourneyClubKey);
  btnResumeTourney.classList.toggle('hidden', !(save.tournament && save.tournament.status === 'active'));

  renderTeamShowcase(tourneyClubShowcase, {
    sideLabel: 'Escolha o Clube que Você Vai Representar',
    club,
    kitLabel: `Seed Conferência ${club.group}`,
    isReserve: false,
    onStep: (dir) => {
      selectedTourneyClubKey = cycleClubKey(selectedTourneyClubKey, null, dir);
      refreshTourneySelectScreen();
    },
    onSelect: (key) => {
      selectedTourneyClubKey = key;
      refreshTourneySelectScreen();
    },
  });

  tourneyTimeButtons.forEach((b) =>
    b.classList.toggle('active', Number(b.dataset.ttime) === selectedTourneyMinutes)
  );
}

tourneyTimeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    selectedTourneyMinutes = Number(btn.dataset.ttime);
    refreshTourneySelectScreen();
  });
});

btnResumeTourney.addEventListener('click', () => showScreen('bracket'));

document.getElementById('btn-create-tourney').addEventListener('click', () => {
  save.tournament = createTournament(selectedTourneyClubKey, selectedTourneyMinutes);
  persistSave(save);
  showScreen('bracket');
});

document.getElementById('btn-new-tourney').addEventListener('click', () => {
  showScreen('tourneySelect');
});

// Renderização do Chaveamento NBA (Conferência A à esquerda, Final ao centro, Conferência B à direita)
const bracketArena = document.getElementById('bracket-arena');
const bracketTitle = document.getElementById('bracket-title');
const bracketSubtitle = document.getElementById('bracket-subtitle');

function buildBracketMatchHTML(match, playerKey) {
  const isUserMatch = match.homeKey === playerKey || match.awayKey === playerKey;
  const renderSlot = (key, seed, score) => {
    if (!key) {
      return `<div class="b-team"><div class="b-team-left"><span class="b-seed">-</span><span class="b-name" style="color:var(--muted);">A definir</span></div><span class="b-score">-</span></div>`;
    }
    const c = getClubByKey(key);
    const isWin = match.played && match.winnerKey === key;
    const isLose = match.played && match.winnerKey && match.winnerKey !== key;
    const isUser = key === playerKey;
    const cls = `b-team${isWin ? ' winner' : ''}${isLose ? ' loser' : ''}${isUser ? ' is-user' : ''}`;
    return `
      <div class="${cls}">
        <div class="b-team-left">
          <span class="b-seed">${seed || ''}</span>
          ${buildClubShieldSVG(c, 22)}
          <span class="b-name">${c.sigla}</span>
        </div>
        <span class="b-score">${score !== null && score !== undefined ? score : '-'}</span>
      </div>
    `;
  };
  return `
    <div class="b-match${isUserMatch ? ' user-match' : ''}">
      ${renderSlot(match.homeKey, match.homeSeed, match.homeScore)}
      ${renderSlot(match.awayKey, match.awaySeed, match.awayScore)}
    </div>
  `;
}

function renderBracketScreen() {
  const t = save.tournament;
  if (!t) {
    showScreen('tourneySelect');
    return;
  }

  const nextInfo = getPlayerCurrentMatch(t);
  const playerClub = getClubByKey(t.playerClubKey);

  if (t.status === 'champion') {
    bracketTitle.textContent = `${playerClub.sigla} CAMPEÃO DA NBU!!`;
    bracketSubtitle.textContent = 'Parabéns! Você venceu as 4 fases dos Playoffs e desbloqueou a Arena Cyberpunk!';
  } else if (t.status === 'eliminated') {
    const champ = t.championKey ? getClubByKey(t.championKey).sigla : 'CPU';
    bracketTitle.textContent = `FIM DE LINHA NOS PLAYOFFS — CAMPEÃO: ${champ}`;
    bracketSubtitle.textContent = 'Veja abaixo o chaveamento completo ou inicie um Novo Campeonato!';
  } else {
    bracketTitle.textContent = `Playoffs NBU — ${ROUND_LABELS[t.currentRound]}`;
    bracketSubtitle.textContent = `Você representa ${playerClub.sigla} • Conferência A (8) × Conferência B (8)`;
  }

  const r16A = t.rounds.oitavas.slice(0, 4);
  const r16B = t.rounds.oitavas.slice(4, 8);
  const qfA = t.rounds.quartas.slice(0, 2);
  const qfB = t.rounds.quartas.slice(2, 4);
  const sfA = [t.rounds.semis[0]];
  const sfB = [t.rounds.semis[1]];
  const fin = t.rounds.final[0];

  let centerActionHTML = '';
  if (nextInfo) {
    const hClub = getClubByKey(nextInfo.match.homeKey);
    const aClub = getClubByKey(nextInfo.match.awayKey);
    centerActionHTML = `
      <div class="next-match-preview">
        <div style="font-size:13px; font-weight:800; color:#93c5fd; text-transform:uppercase; letter-spacing:0.06em;">Seu Próximo Jogo</div>
        <div class="next-match-shields">
          ${buildClubShieldSVG(hClub, 48)}
          <span>VS</span>
          ${buildClubShieldSVG(aClub, 48)}
        </div>
        <div style="font-size:15px; font-weight:800; letter-spacing:0.03em;">${hClub.sigla} × ${aClub.sigla}</div>
        <button id="btn-play-tourney-match" class="btn btn-gold" style="width:100%; padding:11px 14px; font-size:15px;">
          <span class="mi">sports_basketball</span> Jogar ${nextInfo.roundKey === 'final' ? 'A FINAL!' : 'Partida'}
        </button>
      </div>
    `;
  } else {
    centerActionHTML = `
      <div class="next-match-preview">
        <div style="font-size:12px; font-weight:900; color:${t.status === 'champion' ? '#fde047' : '#f87171'};">
          ${t.status === 'champion' ? 'TÍTULO CONQUISTADO!' : 'ELIMINADO NOS PLAYOFFS'}
        </div>
        <button id="btn-restart-tourney-center" class="btn btn-primary" style="width:100%; padding:10px 12px; font-size:12px;">
          Novo Campeonato
        </button>
      </div>
    `;
  }

  bracketArena.innerHTML = `
    <div class="bracket-col">
      <div class="bracket-col-title">Oitavas • Conf. A</div>
      <div class="bracket-col-matches">${r16A.map((m) => buildBracketMatchHTML(m, t.playerClubKey)).join('')}</div>
    </div>
    <div class="bracket-col">
      <div class="bracket-col-title">Quartas • Conf. A</div>
      <div class="bracket-col-matches">${qfA.map((m) => buildBracketMatchHTML(m, t.playerClubKey)).join('')}</div>
    </div>
    <div class="bracket-col">
      <div class="bracket-col-title">Semi • Conf. A</div>
      <div class="bracket-col-matches">${sfA.map((m) => buildBracketMatchHTML(m, t.playerClubKey)).join('')}</div>
    </div>
    <div class="bracket-center">
      <span class="mi mi-xl" style="color:var(--gold); filter:drop-shadow(0 6px 14px rgba(250,204,21,0.45));">emoji_events</span>
      <h3>Grande Final NBU</h3>
      <div style="width:100%;">${buildBracketMatchHTML(fin, t.playerClubKey)}</div>
      ${centerActionHTML}
    </div>
    <div class="bracket-col">
      <div class="bracket-col-title">Semi • Conf. B</div>
      <div class="bracket-col-matches">${sfB.map((m) => buildBracketMatchHTML(m, t.playerClubKey)).join('')}</div>
    </div>
    <div class="bracket-col">
      <div class="bracket-col-title">Quartas • Conf. B</div>
      <div class="bracket-col-matches">${qfB.map((m) => buildBracketMatchHTML(m, t.playerClubKey)).join('')}</div>
    </div>
    <div class="bracket-col">
      <div class="bracket-col-title">Oitavas • Conf. B</div>
      <div class="bracket-col-matches">${r16B.map((m) => buildBracketMatchHTML(m, t.playerClubKey)).join('')}</div>
    </div>
  `;

  const btnPlay = document.getElementById('btn-play-tourney-match');
  if (btnPlay && nextInfo) {
    btnPlay.addEventListener('click', () => {
      // Jogador sempre joga como 'home' (atacando para a direita!) contra o adversario do cruzamento
      launchMatch({
        type: 'tournament',
        homeKey: t.playerClubKey,
        awayKey: nextInfo.opponentKey,
        mode: 'oficial',
        format: '5v5',
        halfMinutes: t.halfMinutes || 2,
        roundLabel: `PLAYOFFS NBU • ${nextInfo.roundLabel.toUpperCase()}`,
      });
    });
  }
  const btnRestartCenter = document.getElementById('btn-restart-tourney-center');
  if (btnRestartCenter) {
    btnRestartCenter.addEventListener('click', () => showScreen('tourneySelect'));
  }
}

// ============================================================
// 8. TELA DE OPÇÕES
// ============================================================
const optMusicToggle = document.getElementById('opt-music-toggle');
const optMusicVol = document.getElementById('opt-music-vol');
const optMusicVal = document.getElementById('opt-music-val');
const optCrowdToggle = document.getElementById('opt-crowd-toggle');
const optCrowdVol = document.getElementById('opt-crowd-vol');
const optCrowdVal = document.getElementById('opt-crowd-val');
const optSfxToggle = document.getElementById('opt-sfx-toggle');
const optSfxVol = document.getElementById('opt-sfx-vol');
const optSfxVal = document.getElementById('opt-sfx-val');
const optNarratorToggle = document.getElementById('opt-narrator-toggle');
const optReflectionToggle = document.getElementById('opt-reflection-toggle');
const optFilterBtns = document.querySelectorAll('[data-opt-filter]');
const optDiffBtns = document.querySelectorAll('[data-opt-diff]');
const btnFilterCycle = document.getElementById('btn-filter-cycle');
const btnCrowdToggle = document.getElementById('btn-crowd-toggle');

function syncOptionsUI() {
  const s = save.settings;
  optMusicToggle.textContent = s.musicOn ? 'ON' : 'OFF';
  optMusicToggle.classList.toggle('active', s.musicOn);
  optMusicVol.value = String(Math.round(s.musicVol * 100));
  optMusicVal.textContent = `${Math.round(s.musicVol * 100)}%`;

  optCrowdToggle.textContent = s.crowdOn ? 'ON' : 'OFF';
  optCrowdToggle.classList.toggle('active', s.crowdOn);
  optCrowdVol.value = String(Math.round(s.crowdVol * 100));
  optCrowdVal.textContent = `${Math.round(s.crowdVol * 100)}%`;

  optSfxToggle.textContent = s.sfxOn ? 'ON' : 'OFF';
  optSfxToggle.classList.toggle('active', s.sfxOn);
  optSfxVol.value = String(Math.round(s.sfxVol * 100));
  optSfxVal.textContent = `${Math.round(s.sfxVol * 100)}%`;

  optNarratorToggle.textContent = s.narratorOn ? 'ON (Em breve)' : 'OFF (Em breve)';
  optNarratorToggle.classList.toggle('active', s.narratorOn);

  optReflectionToggle.textContent = s.courtReflection ? 'ON' : 'OFF';
  optReflectionToggle.classList.toggle('active', s.courtReflection);

  optFilterBtns.forEach((b) => b.classList.toggle('active', b.dataset.optFilter === s.renderFilter));
  optDiffBtns.forEach((b) => b.classList.toggle('active', b.dataset.optDiff === s.difficulty));

  if (btnFilterCycle) {
    btnFilterCycle.innerHTML = `<span class="mi mi-sm">filter_vintage</span> Filtro: ${FILTER_LABELS[s.renderFilter] || 'PS2 Arcade'} (F)`;
  }
  if (btnCrowdToggle) {
    btnCrowdToggle.innerHTML = `<span class="mi mi-sm">${s.crowdOn ? 'volume_up' : 'volume_off'}</span> Torcida: ${s.crowdOn ? 'ON' : 'OFF'}`;
    btnCrowdToggle.classList.toggle('active', s.crowdOn);
  }
  const pauseFilterLabel = document.getElementById('pause-filter-label');
  if (pauseFilterLabel) {
    pauseFilterLabel.textContent = `Filtro: ${FILTER_LABELS[s.renderFilter] || 'PS2 Arcade'}`;
  }
  const pauseCrowdLabel = document.getElementById('pause-crowd-label');
  if (pauseCrowdLabel) {
    pauseCrowdLabel.textContent = `Torcida: ${s.crowdOn ? 'ON' : 'OFF'}`;
  }
}

optMusicToggle.addEventListener('click', () => {
  save.settings.musicOn = !save.settings.musicOn;
  persistSave(save);
  applyAudioSettings();
  syncOptionsUI();
});
optMusicVol.addEventListener('input', () => {
  save.settings.musicVol = Number(optMusicVol.value) / 100;
  persistSave(save);
  applyAudioSettings();
  syncOptionsUI();
});

optCrowdToggle.addEventListener('click', () => {
  save.settings.crowdOn = !save.settings.crowdOn;
  persistSave(save);
  applyAudioSettings();
  syncOptionsUI();
});
optCrowdVol.addEventListener('input', () => {
  save.settings.crowdVol = Number(optCrowdVol.value) / 100;
  persistSave(save);
  applyAudioSettings();
  syncOptionsUI();
});

optSfxToggle.addEventListener('click', () => {
  save.settings.sfxOn = !save.settings.sfxOn;
  persistSave(save);
  applyAudioSettings();
  syncOptionsUI();
});
optSfxVol.addEventListener('input', () => {
  save.settings.sfxVol = Number(optSfxVol.value) / 100;
  persistSave(save);
  applyAudioSettings();
  syncOptionsUI();
});

optNarratorToggle.addEventListener('click', () => {
  save.settings.narratorOn = !save.settings.narratorOn;
  persistSave(save);
  syncOptionsUI();
});

optReflectionToggle.addEventListener('click', () => {
  save.settings.courtReflection = !save.settings.courtReflection;
  persistSave(save);
  if (demoEngine) demoEngine.setCourtReflection(save.settings.courtReflection);
  if (engine) engine.setCourtReflection(save.settings.courtReflection);
  syncOptionsUI();
});

optFilterBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    save.settings.renderFilter = btn.dataset.optFilter;
    persistSave(save);
    if (demoEngine) demoEngine.setRenderFilter(save.settings.renderFilter);
    if (engine) engine.setRenderFilter(save.settings.renderFilter);
    syncOptionsUI();
  });
});

optDiffBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    save.settings.difficulty = btn.dataset.optDiff;
    persistSave(save);
    syncOptionsUI();
  });
});

document.getElementById('opt-reset-save').addEventListener('click', () => {
  save = resetAllProgress();
  applyAudioSettings();
  if (demoEngine) {
    demoEngine.setRenderFilter(save.settings.renderFilter);
    demoEngine.setCourtReflection(save.settings.courtReflection);
  }
  syncOptionsUI();
  refreshTitleScreen();
});

// ============================================================
// 9. PARTIDA 3D AO VIVO & HUD
// ============================================================
const gameCanvasHost = document.getElementById('game-canvas');
const hudHomeShield = document.getElementById('hud-home-shield');
const hudAwayShield = document.getElementById('hud-away-shield');
const hudHomeName = document.getElementById('hud-home-name');
const hudAwayName = document.getElementById('hud-away-name');
const hudHomeScore = document.getElementById('hud-home-score');
const hudAwayScore = document.getElementById('hud-away-score');
const hudHomeFouls = document.getElementById('hud-home-fouls');
const hudAwayFouls = document.getElementById('hud-away-fouls');
const hudHalf = document.getElementById('hud-half');
const hudClock = document.getElementById('hud-clock');
const hudShotClock = document.getElementById('hud-shotclock');
const hudModeTag = document.getElementById('hud-mode-tag');
const hudStaminaFill = document.getElementById('hud-stamina-fill');
const hudDunkPrompt = document.getElementById('hud-dunk-prompt');
const hudDunkMeter = document.getElementById('hud-dunk-meter');
const hudDunkMeterFill = document.getElementById('hud-dunk-meter-fill');
const hudDunkMeterLabel = document.getElementById('hud-dunk-meter-label');
const hudDunkMeterSec = document.getElementById('hud-dunk-meter-sec');
const hudCountdown = document.getElementById('hud-countdown');
const hudBanner = document.getElementById('hud-banner');
const matchEndModal = document.getElementById('match-end-modal');
const matchEndTitle = document.getElementById('match-end-title');
const matchEndScore = document.getElementById('match-end-score');
const matchEndStats = document.getElementById('match-end-stats');
const btnTourneyContinue = document.getElementById('btn-tourney-continue');
const btnRematch = document.getElementById('btn-rematch');
const btnTryCyber = document.getElementById('btn-try-cyber');
const pauseModal = document.getElementById('pause-modal');
let pauseFocusIdx = 0;

function getPauseButtons() {
  return Array.from(document.querySelectorAll('#pause-modal button'));
}

function syncPauseFocus() {
  const btns = getPauseButtons();
  if (!btns.length) return;
  pauseFocusIdx = ((pauseFocusIdx % btns.length) + btns.length) % btns.length;
  btns.forEach((b, idx) => b.classList.toggle('kbd-active', idx === pauseFocusIdx));
}

function setMatchPaused(paused) {
  if (!engine || engine.finished || currentScreen !== 'match') return;
  engine.paused = Boolean(paused);
  if (pauseModal) {
    pauseModal.classList.toggle('hidden', !engine.paused);
  }
  if (engine.paused) {
    supportersAudio.pause();
    cityAudio.pause();
    bellsAudio.pause();
    pauseFocusIdx = 0;
    syncOptionsUI();
    syncPauseFocus();
  } else {
    if (save.settings.crowdOn) {
      getActiveAmbientAudio().play().catch(() => {});
      syncBellsAmbience(false);
    }
  }
}

function toggleMatchPause() {
  if (!engine || engine.finished || currentScreen !== 'match') return;
  if (!matchEndModal.classList.contains('hidden')) return;
  setMatchPaused(!engine.paused);
}

function toggleCrowdSound() {
  save.settings.crowdOn = !save.settings.crowdOn;
  persistSave(save);
  applyAudioSettings();
  syncOptionsUI();
}

document.getElementById('btn-pause-resume')?.addEventListener('click', () => setMatchPaused(false));
document.getElementById('btn-pause-filter')?.addEventListener('click', () => btnFilterCycle.click());
document.getElementById('btn-pause-crowd')?.addEventListener('click', toggleCrowdSound);
document.getElementById('btn-pause-restart')?.addEventListener('click', () => {
  setMatchPaused(false);
  if (activeMatchContext) launchMatch(activeMatchContext);
});
document.getElementById('btn-pause-exit')?.addEventListener('click', () => {
  if (pauseModal) pauseModal.classList.add('hidden');
  exitMatchTo(activeMatchContext && activeMatchContext.type === 'tournament' ? 'bracket' : 'title');
});

function formatClock(sec) {
  const s = Math.ceil(sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function showBanner(text, tone = 'info') {
  hudBanner.textContent = text;
  hudBanner.className = `hud-banner show tone-${tone}`;
  clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(() => {
    hudBanner.classList.remove('show');
  }, 1750);
}

function launchMatch(ctx) {
  activeMatchContext = ctx;
  if (engine) {
    engine.dispose();
    engine = null;
  }

  const homeClub = getClubByKey(ctx.homeKey);
  const awayClub = getClubByKey(ctx.awayKey);
  const halfSec = (ctx.halfMinutes || 2) * 60;

  showScreen('match');
  matchEndModal.classList.add('hidden');
  if (pauseModal) pauseModal.classList.add('hidden');
  syncOptionsUI();

  const sbHomeBox = document.getElementById('sb-home-box');
  const sbAwayBox = document.getElementById('sb-away-box');
  if (sbHomeBox) sbHomeBox.style.setProperty('--team-col', homeClub.primary);
  if (sbAwayBox) sbAwayBox.style.setProperty('--team-col', awayClub.primary);

  hudHomeShield.innerHTML = buildClubShieldSVG(homeClub, 40);
  hudAwayShield.innerHTML = buildClubShieldSVG(awayClub, 40);
  hudHomeName.textContent = homeClub.sigla;
  hudAwayName.textContent = awayClub.sigla;
  hudHomeScore.textContent = '0';
  hudAwayScore.textContent = '0';
  hudClock.textContent = formatClock(halfSec);
  hudModeTag.textContent =
    ctx.roundLabel ||
    (ctx.mode === 'clandestino'
      ? 'ROOFTOP CYBERPUNK • SEM REGRAS'
      : ctx.mode === 'suburbio'
      ? 'QUADRA DE BAIRRO • SUBÚRBIO'
      : 'NBU • OFICIAL');
  hudModeTag.className =
    'hud-mode-tag ' +
    (ctx.mode === 'clandestino' ? 'cyber' : ctx.mode === 'suburbio' ? 'suburbio' : 'oficial');

  engine = new NbuMatchEngine({
    container: gameCanvasHost,
    homeClub,
    awayClub,
    mode: ctx.mode,
    format: ctx.format,
    halfDurationSeconds: halfSec,
    renderFilter: save.settings.renderFilter,
    cameraMode: save.settings.cameraMode || 'live',
    courtReflection: save.settings.courtReflection,
    sfxEnabled: save.settings.sfxOn,
    sfxVolume: save.settings.sfxVol,
    difficulty: save.settings.difficulty,
    callbacks: {
      onBanner: showBanner,
      onFilterChange: (newFilter) => {
        save.settings.renderFilter = newFilter;
        persistSave(save);
        syncOptionsUI();
        showBanner(`FILTRO VISUAL (F): ${FILTER_LABELS[newFilter].toUpperCase()}`, 'info');
      },
      onCameraChange: (newCam) => {
        save.settings.cameraMode = newCam;
        persistSave(save);
        showBanner(`CÂMERA (C): ${(CAMERA_LABELS[newCam] || newCam).toUpperCase()}`, 'info');
      },
      onHudUpdate: ({
        score,
        fouls,
        half,
        clockSeconds,
        shotClock,
        stamina,
        inKey,
        hasBall,
        tabelinhaTimer,
        inboundActive,
        inboundPhase,
        inboundKind,
        inboundTimer,
        inboundIsHuman,
        tipOffActive,
        tipOffPhase,
        tipOffCountdown,
        tipOffJumped,
        tipOffAction,
        dunkChargeActive,
        dunkChargeTime,
        dunkChargeIs3Pt,
        isSuperSprint,
      }) => {
        hudHomeScore.textContent = String(score.home);
        hudAwayScore.textContent = String(score.away);
        if (hudHomeFouls && fouls) {
          hudHomeFouls.textContent = `Faltas: ${fouls.home}${fouls.away >= 7 ? ' • BÔNUS' : ''}`;
        }
        if (hudAwayFouls && fouls) {
          hudAwayFouls.textContent = `Faltas: ${fouls.away}${fouls.home >= 7 ? ' • BÔNUS' : ''}`;
        }
        if (hudHalf) hudHalf.textContent = `${half}ºT`;
        hudClock.textContent = formatClock(clockSeconds);
        if (hudShotClock) {
          const sc = Math.ceil(shotClock);
          hudShotClock.textContent = ctx.mode === 'clandestino' ? '∞' : String(sc);
          hudShotClock.classList.toggle('urgent', ctx.mode === 'oficial' && sc <= 5);
        }
        hudStaminaFill.style.width = `${Math.round(stamina)}%`;
        const staminaLabel = document.querySelector('.stamina-label');
        if (staminaLabel) {
          staminaLabel.textContent = isSuperSprint ? 'SPRINT!' : 'TURBO';
        }

        // Medidor visual da carga do botao D (zona verde 0.8s-1.8s: Enterrada na regiao de 2 pts | Bonus 3 pts fora!)
        if (hudDunkMeter && hudDunkMeterFill) {
          if (dunkChargeActive) {
            const pct = Math.min(100, (dunkChargeTime / 2.15) * 100);
            const inSweetSpot = dunkChargeTime >= 0.8 && dunkChargeTime <= 1.8;
            hudDunkMeter.className = `dunk-meter show${inSweetSpot ? ' sweet' : ''}`;
            hudDunkMeterFill.style.width = `${pct.toFixed(1)}%`;
            if (hudDunkMeterLabel) {
              if (dunkChargeIs3Pt) {
                hudDunkMeterLabel.textContent = inSweetSpot ? 'SOLTE D AGORA! BOLA DE 3!' : 'MIRA 3 PTS (0.8s–1.8s)';
              } else {
                hudDunkMeterLabel.textContent = inSweetSpot ? 'SOLTE D AGORA! ENTERRADA!' : 'SEGURE D (0.8s–1.8s)';
              }
            }
            if (hudDunkMeterSec) {
              hudDunkMeterSec.textContent = `${dunkChargeTime.toFixed(1)}s`;
            }
          } else {
            hudDunkMeter.className = 'dunk-meter';
          }
        }

        // Countdown & comandos ao vivo do Tip-Off (Bola ao Alto com o Juiz!)
        if (hudCountdown) {
          if (tipOffActive && tipOffPhase === 'countdown') {
            const num = Math.max(1, Math.ceil(tipOffCountdown));
            hudCountdown.textContent = String(num);
            hudCountdown.className = 'hud-countdown show';
          } else if (tipOffActive && tipOffPhase === 'toss' && !tipOffJumped) {
            hudCountdown.textContent = 'BOLA AO ALTO!';
            hudCountdown.className = 'hud-countdown show go';
          } else {
            hudCountdown.className = 'hud-countdown';
          }
        }

        if (tipOffActive) {
          if (tipOffPhase === 'countdown') {
            hudDunkPrompt.textContent = 'TIP-OFF! Prepare-se — Pressione D para saltar quando o juiz lançar a bola!';
          } else if (tipOffPhase === 'toss') {
            if (!tipOffJumped) {
              hudDunkPrompt.textContent = 'SALTE AGORA! Pressione D para disputar a bola no alto!';
            } else if (!tipOffAction) {
              hudDunkPrompt.textContent = 'NO AR!  D: Segurar a Bola  |  S: Tapa Curto (Mais Próximo)  |  A: Tapa Longo (Defesa)';
            } else {
              const actLabel =
                tipOffAction === 'grab'
                  ? 'SEGURAR A BOLA (D)'
                  : tipOffAction === 'tap_near'
                  ? 'TAPA CURTO (S)'
                  : 'TAPA LONGO NA DEFESA (A)';
              hudDunkPrompt.textContent = `AÇÃO ESCOLHIDA: ${actLabel}`;
            }
          } else {
            hudDunkPrompt.textContent = 'ATERRISSANDO COM A POSSE!';
          }
          hudDunkPrompt.classList.add('show');
        } else if (inboundActive && inboundIsHuman) {
          if (inboundPhase === 'setup') {
            hudDunkPrompt.textContent =
              inboundKind === 'sideline'
                ? 'REPOSIÇÃO LATERAL — Indo para a linha lateral...'
                : 'SAÍDA DE FUNDO DE QUADRA — Indo para a linha de fundo...';
          } else {
            const sec = Math.ceil(inboundTimer);
            const label =
              inboundKind === 'sideline'
                ? `REPOSIÇÃO LATERAL (${sec}s)`
                : inboundKind === 'baseline_score'
                ? `SAÍDA DE FUNDO APÓS CESTA (${sec}s)`
                : `SAÍDA DE FUNDO DE QUADRA (${sec}s)`;
            hudDunkPrompt.textContent = `${label} — Use Setas + S ou A para repor em quadra!`;
          }
          hudDunkPrompt.classList.add('show');
        } else if (hasBall && inKey) {
          hudDunkPrompt.textContent = 'GARRAFÃO! Segure D (0.8s–1.8s) p/ Enterrar | Toque D p/ Arremessar | E+D+→ Air Jordan!';
          hudDunkPrompt.classList.add('show');
        } else if (tabelinhaTimer > 0) {
          hudDunkPrompt.textContent = `TABELINHA ATIVA (${tabelinhaTimer.toFixed(1)}s) — Pressione S ou A para devolver!`;
          hudDunkPrompt.classList.add('show');
        } else {
          hudDunkPrompt.classList.remove('show');
        }
      },
      onMatchEnd: ({ winner, score, stats, mode }) => {
        playMatchEndCrowdSound();
        const playerWon = winner === 'home';
        if (playerWon) save.career.wins += 1;
        else save.career.losses += 1;

        if (ctx.type === 'tournament' && save.tournament) {
          const wasFinal = save.tournament.currentRound === 'final';
          recordPlayerTournamentResult(save.tournament, score.home, score.away);
          if (save.tournament.status === 'champion') {
            save.career.titles += 1;
            // 1º lugar no Campeonato: libera Quadra de Bairro E Rooftop Cyberpunk!
            save.career.suburbioUnlocked = true;
            save.career.clandestinoUnlocked = true;
          } else if (wasFinal) {
            // 2º lugar (Vice-Campeão): libera apenas a Quadra de Bairro!
            save.career.suburbioUnlocked = true;
          }
        }
        persistSave(save);

        const winClub = playerWon ? homeClub : awayClub;
        const isChampion =
          ctx.type === 'tournament' && save.tournament && save.tournament.status === 'champion';
        const isRunnerUp =
          ctx.type === 'tournament' &&
          save.tournament &&
          save.tournament.status === 'eliminated' &&
          save.tournament.currentRound === 'final';
        matchEndTitle.textContent = isChampion
          ? `${homeClub.sigla} CAMPEÃO DA NBU!! (BAIRRO + CYBERPUNK LIBERADAS!)`
          : isRunnerUp
          ? `VICE-CAMPEÃO DA NBU! (QUADRA DE BAIRRO LIBERADA!)`
          : playerWon
          ? `VITÓRIA DE ${winClub.sigla}!`
          : `${winClub.sigla} VENCEU!`;
        matchEndScore.textContent = `${homeClub.sigla} ${score.home} × ${score.away} ${awayClub.sigla}`;

        // Renderizar tabela de estatisticas completas da partida
        if (matchEndStats && stats) {
          const h = stats.home;
          const a = stats.away;
          const rows = [
            ['Cestas 2 Pts', h.pts2, a.pts2],
            ['Bolas de 3 Pts', h.pts3, a.pts3],
            ['Enterradas', h.dunks, a.dunks],
            ['Assistências', h.assists, a.assists],
            ['Roubos de Bola', h.steals, a.steals],
            ['Tocos', h.blocks, a.blocks],
            ['Rebotes', h.rebounds, a.rebounds],
            ['Faltas', h.fouls, a.fouls],
          ];
          matchEndStats.innerHTML = rows
            .map(
              ([label, hv, av]) => `
              <div class="ms-row">
                <span class="ms-val${hv > av ? ' lead' : ''}">${hv}</span>
                <span class="ms-label">${label}</span>
                <span class="ms-val${av > hv ? ' lead' : ''}">${av}</span>
              </div>
            `
            )
            .join('');
        }

        const isTourney = ctx.type === 'tournament';
        btnTourneyContinue.classList.toggle('hidden', !isTourney);
        btnRematch.classList.toggle('hidden', isTourney);
        btnTryCyber.classList.toggle('hidden', isTourney || mode === 'clandestino' || !save.career.clandestinoUnlocked);
        matchEndModal.classList.remove('hidden');
        modalFocusIdx = 0;
        syncModalFocus();
      },
    },
  });
}

function exitMatchTo(targetScreen) {
  if (engine) {
    engine.dispose();
    engine = null;
  }
  showScreen(targetScreen);
}

btnFilterCycle.addEventListener('click', () => {
  const idx = FILTER_ORDER.indexOf(save.settings.renderFilter);
  save.settings.renderFilter = FILTER_ORDER[(idx + 1) % FILTER_ORDER.length];
  persistSave(save);
  syncOptionsUI();
  if (engine) {
    engine.setRenderFilter(save.settings.renderFilter);
    showBanner(`FILTRO VISUAL (F): ${FILTER_LABELS[save.settings.renderFilter].toUpperCase()}`, 'info');
  }
});

if (btnCrowdToggle) {
  btnCrowdToggle.addEventListener('click', toggleCrowdSound);
}

const btnPauseMatch = document.getElementById('btn-pause-match');
if (btnPauseMatch) {
  btnPauseMatch.addEventListener('click', () => {
    if (currentScreen === 'match' && matchEndModal.classList.contains('hidden')) {
      toggleMatchPause();
    }
  });
}

document.getElementById('btn-restart-match').addEventListener('click', () => {
  if (activeMatchContext) launchMatch(activeMatchContext);
});

document.getElementById('btn-back-lobby').addEventListener('click', () => {
  exitMatchTo(activeMatchContext && activeMatchContext.type === 'tournament' ? 'bracket' : 'title');
});

btnTourneyContinue.addEventListener('click', () => exitMatchTo('bracket'));
btnRematch.addEventListener('click', () => {
  if (activeMatchContext) launchMatch(activeMatchContext);
});
btnTryCyber.addEventListener('click', () => {
  if (activeMatchContext) {
    launchMatch({
      ...activeMatchContext,
      mode: 'clandestino',
      roundLabel: 'CIRCUITO CLANDESTINO • SEM REGRAS',
    });
  }
});
document.getElementById('btn-modal-menu').addEventListener('click', () => exitMatchTo('title'));

// ============================================================
// 10. NAVEGAÇÃO COMPLETA POR SETAS DO TECLADO (ESTILO GAMEPAD D-PAD)
// ============================================================
let titleFocusIdx = 0;
let optionsFocusIdx = 0;
let modalFocusIdx = 0;
let tourneyFocusZone = 'club'; // 'club' | 'header'
let tourneyHeaderIdx = 0;
let bracketFocusZone = 'center'; // 'center' | 'header'
let bracketHeaderIdx = 0;

function getVisibleTourneyHeaderBtns() {
  return Array.from(document.querySelectorAll('#tourney-select-screen .sub-header button')).filter(
    (el) => !el.classList.contains('hidden')
  );
}

function syncTourneySelectFocus() {
  const headerBtns = getVisibleTourneyHeaderBtns();
  const showcase = document.getElementById('tourney-club-showcase');
  if (showcase) showcase.classList.toggle('kbd-focus', tourneyFocusZone === 'club');
  headerBtns.forEach((btn, idx) =>
    btn.classList.toggle('kbd-active', tourneyFocusZone === 'header' && idx === tourneyHeaderIdx)
  );
}

function getBracketHeaderBtns() {
  return Array.from(document.querySelectorAll('#bracket-screen .sub-header button')).filter(
    (el) => !el.classList.contains('hidden')
  );
}

function getBracketCenterBtn() {
  return (
    document.getElementById('btn-play-tourney-match') ||
    document.getElementById('btn-restart-tourney-center')
  );
}

function syncBracketFocus() {
  const headerBtns = getBracketHeaderBtns();
  const centerBtn = getBracketCenterBtn();
  if (headerBtns.length) {
    bracketHeaderIdx = ((bracketHeaderIdx % headerBtns.length) + headerBtns.length) % headerBtns.length;
  }
  headerBtns.forEach((btn, idx) =>
    btn.classList.toggle('kbd-active', bracketFocusZone === 'header' && idx === bracketHeaderIdx)
  );
  if (centerBtn) {
    centerBtn.classList.toggle('kbd-active', bracketFocusZone === 'center');
  }
}

function getVisibleTitleItems() {
  return Array.from(document.querySelectorAll('#title-screen .menu-item-btn')).filter(
    (el) => !el.classList.contains('hidden')
  );
}

function syncTitleFocus() {
  const items = getVisibleTitleItems();
  if (!items.length) return;
  titleFocusIdx = ((titleFocusIdx % items.length) + items.length) % items.length;
  items.forEach((el, idx) => el.classList.toggle('kbd-active', idx === titleFocusIdx));
}

function getOptionRows() {
  return Array.from(document.querySelectorAll('#options-screen .opt-row'));
}

function syncOptionsFocus() {
  const rows = getOptionRows();
  if (!rows.length) return;
  optionsFocusIdx = ((optionsFocusIdx % rows.length) + rows.length) % rows.length;
  rows.forEach((el, idx) => el.classList.toggle('kbd-active', idx === optionsFocusIdx));
}

function getVisibleModalButtons() {
  return Array.from(document.querySelectorAll('#match-end-modal button')).filter(
    (el) => !el.classList.contains('hidden')
  );
}

function syncModalFocus() {
  const btns = getVisibleModalButtons();
  if (!btns.length) return;
  modalFocusIdx = ((modalFocusIdx % btns.length) + btns.length) % btns.length;
  btns.forEach((el, idx) => el.classList.toggle('kbd-active', idx === modalFocusIdx));
}

window.addEventListener('keydown', (e) => {
  // 1) TELA INICIAL (Setas Cima/Baixo navegam menu; Esq/Dir trocam clube em destaque; Enter seleciona)
  if (currentScreen === 'title') {
    const items = getVisibleTitleItems();
    if (!items.length) return;
    if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
      e.preventDefault();
      titleFocusIdx += e.code === 'ArrowDown' ? 1 : -1;
      syncTitleFocus();
    } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      e.preventDefault();
      const dir = e.code === 'ArrowRight' ? 1 : -1;
      save.quickMatch.homeKey = cycleClubKey(save.quickMatch.homeKey, null, dir);
      persistSave(save);
      refreshTitleScreen();
    } else if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      items[titleFocusIdx]?.click();
    }
    return;
  }

  // 2) PARTIDA RÁPIDA:
  // - Seta Cima: sobe para botao Voltar (Menu Inicial)
  // - Seta Baixo: desce para barra inferior (Arena / Jogadores / Tempo / Iniciar Partida)
  // - Setas Esq/Dir: alternam times ou navegam os itens da barra inferior
  // - Enter: confirma Mandante -> vai p/ Visitante; se ja estiver no Visitante, entra direto no jogo!
  if (currentScreen === 'quick') {
    const q = save.quickMatch;
    if (e.code === 'ArrowUp') {
      e.preventDefault();
      if (quickZone === 'footer') {
        quickZone = quickFocusSide;
      } else if (quickZone === 'home' || quickZone === 'away') {
        quickZone = 'header';
      }
      syncQuickFocus();
    } else if (e.code === 'ArrowDown') {
      e.preventDefault();
      if (quickZone === 'header') {
        quickZone = quickFocusSide;
      } else if (quickZone === 'home' || quickZone === 'away') {
        quickZone = 'footer';
        quickFooterIdx = 1; // Foca direto em Jogadores (5x5/3x3/1x1) ao descer
      }
      syncQuickFocus();
    } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      e.preventDefault();
      const dir = e.code === 'ArrowRight' ? 1 : -1;
      if (quickZone === 'home') {
        q.homeKey = cycleClubKey(q.homeKey, q.awayKey, dir);
        persistSave(save);
        refreshQuickScreen();
      } else if (quickZone === 'away') {
        q.awayKey = cycleClubKey(q.awayKey, q.homeKey, dir);
        persistSave(save);
        refreshQuickScreen();
      } else if (quickZone === 'footer') {
        quickFooterIdx = (quickFooterIdx + dir + 4) % 4;
        syncQuickFocus();
      }
    } else if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      if (quickZone === 'header') {
        showScreen('title');
      } else if (quickZone === 'home') {
        quickFocusSide = 'away';
        quickZone = 'away';
        refreshQuickScreen();
      } else if (quickZone === 'away') {
        // Mandante ja confirmado -> Enter entra direto na partida!
        document.getElementById('btn-start-quick').click();
      } else if (quickZone === 'footer') {
        if (quickFooterIdx === 0) {
          const arenas = ['oficial', 'suburbio', 'clandestino'];
          quickArenaCursor = (quickArenaCursor + 1) % arenas.length;
          const nextMode = arenas[quickArenaCursor];
          if (!isArenaUnlocked(nextMode)) {
            showArenaLockNotice(nextMode);
          } else {
            q.mode = nextMode;
            persistSave(save);
            refreshQuickScreen();
          }
        } else if (quickFooterIdx === 1) {
          const fmts = ['5v5', '3v3', '1v1'];
          q.format = fmts[(fmts.indexOf(q.format) + 1) % fmts.length];
          persistSave(save);
          refreshQuickScreen();
        } else if (quickFooterIdx === 2) {
          const times = [1, 2, 3, 5];
          q.halfMinutes = times[(times.indexOf(q.halfMinutes) + 1) % times.length];
          persistSave(save);
          refreshQuickScreen();
        } else {
          document.getElementById('btn-start-quick').click();
        }
      }
    } else if (e.code === 'Escape' || e.code === 'Backspace') {
      e.preventDefault();
      if (quickZone === 'footer') {
        quickZone = quickFocusSide;
        syncQuickFocus();
      } else if (quickZone === 'away') {
        quickFocusSide = 'home';
        quickZone = 'home';
        refreshQuickScreen();
      } else {
        showScreen('title');
      }
    }
    return;
  }

  // 3) CAMPEONATO — ESCOLHER CLUBE (Setas navegam clubes e tambem sobem para os botoes do topo!)
  if (currentScreen === 'tourneySelect') {
    const headerBtns = getVisibleTourneyHeaderBtns();
    if (e.code === 'ArrowUp') {
      e.preventDefault();
      if (tourneyFocusZone === 'club' && headerBtns.length) {
        tourneyFocusZone = 'header';
        tourneyHeaderIdx = 0;
        syncTourneySelectFocus();
      }
    } else if (e.code === 'ArrowDown') {
      e.preventDefault();
      if (tourneyFocusZone === 'header') {
        tourneyFocusZone = 'club';
        syncTourneySelectFocus();
      } else {
        const times = [1, 2, 3];
        const ti = times.indexOf(selectedTourneyMinutes);
        selectedTourneyMinutes = times[(ti + 1) % times.length];
        refreshTourneySelectScreen();
        syncTourneySelectFocus();
      }
    } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      e.preventDefault();
      const dir = e.code === 'ArrowRight' ? 1 : -1;
      if (tourneyFocusZone === 'header' && headerBtns.length) {
        tourneyHeaderIdx = (tourneyHeaderIdx + dir + headerBtns.length) % headerBtns.length;
        syncTourneySelectFocus();
      } else {
        selectedTourneyClubKey = cycleClubKey(selectedTourneyClubKey, null, dir);
        refreshTourneySelectScreen();
        syncTourneySelectFocus();
      }
    } else if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      if (tourneyFocusZone === 'header' && headerBtns[tourneyHeaderIdx]) {
        headerBtns[tourneyHeaderIdx].click();
      } else {
        document.getElementById('btn-create-tourney').click();
      }
    } else if (e.code === 'Escape' || e.code === 'Backspace') {
      e.preventDefault();
      showScreen('title');
    }
    return;
  }

  // 4) CHAVEAMENTO PLAYOFFS NBA (Setas sobem para "Novo Campeonato" / "Menu Inicial" e descem para "Jogar Partida"!)
  if (currentScreen === 'bracket') {
    const headerBtns = getBracketHeaderBtns();
    if (e.code === 'ArrowUp') {
      e.preventDefault();
      bracketFocusZone = 'header';
      syncBracketFocus();
    } else if (e.code === 'ArrowDown') {
      e.preventDefault();
      bracketFocusZone = 'center';
      syncBracketFocus();
    } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      e.preventDefault();
      if (bracketFocusZone === 'header' && headerBtns.length) {
        const dir = e.code === 'ArrowRight' ? 1 : -1;
        bracketHeaderIdx = (bracketHeaderIdx + dir + headerBtns.length) % headerBtns.length;
        syncBracketFocus();
      }
    } else if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      if (bracketFocusZone === 'header' && headerBtns[bracketHeaderIdx]) {
        headerBtns[bracketHeaderIdx].click();
      } else {
        getBracketCenterBtn()?.click();
      }
    } else if (e.code === 'Escape' || e.code === 'Backspace') {
      e.preventDefault();
      showScreen('title');
    }
    return;
  }

  // 5) OPÇÕES (Setas Cima/Baixo selecionam linha; Esq/Dir ajustam volume/filtro/dificuldade; Enter liga/desliga; Esc volta)
  if (currentScreen === 'options') {
    const rows = getOptionRows();
    if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
      e.preventDefault();
      optionsFocusIdx += e.code === 'ArrowDown' ? 1 : -1;
      syncOptionsFocus();
    } else if (e.code === 'Escape' || e.code === 'Backspace') {
      e.preventDefault();
      showScreen('title');
    } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      e.preventDefault();
      const delta = e.code === 'ArrowRight' ? 1 : -1;
      const row = rows[optionsFocusIdx];
      if (!row) return;
      const slider = row.querySelector('input[type="range"]');
      if (slider) {
        slider.value = String(Math.max(0, Math.min(100, Number(slider.value) + delta * 10)));
        slider.dispatchEvent(new Event('input'));
      } else if (row.querySelector('[data-opt-filter]')) {
        const fi = FILTER_ORDER.indexOf(save.settings.renderFilter);
        save.settings.renderFilter = FILTER_ORDER[(fi + delta + FILTER_ORDER.length) % FILTER_ORDER.length];
        persistSave(save);
        if (demoEngine) demoEngine.setRenderFilter(save.settings.renderFilter);
        syncOptionsUI();
      } else if (row.querySelector('[data-opt-diff]')) {
        const diffs = ['facil', 'normal', 'dificil'];
        const di = diffs.indexOf(save.settings.difficulty);
        save.settings.difficulty = diffs[(di + delta + diffs.length) % diffs.length];
        persistSave(save);
        syncOptionsUI();
      } else {
        row.querySelector('button')?.click();
      }
    } else if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      const row = rows[optionsFocusIdx];
      row?.querySelector('button')?.click();
    }
    return;
  }

  // 6) TELA DE SAÍDA (Enter / Esc volta ao Menu)
  if (currentScreen === 'exit') {
    if (e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape') {
      e.preventDefault();
      showScreen('title');
    }
    return;
  }

  // 7) PAUSA RÁPIDA COM ESC DURANTE A PARTIDA
  if (currentScreen === 'match' && matchEndModal.classList.contains('hidden')) {
    if (e.code === 'Escape') {
      e.preventDefault();
      toggleMatchPause();
      return;
    }
    if (pauseModal && !pauseModal.classList.contains('hidden')) {
      const btns = getPauseButtons();
      if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
        e.preventDefault();
        pauseFocusIdx += e.code === 'ArrowDown' ? 1 : -1;
        syncPauseFocus();
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        btns[pauseFocusIdx]?.click();
      }
      return;
    }
  }

  // 8) MODAL DE FIM DE PARTIDA (Setas Esq/Dir + Enter)
  if (currentScreen === 'match' && !matchEndModal.classList.contains('hidden')) {
    const btns = getVisibleModalButtons();
    if (!btns.length) return;
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'ArrowUp' || e.code === 'ArrowDown') {
      e.preventDefault();
      modalFocusIdx += e.code === 'ArrowRight' || e.code === 'ArrowDown' ? 1 : -1;
      syncModalFocus();
    } else if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      btns[modalFocusIdx]?.click();
    }
  }
});

// ============================================================
// 11. CONTROLES VIRTUAIS TOUCH (MOBILE / TABLET MULTI-TOUCH)
// ============================================================
const touchJoystick = document.getElementById('touch-joystick');
const touchKnob = document.getElementById('touch-joystick-knob');
const touchActionBtns = document.querySelectorAll('[data-vkey]');

if (touchJoystick && touchKnob) {
  let activeJoyPointer = null;
  const maxR = 42;
  const deadZone = 12;

  const updateJoystick = (clientX, clientY) => {
    const rect = touchJoystick.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    touchKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    if (engine) {
      engine.setVirtualKey('ArrowLeft', dx < -deadZone);
      engine.setVirtualKey('ArrowRight', dx > deadZone);
      engine.setVirtualKey('ArrowUp', dy < -deadZone);
      engine.setVirtualKey('ArrowDown', dy > deadZone);
    }
  };

  const resetJoystick = () => {
    activeJoyPointer = null;
    touchKnob.style.transform = 'translate(0px, 0px)';
    if (engine) {
      engine.setVirtualKey('ArrowLeft', false);
      engine.setVirtualKey('ArrowRight', false);
      engine.setVirtualKey('ArrowUp', false);
      engine.setVirtualKey('ArrowDown', false);
    }
  };

  touchJoystick.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    activeJoyPointer = e.pointerId;
    touchJoystick.setPointerCapture(e.pointerId);
    updateJoystick(e.clientX, e.clientY);
  });
  touchJoystick.addEventListener('pointermove', (e) => {
    if (e.pointerId !== activeJoyPointer) return;
    e.preventDefault();
    updateJoystick(e.clientX, e.clientY);
  });
  touchJoystick.addEventListener('pointerup', (e) => {
    if (e.pointerId === activeJoyPointer) resetJoystick();
  });
  touchJoystick.addEventListener('pointercancel', (e) => {
    if (e.pointerId === activeJoyPointer) resetJoystick();
  });
}

touchActionBtns.forEach((btn) => {
  const code = btn.dataset.vkey;
  const press = (e) => {
    e.preventDefault();
    btn.classList.add('pressed');
    if (engine) engine.setVirtualKey(code, true);
  };
  const release = (e) => {
    e.preventDefault();
    btn.classList.remove('pressed');
    if (engine) engine.setVirtualKey(code, false);
  };
  btn.addEventListener('pointerdown', press);
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
  btn.addEventListener('pointerleave', release);
});

// ============================================================
// 12. POLLING DO BOTÃO START DO GAMEPAD (PAUSA RÁPIDA)
// ============================================================
let prevGamepadStart = false;
function pollGamepadStart() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let startPressed = false;
  for (const gp of pads) {
    if (gp && gp.buttons && gp.buttons[9] && gp.buttons[9].pressed) {
      startPressed = true;
      break;
    }
  }
  if (startPressed && !prevGamepadStart && currentScreen === 'match') {
    toggleMatchPause();
  }
  prevGamepadStart = startPressed;
  requestAnimationFrame(pollGamepadStart);
}
requestAnimationFrame(pollGamepadStart);

// Inicialização
applyAudioSettings();
syncOptionsUI();
showScreen('title');
