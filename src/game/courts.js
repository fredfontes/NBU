import * as THREE from 'three';
import { getMascotPathD } from '../data/clubs.js';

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
function createCourtFloorTexture(club, isCyberpunk) {
  // Resolucao 1:1 isotropica para 28m x 15m (circulos perfeitamente redondos!)
  const w = 1400;
  const h = 786;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (!isCyberpunk) {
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

  // Bordas externas fora da quadra (faixa de Out of Bounds)
  ctx.fillStyle = isCyberpunk ? '#10121a' : club.primary;
  ctx.fillRect(0, 0, w, pad);
  ctx.fillRect(0, h - pad, w, pad);
  ctx.fillRect(0, 0, pad, h);
  ctx.fillRect(w - pad, 0, pad, h);

  // Garrafoes oficiais (5,80m x 4,90m) pintados com a cor do clube mandante
  const keyFill = isCyberpunk ? 'rgba(236, 72, 153, 0.24)' : club.primary;
  ctx.fillStyle = keyFill;
  const keyW = COURT_BOUNDS.keyDepth * sx;
  const keyH = COURT_BOUNDS.keyHalfWidth * 2 * sx;
  ctx.fillRect(toX(-COURT_BOUNDS.halfLength), toY(-COURT_BOUNDS.keyHalfWidth), keyW, keyH);
  ctx.fillRect(toX(COURT_BOUNDS.halfLength - COURT_BOUNDS.keyDepth), toY(-COURT_BOUNDS.keyHalfWidth), keyW, keyH);

  // Circulo central oficial (R = 1,80m) personalizado
  const centerR = 1.80 * sx;
  ctx.fillStyle = isCyberpunk ? 'rgba(34, 211, 238, 0.20)' : club.primary;
  ctx.beginPath();
  ctx.arc(toX(0), toY(0), centerR, 0, Math.PI * 2);
  ctx.fill();

  // Linhas oficiais da quadra (FIBA / Atletis 28m x 15m)
  const lineCol = isCyberpunk ? '#22d3ee' : '#f8fafc';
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

  // Mascote vetorial do time da casa no circulo central (grande e imponente estilo arena universitaria!)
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
function buildHoop(side, club, isCyberpunk) {
  const s = side; // -1 esquerda, +1 direita
  const group = new THREE.Group();

  const postMat = new THREE.MeshStandardMaterial({
    color: isCyberpunk ? '#272a36' : club.primary,
    flatShading: true,
    roughness: 0.6,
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

  // Tabela (vidro translucido no ginasio ou metal urbano no cyberpunk)
  const boardMat = isCyberpunk
    ? new THREE.MeshStandardMaterial({ color: '#1e2433', roughness: 0.4, metalness: 0.6 })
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
  const frameColor = isCyberpunk ? '#22d3ee' : '#ffffff';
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
 * Constroi o ambiente 3D completo (Ginasio Universitario NBU ou Arena Clandestina Cyberpunk).
 */
export function buildCourtEnvironment({ club, awayClub = null, mode = 'oficial' }) {
  const isCyberpunk = mode === 'clandestino';
  const group = new THREE.Group();
  let fanInstancedBody = null;
  let fanInstancedHead = null;
  const fanMeta = [];
  const flashMats = [];
  const _dummy = new THREE.Object3D();

  // 1. Piso da quadra + margem de seguranca (verniz brilhante para reflexo real no ginasio)
  const floorTex = createCourtFloorTexture(club, isCyberpunk);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: isCyberpunk ? 0.72 : 0.24,
    metalness: isCyberpunk ? 0.08 : 0.12,
  });
  const floorW = COURT_BOUNDS.halfLength * 2 + 1.4;
  const floorD = COURT_BOUNDS.halfWidth * 2 + 1.4;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(floorW, floorD), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Sub-piso amplo ao redor
  const outerFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 44),
    new THREE.MeshStandardMaterial({
      color: isCyberpunk ? '#090b12' : '#1e2430',
      roughness: 0.9,
    })
  );
  outerFloor.rotation.x = -Math.PI / 2;
  outerFloor.position.y = -0.02;
  outerFloor.receiveShadow = true;
  group.add(outerFloor);

  // 2. As duas cestas
  const hoopL = buildHoop(-1, club, isCyberpunk);
  const hoopR = buildHoop(1, club, isCyberpunk);
  group.add(hoopL.group, hoopR.group);

  if (!isCyberpunk) {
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

    // 4) Torcida animada em InstancedMesh (apenas 2 draw calls para 140+ torcedores -> 0 perda de FPS!)
    const fanColors = [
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
    // ARENA CLANDESTINA CYBERPUNK: Alambrados + Arranha-ceus com faixas neon
    const fenceZ = -(COURT_BOUNDS.halfWidth + 1.4);
    const fenceW = COURT_BOUNDS.halfLength * 2 + 4;
    const fenceMat = new THREE.MeshStandardMaterial({
      color: '#475569',
      wireframe: true,
      transparent: true,
      opacity: 0.45,
    });
    const backFence = new THREE.Mesh(new THREE.PlaneGeometry(fenceW, 3.6, 32, 6), fenceMat);
    backFence.position.set(0, 1.8, fenceZ);
    group.add(backFence);

    const postMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.7, roughness: 0.4 });
    for (let x = -fenceW * 0.5; x <= fenceW * 0.5; x += 4.3) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.8, 6), postMat);
      p.position.set(x, 1.9, fenceZ);
      group.add(p);
    }

    // Arranha-ceus distopicos com faixas neon ao fundo
    const bldgMat = new THREE.MeshStandardMaterial({ color: '#0c101d', flatShading: true, roughness: 0.7 });
    const neonColors = ['#22d3ee', '#ec4899', '#a855f7', '#f43f5e'];
    for (let i = 0; i < 13; i++) {
      const bx = -28 + i * 4.6;
      const bh = 10 + ((i * 7) % 13);
      const bw = 3.0 + (i % 3) * 0.6;
      const bz = -(COURT_BOUNDS.halfWidth + 7.5) - (i % 3) * 3.5;

      const bldg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 3.0), bldgMat);
      bldg.position.set(bx, bh / 2, bz);
      group.add(bldg);

      const nCol = neonColors[i % neonColors.length];
      const neonMat = new THREE.MeshStandardMaterial({
        color: nCol,
        emissive: nCol,
        emissiveIntensity: 1.5,
      });
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, bh * 0.72, 0.14), neonMat);
      strip.position.set(bx + bw * 0.35, bh * 0.55, bz + 1.52);
      group.add(strip);
    }
  }

  let netSwishL = 0;
  let netSwishR = 0;

  return {
    group,
    floor,
    outerFloor,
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
          _dummy.position.set(f.x, f.baseY + hop, f.z);
          _dummy.updateMatrix();
          fanInstancedBody.setMatrixAt(i, _dummy.matrix);
          _dummy.position.set(f.x, f.baseY + 0.42 + hop, f.z);
          _dummy.updateMatrix();
          fanInstancedHead.setMatrixAt(i, _dummy.matrix);
        }
        fanInstancedBody.instanceMatrix.needsUpdate = true;
        fanInstancedHead.instanceMatrix.needsUpdate = true;
      }
      // Flashes sutis das cameras dos fotografos atras do garrafao em momentos de hype / cestas!
      if (flashMats.length > 0) {
        for (let i = 0; i < flashMats.length; i++) {
          const pulse = Math.sin(time * (7.5 + i * 2.3) + i * 4.1);
          const flashOn = (hype > 0.25 && pulse > 0.92) || pulse > 0.992;
          flashMats[i].emissiveIntensity = flashOn ? 4.0 : 0.0;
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
