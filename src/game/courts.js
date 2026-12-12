import * as THREE from 'three';
import { getMascotPathD } from '../data/clubs.js';
import { isChristmasEventActive, isSnowSeasonActive } from './seasonalEvents.js';

export const COURT_BOUNDS = {
  halfLength: 14.0,    // Oficial FIBA/CBB: 28m de comprimento (-14 .. +14)
  halfWidth: 7.5,      // Oficial FIBA/CBB: 15m de largura (-7.5 .. +7.5)
  hoopX: 12.425,       // Centro do aro a 1,575m da linha de fundo (14.0 - 1.575)
  rimY: 3.05,          // Altura oficial do aro (3,05m)
  rimRadius: 0.27,
  keyDepth: 5.80,      // Linha de lance livre a 5,80m da linha de fundo
  keyHalfWidth: 2.45,  // Garrafao oficial com 4,90m de largura
  threePtRadius: 6.75, // Arco oficial de 3 pontos a 6,75m do centro do aro
  cornerThreeZ: 6.60,  // Linha reta de 3 pontos nos cantos (0,90m da lateral)
};

/**
 * Gera textura HD do piso oficial 28m x 15m (madeira envernizada NBU ou asfalto Cyberpunk).
 */
function createCourtFloorTexture(club, mode = 'oficial') {
  const isCyberpunk = mode === 'clandestino';
  const isSuburbio = mode === 'suburbio';
  // Resolucao 1:1 isotropica para 28m x 15m (circulos perfeitamente redondos!)
  const w = 1400;
  const h = 786;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (isSuburbio) {
    // Quadra de cimento bruto de bairro / praca (cinza concreto fosco com juntas de dilatacao e rachaduras sutis)
    ctx.fillStyle = '#8b8e8b';
    ctx.fillRect(0, 0, w, h);

    let seed = 717;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    // Granulacao natural de cimento / concreto
    for (let i = 0; i < 6500; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const v = 122 + Math.floor(rand() * 34);
      ctx.fillStyle = `rgb(${v},${v + 1},${v - 1})`;
      ctx.fillRect(x, y, 3, 3);
    }
    // Juntas de dilatacao sutis das placas de concreto
    ctx.strokeStyle = 'rgba(62, 65, 62, 0.28)';
    ctx.lineWidth = 2;
    for (let gx = 140; gx < w; gx += 140) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (let gy = 131; gy < h; gy += 131) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }
    // Rachaduras finas no cimento ao ar livre
    ctx.strokeStyle = 'rgba(48, 50, 48, 0.42)';
    ctx.lineWidth = 1.6;
    for (let c = 0; c < 12; c++) {
      let cx = rand() * w;
      let cy = rand() * h;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (rand() - 0.5) * 68;
        cy += (rand() - 0.5) * 68;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  } else if (!isCyberpunk) {
    // Piso de madeira envernizada em tabuas
    ctx.fillStyle = '#c88b4b';
    ctx.fillRect(0, 0, w, h);

    let seed = 909;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const plankH = 14;
    for (let y = 0; y < h; y += plankH) {
      let x = -(Math.floor(rand() * 80));
      while (x < w) {
        const pw = 90 + Math.floor(rand() * 75);
        const lum = (rand() - 0.5) * 26;
        const r = Math.min(255, Math.max(0, 204 + lum));
        const g = Math.min(255, Math.max(0, 144 + lum * 0.8));
        const b = Math.min(255, Math.max(0, 78 + lum * 0.5));
        ctx.fillStyle = `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
        ctx.fillRect(x, y, pw, plankH);
        ctx.strokeStyle = 'rgba(90,52,20,0.22)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, pw, plankH);
        x += pw;
      }
    }
  } else {
    // Asfalto urbano noturno rachado
    ctx.fillStyle = '#1b1d26';
    ctx.fillRect(0, 0, w, h);

    let seed = 404;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 4500; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const v = 22 + Math.floor(rand() * 24);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 8})`;
      ctx.fillRect(x, y, 3, 3);
    }
    // Rachaduras sutis no asfalto
    ctx.strokeStyle = 'rgba(8, 9, 14, 0.72)';
    ctx.lineWidth = 2;
    for (let c = 0; c < 14; c++) {
      let cx = rand() * w;
      let cy = rand() * h;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 6; s++) {
        cx += (rand() - 0.5) * 70;
        cy += (rand() - 0.5) * 70;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  }

  // Conversao mundo (-14..+14, -7.5..+7.5) -> canvas (0..w, 0..h)
  const pad = 36;
  const cw = w - pad * 2;
  const ch = h - pad * 2;
  const toX = (wx) => pad + ((wx + COURT_BOUNDS.halfLength) / (COURT_BOUNDS.halfLength * 2)) * cw;
  const toY = (wz) => pad + ((wz + COURT_BOUNDS.halfWidth) / (COURT_BOUNDS.halfWidth * 2)) * ch;
  const sx = cw / (COURT_BOUNDS.halfLength * 2);

  // Bordas externas fora da quadra (no Bairro: cimento puro sem cores de clube!)
  if (!isSuburbio) {
    ctx.fillStyle = isCyberpunk ? '#10121a' : club.primary;
    ctx.fillRect(0, 0, w, pad);
    ctx.fillRect(0, h - pad, w, pad);
    ctx.fillRect(0, 0, pad, h);
    ctx.fillRect(w - pad, 0, pad, h);
  } else {
    ctx.fillStyle = 'rgba(65, 68, 66, 0.22)';
    ctx.fillRect(0, 0, w, pad);
    ctx.fillRect(0, h - pad, w, pad);
    ctx.fillRect(0, 0, pad, h);
    ctx.fillRect(w - pad, 0, pad, h);
  }

  // Garrafoes oficiais (5,80m x 4,90m) — no Bairro apenas cimento levemente mais escuro (sem cor de time!)
  const keyFill = isCyberpunk ? 'rgba(236, 72, 153, 0.24)' : isSuburbio ? 'rgba(72, 76, 74, 0.22)' : club.primary;
  ctx.fillStyle = keyFill;
  const keyW = COURT_BOUNDS.keyDepth * sx;
  const keyH = COURT_BOUNDS.keyHalfWidth * 2 * sx;
  ctx.fillRect(toX(-COURT_BOUNDS.halfLength), toY(-COURT_BOUNDS.keyHalfWidth), keyW, keyH);
  ctx.fillRect(toX(COURT_BOUNDS.halfLength - COURT_BOUNDS.keyDepth), toY(-COURT_BOUNDS.keyHalfWidth), keyW, keyH);

  // Circulo central oficial (R = 1,80m)
  const centerR = 1.80 * sx;
  if (!isSuburbio) {
    ctx.fillStyle = isCyberpunk ? 'rgba(34, 211, 238, 0.20)' : club.primary;
    ctx.beginPath();
    ctx.arc(toX(0), toY(0), centerR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Linhas oficiais da quadra (FIBA / Atletis 28m x 15m)
  const lineCol = isCyberpunk ? '#22d3ee' : isSuburbio ? 'rgba(244, 244, 238, 0.88)' : '#f8fafc';
  ctx.strokeStyle = lineCol;
  ctx.lineWidth = isCyberpunk ? 5 : 4.5;

  // 1) Perimetro (Linhas de fundo e Linhas laterais)
  ctx.strokeRect(pad, pad, cw, ch);

  // 2) Linha central (meio de quadra)
  ctx.beginPath();
  ctx.moveTo(toX(0), pad);
  ctx.lineTo(toX(0), h - pad);
  ctx.stroke();

  // 3) Circulo central (R = 1,80m) + circulo interno de salto (R = 0,60m)
  ctx.beginPath();
  ctx.arc(toX(0), toY(0), centerR, 0, Math.PI * 2);
  ctx.stroke();

  // Mascote vetorial do time da casa no circulo central (NAO aparece na quadra publica de cimento do bairro!)
  if (!isSuburbio) {
    ctx.save();
    ctx.translate(toX(0), toY(0));
    const scale = (centerR * 2.15) / 100;
    ctx.scale(scale, scale);
    ctx.translate(-50, -50);
    const mascotPath = new Path2D(getMascotPathD(club.icon));
    ctx.fillStyle = isCyberpunk ? '#f472b6' : club.secondary;
    ctx.fill(mascotPath, 'evenodd');
    ctx.strokeStyle = isCyberpunk ? '#22d3ee' : club.accent;
    ctx.lineWidth = 2.6;
    ctx.lineJoin = 'round';
    ctx.stroke(mascotPath);
    ctx.restore();
  }

  // Anel interno de salto (Tip-off) sobre o centro
  ctx.beginPath();
  ctx.arc(toX(0), toY(0), 0.55 * sx, 0, Math.PI * 2);
  ctx.strokeStyle = isCyberpunk ? 'rgba(34, 211, 238, 0.55)' : 'rgba(248, 250, 252, 0.45)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.strokeStyle = lineCol;
  ctx.lineWidth = isCyberpunk ? 5 : 4.5;

  // 4) Garrafoes, Linhas/Circulos de Lance Livre (solido fora + tracejado dentro), Area Restrita e 3 Pontos (ambos os lados)
  const ftRadius = 1.80 * sx;
  const threeR = COURT_BOUNDS.threePtRadius;
  const cornerZ = COURT_BOUNDS.cornerThreeZ;
  const arcTheta = Math.asin(cornerZ / threeR);
  const arcDx = threeR * Math.cos(arcTheta);

  for (const side of [-1, 1]) {
    const baseX = side * COURT_BOUNDS.halfLength;
    const ftX = side * (COURT_BOUNDS.halfLength - COURT_BOUNDS.keyDepth);
    const hoopX = side * COURT_BOUNDS.hoopX;
    const inward = -side; // +1 para lado esquerdo, -1 para lado direito

    // Retangulo do garrafao
    const rx = side === -1 ? toX(baseX) : toX(ftX);
    ctx.strokeRect(rx, toY(-COURT_BOUNDS.keyHalfWidth), keyW, keyH);

    // Circulo de lance livre (R = 1,80m): metade externa SOLIDA, metade interna TRACEJADA (igual a referencia!)
    const startSolid = side === -1 ? -Math.PI / 2 : Math.PI / 2;
    const endSolid = side === -1 ? Math.PI / 2 : (Math.PI * 3) / 2;
    ctx.beginPath();
    ctx.arc(toX(ftX), toY(0), ftRadius, startSolid, endSolid);
    ctx.stroke();

    ctx.save();
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(toX(ftX), toY(0), ftRadius, endSolid, endSolid + Math.PI);
    ctx.stroke();
    ctx.restore();

    // Area Restrita oficial (Semicirculo de nao-falta de ataque, R = 1,25m, sem linha tracejada cruzando!)
    const raR = 1.25;
    const raBackX = hoopX - inward * 0.375;
    ctx.beginPath();
    ctx.moveTo(toX(raBackX), toY(-raR));
    ctx.lineTo(toX(hoopX), toY(-raR));
    if (side === -1) {
      ctx.arc(toX(hoopX), toY(0), raR * sx, -Math.PI / 2, Math.PI / 2, false);
    } else {
      ctx.arc(toX(hoopX), toY(0), raR * sx, (Math.PI * 3) / 2, Math.PI / 2, true);
    }
    ctx.lineTo(toX(raBackX), toY(raR));
    ctx.stroke();

    // Marca oficial de reposicao lateral a 8,325m da linha de fundo (em ambas as laterais)
    const hash832X = baseX + inward * 8.325;
    ctx.beginPath();
    ctx.moveTo(toX(hash832X), pad);
    ctx.lineTo(toX(hash832X), pad + 0.55 * sx);
    ctx.moveTo(toX(hash832X), h - pad);
    ctx.lineTo(toX(hash832X), h - pad - 0.55 * sx);
    ctx.stroke();

    // Marcacoes de rebote laterais no garrafao (hash marks oficiais)
    for (const distFromBase of [1.75, 2.60, 3.45, 4.30]) {
      const mx = baseX + inward * distFromBase;
      ctx.beginPath();
      ctx.moveTo(toX(mx), toY(-COURT_BOUNDS.keyHalfWidth));
      ctx.lineTo(toX(mx), toY(-COURT_BOUNDS.keyHalfWidth - 0.16));
      ctx.moveTo(toX(mx), toY(COURT_BOUNDS.keyHalfWidth));
      ctx.lineTo(toX(mx), toY(COURT_BOUNDS.keyHalfWidth + 0.16));
      ctx.stroke();
    }

    // Linha de 3 pontos oficial FIBA: linhas retas nos cantos (0,90m da lateral) + arco continuo de 6,75m!
    const joinX = hoopX + inward * arcDx;
    ctx.beginPath();
    ctx.moveTo(toX(baseX), toY(-cornerZ));
    ctx.lineTo(toX(joinX), toY(-cornerZ));
    if (side === -1) {
      ctx.arc(toX(hoopX), toY(0), threeR * sx, -arcTheta, arcTheta, false);
    } else {
      ctx.arc(toX(hoopX), toY(0), threeR * sx, Math.PI + arcTheta, Math.PI - arcTheta, true);
    }
    ctx.lineTo(toX(baseX), toY(cornerZ));
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Constroi uma cesta 3D completa (poste, tabela de vidro/metal, aro e rede animavel).
 */
function buildHoop(side, club, mode = 'oficial') {
  const isCyberpunk = mode === 'clandestino';
  const isSuburbio = mode === 'suburbio';
  const s = side; // -1 esquerda, +1 direita
  const group = new THREE.Group();

  const postMat = new THREE.MeshStandardMaterial({
    color: isCyberpunk ? '#272a36' : isSuburbio ? '#5b6573' : club.primary,
    flatShading: true,
    roughness: isSuburbio ? 0.72 : 0.6,
    metalness: isSuburbio ? 0.35 : 0.0,
  });

  // Base e poste fora da linha de fundo (alinhados dinamicamente a COURT_BOUNDS)
  const postBaseX = COURT_BOUNDS.halfLength + 0.55;
  const poleX = COURT_BOUNDS.halfLength + 0.35;
  const boardX = COURT_BOUNDS.hoopX + 0.37;
  const armX = (poleX + boardX) * 0.5;

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.75, 0.95), postMat);
  base.position.set(s * postBaseX, 0.375, 0);
  base.castShadow = true;
  group.add(base);

  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.65, 0.24), postMat);
  pole.position.set(s * poleX, 1.825, 0);
  pole.castShadow = true;
  group.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(poleX - boardX) + 0.2, 0.18, 0.18), postMat);
  arm.position.set(s * armX, 3.40, 0);
  arm.castShadow = true;
  group.add(arm);

  // Tabela (vidro translucido no ginasio, madeira pintada no bairro ou metal urbano no cyberpunk)
  const boardMat = isCyberpunk
    ? new THREE.MeshStandardMaterial({ color: '#1e2433', roughness: 0.4, metalness: 0.6 })
    : isSuburbio
    ? new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.78, metalness: 0.05 })
    : new THREE.MeshStandardMaterial({
        color: '#e2f1ff',
        transparent: true,
        opacity: 0.58,
        roughness: 0.15,
        metalness: 0.1,
      });
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.12, 1.82), boardMat);
  board.position.set(s * boardX, 3.45, 0);
  board.castShadow = true;
  group.add(board);

  // Moldura da tabela + quadradinho de mira
  const frameColor = isCyberpunk ? '#22d3ee' : isSuburbio ? '#dc2626' : '#ffffff';
  const frameMat = new THREE.MeshStandardMaterial({
    color: frameColor,
    emissive: isCyberpunk ? '#0891b2' : '#000000',
    emissiveIntensity: isCyberpunk ? 0.65 : 0,
    roughness: 0.4,
  });
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.06, 1.86), frameMat);
  topBar.position.set(s * boardX, 4.01, 0);
  const botBar = topBar.clone();
  botBar.position.y = 2.89;
  const targetBox = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.44, 0.60), frameMat);
  targetBox.position.set(s * (boardX - 0.02), 3.30, 0);
  group.add(topBar, botBar, targetBox);

  // Aro laranja (ou neon)
  const rimMat = new THREE.MeshStandardMaterial({
    color: isCyberpunk ? '#f43f5e' : '#f97316',
    emissive: isCyberpunk ? '#e11d48' : '#000000',
    emissiveIntensity: isCyberpunk ? 0.5 : 0,
    roughness: 0.35,
    metalness: 0.4,
  });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(COURT_BOUNDS.rimRadius, 0.025, 8, 16), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(s * COURT_BOUNDS.hoopX, COURT_BOUNDS.rimY, 0);
  rim.castShadow = true;
  group.add(rim);

  // Rede branca animavel (balanca quando sai cesta!)
  const netMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    wireframe: true,
    transparent: true,
    opacity: 0.85,
  });
  const net = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.16, 0.48, 10, 3, true), netMat);
  net.position.set(s * COURT_BOUNDS.hoopX, COURT_BOUNDS.rimY - 0.24, 0);
  group.add(net);

  return { group, net };
}

/**
 * Cria textura luminosa de painel LED publicitario para a lateral da quadra.
 */
function createLedBoardTexture(club) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 96;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 1024, 0);
  grad.addColorStop(0, '#071024');
  grad.addColorStop(0.25, club.primary);
  grad.addColorStop(0.5, '#0b1838');
  grad.addColorStop(0.75, '#ea580c');
  grad.addColorStop(1, '#071024');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 96);

  // Faixas superior e inferior douradas
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 1024, 6);
  ctx.fillRect(0, 90, 1024, 6);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 38px "Russo One", Impact, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`★ NBU OFICIAL   •   ${club.sigla}   •   PLAYOFFS BRASIL   •   BASQUETE UNIVERSITÁRIO ★`, 512, 50);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Textura procedural de fachada de arranha-ceu Blade Runner (concreto brutalista + grade de janelas acesas).
 */
function createCyberBuildingTexture(seed = 1) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#090d1a';
  ctx.fillRect(0, 0, 256, 512);

  // Nervuras verticais de concreto brutalista
  ctx.fillStyle = '#11182c';
  for (let x = 0; x < 256; x += 32) {
    ctx.fillRect(x, 0, 5, 512);
  }
  ctx.fillStyle = '#0d1324';
  for (let y = 0; y < 512; y += 24) {
    ctx.fillRect(0, y, 256, 4);
  }

  // Janelas iluminadas estilo Blade Runner (ambar quente, ciano frio, magenta sutil)
  const palette = ['#fbbf24', '#f59e0b', '#38bdf8', '#22d3ee', '#e879f9', '#fef3c7'];
  let s = seed * 9301 + 49297;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  for (let row = 1; row < 20; row++) {
    const floorLit = rand() > 0.28;
    for (let col = 0; col < 8; col++) {
      if (!floorLit && rand() > 0.22) continue;
      if (rand() > 0.52) continue;
      const wx = col * 32 + 9;
      const wy = row * 24 + 7;
      ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
      ctx.globalAlpha = 0.35 + rand() * 0.65;
      ctx.fillRect(wx, wy, 17, 10);
    }
  }
  ctx.globalAlpha = 1.0;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Outdoor holografico gigante estilo Blade Runner (ciano / magenta / ambar).
 */
function createHoloBillboardTexture(title, subtitle, accentHex, bgHex) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 512, 256);
  g.addColorStop(0, bgHex);
  g.addColorStop(1, '#09051a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  // Linhas de varredura holografica (scanlines)
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 0; y < 256; y += 6) {
    ctx.fillRect(0, y, 512, 2);
  }

  // Borda neon dupla
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 236);

  // Circulo geometrico cyber ao fundo
  ctx.beginPath();
  ctx.arc(415, 128, 72, 0, Math.PI * 2);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 62px "Segoe UI", Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 34, 104);

  ctx.fillStyle = accentHex;
  ctx.font = '800 28px "Segoe UI", Arial, sans-serif';
  ctx.fillText(subtitle, 36, 176);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Constroi o ambiente 3D completo (Ginasio Universitario NBU ou Arena Clandestina Cyberpunk).
 */
export function buildCourtEnvironment({ club, awayClub = null, mode = 'oficial' }) {
  const isCyberpunk = mode === 'clandestino';
  const isSuburbio = mode === 'suburbio';
  const xmasActive = isChristmasEventActive();
  const snowActive = isSnowSeasonActive();
  const group = new THREE.Group();
  let fanInstancedBody = null;
  let fanInstancedHead = null;
  let fanInstancedHatBrim = null;
  let fanInstancedHatCone = null;
  let fanInstancedHatPom = null;
  let fanInstancedBeard = null;
  const fanMeta = [];
  const hatFans = [];
  const beardFans = [];
  let snowPoints = null;
  let snowPositions = null;
  let snowVelY = null;
  let snowPhase = null;
  const flashMats = [];
  const cyberTraffic = [];
  const cyberSearchlights = [];
  const cyberBeacons = [];
  const cyberFans = [];
  const holoMats = [];
  const underCourtMeshes = [];
  const _dummy = new THREE.Object3D();

  // 1. Piso da quadra + margem de seguranca (verniz brilhante para reflexo real no ginasio)
  const floorTex = createCourtFloorTexture(club, mode);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: isCyberpunk ? 0.72 : isSuburbio ? 0.96 : 0.24,
    metalness: isCyberpunk ? 0.08 : isSuburbio ? 0.0 : 0.12,
  });
  const floorW = COURT_BOUNDS.halfLength * 2 + 1.4;
  const floorD = COURT_BOUNDS.halfWidth * 2 + 1.4;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(floorW, floorD), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Sub-piso ao redor (no modo Cyberpunk: laje do rooftop; no Suburbio: calcadao da praca; no Oficial: ginasio)
  const outerW = isCyberpunk ? 35.6 : isSuburbio ? 110 : 60;
  const outerD = isCyberpunk ? 21.4 : isSuburbio ? 86 : 44;
  const outerFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(outerW, outerD),
    new THREE.MeshStandardMaterial({
      color: isCyberpunk ? '#151926' : isSuburbio ? '#7c7b77' : '#1e2430',
      roughness: isCyberpunk ? 0.88 : 0.92,
      metalness: isCyberpunk ? 0.14 : 0.0,
    })
  );
  outerFloor.rotation.x = -Math.PI / 2;
  outerFloor.position.y = -0.02;
  outerFloor.receiveShadow = true;
  group.add(outerFloor);

  // 2. As duas cestas
  const hoopL = buildHoop(-1, club, mode);
  const hoopR = buildHoop(1, club, mode);
  group.add(hoopL.group, hoopR.group);

  if (isSuburbio) {
    // =========================================================================
    // QUADRA DE BAIRRO / SUBURBIO: Alambrado de praca, rua asfaltada, casas, sobrados, mercearia, postes e arvores!
    // =========================================================================
    const farZ = -COURT_BOUNDS.halfWidth - 1.75; // -9.25
    const sideX = COURT_BOUNDS.halfLength + 2.4; // 16.4
    const fenceW = sideX * 2;
    const fenceD = (COURT_BOUNDS.halfWidth + 1.75) * 2;

    const postMat = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.45, roughness: 0.55 });
    const wireMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      wireframe: true,
      transparent: true,
      opacity: 0.34,
    });
    const concreteMat = new THREE.MeshStandardMaterial({ color: '#9ca3af', flatShading: true, roughness: 0.9 });
    const asphaltMat = new THREE.MeshStandardMaterial({ color: '#2b2d33', roughness: 0.95 });
    const dashMat = new THREE.MeshBasicMaterial({ color: '#facc15' });

    // Mureta baixa + Alambrado classico de praca ao fundo e nas laterais
    const curbBack = new THREE.Mesh(new THREE.BoxGeometry(fenceW, 0.32, 0.24), concreteMat);
    curbBack.position.set(0, 0.16, farZ);
    const wireBack = new THREE.Mesh(new THREE.PlaneGeometry(fenceW, 3.1, 32, 5), wireMat);
    wireBack.position.set(0, 1.85, farZ);
    const railBack = new THREE.Mesh(new THREE.BoxGeometry(fenceW, 0.08, 0.08), postMat);
    railBack.position.set(0, 3.40, farZ);
    group.add(curbBack, wireBack, railBack);

    for (let x = -sideX; x <= sideX; x += 4.1) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.45, 6), postMat);
      p.position.set(x, 1.72, farZ);
      group.add(p);
    }

    for (const s of [-1, 1]) {
      const curbSide = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, fenceD), concreteMat);
      curbSide.position.set(s * sideX, 0.16, 0);
      const wireSide = new THREE.Mesh(new THREE.PlaneGeometry(fenceD, 3.1, 18, 5), wireMat);
      wireSide.rotation.y = Math.PI / 2;
      wireSide.position.set(s * sideX, 1.85, 0);
      group.add(curbSide, wireSide);
    }

    // Bancos de praca de concreto + pequena torcida de bairro assistindo ao jogo!
    const benchMat = new THREE.MeshStandardMaterial({ color: '#a8a29e', flatShading: true, roughness: 0.9 });
    for (const bx of [-10.5, -5.0, 5.0, 10.5]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.55), benchMat);
      seat.position.set(bx, 0.46, farZ + 0.68);
      const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.48), benchMat);
      leg1.position.set(bx - 0.95, 0.22, farZ + 0.68);
      const leg2 = leg1.clone();
      leg2.position.x = bx + 0.95;
      group.add(seat, leg1, leg2);
    }
    // Moradores do bairro assistindo atras do alambrado e nos bancos
    for (let x = -13.5; x <= 13.5; x += 1.65) {
      if (Math.abs(Math.round(x * 7)) % 3 === 0) continue;
      fanMeta.push({
        x,
        baseY: 0.92,
        z: farZ - 0.65,
        phase: x * 1.4,
        colorIdx: Math.abs(Math.round(x * 3)),
      });
    }
    const awayCol = awayClub ? awayClub.primary : '#dc2626';
    const fanColors = [
      new THREE.Color(club.primary),
      new THREE.Color(awayCol),
      new THREE.Color('#f59e0b'),
      new THREE.Color('#e2e8f0'),
      new THREE.Color('#10b981'),
    ];
    const skinTones = [new THREE.Color('#d8ab8c'), new THREE.Color('#b97145'), new THREE.Color('#7d4628')];
    fanInstancedBody = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.40, 0.58, 0.28),
      new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.85 }),
      fanMeta.length
    );
    fanInstancedHead = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.22, 0.24, 0.22),
      new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.8 }),
      fanMeta.length
    );
    fanMeta.forEach((f, idx) => {
      _dummy.position.set(f.x, f.baseY, f.z);
      _dummy.updateMatrix();
      fanInstancedBody.setMatrixAt(idx, _dummy.matrix);
      fanInstancedBody.setColorAt(idx, fanColors[f.colorIdx % fanColors.length]);
      _dummy.position.set(f.x, f.baseY + 0.42, f.z);
      _dummy.updateMatrix();
      fanInstancedHead.setMatrixAt(idx, _dummy.matrix);
      fanInstancedHead.setColorAt(idx, skinTones[idx % skinTones.length]);
    });
    fanInstancedBody.instanceMatrix.needsUpdate = true;
    fanInstancedHead.instanceMatrix.needsUpdate = true;
    group.add(fanInstancedBody, fanInstancedHead);

    // Rua asfaltada de bairro atras da quadra + faixas amarelas tracejadas
    const streetZ = farZ - 4.4;
    const street = new THREE.Mesh(new THREE.PlaneGeometry(110, 5.4), asphaltMat);
    street.rotation.x = -Math.PI / 2;
    street.position.set(0, -0.01, streetZ);
    group.add(street);
    for (let x = -44; x <= 44; x += 4.2) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.14), dashMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(x, 0.0, streetZ);
      group.add(dash);
    }

    // 2 Carros low-poly estacionados junto ao meio-fio
    const buildParkedCar = (cx, cz, bodyColor) => {
      const car = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, flatShading: true, roughness: 0.55 });
      const glassMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.25 });
      const tireMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.9 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.72, 1.52), bodyMat);
      base.position.y = 0.56;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.62, 1.38), glassMat);
      cabin.position.set(-0.1, 1.16, 0);
      car.add(base, cabin);
      for (const wx of [-1.0, 1.0]) {
        for (const wz of [-0.74, 0.74]) {
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 8), tireMat);
          wheel.rotation.x = Math.PI / 2;
          wheel.position.set(wx, 0.28, wz);
          car.add(wheel);
        }
      }
      car.position.set(cx, 0, cz);
      group.add(car);
    };
    buildParkedCar(-12.8, streetZ + 1.55, '#b91c1c');
    buildParkedCar(14.2, streetZ - 1.55, '#2563eb');

    // Casas de bairro, sobrados coloridos e mercearia de esquina com toldo listrado!
    const roofMat = new THREE.MeshStandardMaterial({ color: '#9c4221', flatShading: true, roughness: 0.85 });
    const winLitMat = new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#f59e0b', emissiveIntensity: 0.65 });
    const doorMat = new THREE.MeshStandardMaterial({ color: '#451a03', flatShading: true, roughness: 0.8 });
    const houseColors = ['#d99b52', '#c26246', '#6b90ab', '#76967a', '#dfd5c4', '#c97b63', '#8c99ae'];

    const buildHouse = (hx, hz, w, h, d, colHex, isShop = false, rotY = 0) => {
      const hg = new THREE.Group();
      const wallMat = new THREE.MeshStandardMaterial({ color: colHex, flatShading: true, roughness: 0.88 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      body.position.y = h / 2;
      body.castShadow = true;
      hg.add(body);

      // Telhado de telha colonial (duas aguas ou laje com platibanda)
      if (h < 5.5) {
        const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.74, 1.8, 4), roofMat);
        roof.rotation.y = Math.PI / 4;
        roof.position.y = h + 0.9;
        hg.add(roof);
      } else {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, 0.35, d + 0.25), concreteMat);
        trim.position.y = h + 0.17;
        hg.add(trim);
      }

      // Janelas acesas ao entardecer + porta
      const rows = h >= 5.5 ? 2 : 1;
      for (let r = 0; r < rows; r++) {
        for (const wx of [-w * 0.26, w * 0.26]) {
          const win = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.05, 0.12), winLitMat);
          win.position.set(wx, 1.7 + r * 2.6, d / 2 + 0.04);
          hg.add(win);
        }
      }
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.0, 0.12), doorMat);
      door.position.set(0, 1.0, d / 2 + 0.04);
      hg.add(door);

      // Toldo de mercearia / bar de esquina!
      if (isShop) {
        const awningMat = new THREE.MeshStandardMaterial({ color: '#dc2626', flatShading: true, roughness: 0.7 });
        const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.16, 1.35), awningMat);
        awning.rotation.x = 0.22;
        awning.position.set(0, 2.55, d / 2 + 0.65);
        hg.add(awning);
      }

      hg.position.set(hx, 0, hz);
      hg.rotation.y = rotY;
      group.add(hg);
    };

    const houseSpecs = [
      [-32, -20.5, 6.2, 4.4, 5.2, 0, false],
      [-24, -20.0, 5.8, 6.4, 5.2, 2, false],
      [-16, -20.5, 6.6, 4.2, 5.0, 1, false],
      [-8, -20.0, 6.4, 6.8, 5.4, 4, true],   // Mercearia / Bar do Bairro!
      [0.5, -20.8, 6.0, 4.6, 5.0, 3, false],
      [8.5, -20.0, 6.2, 7.2, 5.4, 5, false],
      [17, -20.6, 6.4, 4.4, 5.2, 0, false],
      [25.5, -20.0, 6.0, 6.2, 5.2, 6, false],
      [34, -20.8, 6.5, 4.5, 5.2, 2, false],
    ];
    for (const [hx, hz, w, h, d, cIdx, isShop] of houseSpecs) {
      buildHouse(hx, hz, w, h, d, houseColors[cIdx % houseColors.length], isShop, 0);
    }
    // Casas laterais (esquerda e direita) para compor a vista na camera Live!
    buildHouse(-24.5, -4.0, 5.8, 5.0, 5.4, houseColors[4], false, Math.PI / 2);
    buildHouse(-25.0, 5.5, 6.2, 6.6, 5.2, houseColors[1], false, Math.PI / 2);
    buildHouse(24.5, -4.0, 5.8, 6.2, 5.4, houseColors[3], false, -Math.PI / 2);
    buildHouse(25.0, 5.5, 6.0, 4.6, 5.2, houseColors[0], false, -Math.PI / 2);

    // Postes de iluminacao publica com luz quente de fim de tarde + Arvores da praca!
    const lampWarmMat = new THREE.MeshStandardMaterial({ color: '#fef3c7', emissive: '#fbbf24', emissiveIntensity: 2.0 });
    for (const lx of [-15.5, -5.2, 5.2, 15.5]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 6.2, 6), postMat);
      pole.position.set(lx, 3.1, farZ - 1.15);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 1.25), postMat);
      arm.position.set(lx, 6.1, farZ - 0.65);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.55), lampWarmMat);
      bulb.position.set(lx, 6.0, farZ - 0.15);
      group.add(pole, arm, bulb);
    }

    const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b4423', flatShading: true, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#2e6f40', flatShading: true, roughness: 0.85 });
    for (const [tx, tz] of [[-19.5, -12.5], [-19.8, 1.5], [19.5, -12.5], [19.8, 1.5], [-3.8, -21.2], [13.2, -21.0]]) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 2.8, 6), trunkMat);
      trunk.position.set(tx, 1.4, tz);
      const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.55, 0), leafMat);
      crown1.position.set(tx, 3.4, tz);
      const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), leafMat);
      crown2.position.set(tx + 0.6, 4.1, tz - 0.3);
      group.add(trunk, crown1, crown2);
    }

    // Disco solar dourado no horizonte (fim de tarde classico de basquete de rua!)
    const sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(6.5, 24),
      new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.82 })
    );
    sunDisc.position.set(-22, 16, -68);
    group.add(sunDisc);
  } else if (!isCyberpunk) {
    // =========================================================================
    // GINASIO UNIVERSITARIO NBU: Placas LED, Bancos/Reservas/Tecnicos, Tuneis e Arquibancada InstancedMesh (60 FPS!)
    // =========================================================================
    const farEdgeZ = -COURT_BOUNDS.halfWidth; // -7.5

    // 1) Placas Publicitarias LED na lateral oposta e nos cantos de fundo
    const ledTex = createLedBoardTexture(club);
    const ledMat = new THREE.MeshStandardMaterial({
      map: ledTex,
      emissiveMap: ledTex,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.42,
      roughness: 0.35,
    });
    const ledBackMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.8 });

    // Placas laterais esquerda e direita da mesa dos mesarios
    for (const bx of [-10.8, 10.8]) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.78, 0.24), [
        ledBackMat, ledBackMat, ledBackMat, ledBackMat, ledMat, ledBackMat,
      ]);
      board.position.set(bx, 0.40, farEdgeZ - 1.25);
      board.castShadow = true;
      group.add(board);
    }
    // Placas publicitarias nas linhas de fundo (atras das cestas, flancos)
    for (const side of [-1, 1]) {
      for (const bz of [-4.6, 4.6]) {
        const endBoard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.78, 4.2), [
          side === -1 ? ledMat : ledBackMat,
          side === 1 ? ledMat : ledBackMat,
          ledBackMat, ledBackMat, ledBackMat, ledBackMat,
        ]);
        endBoard.position.set(side * (COURT_BOUNDS.halfLength + 1.55), 0.40, bz);
        group.add(endBoard);
      }
    }

    // 2) Mesa dos Mesarios (centro) + Bancos de Reservas e Comissao Tecnica (esquerda = casa, direita = visitante)
    const tableMat = new THREE.MeshStandardMaterial({ color: '#111827', flatShading: true, roughness: 0.6 });
    const scorerTable = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.88, 0.72), [
      tableMat, tableMat, tableMat, tableMat, ledMat, tableMat,
    ]);
    scorerTable.position.set(0, 0.44, farEdgeZ - 1.15);
    scorerTable.castShadow = true;
    group.add(scorerTable);

    // 2 mesarios sentados na mesa
    const refMat = new THREE.MeshStandardMaterial({ color: '#334155', flatShading: true });
    const skinBenchMat = new THREE.MeshStandardMaterial({ color: '#c6865c', flatShading: true });
    for (const ox of [-0.75, 0.75]) {
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.24), refMat);
      torso.position.set(ox, 1.02, farEdgeZ - 1.48);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.22, 0.20), skinBenchMat);
      head.position.set(ox, 1.38, farEdgeZ - 1.48);
      group.add(torso, head);
    }

    // Cadeiras dos reservas + jogadores sentados + tecnico em pe de terno
    const chairMat = new THREE.MeshStandardMaterial({ color: '#1e293b', flatShading: true, roughness: 0.7 });
    const suitMat = new THREE.MeshStandardMaterial({ color: '#0f172a', flatShading: true, roughness: 0.8 });
    const awayCol = awayClub ? awayClub.primary : '#dc2626';

    const buildBench = (startX, teamCol, coachX) => {
      const jerseyMat = new THREE.MeshStandardMaterial({ color: teamCol, flatShading: true, roughness: 0.75 });
      for (let i = 0; i < 5; i++) {
        const cx = startX + i * 0.92;
        const cz = farEdgeZ - 1.35;
        // Cadeira dobravel
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.44), chairMat);
        seat.position.set(cx, 0.44, cz);
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.50, 0.08), chairMat);
        back.position.set(cx, 0.70, cz - 0.20);
        group.add(seat, back);

        // 4 reservas sentados + 1 cadeira livre
        if (i < 4) {
          const rTorso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.24), jerseyMat);
          rTorso.position.set(cx, 0.72, cz);
          const rHead = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.22, 0.20), skinBenchMat);
          rHead.position.set(cx, 1.09, cz);
          group.add(rTorso, rHead);
        }
      }
      // Tecnico em pe a beira da quadra (terno escuro)
      const cLegs = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.82, 0.24), suitMat);
      cLegs.position.set(coachX, 0.41, farEdgeZ - 1.15);
      const cTorso = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.58, 0.26), suitMat);
      cTorso.position.set(coachX, 1.11, farEdgeZ - 1.15);
      const cHead = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.23, 0.21), skinBenchMat);
      cHead.position.set(coachX, 1.54, farEdgeZ - 1.15);
      group.add(cLegs, cTorso, cHead);
    };

    buildBench(-6.6, club.primary, -2.5);
    buildBench(3.0, awayCol, 2.5);

    // 2b) Fotografos, Cameras de TV em tripe e Staff do espetaculo atras dos dois garrafoes!
    const camDarkMat = new THREE.MeshStandardMaterial({ color: '#0f172a', flatShading: true, roughness: 0.4, metalness: 0.35 });
    const lensMat = new THREE.MeshStandardMaterial({ color: '#334155', flatShading: true, roughness: 0.25, metalness: 0.6 });
    const staffVestMat = new THREE.MeshStandardMaterial({ color: '#f97316', flatShading: true, roughness: 0.7 });
    const crewShirtMat = new THREE.MeshStandardMaterial({ color: '#1e293b', flatShading: true, roughness: 0.8 });
    const recLightMat = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 1.6 });

    for (const side of [-1, 1]) {
      const baseLineX = side * (COURT_BOUNDS.halfLength + 2.35);
      const faceInward = -side;

      // 2 Fotografos sentados atras de cada garrafao (esquerda e direita do poste) com flash reativo!
      for (const pz of [-2.4, 2.4]) {
        const stool = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.38), chairMat);
        stool.position.set(baseLineX, 0.18, pz);
        const pTorso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.26), crewShirtMat);
        pTorso.position.set(baseLineX, 0.60, pz);
        const pHead = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.22, 0.20), skinBenchMat);
        pHead.position.set(baseLineX, 0.96, pz);
        // Camera DSLR + lente teleobjetiva apontada para a cesta
        const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.15, 0.18), camDarkMat);
        camBody.position.set(baseLineX + faceInward * 0.26, 0.86, pz);
        const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.28, 8), lensMat);
        camLens.rotation.z = Math.PI / 2;
        camLens.position.set(baseLineX + faceInward * 0.44, 0.86, pz);
        const flashMat = new THREE.MeshStandardMaterial({
          color: '#ffffff',
          emissive: '#ffffff',
          emissiveIntensity: 0,
        });
        flashMats.push(flashMat);
        const flashBulb = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.10), flashMat);
        flashBulb.position.set(baseLineX + faceInward * 0.34, 0.97, pz);
        group.add(stool, pTorso, pHead, camBody, camLens, flashBulb);
      }

      // Camera de filmagem de TV em tripe + cinegrafista no flanco superior de cada fundo
      const tvX = side * (COURT_BOUNDS.halfLength + 2.65);
      const tvZ = -4.2;
      const tripodPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.24, 1.25, 6), camDarkMat);
      tripodPost.position.set(tvX + faceInward * 0.32, 0.625, tvZ);
      const tvCam = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.30, 0.26), camDarkMat);
      tvCam.position.set(tvX + faceInward * 0.34, 1.38, tvZ);
      const tvLens = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.26, 8), lensMat);
      tvLens.rotation.z = Math.PI / 2;
      tvLens.position.set(tvX + faceInward * 0.68, 1.38, tvZ);
      const recDot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), recLightMat);
      recDot.position.set(tvX + faceInward * 0.62, 1.54, tvZ);
      const opLegs = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.80, 0.24), suitMat);
      opLegs.position.set(tvX - faceInward * 0.22, 0.40, tvZ);
      const opTorso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.56, 0.26), crewShirtMat);
      opTorso.position.set(tvX - faceInward * 0.22, 1.08, tvZ);
      const opHead = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.22, 0.20), skinBenchMat);
      opHead.position.set(tvX - faceInward * 0.22, 1.50, tvZ);
      group.add(tripodPost, tvCam, tvLens, recDot, opLegs, opTorso, opHead);

      // Staff / seguranca / repositor de quadra de colete laranja no flanco inferior
      const stX = side * (COURT_BOUNDS.halfLength + 2.55);
      const stZ = 4.6;
      const stLegs = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.78, 0.24), suitMat);
      stLegs.position.set(stX, 0.39, stZ);
      const stTorso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.54, 0.26), staffVestMat);
      stTorso.position.set(stX, 1.05, stZ);
      const stHead = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.22, 0.20), skinBenchMat);
      stHead.position.set(stX, 1.46, stZ);
      group.add(stLegs, stTorso, stHead);
    }

    // 3) Arquibancadas em 5 degraus + 2 Tuneis de Vestiario (saidas recortadas nas pontas!)
    const bleacherMat = new THREE.MeshStandardMaterial({ color: '#242c3d', flatShading: true, roughness: 0.85 });
    const railMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.5, metalness: 0.4 });
    const tunnelDarkMat = new THREE.MeshStandardMaterial({ color: '#050811', roughness: 1.0 });
    const tunnelGlowMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#f59e0b',
      emissiveIntensity: 0.85,
    });

    // Mureta baixa separando bancos da arquibancada
    const lowWall = new THREE.Mesh(new THREE.BoxGeometry(COURT_BOUNDS.halfLength * 2 + 6, 0.95, 0.26), bleacherMat);
    lowWall.position.set(0, 0.47, farEdgeZ - 2.25);
    group.add(lowWall);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(COURT_BOUNDS.halfLength * 2 + 6, 0.06, 0.06), railMat);
    rail.position.set(0, 1.02, farEdgeZ - 2.25);
    group.add(rail);

    const tunnelXs = [-10.5, 10.5];
    for (let row = 0; row < 5; row++) {
      const zRow = farEdgeZ - 2.95 - row * 1.12;
      const stepY = 0.55 + row * 0.68;
      const step = new THREE.Mesh(new THREE.BoxGeometry(COURT_BOUNDS.halfLength * 2 + 6, 0.68, 1.08), bleacherMat);
      step.position.set(0, stepY, zRow);
      step.receiveShadow = true;
      group.add(step);

      // Coletar posicoes dos torcedores (deixando o vao livre sobre os 2 tuneis!)
      for (let x = -(COURT_BOUNDS.halfLength + 1.6); x <= COURT_BOUNDS.halfLength + 1.6; x += 0.92) {
        if (row < 3 && tunnelXs.some((tx) => Math.abs(x - tx) < 1.55)) continue;
        if ((Math.abs(Math.round(x * 10 + row * 7)) % 5) === 0) continue;
        fanMeta.push({
          x,
          baseY: stepY + 0.64,
          z: zRow,
          phase: x * 1.7 + row * 2.3,
          colorIdx: Math.abs(Math.round(x * 3 + row * 2)),
          faceX: 0,
          faceZ: 1,
        });
      }
    }

    // 3b) Arquibancadas de FUNDO atras das duas cestas (mais afastadas para dar espaco a tabela, fotografos e staff!)
    for (const side of [-1, 1]) {
      const endStart = side * (COURT_BOUNDS.halfLength + 4.5);
      // Mureta baixa de protecao no fundo
      const endWallLow = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.95, COURT_BOUNDS.halfWidth * 2 + 2.4), bleacherMat);
      endWallLow.position.set(endStart - side * 0.55, 0.47, 0);
      group.add(endWallLow);

      for (let row = 0; row < 4; row++) {
        const xRow = endStart + side * row * 1.12;
        const stepY = 0.55 + row * 0.68;
        const step = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.68, COURT_BOUNDS.halfWidth * 2 + 2.4), bleacherMat);
        step.position.set(xRow, stepY, 0);
        step.receiveShadow = true;
        group.add(step);

        for (let z = -(COURT_BOUNDS.halfWidth + 0.4); z <= COURT_BOUNDS.halfWidth + 0.4; z += 1.05) {
          if ((Math.abs(Math.round(z * 10 + row * 5 + side * 3)) % 4) === 0) continue;
          fanMeta.push({
            x: xRow,
            baseY: stepY + 0.64,
            z,
            phase: z * 1.6 + row * 2.1 + side,
            colorIdx: Math.abs(Math.round(z * 3 + row * 2 + (side > 0 ? 2 : 0))),
            faceX: -side,
            faceZ: 0,
          });
        }
      }

      // Parede lateral de fechamento atras de cada arquibancada de fundo
      const endBackWall = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 15, 30),
        new THREE.MeshStandardMaterial({ color: '#131926', roughness: 0.9 })
      );
      endBackWall.position.set(endStart + side * 4.5, 7.5, -2.5);
      group.add(endBackWall);
    }

    // 2 Portais de Tunel de Vestiario (esquerda e direita)
    for (const tx of tunnelXs) {
      const tunnelOpening = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.35, 1.8), tunnelDarkMat);
      tunnelOpening.position.set(tx, 1.65, farEdgeZ - 3.6);
      const tunnelHeader = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.24, 0.35), tunnelGlowMat);
      tunnelHeader.position.set(tx, 2.88, farEdgeZ - 2.68);
      group.add(tunnelOpening, tunnelHeader);
    }

    // 4) Torcida animada em InstancedMesh (0 perda de FPS; no Evento Natalino usa verde/vermelho/branco + gorros e barbas!)
    const fanColors = xmasActive
      ? [
          new THREE.Color('#dc2626'),
          new THREE.Color('#15803d'),
          new THREE.Color('#f8fafc'),
          new THREE.Color('#b91c1c'),
          new THREE.Color('#16a34a'),
        ]
      : [
          new THREE.Color(club.primary),
          new THREE.Color(club.secondary),
          new THREE.Color(awayCol),
          new THREE.Color('#f59e0b'),
          new THREE.Color('#e2e8f0'),
        ];
    const skinTones = [new THREE.Color('#d8ab8c'), new THREE.Color('#b97145'), new THREE.Color('#7d4628')];

    fanInstancedBody = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.40, 0.56, 0.28),
      new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.85 }),
      fanMeta.length
    );
    fanInstancedHead = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.22, 0.24, 0.22),
      new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.8 }),
      fanMeta.length
    );
    fanMeta.forEach((f, idx) => {
      _dummy.rotation.set(0, 0, 0);
      _dummy.position.set(f.x, f.baseY, f.z);
      _dummy.updateMatrix();
      fanInstancedBody.setMatrixAt(idx, _dummy.matrix);
      fanInstancedBody.setColorAt(idx, fanColors[f.colorIdx % fanColors.length]);

      _dummy.position.set(f.x, f.baseY + 0.42, f.z);
      _dummy.updateMatrix();
      fanInstancedHead.setMatrixAt(idx, _dummy.matrix);
      fanInstancedHead.setColorAt(idx, skinTones[idx % skinTones.length]);

      if (xmasActive) {
        // Alguns aleatorios usam so gorro, outros so barba de Papai Noel, e outros as duas coisas!
        const roll = Math.random();
        if (roll < 0.44) hatFans.push(f);
        if (roll >= 0.22 && roll < 0.60) beardFans.push(f);
      }
    });
    fanInstancedBody.instanceMatrix.needsUpdate = true;
    fanInstancedHead.instanceMatrix.needsUpdate = true;
    group.add(fanInstancedBody, fanInstancedHead);

    if (xmasActive && hatFans.length > 0) {
      const whiteFluffMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', flatShading: true, roughness: 0.92 });
      const santaRedMat = new THREE.MeshStandardMaterial({ color: '#dc2626', flatShading: true, roughness: 0.78 });
      fanInstancedHatBrim = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.145, 0.15, 0.055, 8), whiteFluffMat, hatFans.length);
      fanInstancedHatCone = new THREE.InstancedMesh(new THREE.ConeGeometry(0.13, 0.28, 7), santaRedMat, hatFans.length);
      fanInstancedHatPom = new THREE.InstancedMesh(new THREE.SphereGeometry(0.048, 6, 5), whiteFluffMat, hatFans.length);
      hatFans.forEach((f, idx) => {
        _dummy.rotation.set(0, 0, 0);
        _dummy.position.set(f.x, f.baseY + 0.55, f.z);
        _dummy.updateMatrix();
        fanInstancedHatBrim.setMatrixAt(idx, _dummy.matrix);

        _dummy.rotation.set(-0.18, 0, 0.14);
        _dummy.position.set(f.x + 0.02, f.baseY + 0.70, f.z - 0.02);
        _dummy.updateMatrix();
        fanInstancedHatCone.setMatrixAt(idx, _dummy.matrix);

        _dummy.rotation.set(0, 0, 0);
        _dummy.position.set(f.x + 0.05, f.baseY + 0.84, f.z - 0.05);
        _dummy.updateMatrix();
        fanInstancedHatPom.setMatrixAt(idx, _dummy.matrix);
      });
      fanInstancedHatBrim.instanceMatrix.needsUpdate = true;
      fanInstancedHatCone.instanceMatrix.needsUpdate = true;
      fanInstancedHatPom.instanceMatrix.needsUpdate = true;
      group.add(fanInstancedHatBrim, fanInstancedHatCone, fanInstancedHatPom);
    }

    if (xmasActive && beardFans.length > 0) {
      const beardMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', flatShading: true, roughness: 0.94 });
      fanInstancedBeard = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.21, 0.11), beardMat, beardFans.length);
      beardFans.forEach((f, idx) => {
        const yaw = Math.atan2(f.faceX || 0, f.faceZ || 1);
        _dummy.rotation.set(0, yaw, 0);
        _dummy.position.set(f.x + (f.faceX || 0) * 0.125, f.baseY + 0.31, f.z + (f.faceZ || 1) * 0.125);
        _dummy.updateMatrix();
        fanInstancedBeard.setMatrixAt(idx, _dummy.matrix);
      });
      fanInstancedBeard.instanceMatrix.needsUpdate = true;
      group.add(fanInstancedBeard);
    }

    // 5) Parede de fundo do ginasio + barras de refletores luminosos no teto
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(48, 16, 0.6),
      new THREE.MeshStandardMaterial({ color: '#131926', roughness: 0.9 })
    );
    wall.position.set(0, 8, farEdgeZ - 8.6);
    group.add(wall);

    const lightBarMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#dbeafe',
      emissiveIntensity: 1.6,
    });
    for (const lx of [-10, 0, 10]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 0.35), lightBarMat);
      bar.position.set(lx, 10.6, farEdgeZ - 7.8);
      group.add(bar);
    }
  } else {
    // =========================================================================
    // ROOFTOP CYBERPUNK + CIDADE DISTÓPICA ESTILO BLADE RUNNER AO FUNDO!
    // =========================================================================
    const roofW = 35.6;
    const roofD = 21.4;
    const concreteMat = new THREE.MeshStandardMaterial({ color: '#1b2030', flatShading: true, roughness: 0.9 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#1e293b', flatShading: true, metalness: 0.55, roughness: 0.45 });
    const hazardMat = new THREE.MeshStandardMaterial({ color: '#eab308', emissive: '#ca8a04', emissiveIntensity: 0.25, roughness: 0.6 });
    const cyanNeonMat = new THREE.MeshStandardMaterial({ color: '#22d3ee', emissive: '#22d3ee', emissiveIntensity: 1.8 });
    const pinkNeonMat = new THREE.MeshStandardMaterial({ color: '#ec4899', emissive: '#ec4899', emissiveIntensity: 1.8 });
    const amberNeonMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#f59e0b', emissiveIntensity: 1.7 });

    // 1) Corpo do arranha-ceu sob o rooftop (queda vertical visivel para o abismo da cidade!)
    const towerBody = new THREE.Mesh(new THREE.BoxGeometry(roofW, 24, roofD), concreteMat);
    towerBody.position.set(0, -12.04, 0);
    group.add(towerBody);
    underCourtMeshes.push(towerBody);

    // Mureta/parapeito de concreto ao redor da borda do rooftop (fundo + laterais)
    const parapetH = 0.85;
    const backParapet = new THREE.Mesh(new THREE.BoxGeometry(roofW + 0.5, parapetH, 0.55), concreteMat);
    backParapet.position.set(0, parapetH / 2, -roofD / 2);
    const leftParapet = new THREE.Mesh(new THREE.BoxGeometry(0.55, parapetH, roofD), concreteMat);
    leftParapet.position.set(-roofW / 2, parapetH / 2, 0);
    const rightParapet = new THREE.Mesh(new THREE.BoxGeometry(0.55, parapetH, roofD), concreteMat);
    rightParapet.position.set(roofW / 2, parapetH / 2, 0);
    group.add(backParapet, leftParapet, rightParapet);

    // Faixa neon e friso industrial correndo no topo do parapeito do rooftop
    const backNeonRail = new THREE.Mesh(new THREE.BoxGeometry(roofW, 0.09, 0.12), cyanNeonMat);
    backNeonRail.position.set(0, parapetH + 0.05, -roofD / 2 + 0.22);
    const leftNeonRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, roofD), pinkNeonMat);
    leftNeonRail.position.set(-roofW / 2 + 0.22, parapetH + 0.05, 0);
    const rightNeonRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, roofD), pinkNeonMat);
    rightNeonRail.position.set(roofW / 2 - 0.22, parapetH + 0.05, 0);
    group.add(backNeonRail, leftNeonRail, rightNeonRail);

    // Alambrado de seguranca alto na borda traseira do rooftop (impede a bola de cair no abismo!)
    const fenceZ = -roofD / 2 + 0.05;
    const fenceMat = new THREE.MeshStandardMaterial({
      color: '#64748b',
      wireframe: true,
      transparent: true,
      opacity: 0.34,
    });
    const backFence = new THREE.Mesh(new THREE.PlaneGeometry(roofW - 0.6, 3.2, 34, 5), fenceMat);
    backFence.position.set(0, parapetH + 1.6, fenceZ);
    group.add(backFence);

    for (let x = -roofW / 2; x <= roofW / 2; x += 4.45) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 3.3, 6), darkMetalMat);
      p.position.set(x, parapetH + 1.65, fenceZ);
      group.add(p);
    }

    // 4 Torres de refletores industriais nos cantos do rooftop (iluminando a quadra a noite!)
    const lampMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#a5f3fc', emissiveIntensity: 2.2 });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const px = sx * (roofW / 2 - 0.55);
        const pz = sz * (roofD / 2 - 0.55);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.14, 7.6, 6), darkMetalMat);
        pole.position.set(px, 3.8, pz);
        const head = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.36, 0.45), darkMetalMat);
        head.position.set(px - sx * 0.35, 7.55, pz - sz * 0.25);
        head.lookAt(0, 0, 0);
        const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.20, 0.10), lampMat);
        bulb.position.set(px - sx * 0.45, 7.45, pz - sz * 0.35);
        bulb.lookAt(0, 0, 0);
        group.add(pole, head, bulb);
      }
    }

    // Equipamentos industriais do rooftop (unidades HVAC com ventiladores girando, dutos e antena de comunicacao)
    for (const hx of [-13.5, -9.8, 11.4]) {
      const hvac = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.15, 1.35), darkMetalMat);
      hvac.position.set(hx, 0.58, -roofD / 2 + 1.15);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.12, 1.38), hazardMat);
      stripe.position.set(hx, 0.16, -roofD / 2 + 1.15);
      const fanBlade = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.16), concreteMat);
      fanBlade.position.set(hx, 1.20, -roofD / 2 + 1.15);
      cyberFans.push(fanBlade);
      group.add(hvac, stripe, fanBlade);
    }

    // Antena de comunicacao no canto esquerdo traseiro com luz vermelha de aviacao piscando
    const antX = -roofW / 2 + 1.1;
    const antZ = -roofD / 2 + 1.0;
    const antMast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.12, 9.5, 6), darkMetalMat);
    antMast.position.set(antX, 4.75, antZ);
    const beaconMat0 = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 2.5 });
    cyberBeacons.push(beaconMat0);
    const antBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), beaconMat0);
    antBeacon.position.set(antX, 9.6, antZ);
    group.add(antMast, antBeacon);

    // 2) Brilho atmosferico de smog / neblina neon subindo do abismo da cidade abaixo do rooftop!
    const smogPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 90),
      new THREE.MeshBasicMaterial({
        color: '#2d1248',
        transparent: true,
        opacity: 0.55,
      })
    );
    smogPlane.rotation.x = -Math.PI / 2;
    smogPlane.position.set(0, -14.5, -32);
    group.add(smogPlane);
    underCourtMeshes.push(smogPlane);

    // 3) MEGAESTRUTURAS & ARRANHA-CEUS BLADE RUNNER (fundo + flancos esquerdo e direito!)
    const winTex1 = createCyberBuildingTexture(1);
    const winTex2 = createCyberBuildingTexture(2);
    const bldgMat1 = new THREE.MeshStandardMaterial({
      color: '#11182c',
      map: winTex1,
      emissiveMap: winTex1,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.72,
      roughness: 0.75,
    });
    const bldgMat2 = new THREE.MeshStandardMaterial({
      color: '#14152a',
      map: winTex2,
      emissiveMap: winTex2,
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 0.68,
      roughness: 0.78,
    });
    const neonMats = [cyanNeonMat, pinkNeonMat, amberNeonMat];

    // Camada 1 (Proximos e Medios ao fundo) + Camada 2 (Torres gigantes distantes)
    const skylineSpecs = [
      // Fundo medio (z = -22 a -38)
      [-46, 38, 7.5, -28], [-37, 46, 6.8, -24], [-28, 34, 6.2, -23], [-19, 52, 7.2, -27],
      [-10, 40, 6.0, -24], [0, 32, 6.6, -26], [10, 48, 6.8, -24], [20, 42, 6.2, -25],
      [29, 56, 7.6, -28], [39, 36, 6.4, -24], [48, 44, 7.2, -30],
      // Fundo profundo (z = -46 a -70)
      [-54, 64, 11, -54], [-34, 72, 10, -50], [-14, 66, 9.5, -56], [16, 74, 10.5, -52],
      [36, 68, 10, -48], [56, 62, 11, -58],
      // Flancos laterais (esquerda e direita do rooftop para visao diagonal da camera Live!)
      [-30, 42, 7.0, -8], [-34, 50, 8.0, 6], [-28, 36, 6.5, 18],
      [30, 44, 7.0, -8], [34, 52, 8.0, 6], [28, 38, 6.5, 18],
    ];

    skylineSpecs.forEach(([bx, bh, bw, bz], idx) => {
      const mat = idx % 2 === 0 ? bldgMat1 : bldgMat2;
      const bldg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bw * 0.85), mat);
      // Base enterrada em y = -22 para parecer que estamos no alto de um arranha-ceu!
      bldg.position.set(bx, -22 + bh / 2, bz);
      group.add(bldg);

      // Faixa neon vertical ou coroa luminosa no topo
      const nMat = neonMats[idx % neonMats.length];
      if (idx % 2 === 0) {
        const vStrip = new THREE.Mesh(new THREE.BoxGeometry(0.24, bh * 0.58, 0.24), nMat);
        vStrip.position.set(bx + bw * 0.42, -22 + bh * 0.68, bz + bw * 0.44);
        group.add(vStrip);
      } else {
        const crown = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.2, 0.28, bw * 0.87), nMat);
        crown.position.set(bx, -22 + bh - 0.4, bz);
        group.add(crown);
      }

      // Farol vermelho de aviacao no topo das torres mais altas
      if (bh >= 44) {
        const bMat = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 2.2 });
        cyberBeacons.push(bMat);
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 6), bMat);
        dot.position.set(bx, -22 + bh + 0.5, bz);
        group.add(dot);
      }
    });

    // 4) PIRAMIDE / ZIGURATE TYRELL GIGANTE NO HORIZONTE CENTRAL (assinatura visual Blade Runner!)
    const pyrBaseY = -22;
    const pyrZ = -68;
    const pyrMat = new THREE.MeshStandardMaterial({
      color: '#0e1022',
      map: winTex2,
      emissiveMap: winTex2,
      emissive: new THREE.Color('#f59e0b'),
      emissiveIntensity: 0.45,
      roughness: 0.8,
    });
    const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(16, 24, 24, 4), pyrMat);
    tier1.rotation.y = Math.PI / 4;
    tier1.position.set(0, pyrBaseY + 12, pyrZ);
    const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(9, 15.5, 22, 4), pyrMat);
    tier2.rotation.y = Math.PI / 4;
    tier2.position.set(0, pyrBaseY + 35, pyrZ);
    const tier3 = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 8.5, 16, 4), pyrMat);
    tier3.rotation.y = Math.PI / 4;
    tier3.position.set(0, pyrBaseY + 54, pyrZ);
    const pyrRing = new THREE.Mesh(new THREE.BoxGeometry(19, 0.45, 19), amberNeonMat);
    pyrRing.position.set(0, pyrBaseY + 24.2, pyrZ);
    const pyrRingTop = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.40, 10.5), cyanNeonMat);
    pyrRingTop.position.set(0, pyrBaseY + 46.2, pyrZ);
    group.add(tier1, tier2, tier3, pyrRing, pyrRingTop);

    // 5) OUTDOORS HOLOGRAFICOS GIGANTES NAS TORRES PROXIMAS
    const holoDefs = [
      { title: 'NBU // 2099', sub: 'ROOFTOP LEAGUE', accent: '#22d3ee', bg: '#0b1e3b', x: -19, y: 12.5, z: -22.5, w: 9.5, h: 4.8 },
      { title: 'NEO-DUNK', sub: 'SECTOR 09 • LIVE', accent: '#ec4899', bg: '#2e0b2e', x: 10, y: 14.5, z: -20.2, w: 9.0, h: 4.5 },
      { title: 'OFF-WORLD', sub: 'CYBER ARENA', accent: '#f59e0b', bg: '#2a1608', x: 29, y: 17.5, z: -23.5, w: 10.0, h: 5.0 },
    ];
    for (const hd of holoDefs) {
      const hTex = createHoloBillboardTexture(hd.title, hd.sub, hd.accent, hd.bg);
      const hMat = new THREE.MeshBasicMaterial({
        map: hTex,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
      });
      holoMats.push(hMat);
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(hd.w, hd.h), hMat);
      screen.position.set(hd.x, hd.y, hd.z);
      group.add(screen);
    }

    // 6) HOLOFOTES ROTATIVOS NO CEU (Searchlights classicos de Blade Runner!)
    const beamGeo = new THREE.ConeGeometry(4.2, 48, 12, 1, true);
    beamGeo.translate(0, 24, 0);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    for (const [sx, sz, phase] of [[-18, -32, 0], [20, -36, 2.4]]) {
      const pivot = new THREE.Group();
      pivot.position.set(sx, -4, sz);
      const beam = new THREE.Mesh(beamGeo, beamMat);
      pivot.add(beam);
      group.add(pivot);
      cyberSearchlights.push({ pivot, phase });
    }

    // 7) TRAFEGO DE CARROS VOADORES (SPINNERS) CRUZANDO ENTRE OS ARRANHA-CEUS!
    const spinnerGeo = new THREE.BoxGeometry(1.5, 0.22, 0.32);
    const redCarMat = new THREE.MeshBasicMaterial({ color: '#ff2a55' });
    const cyanCarMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
    const amberCarMat = new THREE.MeshBasicMaterial({ color: '#fbbf24' });
    for (let i = 0; i < 18; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const laneZ = -17.5 - (i % 5) * 6.5;
      const altY = -3.0 + (i % 6) * 3.8;
      const mat = dir > 0 ? (i % 4 === 0 ? amberCarMat : cyanCarMat) : redCarMat;
      const car = new THREE.Mesh(spinnerGeo, mat);
      const startX = -58 + (i * 11.7) % 116;
      car.position.set(startX, altY, laneZ);
      group.add(car);
      cyberTraffic.push({
        mesh: car,
        dir,
        speed: 9 + (i % 5) * 3.6,
        limit: 62,
      });
    }
  }

  // =========================================================================
  // TEMPORADA DE NEVE (NOVEMBRO A FEVEREIRO) NAS QUADRAS DE BAIRRO E CYBERPUNK!
  // =========================================================================
  if ((isSuburbio || isCyberpunk) && snowActive) {
    const snowMat = new THREE.MeshStandardMaterial({
      color: isCyberpunk ? '#dbeafe' : '#f1f5f9',
      roughness: 0.92,
      metalness: 0.02,
      flatShading: true,
    });
    const driftGeo = new THREE.IcosahedronGeometry(1, 1);

    const addSnowDrift = (x, z, rx, ry, rz, rotY = 0) => {
      const m = new THREE.Mesh(driftGeo, snowMat);
      m.scale.set(rx, ry, rz);
      m.position.set(x, ry * 0.28, z);
      m.rotation.y = rotY;
      m.receiveShadow = true;
      group.add(m);
    };

    // Neve acumulada nas 4 esquinas externas da quadra
    const cX = COURT_BOUNDS.halfLength + 0.65;
    const cZ = COURT_BOUNDS.halfWidth + 0.65;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addSnowDrift(sx * cX, sz * cZ, 1.35, 0.26, 1.05, sx * sz * 0.4);
        addSnowDrift(sx * (cX - 0.9), sz * (cZ + 0.35), 0.95, 0.18, 0.72, 0.9);
        addSnowDrift(sx * (cX + 0.45), sz * (cZ - 0.85), 0.82, 0.19, 0.95, 1.6);
      }
    }

    // Neve acumulada atras das duas cestas e ao redor das bases dos postes
    for (const side of [-1, 1]) {
      const bx = side * (COURT_BOUNDS.halfLength + 1.55);
      addSnowDrift(bx, 0, 1.15, 0.28, 1.85, 0.2);
      addSnowDrift(bx + side * 0.45, -2.3, 1.05, 0.22, 1.35, 0.7);
      addSnowDrift(bx + side * 0.45, 2.3, 1.05, 0.22, 1.35, -0.7);
      addSnowDrift(bx - side * 0.25, -4.6, 0.88, 0.16, 1.15, 0.4);
      addSnowDrift(bx - side * 0.25, 4.6, 0.88, 0.16, 1.15, -0.4);
    }

    // Flocos de neve caindo suavemente (THREE.Points super leve!)
    const flakeCanvas = document.createElement('canvas');
    flakeCanvas.width = 32;
    flakeCanvas.height = 32;
    const fctx = flakeCanvas.getContext('2d');
    const grad = fctx.createRadialGradient(16, 16, 2, 16, 16, 15);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.55, 'rgba(241,245,249,0.82)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    fctx.fillStyle = grad;
    fctx.fillRect(0, 0, 32, 32);
    const flakeTex = new THREE.CanvasTexture(flakeCanvas);

    const snowCount = 520;
    snowPositions = new Float32Array(snowCount * 3);
    snowVelY = new Float32Array(snowCount);
    snowPhase = new Float32Array(snowCount);
    for (let i = 0; i < snowCount; i++) {
      snowPositions[i * 3] = (Math.random() - 0.5) * 44;
      snowPositions[i * 3 + 1] = 0.4 + Math.random() * 15.5;
      snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 30;
      snowVelY[i] = 1.05 + Math.random() * 1.15;
      snowPhase[i] = Math.random() * Math.PI * 2;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
    const snowPointsMat = new THREE.PointsMaterial({
      map: flakeTex,
      color: isCyberpunk ? '#e0f2fe' : '#ffffff',
      size: 0.12,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    snowPoints = new THREE.Points(snowGeo, snowPointsMat);
    snowPoints.renderOrder = 5;
    group.add(snowPoints);
  }

  let netSwishL = 0;
  let netSwishR = 0;

  return {
    group,
    floor,
    outerFloor,
    underCourtMeshes,
    triggerSwish(side) {
      if (side < 0) netSwishL = 1.0;
      else netSwishR = 1.0;
    },
    update(dt, time, hype = 0) {
      // Animar torcida em InstancedMesh (super leve, 0 queda de performance!)
      if (fanInstancedBody && fanInstancedHead && fanMeta.length > 0) {
        const amp = 0.06 + hype * 0.22;
        const freq = 4.2 + hype * 5.2;
        for (let i = 0; i < fanMeta.length; i++) {
          const f = fanMeta[i];
          const hop = Math.abs(Math.sin(time * freq + f.phase)) * amp;
          _dummy.rotation.set(0, 0, 0);
          _dummy.position.set(f.x, f.baseY + hop, f.z);
          _dummy.updateMatrix();
          fanInstancedBody.setMatrixAt(i, _dummy.matrix);
          _dummy.position.set(f.x, f.baseY + 0.42 + hop, f.z);
          _dummy.updateMatrix();
          fanInstancedHead.setMatrixAt(i, _dummy.matrix);
        }
        fanInstancedBody.instanceMatrix.needsUpdate = true;
        fanInstancedHead.instanceMatrix.needsUpdate = true;

        if (fanInstancedHatBrim && fanInstancedHatCone && fanInstancedHatPom && hatFans.length > 0) {
          for (let i = 0; i < hatFans.length; i++) {
            const f = hatFans[i];
            const hop = Math.abs(Math.sin(time * freq + f.phase)) * amp;
            _dummy.rotation.set(0, 0, 0);
            _dummy.position.set(f.x, f.baseY + 0.55 + hop, f.z);
            _dummy.updateMatrix();
            fanInstancedHatBrim.setMatrixAt(i, _dummy.matrix);

            _dummy.rotation.set(-0.18, 0, 0.14);
            _dummy.position.set(f.x + 0.02, f.baseY + 0.70 + hop, f.z - 0.02);
            _dummy.updateMatrix();
            fanInstancedHatCone.setMatrixAt(i, _dummy.matrix);

            _dummy.rotation.set(0, 0, 0);
            _dummy.position.set(f.x + 0.05, f.baseY + 0.84 + hop, f.z - 0.05);
            _dummy.updateMatrix();
            fanInstancedHatPom.setMatrixAt(i, _dummy.matrix);
          }
          fanInstancedHatBrim.instanceMatrix.needsUpdate = true;
          fanInstancedHatCone.instanceMatrix.needsUpdate = true;
          fanInstancedHatPom.instanceMatrix.needsUpdate = true;
        }

        if (fanInstancedBeard && beardFans.length > 0) {
          for (let i = 0; i < beardFans.length; i++) {
            const f = beardFans[i];
            const hop = Math.abs(Math.sin(time * freq + f.phase)) * amp;
            const yaw = Math.atan2(f.faceX || 0, f.faceZ || 1);
            _dummy.rotation.set(0, yaw, 0);
            _dummy.position.set(f.x + (f.faceX || 0) * 0.125, f.baseY + 0.31 + hop, f.z + (f.faceZ || 1) * 0.125);
            _dummy.updateMatrix();
            fanInstancedBeard.setMatrixAt(i, _dummy.matrix);
          }
          fanInstancedBeard.instanceMatrix.needsUpdate = true;
        }
      }
      // Animar flocos de neve caindo nas quadras externas (Novembro a Fevereiro)
      if (snowPoints && snowPositions && snowVelY && snowPhase) {
        const count = snowVelY.length;
        for (let i = 0; i < count; i++) {
          const i3 = i * 3;
          snowPositions[i3] += Math.sin(time * 0.85 + snowPhase[i]) * 0.42 * dt;
          snowPositions[i3 + 1] -= snowVelY[i] * dt;
          snowPositions[i3 + 2] += Math.cos(time * 0.65 + snowPhase[i]) * 0.25 * dt;
          if (snowPositions[i3 + 1] < 0.05) {
            snowPositions[i3 + 1] = 14.5 + Math.random() * 2.0;
            snowPositions[i3] = (Math.random() - 0.5) * 44;
            snowPositions[i3 + 2] = (Math.random() - 0.5) * 30;
          }
        }
        snowPoints.geometry.attributes.position.needsUpdate = true;
      }
      // Flashes sutis das cameras dos fotografos atras do garrafao em momentos de hype / cestas!
      if (flashMats.length > 0) {
        for (let i = 0; i < flashMats.length; i++) {
          const pulse = Math.sin(time * (7.5 + i * 2.3) + i * 4.1);
          const flashOn = (hype > 0.25 && pulse > 0.92) || pulse > 0.992;
          flashMats[i].emissiveIntensity = flashOn ? 4.0 : 0.0;
        }
      }
      // Animacao do cenario Blade Runner Rooftop (carros voadores, holofotes, ventiladores HVAC, hologramas e beacons!)
      if (cyberTraffic.length > 0) {
        for (const c of cyberTraffic) {
          c.mesh.position.x += c.dir * c.speed * dt;
          if (c.dir > 0 && c.mesh.position.x > c.limit) c.mesh.position.x = -c.limit;
          if (c.dir < 0 && c.mesh.position.x < -c.limit) c.mesh.position.x = c.limit;
        }
      }
      if (cyberSearchlights.length > 0) {
        for (const sl of cyberSearchlights) {
          sl.pivot.rotation.z = Math.sin(time * 0.45 + sl.phase) * 0.52;
          sl.pivot.rotation.x = 0.22 + Math.cos(time * 0.32 + sl.phase) * 0.16;
        }
      }
      if (cyberFans.length > 0) {
        for (let i = 0; i < cyberFans.length; i++) {
          cyberFans[i].rotation.y += dt * (4.5 + i * 1.1);
        }
      }
      if (cyberBeacons.length > 0) {
        const blink = Math.sin(time * 3.4) > 0.35 ? 2.6 : 0.15;
        for (const bm of cyberBeacons) bm.emissiveIntensity = blink;
      }
      if (holoMats.length > 0) {
        for (let i = 0; i < holoMats.length; i++) {
          holoMats[i].opacity = 0.80 + Math.sin(time * (4.0 + i * 1.7)) * 0.08 + (hype > 0.3 ? 0.10 : 0);
        }
      }
      // Balanco das redes ao pontuar
      if (netSwishL > 0) {
        netSwishL = Math.max(0, netSwishL - dt * 1.8);
        hoopL.net.scale.set(1 + Math.sin(netSwishL * 14) * 0.22 * netSwishL, 1, 1 + Math.sin(netSwishL * 14) * 0.22 * netSwishL);
      }
      if (netSwishR > 0) {
        netSwishR = Math.max(0, netSwishR - dt * 1.8);
        hoopR.net.scale.set(1 + Math.sin(netSwishR * 14) * 0.22 * netSwishR, 1, 1 + Math.sin(netSwishR * 14) * 0.22 * netSwishR);
      }
    },
  };
}
