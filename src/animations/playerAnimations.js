import * as THREE from 'three';

/**
 * Catalogo oficial dos 20 movimentos do PRD (Secao 6.1).
 * Cada animacao define duracao, loop, uso de bola, expressao facial automatica e hitFrames normalizados (0..1).
 */
export const ANIMATION_CATALOG = [
  { id: 'idle', name: '1. Idle (Sem Bola)', category: 'Base', duration: 1.6, loop: true, hasBall: false, expression: 'focado', hitFrames: {} },
  { id: 'andando', name: '2. Andando', category: 'Base', duration: 0.95, loop: true, hasBall: false, expression: 'focado', hitFrames: { stepL: 0.25, stepR: 0.75 } },
  { id: 'correndo', name: '3. Correndo', category: 'Base', duration: 0.58, loop: true, hasBall: false, expression: 'esforco', hitFrames: { stepL: 0.25, stepR: 0.75 } },
  { id: 'idle_bola', name: '4. Idle Quicando Bola', category: 'Bola', duration: 0.65, loop: true, hasBall: true, expression: 'focado', hitFrames: { dribbleBounce: 0.5 } },
  { id: 'andando_bola', name: '5. Andando + Quique (Ritmo Real)', category: 'Bola', duration: 0.95, loop: true, hasBall: true, expression: 'focado', hitFrames: { steps: [0.25, 0.75], dribbleBounce: 0.50 } },
  { id: 'correndo_bola', name: '6. Correndo + Quique (Ritmo Real)', category: 'Bola', duration: 0.62, loop: true, hasBall: true, expression: 'esforco', hitFrames: { steps: [0.25, 0.75], dribbleBounce: 0.50 } },
  { id: 'drible_giro', name: '6a. Drible Giro 360° (Q + Frente)', category: 'Bola', duration: 0.56, loop: false, hasBall: true, expression: 'intenso', hitFrames: { spinMid: 0.50 } },
  { id: 'drible_stepback_perna', name: '6b. Step-Back + Debaixo da Perna (Q + Trás)', category: 'Bola', duration: 0.78, loop: false, hasBall: true, expression: 'intenso', hitFrames: { bounce: 0.48 } },
  { id: 'drible_esquiva_esq', name: '6c. Esquiva Lateral Cima (Q + Cima)', category: 'Bola', duration: 0.46, loop: false, hasBall: true, expression: 'esforco', hitFrames: { bounce: 0.42 } },
  { id: 'drible_esquiva_dir', name: '6d. Esquiva Lateral Baixo (Q + Baixo)', category: 'Bola', duration: 0.46, loop: false, hasBall: true, expression: 'esforco', hitFrames: { bounce: 0.42 } },
  { id: 'marcando_defesa', name: '7. Marcando Defesa', category: 'Defesa', duration: 1.1, loop: true, hasBall: false, expression: 'esforco', hitFrames: {} },
  { id: 'toco_defesa', name: '8. Toco Defensivo', category: 'Defesa', duration: 0.95, loop: true, hasBall: false, expression: 'intenso', hitFrames: { blockApex: 0.48 } },
  { id: 'roubo_bola', name: '8a. Tentativa de Roubo (Bote)', category: 'Defesa', duration: 0.50, loop: false, hasBall: false, expression: 'intenso', hitFrames: { swipe: 0.40 } },
  { id: 'preparando_passe', name: '8b. Segurando Bola (Posição de Passe)', category: 'Passe/Arremesso', duration: 1.2, loop: true, hasBall: true, expression: 'focado', hitFrames: {} },
  { id: 'passe_curto_duas_maos', name: '9. Passe Curto (2 Mãos)', category: 'Passe/Arremesso', duration: 0.85, loop: true, hasBall: true, expression: 'focado', hitFrames: { release: 0.45 } },
  { id: 'lancamento_longo_uma_mao', name: '10. Lançamento Longo (1 Mão)', category: 'Passe/Arremesso', duration: 1.05, loop: true, hasBall: true, expression: 'esforco', hitFrames: { release: 0.52 } },
  { id: 'arremesso', name: '11. Arremesso (Jump Shot)', category: 'Passe/Arremesso', duration: 1.15, loop: true, hasBall: true, expression: 'esforco', hitFrames: { release: 0.52 } },
  { id: 'enterrada_duas_maos', name: '12. Enterrada 2 Mãos', category: 'Enterradas', duration: 1.25, loop: true, hasBall: true, expression: 'intenso', hitFrames: { takeoff: 0.20, rimSlam: 0.62 } },
  { id: 'enterrada_tabela_uma_mao', name: '13. Enterrada Tabela (1 Mão)', category: 'Enterradas', duration: 1.45, loop: true, hasBall: true, expression: 'intenso', hitFrames: { boardToss: 0.18, catchAir: 0.48, rimSlam: 0.68 } },
  { id: 'enterrada_jordan', name: '13b. Air Jordan (Pendurado 2s no Aro)', category: 'Enterradas', duration: 3.40, loop: false, hasBall: true, expression: 'intenso', hitFrames: { takeoff: 0.08, rimSlam: 0.30, releaseRim: 0.90 } },
  { id: 'enterrada_debaixo_perna', name: '14. Enterrada Debaixo da Perna', category: 'Enterradas', duration: 1.45, loop: true, hasBall: true, expression: 'intenso', hitFrames: { underLegPass: 0.45, rimSlam: 0.72 } },
  { id: 'enterrada_costas_180', name: '15. Enterrada de Costas 180°', category: 'Enterradas', duration: 1.40, loop: true, hasBall: true, expression: 'intenso', hitFrames: { spinMid: 0.46, rimSlam: 0.68 } },
  { id: 'comemoracao_vitoria_1', name: '16. Comemoração Vitória 1', category: 'Comemorações', duration: 1.35, loop: true, hasBall: false, expression: 'comemoracao', hitFrames: { peak: 0.42 } },
  { id: 'comemoracao_vitoria_2', name: '17. Comemoração Vitória 2', category: 'Comemorações', duration: 1.50, loop: true, hasBall: false, expression: 'comemoracao', hitFrames: { beat1: 0.25, beat2: 0.50 } },
  { id: 'comemoracao_vitoria_3', name: '18. Comemoração Vitória 3', category: 'Comemorações', duration: 1.45, loop: true, hasBall: false, expression: 'comemoracao', hitFrames: { spinApex: 0.50 } },
  { id: 'comemoracao_cesta', name: '19. Comemoração Cesta', category: 'Comemorações', duration: 1.25, loop: true, hasBall: false, expression: 'comemoracao', hitFrames: { pump: 0.45 } },
  { id: 'comemoracao_toco', name: '20. Comemoração Toco', category: 'Comemorações', duration: 1.30, loop: true, hasBall: false, expression: 'comemoracao', hitFrames: { wag: 0.50 } },
];

const TAU = Math.PI * 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smoothstep = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const bell = (t, start, end) => {
  if (t <= start || t >= end) return 0;
  const u = (t - start) / (end - start);
  return Math.sin(u * Math.PI);
};

/**
 * Integral exata de velocidade angular ~ sin²(pi*u):
 * - u = 0 (saindo da mao): velocidade 0, acelera suavemente ao se afastar da mao
 * - u = 0.5 (no chao): giro maximo
 * - u = 1 (voltando a mao): desacelera suavemente ate parar (velocidade 0)
 */
const dribbleSpinAngle = (u, turns = 1) => {
  const c = clamp01(u);
  return TAU * turns * (c - Math.sin(TAU * c) / TAU);
};

const _tmpVec = new THREE.Vector3();
const _invRoot = new THREE.Matrix4();

/**
 * Converte um ponto local da palma (em wristL ou wristR) para o espaco local de rig.root,
 * garantindo contato exato da bola com a mao em qualquer angulo de tronco/braco.
 */
function getPalmInRoot(rig, wristJoint, localY = -0.085, localX = 0, localZ = 0) {
  rig.root.updateMatrixWorld(true);
  _tmpVec.set(localX, localY, localZ);
  wristJoint.localToWorld(_tmpVec);
  _invRoot.copy(rig.root.matrixWorld).invert();
  _tmpVec.applyMatrix4(_invRoot);
  return _tmpVec.clone();
}

const RIG_JOINTS = [
  'hips',
  'abdomen',
  'chest',
  'neck',
  'head',
  'shoulderL',
  'elbowL',
  'wristL',
  'shoulderR',
  'elbowR',
  'wristR',
  'hipL',
  'kneeL',
  'ankleL',
  'hipR',
  'kneeR',
  'ankleR',
];

/**
 * Captura um snapshot rapido das rotacoes/posicoes atuais do rig para cross-fade suave entre animacoes.
 */
export function captureRigPose(rig) {
  const snap = {
    rootY: rig.root.position.y,
    rootRotY: rig.root.rotation.y,
    hipsX: rig.hips.position.x,
    hipsY: rig.hips.position.y,
    rot: {},
  };
  for (const k of RIG_JOINTS) {
    const j = rig[k];
    if (!j) continue;
    snap.rot[k] = [j.rotation.x, j.rotation.y, j.rotation.z];
  }
  return snap;
}

/**
 * Interpola suavemente o rig a partir de uma pose anterior capturada ate a pose recem-aplicada.
 */
export function blendRigFromSnapshot(rig, prevSnap, alpha) {
  if (!prevSnap || alpha >= 0.999) return;
  const a = clamp01(alpha);
  rig.root.position.y = THREE.MathUtils.lerp(prevSnap.rootY, rig.root.position.y, a);
  rig.root.rotation.y = THREE.MathUtils.lerp(prevSnap.rootRotY, rig.root.rotation.y, a);
  rig.hips.position.x = THREE.MathUtils.lerp(prevSnap.hipsX, rig.hips.position.x, a);
  rig.hips.position.y = THREE.MathUtils.lerp(prevSnap.hipsY, rig.hips.position.y, a);
  for (const k of RIG_JOINTS) {
    const j = rig[k];
    const p = prevSnap.rot[k];
    if (!j || !p) continue;
    j.rotation.x = THREE.MathUtils.lerp(p[0], j.rotation.x, a);
    j.rotation.y = THREE.MathUtils.lerp(p[1], j.rotation.y, a);
    j.rotation.z = THREE.MathUtils.lerp(p[2], j.rotation.z, a);
  }
}

/**
 * Reseta todas as juntas do rig para postura neutra antes de aplicar a pose do frame.
 */
export function resetRig(rig) {
  rig.root.position.set(0, 0, 0);
  rig.root.rotation.set(0, 0, 0);
  rig.hips.position.set(0, 0.90, 0);
  rig.hips.rotation.set(0, 0, 0);
  if (rig.abdomen) rig.abdomen.rotation.set(0, 0, 0);
  if (rig.chest) rig.chest.rotation.set(0, 0, 0);
  rig.torso.rotation.set(0, 0, 0);
  rig.neck.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);

  for (const k of ['shoulderL', 'elbowL', 'wristL', 'shoulderR', 'elbowR', 'wristR', 'hipL', 'kneeL', 'ankleL', 'hipR', 'kneeR', 'ankleR']) {
    rig[k].rotation.set(0, 0, 0);
  }
  rig.ball.visible = false;
  rig.ball.rotation.set(0, 0, 0);
}

/**
 * Aplica a pose exata do movimento oficial em t ∈ [0, 1].
 */
export function applyAnimationPose(rig, animId, tRaw, { autoExpression = true, moveSpeed = 1 } = {}) {
  const t = ((tRaw % 1) + 1) % 1;
  resetRig(rig);

  const meta = ANIMATION_CATALOG.find((a) => a.id === animId) || ANIMATION_CATALOG[0];
  if (autoExpression && rig.setExpression) {
    rig.setExpression(meta.expression);
  }

  // Helper de passo (ciclo de marcha/corrida com centro de gravidade atletico rebaixado + dobra real de tronco)
  const applyLocomotion = (stepsCount, strideAmp, kneeLift, leanFwd, armSwing, bobAmp, baseHipY = 0.82) => {
    const phase = t * stepsCount * Math.PI;
    const s = Math.sin(phase);
    const c = Math.cos(phase);

    rig.hips.position.y = baseHipY - Math.abs(s) * bobAmp + Math.max(0, Math.abs(c) - 0.5) * bobAmp * 0.55;
    rig.hips.rotation.y = s * 0.18;
    rig.hips.rotation.z = -s * 0.055;
    // Articulacao natural em 2 pontos: abdomen inclina e absorve torcao; peitoral contra-gira; cabeca estabiliza olhando a frente
    if (rig.abdomen) {
      rig.abdomen.rotation.x = leanFwd * 0.58;
      rig.abdomen.rotation.y = -s * 0.12;
      rig.abdomen.rotation.z = s * 0.055;
    }
    rig.torso.rotation.x = leanFwd * 0.42;
    rig.torso.rotation.y = -s * 0.18;
    rig.torso.rotation.z = s * 0.035;
    rig.neck.rotation.x = -leanFwd * 0.65;

    // Biomecanica real de passada para FRENTE (sem moonwalk!):
    // - phase = 0 (c = +1): perna E balanca para FRENTE -> joelho E DOBRA ALTO (+c * kneeLift) para tirar o pe do chao!
    // - phase = PI (c = -1): perna E empurra o chao para TRAS (apoio) -> joelho E fica FIRME/ESTENDIDO!
    const crouchBend = Math.max(0, (0.90 - baseHipY) * 1.4);
    rig.hipL.rotation.x = -s * strideAmp - 0.10 - crouchBend * 0.45;
    rig.kneeL.rotation.x = Math.max(0.16 + crouchBend * 0.5, c * kneeLift + 0.24 + crouchBend * 0.5);
    rig.ankleL.rotation.x = -s * 0.28 - c * 0.15; // ponta sobe no avanco, empurra no impulso traseiro

    rig.hipR.rotation.x = s * strideAmp - 0.10 - crouchBend * 0.45;
    rig.kneeR.rotation.x = Math.max(0.16 + crouchBend * 0.5, -c * kneeLift + 0.24 + crouchBend * 0.5);
    rig.ankleR.rotation.x = s * 0.28 + c * 0.15;

    // Bracos em contrabalanco oposto as pernas (quando perna E vai frente [s=+1], braco D vai frente [-s])
    rig.shoulderL.rotation.x = s * armSwing - 0.12;
    rig.shoulderL.rotation.z = 0.18;
    rig.elbowL.rotation.x = -0.55 - Math.max(0, -s) * 0.65;

    rig.shoulderR.rotation.x = -s * armSwing - 0.12;
    rig.shoulderR.rotation.z = -0.18;
    rig.elbowR.rotation.x = -0.55 - Math.max(0, s) * 0.65;
  };

  switch (animId) {
    case 'idle': {
      const b = Math.sin(t * TAU);
      rig.hips.position.y = 0.845 + b * 0.012;
      if (rig.abdomen) rig.abdomen.rotation.x = 0.07 + b * 0.01;
      rig.torso.rotation.x = 0.06 + b * 0.01;
      rig.neck.rotation.x = -0.09;
      rig.hipL.rotation.z = 0.11;
      rig.hipR.rotation.z = -0.11;
      rig.hipL.rotation.x = -0.24;
      rig.hipR.rotation.x = -0.24;
      rig.kneeL.rotation.x = 0.44;
      rig.kneeR.rotation.x = 0.44;
      rig.ankleL.rotation.x = -0.20;
      rig.ankleR.rotation.x = -0.20;

      rig.shoulderL.rotation.z = 0.22;
      rig.shoulderR.rotation.z = -0.22;
      rig.shoulderL.rotation.x = -0.18 + b * 0.04;
      rig.shoulderR.rotation.x = -0.18 - b * 0.04;
      rig.elbowL.rotation.x = -0.52;
      rig.elbowR.rotation.x = -0.52;
      rig.head.rotation.y = Math.sin(t * TAU * 0.5) * 0.14;
      break;
    }

    case 'andando': {
      applyLocomotion(2, 0.46, 0.52, 0.22, 0.42, 0.028, 0.82);
      break;
    }

    case 'correndo': {
      applyLocomotion(2, 0.86, 1.08, 0.42, 0.92, 0.055, 0.76);
      break;
    }

    case 'idle_bola': {
      const bounce = Math.abs(Math.cos(t * Math.PI)); // 1 no topo, 0 no chao em t = 0.5
      rig.hips.position.y = 0.835 + bounce * 0.035;
      if (rig.abdomen) {
        rig.abdomen.rotation.x = 0.10 + (1 - bounce) * 0.04;
        rig.abdomen.rotation.y = 0.08;
      }
      rig.torso.rotation.x = 0.09 + (1 - bounce) * 0.04;
      rig.torso.rotation.y = 0.10;
      rig.hipL.rotation.z = 0.12;
      rig.hipR.rotation.z = -0.12;
      rig.hipL.rotation.x = -0.28;
      rig.hipR.rotation.x = -0.28;
      rig.kneeL.rotation.x = 0.54;
      rig.kneeR.rotation.x = 0.54;
      rig.ankleL.rotation.x = -0.24;
      rig.ankleR.rotation.x = -0.24;

      // Braco esquerdo protegendo a bola
      rig.shoulderL.rotation.x = -0.65;
      rig.shoulderL.rotation.z = 0.45;
      rig.elbowL.rotation.x = -0.85;

      // Mao direita quicando ritmicamente (palma girada 90° para baixo sobre a bola)
      rig.shoulderR.rotation.x = -0.52 - bounce * 0.28;
      rig.shoulderR.rotation.z = -0.26;
      rig.elbowR.rotation.x = -0.82 + (1 - bounce) * 0.40;
      rig.wristR.rotation.y = Math.PI / 2;
      rig.wristR.rotation.z = 0.25 + (1 - bounce) * 0.55;

      const palmR = getPalmInRoot(rig, rig.wristR, -0.09);
      const topY = Math.max(0.24, palmR.y - 0.128);
      rig.ball.visible = true;
      rig.ball.position.set(palmR.x, THREE.MathUtils.lerp(0.122, topY, bounce), palmR.z);
      // Desacelera ate parar na mao (t=0 e t=1) e acelera o giro ao se afastar da mao (t=0.5)
      rig.ball.rotation.x = dribbleSpinAngle(t, 1);
      break;
    }

    case 'andando_bola':
    case 'correndo_bola': {
      const isRun = animId === 'correndo_bola';
      // Regra real do basquete: postura baixa de conducao + 1 quique a cada passada completa (2 passos: E + D)!
      applyLocomotion(
        2,
        isRun ? 0.82 : 0.46,
        isRun ? 1.02 : 0.50,
        isRun ? 0.46 : 0.30,
        isRun ? 0.78 : 0.38,
        isRun ? 0.05 : 0.028,
        isRun ? 0.74 : 0.79
      );

      // Quique elastico imediato (curva em V nitida igual ao idle_bola: bate no chao em t=0.5 e rebate instantaneamente!)
      // 1 = na palma da mao (t=0 e t=1); 0 = impacto seco no chao (t=0.5)
      const bounce = Math.pow(Math.abs(Math.cos(t * Math.PI)), 0.85);
      const downPush = 1 - bounce;

      // Mao direita acompanha e empurra a bola (palma girada 90° para baixo)
      rig.shoulderR.rotation.x = -0.58 - bounce * 0.24;
      rig.shoulderR.rotation.z = -0.25;
      rig.elbowR.rotation.x = -0.92 + downPush * 0.50;
      rig.wristR.rotation.y = Math.PI / 2;
      rig.wristR.rotation.z = 0.22 + downPush * 0.58;

      const palmR = getPalmInRoot(rig, rig.wristR, -0.09);
      const topY = Math.max(0.24, palmR.y - 0.128);
      const ballY = THREE.MathUtils.lerp(0.122, topY, bounce);
      // Projecao natural para a frente (+Z) ao andar/correr quicando a bola!
      const forwardLead = (isRun ? 0.26 : 0.14) * (0.35 + 0.65 * downPush);

      rig.ball.visible = true;
      rig.ball.position.set(palmR.x, ballY, palmR.z + forwardLead);
      // Para de girar na palma; acelera ao descer para o chao e desacelera ao voltar para a mao
      rig.ball.rotation.x = dribbleSpinAngle(t, isRun ? 1.5 : 1);
      break;
    }

    case 'drible_giro': {
      // Q + Frente: Giro 360° rapido protegendo a bola perto do quadril e acelerando!
      const spin = smoothstep(0.06, 0.90, t) * TAU;
      const crouch = bell(t, 0.05, 0.92);
      rig.root.rotation.y = spin;
      rig.hips.position.y = 0.80 - crouch * 0.10;
      if (rig.abdomen) rig.abdomen.rotation.x = 0.18 + crouch * 0.10;
      rig.torso.rotation.x = 0.14 + crouch * 0.08;
      rig.torso.rotation.y = Math.sin(t * Math.PI) * 0.25;

      rig.hipL.rotation.x = -0.35 - crouch * 0.22;
      rig.kneeL.rotation.x = 0.68 + crouch * 0.30;
      rig.hipR.rotation.x = -0.20 + crouch * 0.18;
      rig.kneeR.rotation.x = 0.52 + crouch * 0.22;

      // Braco esquerdo protege o giro; mao direita conduz a bola colada no corpo
      rig.shoulderL.rotation.x = -0.55;
      rig.shoulderL.rotation.z = 0.65;
      rig.elbowL.rotation.x = -0.95;

      rig.shoulderR.rotation.x = -0.58 - crouch * 0.18;
      rig.shoulderR.rotation.z = -0.22;
      rig.elbowR.rotation.x = -0.92;
      rig.wristR.rotation.y = Math.PI / 2;

      const palmR = getPalmInRoot(rig, rig.wristR, -0.09);
      const dipBounce = Math.abs(Math.cos(t * Math.PI));
      rig.ball.visible = true;
      rig.ball.position.set(palmR.x, THREE.MathUtils.lerp(0.14, Math.max(0.26, palmR.y - 0.11), dipBounce), palmR.z + 0.06);
      rig.ball.rotation.x = dribbleSpinAngle(t, 1.2);
      break;
    }

    case 'drible_stepback_perna': {
      // Q + Tras: Drible limpo passando a bola por debaixo da perna (joga com a mao direita, quica sob a coxa e pega com a mao esquerda!)
      const split = bell(t, 0.06, 0.92);
      const toss = bell(t, 0.22, 0.72);

      rig.hips.position.y = 0.80 - split * 0.14;
      if (rig.abdomen) {
        rig.abdomen.rotation.x = 0.16 + split * 0.24;
        rig.abdomen.rotation.y = Math.sin(t * Math.PI) * 0.22;
      }
      rig.torso.rotation.x = 0.12 + split * 0.16;
      rig.head.rotation.x = -0.14;

      // Base aberta em tesoura (perna esquerda avancada e bem dobrada abrindo o tunel sob a coxa!)
      rig.hipL.rotation.x = -0.22 - split * 0.78;
      rig.kneeL.rotation.x = 0.42 + split * 0.78;
      rig.ankleL.rotation.x = -0.18;
      rig.hipR.rotation.x = 0.12 + split * 0.42;
      rig.kneeR.rotation.x = 0.36 + split * 0.48;
      rig.hipL.rotation.z = 0.16 + split * 0.12;
      rig.hipR.rotation.z = -0.16 - split * 0.10;

      // Mao direita joga a bola por baixo da coxa esquerda; mao esquerda espera do outro lado e agarra!
      rig.shoulderR.rotation.x = -0.52 - toss * 0.56;
      rig.shoulderR.rotation.y = toss * 0.42;
      rig.shoulderR.rotation.z = -0.20 + toss * 0.32;
      rig.elbowR.rotation.x = -0.78 + toss * 0.44;
      rig.wristR.rotation.y = Math.PI / 2;

      rig.shoulderL.rotation.x = -0.50 - toss * 0.54;
      rig.shoulderL.rotation.y = -toss * 0.36;
      rig.shoulderL.rotation.z = 0.22 - toss * 0.24;
      rig.elbowL.rotation.x = -0.82 + toss * 0.38;
      rig.wristL.rotation.y = -Math.PI / 2;

      const pR = getPalmInRoot(rig, rig.wristR, -0.09);
      const pL = getPalmInRoot(rig, rig.wristL, -0.09);
      rig.ball.visible = true;
      if (t < 0.22) {
        // Segurando/preparando na palma direita
        rig.ball.position.copy(pR);
      } else if (t < 0.74) {
        // Joga com a direita -> quica no chao exatamente sob a coxa (u=0.5) -> sobe direto para a palma esquerda!
        const u = (t - 0.22) / 0.52;
        const pos = pR.clone().lerp(pL, u);
        const bounce = Math.abs(Math.cos(u * Math.PI));
        pos.y = THREE.MathUtils.lerp(0.125, Math.max(0.24, pos.y - 0.08), bounce);
        rig.ball.position.copy(pos);
      } else {
        // Pegou limpo na palma esquerda!
        rig.ball.position.copy(pL);
      }
      rig.ball.rotation.x = dribbleSpinAngle(t, 1.4);
      break;
    }

    case 'drible_esquiva_esq':
    case 'drible_esquiva_dir': {
      // Q + Cima / Q + Baixo: Esquivada lateral explosiva com troca rapida de mao (crossover!)
      const dirSign = animId === 'drible_esquiva_esq' ? 1 : -1;
      const dodge = bell(t, 0.04, 0.94);

      rig.hips.position.y = 0.80 - dodge * 0.13;
      rig.hips.rotation.z = -dirSign * dodge * 0.22;
      if (rig.abdomen) {
        rig.abdomen.rotation.x = 0.18 + dodge * 0.14;
        rig.abdomen.rotation.z = -dirSign * dodge * 0.20;
        rig.abdomen.rotation.y = dirSign * dodge * 0.24;
      }
      rig.torso.rotation.x = 0.14 + dodge * 0.10;
      rig.torso.rotation.z = -dirSign * dodge * 0.16;

      // Passo largo lateral na direcao da esquiva
      rig.hipL.rotation.z = 0.22 + (dirSign > 0 ? dodge * 0.38 : -dodge * 0.08);
      rig.hipR.rotation.z = -0.22 + (dirSign < 0 ? -dodge * 0.38 : dodge * 0.08);
      rig.hipL.rotation.x = -0.45 - dodge * 0.24;
      rig.hipR.rotation.x = -0.45 - dodge * 0.24;
      rig.kneeL.rotation.x = 0.82 + dodge * 0.32;
      rig.kneeR.rotation.x = 0.82 + dodge * 0.32;

      // Troca rapida da bola de uma mao para a outra (cruzando a frente do corpo)
      rig.shoulderR.rotation.x = -0.58 - dodge * 0.24;
      rig.shoulderR.rotation.y = dodge * 0.28;
      rig.shoulderR.rotation.z = -0.24;
      rig.elbowR.rotation.x = -0.88 + dodge * 0.30;
      rig.wristR.rotation.y = Math.PI / 2;

      rig.shoulderL.rotation.x = -0.58 - dodge * 0.24;
      rig.shoulderL.rotation.y = -dodge * 0.28;
      rig.shoulderL.rotation.z = 0.24;
      rig.elbowL.rotation.x = -0.88 + dodge * 0.30;
      rig.wristL.rotation.y = -Math.PI / 2;

      const pR = getPalmInRoot(rig, rig.wristR, -0.09);
      const pL = getPalmInRoot(rig, rig.wristL, -0.09);
      const fromP = dirSign > 0 ? pR : pL;
      const toP = dirSign > 0 ? pL : pR;
      const pos = fromP.clone().lerp(toP, smoothstep(0.15, 0.78, t));
      const bounce = Math.abs(Math.cos(t * Math.PI));
      pos.y = THREE.MathUtils.lerp(0.125, Math.max(0.24, pos.y - 0.10), bounce);
      pos.z += 0.10 * dodge;
      rig.ball.visible = true;
      rig.ball.position.copy(pos);
      rig.ball.rotation.x = dribbleSpinAngle(t, 1.4);
      break;
    }

    case 'marcando_defesa': {
      const shuffle = THREE.MathUtils.clamp(moveSpeed, 0, 1.35);
      const cycle = t * TAU;
      const sway = Math.sin(cycle);
      // Passada lateral defensiva (defensive slide): pernas alternam elevacao e abertura sem cruzar os pes
      const liftL = Math.max(0, Math.sin(cycle)) * shuffle;
      const liftR = Math.max(0, -Math.sin(cycle)) * shuffle;
      const slide = Math.cos(cycle) * shuffle;

      rig.hips.position.y = 0.73 + Math.abs(Math.sin(cycle)) * 0.042 * shuffle + Math.abs(sway) * 0.014;
      rig.hips.position.x = sway * (0.04 + 0.08 * shuffle);
      rig.hips.rotation.y = Math.sin(cycle) * 0.14 * shuffle;
      rig.hips.rotation.z = -sway * 0.045 * shuffle;
      if (rig.abdomen) {
        rig.abdomen.rotation.x = 0.16;
        rig.abdomen.rotation.z = sway * (0.04 + 0.04 * shuffle);
      }
      rig.torso.rotation.x = 0.14;
      rig.torso.rotation.y = sway * (0.06 + 0.08 * shuffle);
      rig.head.rotation.x = -0.18;

      // Base larga e agachada com movimentacao lateral real das pernas (abre -> fecha -> troca apoio)
      rig.hipL.rotation.z = 0.26 + slide * 0.18 + liftL * 0.16;
      rig.hipR.rotation.z = -0.26 + slide * 0.18 - liftR * 0.16;
      rig.hipL.rotation.x = -0.58 - liftL * 0.30 + slide * 0.08;
      rig.hipR.rotation.x = -0.58 - liftR * 0.30 - slide * 0.08;
      rig.kneeL.rotation.x = 1.05 + liftL * 0.36 - slide * 0.08;
      rig.kneeR.rotation.x = 1.05 + liftR * 0.36 + slide * 0.08;
      rig.ankleL.rotation.x = -0.45 + liftL * 0.24;
      rig.ankleR.rotation.x = -0.45 + liftR * 0.24;

      // Bracos bem abertos fechando a passagem
      rig.shoulderL.rotation.z = 1.15 + sway * (0.06 + 0.08 * shuffle);
      rig.shoulderR.rotation.z = -1.15 + sway * (0.06 + 0.08 * shuffle);
      rig.shoulderL.rotation.x = -0.32 - liftR * 0.12;
      rig.shoulderR.rotation.x = -0.32 - liftL * 0.12;
      rig.elbowL.rotation.x = -0.38;
      rig.elbowR.rotation.x = -0.38;
      break;
    }

    case 'toco_defesa': {
      const dip = bell(t, 0.0, 0.22);
      const air = bell(t, 0.20, 0.85);
      const swat = smoothstep(0.42, 0.58, t) * (1 - smoothstep(0.68, 0.88, t));

      rig.root.position.y = air * 0.58;
      rig.hips.position.y = 0.88 - dip * 0.20;
      rig.torso.rotation.x = dip * 0.26 - air * 0.10;

      // Pernas: agacha -> estende no ar -> amortece
      const bend = dip * 0.95 + (1 - air) * 0.15;
      rig.hipL.rotation.x = -bend * 0.65;
      rig.hipR.rotation.x = -bend * 0.65;
      rig.kneeL.rotation.x = bend * 1.15 + air * 0.12;
      rig.kneeR.rotation.x = bend * 1.15 + air * 0.12;
      rig.ankleL.rotation.x = air * 0.45;
      rig.ankleR.rotation.x = air * 0.45;

      // Braco direito sobe totalmente estendido para dar o toco
      rig.shoulderR.rotation.x = -2.95 * air - 0.35 + swat * 0.55;
      rig.shoulderR.rotation.z = -0.12;
      rig.elbowR.rotation.x = -0.10 - dip * 0.8;

      // Braco esquerdo estabiliza
      rig.shoulderL.rotation.x = -0.95 * air - 0.25;
      rig.shoulderL.rotation.z = 0.35;
      rig.elbowL.rotation.x = -0.75;
      break;
    }

    case 'roubo_bola': {
      // Bote rapido na bola: agacha, projeta o tronco a frente e estica o braco direito varrendo na altura do drible!
      const lunge = bell(t, 0.04, 0.88);
      const swipe = bell(t, 0.16, 0.68);
      const flick = smoothstep(0.24, 0.50, t) * (1 - smoothstep(0.62, 0.92, t));

      rig.hips.position.y = 0.78 - lunge * 0.08;
      rig.hips.position.z = lunge * 0.14;
      if (rig.abdomen) {
        rig.abdomen.rotation.x = 0.20 + lunge * 0.18;
        rig.abdomen.rotation.y = swipe * 0.28;
      }
      rig.torso.rotation.x = 0.14 + lunge * 0.14;
      rig.torso.rotation.y = swipe * 0.36;
      rig.head.rotation.x = -0.22;

      // Base baixa com perna esquerda avancando no bote
      rig.hipL.rotation.x = -0.52 - lunge * 0.34;
      rig.kneeL.rotation.x = 0.92 + lunge * 0.28;
      rig.hipR.rotation.x = -0.18 + lunge * 0.28;
      rig.kneeR.rotation.x = 0.45 + lunge * 0.18;
      rig.hipL.rotation.z = 0.18;
      rig.hipR.rotation.z = -0.20;

      // Mao direita da o bote rapido e varre cruzado tentando bater na bola
      rig.shoulderR.rotation.x = -0.45 - swipe * 1.05;
      rig.shoulderR.rotation.y = 0.15 + flick * 0.55;
      rig.shoulderR.rotation.z = -0.22 + flick * 0.48;
      rig.elbowR.rotation.x = -0.75 * (1 - swipe * 0.82) - 0.08;
      rig.wristR.rotation.y = Math.PI / 2;
      rig.wristR.rotation.z = flick * 0.45;

      // Braco esquerdo equilibra atras
      rig.shoulderL.rotation.x = -0.20 + swipe * 0.35;
      rig.shoulderL.rotation.z = 0.65 + swipe * 0.25;
      rig.elbowL.rotation.x = -0.55;
      break;
    }

    case 'preparando_passe': {
      // Posicao de passe / Triple Threat: segura a bola firmemente com as duas maos a frente do peito, pronto para soltar o passe
      const b = Math.sin(t * TAU);
      rig.hips.position.y = 0.835 + b * 0.012;
      if (rig.abdomen) rig.abdomen.rotation.x = 0.12;
      rig.torso.rotation.x = 0.10 + b * 0.015;
      rig.head.rotation.x = -0.08;

      rig.hipL.rotation.z = 0.14;
      rig.hipR.rotation.z = -0.14;
      rig.hipL.rotation.x = -0.30;
      rig.hipR.rotation.x = -0.24;
      rig.kneeL.rotation.x = 0.56;
      rig.kneeR.rotation.x = 0.48;
      rig.ankleL.rotation.x = -0.24;
      rig.ankleR.rotation.x = -0.22;

      // Bracos aduzidos para dentro (rotation.y converge as duas palmas exatamente nas laterais da bola!)
      rig.shoulderL.rotation.x = -0.82 - b * 0.02;
      rig.shoulderR.rotation.x = -0.82 - b * 0.02;
      rig.shoulderL.rotation.y = -0.22;
      rig.shoulderR.rotation.y = 0.22;
      rig.shoulderL.rotation.z = -0.10;
      rig.shoulderR.rotation.z = 0.10;
      rig.elbowL.rotation.x = -1.18;
      rig.elbowR.rotation.x = -1.18;
      rig.wristL.rotation.z = -0.18;
      rig.wristR.rotation.z = 0.18;

      rig.ball.visible = true;
      const pL = getPalmInRoot(rig, rig.wristL, -0.09);
      const pR = getPalmInRoot(rig, rig.wristR, -0.09);
      const mid = pL.add(pR).multiplyScalar(0.5);
      rig.ball.position.copy(mid);
      break;
    }

    case 'passe_curto_duas_maos': {
      const load = bell(t, 0.0, 0.35);
      const push = smoothstep(0.28, 0.52, t) * (1 - smoothstep(0.70, 0.95, t));

      rig.hips.position.y = 0.84 - push * 0.06;
      if (rig.abdomen) rig.abdomen.rotation.x = 0.08 + push * 0.10;
      rig.torso.rotation.x = 0.10 + push * 0.14;
      rig.hipL.rotation.x = -0.25 - push * 0.35;
      rig.kneeL.rotation.x = 0.45 + push * 0.35;
      rig.hipR.rotation.x = -0.15 + push * 0.28;
      rig.kneeR.rotation.x = 0.35;

      // Dois bracos aduzidos segurando a bola no peito -> estendem simultaneamente para frente
      const armFwd = -0.80 - push * 0.74;
      const elb = -1.25 * (1 - push) - 0.12;
      rig.shoulderL.rotation.x = armFwd;
      rig.shoulderR.rotation.x = armFwd;
      rig.shoulderL.rotation.y = -0.22 * (1 - push * 0.35);
      rig.shoulderR.rotation.y = 0.22 * (1 - push * 0.35);
      rig.shoulderL.rotation.z = -0.08 + push * 0.14;
      rig.shoulderR.rotation.z = 0.08 - push * 0.14;
      rig.elbowL.rotation.x = elb;
      rig.elbowR.rotation.x = elb;
      rig.wristL.rotation.z = -0.15 + push * 0.65;
      rig.wristR.rotation.z = 0.15 - push * 0.65;

      rig.ball.visible = true;
      const pL = getPalmInRoot(rig, rig.wristL, -0.09);
      const pR = getPalmInRoot(rig, rig.wristR, -0.09);
      const mid = pL.add(pR).multiplyScalar(0.5);
      const fly = smoothstep(0.44, 0.95, t);
      rig.ball.position.set(mid.x, mid.y + fly * 0.08, mid.z + fly * 1.15);
      rig.ball.rotation.x = -fly * TAU * 2;
      break;
    }

    case 'lancamento_longo_uma_mao': {
      const windup = bell(t, 0.0, 0.48);
      const throwPhase = smoothstep(0.42, 0.62, t) * (1 - smoothstep(0.78, 0.98, t));

      rig.hips.position.y = 0.85;
      rig.torso.rotation.y = -windup * 0.65 + throwPhase * 0.55;
      rig.torso.rotation.x = -windup * 0.14 + throwPhase * 0.26;

      rig.hipL.rotation.x = -0.35 - throwPhase * 0.25;
      rig.kneeL.rotation.x = 0.50;
      rig.hipR.rotation.x = 0.22 - throwPhase * 0.15;
      rig.kneeR.rotation.x = 0.32;

      // Braco direito arma atras da orelha e chicoteia para frente segurando a bola na palma
      rig.shoulderR.rotation.x = -1.95 * windup - 1.55 * throwPhase - 0.30;
      rig.shoulderR.rotation.z = -0.42 * windup - 0.10;
      rig.elbowR.rotation.x = -1.25 * windup - 0.15 * throwPhase;
      rig.wristR.rotation.x = -0.35 * windup + 0.55 * throwPhase;

      // Braco esquerdo aponta direcao
      rig.shoulderL.rotation.x = -0.95 * windup - 0.35;
      rig.shoulderL.rotation.z = 0.42;
      rig.elbowL.rotation.x = -0.55;

      rig.ball.visible = true;
      const pR = getPalmInRoot(rig, rig.wristR, -0.10, 0, 0.07);
      const fly = smoothstep(0.52, 0.98, t);
      if (fly <= 0.01) {
        rig.ball.position.copy(pR);
      } else {
        rig.ball.position.set(pR.x * (1 - fly), pR.y + Math.sin(fly * Math.PI) * 0.42, pR.z + fly * 1.55);
        rig.ball.rotation.x = -fly * TAU * 3;
      }
      break;
    }

    case 'pump_fake': {
      // Finta de arremesso SEM SALTAR (pes 100% no chao!): agacha, ergue a bola nas duas maos e recolhe
      const fake = bell(t, 0.08, 0.72);
      rig.root.position.y = 0; // NAO SALTA!
      rig.hips.position.y = 0.84 - bell(t, 0.0, 0.25) * 0.10 + fake * 0.04;
      if (rig.abdomen) rig.abdomen.rotation.x = 0.12 - fake * 0.14;
      rig.torso.rotation.x = 0.10 - fake * 0.10;

      rig.hipL.rotation.z = 0.16;
      rig.hipR.rotation.z = -0.16;
      rig.hipL.rotation.x = -0.32;
      rig.hipR.rotation.x = -0.32;
      rig.kneeL.rotation.x = 0.58 - fake * 0.22;
      rig.kneeR.rotation.x = 0.58 - fake * 0.22;
      rig.ankleL.rotation.x = -0.22;
      rig.ankleR.rotation.x = -0.22;

      // Duas maos segurando firmemente a bola nas laterais ao subir e recolher
      rig.shoulderR.rotation.x = -0.82 - fake * 1.38;
      rig.shoulderR.rotation.y = 0.22 * (1 - fake * 0.45);
      rig.shoulderR.rotation.z = 0.08 - fake * 0.18;
      rig.elbowR.rotation.x = -1.25 + fake * 0.20;

      rig.shoulderL.rotation.x = -0.82 - fake * 1.30;
      rig.shoulderL.rotation.y = -0.22 * (1 - fake * 0.45);
      rig.shoulderL.rotation.z = -0.08 + fake * 0.18;
      rig.elbowL.rotation.x = -1.20 + fake * 0.18;

      rig.ball.visible = true;
      const pL = getPalmInRoot(rig, rig.wristL, -0.09);
      const pR = getPalmInRoot(rig, rig.wristR, -0.09);
      const mid = pL.add(pR).multiplyScalar(0.5);
      rig.ball.position.copy(mid);
      break;
    }

    case 'jump_pass': {
      // Forjar passe / Jump Pass (E + S perto dos 3pts ou garrafao): salta segurando a bola e toca para o lado!
      const dip = bell(t, 0.0, 0.20);
      const air = bell(t, 0.16, 0.86);
      const dish = smoothstep(0.36, 0.56, t);

      rig.root.position.y = air * 0.44;
      rig.hips.position.y = 0.86 - dip * 0.16;
      if (rig.abdomen) rig.abdomen.rotation.y = dish * 0.35;
      rig.torso.rotation.y = dish * 0.45;
      rig.torso.rotation.x = dip * 0.20 - air * 0.06;

      rig.hipL.rotation.x = -dip * 0.5 + air * 0.15;
      rig.hipR.rotation.x = -dip * 0.5 + air * 0.22;
      rig.kneeL.rotation.x = dip * 0.95 + air * 0.55;
      rig.kneeR.rotation.x = dip * 0.95 + air * 0.65;

      // Ambas as maos aduzidas segurando a bola no salto antes de empurrar o passe
      rig.shoulderL.rotation.x = -1.25 * air - 0.65;
      rig.shoulderR.rotation.x = -1.25 * air - 0.65;
      rig.shoulderL.rotation.y = -0.22 * (1 - dish * 0.3);
      rig.shoulderR.rotation.y = 0.22 * (1 - dish * 0.3);
      rig.shoulderL.rotation.z = -0.06 + dish * 0.22;
      rig.shoulderR.rotation.z = 0.06 + dish * 0.14;
      rig.elbowL.rotation.x = -1.18 * (1 - dish * 0.82) - 0.14;
      rig.elbowR.rotation.x = -1.18 * (1 - dish * 0.82) - 0.14;

      rig.ball.visible = true;
      const pL = getPalmInRoot(rig, rig.wristL, -0.09);
      const pR = getPalmInRoot(rig, rig.wristR, -0.09);
      const mid = pL.add(pR).multiplyScalar(0.5);
      rig.ball.position.copy(mid);
      break;
    }

    case 'arremesso': {
      const dip = bell(t, 0.0, 0.26);
      const air = bell(t, 0.24, 0.88);
      const release = smoothstep(0.46, 0.62, t);

      rig.root.position.y = air * 0.46;
      rig.hips.position.y = 0.88 - dip * 0.18;
      rig.torso.rotation.x = dip * 0.22 - air * 0.08;

      const legB = dip * 0.85;
      rig.hipL.rotation.x = -legB * 0.6;
      rig.hipR.rotation.x = -legB * 0.6;
      rig.kneeL.rotation.x = legB * 1.1 + air * 0.16;
      rig.kneeR.rotation.x = legB * 1.1 + air * 0.16;
      rig.ankleL.rotation.x = air * 0.45;
      rig.ankleR.rotation.x = air * 0.45;

      // Mecanica classica de Jump Shot: mao direita embaixo da bola, mao esquerda encostada na lateral guiando!
      const riseArm = smoothstep(0.15, 0.50, t);
      rig.shoulderR.rotation.x = -0.85 - riseArm * 1.65;
      rig.shoulderR.rotation.y = 0.18 * (1 - riseArm * 0.4);
      rig.shoulderR.rotation.z = 0.06 - riseArm * 0.18;
      rig.elbowR.rotation.x = -1.40 * (1 - release * 0.88) - 0.12;
      rig.wristR.rotation.x = -0.35 * (1 - release) + release * 0.85;

      // Mao guia esquerda aduzida encostando na lateral esquerda da bola
      rig.shoulderL.rotation.x = -0.85 - riseArm * 1.48;
      rig.shoulderL.rotation.y = -0.24 * (1 - riseArm * 0.35);
      rig.shoulderL.rotation.z = -0.08 + riseArm * 0.22;
      rig.elbowL.rotation.x = -1.20 * (1 - release * 0.55);

      rig.ball.visible = true;
      const pL = getPalmInRoot(rig, rig.wristL, -0.09);
      const pR = getPalmInRoot(rig, rig.wristR, -0.09);
      const holdPos = pL.clone().lerp(pR, 0.58);
      holdPos.y += 0.03;
      const fly = smoothstep(0.50, 0.98, t);
      if (fly <= 0.01) {
        rig.ball.position.copy(holdPos);
      } else {
        rig.ball.position.set(holdPos.x * (1 - fly), holdPos.y + Math.sin(fly * Math.PI) * 0.72, holdPos.z + fly * 1.15);
        rig.ball.rotation.x = -fly * TAU * 3;
      }
      break;
    }

    case 'enterrada_duas_maos': {
      const dip = bell(t, 0.0, 0.22);
      const air = bell(t, 0.18, 0.90);
      const cock = bell(t, 0.22, 0.58);
      const slam = smoothstep(0.52, 0.68, t) * (1 - smoothstep(0.80, 0.96, t));

      rig.root.position.y = air * 1.32; // antes: 0.74 -> 1.12 (salto mais alto para cravar de cima para baixo!)
      rig.hips.position.y = 0.88 - dip * 0.22;
      rig.torso.rotation.x = dip * 0.28 - cock * 0.32 + slam * 0.42;

      // Joelhos dobrados atras no salto
      rig.hipL.rotation.x = -dip * 0.6 + air * 0.22;
      rig.hipR.rotation.x = -dip * 0.6 + air * 0.30;
      rig.kneeL.rotation.x = dip * 1.1 + air * 0.95;
      rig.kneeR.rotation.x = dip * 1.1 + air * 1.05;

      // Duas maos aduzidas segurando firme a bola atras da cabeca -> cravam com forca!
      const armX = -0.8 - cock * 2.35 - slam * 1.35;
      const overhead = smoothstep(0.18, 0.42, t);
      rig.shoulderL.rotation.x = armX;
      rig.shoulderR.rotation.x = armX;
      rig.shoulderL.rotation.y = -0.20 * (1 - overhead * 0.5);
      rig.shoulderR.rotation.y = 0.20 * (1 - overhead * 0.5);
      rig.shoulderL.rotation.z = -0.10 * (1 - overhead) + 0.18 * overhead;
      rig.shoulderR.rotation.z = 0.10 * (1 - overhead) - 0.18 * overhead;
      rig.elbowL.rotation.x = -0.85 * cock - 0.18;
      rig.elbowR.rotation.x = -0.85 * cock - 0.18;

      rig.ball.visible = true;
      const pL = getPalmInRoot(rig, rig.wristL, -0.09);
      const pR = getPalmInRoot(rig, rig.wristR, -0.09);
      const mid = pL.add(pR).multiplyScalar(0.5);
      const drop = smoothstep(0.64, 0.98, t);
      if (drop <= 0.01) {
        rig.ball.position.copy(mid);
      } else {
        rig.ball.position.set(mid.x * (1 - drop), Math.max(0.122, mid.y - drop * drop * 2.1), mid.z + 0.06);
      }
      break;
    }

    case 'enterrada_tabela_uma_mao': {
      // 1) Joga na tabela (0.08..0.32) -> 2) Salta e pega com 1 mao no ar (0.48..0.68) -> 3) Enterra!
      const toss = bell(t, 0.05, 0.30);
      const air = bell(t, 0.28, 0.92);
      const slam = smoothstep(0.58, 0.72, t) * (1 - smoothstep(0.84, 0.98, t));

      rig.root.position.y = air * 1.35; // antes: 0.76 -> 1.14 (salto mais alto para cravar de cima para baixo!)
      rig.hips.position.y = 0.88 - bell(t, 0.18, 0.32) * 0.20;
      rig.torso.rotation.x = -air * 0.18 + slam * 0.36;
      rig.torso.rotation.y = -air * 0.28 + slam * 0.45;

      rig.hipL.rotation.x = -air * 0.45;
      rig.kneeL.rotation.x = air * 0.85;
      rig.hipR.rotation.x = air * 0.25;
      rig.kneeR.rotation.x = air * 0.95;

      // Mao direita joga, estende alto para pegar o rebote e crava
      rig.shoulderR.rotation.x = -1.2 * toss - 2.85 * air + slam * 1.15;
      rig.shoulderR.rotation.z = -0.25 * air;
      rig.elbowR.rotation.x = -0.45 * toss - 0.18;

      rig.shoulderL.rotation.x = -0.65 * air;
      rig.shoulderL.rotation.z = 0.65 * air;
      rig.elbowL.rotation.x = -0.65;

      rig.ball.visible = true;
      const pR = getPalmInRoot(rig, rig.wristR, -0.10, 0, 0.06);
      if (t < 0.20) {
        // Segurando na palma direita antes de jogar na tabela
        rig.ball.position.copy(pR);
      } else if (t < 0.48) {
        // Bola sai exatamente da palma direita -> bate na tabela a frente (+Z) -> volta direto para a palma direita no ar!
        const u = (t - 0.20) / 0.28;
        const hitBoard = Math.sin(u * Math.PI);
        rig.ball.position.set(pR.x, pR.y + hitBoard * 0.68, pR.z + hitBoard * 0.62);
        rig.ball.rotation.x = -u * TAU * 2;
      } else if (t < 0.70) {
        // Agarrada firme na palma direita durante a cravada!
        rig.ball.position.copy(pR);
      } else {
        const d = (t - 0.70) / 0.30;
        rig.ball.position.set(pR.x, Math.max(0.122, pR.y - d * d * 2.1), pR.z + 0.06);
      }
      break;
    }

    case 'enterrada_jordan': {
      // AIR JORDAN: flutua no ar com mao direita estendida atras carregando a bola num arco -> crava no aro -> fica pendurado 2s balancando -> solta e aterrissa!
      const dip = bell(t, 0.0, 0.09);
      const flight = smoothstep(0.07, 0.26, t);
      const slam = smoothstep(0.24, 0.31, t);
      const hangPhase = clamp01((t - 0.31) / 0.59); // 0.31..0.90 (~2.0s pendurado no aro!)
      const drop = smoothstep(0.90, 0.97, t);
      const landImpact = bell(t, 0.94, 1.0);

      if (t < 0.31) {
        // Fase 1: Decolagem explosiva + voo flutuante estilo Jumpman + arco da mao direita ate o aro!
        const rise = Math.sin(flight * Math.PI * 0.5);
        rig.root.position.y = rise * 1.36; // antes: 1.04 -> 1.18 (voo mais alto antes de cravar para baixo no aro!)
        rig.hips.position.y = 0.88 - dip * 0.24;
        if (rig.abdomen) rig.abdomen.rotation.x = dip * 0.18 - rise * 0.16 + slam * 0.26;
        rig.torso.rotation.x = dip * 0.20 - rise * 0.18 + slam * 0.32;
        rig.torso.rotation.y = -rise * 0.38 * (1 - slam) + slam * 0.18;

        // Pernas abertas em voo (silhueta classica Air Jordan!)
        rig.hipL.rotation.x = -dip * 0.65 - rise * 0.62;
        rig.kneeL.rotation.x = dip * 1.15 + rise * 0.55;
        rig.hipR.rotation.x = -dip * 0.45 + rise * 0.48;
        rig.kneeR.rotation.x = dip * 0.95 + rise * 0.85;
        rig.ankleL.rotation.x = rise * 0.42;
        rig.ankleR.rotation.x = rise * 0.48;

        // Mao direita vai bem para tras carregando a bola e descreve um grande arco ate o aro!
        const cockBack = bell(t, 0.08, 0.27);
        rig.shoulderR.rotation.x = -0.75 - rise * 2.35 - cockBack * 0.65 + slam * 0.45;
        rig.shoulderR.rotation.z = -0.35 * cockBack - 0.10;
        rig.elbowR.rotation.x = -0.35 * (1 - rise * 0.6) - 0.10;
        rig.wristR.rotation.x = -0.25 * cockBack + slam * 0.65;

        // Braco esquerdo aberto equilibrando no voo e subindo para agarrar o aro na cravada
        rig.shoulderL.rotation.x = -0.55 * rise - slam * 2.40;
        rig.shoulderL.rotation.z = 0.78 * rise * (1 - slam) + 0.14 * slam;
        rig.elbowL.rotation.x = -0.45 * (1 - slam) - 0.15;

        rig.ball.visible = true;
        const pR = getPalmInRoot(rig, rig.wristR, -0.10, 0, 0.05);
        rig.ball.position.copy(pR);
      } else if (t < 0.90) {
        // Fase 2: PENDURADO NO ARO POR 2 SEGUNDOS com balanco pendular natural das pernas e tronco!
        const swing = Math.sin(hangPhase * Math.PI * 2.6) * Math.exp(-hangPhase * 1.15);
        rig.root.position.y = 0.96;
        rig.hips.position.y = 0.88;
        rig.hips.position.z = swing * 0.12;
        if (rig.abdomen) rig.abdomen.rotation.x = -0.06 + swing * 0.18;
        rig.torso.rotation.x = -0.08 + swing * 0.12;
        rig.head.rotation.x = -0.22;

        // Pernas dobradas balancando livremente no ar
        rig.hipL.rotation.x = -0.28 + swing * 0.42;
        rig.hipR.rotation.x = -0.20 + swing * 0.46;
        rig.kneeL.rotation.x = 0.72 + Math.max(0, -swing) * 0.30;
        rig.kneeR.rotation.x = 0.82 + Math.max(0, -swing) * 0.28;
        rig.ankleL.rotation.x = 0.35;
        rig.ankleR.rotation.x = 0.35;

        // Ambas as maos firmes segurando o aro la em cima!
        rig.shoulderL.rotation.x = -2.98 - swing * 0.14;
        rig.shoulderR.rotation.x = -2.98 - swing * 0.14;
        rig.shoulderL.rotation.z = 0.14;
        rig.shoulderR.rotation.z = -0.14;
        rig.elbowL.rotation.x = -0.18;
        rig.elbowR.rotation.x = -0.18;

        rig.ball.visible = false;
      } else {
        // Fase 3: Solta o aro, cai e amortece a aterrissagem com estilo!
        const dropEase = drop * drop;
        rig.root.position.y = 0.96 * (1 - dropEase);
        rig.hips.position.y = 0.88 - landImpact * 0.22;
        if (rig.abdomen) rig.abdomen.rotation.x = landImpact * 0.16;
        rig.torso.rotation.x = landImpact * 0.18;

        rig.hipL.rotation.x = -0.22 * (1 - drop) - landImpact * 0.58;
        rig.hipR.rotation.x = -0.18 * (1 - drop) - landImpact * 0.58;
        rig.kneeL.rotation.x = 0.45 * (1 - drop) + landImpact * 1.05;
        rig.kneeR.rotation.x = 0.48 * (1 - drop) + landImpact * 1.05;

        const armRelease = smoothstep(0.90, 0.98, t);
        rig.shoulderL.rotation.x = -2.95 * (1 - armRelease) - 0.12 * armRelease;
        rig.shoulderR.rotation.x = -2.95 * (1 - armRelease) - 0.12 * armRelease;
        rig.shoulderL.rotation.z = 0.14 + armRelease * 0.22;
        rig.shoulderR.rotation.z = -0.14 - armRelease * 0.22;
        rig.elbowL.rotation.x = -0.18 - armRelease * 0.28;
        rig.elbowR.rotation.x = -0.18 - armRelease * 0.28;

        rig.ball.visible = false;
      }
      break;
    }

    case 'enterrada_debaixo_perna': {
      // Salta -> levanta perna direita bem alto -> passa bola por baixo da coxa (dir -> esq) -> enterra com a mao esquerda!
      const dip = bell(t, 0.0, 0.18);
      const air = bell(t, 0.16, 0.92);
      const passPhase = bell(t, 0.30, 0.58);
      const slam = smoothstep(0.62, 0.76, t) * (1 - smoothstep(0.86, 0.98, t));

      rig.root.position.y = air * 1.36; // antes: 0.84 -> 1.16 (salto mais alto para cravar de cima para baixo!)
      rig.hips.position.y = 0.88 - dip * 0.22;
      rig.torso.rotation.x = passPhase * 0.38 - slam * 0.10;

      // Perna direita sobe bem alta para passar a bola por baixo da coxa!
      rig.hipR.rotation.x = -passPhase * 1.45 - air * 0.25;
      rig.kneeR.rotation.x = passPhase * 1.15 + air * 0.35;
      rig.hipL.rotation.x = air * 0.22;
      rig.kneeL.rotation.x = air * 0.55;

      // Mao direita mergulha por fora/baixo da coxa direita
      rig.shoulderR.rotation.x = -0.95 * passPhase - 0.25;
      rig.shoulderR.rotation.z = -0.10 + passPhase * 0.38;
      rig.elbowR.rotation.x = -0.75 * passPhase - 0.25;

      // Mao esquerda recebe por baixo da perna e sobe explodindo na enterrada!
      rig.shoulderL.rotation.x = -0.85 * passPhase - 2.95 * smoothstep(0.50, 0.68, t) + slam * 1.25;
      rig.shoulderL.rotation.z = 0.18 - passPhase * 0.30;
      rig.elbowL.rotation.x = -0.85 * passPhase - 0.15;

      rig.ball.visible = true;
      const pR = getPalmInRoot(rig, rig.wristR, -0.10, 0, 0.05);
      const pL = getPalmInRoot(rig, rig.wristL, -0.10, 0, 0.05);
      if (t < 0.34) {
        // Bola colada na palma direita na subida
        rig.ball.position.copy(pR);
      } else if (t < 0.52) {
        // Troca direta da palma direita para a palma esquerda por baixo da coxa direita!
        const u = (t - 0.34) / 0.18;
        rig.ball.position.lerpVectors(pR, pL, u);
      } else if (t < 0.74) {
        // Bola colada na palma esquerda ate a cravada no aro!
        rig.ball.position.copy(pL);
      } else {
        const d = (t - 0.74) / 0.26;
        rig.ball.position.set(pL.x, Math.max(0.122, pL.y - d * d * 2.15), pL.z + 0.06);
      }
      break;
    }

    case 'enterrada_costas_180': {
      // Salta de frente -> gira 180° no ar -> crava de costas com as duas maos para tras!
      const dip = bell(t, 0.0, 0.20);
      const air = bell(t, 0.18, 0.92);
      const spin = smoothstep(0.22, 0.64, t) * Math.PI; // 0 -> 180 graus!
      const slam = smoothstep(0.58, 0.74, t) * (1 - smoothstep(0.86, 0.98, t));

      rig.root.position.y = air * 1.28; // antes: 0.78 (elevado para cravar de costas claramente acima do aro!)
      rig.root.rotation.y = spin;
      rig.hips.position.y = 0.88 - dip * 0.22;
      rig.torso.rotation.x = dip * 0.25 - air * 0.32 - slam * 0.22; // arqueia para tras para cravar de costas

      rig.hipL.rotation.x = air * 0.25 - dip * 0.55;
      rig.hipR.rotation.x = air * 0.32 - dip * 0.55;
      rig.kneeL.rotation.x = dip * 1.05 + air * 0.90;
      rig.kneeR.rotation.x = dip * 1.05 + air * 1.00;

      // Duas maos aduzidas segurando firme a bola no giro 180° e cravando para tras!
      const armUp = smoothstep(0.24, 0.66, t);
      rig.shoulderL.rotation.x = -0.75 - armUp * 2.50 - slam * 0.25;
      rig.shoulderR.rotation.x = -0.75 - armUp * 2.50 - slam * 0.25;
      rig.shoulderL.rotation.y = -0.20 * (1 - armUp * 0.5);
      rig.shoulderR.rotation.y = 0.20 * (1 - armUp * 0.5);
      rig.shoulderL.rotation.z = -0.10 * (1 - armUp) + 0.18 * armUp;
      rig.shoulderR.rotation.z = 0.10 * (1 - armUp) - 0.18 * armUp;
      rig.elbowL.rotation.x = -0.55 * (1 - slam * 0.7);
      rig.elbowR.rotation.x = -0.55 * (1 - slam * 0.7);

      rig.ball.visible = true;
      const pL = getPalmInRoot(rig, rig.wristL, -0.09);
      const pR = getPalmInRoot(rig, rig.wristR, -0.09);
      const mid = pL.add(pR).multiplyScalar(0.5);
      const drop = smoothstep(0.72, 0.98, t);
      if (drop <= 0.01) {
        rig.ball.position.copy(mid);
      } else {
        rig.ball.position.set(mid.x, Math.max(0.122, mid.y - drop * drop * 2.15), mid.z);
      }
      break;
    }

    case 'comemoracao_vitoria_1': {
      // Explosiva 1: salto comemorativo com os dois punhos para o alto + rugido!
      const hop = bell(t, 0.15, 0.68);
      rig.root.position.y = hop * 0.42;
      rig.hips.position.y = 0.88 - bell(t, 0.0, 0.18) * 0.16;
      rig.torso.rotation.x = -0.22 * hop;
      rig.head.rotation.x = -0.28 * hop;

      rig.hipL.rotation.z = 0.16;
      rig.hipR.rotation.z = -0.16;
      rig.kneeL.rotation.x = hop * 0.75 + 0.15;
      rig.kneeR.rotation.x = hop * 0.75 + 0.15;

      const pump = 0.5 + 0.5 * Math.sin(t * TAU * 2);
      rig.shoulderL.rotation.x = -2.65 + pump * 0.25;
      rig.shoulderR.rotation.x = -2.65 + pump * 0.25;
      rig.shoulderL.rotation.z = 0.48;
      rig.shoulderR.rotation.z = -0.48;
      rig.elbowL.rotation.x = -0.55 - pump * 0.35;
      rig.elbowR.rotation.x = -0.55 - pump * 0.35;
      break;
    }

    case 'comemoracao_vitoria_2': {
      // Explosiva 2: duas batidas fortes no peito + abre os bracos em flexao triunfal!
      const beat = bell(t, 0.08, 0.28) + bell(t, 0.30, 0.50);
      const flex = smoothstep(0.54, 0.72, t) * (1 - smoothstep(0.88, 1.0, t));

      rig.hips.position.y = 0.85 - flex * 0.06;
      rig.torso.rotation.x = -0.18 * flex;
      rig.hipL.rotation.z = 0.18;
      rig.hipR.rotation.z = -0.18;
      rig.kneeL.rotation.x = 0.32 + flex * 0.22;
      rig.kneeR.rotation.x = 0.32 + flex * 0.22;

      rig.shoulderL.rotation.x = -0.95 * beat - 0.35 * flex - 0.2;
      rig.shoulderR.rotation.x = -0.95 * beat - 0.35 * flex - 0.2;
      rig.shoulderL.rotation.z = -0.35 * beat + 1.35 * flex + 0.25;
      rig.shoulderR.rotation.z = 0.35 * beat - 1.35 * flex - 0.25;
      rig.elbowL.rotation.x = -1.65 * beat - 1.25 * flex - 0.35;
      rig.elbowR.rotation.x = -1.65 * beat - 1.25 * flex - 0.35;
      break;
    }

    case 'comemoracao_vitoria_3': {
      // Explosiva 3: salto girando 360° com bracos abertos celebrando o titulo!
      const air = bell(t, 0.12, 0.84);
      rig.root.position.y = air * 0.48;
      rig.root.rotation.y = smoothstep(0.12, 0.84, t) * TAU;
      rig.torso.rotation.x = -0.16 * air;

      rig.kneeL.rotation.x = air * 0.65 + 0.15;
      rig.kneeR.rotation.x = air * 0.65 + 0.15;
      rig.shoulderL.rotation.z = 1.45 * air + 0.35;
      rig.shoulderR.rotation.z = -1.45 * air - 0.35;
      rig.shoulderL.rotation.x = -1.85 * air - 0.2;
      rig.shoulderR.rotation.x = -1.85 * air - 0.2;
      rig.elbowL.rotation.x = -0.35;
      rig.elbowR.rotation.x = -0.35;
      break;
    }

    case 'comemoracao_cesta': {
      // Contida: soco curto confiante com a mao direita + aceno de cabeca
      const pump = bell(t, 0.20, 0.72);
      rig.hips.position.y = 0.88 - pump * 0.03;
      rig.torso.rotation.y = -0.14 * pump;
      rig.head.rotation.x = Math.sin(t * TAU * 2) * 0.09;

      rig.hipL.rotation.z = 0.09;
      rig.hipR.rotation.z = -0.09;
      rig.kneeL.rotation.x = 0.22;
      rig.kneeR.rotation.x = 0.22;

      rig.shoulderR.rotation.x = -0.65 - pump * 0.85;
      rig.shoulderR.rotation.z = -0.22;
      rig.elbowR.rotation.x = -1.15 - pump * 0.35;

      rig.shoulderL.rotation.z = 0.18;
      rig.elbowL.rotation.x = -0.45;
      break;
    }

    case 'comemoracao_toco': {
      // Media: gesto de "nao passa aqui" (balanco de mao/dedo elevado) + postura firme
      const wag = Math.sin(t * TAU * 3);
      rig.hips.position.y = 0.86;
      rig.torso.rotation.y = 0.16;
      rig.head.rotation.y = wag * 0.14;

      rig.hipL.rotation.z = 0.14;
      rig.hipR.rotation.z = -0.14;
      rig.kneeL.rotation.x = 0.28;
      rig.kneeR.rotation.x = 0.28;

      rig.shoulderR.rotation.x = -1.75;
      rig.shoulderR.rotation.z = -0.25 + wag * 0.18;
      rig.elbowR.rotation.x = -0.85;
      rig.wristR.rotation.z = wag * 0.45;

      // Mao esquerda na cintura
      rig.shoulderL.rotation.z = 0.55;
      rig.shoulderL.rotation.x = -0.25;
      rig.elbowL.rotation.x = -1.15;
      break;
    }
  }
}
