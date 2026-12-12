/**
 * Persistencia local PWA (localStorage) para configuracoes, progresso do campeonato e carreira.
 */

const STORAGE_KEY = 'nbu_pwa_save_v1';

export const DEFAULT_SETTINGS = {
  musicOn: true,
  musicVol: 0.45,
  crowdOn: true,
  crowdVol: 0.32,
  sfxOn: true,
  sfxVol: 1.0,
  narratorOn: false, // Narrador (em breve)
  renderFilter: 'ps2', // Filtro padrao: PS2 Arcade (tecla F troca ao vivo na partida!)
  cameraMode: 'live', // 'live' (default) | 'lateral' | 'jogo' (tecla C troca ao vivo!)
  cameraDefaultV2: true,
  courtReflection: true,
  difficulty: 'normal', // 'facil' | 'normal' | 'dificil'
};

export const DEFAULT_QUICK_MATCH = {
  homeKey: 'UFR-JETS',
  awayKey: 'UNI-LOBOS',
  mode: 'oficial',
  format: '5v5',
  halfMinutes: 2, // 1 | 2 | 3 | 5 minutos por tempo
};

export const DEFAULT_SAVE = {
  settings: { ...DEFAULT_SETTINGS },
  quickMatch: { ...DEFAULT_QUICK_MATCH },
  career: {
    titles: 0,
    wins: 0,
    losses: 0,
    suburbioUnlocked: false,
    clandestinoUnlocked: false,
  },
  tournament: null,
};

export function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw);
    const loadedSettings = { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) };
    if (!parsed.settings || !parsed.settings.cameraDefaultV2) {
      loadedSettings.cameraMode = 'live';
      loadedSettings.cameraDefaultV2 = true;
    }
    return {
      settings: loadedSettings,
      quickMatch: { ...DEFAULT_QUICK_MATCH, ...(parsed.quickMatch || {}) },
      career: { ...DEFAULT_SAVE.career, ...(parsed.career || {}) },
      tournament: parsed.tournament || null,
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function persistSave(save) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Quota ou modo privado
  }
}

export function resetAllProgress() {
  const fresh = structuredClone(DEFAULT_SAVE);
  persistSave(fresh);
  return fresh;
}
