import * as THREE from 'three';
import { createNbuOfficialPlayer } from '../models/playerNbuModel.js';
import {
  ANIMATION_CATALOG,
  applyAnimationPose,
  captureRigPose,
  blendRigFromSnapshot,
} from '../animations/playerAnimations.js';
import { createBasketballTexture, SKIN_TONES } from '../textures/playerTextures.js';
import { HAIR_COLORS } from '../models/playerHairStyles.js';
import { resolveMatchKits } from '../data/clubs.js';
import { COURT_BOUNDS, buildCourtEnvironment } from './courts.js';
import {
  loadCustomPack,
  parseCustomGlb,
  instantiateCustomGlb,
  loadGlbSpriteTexture,
  createClubRecoloredTexture,
  resolveClubKitColors,
} from '../models/customGlbStore.js';

function animDuration(id) {
  const m = ANIMATION_CATALOG.find((a) => a.id === id);
  return m ? m.duration : 1.0;
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * Math.min(1, t);
}

export class NbuMatchEngine {
  constructor({
    container,
    homeClub,
    awayClub,
    mode = 'oficial',
    format = '5v5',
    halfDurationSeconds = 120,
    renderFilter = 'ps2',
    cameraMode = 'live',
    courtReflection = true,
    sfxEnabled = true,
    sfxVolume = 1.0,
    difficulty = 'normal',
    demoMode = false,
    callbacks = {},
  }) {
    this.container = container;
    this.homeClub = homeClub;
    this.awayClub = awayClub;
    this.mode = mode; // 'oficial' | 'clandestino'
    this.format = format; // '1v1' | '3v3' | '5v5'
    this.halfDurationSeconds = Math.max(30, halfDurationSeconds);
    this.renderFilter = renderFilter; // 'clean' | 'pixel' | 'psx' | 'ps2'
    this.cameraMode = cameraMode; // 'lateral' | 'jogo' | 'live'
    this.courtReflection = courtReflection;
    this.sfxEnabled = sfxEnabled;
    this.sfxVolume = sfxVolume;
    this.difficulty = difficulty;
    this.demoMode = demoMode;
    this.callbacks = callbacks;
    this.cameraTarget = new THREE.Vector3(0, 1.35, 0);
    this._tmpBallWorld = new THREE.Vector3();

    this.disposed = false;
    this.paused = false;
    this.finished = false;

    this.score = { home: 0, away: 0 };
    this.matchStats = {
      home: { pts2: 0, pts3: 0, dunks: 0, assists: 0, steals: 0, blocks: 0, rebounds: 0, fouls: 0 },
      away: { pts2: 0, pts3: 0, dunks: 0, assists: 0, steals: 0, blocks: 0, rebounds: 0, fouls: 0 },
    };
    this.lastPass = { passerId: null, receiverId: null, team: null, time: -99 };
    this.half = 1; // Formato NCAA: 2 tempos (1º Tempo e 2º Tempo)
    this.clockSeconds = this.halfDurationSeconds;
    this.crowdHype = 0;
    this.bannerTimer = 0;
    this.elapsedTime = 0;

    // Estado oficial das regras NCAA (ativas no Modo Oficial; no Clandestino apenas Out of Bounds + Inbound)
    this.ncaa = {
      possessionTeam: 'home',
      shotClock: 30.0,        // Shot Clock oficial NCAA: 30s (20s no rebote ofensivo)
      backcourtTimer: 0.0,    // Regra dos 10 segundos NCAA para cruzar o meio da quadra
      crossedHalfCourt: false,// Controle de violacao de Backcourt (volta de bola)
      keyTimer: 0.0,          // Regra dos 3 segundos ofensivos no garrafao
      fouls: { home: 0, away: 0 }, // Faltas coletivas (7a = Bonus, 10a = Double Bonus)
    };

    // Estado de Tip-Off (Bola ao Alto com juiz e countdown 3-2-1)
    this.tipOff = {
      active: false,
      phase: 'countdown', // 'countdown' | 'toss' | 'landing'
      countdown: 3.0,
      lastBeepSec: 4,
      tossElapsed: 0,
      homeJumperId: null,
      awayJumperId: null,
      homeJumped: false,
      homeAction: null, // 'grab' | 'tap_near' | 'tap_far'
      awayJumped: false,
      awayJumpDelay: 0.24,
      awayAction: 'tap_near',
      winnerId: null,
    };

    // Estado de carga do botao D no garrafao (toque curto = arremesso; segurar 1.5s..2.5s = enterrada!)
    this.dunkCharge = {
      active: false,
      holdTime: 0,
    };

    // Estado de Sprint por toques repetidos em W (segurar W = corrida constante; apertar varias vezes = super sprint!)
    this.sprintTap = {
      lastTapTime: -10,
      burstTimer: 0,
    };

    // Estado de reposicao de fundo de quadra / lateral (2 fases: 'setup' organico + 'ready' 5s NCAA)
    this.scoringPause = false;
    this.inbound = {
      active: false,
      phase: 'ready', // 'setup' | 'ready'
      setupTimer: 0,
      kind: 'baseline_score', // 'baseline_score' | 'baseline_oob' | 'sideline'
      team: 'home',
      playerId: null,
      inX: 0,
      inZ: 0,
      inFacing: 0,
      timer: 5.0,
      aiDelay: 0.75,
    };

    // Input (Setas + ASDQWE)
    this.keys = new Set();
    this.justPressed = new Set();
    this.justReleased = new Set();

    // Estado de mira de passe ao segurar S (nao toca ate largar!)
    this.passAim = {
      active: false,
      key: null,
      withE: false,
      holdTime: 0,
      bounceTimer: 0,
      targetId: null,
      aimDir: new THREE.Vector3(1, 0, 0),
    };

    // Tabelinha (E+S / E+A) janela de 3 segundos
    this.tabelinha = { runnerId: null, timer: 0 };

    this.kits = resolveMatchKits(this.homeClub, this.awayClub);

    // Efeitos sonoros oficiais por tipo de pontuacao (src/sounds/effects/)
    this.sfxTwoPoints = new Audio('./src/sounds/effects/two_points.mp3');
    this.sfxTwoPoints.preload = 'auto';
    this.sfxTwoPoints.volume = 1.0;
    this.sfxThreePoints = new Audio('./src/sounds/effects/three_points.mp3');
    this.sfxThreePoints.preload = 'auto';
    this.sfxThreePoints.volume = 1.0;
    this.sfxDunk = new Audio('./src/sounds/effects/dunk.mp3');
    this.sfxDunk.preload = 'auto';
    this.sfxDunk.volume = 1.0;
    this.sfxHoop = new Audio('./src/sounds/effects/hoop.mp3');
    this.sfxHoop.preload = 'auto';
    this.sfxHoop.volume = 0.72;
    this.sfxBlock = new Audio('./src/sounds/effects/block.mp3');
    this.sfxBlock.preload = 'auto';
    this.sfxBlock.volume = 0.28;
    this.sfxSteal = new Audio('./src/sounds/effects/steal.mp3');
    this.sfxSteal.preload = 'auto';
    this.sfxSteal.volume = 0.28;
    this.sfxSupportersNormal = new Audio('./src/sounds/effects/supporters_normal.mp3');
    this.sfxSupportersNormal.preload = 'auto';
    this.sfxSupportersNormal.volume = 0.85;
    this.sfxSupportersWow = new Audio('./src/sounds/effects/supporters_wow.mp3');
    this.sfxSupportersWow.preload = 'auto';
    this.sfxSupportersWow.volume = 0.95;
    this.sfxSneakerRun = new Audio('./src/sounds/effects/sneaker_run.mp3');
    this.sfxSneakerRun.preload = 'auto';
    this.sfxSneakerRun.volume = 0.42;
    this.sfxSneakerReception = new Audio('./src/sounds/effects/sneaker_reception.mp3');
    this.sfxSneakerReception.preload = 'auto';
    this.sfxSneakerReception.volume = 0.50;
    this.sfxBounce = new Audio('./src/sounds/effects/bouncing_ball.mp3');
    this.sfxBounce.preload = 'auto';
    this.sfxBounce.volume = 0.32;
    this.sfxCountdownBeep = new Audio('./src/sounds/effects/countdown_beep.wav');
    this.sfxCountdownBeep.preload = 'auto';
    this.sfxCountdownBeep.volume = 0.72;
    this.sfxWhistle = new Audio('./src/sounds/effects/referee_whistle.wav');
    this.sfxWhistle.preload = 'auto';
    this.sfxWhistle.volume = 0.78;
    this.sfxBuzzer = new Audio('./src/sounds/effects/buzzer_end.wav');
    this.sfxBuzzer.preload = 'auto';
    this.sfxBuzzer.volume = 0.85;
    this.sfxEndgame = new Audio('./src/sounds/effects/endgame.mp3');
    this.sfxEndgame.preload = 'auto';
    this.sfxEndgame.volume = 0.90;
    this.sneakerRunCooldown = 0;
    this.sneakerReceptionCooldown = 0;

    this._initScene();
    this._initCourt();
    this._initReflection();
    this._initPostProcessing();
    this._initEntities();
    this._applyCustomGlbIfEnabled();
    this._initReferee();
    this._bindEvents();
    this.setRenderFilter(this.renderFilter);
    this.setCourtReflection(this.courtReflection);
    if (this.demoMode) {
      this._resetPossession('home', '');
    } else {
      const kitMsg = this.kits.awaySwapped
        ? `${this.awayClub.sigla} de Uniforme Reserva — Prepare-se para o Tip-Off!`
        : '';
      this._startTipOff(kitMsg);
    }

    this._lastTime = performance.now();
    this._loop = this._loop.bind(this);
    this._rafId = requestAnimationFrame(this._loop);
  }

  _initScene() {
    const isCyber = this.mode === 'clandestino';
    const isSuburb = this.mode === 'suburbio';
    this.scene = new THREE.Scene();
    const bgHex = isCyber ? '#0a0616' : isSuburb ? '#d97a54' : '#121826';
    const fogHex = isCyber ? '#140a24' : isSuburb ? '#c97654' : '#121826';
    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.Fog(
      fogHex,
      isCyber ? 32 : isSuburb ? 36 : 24,
      isCyber ? 132 : isSuburb ? 115 : 52
    );

    this.camera = new THREE.PerspectiveCamera(
      40,
      this.container.clientWidth / Math.max(1, this.container.clientHeight),
      0.1,
      isCyber ? 220 : isSuburb ? 165 : 100
    );
    this.camera.position.set(0, 8.8, 13.8);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = isCyber ? 1.12 : isSuburb ? 1.06 : 1.08;
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    // Iluminacao contrastada do ginasio, fim de tarde no bairro ou rooftop cyberpunk
    const hemi = new THREE.HemisphereLight(
      isCyber ? '#67e8f9' : isSuburb ? '#fde68a' : '#fff9f0',
      isCyber ? '#1e1b4b' : isSuburb ? '#573b2c' : '#4a3525',
      isCyber ? 0.72 : isSuburb ? 0.92 : 0.95
    );
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(
      isCyber ? '#f0abfc' : isSuburb ? '#ffd199' : '#fff8ed',
      isCyber ? 1.65 : isSuburb ? 2.10 : 1.95
    );
    sun.position.set(isSuburb ? -10 : -4, isSuburb ? 11 : 15, isSuburb ? 7 : 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 36;
    sun.shadow.camera.left = -16.5;
    sun.shadow.camera.right = 16.5;
    sun.shadow.camera.top = 11;
    sun.shadow.camera.bottom = -11;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    if (isCyber) {
      const cyanSpot = new THREE.PointLight('#22d3ee', 2.4, 24);
      cyanSpot.position.set(-7, 6.5, 2);
      const pinkSpot = new THREE.PointLight('#ec4899', 2.4, 24);
      pinkSpot.position.set(7, 6.5, 2);
      this.scene.add(cyanSpot, pinkSpot);
    } else {
      const fill = new THREE.DirectionalLight('#dbeafe', 0.65);
      fill.position.set(8, 10, -6);
      this.scene.add(fill);
    }
  }

  _initCourt() {
    this.court = buildCourtEnvironment({
      club: this.homeClub,
      awayClub: this.awayClub,
      mode: this.mode,
    });
    this.scene.add(this.court.group);
  }

  _initReflection() {
    const isCyber = this.mode === 'clandestino';
    this.mirrorCamera = new THREE.PerspectiveCamera(40, this.camera.aspect, 0.1, isCyber ? 220 : 100);
    this.reflectionRT = new THREE.WebGLRenderTarget(640, 360, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
    });

    const refW = COURT_BOUNDS.halfLength * 2 + 1.4;
    const refD = COURT_BOUNDS.halfWidth * 2 + 1.4;
    this.mirrorMatrix = new THREE.Matrix4();
    this.reflectionMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: {
        uReflectionMap: { value: this.reflectionRT.texture },
        uOpacity: { value: isCyber ? 0.24 : 0.30 },
        uMirrorMatrix: { value: this.mirrorMatrix },
      },
      vertexShader: `
        uniform mat4 uMirrorMatrix;
        varying vec4 vMirrorClip;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vMirrorClip = uMirrorMatrix * worldPos;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform sampler2D uReflectionMap;
        uniform float uOpacity;
        varying vec4 vMirrorClip;
        varying vec2 vUv;
        void main() {
          vec2 refUV = (vMirrorClip.xy / vMirrorClip.w) * 0.5 + 0.5;
          if (refUV.x < 0.0 || refUV.x > 1.0 || refUV.y < 0.0 || refUV.y > 1.0) discard;
          vec4 refl = texture2D(uReflectionMap, clamp(refUV, 0.002, 0.998));
          // Suaviza levemente nas bordas da quadra e destaca brilho do verniz
          float edgeX = smoothstep(0.0, 0.03, vUv.x) * smoothstep(1.0, 0.97, vUv.x);
          float edgeY = smoothstep(0.0, 0.03, vUv.y) * smoothstep(1.0, 0.97, vUv.y);
          float luma = dot(refl.rgb, vec3(0.299, 0.587, 0.114));
          float alpha = uOpacity * edgeX * edgeY * (0.65 + 0.55 * luma);
          gl_FragColor = vec4(refl.rgb * 1.06, clamp(alpha, 0.0, 0.48));
        }
      `,
    });

    this.reflectionMesh = new THREE.Mesh(new THREE.PlaneGeometry(refW, refD), this.reflectionMat);
    this.reflectionMesh.rotation.x = -Math.PI / 2;
    this.reflectionMesh.position.y = 0.008;
    this.reflectionMesh.renderOrder = 2;
    this.scene.add(this.reflectionMesh);
  }

  _initPostProcessing() {
    this.postRT = new THREE.WebGLRenderTarget(640, 360, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
    });
    this.postScene = new THREE.Scene();
    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.postMat = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tDiffuse: { value: this.postRT.texture },
        uMode: { value: 0 }, // 0=clean, 1=pixel, 2=psx, 3=ps2
        uResolution: { value: new THREE.Vector2(640, 360) },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform int uMode;
        uniform vec2 uResolution;
        uniform float uTime;
        varying vec2 vUv;

        // Matriz Bayer 4x4 classica do PlayStation 1 (dithering ordenado)
        float bayer4x4(vec2 p) {
          vec2 f = mod(floor(p), 4.0);
          int idx = int(f.x) + int(f.y) * 4;
          if (idx == 0)  return  0.0 / 16.0;
          if (idx == 1)  return  8.0 / 16.0;
          if (idx == 2)  return  2.0 / 16.0;
          if (idx == 3)  return 10.0 / 16.0;
          if (idx == 4)  return 12.0 / 16.0;
          if (idx == 5)  return  4.0 / 16.0;
          if (idx == 6)  return 14.0 / 16.0;
          if (idx == 7)  return  6.0 / 16.0;
          if (idx == 8)  return  3.0 / 16.0;
          if (idx == 9)  return 11.0 / 16.0;
          if (idx == 10) return  1.0 / 16.0;
          if (idx == 11) return  9.0 / 16.0;
          if (idx == 12) return 15.0 / 16.0;
          if (idx == 13) return  7.0 / 16.0;
          if (idx == 14) return 13.0 / 16.0;
          return 5.0 / 16.0;
        }

        // ACES Filmic Tone Mapping + sRGB (mesma exposicao exata do Low-Poly HD sem estourar o branco!)
        vec3 toSRGB(vec3 lin) {
          vec3 x = max(lin, 0.0) * 0.92;
          vec3 mapped = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
          return pow(clamp(mapped, 0.0, 1.0), vec3(1.0 / 2.2));
        }

        void main() {
          vec3 col = toSRGB(texture2D(tDiffuse, vUv).rgb);

          if (uMode == 1) {
            // BORDAS PIXELADAS: exposicao identica ao HD com destaque sutil nas bordas pixeladas
            vec2 px = 1.0 / uResolution;
            vec3 cL = toSRGB(texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb);
            vec3 cR = toSRGB(texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb);
            vec3 cU = toSRGB(texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb);
            vec3 cD = toSRGB(texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb);
            float edge = length(cR - cL) + length(cU - cD);
            col = mix(col, col * 0.70, smoothstep(0.38, 1.0, edge) * 0.40);
          } else if (uMode == 2) {
            // PSX / PS1 RETRO: resolucao baixa + Bayer 4x4 dithering + quantizacao 5-bit (32 niveis) + scanlines CRT
            vec2 pixCoord = vUv * uResolution;
            float dither = (bayer4x4(pixCoord) - 0.5) / 26.0;
            col = floor((col + dither) * 31.0 + 0.5) / 31.0;
            float scan = 0.95 + 0.05 * sin(pixCoord.y * 3.14159 * 2.0);
            col *= scan;
            vec2 centered = vUv * 2.0 - 1.0;
            float vig = 1.0 - dot(centered, centered) * 0.10;
            col *= vig;
          } else if (uMode == 3) {
            // PS2 / ARCADE 2000s: bloom dourado equilibrado nas luzes + saturacao arcade + interlace 480i sutil
            vec2 px = 2.0 / uResolution;
            vec3 b1 = toSRGB(texture2D(tDiffuse, vUv + vec2(px.x, px.y)).rgb);
            vec3 b2 = toSRGB(texture2D(tDiffuse, vUv + vec2(-px.x, px.y)).rgb);
            vec3 b3 = toSRGB(texture2D(tDiffuse, vUv + vec2(px.x, -px.y)).rgb);
            vec3 b4 = toSRGB(texture2D(tDiffuse, vUv + vec2(-px.x, -px.y)).rgb);
            vec3 blur = (b1 + b2 + b3 + b4) * 0.25;
            vec3 bloom = max(blur - vec3(0.68), vec3(0.0)) * 0.42;
            col += bloom * vec3(1.06, 1.00, 0.90);
            float luma = dot(col, vec3(0.299, 0.587, 0.114));
            col = mix(vec3(luma), col, 1.12);
            float interlace = 0.98 + 0.02 * sin(vUv.y * uResolution.y * 3.14159 + uTime * 8.0);
            col *= interlace;
          }

          gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        }
      `,
    });

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMat);
    this.postScene.add(quad);
  }

  setRenderFilter(filterKey) {
    this.renderFilter = filterKey || 'clean';
    const aspect = Math.max(1, this.container.clientWidth) / Math.max(1, this.container.clientHeight);

    let modeIdx = 0;
    let targetH = 0;
    let nearest = false;
    if (this.renderFilter === 'pixel') {
      modeIdx = 1;
      targetH = 270;
      nearest = true;
    } else if (this.renderFilter === 'psx') {
      modeIdx = 2;
      targetH = 216;
      nearest = true;
    } else if (this.renderFilter === 'ps2') {
      modeIdx = 3;
      targetH = 420;
      nearest = false;
    }

    if (this.postMat && this.postRT) {
      this.postMat.uniforms.uMode.value = modeIdx;
      if (targetH > 0) {
        const targetW = Math.max(160, Math.round(targetH * aspect));
        this.postRT.setSize(targetW, targetH);
        const filt = nearest ? THREE.NearestFilter : THREE.LinearFilter;
        this.postRT.texture.minFilter = filt;
        this.postRT.texture.magFilter = filt;
        this.postRT.texture.needsUpdate = true;
        this.postMat.uniforms.uResolution.value.set(targetW, targetH);
      }
    }

    if (this.renderer && this.renderer.domElement) {
      this.renderer.domElement.style.imageRendering = nearest ? 'pixelated' : 'auto';
    }

    // No modo PS2 realca levemente o reflexo brilhante do verniz da quadra!
    if (this.reflectionMat) {
      const isCyber = this.mode === 'clandestino';
      const isSuburb = this.mode === 'suburbio';
      this.reflectionMat.uniforms.uOpacity.value = isSuburb
        ? 0.14
        : this.renderFilter === 'ps2'
        ? isCyber
          ? 0.28
          : 0.36
        : isCyber
        ? 0.22
        : 0.30;
    }
  }

  setCourtReflection(enabled) {
    this.courtReflection = Boolean(enabled);
    if (this.reflectionMesh) {
      // Quadra de cimento do bairro e totalmente fosca -> sem reflexo!
      this.reflectionMesh.visible = this.mode !== 'suburbio' && this.courtReflection;
    }
  }

  _renderReflectionPass() {
    if (this.mode === 'suburbio' || !this.courtReflection || !this.reflectionRT || !this.reflectionMesh) return;

    // Espelhar camera exatamente em relacao ao plano y = 0 da quadra
    this.mirrorCamera.fov = this.camera.fov;
    this.mirrorCamera.aspect = this.camera.aspect;
    this.mirrorCamera.near = this.camera.near;
    this.mirrorCamera.far = this.camera.far;
    this.mirrorCamera.updateProjectionMatrix();
    this.mirrorCamera.position.set(this.camera.position.x, -this.camera.position.y, this.camera.position.z);
    this.mirrorCamera.up.set(0, 1, 0);
    this.mirrorCamera.lookAt(this.cameraTarget.x, -this.cameraTarget.y, this.cameraTarget.z);
    this.mirrorCamera.updateMatrixWorld();
    this.mirrorMatrix.multiplyMatrices(this.mirrorCamera.projectionMatrix, this.mirrorCamera.matrixWorldInverse);
    this.reflectionMat.uniforms.uMirrorMatrix.value.copy(this.mirrorMatrix);

    // Esconder pisos, estruturas abaixo do rooftop e aneis de HUD durante o passe de reflexo
    const prevFloorVis = this.court.floor.visible;
    const prevOuterVis = this.court.outerFloor.visible;
    const underMeshes = this.court.underCourtMeshes || [];
    const prevUnderVis = underMeshes.map((m) => m.visible);
    const prevPassRingVis = this.passTargetRing ? this.passTargetRing.visible : false;
    const prevPlayerRings = this.players.map((p) => p.ring.visible);
    const prevPlayerNames = this.players.map((p) => (p.nameTag ? p.nameTag.visible : false));

    this.court.floor.visible = false;
    this.court.outerFloor.visible = false;
    for (const m of underMeshes) m.visible = false;
    this.reflectionMesh.visible = false;
    if (this.passTargetRing) this.passTargetRing.visible = false;
    for (const p of this.players) {
      p.ring.visible = false;
      if (p.nameTag) p.nameTag.visible = false;
    }

    this.renderer.setRenderTarget(this.reflectionRT);
    this.renderer.clear();
    this.renderer.render(this.scene, this.mirrorCamera);
    this.renderer.setRenderTarget(null);

    // Restaurar visibilidade original
    this.court.floor.visible = prevFloorVis;
    this.court.outerFloor.visible = prevOuterVis;
    underMeshes.forEach((m, idx) => {
      m.visible = prevUnderVis[idx];
    });
    this.reflectionMesh.visible = true;
    if (this.passTargetRing) this.passTargetRing.visible = prevPassRingVis;
    this.players.forEach((p, idx) => {
      p.ring.visible = prevPlayerRings[idx];
      if (p.nameTag) p.nameTag.visible = prevPlayerNames[idx];
    });
  }

  _renderFrame() {
    this._renderReflectionPass();

    if (this.renderFilter === 'clean' || !this.postRT || !this.postScene) {
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.scene, this.camera);
    } else {
      this.postMat.uniforms.uTime.value = this.elapsedTime;
      this.renderer.setRenderTarget(this.postRT);
      this.renderer.clear();
      this.renderer.render(this.scene, this.camera);
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.postScene, this.postCamera);
    }
  }

  _createAthlete({ id, slotIndex, team, club, kit, profile, isHumanControlled, startPos, facing }) {
    const model = createNbuOfficialPlayer({
      clubKey: club.key,
      kit,
      skinToneKey: profile.skin,
      hairStyle: profile.hair,
      hairColorKey: profile.hairColor,
      expression: 'focado',
      jerseyNumber: profile.num,
    });

    // Altura realista por posicao + fisico (impacta visualmente e na disputa do Tip-Off!)
    const posHeights = { PG: 1.88, SG: 1.95, SF: 2.01, PF: 2.07, C: 2.13 };
    const baseH = posHeights[profile.pos] || 1.98;
    const fisicoVal = (profile.stats && profile.stats.fisico) || 78;
    const height = Number((baseH + (fisicoVal - 75) * 0.0025).toFixed(2));
    model.group.scale.set(1, THREE.MathUtils.clamp(height / 1.98, 0.94, 1.09), 1);

    // Anchor externo controla posicao e direcao na quadra sem ser sobrescrito pelo resetRig das animacoes!
    const anchor = new THREE.Group();
    anchor.position.copy(startPos);
    anchor.rotation.y = facing;
    anchor.add(model.group);
    this.scene.add(anchor);

    const ringMat = new THREE.MeshBasicMaterial({
      color: '#facc15',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.54, 28), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(startPos.x, 0.02, startPos.z);
    ring.visible = isHumanControlled;
    this.scene.add(ring);

    // Etiqueta limpa e bem nitida (fonte Barlow Condensed semi-bold espacada, sem caixa e sem #, ex: Lucas 11)
    const tagCanvas = document.createElement('canvas');
    tagCanvas.width = 512;
    tagCanvas.height = 84;
    const tctx = tagCanvas.getContext('2d');
    const firstWord = (profile.nome || 'Atleta').split(' ')[0];
    const labelStr = `${firstWord}  ${profile.num}`;
    tctx.font = '600 46px "Barlow Condensed", "Segoe UI", Arial, sans-serif';
    if ('letterSpacing' in tctx) tctx.letterSpacing = '4px';
    tctx.textAlign = 'center';
    tctx.textBaseline = 'middle';
    tctx.lineJoin = 'round';
    tctx.strokeStyle = 'rgba(7, 13, 28, 0.90)';
    tctx.lineWidth = 6;
    tctx.strokeText(labelStr, 256, 44);
    tctx.fillStyle = '#ffffff';
    tctx.fillText(labelStr, 256, 44);

    const tagTex = new THREE.CanvasTexture(tagCanvas);
    tagTex.colorSpace = THREE.SRGBColorSpace;
    tagTex.anisotropy = 8;
    const nameTag = new THREE.Mesh(
      new THREE.PlaneGeometry(2.15, 0.35),
      new THREE.MeshBasicMaterial({ map: tagTex, transparent: true, depthWrite: false })
    );
    nameTag.rotation.x = -Math.PI / 2;
    nameTag.position.set(startPos.x, 0.028, startPos.z + 0.78);
    nameTag.visible = isHumanControlled;
    nameTag.renderOrder = 4;
    this.scene.add(nameTag);

    // Definir estilo comportamental realista do atleta (agressivo | estrategico | equilibrado)
    let style = profile.estilo;
    if (!style) {
      const st = profile.stats || {};
      if (slotIndex === 0 || (st.passe || 0) >= (st.ataque || 0) + 2) {
        style = 'estrategico';
      } else if (slotIndex === 1 || slotIndex === 2 || (st.velocidade || 0) >= 84) {
        style = 'agressivo';
      } else {
        style = 'equilibrado';
      }
    }

    return {
      id,
      slotIndex,
      team,
      club,
      name: profile.nome,
      stats: profile.stats || { ataque: 78, defesa: 78, velocidade: 78, fisico: 78, passe: 78 },
      height,
      posRole: profile.pos || 'SF',
      jumpY: 0,
      jumpVy: 0,
      style, // 'agressivo' | 'estrategico' | 'equilibrado'
      isHuman: isHumanControlled,
      anchor,
      model,
      ring,
      nameTag,
      num: profile.num,
      skinKey: profile.skin || 'moreno',
      hairColorKey: profile.hairColor || 'preto',
      pos: startPos.clone(),
      vel: new THREE.Vector3(),
      targetVel: new THREE.Vector3(),
      facing,
      targetFacing: facing,
      bankLean: 0,
      stamina: 100,
      animId: 'idle',
      prevAnimId: 'idle',
      blendSnap: null,
      blendAlpha: 1,
      animProgress: 0,
      prevAnimProgress: 0,
      actionLock: 0,
      actionType: null,
      actionMeta: null,
      stunTimer: 0,
      noBlockTimer: 0,
      sprintEndTimer: 0,
      protectingBall: false,
      personalFouls: 0,
      isInboundPass: false,
      inboundTarget: null,
      aiCooldown: 0.4 + slotIndex * 0.15,
      aiPauseTimer: 0,
    };
  }

  _initEntities() {
    this.players = [];
    const countPerTeam = this.format === '5v5' ? 5 : this.format === '3v3' ? 3 : 1;

    for (let i = 0; i < countPerTeam; i++) {
      const hProf = this.homeClub.roster[i % this.homeClub.roster.length];
      this.players.push(
        this._createAthlete({
          id: `home_${i}`,
          slotIndex: i,
          team: 'home',
          club: this.homeClub,
          kit: this.kits.homeKit,
          profile: hProf,
          isHumanControlled: i === 0,
          startPos: new THREE.Vector3(-2.5 - i, 0, 0),
          facing: Math.PI / 2,
        })
      );

      const aProf = this.awayClub.roster[i % this.awayClub.roster.length];
      this.players.push(
        this._createAthlete({
          id: `away_${i}`,
          slotIndex: i,
          team: 'away',
          club: this.awayClub,
          kit: this.kits.awayKit,
          profile: aProf,
          isHumanControlled: false,
          startPos: new THREE.Vector3(2.5 + i, 0, 0),
          facing: -Math.PI / 2,
        })
      );
    }

    this.activeHomeId = 'home_0';

    // Bola livre em quadra (visivel durante passes, arremessos e rebotes; escondida quando na mao do atleta)
    const ballTex = createBasketballTexture();
    this.freeBallMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.128, 16, 12),
      new THREE.MeshStandardMaterial({ map: ballTex, flatShading: true, roughness: 0.6 })
    );
    this.freeBallMesh.castShadow = true;
    this.freeBallMesh.visible = false;
    this.scene.add(this.freeBallMesh);

    // Anel verde de mira de passe (destaca o companheiro alvo enquanto segura S!)
    this.passTargetRing = new THREE.Mesh(
      new THREE.RingGeometry(0.58, 0.74, 28),
      new THREE.MeshBasicMaterial({
        color: '#22c55e',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
      })
    );
    this.passTargetRing.rotation.x = -Math.PI / 2;
    this.passTargetRing.position.y = 0.03;
    this.passTargetRing.visible = false;
    this.scene.add(this.passTargetRing);

    this.ball = {
      state: 'held', // 'held' | 'shot' | 'pass' | 'loose'
      carrierId: 'home_0',
      pos: new THREE.Vector3(-2.6, 1.0, 0.5),
      vel: new THREE.Vector3(),
      shotTargetX: COURT_BOUNDS.hoopX,
      shotTeam: 'home',
      shotPoints: 2,
      shotWillScore: true,
      passTargetId: null,
      pickupLock: 0,
    };
  }

  setSfxSettings(enabled, volume = 1.0) {
    this.sfxEnabled = Boolean(enabled);
    this.sfxVolume = THREE.MathUtils.clamp(volume, 0, 1);
  }

  /**
   * Permite comandos virtuais (touch/mobile ou gamepad) injetarem teclas identicas ao teclado fisico!
   */
  setVirtualKey(code, pressed) {
    if (this.demoMode || this.disposed) return;
    if (pressed) {
      if (!this.keys.has(code)) this.justPressed.add(code);
      this.keys.add(code);
    } else {
      if (this.keys.has(code)) this.justReleased.add(code);
      this.keys.delete(code);
    }
  }

  setCameraMode(mode) {
    this.cameraMode = mode || 'live';
  }

  _applyCustomGlbIfEnabled() {
    loadCustomPack()
      .then(async (pack) => {
        if (this.disposed || !pack || !pack.enabled || !Array.isArray(pack.models) || pack.models.length === 0) {
          return;
        }
        const activeEntries = pack.varietyModels ? pack.models : [pack.models[0]];
        const parsedEntries = [];
        for (const entry of activeEntries) {
          if (!entry || !entry.buffer) continue;
          try {
            const parsed = await parseCustomGlb(entry.buffer);
            const textures = [];
            if (Array.isArray(entry.maps) && entry.maps.length > 0) {
              const loaded = await Promise.all(
                entry.maps.map((mp) => loadGlbSpriteTexture(mp.dataUrl).catch(() => null))
              );
              for (const t of loaded) {
                if (t) textures.push(t);
              }
            }
            parsedEntries.push({
              parsed,
              textures,
              texCursor: 0,
              autoUniform:
                entry.autoUniform &&
                entry.autoUniform.enabled &&
                parsed.baseTextureInfo &&
                parsed.baseTextureInfo.image
                  ? entry.autoUniform
                  : null,
              autoTexCache: new Map(),
            });
          } catch {
            // Ignora arquivo corrompido e segue com os demais
          }
        }
        if (this.disposed || parsedEntries.length === 0) return;

        const homeColors = resolveClubKitColors(this.homeClub, this.kits.homeKit);
        const awayColors = resolveClubKitColors(this.awayClub, this.kits.awayKit);

        this.players.forEach((p, idx) => {
          const teamCol = p.team === 'home' ? this.homeClub.primary : this.awayClub.primary;
          const mEntry = parsedEntries[idx % parsedEntries.length];
          let overrideTexture = null;
          if (mEntry.autoUniform && mEntry.parsed.baseTextureInfo && mEntry.parsed.baseTextureInfo.image) {
            const cfg = mEntry.autoUniform;
            const doSkin = cfg.recolorSkin !== false;
            const doHair = cfg.recolorHair !== false;
            const skinKey = doSkin ? p.skinKey || 'moreno' : 'orig';
            const hairKey = doHair ? p.hairColorKey || 'preto' : 'orig';
            const cacheKey = `${p.team}_${skinKey}_${hairKey}`;
            if (mEntry.autoTexCache.has(cacheKey)) {
              overrideTexture = mEntry.autoTexCache.get(cacheKey);
            } else {
              const kitCols = p.team === 'home' ? homeColors : awayColors;
              const targetSkinHex = doSkin && SKIN_TONES[skinKey] ? SKIN_TONES[skinKey].hex : null;
              const targetHairHex = doHair && HAIR_COLORS[hairKey] ? HAIR_COLORS[hairKey].hex : null;
              overrideTexture = createClubRecoloredTexture(mEntry.parsed.baseTextureInfo.image, {
                targetBaseHex: kitCols.targetBaseHex,
                targetDetailHex: kitCols.targetDetailHex,
                srcBaseHex: cfg.baseColor,
                srcDetailHex: cfg.detailColor,
                tolerance: cfg.tolerance,
                recolorSkin: doSkin,
                srcSkinHex: cfg.skinColor || '#c99874',
                targetSkinHex,
                recolorHair: doHair,
                srcHairHex: cfg.hairColor || '#1f1b18',
                targetHairHex,
              });
              mEntry.autoTexCache.set(cacheKey, overrideTexture);
            }
          } else if (mEntry.textures.length > 0) {
            overrideTexture = mEntry.textures[mEntry.texCursor++ % mEntry.textures.length];
          }
          const inst = instantiateCustomGlb(mEntry.parsed, {
            teamAccentHex: teamCol,
            overrideTexture,
          });
          inst.group.scale.set(1, THREE.MathUtils.clamp(p.height / 1.98, 0.94, 1.09), 1);
          p.model.group.visible = false;
          p.anchor.add(inst.group);
          p.customGlb = inst;
        });
      })
      .catch(() => {
        // Fallback silencioso para o modelo padrao NBU
      });
  }

  _initReferee() {
    const group = new THREE.Group();

    // Textura listrada preto e branco oficial de arbitro de basquete
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#111827';
    for (let x = 0; x < 128; x += 16) {
      ctx.fillRect(x, 0, 8, 128);
    }
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 128, 14);
    const stripeTex = new THREE.CanvasTexture(c);
    stripeTex.colorSpace = THREE.SRGBColorSpace;

    const shirtMat = new THREE.MeshStandardMaterial({ map: stripeTex, flatShading: true, roughness: 0.72 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: '#111827', flatShading: true, roughness: 0.85 });
    const skinMat = new THREE.MeshStandardMaterial({ color: '#c6936c', flatShading: true, roughness: 0.75 });
    const hairMat = new THREE.MeshStandardMaterial({ color: '#1f2937', flatShading: true, roughness: 0.8 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: '#09090b', flatShading: true, roughness: 0.7 });

    // Pernas (calca social preta)
    const legGeo = new THREE.BoxGeometry(0.14, 0.84, 0.16);
    const legL = new THREE.Mesh(legGeo, pantsMat);
    legL.position.set(-0.11, 0.44, 0);
    legL.castShadow = true;
    const legR = new THREE.Mesh(legGeo, pantsMat);
    legR.position.set(0.11, 0.44, 0);
    legR.castShadow = true;

    const shoeGeo = new THREE.BoxGeometry(0.15, 0.08, 0.24);
    const shoeL = new THREE.Mesh(shoeGeo, shoeMat);
    shoeL.position.set(-0.11, 0.04, 0.04);
    const shoeR = new THREE.Mesh(shoeGeo, shoeMat);
    shoeR.position.set(0.11, 0.04, 0.04);

    // Torso listrado
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.24), shirtMat);
    torso.position.set(0, 1.14, 0);
    torso.castShadow = true;

    // Cabeca + cabelo + apito
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.24), skinMat);
    head.position.set(0, 1.58, 0);
    head.castShadow = true;
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.09, 0.25), hairMat);
    hair.position.set(0, 1.71, -0.01);
    const whistle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.08), shoeMat);
    whistle.position.set(0, 1.48, 0.14);

    // Bracos articulados nos ombros para segurar e alcar a bola no Tip-Off!
    const armGeo = new THREE.BoxGeometry(0.11, 0.54, 0.11);
    armGeo.translate(0, -0.24, 0);
    const armL = new THREE.Group();
    armL.position.set(-0.27, 1.38, 0);
    const armLMesh = new THREE.Mesh(armGeo, skinMat);
    armLMesh.castShadow = true;
    const sleeveL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.18, 0.13), shirtMat);
    sleeveL.position.set(0, -0.06, 0);
    armL.add(armLMesh, sleeveL);

    const armR = new THREE.Group();
    armR.position.set(0.27, 1.38, 0);
    const armRMesh = new THREE.Mesh(armGeo, skinMat);
    armRMesh.castShadow = true;
    const sleeveR = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.18, 0.13), shirtMat);
    sleeveR.position.set(0, -0.06, 0);
    armR.add(armRMesh, sleeveR);

    group.add(legL, legR, shoeL, shoeR, torso, head, hair, whistle, armL, armR);
    group.position.set(0, 0, -7.85);
    // Juiz so aparece no Ginasio Oficial (Bairro e Cyberpunk nao tem juiz do lado de fora!)
    group.visible = this.mode === 'oficial';
    this.scene.add(group);

    this.referee = {
      group,
      armL,
      armR,
      legL,
      legR,
      pos: new THREE.Vector3(0, 0, -7.85),
      targetPos: new THREE.Vector3(0, 0, -7.85),
      tossTimer: 0,
    };
  }

  _updateReferee(dt) {
    if (!this.referee) return;
    const ref = this.referee;
    const dx = ref.targetPos.x - ref.pos.x;
    const dz = ref.targetPos.z - ref.pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 0.06) {
      const spd = Math.min(dist / Math.max(dt, 0.016), 4.4);
      ref.pos.x += (dx / dist) * spd * dt;
      ref.pos.z += (dz / dist) * spd * dt;
      const walkPhase = this.elapsedTime * 11;
      ref.legL.rotation.x = Math.sin(walkPhase) * 0.42;
      ref.legR.rotation.x = -Math.sin(walkPhase) * 0.42;
    } else {
      ref.legL.rotation.x = THREE.MathUtils.lerp(ref.legL.rotation.x, 0, dt * 10);
      ref.legR.rotation.x = THREE.MathUtils.lerp(ref.legR.rotation.x, 0, dt * 10);
    }
    ref.group.position.copy(ref.pos);

    if (this.tipOff.active && this.tipOff.phase === 'countdown') {
      // Segurando a bola a frente no centro do circulo
      ref.armL.rotation.x = THREE.MathUtils.lerp(ref.armL.rotation.x, -1.18, dt * 10);
      ref.armR.rotation.x = THREE.MathUtils.lerp(ref.armR.rotation.x, -1.18, dt * 10);
      ref.armL.rotation.z = 0.24;
      ref.armR.rotation.z = -0.24;
    } else if (ref.tossTimer > 0) {
      // Movimento energico de jogar a bola para o alto!
      ref.tossTimer = Math.max(0, ref.tossTimer - dt);
      ref.armL.rotation.x = THREE.MathUtils.lerp(ref.armL.rotation.x, -2.75, dt * 16);
      ref.armR.rotation.x = THREE.MathUtils.lerp(ref.armR.rotation.x, -2.75, dt * 16);
      ref.armL.rotation.z = 0.14;
      ref.armR.rotation.z = -0.14;
    } else {
      // Postura relaxada acompanhando o jogo da lateral
      ref.armL.rotation.x = THREE.MathUtils.lerp(ref.armL.rotation.x, 0.06, dt * 6);
      ref.armR.rotation.x = THREE.MathUtils.lerp(ref.armR.rotation.x, 0.06, dt * 6);
      ref.armL.rotation.z = THREE.MathUtils.lerp(ref.armL.rotation.z, 0.08, dt * 6);
      ref.armR.rotation.z = THREE.MathUtils.lerp(ref.armR.rotation.z, -0.08, dt * 6);
    }
  }

  _startTipOff(message = '') {
    this.scoringPause = false;
    this.inbound.active = false;
    this._resetNcaaPossessionTimers('home', 30.0);

    // Seleciona o atleta mais alto de cada equipe para disputar a bola ao alto no circulo central
    const pickJumper = (team) => {
      const list = this.players.filter((p) => p.team === team);
      list.sort((a, b) => b.height - a.height || b.slotIndex - a.slotIndex);
      return list[0];
    };
    const homeJumper = pickJumper('home');
    const awayJumper = pickJumper('away');

    // Posicoes ao redor do circulo central (1 proximo para tapa S, 1 bem atras na defesa para tapa A!)
    const ringOffsets = [
      [-2.55, 1.55],   // Companheiro mais proximo (alvo ideal do tapa curto S)
      [-2.75, -2.05],  // Ala proximo
      [-5.35, 2.35],   // Meio-campo defensivo
      [-8.35, -0.55],  // Mais distante na defesa (alvo ideal do tapa longo A)
    ];

    let hIdx = 0;
    let aIdx = 0;
    for (const p of this.players) {
      p.actionLock = 0;
      p.actionType = null;
      p.actionMeta = null;
      p.isInboundPass = false;
      p.inboundTarget = null;
      p.stunTimer = 0;
      p.jumpY = 0;
      p.jumpVy = 0;
      p.vel.set(0, 0, 0);
      p.targetVel.set(0, 0, 0);

      if (p.id === homeJumper.id) {
        p.pos.set(-0.66, 0, 0);
        p.facing = Math.PI / 2;
        p.animId = 'marcando_defesa';
      } else if (p.id === awayJumper.id) {
        p.pos.set(0.66, 0, 0);
        p.facing = -Math.PI / 2;
        p.animId = 'marcando_defesa';
      } else if (p.team === 'home') {
        const [ox, oz] = ringOffsets[hIdx % ringOffsets.length];
        hIdx++;
        p.pos.set(ox, 0, oz);
        p.facing = Math.atan2(-ox, -oz);
        p.animId = 'idle';
      } else {
        const [ox, oz] = ringOffsets[aIdx % ringOffsets.length];
        aIdx++;
        p.pos.set(-ox, 0, -oz);
        p.facing = Math.atan2(ox, oz);
        p.animId = 'idle';
      }
      p.targetFacing = p.facing;
      p.anchor.position.set(p.pos.x, 0, p.pos.z);
      p.anchor.rotation.y = p.facing;
      p.animProgress = 0;
    }

    // Posiciona o juiz no circulo central segurando a bola (apenas no Ginasio Oficial)
    if (this.referee) {
      this.referee.group.visible = this.mode === 'oficial';
      this.referee.pos.set(0, 0, -1.08);
      this.referee.targetPos.set(0, 0, -1.08);
      this.referee.group.position.copy(this.referee.pos);
      this.referee.group.rotation.y = 0;
      this.referee.tossTimer = 0;
    }

    this.activeHomeId = homeJumper.id;
    this.ball.state = 'tipoff';
    this.ball.carrierId = null;
    this.ball.pos.set(0, 1.18, 0);
    this.ball.vel.set(0, 0, 0);
    this.ball.pickupLock = 0.2;
    this.freeBallMesh.position.copy(this.ball.pos);
    this.freeBallMesh.visible = true;
    this.tabelinha = { runnerId: null, timer: 0 };

    const aiDelayBase = this.difficulty === 'dificil' ? 0.14 : this.difficulty === 'facil' ? 0.36 : 0.24;
    const aiRoll = Math.random();
    this.tipOff = {
      active: true,
      phase: 'countdown',
      countdown: 3.0,
      lastBeepSec: 4,
      tossElapsed: 0,
      homeJumperId: homeJumper.id,
      awayJumperId: awayJumper.id,
      homeJumped: false,
      homeAction: null,
      awayJumped: false,
      awayJumpDelay: aiDelayBase + Math.random() * 0.12,
      awayAction: aiRoll < 0.34 ? 'grab' : aiRoll < 0.72 ? 'tap_near' : 'tap_far',
      winnerId: null,
    };

    if (message) this._notifyBanner(message, 'info');
  }

  _launchTipOffTap(jumper, target, isFar) {
    const start = new THREE.Vector3(this.ball.pos.x, Math.max(2.6, this.ball.pos.y), this.ball.pos.z);
    const dest = new THREE.Vector3(target.pos.x, 1.35, target.pos.z);
    const dist = Math.max(1.2, start.distanceTo(dest));
    const speed = isFar ? 12.8 : 9.4;
    const flightTime = THREE.MathUtils.clamp(dist / speed, 0.28, isFar ? 0.95 : 0.62);
    const gravity = 15.0;

    this.ball.state = 'pass';
    this.ball.carrierId = null;
    this.ball.passerId = jumper.id;
    this.ball.passTargetId = target.id;
    this.ball.pos.copy(start);
    this.ball.vel.set(
      (dest.x - start.x) / flightTime,
      (dest.y - start.y + 0.5 * gravity * flightTime * flightTime) / flightTime,
      (dest.z - start.z) / flightTime
    );
    this.freeBallMesh.position.copy(start);
    this.freeBallMesh.visible = true;
  }

  _updateTipOff(dt) {
    const t = this.tipOff;
    const homeJumper = this._getPlayer(t.homeJumperId);
    const awayJumper = this._getPlayer(t.awayJumperId);

    if (t.phase === 'countdown') {
      const prevSec = Math.ceil(t.countdown);
      t.countdown = Math.max(0, t.countdown - dt);
      const curSec = Math.ceil(t.countdown);
      if (curSec >= 1 && curSec < t.lastBeepSec) {
        t.lastBeepSec = curSec;
        this._playSfx(this.sfxCountdownBeep);
      }
      this.ball.pos.set(0, 1.18 + Math.sin(this.elapsedTime * 5) * 0.025, 0);
      this.freeBallMesh.position.copy(this.ball.pos);
      this.freeBallMesh.visible = true;

      if (t.countdown <= 0) {
        t.phase = 'toss';
        t.tossElapsed = 0;
        this.ball.pos.set(0, 1.48, 0);
        this.ball.vel.set(0, 8.4, 0);
        if (this.referee) {
          this.referee.tossTimer = 0.45;
          this.referee.targetPos.set(0, 0, -7.85);
        }
        this._playSfx(this.sfxWhistle);
      }
    } else if (t.phase === 'toss') {
      t.tossElapsed += dt;
      // Fisica vertical da bola alçada pelo juiz
      this.ball.vel.y -= 12.0 * dt;
      this.ball.pos.y += this.ball.vel.y * dt;
      this.freeBallMesh.position.copy(this.ball.pos);
      this.freeBallMesh.rotation.x += dt * 7.5;

      // Comandos do jogador humano: D salta; no ar D segura, S tapa perto, A tapa longe!
      if (!t.homeJumped) {
        if (this.justPressed.has('KeyD')) {
          t.homeJumped = true;
          if (homeJumper) {
            homeJumper.jumpVy = 6.35;
            homeJumper.animId = 'toco_defesa';
            homeJumper.animProgress = 0.24;
          }
          this._playSfx(this.sfxSneakerRun);
        }
      } else if (!t.homeAction) {
        if (this.justPressed.has('KeyD')) t.homeAction = 'grab';
        else if (this.justPressed.has('KeyS')) t.homeAction = 'tap_near';
        else if (this.justPressed.has('KeyA')) t.homeAction = 'tap_far';
      }

      // Salto da IA adversaria
      if (!t.awayJumped && t.tossElapsed >= t.awayJumpDelay) {
        t.awayJumped = true;
        if (awayJumper) {
          awayJumper.jumpVy = 6.25;
          awayJumper.animId = 'toco_defesa';
          awayJumper.animProgress = 0.24;
        }
      }

      // Atualizar altura de salto dos dois pivôs
      for (const j of [homeJumper, awayJumper]) {
        if (!j) continue;
        if (j.jumpY > 0 || j.jumpVy > 0) {
          j.jumpVy -= 13.5 * dt;
          j.jumpY = Math.max(0, j.jumpY + j.jumpVy * dt);
          if (j.jumpY <= 0) j.jumpVy = 0;
        }
      }

      // Resolver disputa no ponto alto da bola!
      const nearApexContact = t.tossElapsed >= 0.50 && this.ball.vel.y <= 1.25 && this.ball.pos.y <= 3.95;
      const ballFellLow = t.tossElapsed >= 0.72 && this.ball.pos.y <= 2.45;
      if (nearApexContact || ballFellLow) {
        const calcPower = (jumper, jumped, hasAction, isAI) => {
          if (!jumper || !jumped) return -1;
          const heightScore = (jumper.height - 1.75) * 140; // Tamanho do jogador
          const attackScore = ((jumper.stats && jumper.stats.ataque) || 75) * 0.85; // Poder de ataque
          const jumpHeightBonus = Math.min(1, jumper.jumpY / 1.35) * 24;
          const actionBonus = hasAction ? 8 : 0;
          const diffAdj = isAI ? (this.difficulty === 'dificil' ? 8 : this.difficulty === 'facil' ? -10 : 0) : 0;
          return heightScore + attackScore + jumpHeightBonus + actionBonus + diffAdj + Math.random() * 10;
        };

        const homePower = calcPower(homeJumper, t.homeJumped, Boolean(t.homeAction), false);
        const awayPower = calcPower(awayJumper, t.awayJumped, true, true);

        if (homePower < 0 && awayPower < 0) {
          // Ninguem saltou -> bola cai solta no meio da quadra
          this.ball.state = 'loose';
          this.tipOff.active = false;
          this._notifyBanner('BOLA SOLTA NO CENTRO!', 'info');
        } else {
          const winner = homePower >= awayPower ? homeJumper : awayJumper;
          const chosenAction = winner === homeJumper ? (t.homeAction || 'grab') : t.awayAction;
          const mates = this.players.filter((m) => m.team === winner.team && m.id !== winner.id);
          const firstName = (winner.name || 'Atleta').split(' ')[0].toUpperCase();

          this._resetNcaaPossessionTimers(winner.team, 30.0);

          if (chosenAction === 'grab' || mates.length === 0) {
            // Segurou a bola no ar e aterrissa com ela em posse!
            this.ball.state = 'held';
            this.ball.carrierId = winner.id;
            this.freeBallMesh.visible = false;
            if (winner.team === 'home') this.activeHomeId = winner.id;
            this._playSfx(this.sfxSteal);
            this._notifyBanner(`TIP-OFF! ${firstName} SEGUROU A BOLA!`, winner.team === 'home' ? 'score' : 'info');
            t.phase = 'landing';
            t.winnerId = winner.id;
          } else if (chosenAction === 'tap_near') {
            // Tapa para tras para o companheiro mais proximo!
            mates.sort((a, b) => a.pos.distanceTo(winner.pos) - b.pos.distanceTo(winner.pos));
            const nearMate = mates[0];
            this._launchTipOffTap(winner, nearMate, false);
            if (winner.team === 'home') this.activeHomeId = nearMate.id;
            this._playSfx(this.sfxSteal);
            this._notifyBanner(
              `TIP-OFF! TAPA CURTO PARA ${(nearMate.name || 'TIME').split(' ')[0].toUpperCase()}!`,
              winner.team === 'home' ? 'score' : 'info'
            );
            this.tipOff.active = false;
          } else {
            // Tapa mais forte para o jogador mais distante na defesa!
            mates.sort((a, b) => (winner.team === 'home' ? a.pos.x - b.pos.x : b.pos.x - a.pos.x));
            const farMate = mates[0];
            this._launchTipOffTap(winner, farMate, true);
            if (winner.team === 'home') this.activeHomeId = farMate.id;
            this._playSfx(this.sfxSteal);
            this._notifyBanner(
              `TIP-OFF! TAPA LONGO PARA ${(farMate.name || 'DEFESA').split(' ')[0].toUpperCase()}!`,
              winner.team === 'home' ? 'score' : 'info'
            );
            this.tipOff.active = false;
          }
        }
      }
    } else if (t.phase === 'landing') {
      // Aterrissagem suave com a bola nas maos antes de liberar corrida livre
      for (const j of [homeJumper, awayJumper]) {
        if (!j) continue;
        if (j.jumpY > 0 || j.jumpVy > 0) {
          j.jumpVy -= 16.0 * dt;
          j.jumpY = Math.max(0, j.jumpY + j.jumpVy * dt);
          if (j.jumpY <= 0) j.jumpVy = 0;
        }
      }
      const winner = this._getPlayer(t.winnerId);
      if (!winner || winner.jumpY <= 0.02) {
        if (winner) {
          winner.jumpY = 0;
          winner.jumpVy = 0;
          winner.animId = 'idle_bola';
        }
        this.tipOff.active = false;
      }
    }
  }

  _bindEvents() {
    this._onKeyDown = (e) => {
      if (this.demoMode) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'KeyF' && !this.keys.has('KeyF')) {
        // Tecla F troca o filtro visual ao vivo durante a partida!
        const order = ['ps2', 'clean', 'pixel', 'psx'];
        const next = order[(order.indexOf(this.renderFilter) + 1) % order.length];
        this.setRenderFilter(next);
        if (this.callbacks.onFilterChange) this.callbacks.onFilterChange(next);
      }
      if (e.code === 'KeyC' && !this.keys.has('KeyC')) {
        // Tecla C troca a camera ao vivo: Lateral -> Jogo -> Live!
        const camOrder = ['lateral', 'jogo', 'live'];
        const nextCam = camOrder[(camOrder.indexOf(this.cameraMode) + 1) % camOrder.length];
        this.setCameraMode(nextCam);
        if (this.callbacks.onCameraChange) this.callbacks.onCameraChange(nextCam);
      }
      if (!this.keys.has(e.code)) {
        this.justPressed.add(e.code);
      }
      this.keys.add(e.code);
    };
    this._onKeyUp = (e) => {
      if (this.demoMode) return;
      if (this.keys.has(e.code)) {
        this.justReleased.add(e.code);
      }
      this.keys.delete(e.code);
    };
    this._onResize = () => {
      if (!this.container || this.disposed) return;
      const w = this.container.clientWidth;
      const h = Math.max(1, this.container.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.setRenderFilter(this.renderFilter);
    };

    if (!this.demoMode) {
      window.addEventListener('keydown', this._onKeyDown);
      window.addEventListener('keyup', this._onKeyUp);
    }
    window.addEventListener('resize', this._onResize);
  }

  _notifyBanner(text, tone = 'info') {
    this.bannerTimer = 2.0;
    if (this.callbacks.onBanner) this.callbacks.onBanner(text, tone);
  }

  _getPlayer(id) {
    return this.players.find((p) => p.id === id) || null;
  }

  _getCarrier() {
    return this.ball.state === 'held' ? this._getPlayer(this.ball.carrierId) : null;
  }

  _getTargetHoopX(team) {
    return team === 'home' ? COURT_BOUNDS.hoopX : -COURT_BOUNDS.hoopX;
  }

  _isInsideOpponentKey(player) {
    const hoopSide = player.team === 'home' ? 1 : -1;
    const inX =
      hoopSide === 1
        ? player.pos.x >= COURT_BOUNDS.halfLength - COURT_BOUNDS.keyDepth - 0.6
        : player.pos.x <= -COURT_BOUNDS.halfLength + COURT_BOUNDS.keyDepth + 0.6;
    const inZ = Math.abs(player.pos.z) <= COURT_BOUNDS.keyHalfWidth + 0.5;
    return inX && inZ;
  }

  _isInTwoPointRegion(player) {
    const hoopX = this._getTargetHoopX(player.team);
    const dist = Math.hypot(hoopX - player.pos.x, -player.pos.z);
    return dist <= COURT_BOUNDS.threePtRadius && Math.abs(player.pos.z) <= COURT_BOUNDS.cornerThreeZ;
  }

  /**
   * Pressao defensiva (Q / marcando_defesa): quando um marcador (humano ou IA) esta
   * em postura defensiva bem proximo, reduz levemente a mobilidade do atacante (~22%)!
   */
  _getDefensiveSlowFactor(player) {
    for (const def of this.players) {
      if (def.team === player.team || def.animId !== 'marcando_defesa' || def.stunTimer > 0) continue;
      const dist = def.pos.distanceTo(player.pos);
      if (dist < 1.90) {
        return 0.78;
      }
    }
    return 1.0;
  }

  _resetNcaaPossessionTimers(team, shotClockSec = 30.0) {
    this.ncaa.possessionTeam = team;
    this.ncaa.shotClock = shotClockSec;
    this.ncaa.backcourtTimer = 0;
    this.ncaa.crossedHalfCourt = false;
    this.ncaa.keyTimer = 0;
  }

  _isInFrontcourt(team, x) {
    // 'home' ataca +X (frontcourt x > 0.15); 'away' ataca -X (frontcourt x < -0.15)
    return team === 'home' ? x > 0.15 : x < -0.15;
  }

  _isInBackcourt(team, x) {
    return team === 'home' ? x < -0.15 : x > 0.15;
  }

  /**
   * Inicia reposicao oficial ORGANICA (sem teleporte seco!):
   * - 'baseline_score': Saida de fundo de quadra apos cesta (atras da propria linha de fundo)
   * - 'baseline_oob':   Saida de fundo de quadra por bola fora na linha de fundo (no lado onde saiu)
   * - 'sideline':       Reposicao lateral por bola fora na lateral, falta ou violacao NCAA
   * Fase 1 ('setup'): cobrador corre para a linha e os outros se reorganizam (correndo, andando ou firmando posicao).
   * Fase 2 ('ready'): cobrador na linha, cronometro de 5 segundos NCAA inicia!
   */
  _startInbound(team, kind = 'baseline_score', message = '', spotX = 0, spotZ = 0) {
    this.scoringPause = false;
    const isHome = team === 'home';
    const ownBaselineSign = isHome ? -1 : 1;
    const attackDir = isHome ? 1 : -1;

    let inX, inZ, inFacing, inwardDirX = 0, inwardDirZ = 0;
    if (kind === 'baseline_score') {
      inX = ownBaselineSign * (COURT_BOUNDS.halfLength + 0.65);
      inZ = 1.65;
      inwardDirX = -ownBaselineSign;
      inFacing = inwardDirX > 0 ? Math.PI / 2 : -Math.PI / 2;
    } else if (kind === 'baseline_oob') {
      const sideSign = spotX < 0 ? -1 : 1;
      inX = sideSign * (COURT_BOUNDS.halfLength + 0.65);
      inZ = THREE.MathUtils.clamp(spotZ, -COURT_BOUNDS.halfWidth + 1.3, COURT_BOUNDS.halfWidth - 1.3);
      inwardDirX = -sideSign;
      inFacing = inwardDirX > 0 ? Math.PI / 2 : -Math.PI / 2;
    } else {
      const sideSignZ = spotZ >= 0 ? 1 : -1;
      inX = THREE.MathUtils.clamp(spotX, -COURT_BOUNDS.halfLength + 1.8, COURT_BOUNDS.halfLength - 1.8);
      inZ = sideSignZ * (COURT_BOUNDS.halfWidth + 0.60);
      inwardDirZ = -sideSignZ;
      inFacing = sideSignZ > 0 ? Math.PI : 0;
    }

    const isBaseline = kind === 'baseline_score' || kind === 'baseline_oob';
    const teamPlayers = this.players.filter((p) => p.team === team);
    // Escolhe o atleta do time mais proximo do ponto de reposicao (preservando o armador slot 0 para receber quando possivel)
    const inboundCandidates = teamPlayers.length > 1 ? teamPlayers.filter((p) => p.slotIndex !== 0) : teamPlayers;
    const inbounder = inboundCandidates
      .slice()
      .sort((a, b) => Math.hypot(a.pos.x - inX, a.pos.z - inZ) - Math.hypot(b.pos.x - inX, b.pos.z - inZ))[0];

    // Atribuir destinos organicos (sem teleportar ninguem!):
    // - Cobrador corre para a linha
    // - Receptor #1 e marcadores principais correm para firmar/marcar
    // - Outros andam ate a posicao ou ficam parados firmando onde ja estao!
    let mateIdx = 0;
    let oppIdx = 0;
    for (const p of this.players) {
      p.actionLock = 0;
      p.actionType = null;
      p.isInboundPass = false;
      p.stunTimer = 0;

      if (p.id === inbounder.id) {
        p.inboundTarget = {
          x: inX,
          z: inZ,
          facing: inFacing,
          mode: 'run',
          speed: 5.8,
          arriveAnim: 'preparando_passe',
        };
      } else if (p.team === team) {
        let tx, tz;
        if (isBaseline) {
          if (mateIdx === 0) {
            tx = THREE.MathUtils.clamp(inX + inwardDirX * 2.1, -COURT_BOUNDS.halfLength + 1.35, COURT_BOUNDS.halfLength - 1.35);
            tz = THREE.MathUtils.clamp(inZ * 0.85, -COURT_BOUNDS.halfWidth + 1.4, COURT_BOUNDS.halfWidth - 1.4);
          } else {
            tx = THREE.MathUtils.clamp(inX + inwardDirX * (3.6 + mateIdx * 2.3), -COURT_BOUNDS.halfLength + 1.4, COURT_BOUNDS.halfLength - 1.4);
            const zOffsets = [0.0, -3.5, 3.5, -1.8];
            tz = THREE.MathUtils.clamp(inZ * 0.25 + zOffsets[mateIdx % zOffsets.length], -COURT_BOUNDS.halfWidth + 1.2, COURT_BOUNDS.halfWidth - 1.2);
          }
        } else {
          const xOffsets = [0.0, attackDir * 2.6, -attackDir * 2.4, attackDir * 4.8];
          tx = THREE.MathUtils.clamp(inX + xOffsets[mateIdx % xOffsets.length], -COURT_BOUNDS.halfLength + 1.6, COURT_BOUNDS.halfLength - 1.6);
          tz = THREE.MathUtils.clamp(inZ + inwardDirZ * (2.6 + mateIdx * 1.35), -COURT_BOUNDS.halfWidth + 1.2, COURT_BOUNDS.halfWidth - 1.2);
        }

        const dist = Math.hypot(tx - p.pos.x, tz - p.pos.z);
        const insideCourt =
          Math.abs(p.pos.x) < COURT_BOUNDS.halfLength - 0.8 && Math.abs(p.pos.z) < COURT_BOUNDS.halfWidth - 0.8;

        let mode, speed;
        if (mateIdx === 0) {
          // Primeira opcao sempre corre para se apresentar proximo ao cobrador!
          mode = dist > 0.35 ? 'run' : 'hold';
          speed = 5.1;
        } else if (insideCourt && dist < 3.0) {
          // Ja esta bem posicionado -> fica parado firmando a posicao!
          tx = p.pos.x;
          tz = p.pos.z;
          mode = 'hold';
          speed = 0;
        } else if (dist < 6.0) {
          // Distancia media -> vai andando ate a posicao
          mode = 'walk';
          speed = 2.9;
        } else {
          // Longe -> corre para firmar posicao
          mode = 'run';
          speed = 4.9;
        }

        p.inboundTarget = {
          x: tx,
          z: tz,
          facing: Math.atan2(inX - tx, inZ - tz),
          mode,
          speed,
          arriveAnim: 'idle',
        };
        mateIdx++;
      } else {
        let dx, dz;
        if (isBaseline) {
          dx = THREE.MathUtils.clamp(inX + inwardDirX * (4.6 + oppIdx * 1.9), -COURT_BOUNDS.halfLength + 1.6, COURT_BOUNDS.halfLength - 1.6);
          dz = THREE.MathUtils.clamp((oppIdx - 2) * 2.0, -COURT_BOUNDS.halfWidth + 1.2, COURT_BOUNDS.halfWidth - 1.2);
        } else {
          dx = THREE.MathUtils.clamp(inX + attackDir * (1.5 + (oppIdx - 1) * 1.8), -COURT_BOUNDS.halfLength + 1.6, COURT_BOUNDS.halfLength - 1.6);
          dz = THREE.MathUtils.clamp(inZ + inwardDirZ * (4.2 + oppIdx * 1.0), -COURT_BOUNDS.halfWidth + 1.2, COURT_BOUNDS.halfWidth - 1.2);
        }

        const dist = Math.hypot(dx - p.pos.x, dz - p.pos.z);
        const insideCourt =
          Math.abs(p.pos.x) < COURT_BOUNDS.halfLength - 0.8 && Math.abs(p.pos.z) < COURT_BOUNDS.halfWidth - 0.8;

        let mode, speed;
        if (oppIdx < 2) {
          // Marcadores principais correm para fechar a marcacao!
          mode = dist > 0.35 ? 'run' : 'hold';
          speed = 4.9;
        } else if (insideCourt && dist < 3.2) {
          // Ja esta bem posicionado -> firma posicao onde esta!
          dx = p.pos.x;
          dz = p.pos.z;
          mode = 'hold';
          speed = 0;
        } else if (dist < 6.2) {
          // Distancia media -> recompoe andando
          mode = 'walk';
          speed = 2.7;
        } else {
          // Longe -> corre para recompor a defesa
          mode = 'run';
          speed = 4.7;
        }

        p.inboundTarget = {
          x: dx,
          z: dz,
          facing: Math.atan2(inX - dx, inZ - dz),
          mode,
          speed,
          arriveAnim: oppIdx < 2 ? 'marcando_defesa' : 'idle',
        };
        oppIdx++;
      }
    }

    this.ball.state = 'held';
    this.ball.carrierId = inbounder.id;
    this.ball.pickupLock = 0.25;
    this.freeBallMesh.visible = false;
    this.tabelinha = { runnerId: null, timer: 0 };
    this.passAim.active = false;
    if (this.passTargetRing) this.passTargetRing.visible = false;

    this._resetNcaaPossessionTimers(team, 30.0);
    if (kind !== 'baseline_score' && this._isInFrontcourt(team, inX)) {
      this.ncaa.crossedHalfCourt = true;
    }

    this.inbound = {
      active: true,
      phase: 'setup',
      setupTimer: 0,
      kind,
      team,
      playerId: inbounder.id,
      inX,
      inZ,
      inFacing,
      timer: 5.0,
      aiDelay: 0.65,
    };

    if (team === 'home') this.activeHomeId = inbounder.id;
    if (message) this._notifyBanner(message, 'info');
  }

  _executeInboundPass(inbounder, target) {
    this.inbound.active = false;
    this.inbound.phase = 'ready';
    for (const p of this.players) {
      p.inboundTarget = null;
    }
    if (target) {
      inbounder.isInboundPass = true;
      this._startPass(inbounder, false, false, target);
      if (inbounder.team === 'home') this.activeHomeId = target.id;
    } else {
      inbounder.isInboundPass = false;
      inbounder.pos.x = THREE.MathUtils.clamp(inbounder.pos.x, -COURT_BOUNDS.halfLength + 1.2, COURT_BOUNDS.halfLength - 1.2);
      inbounder.pos.z = THREE.MathUtils.clamp(inbounder.pos.z, -COURT_BOUNDS.halfWidth + 1.2, COURT_BOUNDS.halfWidth - 1.2);
    }
  }

  _resetPossession(team, message = '') {
    this.scoringPause = false;
    this.inbound.active = false;
    this._resetNcaaPossessionTimers(team, 30.0);
    const isHome = team === 'home';
    // Formacao tatica limpa para a quadra ampla (26m x 16.8m)
    const offenseOffsets = [
      [-4.2, 0.0],   // PG (armador com a bola)
      [-1.2, 5.2],   // SG (ala direita aberta)
      [-1.2, -5.2],  // SF (ala esquerda aberta)
      [3.8, 3.2],    // PF (pivo alto direito)
      [4.8, -2.6],   // C  (pivo baixo esquerdo)
    ];
    const defenseOffsets = [
      [-1.8, 0.0],
      [1.0, 4.4],
      [1.0, -4.4],
      [5.8, 2.6],
      [6.8, -2.2],
    ];

    for (const p of this.players) {
      p.actionLock = 0;
      p.actionType = null;
      p.isInboundPass = false;
      p.stunTimer = 0;
      p.vel.set(0, 0, 0);
      p.targetVel.set(0, 0, 0);
      const dir = isHome ? 1 : -1;
      const slots = p.team === team ? offenseOffsets : defenseOffsets;
      const [ox, oz] = slots[p.slotIndex % slots.length];
      p.pos.set(ox * dir, 0, oz * dir);
      p.facing = p.team === 'home' ? Math.PI / 2 : -Math.PI / 2;
      p.targetFacing = p.facing;
      p.anchor.position.set(p.pos.x, 0, p.pos.z);
      p.anchor.rotation.y = p.facing;
      p.animId = 'idle';
      p.animProgress = 0;
    }

    const starter = this.players.find((p) => p.team === team && p.slotIndex === 0) || this.players.find((p) => p.team === team);
    this.ball.state = 'held';
    this.ball.carrierId = starter.id;
    this.ball.pickupLock = 0.25;
    this.freeBallMesh.visible = false;
    this.tabelinha = { runnerId: null, timer: 0 };

    if (team === 'home') this.activeHomeId = starter.id;
    if (message) this._notifyBanner(message, 'info');
  }

  _startJumpShot(player, perfectTiming = false) {
    const hoopX = this._getTargetHoopX(player.team);
    const dx = hoopX - player.pos.x;
    const dz = 0 - player.pos.z;
    const dist = Math.hypot(dx, dz);
    player.facing = Math.atan2(dx, dz);

    // Verificar defensor contestando (ignora marcador que caiu no Pump Fake nos ultimos 2s!)
    const opp = this.players.find(
      (o) => o.team !== player.team && o.noBlockTimer <= 0 && o.pos.distanceTo(player.pos) < 1.85
    );
    const contested = opp ? (opp.actionType === 'block' ? 0.45 : 0.16) : 0;
    const pts = dist > COURT_BOUNDS.threePtRadius || Math.abs(player.pos.z) > COURT_BOUNDS.cornerThreeZ ? 3 : 2;
    // Arremessos por tras da tabela possuem fator sorte reduzido (nem sempre pontuam!)
    const isBehindBackboard =
      Math.sign(hoopX) === 1 ? player.pos.x > hoopX + 0.35 : player.pos.x < hoopX - 0.35;
    let willScore;
    if (isBehindBackboard) {
      const luckProb = Math.max(0.08, 0.22 - contested * 0.45);
      willScore = Math.random() < luckProb;
    } else {
      // Manter D pressionado entre 0,8s e 1,8s aumenta significativamente a chance da bola de 3 pontos (e 2 pts)!
      const baseProb = pts === 3 ? (perfectTiming ? 0.86 : 0.58) : perfectTiming ? 0.90 : 0.78;
      willScore = Math.random() < Math.max(0.22, baseProb - contested);
    }

    player.actionType = 'shot';
    player.animId = 'arremesso';
    player.animProgress = 0;
    player.actionLock = animDuration('arremesso') * 0.92;
    player.actionMeta = { released: false, hoopX, pts, willScore, isBehindBackboard, perfectTiming };
  }

  _startSpecialDunk(player, dunkAnimId, label, opts = {}) {
    const hoopX = this._getTargetHoopX(player.team);
    const dx = hoopX - player.pos.x;
    const dz = 0 - player.pos.z;
    player.facing = Math.atan2(dx, dz);

    const isJordan = dunkAnimId === 'enterrada_jordan';
    const willScore = opts.willScore !== undefined ? opts.willScore : true;
    const willBeBlocked = Boolean(opts.willBeBlocked);
    const blockerId = opts.blockerId || null;

    player.actionType = 'dunk';
    player.animId = dunkAnimId;
    player.animProgress = 0;
    player.actionLock = animDuration(dunkAnimId);
    player.actionMeta = {
      startPos: player.pos.clone(),
      endPos: new THREE.Vector3(hoopX - Math.sign(hoopX) * (isJordan ? 0.44 : 0.65), 0, 0),
      moveEndAt: isJordan ? 0.29 : 0.65,
      scoreAt: isJordan ? 0.30 : 0.66,
      extraDelayMs: isJordan && willScore && !willBeBlocked ? 2150 : 0,
      scored: false,
      willScore,
      willBeBlocked,
      blockerId,
      hoopX,
    };
    if (label) this._notifyBanner(label, 'dunk');
  }

  /**
   * Encontra o companheiro mais proximo na direcao indicada pelas setas (cone de ~68°).
   * Retorna null se nao houver ninguem disponivel nessa direcao!
   */
  _findDirectionalPassTarget(player, aimDir, hasDirectionalInput) {
    const mates = this.players.filter((m) => m.team === player.team && m.id !== player.id);
    if (mates.length === 0) return null;

    // Prioridade da Tabelinha dentro da janela de 3s caso o jogador nao aponte para outra direcao
    if (!hasDirectionalInput && this.tabelinha.timer > 0 && this.tabelinha.runnerId) {
      const runner = mates.find((m) => m.id === this.tabelinha.runnerId);
      if (runner) return runner;
    }

    let best = null;
    let bestScore = Infinity;
    for (const m of mates) {
      const toMate = m.pos.clone().sub(player.pos);
      toMate.y = 0;
      const dist = toMate.length();
      if (dist < 0.4) continue;
      const dir = toMate.clone().divideScalar(dist);
      const dot = dir.x * aimDir.x + dir.z * aimDir.z;

      // Se o usuario pressionou setas, exige alinhamento no cone da direcao apontada (dot > 0.35)
      if (hasDirectionalInput && dot < 0.35) continue;

      // Prefere companheiro mais proximo e bem alinhado com a seta
      const score = dist / Math.max(0.4, dot);
      if (score < bestScore) {
        bestScore = score;
        best = m;
      }
    }
    return best;
  }

  _startPass(player, isLong, withTabelinha, explicitTarget = null) {
    const mates = this.players.filter((m) => m.team === player.team && m.id !== player.id);
    if (mates.length === 0) {
      this._startCrossover(player);
      return;
    }

    // Prioridade: alvo explicito da mira direcional -> tabelinha 3s -> mais proximo/distante
    let target = explicitTarget;
    if (!target && this.tabelinha.timer > 0 && this.tabelinha.runnerId) {
      target = mates.find((m) => m.id === this.tabelinha.runnerId) || null;
    }
    if (!target) {
      const sorted = [...mates].sort(
        (a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos)
      );
      target = isLong ? sorted[sorted.length - 1] : sorted[0];
    }

    const dx = target.pos.x - player.pos.x;
    const dz = target.pos.z - player.pos.z;
    player.facing = Math.atan2(dx, dz);
    player.targetFacing = player.facing;

    // Perto da linha de 3 pontos ou dentro do garrafao: E + S faz Jump Pass (salta e toca de lado + corre para receber!)
    const hoopX = this._getTargetHoopX(player.team);
    const distToHoop = Math.hypot(hoopX - player.pos.x, player.pos.z);
    const isJumpPass = withTabelinha && !isLong && distToHoop <= COURT_BOUNDS.threePtRadius + 1.8;

    player.actionType = 'pass';
    player.animId = isJumpPass
      ? 'jump_pass'
      : isLong
      ? 'lancamento_longo_uma_mao'
      : 'passe_curto_duas_maos';
    player.animProgress = 0;
    player.actionLock = isJumpPass ? 0.62 : 0.45;
    player.actionMeta = { released: false, targetId: target.id, isLong, isJumpPass };

    if (withTabelinha) {
      this.tabelinha = { runnerId: player.id, timer: 3.0 };
      if (player.team === 'home') this.activeHomeId = target.id;
      this._notifyBanner(
        isJumpPass ? 'JUMP PASS + TABELINHA! (3s p/ devolver)' : 'TABELINHA! (3s p/ devolver)',
        'info'
      );
    }
  }

  /**
   * PONTE AÉREA (E + A com a bola):
   * Lanca uma bola alta sobre o aro para o companheiro saltar e tentar a cravada no ar!
   * A chance de sucesso depende dos status reais de AMBOS os atletas (Passe do lancador + Ataque/Fisico do finalizador) e da marcacao!
   */
  _startAlleyOop(player) {
    const hoopX = this._getTargetHoopX(player.team);
    // Ponte Aerea SO funciona se houver companheiro JA DENTRO DO GARRAFAO ofensivo! Caso contrario, lancamento simples.
    const inKeyMates = this.players
      .filter((p) => p.team === player.team && p.id !== player.id && this._isInsideOpponentKey(p))
      .sort((a, b) => Math.hypot(a.pos.x - hoopX, a.pos.z) - Math.hypot(b.pos.x - hoopX, b.pos.z));

    const target = inKeyMates[0];
    if (!target) {
      // Nenhum companheiro dentro do garrafao -> executa apenas lancamento simples!
      this._startPass(player, true, false);
      return;
    }

    // Calcular probabilidade real com base nos atributos de AMBOS os jogadores!
    const passerPass = (player.stats?.passe ?? 78) / 100;
    const finisherPower = (((target.stats?.ataque ?? 78) + (target.stats?.fisico ?? 78)) * 0.5) / 100;
    const rimDef = this.players.find(
      (o) => o.team !== player.team && Math.hypot(o.pos.x - hoopX, o.pos.z) < 2.6 && o.noBlockTimer <= 0
    );
    const defPenalty = rimDef ? 0.22 : 0.04;
    const distPenalty = Math.hypot(target.pos.x - hoopX, target.pos.z) > 7.5 ? 0.14 : 0;
    const successProb = THREE.MathUtils.clamp(
      0.16 + passerPass * 0.36 + finisherPower * 0.44 - defPenalty - distPenalty,
      0.22,
      0.88
    );
    const willComplete = Math.random() < successProb;

    // Lancador arma o passe alto para a cesta
    player.facing = Math.atan2(hoopX - player.pos.x, -player.pos.z);
    player.targetFacing = player.facing;
    player.actionType = 'alleyoop_pass';
    player.animId = 'lancamento_longo_uma_mao';
    player.animProgress = 0;
    player.actionLock = 0.56;
    player.targetVel.set(0, 0, 0);
    player.actionMeta = {
      released: false,
      targetId: target.id,
      hoopX,
      willComplete,
    };

    // Companheiro ja corre/salta em direcao ao aro para encontrar a bola no ar!
    const approachX = hoopX - Math.sign(hoopX) * 0.72;
    target.facing = Math.atan2(hoopX - target.pos.x, -target.pos.z);
    target.targetFacing = target.facing;
    target.actionType = 'alleyoop_catch';
    target.animId = 'enterrada_duas_maos';
    target.animProgress = 0;
    target.actionLock = 1.15;
    target.actionMeta = {
      startPos: target.pos.clone(),
      endPos: new THREE.Vector3(approachX, 0, 0),
      hoopX,
      willComplete,
      finished: false,
    };

    if (player.team === 'home') this.activeHomeId = target.id;
    this._notifyBanner('PONTE AÉREA!!', 'dunk');
  }

  _launchAlleyOopLob(passer, meta) {
    const start = passer.pos.clone().add(new THREE.Vector3(0, 1.85, 0));
    const end = new THREE.Vector3(meta.hoopX - Math.sign(meta.hoopX) * 0.52, COURT_BOUNDS.rimY + 0.38, 0);
    const tFlight = 0.54;
    const g = 11.5;

    this.ball.state = 'alleyoop';
    this.ball.carrierId = null;
    this.ball.passerId = passer.id;
    this.ball.passTargetId = meta.targetId;
    this.lastPass = { passerId: passer.id, receiverId: meta.targetId, team: passer.team, time: this.elapsedTime };
    this.ball.shotTargetX = meta.hoopX;
    this.ball.shotTeam = passer.team;
    this.ball.shotWillScore = meta.willComplete;
    this.ball.pos.copy(start);
    this.ball.vel.set(
      (end.x - start.x) / tFlight,
      (end.y - start.y + 0.5 * g * tFlight * tFlight) / tFlight,
      (end.z - start.z) / tFlight
    );
    this.ball.pickupLock = 0.25;
    this.freeBallMesh.position.copy(start);
    this.freeBallMesh.visible = true;
  }

  _startPumpFake(player) {
    // E + D fora do garrafao: NAO SALTA! Finge arremesso, faz marcador pular (sem poder dar toco por 2s) e da passo lateral!
    const hoopX = this._getTargetHoopX(player.team);
    player.facing = Math.atan2(hoopX - player.pos.x, -player.pos.z);
    player.targetFacing = player.facing;

    player.actionType = 'pumpfake';
    player.animId = 'pump_fake';
    player.animProgress = 0;
    player.actionLock = 0.40;
    // Passada lateral leve para se livrar do marcador enquanto ele pula
    const sideDir = player.pos.z >= 0 ? -1 : 1;
    player.vel.set(0, 0, sideDir * 2.4);
    player.targetVel.set(0, 0, sideDir * 2.4);

    // Marcador proximo cai na finta, pula no ar e perde o direito de toco por 2 segundos!
    let fooled = false;
    for (const def of this.players) {
      if (def.team !== player.team && def.pos.distanceTo(player.pos) < 2.8) {
        if (def.actionLock <= 0) {
          this._startBlock(def);
        }
        def.noBlockTimer = 2.0; // por 2s nao pode interceptar com toco!
        fooled = true;
      }
    }
    this._notifyBanner(fooled ? 'PUMP FAKE! MARCADOR PULOU (2s LIVRE!)' : 'PUMP FAKE!', 'info');
  }

  _startCrossover(player, forcedMoveKind = null) {
    // 4 dribles assinatura no botao Q conforme a seta pressionada (ou escolha da IA)!
    // Home ataca +X (ArrowRight = frente, ArrowLeft = tras, ArrowUp = lateral superior -Z, ArrowDown = lateral inferior +Z)
    const attackDir = player.team === 'home' ? 1 : -1;
    let mx = 0;
    let mz = 0;
    if (player.isHuman) {
      if (this.keys.has('ArrowLeft')) mx -= 1;
      if (this.keys.has('ArrowRight')) mx += 1;
      if (this.keys.has('ArrowUp')) mz -= 1;
      if (this.keys.has('ArrowDown')) mz += 1;
    }

    const forwardInput = mx * attackDir; // +1 = seta p/ frente, -1 = seta p/ tras
    let moveKind = forcedMoveKind || 'spin';
    if (!forcedMoveKind) {
      if (mz < 0 && Math.abs(mz) >= Math.abs(mx)) {
        moveKind = 'dodge_up';
      } else if (mz > 0 && Math.abs(mz) >= Math.abs(mx)) {
        moveKind = 'dodge_down';
      } else if (forwardInput < 0) {
        moveKind = 'stepback_leg';
      } else {
        moveKind = 'spin';
      }
    }

    player.actionType = 'crossover';
    player.animProgress = 0;

    if (moveKind === 'spin') {
      // Q + Frente: Giro 360° avancando!
      player.animId = 'drible_giro';
      player.actionLock = animDuration('drible_giro');
      player.facing = attackDir > 0 ? Math.PI / 2 : -Math.PI / 2;
      player.targetFacing = player.facing;
      player.vel.set(attackDir * 6.2, 0, mz * 1.8);
      player.targetVel.copy(player.vel);
      player.actionMeta = { moveKind, attackDir, bounced: false };
    } else if (moveKind === 'stepback_leg') {
      // Q + Tras: Passa a bola limpo por debaixo da perna (joga com uma mao e pega com a outra!)
      player.animId = 'drible_stepback_perna';
      player.actionLock = 0.60;
      player.facing = attackDir > 0 ? Math.PI / 2 : -Math.PI / 2;
      player.targetFacing = player.facing;
      player.vel.set(-attackDir * 2.2, 0, 0);
      player.targetVel.set(0, 0, 0);
      player.actionMeta = { moveKind, attackDir, bounced: false };
    } else if (moveKind === 'dodge_up') {
      // Q + Cima: Esquivada controlada para a lateral superior (-Z)
      player.animId = 'drible_esquiva_esq';
      player.actionLock = animDuration('drible_esquiva_esq');
      player.facing = Math.atan2(attackDir * 0.45, -1);
      player.targetFacing = player.facing;
      player.vel.set(attackDir * 1.35, 0, -4.1);
      player.targetVel.set(0, 0, 0);
      player.actionMeta = { moveKind, attackDir, bounced: false };
    } else {
      // Q + Baixo: Esquivada controlada para a lateral inferior (+Z)
      player.animId = 'drible_esquiva_dir';
      player.actionLock = animDuration('drible_esquiva_dir');
      player.facing = Math.atan2(attackDir * 0.45, 1);
      player.targetFacing = player.facing;
      player.vel.set(attackDir * 1.35, 0, 4.1);
      player.targetVel.set(0, 0, 0);
      player.actionMeta = { moveKind, attackDir, bounced: false };
    }

    // Desequilibrar marcador muito proximo
    for (const o of this.players) {
      if (o.team !== player.team && o.pos.distanceTo(player.pos) < 1.65) {
        o.stunTimer = 0.55;
      }
    }
  }

  _startBlock(player) {
    player.actionType = 'block';
    player.animId = 'toco_defesa';
    player.animProgress = 0;
    player.actionLock = animDuration('toco_defesa') * 0.85;
    player.actionMeta = { blocked: false };
  }

  _startStealAttempt(player) {
    // Tecla A sem a bola: Movimento de bote com a mao tentando roubar a bola!
    player.actionType = 'steal';
    player.animId = 'roubo_bola';
    player.animProgress = 0;
    player.actionLock = 0.44;
    player.targetVel.set(0, 0, 0);

    const carrier = this._getCarrier();
    const opp =
      carrier && carrier.team !== player.team
        ? carrier
        : this.players
            .filter((o) => o.team !== player.team)
            .sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos))[0];

    if (!opp) return;
    const dist = opp.pos.distanceTo(player.pos);
    if (dist > 1.85) return;

    // Vira ligeiramente para o adversario no bote
    const toOpp = opp.pos.clone().sub(player.pos).normalize();
    const myFwd = new THREE.Vector3(Math.sin(player.facing), 0, Math.cos(player.facing));
    const oppFwd = new THREE.Vector3(Math.sin(opp.facing), 0, Math.cos(opp.facing));
    const facingOpp = myFwd.dot(toOpp) > 0.52;
    const inFrontOfOpp = oppFwd.dot(toOpp.clone().negate()) > 0.22;
    const restedFromSprint = player.sprintEndTimer <= 0; // Nao acabou de correr no ultimo 1 segundo!
    const inDefensiveStance = this.keys.has('KeyQ');
    player.facing = Math.atan2(toOpp.x, toOpp.z);
    player.targetFacing = player.facing;

    const hasBallOpp = this.ball.state === 'held' && this.ball.carrierId === opp.id;
    // Andar ou correr segurando E protege a bola e reduz a chance de roubo (~42% menos chance!)
    const protectMult = opp.protectingBall ? 0.58 : 1.0;

    if (this.mode === 'clandestino') {
      // MODO CIRCUITO CLANDESTINO (SEM FALTAS): Bote liberado, porem balanceado para ser justo e divertido!
      const rawClandChance = facingOpp && inFrontOfOpp ? 0.36 : facingOpp ? 0.24 : 0.12;
      if (hasBallOpp && Math.random() < rawClandChance * protectMult) {
        opp.pos.addScaledVector(toOpp, 0.55);
        opp.stunTimer = 0.55;
        this.ball.carrierId = player.id;
        this.ball.pickupLock = 0.3;
        if (player.team === 'home') this.activeHomeId = player.id;
        this._resetNcaaPossessionTimers(player.team, 30.0);
        this.matchStats[player.team].steals += 1;
        this._playSfx(this.sfxSteal);
        this._notifyBanner('ROUBO CLANDESTINO!!', 'dunk');
      }
      return;
    }

    // MODO NBU OFICIAL / BAIRRO: Criterios reais para roubo limpo vs falta de roubo vs bote no vazio!
    let stealChance = 0.16;
    let foulChance = 0.48;
    if (hasBallOpp && restedFromSprint && facingOpp && inFrontOfOpp) {
      // Criterios ideais cumpridos: nao acabou de correr (1s) + de frente para o portador da bola!
      stealChance = inDefensiveStance ? 0.82 : 0.72;
      foulChance = 0.12;
    } else if (hasBallOpp && restedFromSprint && facingOpp) {
      stealChance = 0.52;
      foulChance = 0.24;
    } else if (!hasBallOpp) {
      stealChance = 0;
      foulChance = 0.28;
    }
    stealChance *= protectMult;

    const roll = Math.random();
    if (hasBallOpp && roll < stealChance) {
      // ROUBO DE BOLA LIMPO!
      this.ball.carrierId = player.id;
      this.ball.pickupLock = 0.35;
      opp.stunTimer = 0.45;
      opp.actionLock = 0;
      opp.actionType = null;
      if (player.team === 'home') this.activeHomeId = player.id;
      this._resetNcaaPossessionTimers(player.team, 30.0);
      this.matchStats[player.team].steals += 1;
      this._playSfx(this.sfxSteal);
      this._notifyBanner('ROUBO DE BOLA LIMPO!!', 'score');
    } else if (roll < stealChance + foulChance) {
      // FALTA DE ROUBO (Reach-in Foul) -> Apito do juiz!
      this._playSfx(this.sfxWhistle);
      opp.pos.addScaledVector(toOpp, 0.55);
      opp.stunTimer = 0.55;
      opp.actionLock = 0;
      opp.actionType = null;

      player.personalFouls += 1;
      this.ncaa.fouls[player.team] += 1;
      this.matchStats[player.team].fouls += 1;
      const teamF = this.ncaa.fouls[player.team];
      const bonusPts = teamF >= 10 ? 2 : teamF >= 7 ? 2 : 0;
      const bonusLabel =
        teamF >= 10 ? ' • DOUBLE BONUS (+2 PTS)' : teamF >= 7 ? ' • BÔNUS (+2 PTS)' : ' • LATERAL';

      if (bonusPts > 0) {
        if (opp.team === 'home') this.score.home += bonusPts;
        else this.score.away += bonusPts;
        this._playSfx(this.sfxTwoPoints);
      }

      const foulOutMsg = player.personalFouls >= 5 ? ' • 5 FALTAS!' : '';
      if (player.personalFouls >= 5) player.personalFouls = 0;

      this._startInbound(
        opp.team,
        'sideline',
        `FALTA DE ROUBO #${teamF}${bonusLabel}${foulOutMsg}`,
        opp.pos.x,
        opp.pos.z
      );
    }
    // Caso contrario: bote limpo no vazio (sem falta e sem roubo!)
  }

  _launchBallShot(shooter, meta) {
    // Soltura real acima da cabeca/mao do arremessador
    const start = shooter.pos.clone().add(new THREE.Vector3(Math.sin(shooter.facing) * 0.25, 2.28, Math.cos(shooter.facing) * 0.25));
    // Se converte: mira exatamente no centro do aro (hoopX, rimY, 0); se erra: mira na borda metalica do aro!
    const missSide = Math.random() > 0.5 ? 1 : -1;
    const target = new THREE.Vector3(
      meta.hoopX + (meta.willScore ? 0 : -Math.sign(meta.hoopX) * 0.26),
      COURT_BOUNDS.rimY + 0.04,
      meta.willScore ? 0 : missSide * 0.16
    );

    // Parabola fisica real por altura de apice (bola entra por CIMA do aro com angulo > 45°!)
    const g = 14.5;
    const dist = Math.hypot(target.x - start.x, target.z - start.z);
    const apexY =
      Math.max(COURT_BOUNDS.rimY + 1.15 + dist * 0.16, start.y + 1.15) +
      (meta.isBehindBackboard ? 0.95 : 0);
    const tUp = Math.sqrt((2 * (apexY - start.y)) / g);
    const tDown = Math.sqrt((2 * (apexY - target.y)) / g);
    const flightTime = Math.max(0.45, tUp + tDown);

    this.ball.state = 'shot';
    this.ball.carrierId = null;
    this.ball.pos.copy(start);
    this.ball.vel.set(
      (target.x - start.x) / flightTime,
      g * tUp,
      (target.z - start.z) / flightTime
    );
    this.ball.shotTargetX = meta.hoopX;
    this.ball.shotTeam = shooter.team;
    this.ball.shotPoints = meta.pts;
    this.ball.shotWillScore = meta.willScore;
    this.ball.shotBehindBoard = Boolean(meta.isBehindBackboard);
    this.ball.shotPerfect = Boolean(meta.perfectTiming);
    this.ball.swishTimer = 0;
    this.ball.pickupLock = 0.35;
    this.freeBallMesh.position.copy(start);
    this.freeBallMesh.visible = true;
  }

  _launchBallPass(passer, target, isLong) {
    const start = passer.pos.clone().add(new THREE.Vector3(0, 1.35, 0));
    const end = target.pos.clone().add(new THREE.Vector3(0, 1.3, 0));
    const tFlight = isLong ? 0.48 : 0.28;
    const g = 9.5;
    this.ball.state = 'pass';
    this.ball.carrierId = null;
    this.ball.passerId = passer.id;
    this.ball.passTargetId = target.id;
    this.ball.pos.copy(start);
    this.ball.vel.set(
      (end.x - start.x) / tFlight,
      (end.y - start.y + 0.5 * g * tFlight * tFlight) / tFlight,
      (end.z - start.z) / tFlight
    );
    this.ball.pickupLock = 0.12;
    this.freeBallMesh.visible = true;
  }

  _playSfx(audio) {
    if (!audio || this.demoMode || !this.sfxEnabled) return;
    // Clonar o elemento Audio garante reproducao imediata de MP3s curtos (2-5KB) no Chrome sem silenciar!
    const inst = audio.cloneNode();
    inst.volume = Math.min(1, audio.volume * this.sfxVolume);
    inst.play().catch(() => {
      audio.currentTime = 0;
      audio.play().catch(() => {});
    });
  }

  _scoreBasket(team, points, reason = 'CESTA!', isDunk = false, extraDelayMs = 0) {
    if (team === 'home') this.score.home += points;
    else this.score.away += points;

    // Verificar se houve assistencia (passe recebido nos ultimos 3,5s do mesmo time!)
    const isAssist =
      this.lastPass &&
      this.lastPass.team === team &&
      this.elapsedTime - this.lastPass.time <= 3.5;

    // Registrar estatisticas completas da partida
    if (this.matchStats[team]) {
      if (isDunk) this.matchStats[team].dunks += 1;
      if (points === 3) this.matchStats[team].pts3 += 1;
      else if (points === 2) this.matchStats[team].pts2 += 1;
      if (isAssist) this.matchStats[team].assists += 1;
    }
    this.lastPass = { passerId: null, receiverId: null, team: null, time: -99 };

    // Efeito sonoro especifico por tipo de cesta + euforia da torcida!
    if (isDunk) {
      this._playSfx(this.sfxDunk);
    } else if (points === 3) {
      this._playSfx(this.sfxThreePoints);
    } else {
      this._playSfx(this.sfxTwoPoints);
    }

    // Torcida em euforia (apenas no Ginasio Oficial; no Bairro e no Rooftop Cyberpunk toca o ambiente urbano city.mp3!)
    if (this.mode === 'oficial') {
      if (isDunk || points === 3 || isAssist) {
        this._playSfx(this.sfxSupportersWow);
      } else {
        this._playSfx(this.sfxSupportersNormal);
      }
    }

    this.crowdHype = 1.0;
    this.court.triggerSwish(team === 'home' ? 1 : -1);
    this._notifyBanner(`${reason} +${points} PTS!`, points === 3 ? 'dunk' : 'score');

    // Comemoracao contida de cesta no pontuador (nao interrompe quem esta pendurado no aro!)
    const scorer = this.players.find((p) => p.team === team && p.actionType !== 'dunk');
    if (scorer) {
      scorer.actionType = 'celebrate';
      scorer.animId = 'comemoracao_cesta';
      scorer.animProgress = 0;
      scorer.actionLock = 1.0;
    }

    // No modo Demo de fundo (IA x IA), nunca encerra a partida: apenas zera se passar de 20 pts e segue o jogo!
    if (this.demoMode) {
      if (this.score.home >= 20 || this.score.away >= 20) {
        this.score = { home: 0, away: 0 };
      }
    } else if (this.score.home >= 11 || this.score.away >= 11) {
      this._finishMatch();
      return;
    }

    // Apos a cesta, segundo a regra oficial do basquete, o time que sofreu inicia transicao organica para saida de fundo!
    this.scoringPause = true;
    const nextTeam = team === 'home' ? 'away' : 'home';
    setTimeout(() => {
      if (!this.disposed && !this.finished) {
        this._startInbound(nextTeam, 'baseline_score', 'SAÍDA DE FUNDO DE QUADRA (APÓS CESTA)');
      }
    }, 520 + extraDelayMs);
  }

  _finishMatch() {
    this.finished = true;
    this._playSfx(this.sfxBuzzer);
    // Toca endgame.mp3 logo apos a corneta de encerramento da partida!
    setTimeout(() => {
      if (!this.disposed) this._playSfx(this.sfxEndgame);
    }, 1650);
    const winner = this.score.home >= this.score.away ? 'home' : 'away';
    const winAnims = ['comemoracao_vitoria_1', 'comemoracao_vitoria_2', 'comemoracao_vitoria_3'];
    this.players.forEach((p, idx) => {
      p.actionLock = 99;
      p.actionType = 'celebrate';
      p.animId = p.team === winner ? winAnims[idx % winAnims.length] : 'idle';
      p.animProgress = 0;
    });
    this.freeBallMesh.visible = false;
    this.ball.state = 'loose';
    if (this.callbacks.onMatchEnd) {
      this.callbacks.onMatchEnd({
        winner,
        score: { ...this.score },
        stats: {
          home: { ...this.matchStats.home },
          away: { ...this.matchStats.away },
        },
        mode: this.mode,
      });
    }
  }

  _handleHumanInput(player, dt) {
    const hasBall = this.ball.state === 'held' && this.ball.carrierId === player.id;
    const holdingE = this.keys.has('KeyE');
    const holdingW = this.keys.has('KeyW') && player.stamina > 4;
    const holdingQ = this.keys.has('KeyQ');

    let mx = 0;
    let mz = 0;
    if (this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('ArrowRight')) mx += 1;
    if (this.keys.has('ArrowUp')) mz -= 1;
    if (this.keys.has('ArrowDown')) mz += 1;

    // Acoes com botao D (Arremesso | Carga 0.8s-1.8s desde a regiao de 2 pts p/ Enterrada ou fora dos 3 pts p/ Bonus 3pts! | E+D Especiais | Toco)
    if (!hasBall && this.dunkCharge.active) {
      this.dunkCharge.active = false;
      this.dunkCharge.holdTime = 0;
    }

    if (this.dunkCharge.active && hasBall) {
      this.dunkCharge.holdTime += dt;
      if (this.justReleased.has('KeyD') || !this.keys.has('KeyD') || this.dunkCharge.holdTime >= 2.15) {
        const ht = this.dunkCharge.holdTime;
        this.dunkCharge.active = false;
        this.dunkCharge.holdTime = 0;

        const inTwoPt = this._isInTwoPointRegion(player);
        const hoopX = this._getTargetHoopX(player.team);
        const distRim = Math.hypot(hoopX - player.pos.x, -player.pos.z);

        if (ht < 0.35) {
          // Apenas tocou o botao D -> arremesso normal instantaneo!
          this._startJumpShot(player, false);
        } else if (ht >= 0.80 && ht <= 1.80) {
          if (inTwoPt) {
            // Entrou na regiao de 2 pontos segurando D e soltou no tempo certo (0.8s..1.8s) -> TENTA ENTERRAR!
            // 1) Verifica se soltou perto/dentro do garrafao (longe demais pode cair antes e bater no aro!)
            const inKey = this._isInsideOpponentKey(player);
            const distSuccessProb = inKey || distRim <= 4.8 ? 0.92 : distRim <= 6.2 ? 0.46 : 0.20;

            // 2) Verifica marcacao frontal no caminho ate a cesta (marcador pode saltar e dar TOCO!)
            const toHoop = new THREE.Vector3(hoopX - player.pos.x, 0, -player.pos.z).normalize();
            const frontalDef = this.players.find((o) => {
              if (o.team === player.team || o.noBlockTimer > 0 || o.stunTimer > 0) return false;
              const toDef = new THREE.Vector3(o.pos.x - player.pos.x, 0, o.pos.z - player.pos.z);
              const dDef = toDef.length();
              if (dDef < 0.2 || dDef > 2.8) return false;
              return toDef.divideScalar(dDef).dot(toHoop) > 0.45;
            });

            let willBeBlocked = false;
            let blockerId = null;
            if (frontalDef) {
              if (frontalDef.actionLock <= 0) this._startBlock(frontalDef);
              const defBonus = ((frontalDef.stats?.defesa || 78) - 75) * 0.006;
              const blockProb = THREE.MathUtils.clamp((inKey ? 0.32 : 0.54) + defBonus, 0.20, 0.72);
              if (Math.random() < blockProb) {
                willBeBlocked = true;
                blockerId = frontalDef.id;
              }
            }

            const willScore = !willBeBlocked && Math.random() < distSuccessProb;
            this._startSpecialDunk(
              player,
              'enterrada_tabela_uma_mao',
              willScore ? 'ENTERRADA NO GARRAFÃO!' : '',
              { willScore, willBeBlocked, blockerId }
            );
          } else {
            // Fora dos 3 pontos entre 0.8s e 1.8s -> Arremesso de 3 com timing perfeito (chance bem maior!)
            this._startJumpShot(player, true);
          }
        } else {
          // Fora da janela de 0.8s..1.8s -> converte em arremesso normal
          this._startJumpShot(player, false);
          this._notifyBanner(ht < 0.80 ? 'TIMING CEDO — ARREMESSO!' : 'PASSOU DO PONTO — ARREMESSO!', 'info');
        }
        return;
      }
    }

    if (this.justPressed.has('KeyD')) {
      if (hasBall) {
        if (holdingE && this._isInsideOpponentKey(player)) {
          // 4 ENTERRADAS ESPECIAIS (E + D + Seta dentro do garrafao!)
          if (this.keys.has('ArrowRight')) {
            this._startSpecialDunk(player, 'enterrada_jordan', 'AIR JORDAN!! PENDURADO NO ARO!');
          } else if (this.keys.has('ArrowDown')) {
            this._startSpecialDunk(player, 'enterrada_debaixo_perna', 'ENTERRADA DEBAIXO DA PERNA!');
          } else if (this.keys.has('ArrowLeft')) {
            this._startSpecialDunk(player, 'enterrada_costas_180', 'ENTERRADA DE COSTAS 180°!');
          } else {
            this._startSpecialDunk(player, 'enterrada_duas_maos', 'ENTERRADA 2 MÃOS!');
          }
          return;
        } else if (holdingE) {
          // E + D fora do garrafao: Pump Fake real (sem saltar + marcador pula + 2s sem toco + passo lateral!)
          this._startPumpFake(player);
          return;
        } else {
          // Sem E: inicia contagem de carga do botao D em toda a quadra!
          // (Na regiao de 2 pts: 0.8s..1.8s = enterrada; nos 3 pts: 0.8s..1.8s = chance maior de 3 pts; toque rapido = arremesso!)
          this.dunkCharge.active = true;
          this.dunkCharge.holdTime = 0;
        }
      } else {
        this._startBlock(player);
        return;
      }
    }

    // MIRA DE PASSE COM S (pressionar S nao toca ate largar; setas apontam direcao do passe!)
    if (hasBall && (this.keys.has('KeyS') || this.passAim.active)) {
      if (this.justPressed.has('KeyS')) {
        this.passAim.active = true;
        this.passAim.withE = holdingE;
        this.passAim.holdTime = 0;
        this.passAim.bounceTimer = 0;
        this.passAim.aimDir.set(Math.sin(player.facing), 0, Math.cos(player.facing));
      }

      if (this.passAim.active) {
        this.passAim.withE = this.passAim.withE || holdingE;

        const hasDir = mx !== 0 || mz !== 0;
        if (hasDir) {
          const len = Math.hypot(mx, mz);
          this.passAim.aimDir.set(mx / len, 0, mz / len);
          player.targetFacing = Math.atan2(mx / len, mz / len);
        }

        const candidate = this._findDirectionalPassTarget(player, this.passAim.aimDir, hasDir);
        this.passAim.targetId = candidate ? candidate.id : null;

        // Mostrar anel verde de mira sob o companheiro selecionado
        if (candidate) {
          this.passTargetRing.position.set(candidate.pos.x, 0.03, candidate.pos.z);
          this.passTargetRing.visible = true;
        } else {
          this.passTargetRing.visible = false;
        }

        // Soltou S -> executa o passe para o jogador na direcao (ou quica 1 vez silenciosamente se nao houver ninguem!)
        if (this.justReleased.has('KeyS') || !this.keys.has('KeyS')) {
          const useE = this.passAim.withE;
          this.passAim.active = false;
          this.passAim.bounceTimer = 0;
          this.passTargetRing.visible = false;

          if (candidate) {
            this._startPass(player, false, useE, candidate);
          } else {
            // Ninguem disponivel nessa direcao: quica a bola uma vez (sem banner visual!)
            player.animId = 'idle_bola';
            player.animProgress = 0.05;
          }
          return;
        }

        player.targetVel.set(0, 0, 0);

        // Se estiver executando o quique de protecao enquanto S continua pressionado:
        if (this.passAim.bounceTimer > 0) {
          this.passAim.bounceTimer = Math.max(0, this.passAim.bounceTimer - dt);
          player.animId = 'idle_bola';
          return;
        }

        // Regra do basquete (5s segurando a bola): se segurar demais, quica 1 vez silenciosamente e volta a segurar!
        this.passAim.holdTime += dt;
        if (this.passAim.holdTime >= 3.2) {
          this.passAim.holdTime = 0;
          this.passAim.bounceTimer = 0.65; // duracao exata de 1 quique completo em idle_bola
          player.animId = 'idle_bola';
          player.animProgress = 0.05;
          return;
        }

        // Enquanto segura S mirando, atleta segura a bola a frente na posicao de passe (sem quicar!)
        player.animId = 'preparando_passe';
        return;
      }
    } else if (this.passTargetRing) {
      this.passTargetRing.visible = false;
    }

    if (this.justPressed.has('KeyS') && !hasBall) {
      // Sem bola: troca selecao para o defensor do time mais proximo da bola
      const mates = this.players
        .filter((p) => p.team === 'home' && p.id !== player.id)
        .sort(
          (a, b) =>
            Math.hypot(a.pos.x - this.ball.pos.x, a.pos.z - this.ball.pos.z) -
            Math.hypot(b.pos.x - this.ball.pos.x, b.pos.z - this.ball.pos.z)
        );
      if (mates.length > 0) this.activeHomeId = mates[0].id;
    }

    if (this.justPressed.has('KeyA')) {
      if (hasBall) {
        if (holdingE) {
          // E + A com a bola: PONTE AÉREA (Alley-Oop)!
          this._startAlleyOop(player);
        } else {
          this._startPass(player, true, false);
        }
        return;
      } else {
        this._startStealAttempt(player);
        return;
      }
    }

    if (this.justPressed.has('KeyQ') && hasBall) {
      this._startCrossover(player);
      return;
    }

    // Detectar toques repetidos em W para ativar SUPER SPRINT (gasta turbo muito mais rapido!)
    this.sprintTap.burstTimer = Math.max(0, this.sprintTap.burstTimer - dt);
    if (this.justPressed.has('KeyW')) {
      if (this.elapsedTime - this.sprintTap.lastTapTime <= 0.42 && player.stamina > 6) {
        this.sprintTap.burstTimer = 0.72;
      }
      this.sprintTap.lastTapTime = this.elapsedTime;
    }
    if (player.stamina <= 2) {
      this.sprintTap.burstTimer = 0;
    }
    const isSuperSprint = this.sprintTap.burstTimer > 0 && player.stamina > 2;
    const isRunning = holdingW || isSuperSprint;

    // Movimentacao livre com aceleracao suave e giro interpolado
    const moving = mx !== 0 || mz !== 0;
    // Andar ou correr segurando E protege a bola, reduzindo a chance de roubo!
    player.protectingBall = Boolean(hasBall && moving && holdingE);
    if (moving) {
      const len = Math.hypot(mx, mz);
      mx /= len;
      mz /= len;
      const speed = isSuperSprint ? 7.75 : holdingW ? 5.9 : !hasBall && holdingQ ? 3.0 : 3.9;
      player.targetVel.set(mx * speed, 0, mz * speed);
      if (!hasBall && holdingQ) {
        // Na postura defensiva (Q), o marcador mantem o peito voltado para a bola ao deslizar lateralmente
        player.targetFacing = Math.atan2(this.ball.pos.x - player.pos.x, this.ball.pos.z - player.pos.z);
      } else {
        player.targetFacing = Math.atan2(mx, mz);
      }

      if (isSuperSprint) {
        player.stamina = Math.max(0, player.stamina - dt * 48);
        player.sprintEndTimer = 1.0;
      } else if (holdingW) {
        player.stamina = Math.max(0, player.stamina - dt * 18);
        player.sprintEndTimer = 1.0; // Marca que esteve correndo (criterio de 1s para roubo limpo!)
      } else {
        player.stamina = Math.min(100, player.stamina + dt * 18);
      }

      player.animId = hasBall
        ? isRunning ? 'correndo_bola' : 'andando_bola'
        : holdingQ ? 'marcando_defesa' : isRunning ? 'correndo' : 'andando';
    } else {
      player.targetVel.set(0, 0, 0);
      this.sprintTap.burstTimer = 0;
      player.stamina = Math.min(100, player.stamina + dt * 24);
      if (!hasBall && holdingQ) {
        player.targetFacing = Math.atan2(this.ball.pos.x - player.pos.x, this.ball.pos.z - player.pos.z);
      }
      player.animId = hasBall ? 'idle_bola' : holdingQ ? 'marcando_defesa' : 'idle';
    }
  }

  _updateAI(player, dt) {
    player.aiCooldown = Math.max(0, player.aiCooldown - dt);
    player.aiPauseTimer = Math.max(0, (player.aiPauseTimer || 0) - dt);
    const hasBall = this.ball.state === 'held' && this.ball.carrierId === player.id;
    const carrier = this._getCarrier();
    const targetHoopX = this._getTargetHoopX(player.team);
    const style = player.style || 'equilibrado';

    if (hasBall) {
      // IA com a bola: comportamento distinto por personalidade (Agressivo | Estrategico | Equilibrado)!
      const dx = targetHoopX - player.pos.x;
      const dz = 0 - player.pos.z;
      const dist = Math.hypot(dx, dz);
      const nearestDef = this.players
        .filter((o) => o.team !== player.team)
        .sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos))[0];
      const defDist = nearestDef ? nearestDef.pos.distanceTo(player.pos) : 99;
      const mates = this.players.filter((m) => m.team === player.team && m.id !== player.id);

      // 1) Enterradas no garrafao (Agressivo enterra muito mais!)
      const dunkProb = style === 'agressivo' ? 0.08 : style === 'equilibrado' ? 0.045 : 0.02;
      if (this._isInsideOpponentKey(player) && player.aiCooldown <= 0 && Math.random() < dunkProb) {
        const dunks = ['enterrada_duas_maos', 'enterrada_debaixo_perna', 'enterrada_costas_180'];
        const pick = dunks[Math.floor(Math.random() * dunks.length)];
        this._startSpecialDunk(player, pick, 'CPU ENTERROU!');
        player.aiCooldown = 1.4;
        return;
      }

      // 2) Se esta em pausa estrategica cadenciando o jogo (segurando a bola / lendo a defesa)
      if (player.aiPauseTimer > 0) {
        player.targetVel.set(0, 0, 0);
        player.targetFacing = Math.atan2(dx, dz);
        player.animId = player.aiPauseTimer > 0.35 ? 'preparando_passe' : 'idle_bola';
        if (player.aiCooldown <= 0 && mates.length > 0 && Math.random() < 0.03) {
          const openMate = mates[Math.floor(Math.random() * mates.length)];
          this._startPass(player, false, false, openMate);
          player.aiPauseTimer = 0;
          player.aiCooldown = 1.3;
        }
        return;
      }

      // 3) Reacoes taticas quando ha marcador proximo (dribles ofensivos vs fintas/cadencia!)
      if (defDist < 2.25 && player.aiCooldown <= 0) {
        if (style === 'agressivo' && Math.random() < 0.055) {
          // Agressivo usa dribles ofensivos (giro ou esquiva lateral) para furar a defesa!
          const moves = ['spin', 'dodge_up', 'dodge_down'];
          this._startCrossover(player, moves[Math.floor(Math.random() * moves.length)]);
          player.aiCooldown = 1.6;
          return;
        } else if (style === 'estrategico' && Math.random() < 0.05) {
          // Estrategico faz Pump Fake no lugar, ou pausa cadenciando, ou toca para companheiro livre!
          const r = Math.random();
          if (r < 0.42 && dist < 8.5) {
            this._startPumpFake(player);
            player.aiCooldown = 1.35;
            return;
          } else if (r < 0.74 && mates.length > 0) {
            const bestMate = mates.sort(
              (a, b) => Math.abs(a.pos.x - targetHoopX) - Math.abs(b.pos.x - targetHoopX)
            )[0];
            this._startPass(player, false, false, bestMate);
            player.aiCooldown = 1.4;
            return;
          } else {
            player.aiPauseTimer = 0.85 + Math.random() * 0.65;
            player.aiCooldown = 0.9;
            return;
          }
        } else if (style === 'equilibrado' && Math.random() < 0.038) {
          // Equilibrado mistura drible debaixo da perna, finta e passe!
          const r = Math.random();
          if (r < 0.40) {
            this._startCrossover(player, r < 0.20 ? 'stepback_leg' : 'spin');
            player.aiCooldown = 1.6;
            return;
          } else if (r < 0.70 && dist < 8.0) {
            this._startPumpFake(player);
            player.aiCooldown = 1.4;
            return;
          } else if (mates.length > 0) {
            this._startPass(player, false, false, mates[Math.floor(Math.random() * mates.length)]);
            player.aiCooldown = 1.4;
            return;
          }
        }
      }

      // 4) Arremesso (Estrategico arremessa de mais longe/3pts; Agressivo prefere infiltrar!)
      const shotRange = style === 'estrategico' ? 7.6 : style === 'equilibrado' ? 6.4 : 4.8;
      const shotProb = style === 'estrategico' ? 0.032 : style === 'equilibrado' ? 0.026 : 0.020;
      if (dist < shotRange && player.aiCooldown <= 0 && Math.random() < shotProb) {
        this._startJumpShot(player);
        player.aiCooldown = 1.3;
        return;
      }

      // 5) Pausa natural de cadencia para jogadores estrategicos no perimetro
      if (style === 'estrategico' && dist > 5.0 && dist < 9.5 && player.aiCooldown <= 0 && Math.random() < 0.012) {
        player.aiPauseTimer = 0.75 + Math.random() * 0.6;
        player.aiCooldown = 1.4;
        return;
      }

      // 6) Ritmo de conducao conforme personalidade (Agressivo corre; Estrategico caminha; Equilibrado intercala!)
      const driveSpeed =
        style === 'agressivo' ? 4.9 : style === 'estrategico' ? 2.85 : 3.85;
      const desiredZ = Math.sin(this.elapsedTime * (style === 'agressivo' ? 2.0 : 1.1) + player.slotIndex * 1.7) * 2.6;
      const vx = Math.sign(dx) * driveSpeed;
      const vz = THREE.MathUtils.clamp((desiredZ - player.pos.z) * 1.8, -driveSpeed * 0.75, driveSpeed * 0.75);
      player.targetVel.set(vx, 0, vz);
      player.targetFacing = Math.atan2(vx, vz);
      player.animId = Math.hypot(vx, vz) > 3.6 ? 'correndo_bola' : 'andando_bola';
    } else if (this.ball.state === 'loose') {
      // Correr atras do rebote!
      const dir = this.ball.pos.clone().sub(player.pos);
      dir.y = 0;
      if (dir.length() > 0.2) {
        dir.normalize().multiplyScalar(4.8);
        player.targetVel.copy(dir);
        player.targetFacing = Math.atan2(dir.x, dir.z);
        player.animId = 'correndo';
      }
    } else if (carrier && carrier.team === player.team) {
      // Companheiros de ataque em formacao 5-out ampla (ou disparando para espaco livre na Tabelinha!)
      const sideSign = Math.sign(targetHoopX);
      const attackSlots = [
        [targetHoopX - sideSign * 7.2, 0.0],
        [targetHoopX - sideSign * 5.6, 5.4],
        [targetHoopX - sideSign * 5.6, -5.4],
        [targetHoopX - sideSign * 2.8, 3.0],
        [targetHoopX - sideSign * 2.6, -3.0],
      ];
      let [tx, tz] = attackSlots[player.slotIndex % attackSlots.length];
      if (this.tabelinha.runnerId === player.id) {
        tx = targetHoopX - sideSign * 2.2;
        tz = carrier.pos.z >= 0 ? -2.2 : 2.2;
      }
      const dir = new THREE.Vector3(tx - player.pos.x, 0, tz - player.pos.z);
      if (dir.length() > 0.45) {
        const spd = this.tabelinha.runnerId === player.id ? 5.6 : 3.6;
        dir.normalize().multiplyScalar(spd);
        player.targetVel.copy(dir);
        player.targetFacing = Math.atan2(dir.x, dir.z);
        player.animId = spd > 4.5 ? 'correndo' : 'andando';
      } else {
        player.targetVel.set(0, 0, 0);
        player.targetFacing = Math.atan2(carrier.pos.x - player.pos.x, carrier.pos.z - player.pos.z);
        player.animId = 'idle';
      }
    } else if (carrier) {
      // Defesa homem-a-homem (cada defensor marca seu par de slotIndex, mantendo-se entre ele e a cesta)
      const assignment =
        this.players.find((o) => o.team !== player.team && o.slotIndex === player.slotIndex) || carrier;
      const ownHoopX = this._getTargetHoopX(carrier.team);
      const guardPos = new THREE.Vector3(
        THREE.MathUtils.lerp(assignment.pos.x, ownHoopX, 0.24),
        0,
        THREE.MathUtils.lerp(assignment.pos.z, 0, 0.24)
      );
      const toGuard = guardPos.sub(player.pos);
      const distToCarrier = carrier.pos.distanceTo(player.pos);

      if (carrier.actionType === 'shot' && distToCarrier < 1.9 && player.aiCooldown <= 0 && player.noBlockTimer <= 0) {
        this._startBlock(player);
        player.aiCooldown = 1.6;
        return;
      }

      if (this.mode === 'clandestino' && distToCarrier < 1.35 && player.aiCooldown <= 0 && Math.random() < 0.0045) {
        this._startStealAttempt(player);
        player.aiCooldown = 4.2;
        return;
      }

      if (toGuard.length() > 0.30) {
        toGuard.normalize().multiplyScalar(3.8);
        player.targetVel.copy(toGuard);
        player.targetFacing = Math.atan2(assignment.pos.x - player.pos.x, assignment.pos.z - player.pos.z);
        player.animId = assignment.pos.distanceTo(player.pos) < 2.2 ? 'marcando_defesa' : 'andando';
      } else {
        player.targetVel.set(0, 0, 0);
        player.targetFacing = Math.atan2(assignment.pos.x - player.pos.x, assignment.pos.z - player.pos.z);
        player.animId = 'marcando_defesa';
      }
    }
  }

  _updateBallPhysics(dt) {
    this.ball.pickupLock = Math.max(0, this.ball.pickupLock - dt);
    if (this.ball.state === 'tipoff') return;
    if (this.ball.state === 'held') {
      const c = this._getCarrier();
      if (c) this.ball.pos.copy(c.pos).add(new THREE.Vector3(0, 1.0, 0));
      return;
    }

    // Estado SWISH: bola descendo exatamente pelo centro da rede!
    if (this.ball.state === 'swish') {
      this.ball.swishTimer += dt;
      this.ball.pos.x = THREE.MathUtils.lerp(this.ball.pos.x, this.ball.shotTargetX, Math.min(1, dt * 16));
      this.ball.pos.z = THREE.MathUtils.lerp(this.ball.pos.z, 0, Math.min(1, dt * 16));
      this.ball.vel.y -= 9.5 * dt;
      this.ball.pos.y += this.ball.vel.y * dt;
      this.freeBallMesh.position.copy(this.ball.pos);
      this.freeBallMesh.rotation.x += dt * 4;
      if (this.ball.pos.y <= COURT_BOUNDS.rimY - 0.56) {
        this.ball.state = 'loose';
      }
      return;
    }

    const g = this.ball.state === 'shot' ? 14.5 : 12.0;
    const prevY = this.ball.pos.y;
    this.ball.vel.y -= g * dt;
    this.ball.pos.addScaledVector(this.ball.vel, dt);
    this.freeBallMesh.position.copy(this.ball.pos);
    this.freeBallMesh.rotation.x += dt * 9;

    // Verificar recepcao de passe ou conclusao de Ponte Aerea (Alley-Oop!)
    if (this.ball.state === 'alleyoop' && this.ball.passTargetId) {
      const distRim = Math.hypot(this.ball.pos.x - this.ball.shotTargetX, this.ball.pos.z);
      if (distRim < 0.92 && this.ball.pos.y <= COURT_BOUNDS.rimY + 0.65 && this.ball.vel.y < 1.8) {
        if (this.ball.shotWillScore) {
          // Ponte Aerea concluida com cravada no ar!
          this.ball.state = 'swish';
          this.ball.swishTimer = 0;
          this.ball.pos.set(this.ball.shotTargetX, COURT_BOUNDS.rimY - 0.04, 0);
          this.ball.vel.set(0, -4.8, 0);
          this.freeBallMesh.position.copy(this.ball.pos);
          this.freeBallMesh.visible = true;
          this._scoreBasket(this.ball.shotTeam, 2, 'PONTE AÉREA ESPETACULAR!!', true);
          return;
        } else {
          // Falhou na ponte aerea: bola bate no aro e sobra pro rebote!
          this.ball.state = 'loose';
          this.ball.vel.set(-Math.sign(this.ball.shotTargetX) * 3.0, 3.6, (Math.random() - 0.5) * 3.4);
          this._playSfx(this.sfxHoop);
          this._notifyBanner('PONTE AÉREA NO ARO! REBOTE!', 'info');
          return;
        }
      }
    }

    if (this.ball.state === 'pass' && this.ball.passTargetId) {
      const target = this._getPlayer(this.ball.passTargetId);
      if (target && target.pos.distanceTo(new THREE.Vector3(this.ball.pos.x, 0, this.ball.pos.z)) < 0.95 && this.ball.pos.y < 2.1) {
        this.ball.state = 'held';
        this.ball.carrierId = target.id;
        this.freeBallMesh.visible = false;
        this.lastPass = {
          passerId: this.ball.passerId || null,
          receiverId: target.id,
          team: target.team,
          time: this.elapsedTime,
        };
        if (target.team === 'home') this.activeHomeId = target.id;
        // Som aleatorio de tenis na recepcao do passe (nao toca sempre)
        if (this.sneakerReceptionCooldown <= 0 && Math.random() < 0.45) {
          this._playSfx(this.sfxSneakerReception);
          this.sneakerReceptionCooldown = 0.9;
        }
        return;
      }
    }

    // Verificar Cesta (bola descendo exatamente por cima do aro, sem nunca atravessar entre frames!)
    if (this.ball.state === 'shot' && this.ball.vel.y < 0) {
      const distRim = Math.hypot(this.ball.pos.x - this.ball.shotTargetX, this.ball.pos.z);
      const crossedRim = prevY >= COURT_BOUNDS.rimY && this.ball.pos.y <= COURT_BOUNDS.rimY;
      if (distRim < 0.42 && (Math.abs(this.ball.pos.y - COURT_BOUNDS.rimY) < 0.30 || crossedRim)) {
        if (this.ball.shotWillScore) {
          // Entra exatamente pelo centro da rede (swish!)
          this.ball.state = 'swish';
          this.ball.swishTimer = 0;
          this.ball.pos.set(this.ball.shotTargetX, COURT_BOUNDS.rimY - 0.02, 0);
          this.ball.vel.set(0, -2.4, 0);
          this._scoreBasket(
            this.ball.shotTeam,
            this.ball.shotPoints,
            this.ball.shotBehindBoard
              ? 'ARREMESSO IMPOSSÍVEL POR TRÁS DA TABELA!!'
              : this.ball.shotPoints === 3
              ? this.ball.shotPerfect
                ? 'TIMING PERFEITO!! BOLA DE 3!'
                : 'BOLA DE 3!'
              : 'CESTA!'
          );
          return;
        } else {
          // Quique metalico real na borda do aro para rebote!
          this.ball.state = 'loose';
          this.ball.vel.set(-Math.sign(this.ball.shotTargetX) * 2.5, 3.4, (Math.random() - 0.5) * 2.6);
          this._playSfx(this.sfxHoop);
          this._notifyBanner('REBOTE!', 'info');
        }
      }
    }

    // Quique no piso (bola livre apos arremesso, cesta ou rebote)
    if (this.ball.pos.y <= 0.13) {
      this.ball.pos.y = 0.13;
      if (this.ball.vel.y < -0.75) {
        this.sfxBounce.volume = Math.min(0.38, Math.max(0.11, Math.abs(this.ball.vel.y) * 0.07));
        this._playSfx(this.sfxBounce);
      }
      this.ball.vel.y = Math.abs(this.ball.vel.y) * 0.62;
      this.ball.vel.x *= 0.84;
      this.ball.vel.z *= 0.84;
      if (this.ball.state === 'shot' || this.ball.state === 'pass') {
        this.ball.state = 'loose';
      }
    }

    // Bola solta saindo pelas linhas de fundo ou lateral (Out of Bounds)
    if (this.ball.state === 'loose' && !this.scoringPause && !this.inbound.active && !this.finished) {
      const ballOutX = Math.abs(this.ball.pos.x) > COURT_BOUNDS.halfLength + 0.25;
      const ballOutZ = Math.abs(this.ball.pos.z) > COURT_BOUNDS.halfWidth + 0.25;
      if (ballOutX || ballOutZ) {
        const oppTeam = this.ncaa.possessionTeam === 'home' ? 'away' : 'home';
        if (ballOutX) {
          this._startInbound(oppTeam, 'baseline_oob', 'BOLA FORA PELO FUNDO — SAÍDA DE FUNDO', this.ball.pos.x, this.ball.pos.z);
        } else {
          this._startInbound(oppTeam, 'sideline', 'BOLA FORA PELA LATERAL — REPOSIÇÃO LATERAL', this.ball.pos.x, this.ball.pos.z);
        }
        return;
      }
    }

    // Pegar bola solta (rebote): reseta Shot Clock NCAA (20s rebote ofensivo / 30s rebote defensivo!)
    if (this.ball.state === 'loose' && !this.scoringPause && !this.inbound.active && this.ball.pickupLock <= 0 && this.ball.pos.y < 1.65) {
      for (const p of this.players) {
        if (p.stunTimer > 0) continue;
        const d = Math.hypot(p.pos.x - this.ball.pos.x, p.pos.z - this.ball.pos.z);
        if (d < 0.85) {
          const sameTeam = p.team === this.ncaa.possessionTeam;
          this.ball.state = 'held';
          this.ball.carrierId = p.id;
          this.freeBallMesh.visible = false;
          if (this.matchStats[p.team]) this.matchStats[p.team].rebounds += 1;
          if (p.team === 'home') this.activeHomeId = p.id;
          if (sameTeam) {
            this.ncaa.shotClock = Math.max(this.ncaa.shotClock, 20.0); // Regra NCAA: 20s no rebote ofensivo
          } else {
            this._resetNcaaPossessionTimers(p.team, 30.0);
          }
          break;
        }
      }
    }
  }

  _update(dt) {
    this.elapsedTime += dt;
    this.sneakerRunCooldown = Math.max(0, this.sneakerRunCooldown - dt);
    this.sneakerReceptionCooldown = Math.max(0, this.sneakerReceptionCooldown - dt);
    this.crowdHype = Math.max(0, this.crowdHype - dt * 0.45);
    if (this.tabelinha.timer > 0) {
      this.tabelinha.timer = Math.max(0, this.tabelinha.timer - dt);
      if (this.tabelinha.timer === 0) this.tabelinha.runnerId = null;
    }

    if (this.tipOff.active && !this.finished) {
      this._updateTipOff(dt);
    }
    this._updateReferee(dt);

    if (!this.finished && !this.inbound.active && !this.tipOff.active) {
      this.clockSeconds = Math.max(0, this.clockSeconds - dt);
      if (this.clockSeconds <= 0) {
        if (this.half === 1) {
          // Formato NCAA: transicao do 1º Tempo para o 2º Tempo (faltas coletivas zeram no intervalo!)
          this._playSfx(this.sfxBuzzer);
          this.half = 2;
          this.clockSeconds = this.halfDurationSeconds;
          this.ncaa.fouls = { home: 0, away: 0 };
          this._resetPossession('away', '2º TEMPO! BOLA EM JOGO');
        } else if (this.demoMode) {
          this.half = 1;
          this.clockSeconds = this.halfDurationSeconds;
          this.score = { home: 0, away: 0 };
          this._resetPossession('home', '');
        } else {
          this._finishMatch();
        }
      }

      // REGRAS TEMPORAIS OFICIAIS DA NCAA (Modo Oficial e Quadra de Bairro)
      if (this.mode !== 'clandestino') {
        const carrier = this._getCarrier();
        // 1) Shot Clock 30 segundos NCAA
        this.ncaa.shotClock = Math.max(0, this.ncaa.shotClock - dt);
        if (this.ncaa.shotClock <= 0 && this.ball.state !== 'shot' && this.ball.state !== 'swish') {
          const opp = this.ncaa.possessionTeam === 'home' ? 'away' : 'home';
          this._startInbound(opp, 'sideline', 'VIOLAÇÃO DE 30 SEGUNDOS (SHOT CLOCK)!', this.ball.pos.x, this.ball.pos.z);
          return;
        }

        if (carrier) {
          // 2) Regra de Backcourt (Volta de Bola) + Regra dos 10 Segundos NCAA
          if (!this.ncaa.crossedHalfCourt) {
            if (this._isInFrontcourt(carrier.team, carrier.pos.x)) {
              this.ncaa.crossedHalfCourt = true;
              this.ncaa.backcourtTimer = 0;
            } else {
              this.ncaa.backcourtTimer += dt;
              if (this.ncaa.backcourtTimer >= 10.0) {
                const opp = carrier.team === 'home' ? 'away' : 'home';
                this._startInbound(opp, 'sideline', 'VIOLAÇÃO DE 10 SEGUNDOS!', carrier.pos.x, carrier.pos.z);
                return;
              }
            }
          } else if (this._isInBackcourt(carrier.team, carrier.pos.x)) {
            // Voltou com a bola para a quadra de defesa apos ja ter passado do meio!
            const opp = carrier.team === 'home' ? 'away' : 'home';
            this._startInbound(opp, 'sideline', 'VIOLAÇÃO DE BACKCOURT (VOLTA DE BOLA)!', 0, carrier.pos.z);
            return;
          }

          // 3) Regra dos 3 Segundos no Garrafao Ofensivo
          if (this._isInsideOpponentKey(carrier) && carrier.actionType !== 'dunk' && carrier.actionType !== 'shot') {
            this.ncaa.keyTimer += dt;
            if (this.ncaa.keyTimer >= 3.0) {
              const opp = carrier.team === 'home' ? 'away' : 'home';
              this._startInbound(opp, 'sideline', 'VIOLAÇÃO DE 3 SEGUNDOS NO GARRAFÃO!', carrier.pos.x, carrier.pos.z);
              return;
            }
          } else {
            this.ncaa.keyTimer = Math.max(0, this.ncaa.keyTimer - dt * 2);
          }
        }
      }
    }

    // LOGICA DE REPOSICAO DE FUNDO / LATERAL (FASE 1: TRANSICAO ORGANICA | FASE 2: 5 SEGUNDOS NCAA)
    if (this.inbound.active && !this.finished) {
      const inbounder = this._getPlayer(this.inbound.playerId);
      if (inbounder) {
        if (this.inbound.phase === 'setup') {
          this.inbound.setupTimer += dt;
          const distToSpot = Math.hypot(inbounder.pos.x - this.inbound.inX, inbounder.pos.z - this.inbound.inZ);
          if (distToSpot < 0.36 || this.inbound.setupTimer >= 2.8) {
            inbounder.pos.set(this.inbound.inX, 0, this.inbound.inZ);
            inbounder.vel.set(0, 0, 0);
            inbounder.targetVel.set(0, 0, 0);
            inbounder.targetFacing = this.inbound.inFacing;
            this.inbound.phase = 'ready';
          }
        } else {
          // Fase 'ready': cobrador na linha, inicia cronometro oficial de 5 segundos NCAA!
          this.inbound.timer = Math.max(0, this.inbound.timer - dt);
          const mates = this.players.filter((m) => m.team === inbounder.team && m.id !== inbounder.id);
          if (inbounder.team === 'home' && !this.demoMode) {
            let mx = 0;
            let mz = 0;
            if (this.keys.has('ArrowLeft')) mx -= 1;
            if (this.keys.has('ArrowRight')) mx += 1;
            if (this.keys.has('ArrowUp')) mz -= 1;
            if (this.keys.has('ArrowDown')) mz += 1;
            const aim =
              mx !== 0 || mz !== 0
                ? new THREE.Vector3(mx, 0, mz).normalize()
                : new THREE.Vector3(Math.sin(inbounder.facing), 0, Math.cos(inbounder.facing));
            const target = this._findDirectionalPassTarget(inbounder, aim, mx !== 0 || mz !== 0) || mates[0] || null;

            if (target) {
              this.passTargetRing.position.set(target.pos.x, 0.03, target.pos.z);
              this.passTargetRing.visible = true;
            }
            if (this.justPressed.has('KeyS') || this.justPressed.has('KeyA') || this.justPressed.has('KeyD')) {
              this.passTargetRing.visible = false;
              this._executeInboundPass(inbounder, target);
            }
          } else {
            this.inbound.aiDelay -= dt;
            if (this.inbound.aiDelay <= 0) {
              this._executeInboundPass(inbounder, mates[0] || null);
            }
          }

          // Violacao de 5 segundos na reposicao (NCAA)
          if (this.inbound.active && this.inbound.timer <= 0) {
            this.passTargetRing.visible = false;
            const opp = inbounder.team === 'home' ? 'away' : 'home';
            this._startInbound(opp, 'sideline', 'VIOLAÇÃO DE 5 SEGUNDOS NA REPOSIÇÃO!', inbounder.pos.x, inbounder.pos.z);
            return;
          }
        }
      }
    }

    // Atualizar atletas
    let customBallHolder = null;
    for (const p of this.players) {
      p.isHuman = !this.demoMode && p.id === this.activeHomeId;
      p.noBlockTimer = Math.max(0, p.noBlockTimer - dt);
      p.sprintEndTimer = Math.max(0, p.sprintEndTimer - dt);
      // Circulo de indicacao e etiqueta de nome aparecem APENAS no jogador selecionado pelo player
      p.ring.visible = p.isHuman;
      if (p.nameTag) p.nameTag.visible = p.isHuman;
      if (p.isHuman) {
        p.ring.material.color.set('#facc15');
      }

      if (this.tipOff.active) {
        // Durante o Tip-Off, jogadores mantem postura de salto/prontidao controlada por _updateTipOff
        if (p.jumpY > 0) {
          p.animProgress = Math.min(0.65, p.animProgress + dt * 0.9);
        } else {
          p.animProgress = (p.animProgress + dt / animDuration(p.animId)) % 1;
        }
      } else if (p.stunTimer > 0) {
        p.stunTimer = Math.max(0, p.stunTimer - dt);
        p.vel.multiplyScalar(0.85);
        p.animId = 'idle';
      } else if (p.actionLock > 0) {
        p.actionLock = Math.max(0, p.actionLock - dt);
        const dur = animDuration(p.animId);
        p.animProgress = Math.min(1, p.animProgress + dt / dur);

        // Eventos de hit-frame das acoes
        if (p.actionType === 'shot' && p.actionMeta && !p.actionMeta.released && p.animProgress >= 0.48) {
          p.actionMeta.released = true;
          this._launchBallShot(p, p.actionMeta);
        } else if (p.actionType === 'pass' && p.actionMeta && !p.actionMeta.released && p.animProgress >= 0.40) {
          p.actionMeta.released = true;
          const target = this._getPlayer(p.actionMeta.targetId);
          if (target) this._launchBallPass(p, target, p.actionMeta.isLong);
        } else if (p.actionType === 'alleyoop_pass' && p.actionMeta && !p.actionMeta.released && p.animProgress >= 0.36) {
          p.actionMeta.released = true;
          this._launchAlleyOopLob(p, p.actionMeta);
        } else if (p.actionType === 'alleyoop_catch' && p.actionMeta) {
          const moveT = Math.min(1, p.animProgress / 0.68);
          p.pos.lerpVectors(p.actionMeta.startPos, p.actionMeta.endPos, moveT);
        } else if (p.actionType === 'dunk' && p.actionMeta) {
          const moveEnd = p.actionMeta.moveEndAt || 0.65;
          const scoreAt = p.actionMeta.scoreAt || 0.66;
          const moveT = Math.min(1, p.animProgress / moveEnd);
          p.pos.lerpVectors(p.actionMeta.startPos, p.actionMeta.endPos, moveT);
          if (!p.actionMeta.scored && p.animProgress >= scoreAt) {
            p.actionMeta.scored = true;
            this.ball.carrierId = null;
            this.ball.shotTargetX = p.actionMeta.hoopX;
            this.ball.swishTimer = 0;

            if (p.actionMeta.willBeBlocked) {
              // Marcador frontal deu TOCO na tentativa de enterrada!
              const blocker = this._getPlayer(p.actionMeta.blockerId);
              this.ball.state = 'loose';
              this.ball.pos.set(p.actionMeta.hoopX - Math.sign(p.actionMeta.hoopX) * 0.45, COURT_BOUNDS.rimY - 0.15, 0);
              this.ball.vel.set(-Math.sign(p.actionMeta.hoopX) * 4.2, 2.8, (Math.random() - 0.5) * 4.2);
              this.freeBallMesh.position.copy(this.ball.pos);
              this.freeBallMesh.visible = true;
              if (blocker && this.matchStats[blocker.team]) this.matchStats[blocker.team].blocks += 1;
              this._playSfx(this.sfxBlock);
              this._notifyBanner('TOCO NA ENTERRADA!!', 'dunk');
              if (blocker) {
                blocker.actionType = 'celebrate';
                blocker.animId = 'comemoracao_toco';
                blocker.animProgress = 0;
                blocker.actionLock = 0.9;
              }
            } else if (p.actionMeta.willScore === false) {
              // Soltou longe demais do garrafao -> perdeu altura no salto e a bola BATEU NO ARO!
              this.ball.state = 'loose';
              this.ball.pos.set(p.actionMeta.hoopX - Math.sign(p.actionMeta.hoopX) * 0.22, COURT_BOUNDS.rimY - 0.08, 0);
              this.ball.vel.set(-Math.sign(p.actionMeta.hoopX) * 3.1, 3.3, (Math.random() - 0.5) * 3.0);
              this.freeBallMesh.position.copy(this.ball.pos);
              this.freeBallMesh.visible = true;
              this._playSfx(this.sfxHoop);
              this._notifyBanner('BATEU NO ARO! REBOTE!', 'info');
            } else {
              // Solta a bola fisicamente dentro do aro descendo pela rede com forca!
              this.ball.state = 'swish';
              this.ball.pos.set(p.actionMeta.hoopX, COURT_BOUNDS.rimY - 0.04, 0);
              this.ball.vel.set(0, -4.4, 0);
              this.freeBallMesh.position.copy(this.ball.pos);
              this.freeBallMesh.visible = true;
              const dunkMsg = p.animId === 'enterrada_jordan' ? 'AIR JORDAN!!' : 'CRAVADA ESPETACULAR!';
              this._scoreBasket(p.team, 2, dunkMsg, true, p.actionMeta.extraDelayMs || 0);
            }
          }
        } else if (p.actionType === 'crossover' && p.actionMeta) {
          // Suaviza o deslocamento no drible por debaixo da perna e nas esquivas laterais (evita deslocamento exagerado!)
          if (p.actionMeta.moveKind === 'stepback_leg') {
            p.vel.multiplyScalar(0.90);
          } else if (p.actionMeta.moveKind === 'dodge_up' || p.actionMeta.moveKind === 'dodge_down') {
            p.vel.multiplyScalar(0.93);
          }
          // Som do quique no meio do drible
          if (!p.actionMeta.bounced && p.animProgress >= 0.46) {
            p.actionMeta.bounced = true;
            this.sfxBounce.volume = 0.31;
            this._playSfx(this.sfxBounce);
          }
        } else if (
          p.actionType === 'block' &&
          p.actionMeta &&
          !p.actionMeta.blocked &&
          p.noBlockTimer <= 0 &&
          p.animProgress > 0.30 &&
          p.animProgress < 0.65
        ) {
          // Checar se bloqueia bola em arremesso proximo!
          if (
            this.ball.state === 'shot' &&
            this.ball.shotTeam !== p.team &&
            Math.hypot(this.ball.pos.x - p.pos.x, this.ball.pos.z - p.pos.z) < 1.35
          ) {
            p.actionMeta.blocked = true;
            this.ball.state = 'loose';
            this.ball.vel.set(-this.ball.vel.x * 0.7, 2.5, (Math.random() - 0.5) * 4.0);
            if (this.matchStats[p.team]) this.matchStats[p.team].blocks += 1;
            this._playSfx(this.sfxBlock);
            this._notifyBanner('TOCO MONSTRO!!', 'dunk');
            p.actionType = 'celebrate';
            p.animId = 'comemoracao_toco';
            p.animProgress = 0;
            p.actionLock = 0.9;
          }
        }

        if (p.actionLock <= 0) {
          p.actionType = null;
          if (p.isInboundPass) {
            // Apos soltar o passe da reposicao, o jogador entra suavemente de volta na quadra
            p.isInboundPass = false;
            p.pos.x = THREE.MathUtils.clamp(p.pos.x, -COURT_BOUNDS.halfLength + 0.85, COURT_BOUNDS.halfLength - 0.85);
            p.pos.z = THREE.MathUtils.clamp(p.pos.z, -COURT_BOUNDS.halfWidth + 0.85, COURT_BOUNDS.halfWidth - 0.85);
          }
        }
      } else if (!this.finished) {
        if (this.inbound.active && p.inboundTarget) {
          // Reorganizacao organica em quadra durante a reposicao (correndo, andando ou firmando posicao!)
          const tgt = p.inboundTarget;
          const dx = tgt.x - p.pos.x;
          const dz = tgt.z - p.pos.z;
          const dist = Math.hypot(dx, dz);
          const isInbounderPlayer = p.id === this.inbound.playerId;

          if (tgt.mode !== 'hold' && dist > 0.28 && !(isInbounderPlayer && this.inbound.phase === 'ready')) {
            const spd = tgt.speed;
            p.targetVel.set((dx / dist) * spd, 0, (dz / dist) * spd);
            p.targetFacing = Math.atan2(dx, dz);
            p.animId = isInbounderPlayer ? 'correndo_bola' : tgt.mode === 'run' ? 'correndo' : 'andando';
            const cycleDist = p.animId === 'correndo' ? 3.1 : 2.1;
            const stepRate = Math.max(0.3, p.vel.length() / cycleDist);
            p.animProgress = (p.animProgress + dt * stepRate) % 1;
          } else {
            p.targetVel.set(0, 0, 0);
            p.targetFacing = tgt.facing;
            p.animId = tgt.arriveAnim;
            p.animProgress = (p.animProgress + dt / animDuration(p.animId)) % 1;
          }
        } else {
          p.prevAnimProgress = p.animProgress;
          if (p.isHuman) {
            this._handleHumanInput(p, dt);
          } else {
            this._updateAI(p, dt);
          }
          const dur = animDuration(p.animId);
          // Sincronizar cadencia da passada com a velocidade real no piso (evita pes patinando!)
          const isLocomotion =
            p.animId === 'andando' ||
            p.animId === 'andando_bola' ||
            p.animId === 'correndo' ||
            p.animId === 'correndo_bola';
          if (isLocomotion) {
            const speed = p.vel.length();
            const cycleDist = p.animId.startsWith('correndo') ? 3.1 : 2.1;
            const stepRate = Math.max(0.25, speed / cycleDist);
            p.animProgress = (p.animProgress + dt * stepRate) % 1;
          } else if (p.animId === 'marcando_defesa') {
            const speed = p.vel.length();
            const stepRate = speed > 0.25 ? Math.max(0.95, speed / 1.45) : 1 / dur;
            p.animProgress = (p.animProgress + dt * stepRate) % 1;
          } else {
            p.animProgress = (p.animProgress + dt / dur) % 1;
          }

          // Disparar som de quique no instante exato em que a bola bate no chao (animProgress cruza 0.50)
          const isDribble =
            p.animId === 'idle_bola' || p.animId === 'andando_bola' || p.animId === 'correndo_bola';
          const holdsBall = this.ball.state === 'held' && this.ball.carrierId === p.id;
          if (holdsBall && isDribble && p.prevAnimProgress < 0.50 && p.animProgress >= 0.50) {
            this.sfxBounce.volume = 0.31;
            this._playSfx(this.sfxBounce);
          }
        }
      }

      // Integrar velocidade suave, giro interpolado e inclinacao dinamica nas curvas (banking!)
      if (p.actionType !== 'dunk' && p.actionType !== 'alleyoop_catch') {
        if (p.actionLock <= 0 && p.stunTimer <= 0) {
          const defSlow = !this.inbound.active ? this._getDefensiveSlowFactor(p) : 1.0;
          const effTargetVel = defSlow < 1 ? p.targetVel.clone().multiplyScalar(defSlow) : p.targetVel;
          p.vel.lerp(effTargetVel, Math.min(1, dt * 11));
          let angleDiff = ((p.targetFacing - p.facing + Math.PI) % (Math.PI * 2)) - Math.PI;
          if (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
          const speedRatio = Math.min(1, p.vel.length() / 5.5);
          const desiredBank = THREE.MathUtils.clamp(-angleDiff * 0.45 * speedRatio, -0.34, 0.34);
          p.bankLean = THREE.MathUtils.lerp(p.bankLean, desiredBank, Math.min(1, dt * 10));
          p.facing = lerpAngle(p.facing, p.targetFacing, dt * 11);
        } else {
          p.bankLean = THREE.MathUtils.lerp(p.bankLean, 0, Math.min(1, dt * 10));
        }
        p.pos.addScaledVector(p.vel, dt);
      }

      // Detectar troca de animacao e iniciar cross-fade suave de 0.12s
      if (p.animId !== p.prevAnimId) {
        const wasIdle = p.prevAnimId === 'idle' || p.prevAnimId === 'idle_bola' || p.prevAnimId === 'marcando_defesa';
        const isStartingMove =
          p.animId === 'andando' ||
          p.animId === 'andando_bola' ||
          p.animId === 'correndo' ||
          p.animId === 'correndo_bola';
        // Som aleatorio de tenis arrancando na quadra ao comecar a andar/correr
        if (wasIdle && isStartingMove && this.sneakerRunCooldown <= 0 && Math.random() < 0.35) {
          this._playSfx(this.sfxSneakerRun);
          this.sneakerRunCooldown = 1.6;
        }
        p.blendSnap = captureRigPose(p.model.rig);
        p.blendAlpha = 0;
        p.prevAnimId = p.animId;
      }
      if (p.blendAlpha < 1) {
        p.blendAlpha = Math.min(1, p.blendAlpha + dt / 0.12);
      }

      // REGRA UNIVERSAL (PRD 4.2): OUT OF BOUNDS com a bola!
      // Diferencia saida pela LINHA DE FUNDO (outX -> baseline_oob) de saida pela LATERAL (outZ -> sideline)!
      const isInbounder = this.inbound.active && p.id === this.inbound.playerId;
      const isCarrier = this.ball.state === 'held' && this.ball.carrierId === p.id;
      const outX = Math.abs(p.pos.x) > COURT_BOUNDS.halfLength;
      const outZ = Math.abs(p.pos.z) > COURT_BOUNDS.halfWidth;
      if (
        isCarrier &&
        !isInbounder &&
        !p.isInboundPass &&
        !this.inbound.active &&
        !this.scoringPause &&
        p.actionType !== 'dunk' &&
        p.actionType !== 'pass' &&
        (outX || outZ)
      ) {
        const oppTeam = p.team === 'home' ? 'away' : 'home';
        if (outX) {
          this._startInbound(oppTeam, 'baseline_oob', 'FORA PELA LINHA DE FUNDO — SAÍDA DE FUNDO', p.pos.x, p.pos.z);
        } else {
          this._startInbound(oppTeam, 'sideline', 'FORA PELA LATERAL — REPOSIÇÃO LATERAL', p.pos.x, p.pos.z);
        }
        return;
      }

      // Impedir jogadores sem bola de sair da arena externa (permite inbounder ficar fora da linha ate soltar o passe)
      if (!isInbounder && !p.isInboundPass) {
        p.pos.x = THREE.MathUtils.clamp(p.pos.x, -COURT_BOUNDS.halfLength - 0.5, COURT_BOUNDS.halfLength + 0.5);
        p.pos.z = THREE.MathUtils.clamp(p.pos.z, -COURT_BOUNDS.halfWidth - 0.5, COURT_BOUNDS.halfWidth + 0.5);
      }

      // Separacao fisica suave entre atletas (evita sobreposicao no 5v5)
      for (const other of this.players) {
        if (other === p || p.actionType === 'dunk' || other.actionType === 'dunk') continue;
        const dx = p.pos.x - other.pos.x;
        const dz = p.pos.z - other.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.001 && dist < 0.72) {
          const push = (0.72 - dist) * 0.5;
          p.pos.x += (dx / dist) * push;
          p.pos.z += (dz / dist) * push;
        }
      }

      // Aterrissagem suave caso o jogador ainda esteja no ar logo apos dar um tapa no Tip-Off
      if (!this.tipOff.active && (p.jumpY > 0 || p.jumpVy !== 0)) {
        p.jumpVy -= 16.0 * dt;
        p.jumpY = Math.max(0, p.jumpY + p.jumpVy * dt);
        if (p.jumpY <= 0) p.jumpVy = 0;
      }

      // Atualiza anchor externo (posicao/direcao em quadra) e aplica animacao local no rig sem zerar a quadra!
      p.anchor.position.set(p.pos.x, p.jumpY || 0, p.pos.z);
      p.anchor.rotation.y = p.facing;
      p.ring.position.set(p.pos.x, 0.02, p.pos.z);
      if (p.nameTag) p.nameTag.position.set(p.pos.x, 0.028, p.pos.z + 0.76);

      const moveSpeed = THREE.MathUtils.clamp(p.vel.length() / 2.2, 0, 1.35);
      applyAnimationPose(p.model.rig, p.animId, p.animProgress, { autoExpression: true, moveSpeed });
      // Se tentou enterrar longe demais do garrafao, perde altura no salto antes de alcancar o aro!
      if (p.actionType === 'dunk' && p.actionMeta && p.actionMeta.willScore === false && !p.actionMeta.willBeBlocked) {
        p.model.rig.root.position.y *= 0.72;
      }
      // Inclinacao dinamica de curva (banking) e rebaixamento do centro de gravidade ao mudar de direcao!
      if (p.actionLock <= 0 && Math.abs(p.bankLean) > 0.005) {
        p.model.rig.hips.position.y -= Math.abs(p.bankLean) * 0.15;
        p.model.rig.hips.rotation.z += p.bankLean * 0.45;
        if (p.model.rig.abdomen) p.model.rig.abdomen.rotation.z += p.bankLean * 0.55;
        p.model.rig.chest.rotation.z += p.bankLean * 0.35;
      }
      if (p.blendAlpha < 1 && p.blendSnap) {
        blendRigFromSnapshot(p.model.rig, p.blendSnap, p.blendAlpha);
      }
      // Mostrar a bola interna do rig apenas quando o atleta realmente esta segurando a bola!
      const showRigBall =
        isCarrier ||
        (p.actionType === 'dunk' && p.actionMeta && !p.actionMeta.scored) ||
        (p.actionType === 'shot' && p.actionMeta && !p.actionMeta.released) ||
        (p.actionType === 'pass' && p.actionMeta && !p.actionMeta.released) ||
        (p.actionType === 'alleyoop_pass' && p.actionMeta && !p.actionMeta.released) ||
        p.actionType === 'pumpfake' ||
        p.actionType === 'crossover';
      p.model.rig.ball.visible = showRigBall;
      if (p.customGlb && showRigBall) {
        customBallHolder = p;
      }
      // Atualiza animacao embutida caso o jogador esteja usando um modelo .glb personalizado do Estudio!
      if (p.customGlb) {
        if (p.customGlb.mixer) {
          if (p.customGlb.setAnimation) {
            p.customGlb.setAnimation(p.animId, 0.12);
          }
          const isLocomotionAnim =
            p.animId === 'andando' ||
            p.animId === 'andando_bola' ||
            p.animId === 'correndo' ||
            p.animId === 'correndo_bola';
          const spdScale = isLocomotionAnim ? Math.max(0.55, Math.min(1.6, p.vel.length() / 4.2 + 0.35)) : 1.0;
          p.customGlb.mixer.update(dt * spdScale);
        } else {
          // Pequeno balanco organico de corrida para modelos .glb estaticos
          const spd = p.vel.length();
          p.customGlb.group.position.y = spd > 0.35 ? Math.abs(Math.sin(this.elapsedTime * 11)) * 0.08 : 0;
        }
      }
    }

    this._updateBallPhysics(dt);

    // Mantem a bola 3D real do jogo visivel e sincronizada com a mao/drible do modelo .glb personalizado!
    if (customBallHolder) {
      customBallHolder.anchor.updateMatrixWorld(true);
      customBallHolder.model.rig.ball.getWorldPosition(this._tmpBallWorld);
      this.freeBallMesh.position.copy(this._tmpBallWorld);
      this.freeBallMesh.rotation.copy(customBallHolder.model.rig.ball.rotation);
      this.freeBallMesh.visible = true;
    } else if (this.ball.state === 'held') {
      this.freeBallMesh.visible = false;
    }
    this.court.update(dt, this.elapsedTime, this.crowdHype);

    // Camera dinamica com 3 modos selecionaveis pela tecla C (Live [Padrao] | Lateral | Jogo)
    const bx = this.ball.pos.x;
    const bz = this.ball.pos.z;
    if (this.tipOff.active) {
      // Enquadramento dramatico do Tip-Off acompanhando a bola alçada pelo juiz no circulo central!
      const ballLift = THREE.MathUtils.clamp((this.ball.pos.y - 1.2) * 0.45, 0, 1.8);
      this.camera.position.lerp(new THREE.Vector3(0, 5.4 + ballLift * 0.6, 10.6), dt * 4.2);
      this.cameraTarget.lerp(new THREE.Vector3(0, 1.45 + ballLift, 0), dt * 5.2);
      this.camera.lookAt(this.cameraTarget);
    } else if (this.cameraMode === 'jogo') {
      // JOGO: igual a lateral, porem mais proxima, mais baixa e mais lateral!
      const fx = THREE.MathUtils.clamp(bx * 0.72, -9.2, 9.2);
      const fz = THREE.MathUtils.clamp(bz * 0.42, -3.2, 3.2);
      this.camera.position.lerp(new THREE.Vector3(fx, 6.3, 11.4 + fz * 0.48), dt * 4.5);
      this.cameraTarget.lerp(new THREE.Vector3(fx * 0.94, 1.25, fz * 0.72), dt * 5.5);
      this.camera.lookAt(this.cameraTarget);
    } else if (this.cameraMode === 'live') {
      // LIVE: gira levemente a quadra para angulo diagonal dinamico acompanhando onde a bola esta!
      const sideBias = THREE.MathUtils.clamp(bx / 10.5, -1, 1);
      const camX = THREE.MathUtils.clamp(bx * 0.85 - sideBias * 4.4, -10.8, 10.8);
      const camZ = 12.6 - Math.abs(sideBias) * 2.4 + THREE.MathUtils.clamp(bz * 0.35, -2.0, 2.0);
      const camY = 7.4 - Math.abs(sideBias) * 0.6;
      this.camera.position.lerp(new THREE.Vector3(camX, camY, camZ), dt * 3.6);
      this.cameraTarget.lerp(
        new THREE.Vector3(
          THREE.MathUtils.clamp(bx * 0.78 + sideBias * 1.9, -11.5, 11.5),
          1.35,
          THREE.MathUtils.clamp(bz * 0.52, -3.4, 3.4)
        ),
        dt * 4.5
      );
      this.camera.lookAt(this.cameraTarget);
    } else {
      // LATERAL (Padrao): visao aerea ampla de transmissao
      const focusX = THREE.MathUtils.clamp(bx * 0.58, -7.2, 7.2);
      const focusZ = THREE.MathUtils.clamp(bz * 0.30, -2.6, 2.6);
      this.camera.position.lerp(new THREE.Vector3(focusX, 10.2, 16.2 + focusZ * 0.35), dt * 4.2);
      this.cameraTarget.lerp(new THREE.Vector3(focusX * 0.85, 1.35, focusZ * 0.6), dt * 5.0);
      this.camera.lookAt(this.cameraTarget);
    }

    // Notificar HUD (incluindo Shot Clock 30s, Faltas NCAA, Tempo e Reposicao de fundo)
    const human = this._getPlayer(this.activeHomeId);
    if (this.callbacks.onHudUpdate) {
      this.callbacks.onHudUpdate({
        score: this.score,
        fouls: this.ncaa.fouls,
        half: this.half,
        clockSeconds: this.clockSeconds,
        shotClock: this.ncaa.shotClock,
        stamina: human ? human.stamina : 100,
        inKey: human ? this._isInsideOpponentKey(human) : false,
        hasBall: human ? this.ball.state === 'held' && this.ball.carrierId === human.id : false,
        tabelinhaTimer: this.tabelinha.timer,
        inboundActive: this.inbound.active,
        inboundPhase: this.inbound.phase,
        inboundKind: this.inbound.kind,
        inboundTimer: this.inbound.timer,
        inboundIsHuman: this.inbound.active && this.inbound.team === 'home',
        tipOffActive: this.tipOff.active,
        tipOffPhase: this.tipOff.phase,
        tipOffCountdown: this.tipOff.countdown,
        tipOffJumped: this.tipOff.homeJumped,
        tipOffAction: this.tipOff.homeAction,
        dunkChargeActive: this.dunkCharge.active,
        dunkChargeTime: this.dunkCharge.holdTime,
        dunkChargeIs3Pt: Boolean(human && !this._isInTwoPointRegion(human)),
        isSuperSprint: this.sprintTap.burstTimer > 0 && Boolean(human && human.stamina > 2),
      });
    }

    this.justPressed.clear();
    this.justReleased.clear();
  }

  _loop(now) {
    if (this.disposed) return;
    this._rafId = requestAnimationFrame(this._loop);
    const dt = Math.min((now - this._lastTime) / 1000, 0.05);
    this._lastTime = now;
    if (!this.paused) {
      this._update(dt);
    }
    this._renderFrame();
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this._rafId);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('resize', this._onResize);
    if (this.reflectionRT) this.reflectionRT.dispose();
    if (this.postRT) this.postRT.dispose();
    this.renderer.dispose();
  }
}
