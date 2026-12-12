import * as THREE from 'three';

/**
 * Paletas padrão e dos 8 clubes universitários da NBU (PRD Seção 3).
 */
export const SKIN_TONES = {
  busto: { name: 'Referência Busto (Claro)', hex: '#d8ab8c' },
  moreno: { name: 'Referência Corpo (Moreno)', hex: '#b97145' },
  escuro: { name: 'Pele Escura', hex: '#7d4628' },
};

export const CLUB_PALETTES = {
  'REFERENCIA': {
    name: 'Referência Clássica (Azul & Branco)',
    primary: '#1d398f',
    secondary: '#f0f0f2',
    accent: '#142661',
    skinBase: '#d8ab8c',
  },
  'REFERENCIA-RED': {
    name: 'Referência Busto (Vermelho & Branco)',
    primary: '#b9262e',
    secondary: '#f2f2f4',
    accent: '#7a161c',
    skinBase: '#d8ab8c',
  },
  'UFR-JETS': {
    name: 'UFRJ-JETS (Jatos da Baía)',
    primary: '#1b47b8',
    secondary: '#f2f3f6',
    accent: '#102d7a',
    skinBase: '#b97145',
  },
  'USP-URSOS': {
    name: 'USP-URSOS (Ursos do Butantã)',
    primary: '#142b5e',
    secondary: '#f2c138',
    accent: '#0c1a3a',
    skinBase: '#ab653c',
  },
  'UFMG-GALOS': {
    name: 'UFMG-GALOS (Galos da Pampulha)',
    primary: '#1d1e22',
    secondary: '#e1e4ea',
    accent: '#9ea6b3',
    skinBase: '#b97145',
  },
  'PUC-PANTERAS': {
    name: 'PUC-PANTERAS (Panteras da Gávea)',
    primary: '#a81829',
    secondary: '#1d1d22',
    accent: '#e8e8ec',
    skinBase: '#a9623b',
  },
  'UERJ-TUBAROES': {
    name: 'UERJ-TUBARÕES (Tubarões do Maracanã)',
    primary: '#0e8599',
    secondary: '#e5e9ee',
    accent: '#4a5568',
    skinBase: '#b97145',
  },
  'UNI-LOBOS': {
    name: 'UNI-LOBOS (Lobos de Barão)',
    primary: '#c41e2e',
    secondary: '#f2f3f6',
    accent: '#78101b',
    skinBase: '#bd764a',
  },
  'UFPR-GRALHAS': {
    name: 'UFPR-GRALHAS (Gralhas Azuis)',
    primary: '#164ea8',
    secondary: '#1b1d22',
    accent: '#e9ecf2',
    skinBase: '#b97145',
  },
  'UNB-ONCAS': {
    name: 'UNB-ONÇAS (Onças do Cerrado)',
    primary: '#0c7c48',
    secondary: '#f2c735',
    accent: '#074f2d',
    skinBase: '#ab653c',
  },
  'UFOP-DRAGOES': {
    name: 'UFOP-DRAGÕES (Ouro Preto)',
    primary: '#c98a12',
    secondary: '#18181b',
    accent: '#f5d061',
    skinBase: '#b97145',
  },
  'UFJF-TOUROS': {
    name: 'UFJF-TOUROS (Juiz de Fora)',
    primary: '#991b1b',
    secondary: '#f5f5f4',
    accent: '#450a0a',
    skinBase: '#b97145',
  },
  'FGV-AGUIAS': {
    name: 'FVG-ÁGUIAS (Botafogo)',
    primary: '#0f2e5a',
    secondary: '#e2e8f0',
    accent: '#38bdf8',
    skinBase: '#d8ab8c',
  },
  'IME-LEOES': {
    name: 'IME-LEÕES (Praia Vermelha)',
    primary: '#1e4620',
    secondary: '#eab308',
    accent: '#102912',
    skinBase: '#b97145',
  },
  'UPM-TIGRES': {
    name: 'UPM-TIGRES (Mackenzie)',
    primary: '#b91c1c',
    secondary: '#f8fafc',
    accent: '#18181b',
    skinBase: '#d8ab8c',
  },
  'UFRGS-GAVIOES': {
    name: 'UFRG-GAVIÕES (Guaíba)',
    primary: '#a31621',
    secondary: '#1f2421',
    accent: '#f4f4f5',
    skinBase: '#d8ab8c',
  },
  'UFSC-ORCAS': {
    name: 'UFSC-ORCAS (Ilha)',
    primary: '#0369a1',
    secondary: '#f8fafc',
    accent: '#0c4a6e',
    skinBase: '#d8ab8c',
  },
  'FOC-FENIX': {
    name: 'FOC-FÊNIX (Fiocruz)',
    primary: '#0f766e',
    secondary: '#facc15',
    accent: '#134e4a',
    skinBase: '#b97145',
  },
};

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function finalizeTexture(canvas, { crisp = false, repeat = false } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (crisp) {
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
  } else {
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
  }
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Desenha a trama quadriculada sutil (tecido pixel-weave característico da referência).
 */
function paintWovenCloth(ctx, w, h, baseHex, cellSize = 4, contrast = 0.038) {
  const base = new THREE.Color(baseHex);
  const r0 = Math.round(base.r * 255);
  const g0 = Math.round(base.g * 255);
  const b0 = Math.round(base.b * 255);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 0; y < h; y += cellSize) {
    for (let x = 0; x < w; x += cellSize) {
      const checker = ((x / cellSize + y / cellSize) & 1) === 0 ? 1 : -1;
      const jitter = (rand() - 0.5) * 0.55;
      const delta = Math.round((checker * contrast + jitter * contrast * 0.45) * 255);
      const r = Math.max(0, Math.min(255, r0 + delta));
      const g = Math.max(0, Math.min(255, g0 + delta));
      const b = Math.max(0, Math.min(255, b0 + delta));
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, cellSize, cellSize);
    }
  }
}

/**
 * Textura da regata (jersey):
 * - u = 0 / 1 -> centro das costas
 * - u = 0.50 -> centro do peito
 * - u = 0.25 e 0.75 -> faixas laterais duplas
 */
export function createJerseyTexture(palette = CLUB_PALETTES.REFERENCIA) {
  const w = 256;
  const h = 256;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');

  paintWovenCloth(ctx, w, h, palette.secondary, 4, 0.038);

  const drawDoubleStripe = (uCenter) => {
    const cx = Math.round(uCenter * w);
    const outerHalf = 9;
    const innerHalf = 3;
    ctx.fillStyle = palette.primary;
    ctx.fillRect(cx - outerHalf, 0, outerHalf - innerHalf, h);
    ctx.fillRect(cx + innerHalf, 0, outerHalf - innerHalf, h);
  };
  drawDoubleStripe(0.25);
  drawDoubleStripe(0.75);

  const waistGrad = ctx.createLinearGradient(0, h * 0.85, 0, h);
  waistGrad.addColorStop(0, 'rgba(0,0,0,0)');
  waistGrad.addColorStop(1, 'rgba(15,20,35,0.14)');
  ctx.fillStyle = waistGrad;
  ctx.fillRect(0, h * 0.85, w, h * 0.15);

  return finalizeTexture(canvas, { crisp: true, repeat: true });
}

/**
 * Textura unificada do tronco (peitoral esculpido com regata ajustada + pele no decote/ombros/cavas).
 * - u = 0 / 1 -> centro das costas
 * - u = 0.25  -> lateral direita (cava + faixas duplas)
 * - u = 0.50  -> centro do peito (decote em V)
 * - u = 0.75  -> lateral esquerda (cava + faixas duplas)
 * - v = 0     -> cintura (y=h) | v = 1 -> base do pescoco (y=0)
 */
export function createUnifiedTorsoTexture(palette = CLUB_PALETTES.REFERENCIA, skinHexOverride = null, jerseyNumber = null) {
  const w = 512;
  const h = 512;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');

  // 1. Base completa com tecido quadriculado da regata
  paintWovenCloth(ctx, w, h, palette.secondary, 6, 0.036);

  // 2. Faixas laterais duplas (u = 0.25 e u = 0.75) da cintura ate a cava
  const drawDoubleStripe = (uCenter) => {
    const cx = Math.round(uCenter * w);
    ctx.fillStyle = palette.primary;
    ctx.fillRect(cx - 16, Math.round(h * 0.34), 10, Math.round(h * 0.66));
    ctx.fillRect(cx + 6, Math.round(h * 0.34), 10, Math.round(h * 0.66));
  };
  drawDoubleStripe(0.25);
  drawDoubleStripe(0.75);

  // 3. Sombra sutil de dobra na cintura (v -> 0)
  const waistGrad = ctx.createLinearGradient(0, h * 0.86, 0, h);
  waistGrad.addColorStop(0, 'rgba(0,0,0,0)');
  waistGrad.addColorStop(1, 'rgba(15,20,35,0.16)');
  ctx.fillStyle = waistGrad;
  ctx.fillRect(0, h * 0.86, w, h * 0.14);

  const skin = new THREE.Color(skinHexOverride || palette.skinBase);
  const skinHex = `#${skin.getHexString()}`;
  const skinShadow = `#${skin.clone().multiplyScalar(0.84).getHexString()}`;

  // Curva continua 360° para a gola (sem degraus nem pontas nas laterais do trapezio)
  const collarInnerY = (u) => {
    // Distancia normalizada ao centro frontal (u = 0.50) e centro traseiro (u = 0 / 1)
    const dFront = Math.abs(u - 0.5); // 0 na frente, 0.25 nos ombros, 0.5 atras
    const dBack = Math.min(u, 1 - u); // 0 atras, 0.25 nos ombros

    // Base continua nos ombros/laterais do pescoco
    let y = h * 0.042;

    // Abertura em V suave na frente (u entre 0.34 e 0.66)
    if (dFront < 0.165) {
      const t = 1 - dFront / 0.165; // 0 na borda do ombro, 1 no centro frontal
      const vCurve = Math.pow(t, 1.15); // formato em V limpo como a referencia
      y = Math.max(y, h * (0.042 + 0.168 * vCurve));
    }

    // Abertura em U suave na nuca (u < 0.16 ou u > 0.84)
    if (dBack < 0.16) {
      const t = 1 - dBack / 0.16;
      const uCurve = Math.sin(t * Math.PI * 0.5);
      y = Math.max(y, h * (0.042 + 0.068 * uCurve));
    }

    return y;
  };

  const borderPx = 18;
  const steps = 128;

  // PASSO 1: Borda primaria 360° 100% continua
  ctx.fillStyle = palette.primary;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    ctx.lineTo(u * w, collarInnerY(u) + borderPx);
  }
  ctx.lineTo(w, 0);
  ctx.closePath();
  ctx.fill();

  // PASSO 2: Abertura de pele 360° 100% continua por cima
  ctx.fillStyle = skinHex;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    ctx.lineTo(u * w, collarInnerY(u));
  }
  ctx.lineTo(w, 0);
  ctx.closePath();
  ctx.fill();

  // Sombra discreta na fossa da garganta
  ctx.strokeStyle = skinShadow;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.075);
  ctx.lineTo(w * 0.5, h * 0.185);
  ctx.stroke();

  // Cavas laterais (u = 0.25 e u = 0.75) alinhadas com os ombros levemente mais baixos
  const drawArmhole = (uCenter) => {
    const cx = w * uCenter;
    const cy = h * 0.285;
    const rx = w * 0.072;
    const ry = h * 0.132;

    ctx.fillStyle = palette.primary;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx + 13, ry + 13, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = skinHex;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawArmhole(0.25);
  drawArmhole(0.75);

  // Numero da camisa estampado no peito (u = 0.50) e nas costas (u = 0 / 1), logo acima da divisao abdomem/torax!
  if (jerseyNumber !== null && jerseyNumber !== undefined && jerseyNumber !== '') {
    const numStr = String(jerseyNumber);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.fillStyle = palette.primary;
    ctx.strokeStyle = palette.accent || '#0f172a';

    // Frente (peito, logo acima da divisao abdomem/torax: x = 256, y = 215)
    ctx.font = '900 92px "Russo One", Impact, "Arial Black", sans-serif';
    ctx.lineWidth = 6.5;
    ctx.strokeText(numStr, w * 0.5, h * 0.42);
    ctx.fillText(numStr, w * 0.5, h * 0.42);

    // Costas (parte superior do torax, costura u = 0 / 1 -> desenha em x = 0 e x = w para emendar perfeito!)
    ctx.font = '900 108px "Russo One", Impact, "Arial Black", sans-serif';
    ctx.lineWidth = 7.5;
    ctx.strokeText(numStr, 0, h * 0.39);
    ctx.fillText(numStr, 0, h * 0.39);
    ctx.strokeText(numStr, w, h * 0.39);
    ctx.fillText(numStr, w, h * 0.39);
    ctx.restore();
  }

  return finalizeTexture(canvas, { crisp: true, repeat: true });
}

/**
 * Textura limpa do cós e quadril do calção (sem faixas na frente/costas, apenas nas laterais u=0.25/0.75).
 */
export function createWaistbandTexture(palette = CLUB_PALETTES.REFERENCIA) {
  const w = 256;
  const h = 128;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');

  paintWovenCloth(ctx, w, h, palette.secondary, 4, 0.036);

  // Faixas duplas apenas nos flancos laterais (u=0.25 e u=0.75)
  const drawDoubleStripe = (uCenter) => {
    const cx = Math.round(uCenter * w);
    ctx.fillStyle = palette.primary;
    ctx.fillRect(cx - 9, 0, 6, h);
    ctx.fillRect(cx + 3, 0, 6, h);
  };
  drawDoubleStripe(0.25);
  drawDoubleStripe(0.75);

  // Pregas sutis do elastico no cos superior
  for (let x = 0; x < w; x += 8) {
    ctx.fillStyle = (x / 8) % 2 === 0 ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(x, 0, 8, h * 0.45);
  }

  return finalizeTexture(canvas, { crisp: true, repeat: true });
}

/**
 * Textura das pernas do calção:
 * - u = 0 / 1 -> lado interno da coxa
 * - u = 0.50 -> lado externo da coxa (faixas duplas verticais descendo até a barra)
 * - v = 0 -> barra inferior (canvas bottom); v = 1 -> cós (canvas top)
 */
export function createShortsTexture(palette = CLUB_PALETTES.REFERENCIA) {
  const w = 256;
  const h = 256;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');

  paintWovenCloth(ctx, w, h, palette.secondary, 4, 0.038);

  const hemHeight = 20;
  const stripeCenter = Math.round(w * 0.5);

  // Faixas duplas verticais no lado externo
  ctx.fillStyle = palette.primary;
  ctx.fillRect(stripeCenter - 9, 0, 5, h - hemHeight + 4);
  ctx.fillRect(stripeCenter + 4, 0, 5, h - hemHeight + 4);

  // Barra inferior na cor primária
  ctx.fillStyle = palette.primary;
  ctx.fillRect(0, h - hemHeight, w, hemHeight);

  return finalizeTexture(canvas, { crisp: true, repeat: true });
}

/**
 * Textura da meia canelada branca.
 */
export function createSockTexture() {
  const w = 128;
  const h = 128;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');

  paintWovenCloth(ctx, w, h, '#efefef', 4, 0.035);

  for (let x = 0; x < w; x += 4) {
    if ((x / 4) % 2 === 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.04)';
      ctx.fillRect(x, 0, 2, h * 0.42);
    }
  }

  const botGrad = ctx.createLinearGradient(0, h * 0.85, 0, h);
  botGrad.addColorStop(0, 'rgba(0,0,0,0)');
  botGrad.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, h * 0.85, w, h * 0.15);

  return finalizeTexture(canvas, { crisp: true, repeat: true });
}

/**
 * Textura do tênis retrô cano alto em 4 quadrantes limpos.
 */
export function createSneakerTexture(palette = CLUB_PALETTES.REFERENCIA) {
  const w = 256;
  const h = 256;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');

  // Superior esquerdo (u < 0.5, v > 0.5): Entressola off-white
  paintWovenCloth(ctx, 128, 128, '#eeedea', 4, 0.015);

  // Superior direito (u > 0.5, v > 0.5): Sola/biqueira/língua primária
  ctx.fillStyle = palette.primary;
  ctx.fillRect(128, 0, 128, 128);
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let y = 0; y < 128; y += 8) {
    ctx.fillRect(128, y, 128, 2);
  }

  // Inferior esquerdo (u < 0.5, v < 0.5): Cabedal branco
  ctx.save();
  ctx.translate(0, 128);
  paintWovenCloth(ctx, 128, 128, '#f2f1ee', 4, 0.028);
  ctx.restore();

  // Inferior direito (u > 0.5, v < 0.5): Painéis azuis (sela e colar)
  ctx.save();
  ctx.translate(128, 128);
  paintWovenCloth(ctx, 128, 128, palette.primary, 4, 0.025);
  ctx.restore();

  return finalizeTexture(canvas, { crisp: true });
}

/**
 * Textura do cabelo Hi-Top Fade.
 */
export function createHairTexture() {
  const w = 128;
  const h = 128;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#1b1615';
  ctx.fillRect(0, 0, w, h);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      const v = rand();
      if (v > 0.65) {
        ctx.fillStyle = '#292220';
        ctx.fillRect(x, y, 2, 2);
      } else if (v < 0.25) {
        ctx.fillStyle = '#110d0c';
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }

  return finalizeTexture(canvas, { crisp: false, repeat: true });
}

/**
 * Textura facial dinâmica (PRD: focado, esforco, intenso, comemoracao).
 * UV da cabeça:
 * - u = 0 / 1 -> nuca
 * - u = 0.25  -> têmpora/orelha direita
 * - u = 0.50  -> linha central do rosto
 * - u = 0.75  -> têmpora/orelha esquerda
 * - v = 0..1  -> base do queixo (y=h) até linha do cabelo no topo (y=0)
 */
export function createFaceTexture(skinHex = '#b97145', expression = 'focado') {
  const w = 512;
  const h = 512;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');

  const skin = new THREE.Color(skinHex);
  const shadowDeep = skin.clone().multiplyScalar(0.46);
  const darker = skin.clone().multiplyScalar(0.72);
  const lipUpper = skin.clone().lerp(new THREE.Color('#472017'), 0.68);
  const lipLower = skin.clone().lerp(new THREE.Color('#924a38'), 0.60);

  ctx.fillStyle = `#${skin.getHexString()}`;
  ctx.fillRect(0, 0, w, h);

  // Degradê de fade ao redor da coroa e laterais
  const topFade = ctx.createLinearGradient(0, 0, 0, h * 0.26);
  topFade.addColorStop(0, '#181312');
  topFade.addColorStop(0.48, 'rgba(26,20,18,0.82)');
  topFade.addColorStop(0.85, 'rgba(35,24,18,0.18)');
  topFade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topFade;
  ctx.fillRect(0, 0, w, h * 0.26);

  // Testa limpa (recorte frontal do fade)
  ctx.fillStyle = `#${skin.getHexString()}`;
  ctx.fillRect(w * 0.34, h * 0.13, w * 0.32, h * 0.18);

  // Linha frontal reta do cabelo
  ctx.fillStyle = '#1b1514';
  ctx.fillRect(w * 0.33, 0, w * 0.34, h * 0.135);

  // Nuca e laterais em fade
  const napeFade = ctx.createLinearGradient(0, h * 0.12, 0, h * 0.62);
  napeFade.addColorStop(0, '#1a1413');
  napeFade.addColorStop(0.50, 'rgba(28,21,19,0.58)');
  napeFade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = napeFade;
  ctx.fillRect(0, h * 0.12, w * 0.25, h * 0.50);
  ctx.fillRect(w * 0.75, h * 0.12, w * 0.25, h * 0.50);

  // Costeletas e sombra sutil da barba no maxilar
  ctx.fillStyle = 'rgba(24, 17, 14, 0.38)';
  ctx.fillRect(w * 0.305, h * 0.13, w * 0.022, h * 0.28);
  ctx.fillRect(w * 0.673, h * 0.13, w * 0.022, h * 0.28);

  const jawStubble = ctx.createRadialGradient(w * 0.5, h * 0.78, 12, w * 0.5, h * 0.78, 92);
  jawStubble.addColorStop(0, 'rgba(36, 18, 12, 0.24)');
  jawStubble.addColorStop(1, 'rgba(36, 18, 12, 0)');
  ctx.fillStyle = jawStubble;
  ctx.fillRect(w * 0.33, h * 0.62, w * 0.34, h * 0.28);

  // Coordenadas alinhadas com os aneis do cranio
  const eyeY = h * 0.425;
  const eyeOffsetX = w * 0.068;

  const paintSocket = (cx, cy) => {
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 30);
    g.addColorStop(
      0,
      `rgba(${Math.round(shadowDeep.r * 255)},${Math.round(shadowDeep.g * 255)},${Math.round(
        shadowDeep.b * 255
      )},0.62)`
    );
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 32, 20, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  paintSocket(w * 0.5 - eyeOffsetX, eyeY);
  paintSocket(w * 0.5 + eyeOffsetX, eyeY);

  // Sombras do nariz e narinas
  ctx.fillStyle = `rgba(${Math.round(shadowDeep.r * 255)},${Math.round(shadowDeep.g * 255)},${Math.round(
    shadowDeep.b * 255
  )},0.62)`;
  ctx.beginPath();
  ctx.ellipse(w * 0.5 - 10, h * 0.548, 6, 3.6, -0.2, 0, Math.PI * 2);
  ctx.ellipse(w * 0.5 + 10, h * 0.548, 6, 3.6, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Expressões
  const browTilt =
    expression === 'esforco' ? 0.26 :
    expression === 'intenso' ? 0.32 :
    expression === 'comemoracao' ? -0.14 : 0.14;
  const browYOffset =
    expression === 'comemoracao' ? -8 :
    expression === 'intenso' ? -3 : 0;

  const drawBrow = (side) => {
    const cx = w * 0.5 + side * eyeOffsetX;
    const cy = eyeY - 22 + browYOffset;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-side * browTilt);
    ctx.fillStyle = '#140e0d';
    ctx.beginPath();
    ctx.moveTo(-22, 3);
    ctx.lineTo(-10, -5);
    ctx.lineTo(16, -4);
    ctx.lineTo(22, 3);
    ctx.lineTo(7, 5);
    ctx.lineTo(-17, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  drawBrow(-1);
  drawBrow(1);

  const eyeSquint =
    expression === 'esforco' ? 0.65 :
    expression === 'intenso' ? 1.15 : 0.95;

  const drawEye = (side) => {
    const cx = w * 0.5 + side * eyeOffsetX;
    const cy = eyeY;

    ctx.save();
    ctx.translate(cx, cy);

    ctx.fillStyle = '#150c09';
    ctx.beginPath();
    ctx.ellipse(0, -1, 17, 9 * eyeSquint, side * -0.04, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f5f1ec';
    ctx.beginPath();
    ctx.ellipse(0, 0.5, 14, 6.4 * eyeSquint, side * -0.04, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2d1910';
    ctx.beginPath();
    ctx.arc(0, 0.5, 5.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0a0705';
    ctx.beginPath();
    ctx.arc(0, 0.5, 2.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(1.8, -1.4, 1.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(${Math.round(darker.r * 255)},${Math.round(darker.g * 255)},${Math.round(
      darker.b * 255
    )},0.75)`;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, 1.2, 14, 0.15, Math.PI - 0.15);
    ctx.stroke();

    ctx.restore();
  };
  drawEye(-1);
  drawEye(1);

  // Boca e lábios bem definidos
  const mouthY = h * 0.655;
  ctx.save();
  ctx.translate(w * 0.5, mouthY);

  if (expression === 'intenso') {
    ctx.fillStyle = '#2a0e0c';
    ctx.beginPath();
    ctx.ellipse(0, 2, 26, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#efeae4';
    ctx.fillRect(-18, -6, 36, 6);
    ctx.fillRect(-16, 6, 32, 5);
    ctx.strokeStyle = `#${lipUpper.getHexString()}`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 2, 27, 14, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (expression === 'comemoracao') {
    ctx.fillStyle = `#${lipUpper.getHexString()}`;
    ctx.beginPath();
    ctx.moveTo(-28, -2);
    ctx.quadraticCurveTo(0, -10, 28, -2);
    ctx.quadraticCurveTo(0, 16, -28, -2);
    ctx.fill();
    ctx.fillStyle = '#f5f1ec';
    ctx.beginPath();
    ctx.moveTo(-21, 0);
    ctx.quadraticCurveTo(0, 12, 21, 0);
    ctx.closePath();
    ctx.fill();
  } else {
    const widthScale = expression === 'esforco' ? 0.92 : 1.0;
    ctx.scale(widthScale, 1);

    ctx.fillStyle = `#${lipUpper.getHexString()}`;
    ctx.beginPath();
    ctx.moveTo(-27, 0);
    ctx.quadraticCurveTo(-12, -9, -4, -5);
    ctx.lineTo(0, -3.5);
    ctx.lineTo(4, -5);
    ctx.quadraticCurveTo(12, -9, 27, 0);
    ctx.quadraticCurveTo(0, 4, -27, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = `#${lipLower.getHexString()}`;
    ctx.beginPath();
    ctx.moveTo(-24, 1);
    ctx.quadraticCurveTo(0, 15, 24, 1);
    ctx.quadraticCurveTo(0, 4, -24, 1);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#28100b';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-26, 0.5);
    ctx.quadraticCurveTo(0, 2.5, 26, 0.5);
    ctx.stroke();

    ctx.fillStyle = `rgba(${Math.round(shadowDeep.r * 255)},${Math.round(shadowDeep.g * 255)},${Math.round(
      shadowDeep.b * 255
    )},0.52)`;
    ctx.beginPath();
    ctx.ellipse(0, 13, 16, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  return finalizeTexture(canvas, { crisp: false });
}

/**
 * Textura facial planar limpa para o novo busto (alinhada 1:1 com a malha simetrica frontal):
 * - u = 0..1 cobre x = [-0.080 .. +0.080]
 * - v = 0..1 cobre y = [1.495 .. 1.675] (do queixo ate a linha do cabelo)
 * Olhos em v ~ 0.625 (y = 1.608), boca em v ~ 0.275 (y = 1.544).
 */
export function createBustoFaceTexture(skinHex = '#d8ab8c', expression = 'focado') {
  const w = 512;
  const h = 512;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');

  const skin = new THREE.Color(skinHex);
  const shadow = skin.clone().multiplyScalar(0.76);
  const lipUpper = skin.clone().lerp(new THREE.Color('#8e5342'), 0.62);
  const lipLower = skin.clone().lerp(new THREE.Color('#c27a61'), 0.48);

  ctx.fillStyle = `#${skin.getHexString()}`;
  ctx.fillRect(0, 0, w, h);

  // Sombra sutil nas cavidades oculares (y = (1 - 0.625) * h = 0.375 * h)
  const eyeY = h * 0.375;
  const eyeOffsetX = w * 0.165; // x = +-0.0265m

  const paintSocket = (cx, cy) => {
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 42);
    g.addColorStop(
      0,
      `rgba(${Math.round(shadow.r * 255)},${Math.round(shadow.g * 255)},${Math.round(
        shadow.b * 255
      )},0.36)`
    );
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 44, 24, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  paintSocket(w * 0.5 - eyeOffsetX, eyeY);
  paintSocket(w * 0.5 + eyeOffsetX, eyeY);

  // Olhos estilizados nitidos e proporcionais (iguais a referencia do busto)
  const eyeSquint =
    expression === 'esforco' ? 0.68 :
    expression === 'intenso' ? 1.12 : 1.0;

  const drawEye = (side) => {
    const cx = w * 0.5 + side * (w * 0.175);
    const cy = eyeY;

    ctx.save();
    ctx.translate(cx, cy);

    // Linha dos cilios superior escura e marcante
    ctx.fillStyle = '#1b1411';
    ctx.beginPath();
    ctx.moveTo(-42, 3);
    ctx.quadraticCurveTo(0, -24 * eyeSquint, 42, 1);
    ctx.quadraticCurveTo(0, -5 * eyeSquint, -42, 3);
    ctx.closePath();
    ctx.fill();

    // Esclera branca limpa em formato amendoado
    ctx.fillStyle = '#f8f6f4';
    ctx.beginPath();
    ctx.moveTo(-37, 2);
    ctx.quadraticCurveTo(0, -17 * eyeSquint, 37, 1);
    ctx.quadraticCurveTo(0, 16 * eyeSquint, -37, 2);
    ctx.closePath();
    ctx.fill();

    // Iris castanha escura
    ctx.fillStyle = '#291c16';
    ctx.beginPath();
    ctx.arc(side * -1, 0.5, 14.5 * Math.min(1, eyeSquint + 0.1), 0, Math.PI * 2);
    ctx.fill();

    // Pupila
    ctx.fillStyle = '#0e0907';
    ctx.beginPath();
    ctx.arc(side * -1, 0.5, 7.0, 0, Math.PI * 2);
    ctx.fill();

    // Brilho especular discreto
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(side * -1 + 4.5, -4.5, 3.0, 0, Math.PI * 2);
    ctx.fill();

    // Palpebra superior dobrada
    ctx.strokeStyle = `rgba(${Math.round(shadow.r * 255)},${Math.round(shadow.g * 255)},${Math.round(
      shadow.b * 255
    )},0.65)`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-38, -10);
    ctx.quadraticCurveTo(0, -26, 38, -11);
    ctx.stroke();

    ctx.restore();
  };
  drawEye(-1);
  drawEye(1);

  // Boca estilizada mais larga e expressiva (y = 0.725 * h)
  const mouthY = h * 0.722;
  ctx.save();
  ctx.translate(w * 0.5, mouthY);

  if (expression === 'intenso') {
    ctx.fillStyle = '#2d1210';
    ctx.beginPath();
    ctx.ellipse(0, 2, 58, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f3efea';
    ctx.fillRect(-44, -11, 88, 11);
    ctx.fillRect(-38, 9, 76, 8);
    ctx.strokeStyle = `#${lipUpper.getHexString()}`;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 2, 59, 25, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (expression === 'comemoracao') {
    ctx.fillStyle = `#${lipUpper.getHexString()}`;
    ctx.beginPath();
    ctx.moveTo(-62, -4);
    ctx.quadraticCurveTo(0, -16, 62, -4);
    ctx.quadraticCurveTo(0, 28, -62, -4);
    ctx.fill();
    ctx.fillStyle = '#f8f5f1';
    ctx.beginPath();
    ctx.moveTo(-46, 0);
    ctx.quadraticCurveTo(0, 20, 46, 0);
    ctx.closePath();
    ctx.fill();
  } else {
    const scaleX = expression === 'esforco' ? 0.90 : 1.0;
    ctx.scale(scaleX, 1);

    // Labio superior bem marcado
    ctx.fillStyle = `#${lipUpper.getHexString()}`;
    ctx.beginPath();
    ctx.moveTo(-62, 0);
    ctx.quadraticCurveTo(-24, -14, -7, -7);
    ctx.lineTo(0, -5);
    ctx.lineTo(7, -7);
    ctx.quadraticCurveTo(24, -14, 62, 0);
    ctx.quadraticCurveTo(0, 5, -62, 0);
    ctx.closePath();
    ctx.fill();

    // Labio inferior cheio
    ctx.fillStyle = `#${lipLower.getHexString()}`;
    ctx.beginPath();
    ctx.moveTo(-54, 1);
    ctx.quadraticCurveTo(0, 24, 54, 1);
    ctx.quadraticCurveTo(0, 6, -54, 1);
    ctx.closePath();
    ctx.fill();

    // Linha de contorno labial limpa
    ctx.strokeStyle = '#5a3126';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(-60, 0.5);
    ctx.quadraticCurveTo(0, 3.0, 60, 0.5);
    ctx.stroke();

    // Sombra sutil sob o labio inferior
    ctx.fillStyle = `rgba(${Math.round(shadow.r * 255)},${Math.round(shadow.g * 255)},${Math.round(
      shadow.b * 255
    )},0.45)`;
    ctx.beginPath();
    ctx.ellipse(0, 24, 34, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  return finalizeTexture(canvas, { crisp: false });
}

/**
 * Textura procedural da bola de basquete (couro laranja com gomos e costuras pretas).
 */
export function createBasketballTexture() {
  const w = 256;
  const h = 128;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');

  // Base laranja oficial da bola de basquete (#F65A04)
  ctx.fillStyle = '#F65A04';
  ctx.fillRect(0, 0, w, h);

  // Textura sutil de granulado (pebbles) mantendo fielmente o tom #F65A04
  for (let y = 0; y < h; y += 3) {
    for (let x = 0; x < w; x += 3) {
      const n = ((x * 37 + y * 17) % 11) / 11;
      ctx.fillStyle = n > 0.55 ? 'rgba(255, 168, 92, 0.14)' : 'rgba(150, 44, 0, 0.14)';
      ctx.fillRect(x, y, 2, 2);
    }
  }

  // Costuras pretas (equador + meridianos + curvas laterais)
  ctx.strokeStyle = '#191412';
  ctx.lineWidth = 4;

  // Linha horizontal central (equador)
  ctx.beginPath();
  ctx.moveTo(0, h * 0.5);
  ctx.lineTo(w, h * 0.5);
  ctx.stroke();

  // Linhas verticais (meridianos)
  for (const x of [0, w * 0.5, w]) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  // Curvas tipicas dos gomos laterais
  ctx.beginPath();
  ctx.arc(w * 0.25, h * 0.5, h * 0.36, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w * 0.25, h * 0.5, h * 0.36, Math.PI * 0.55, Math.PI * 1.45);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(w * 0.75, h * 0.5, h * 0.36, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w * 0.75, h * 0.5, h * 0.36, Math.PI * 0.55, Math.PI * 1.45);
  ctx.stroke();

  return finalizeTexture(canvas, { crisp: false, repeat: true });
}
