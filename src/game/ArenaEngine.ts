import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {
  ActiveEffect,
  GameHudSnapshot,
  GameSettings,
  MvpEntry,
  RoastBanner,
  StreamEventPayload,
  TikTokConnectionStatus,
} from '../types/game';
import {
  createArenaEnvironment,
  createBananaPeelModel,
  createGoblinModel,
  createHeavyBruteModel,
  createKnightGremlinModel,
  createMegaBossModel,
  createPickupModel,
  createStreamerModel,
  createThrownSlipperModel,
  type ArenaEnvironment,
  type EnemyRig,
  type StreamerRig,
} from './models';
import { soundEngine } from './soundEngine';
import { createComicPopupTexture, createNameplateTexture } from './textures';

const ARENA_RADIUS = 11.1;

// Pre-allocated math scratchpads (Zero GC in render loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _mouseNdc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

interface EnemyActor {
  id: number;
  kind: 'goblin' | 'knight' | 'brute' | 'boss';
  name: string;
  ownerKey?: string;
  rig: EnemyRig;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  radius: number;
  vx: number;
  vz: number;
  hitFlash: number;
  fallY: number;
  attackCooldown: number;
  rangedCooldown: number;
  seed: number;
  nameplateTex?: THREE.CanvasTexture;
}

interface ProjectileActor {
  mesh: THREE.Mesh;
  vx: number;
  vz: number;
  life: number;
  damage: number;
}

interface EnemyProjectileActor {
  group: THREE.Group;
  vx: number;
  vz: number;
  life: number;
  damage: number;
}

interface PickupActor {
  kind: 'coin' | 'ayran';
  group: THREE.Group;
  life: number;
  bobOffset: number;
}

interface BananaTrap {
  group: THREE.Group;
  life: number;
}

interface ParticleBurst {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface FloatingSprite {
  sprite: THREE.Sprite;
  texture: THREE.CanvasTexture;
  vy: number;
  life: number;
  maxLife: number;
}

export interface ArenaCallbacks {
  onHudUpdate: (snapshot: GameHudSnapshot) => void;
  onRoast: (banner: RoastBanner) => void;
  onBruteDeath?: (username: string) => void;
  onWebGlError: (message: string) => void;
}

export class ArenaEngine {
  private container: HTMLElement;
  private callbacks: ArenaCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl = false;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();

  private env!: ArenaEnvironment;
  private streamer!: StreamerRig;
  private targetMarker!: THREE.Mesh;

  // Game state
  private settings: GameSettings = {
    autoPilot: true,
    tiktokVerticalFrame: true,
    greenScreen: false,
    muted: false,
    sfxVolume: 60,
  };

  private playerPos = new THREE.Vector3(0, 0, 0);
  private playerVel = new THREE.Vector3(0, 0, 0);
  private playerYaw = 0;
  private walkPhase = 0;
  private attackCooldown = 0;
  private swingTimer = 0;
  private hurtFlash = 0;
  private slipSpinTimer = 0;
  private clickMoveTarget: THREE.Vector3 | null = null;
  private dashCooldown = 0;
  private lastAutoDir = new THREE.Vector2(1, 0);

  private hp = 130;
  private maxHp = 130;
  private shieldHp = 0;
  private score = 0;
  private gold = 0;
  private goldGoal = 200000;
  private level = 1;
  private xp = 0;
  private nextXp = 100;
  private survivalSeconds = 0;
  private bestSurvivalSeconds = 0;
  private streamerWins = 0;
  private chatWins = 0;
  private isGameOver = false;
  private roundResult: 'win' | 'lose' | null = null;
  private reviveCountdown = 0;
  private invulnTimer = 0;
  private totalLikes = 0;
  private totalGifts = 0;

  private freezeTimer = 0;
  private bigHeadTimer = 0;
  private danceTimer = 0;
  private shieldTimer = 0;
  private banHammerTimer = 0;

  private cameraShake = 0;
  private headScale = 1;
  private currentCamPos = new THREE.Vector3(0, 22.8, 13.8);
  private currentLookAt = new THREE.Vector3(0, 0.9, -2.0);

  private nextActorId = 1;
  private enemies: EnemyActor[] = [];
  private projectiles: ProjectileActor[] = [];
  private enemyProjectiles: EnemyProjectileActor[] = [];
  private pickups: PickupActor[] = [];
  private bananas: BananaTrap[] = [];
  private particles: ParticleBurst[] = [];
  private popups: FloatingSprite[] = [];

  private trollScores = new Map<string, number>();
  private saverScores = new Map<string, number>();

  private keysDown = new Set<string>();
  private hudEmitAccum = 0;
  private passiveWaveAccum = 0;
  private ayranDropAccum = 0;
  private likeSpawnAccum = 0;
  private ambientBotIndex = 0;
  private lastLiveActivityAt = 0;
  private liveStatus: TikTokConnectionStatus = {
    state: 'disconnected',
    username: '',
    viewerCount: 0,
  };

  // Shared geometries & materials for projectiles/particles
  private orbGeo = new THREE.CapsuleGeometry(0.11, 0.36, 4, 8);
  private orbMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.75,
    roughness: 0.15,
  });
  private sparkGeo = new THREE.DodecahedronGeometry(0.14, 0);

  constructor(container: HTMLElement, callbacks: ArenaCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.initScene();
    this.bindEvents();
    this.spawnInitialShowcase();
    this.emitHudSnapshot();
    this.startLoop();
  }

  private detectSoftwareGl(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private initScene(): void {
    this.isSoftwareGl = this.detectSoftwareGl();

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      this.callbacks.onWebGlError('Tarayıcınızda WebGL başlatılamadı.');
      return;
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x7dd3fc);
    this.scene.fog = new THREE.FogExp2(0x7dd3fc, 0.014);

    // Mandatory studio environment reflection
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 180);
    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentLookAt);

    // 3-Point Warm/Cool Studio + Daylight Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x92400e, 0.72);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.85);
    keyLight.position.set(12, 20, 11);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 48;
    const d = 15;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
    rimLight.position.set(-14, 9, -12);
    this.scene.add(rimLight);

    // Environment & Hero Streamer
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.env = createArenaEnvironment(maxAniso);
    this.scene.add(this.env.group);

    this.streamer = createStreamerModel(this.isSoftwareGl);
    this.scene.add(this.streamer.root);

    // Subtle click-to-move ring indicator
    this.targetMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.48, 24),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
      }),
    );
    this.targetMarker.rotation.x = -Math.PI / 2;
    this.targetMarker.position.y = 0.03;
    this.targetMarker.visible = false;
    this.scene.add(this.targetMarker);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    const dom = this.renderer?.domElement;
    if (dom) {
      dom.addEventListener('pointerdown', this.handlePointerDown);
      dom.addEventListener('webglcontextlost', this.handleContextLost);
      dom.addEventListener('webglcontextrestored', this.handleContextRestored);
    }
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
  };

  private handleContextRestored = (): void => {
    if (!this.disposed) {
      this.startLoop();
    }
  };

  public resize(): void {
    this.handleResize();
  }

  private handleResize = (): void => {
    if (!this.renderer || !this.camera || this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    soundEngine.unlock();
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    const code = e.code;
    this.keysDown.add(code);
    if (code === 'Space' && this.dashCooldown <= 0 && this.freezeTimer <= 0 && !this.isGameOver) {
      e.preventDefault();
      this.dashCooldown = 1.4;
      const forwardX = Math.sin(this.playerYaw);
      const forwardZ = Math.cos(this.playerYaw);
      this.playerVel.x += forwardX * 14;
      this.playerVel.z += forwardZ * 14;
      this.spawnParticles(this.playerPos.x, 0.4, this.playerPos.z, 0x38bdf8, 8);
      soundEngine.playDash();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysDown.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent): void => {
    soundEngine.unlock();
    if (this.isGameOver || !this.renderer) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    _mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    _raycaster.setFromCamera(_mouseNdc, this.camera);
    if (_raycaster.ray.intersectPlane(_groundPlane, _vec3A)) {
      const dist = Math.hypot(_vec3A.x, _vec3A.z);
      if (dist <= ARENA_RADIUS) {
        this.clickMoveTarget = new THREE.Vector3(_vec3A.x, 0, _vec3A.z);
        this.targetMarker.position.set(_vec3A.x, 0.03, _vec3A.z);
        this.targetMarker.visible = true;
      }
    }
  };

  private spawnInitialShowcase(): void {
    this.spawnEnemy('goblin', 'chat_trol_01', 5.5, -4.5);
    this.spawnEnemy('goblin', 'chat_trol_02', -5.5, -3.5);
    this.spawnEnemy('knight', 'takipci_03', 0, -6.5);
    this.spawnPickup('coin', 2.5, 2.5);
    this.spawnPickup('coin', -2.5, 2.0);
  }

  public updateSettings(next: Partial<GameSettings>): void {
    this.settings = { ...this.settings, ...next };
    soundEngine.muted = this.settings.muted;
    soundEngine.setSfxVolume((this.settings.sfxVolume ?? 60) / 100);

    if (this.scene && this.env) {
      if (this.settings.greenScreen) {
        this.scene.background = new THREE.Color(0x00b140);
        this.scene.fog = null;
        this.env.waterMesh.visible = false;
        this.env.clouds.forEach((c) => {
          c.visible = false;
        });
      } else {
        this.scene.background = new THREE.Color(0x7dd3fc);
        this.scene.fog = new THREE.FogExp2(0x7dd3fc, 0.014);
        this.env.waterMesh.visible = true;
        this.env.clouds.forEach((c) => {
          c.visible = true;
        });
      }
    }
  }

  public setLiveStatus(status: TikTokConnectionStatus): void {
    this.liveStatus = status;
  }

  public resetGame(): void {
    for (const enemy of this.enemies) {
      enemy.nameplateTex?.dispose();
      this.scene.remove(enemy.rig.root);
    }
    for (const proj of this.projectiles) {
      this.scene.remove(proj.mesh);
    }
    for (const eProj of this.enemyProjectiles) {
      this.scene.remove(eProj.group);
    }
    for (const p of this.pickups) {
      this.scene.remove(p.group);
    }
    for (const b of this.bananas) {
      this.scene.remove(b.group);
    }
    for (const part of this.particles) {
      this.scene.remove(part.mesh);
    }
    for (const pop of this.popups) {
      this.scene.remove(pop.sprite);
      pop.texture.dispose();
    }

    this.enemies = [];
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.pickups = [];
    this.bananas = [];
    this.particles = [];
    this.popups = [];
    this.trollScores.clear();
    this.saverScores.clear();

    this.playerPos.set(0, 0, 0);
    this.playerVel.set(0, 0, 0);
    this.clickMoveTarget = null;
    this.targetMarker.visible = false;
    this.hp = 130;
    this.maxHp = 130;
    this.shieldHp = 0;
    this.score = 0;
    this.gold = 0;
    this.level = 1;
    this.xp = 0;
    this.nextXp = 100;
    this.survivalSeconds = 0;
    this.streamerWins = 0;
    this.chatWins = 0;
    this.isGameOver = false;
    this.roundResult = null;
    this.reviveCountdown = 0;
    this.invulnTimer = 0;
    this.ayranDropAccum = 0;
    this.passiveWaveAccum = 0;
    this.likeSpawnAccum = 0;
    this.totalLikes = 0;
    this.totalGifts = 0;
    this.freezeTimer = 0;
    this.bigHeadTimer = 0;
    this.danceTimer = 0;
    this.shieldTimer = 0;
    this.banHammerTimer = 0;
    this.slipSpinTimer = 0;
    this.cameraShake = 0;
    this.headScale = 1;
    this.streamer.bodyGroup.rotation.z = 0;

    this.spawnInitialShowcase();
    this.emitRoast('Sistem', 'Yeni tur başladı! Hedef: 200.000 Altın toplamak!', 'info');
    this.emitHudSnapshot();
  }

  private reviveStreamer(saverName?: string): void {
    this.isGameOver = false;
    this.roundResult = null;
    this.reviveCountdown = 0;
    this.gold = 0;
    this.hp = this.maxHp;
    this.shieldTimer = 2.5;
    this.shieldHp = 45;
    this.invulnTimer = 1.2;
    this.freezeTimer = 0;
    this.danceTimer = 0;
    this.slipSpinTimer = 0;
    this.survivalSeconds = 0;
    this.streamer.bodyGroup.rotation.z = 0;

    // Knock nearby enemies away for fair breathing room
    for (const e of this.enemies) {
      const dx = e.rig.root.position.x - this.playerPos.x;
      const dz = e.rig.root.position.z - this.playerPos.z;
      const d = Math.max(0.2, Math.hypot(dx, dz));
      if (d < 7.5) {
        e.vx += (dx / d) * 12;
        e.vz += (dz / d) * 12;
      }
    }

    soundEngine.playHeal();
    this.spawnParticles(this.playerPos.x, 1.2, this.playerPos.z, 0x4ade80, 18);
    this.spawnPopup(this.playerPos.x, 2.9, this.playerPos.z, 'YENİ TUR!', '#bbf7d0', '#166534');
    if (saverName) {
      this.emitRoast(saverName, 'Yayıncıyı hemen ayağa kaldırdı! Yeni tur başladı!', 'save');
    } else {
      this.emitRoast('Yayıncı', 'Yeni tur başladı! Hedef yine 200.000 altın!', 'save');
    }
    this.emitHudSnapshot();
  }

  public handleStreamEvent(ev: StreamEventPayload): void {
    if (this.isGameOver) {
      // Allow instant revival if chat sends Heart or Shield after defeat
      if (this.roundResult === 'lose' && (ev.action === 'heal' || ev.action === 'shield')) {
        this.reviveStreamer(ev.username);
      } else {
        return;
      }
    }

    if (ev.source === 'tiktok') {
      this.lastLiveActivityAt = performance.now();
    }

    const user = ev.username || 'izleyici';
    const amount = Math.max(1, ev.amount ?? 1);

    switch (ev.action) {
      case 'like_wave': {
        this.totalLikes += amount;
        this.likeSpawnAccum += amount;
        let spawned = 0;
        while (this.likeSpawnAccum >= 3 && spawned < 6) {
          this.likeSpawnAccum -= 3;
          this.spawnEnemyAtEdge('goblin', user);
          spawned += 1;
        }
        if (spawned > 0) {
          this.spawnPickup('coin');
        }
        this.addMvp(this.trollScores, user, 2 * amount);
        break;
      }

      case 'follow_drop': {
        for (let i = 0; i < 3; i++) {
          this.spawnEnemyAtEdge('goblin', user);
        }
        this.spawnPickup('ayran');
        this.addMvp(this.trollScores, user, 25);
        soundEngine.playHit();
        this.spawnPopup(this.playerPos.x, 2.5, this.playerPos.z, '+TAKİP: +3 TROL!', '#e0f2fe', '#0369a1');
        this.emitRoast(user, 'Takip etti ve arenaya +3 trol indirdi!', 'info');
        break;
      }

      case 'chat_command': {
        this.spawnPopup(
          (Math.random() - 0.5) * 6,
          2.2,
          (Math.random() - 0.5) * 6,
          ev.detail?.slice(0, 18) || 'SA CHAT!',
          '#ffffff',
          '#0f172a',
        );
        break;
      }

      case 'chat_troll': {
        this.addMvp(this.trollScores, user, 15);
        for (let i = 0; i < 2; i++) {
          this.spawnEnemyAtEdge('goblin', user);
        }
        soundEngine.playHit();
        this.spawnPopup(this.playerPos.x, 2.5, this.playerPos.z, '2 TROL GELDİ!', '#fde68a', '#92400e');
        this.emitRoast(user, 'Chatte trol yazdı -> 2 troll arenaya daldı!', 'troll');
        break;
      }

      case 'chat_heavy': {
        const ownerKey = user.toLowerCase();
        const hasAliveRobot = this.enemies.some(
          (e) => e.kind === 'brute' && e.ownerKey === ownerKey,
        );
        if (hasAliveRobot) {
          return;
        }
        this.addMvp(this.trollScores, user, 65);
        this.spawnEnemyAtEdge('brute', user, ownerKey);
        this.cameraShake = Math.max(this.cameraShake, 0.35);
        soundEngine.playBossSpawn();
        this.spawnPopup(this.playerPos.x, 2.8, this.playerPos.z, 'SAVAŞÇI ROBOT! 🤖', '#fed7aa', '#9a3412');
        this.emitRoast(user, 'Chatte katıl yazdı -> Savaşçı Robotunu arenaya yolladı!', 'troll');
        break;
      }

      case 'random_gift': {
        const pool: Array<'freeze' | 'dance_curse' | 'big_head_rain' | 'slipper_rain' | 'shield' | 'ban_hammer'> = [
          'freeze',
          'dance_curse',
          'big_head_rain',
          'slipper_rain',
          'shield',
          'ban_hammer',
        ];
        const picked = pool[Math.floor(Math.random() * pool.length)];
        this.handleStreamEvent({ ...ev, action: picked });
        return;
      }

      case 'troll_army': {
        this.totalGifts += amount;
        this.addMvp(this.trollScores, user, 35 * amount);
        const trollCount = Math.min(60, 15 * Math.min(amount, 4));
        for (let i = 0; i < trollCount; i++) {
          this.spawnEnemyAtEdge('goblin', user);
        }
        soundEngine.playHit();
        this.spawnPopup(this.playerPos.x, 2.7, this.playerPos.z, `${trollCount} TROL BASKINI!`, '#fecaca', '#991b1b');
        this.emitRoast(user, `${ev.label} attı: ${trollCount} troll birden arenaya indi!`, 'troll');
        break;
      }

      case 'freeze': {
        this.totalGifts += amount;
        this.addMvp(this.trollScores, user, 60);
        this.freezeTimer = 5.0;
        soundEngine.playFreeze();
        this.spawnPopup(this.playerPos.x, 2.8, this.playerPos.z, 'BUZ TUTTU!', '#bae6fd', '#0c4a6e');
        this.spawnParticles(this.playerPos.x, 1.0, this.playerPos.z, 0x38bdf8, 14);
        this.emitRoast(user, 'Dondurma attı -> Yayıncı buz küpüne döndü, kaçamıyor!', 'troll');
        break;
      }

      case 'big_head_rain': {
        this.totalGifts += amount;
        this.addMvp(this.trollScores, user, 95);
        this.bigHeadTimer = 10.0;
        for (let i = 0; i < 5; i++) {
          this.spawnBananaPeel();
        }
        soundEngine.playSlip();
        this.spawnPopup(this.playerPos.x, 3.0, this.playerPos.z, 'KOCA KAFA & MUZ!', '#fef08a', '#854d0e');
        this.emitRoast(user, 'Kafa 2.5x büyüdü ve arenaya muz kabukları yağdı!', 'troll');
        break;
      }

      case 'dance_curse': {
        this.totalGifts += amount;
        this.addMvp(this.trollScores, user, 90);
        this.danceTimer = 6.0;
        soundEngine.playDiscoDance();
        this.spawnParticles(this.playerPos.x, 1.2, this.playerPos.z, 0xec4899, 14);
        this.spawnPopup(this.playerPos.x, 2.9, this.playerPos.z, 'ZORLA DANS! 💃', '#fbcfe8', '#9d174d');
        this.emitRoast(user, 'Disko laneti attı -> Yayıncı saldırıyı bırakıp göbek atıyor!', 'troll');
        break;
      }

      case 'slipper_rain': {
        this.addMvp(this.trollScores, user, 55);
        const baseAngle = Math.random() * Math.PI * 2;
        for (let i = 0; i < 4; i++) {
          if (this.enemyProjectiles.length >= 16) break;
          const angle = baseAngle + (i * Math.PI) / 2;
          const sx = Math.cos(angle) * (ARENA_RADIUS - 0.5);
          const sz = Math.sin(angle) * (ARENA_RADIUS - 0.5);
          const dx = this.playerPos.x - sx;
          const dz = this.playerPos.z - sz;
          const dist = Math.max(0.2, Math.hypot(dx, dz));
          const slipper = createThrownSlipperModel();
          slipper.position.set(sx, 1.35, sz);
          this.scene.add(slipper);
          this.enemyProjectiles.push({
            group: slipper,
            vx: (dx / dist) * 8.2,
            vz: (dz / dist) * 8.2,
            life: 2.6,
            damage: 11,
          });
        }
        this.totalGifts += amount;
        soundEngine.playSlipperThrow();
        this.spawnPopup(this.playerPos.x, 3.0, this.playerPos.z, 'TERLİK YAĞMURU! 🩴', '#fbcfe8', '#9d174d');
        this.emitRoast(
          user,
          ev.diamonds
            ? `${ev.label} -> Dört bir yandan Anne Terliği yağıyor!`
            : 'Sürpriz hediye -> Dört bir yandan Anne Terliği yağıyor!',
          'troll',
        );
        break;
      }

      case 'mega_boss': {
        this.totalGifts += amount;
        this.addMvp(this.trollScores, user, 350);
        this.spawnEnemyAtEdge('boss', `Kral Kebapçı (${user})`);
        this.cameraShake = 1.0;
        soundEngine.playBossSpawn();
        this.spawnPopup(0, 4.2, 0, 'DEV ANNE TERLİĞİ!', '#fecaca', '#991b1b');
        this.emitRoast(user, 'KRAL KEBAPÇI BOSS İNDİRDİ! Kaçabilen kaçsın!', 'boss');
        break;
      }

      case 'heal': {
        this.totalGifts += amount;
        this.addMvp(this.saverScores, user, 60);
        this.hp = this.maxHp;
        soundEngine.playHeal();
        this.spawnParticles(this.playerPos.x, 1.0, this.playerPos.z, 0x4ade80, 18);
        this.spawnPopup(this.playerPos.x, 2.7, this.playerPos.z, '%100 TAM CAN! ❤️', '#bbf7d0', '#166534');
        this.emitRoast(user, 'Kalp gönderdi -> Yayıncının canı %100 doldu!', 'save');
        break;
      }

      case 'shield': {
        this.totalGifts += amount;
        this.addMvp(this.saverScores, user, 85);
        this.shieldTimer = 10.0;
        this.shieldHp = 65;
        soundEngine.playShield();
        // Push nearby enemies back comically
        for (const e of this.enemies) {
          const dx = e.rig.root.position.x - this.playerPos.x;
          const dz = e.rig.root.position.z - this.playerPos.z;
          const d = Math.max(0.2, Math.hypot(dx, dz));
          if (d < 5.5) {
            e.vx += (dx / d) * 10;
            e.vz += (dz / d) * 10;
          }
        }
        this.spawnPopup(this.playerPos.x, 2.8, this.playerPos.z, 'BALON KALKAN!', '#bae6fd', '#075985');
        this.emitRoast(user, 'Balon Kalkan açtı! Troller duvara tosladı!', 'save');
        break;
      }

      case 'ban_hammer': {
        this.totalGifts += amount;
        this.addMvp(this.saverScores, user, 150);
        this.banHammerTimer = 12.0;
        soundEngine.playBonk();
        this.cameraShake = 0.45;
        this.spawnParticles(this.playerPos.x, 1.2, this.playerPos.z, 0xfacc15, 18);
        this.spawnPopup(this.playerPos.x, 3.0, this.playerPos.z, 'BAN ÇEKİCİ!', '#fef08a', '#991b1b');
        this.emitRoast(user, 'Altın Ban Çekici verdi! Yayıncı ortalığı süpürüyor!', 'save');
        break;
      }
    }

    this.emitHudSnapshot();
  }

  private addMvp(map: Map<string, number>, username: string, pts: number): void {
    map.set(username, (map.get(username) || 0) + pts);
  }

  private getTopEntry(map: Map<string, number>): MvpEntry | null {
    let best: MvpEntry | null = null;
    for (const [username, points] of map.entries()) {
      if (!best || points > best.points) {
        best = { username, points };
      }
    }
    return best;
  }

  private emitRoast(username: string, text: string, kind: RoastBanner['kind']): void {
    this.callbacks.onRoast({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      username,
      text,
      kind,
      timestamp: Date.now(),
    });
  }

  private spawnEnemyAtEdge(kind: EnemyActor['kind'], name: string, ownerKey?: string): void {
    const angle = Math.random() * Math.PI * 2;
    const dist = ARENA_RADIUS - 0.8;
    this.spawnEnemy(kind, name, Math.cos(angle) * dist, Math.sin(angle) * dist, ownerKey);
  }

  private spawnEnemy(
    kind: EnemyActor['kind'],
    name: string,
    x: number,
    z: number,
    ownerKey?: string,
  ): void {
    // Cap small enemies (3x raised capacity for massive chat swarms)
    if (kind !== 'boss' && this.enemies.length >= 126) {
      const oldestIdx = this.enemies.findIndex((e) => e.kind === 'goblin');
      if (oldestIdx !== -1) {
        const removed = this.enemies.splice(oldestIdx, 1)[0];
        removed.nameplateTex?.dispose();
        this.scene.remove(removed.rig.root);
      }
    }

    let rig: EnemyRig;
    let hp = 26;
    let speed = 2.45 + Math.random() * 0.55;
    let damage = 8;
    let radius = 0.55;
    let fallY = 3.5;

    if (kind === 'boss') {
      rig = createMegaBossModel();
      hp = 380 + this.level * 45;
      speed = 1.95;
      damage = 20;
      radius = 1.35;
      fallY = 12;
    } else if (kind === 'brute') {
      rig = createHeavyBruteModel();
      hp = 140 + this.level * 12;
      speed = 2.65;
      damage = 16;
      radius = 0.85;
      fallY = 5.5;
    } else if (kind === 'knight') {
      rig = createKnightGremlinModel();
      hp = 52 + this.level * 5;
      speed = 2.35;
      damage = 13;
      radius = 0.65;
    } else {
      const hues = [0x84cc16, 0x4ade80, 0xa3e635, 0xfbbf24];
      rig = createGoblinModel(hues[Math.floor(Math.random() * hues.length)]);
      hp = 26 + this.level * 3;
    }

    let nameplateTex: THREE.CanvasTexture | undefined;
    if (kind === 'boss' || kind === 'brute' || kind === 'knight' || this.enemies.length % 2 === 0) {
      nameplateTex = createNameplateTexture(name, kind === 'boss' || kind === 'brute');
      const spriteMat = new THREE.SpriteMaterial({
        map: nameplateTex,
        transparent: true,
        depthWrite: false,
      });
      const plate = new THREE.Sprite(spriteMat);
      plate.position.y = kind === 'boss' ? 3.85 : kind === 'brute' ? 2.15 : 1.78;
      plate.scale.set(kind === 'boss' ? 3.1 : 1.9, kind === 'boss' ? 0.68 : 0.42, 1);
      rig.root.add(plate);
    }

    rig.root.position.set(x, fallY, z);
    this.scene.add(rig.root);

    this.enemies.push({
      id: this.nextActorId++,
      kind,
      name,
      ownerKey,
      rig,
      hp,
      maxHp: hp,
      speed,
      damage,
      radius,
      vx: 0,
      vz: 0,
      hitFlash: 0,
      fallY,
      attackCooldown: 0,
      rangedCooldown: 2.2,
      seed: Math.random() * 10,
      nameplateTex,
    });
  }

  private spawnPickup(kind: 'coin' | 'ayran', x?: number, z?: number): void {
    if (this.pickups.length >= 16) return;
    const angle = Math.random() * Math.PI * 2;
    const dist = 2 + Math.random() * (ARENA_RADIUS - 3.5);
    const px = x ?? Math.cos(angle) * dist;
    const pz = z ?? Math.sin(angle) * dist;

    const group = createPickupModel(kind);
    group.position.set(px, 0, pz);
    this.scene.add(group);

    this.pickups.push({
      kind,
      group,
      life: 18,
      bobOffset: Math.random() * Math.PI * 2,
    });
  }

  private spawnBananaPeel(): void {
    if (this.bananas.length >= 10) {
      const old = this.bananas.shift();
      if (old) this.scene.remove(old.group);
    }
    const angle = Math.random() * Math.PI * 2;
    const dist = 1.5 + Math.random() * (ARENA_RADIUS - 3);
    const group = createBananaPeelModel();
    group.position.set(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
    group.rotation.y = Math.random() * Math.PI * 2;
    this.scene.add(group);
    this.bananas.push({ group, life: 14 });
  }

  private spawnParticles(x: number, y: number, z: number, colorHex: number, count: number): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= 70) break;
      const mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.4,
        roughness: 0.3,
      });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const speed = 2.5 + Math.random() * 5.0;
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * speed,
        vy: 3.5 + Math.random() * 5.0,
        vz: Math.sin(angle) * speed,
        life: 0.55 + Math.random() * 0.25,
        maxLife: 0.8,
      });
    }
  }

  private spawnPopup(
    x: number,
    y: number,
    z: number,
    text: string,
    bgColor: string,
    textColor: string,
  ): void {
    if (this.popups.length >= 8) {
      const old = this.popups.shift();
      if (old) {
        this.scene.remove(old.sprite);
        old.texture.dispose();
      }
    }
    const texture = createComicPopupTexture(text, bgColor, textColor);
    const mat = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.set(2.8, 0.88, 1);
    sprite.renderOrder = 20;
    this.scene.add(sprite);

    this.popups.push({
      sprite,
      texture,
      vy: 1.4,
      life: 1.35,
      maxLife: 1.35,
    });
  }

  private startLoop(): void {
    this.clock.start();

    const afterDraw = (cb: () => void): void => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = (): void => {
        if (this.disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    };

    const tick = (): void => {
      if (this.disposed) return;
      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);
      const elapsed = this.clock.getElapsedTime();

      this.updateSimulation(dt, elapsed);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    tick();
  }

  private updateSimulation(dt: number, elapsed: number): void {
    // Animate gentle floating clouds
    for (let i = 0; i < this.env.clouds.length; i++) {
      const cloud = this.env.clouds[i];
      cloud.position.y += Math.sin(elapsed * 0.7 + i) * dt * 0.18;
      cloud.rotation.y += dt * 0.03;
    }

    // Timers
    if (this.freezeTimer > 0) this.freezeTimer = Math.max(0, this.freezeTimer - dt);
    if (this.bigHeadTimer > 0) this.bigHeadTimer = Math.max(0, this.bigHeadTimer - dt);
    if (this.danceTimer > 0) this.danceTimer = Math.max(0, this.danceTimer - dt);
    if (this.shieldTimer > 0) {
      this.shieldTimer = Math.max(0, this.shieldTimer - dt);
      if (this.shieldTimer === 0) this.shieldHp = 0;
    }
    if (this.banHammerTimer > 0) this.banHammerTimer = Math.max(0, this.banHammerTimer - dt);
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.slipSpinTimer > 0) this.slipSpinTimer = Math.max(0, this.slipSpinTimer - dt);
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 1.8);

    if (this.isGameOver) {
      this.reviveCountdown = Math.max(0, this.reviveCountdown - dt);
      if (this.reviveCountdown <= 0) {
        this.reviveStreamer();
      }
    } else {
      this.survivalSeconds += dt;
      this.bestSurvivalSeconds = Math.max(
        this.bestSurvivalSeconds,
        Math.floor(this.survivalSeconds),
      );
      // Periodic Ayran heal pickup drop when critically low
      this.ayranDropAccum += dt;
      if (this.ayranDropAccum >= 15 && this.hp < this.maxHp * 0.55) {
        this.ayranDropAccum = 0;
        this.spawnPickup('ayran');
      }
      // Adaptive ambient bot spawning: lively visual bots when no live viewers, scaled down when live chat is active
      const hasLiveViewers =
        this.liveStatus.state === 'connected' &&
        (this.liveStatus.viewerCount > 0 ||
          (this.lastLiveActivityAt > 0 && performance.now() - this.lastLiveActivityAt < 20000));
      const botInterval = hasLiveViewers
        ? this.liveStatus.viewerCount >= 10
          ? 9.5
          : 6.5
        : 1.25;
      const maxAmbientEnemies = hasLiveViewers
        ? this.liveStatus.viewerCount >= 10
          ? 3
          : 4
        : 24;

      this.passiveWaveAccum += dt;
      if (this.passiveWaveAccum >= botInterval && this.enemies.length < maxAmbientEnemies) {
        this.passiveWaveAccum = 0;
        const botNames = [
          'bot_kebap',
          'gezen_trol',
          'hayalet_bot',
          'ayran_avcisi',
          'sim_trol',
          'gece_botu',
        ];
        const spawnCount = !hasLiveViewers && this.enemies.length < 5 ? 2 : 1;
        for (let b = 0; b < spawnCount; b++) {
          this.ambientBotIndex += 1;
          const botName = botNames[this.ambientBotIndex % botNames.length];
          const botKind = !hasLiveViewers && this.ambientBotIndex % 5 === 0 ? 'knight' : 'goblin';
          this.spawnEnemyAtEdge(botKind, botName);
        }
      }
      this.updatePlayer(dt, elapsed);
      this.updateCombat(dt);
    }

    this.updateEnemies(dt, elapsed);
    this.updateProjectiles(dt);
    this.updatePickupsAndTraps(dt, elapsed);
    this.updateParticlesAndPopups(dt);
    this.updateCamera(dt, elapsed);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.12) {
      this.hudEmitAccum = 0;
      this.emitHudSnapshot();
    }
  }

  private updatePlayer(dt: number, elapsed: number): void {
    const isFrozen = this.freezeTimer > 0;
    const isDancing = this.danceTimer > 0 && !isFrozen;
    const hasBanHammer = this.banHammerTimer > 0;
    const hasShield = this.shieldTimer > 0 && this.shieldHp > 0;

    this.streamer.iceCube.visible = isFrozen;
    this.streamer.shieldBubble.visible = hasShield;
    this.streamer.banHammer.visible = hasBanHammer;
    this.streamer.hypeBlaster.visible = !hasBanHammer;
    this.streamer.blasterCoil.rotation.z += dt * 5.0;
    this.streamer.dizzyStars.visible = this.slipSpinTimer > 0;
    this.streamer.discoRing.visible = isDancing;

    if (isDancing) {
      const discoMat = this.streamer.discoRing.material as THREE.MeshBasicMaterial;
      discoMat.color.setHSL((elapsed * 1.8) % 1, 0.9, 0.58);
      this.streamer.discoRing.scale.setScalar(1 + Math.sin(elapsed * 14) * 0.1);
    }

    if (this.streamer.dizzyStars.visible) {
      this.streamer.dizzyStars.rotation.y += dt * 5.2;
    }
    if (hasShield) {
      const pulse = 1 + Math.sin(elapsed * 6) * 0.04;
      this.streamer.shieldBubble.scale.setScalar(pulse);
    }

    // Smooth head scale for "Koca Kafa"
    const targetHeadScale = this.bigHeadTimer > 0 ? 2.35 : 1.0;
    this.headScale = THREE.MathUtils.damp(this.headScale, targetHeadScale, 9, dt);
    this.streamer.headGroup.scale.setScalar(this.headScale);

    // Movement Input (WASD / Arrows / Click / Auto-Pilot)
    let moveX = 0;
    let moveZ = 0;

    if (!isFrozen) {
      if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) moveZ -= 1;
      if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) moveZ += 1;
      if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) moveX -= 1;
      if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) moveX += 1;

      if (moveX !== 0 || moveZ !== 0) {
        this.clickMoveTarget = null;
        this.targetMarker.visible = false;
      } else if (this.clickMoveTarget) {
        const dx = this.clickMoveTarget.x - this.playerPos.x;
        const dz = this.clickMoveTarget.z - this.playerPos.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.35) {
          moveX = dx / d;
          moveZ = dz / d;
        } else {
          this.clickMoveTarget = null;
          this.targetMarker.visible = false;
        }
      } else if (this.settings.autoPilot) {
        // Smart 16-direction kiting & edge-breakout AI (can cut back & pass through gaps)
        const pX = this.playerPos.x;
        const pZ = this.playerPos.z;
        const pDist = Math.hypot(pX, pZ);
        const toCenterX = pDist > 0.01 ? -pX / pDist : 0;
        const toCenterZ = pDist > 0.01 ? -pZ / pDist : 0;
        const safeMaxR = ARENA_RADIUS - 1.05;
        const nearEdge = pDist > ARENA_RADIUS * 0.72;

        // Find closest safe pickup to bias toward when safe
        let bestPickupX = 0;
        let bestPickupZ = 0;
        let hasTargetPickup = false;
        let bestPickupDist = 7.5;
        for (const p of this.pickups) {
          const pdx = p.group.position.x - pX;
          const pdz = p.group.position.z - pZ;
          const pd = Math.hypot(pdx, pdz);
          if (pd < bestPickupDist && pd > 0.15) {
            bestPickupDist = pd;
            bestPickupX = pdx / pd;
            bestPickupZ = pdz / pd;
            hasTargetPickup = true;
          }
        }

        let bestScore = -Infinity;
        let bestDirX = toCenterX || 1;
        let bestDirZ = toCenterZ || 0;
        let closestEnemyDist = Infinity;

        for (const e of this.enemies) {
          if (e.fallY > 0.5) continue;
          const ed = Math.hypot(e.rig.root.position.x - pX, e.rig.root.position.z - pZ);
          if (ed < closestEnemyDist) closestEnemyDist = ed;
        }

        const dirCount = 16;
        for (let i = 0; i < dirCount; i++) {
          const angle = (i / dirCount) * Math.PI * 2;
          const cx = Math.cos(angle);
          const cz = Math.sin(angle);

          // Lookahead near (2.5m) and medium (4.8m) to see open space across the arena
          const tx1 = pX + cx * 2.5;
          const tz1 = pZ + cz * 2.5;
          const r1 = Math.hypot(tx1, tz1);

          const tx2 = pX + cx * 4.8;
          const tz2 = pZ + cz * 4.8;
          const r2 = Math.hypot(tx2, tz2);

          let score = 0;

          // Strong boundary avoidance so character never pushes endlessly into the edge
          if (r1 > safeMaxR) {
            score -= (r1 - safeMaxR) * 26;
          }
          if (r2 > safeMaxR) {
            score -= (r2 - safeMaxR) * 7;
          }

          // Center return bias — grows strongly near outer edge so character turns back inward
          const centerDot = cx * toCenterX + cz * toCenterZ;
          if (nearEdge) {
            score += centerDot * (pDist > ARENA_RADIUS * 0.84 ? 14 : 6.5);
          } else {
            score += centerDot * (pDist / ARENA_RADIUS) * 2.4;
          }

          // Enemy proximity & open-lane scoring
          for (const e of this.enemies) {
            if (e.fallY > 0.4) continue;
            const ex = e.rig.root.position.x;
            const ez = e.rig.root.position.z;
            const d1 = Math.hypot(tx1 - ex, tz1 - ez);
            const d2 = Math.hypot(tx2 - ex, tz2 - ez);
            if (hasBanHammer) {
              if (d1 < 5.0) score += 4.2 / (d1 + 0.6);
            } else {
              // Capped danger lets streamer cut back through a single troll rather than hug walls
              if (d1 < 4.2) score -= Math.min(4.8, 3.8 / (d1 + 0.45));
              if (d2 < 4.5) score -= Math.min(2.4, 2.0 / (d2 + 0.7));
            }
          }

          // Pickup attraction (gentle so it won't pull into walls/mobs)
          if (hasTargetPickup) {
            score += (cx * bestPickupX + cz * bestPickupZ) * 2.2;
          }

          // Smooth directional continuity (weaker near edge so 180° reverse happens crisply)
          const momentumWeight = nearEdge ? 0.45 : 1.25;
          score += (cx * this.lastAutoDir.x + cz * this.lastAutoDir.y) * momentumWeight;

          // Subtle orbital variety so kiting stays lively in open center
          score += (cx * Math.cos(elapsed * 0.8) + cz * Math.sin(elapsed * 0.8)) * 0.35;

          if (score > bestScore) {
            bestScore = score;
            bestDirX = cx;
            bestDirZ = cz;
          }
        }

        this.lastAutoDir.set(bestDirX, bestDirZ);
        moveX = bestDirX;
        moveZ = bestDirZ;

        // Smart edge-breakout dash: burst back through gaps if cornered near the wall
        if (
          nearEdge &&
          closestEnemyDist < 2.5 &&
          this.dashCooldown <= 0 &&
          !isFrozen &&
          !isDancing
        ) {
          this.dashCooldown = 1.65;
          this.playerVel.x += bestDirX * 13;
          this.playerVel.z += bestDirZ * 13;
          this.spawnParticles(pX, 0.4, pZ, 0x38bdf8, 8);
          soundEngine.playDash();
        }
      }
    }

    const moveSpeed = hasBanHammer ? 6.8 : 5.3;
    const len = Math.hypot(moveX, moveZ);
    if (len > 0.001) {
      moveX /= len;
      moveZ /= len;
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, moveX * moveSpeed, 10, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, moveZ * moveSpeed, 10, dt);

      const desiredYaw = Math.atan2(moveX, moveZ);
      let diff = desiredYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * 12);
    } else {
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, 0, 10, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, 0, 10, dt);
    }

    this.playerPos.x += this.playerVel.x * dt;
    this.playerPos.z += this.playerVel.z * dt;

    // Keep inside island arena perimeter
    const distFromCenter = Math.hypot(this.playerPos.x, this.playerPos.z);
    if (distFromCenter > ARENA_RADIUS - 0.7) {
      const scale = (ARENA_RADIUS - 0.7) / distFromCenter;
      this.playerPos.x *= scale;
      this.playerPos.z *= scale;
    }

    // Apply cartoon walk, dance & slip animations
    const speedMag = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (this.slipSpinTimer > 0) {
      this.streamer.root.rotation.y += dt * 18;
      this.streamer.bodyGroup.position.y = Math.abs(Math.sin(elapsed * 18)) * 0.35;
    } else if (isDancing) {
      this.streamer.root.rotation.y += dt * 7.5;
      this.streamer.bodyGroup.position.y = Math.abs(Math.sin(elapsed * 12)) * 0.32;
      this.streamer.leftArm.rotation.x = -Math.PI * 0.78 + Math.sin(elapsed * 14) * 0.45;
      this.streamer.rightArm.rotation.x = -Math.PI * 0.78 - Math.sin(elapsed * 14) * 0.45;
      this.streamer.leftLeg.rotation.x = Math.sin(elapsed * 12) * 0.55;
      this.streamer.rightLeg.rotation.x = -Math.sin(elapsed * 12) * 0.55;
    } else {
      this.streamer.root.rotation.y = this.playerYaw;
      if (speedMag > 0.35 && !isFrozen) {
        this.walkPhase += dt * speedMag * 2.4;
        const swing = Math.sin(this.walkPhase) * 0.65;
        this.streamer.leftLeg.rotation.x = swing;
        this.streamer.rightLeg.rotation.x = -swing;
        this.streamer.leftArm.rotation.x = -swing * 0.7;
        this.streamer.bodyGroup.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.14;
      } else {
        this.streamer.leftLeg.rotation.x = THREE.MathUtils.damp(this.streamer.leftLeg.rotation.x, 0, 12, dt);
        this.streamer.rightLeg.rotation.x = THREE.MathUtils.damp(this.streamer.rightLeg.rotation.x, 0, 12, dt);
        this.streamer.leftArm.rotation.x = THREE.MathUtils.damp(this.streamer.leftArm.rotation.x, 0, 12, dt);
        this.streamer.bodyGroup.position.y = THREE.MathUtils.damp(this.streamer.bodyGroup.position.y, 0, 12, dt);
      }
    }

    // Weapon posture / recoil / swing arc (skipped while dancing!)
    if (!isDancing) {
      if (hasBanHammer) {
        if (this.swingTimer > 0) {
          this.swingTimer = Math.max(0, this.swingTimer - dt);
          const t = 1 - this.swingTimer / 0.24;
          this.streamer.rightArm.rotation.x = -Math.PI * 0.7 + Math.sin(t * Math.PI) * 1.75;
        } else {
          this.streamer.rightArm.rotation.x = THREE.MathUtils.damp(this.streamer.rightArm.rotation.x, -0.25, 10, dt);
        }
      } else {
        // Hold RGB Hype Blaster leveled forward with crisp recoil kick when firing
        const baseAim = -Math.PI * 0.36;
        if (this.swingTimer > 0) {
          this.swingTimer = Math.max(0, this.swingTimer - dt);
          const t = 1 - this.swingTimer / 0.18;
          this.streamer.rightArm.rotation.x = baseAim - Math.sin(t * Math.PI) * 0.38;
        } else {
          this.streamer.rightArm.rotation.x = THREE.MathUtils.damp(this.streamer.rightArm.rotation.x, baseAim, 12, dt);
        }
      }
    }

    // Hurt bounce scale
    const squash = this.hurtFlash > 0 ? 1.15 : 1.0;
    this.streamer.bodyGroup.scale.set(
      squash,
      this.hurtFlash > 0 ? 0.86 : 1.0,
      squash,
    );

    this.streamer.root.position.copy(this.playerPos);
  }

  private updateCombat(dt: number): void {
    if (this.freezeTimer > 0 || this.danceTimer > 0 || this.enemies.length === 0) return;

    this.attackCooldown -= dt;
    if (this.attackCooldown > 0) return;

    // Find closest enemy
    let closest: EnemyActor | null = null;
    let closestDist = Infinity;
    for (const e of this.enemies) {
      if (e.fallY > 1.2) continue;
      const d = Math.hypot(
        e.rig.root.position.x - this.playerPos.x,
        e.rig.root.position.z - this.playerPos.z,
      );
      if (d < closestDist) {
        closestDist = d;
        closest = e;
      }
    }

    if (!closest) return;

    const hasBanHammer = this.banHammerTimer > 0;

    if (hasBanHammer && closestDist < 4.2) {
      // Giant Golden Ban Hammer AoE BONK!
      this.attackCooldown = 0.42;
      this.swingTimer = 0.24;
      this.cameraShake = Math.max(this.cameraShake, 0.25);
      soundEngine.playBonk();
      this.spawnParticles(closest.rig.root.position.x, 0.8, closest.rig.root.position.z, 0xfacc15, 10);

      for (const e of this.enemies) {
        const dx = e.rig.root.position.x - this.playerPos.x;
        const dz = e.rig.root.position.z - this.playerPos.z;
        const d = Math.max(0.1, Math.hypot(dx, dz));
        if (d < 4.4) {
          this.damageEnemy(e, 65, (dx / d) * 11, (dz / d) * 11);
        }
      }
    } else if (closestDist < 10.5) {
      // Fire neon plasma bolt from RGB Hype Blaster!
      const baseCd = Math.max(0.28, 0.5 - this.level * 0.02);
      this.attackCooldown = baseCd;
      this.swingTimer = 0.18;

      const dx = closest.rig.root.position.x - this.playerPos.x;
      const dz = closest.rig.root.position.z - this.playerPos.z;
      const len = Math.max(0.1, Math.hypot(dx, dz));
      const dirX = dx / len;
      const dirZ = dz / len;

      const bolt = new THREE.Mesh(this.orbGeo, this.orbMat);
      const muzzleX = this.playerPos.x + dirX * 0.75;
      const muzzleZ = this.playerPos.z + dirZ * 0.75;
      bolt.position.set(muzzleX, 1.08, muzzleZ);
      bolt.rotation.order = 'YXZ';
      bolt.rotation.x = Math.PI / 2;
      bolt.rotation.y = Math.atan2(dirX, dirZ);
      this.scene.add(bolt);
      this.spawnParticles(muzzleX, 1.08, muzzleZ, 0x25f4ee, 3);
      soundEngine.playBlasterShot();

      this.projectiles.push({
        mesh: bolt,
        vx: dirX * 16.5,
        vz: dirZ * 16.5,
        life: 1.05,
        damage: 20 + this.level * 3,
      });
    }
  }

  private damageEnemy(enemy: EnemyActor, amount: number, knockX: number, knockZ: number): void {
    enemy.hp -= amount;
    enemy.vx += knockX;
    enemy.vz += knockZ;
    enemy.hitFlash = 0.14;
  }

  private updateEnemies(dt: number, elapsed: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      if (e.hp <= 0) {
        const pos = e.rig.root.position;
        const burstColor =
          e.kind === 'boss' ? 0xfacc15 : e.kind === 'brute' ? 0xf97316 : 0x84cc16;
        this.spawnParticles(pos.x, 0.7, pos.z, burstColor, e.kind === 'boss' ? 24 : 10);
        const coinDrops = e.kind === 'boss' ? 4 : e.kind === 'brute' ? 2 : 1;
        for (let c = 0; c < coinDrops; c++) {
          this.spawnPickup(
            'coin',
            pos.x + (Math.random() - 0.5) * 0.8,
            pos.z + (Math.random() - 0.5) * 0.8,
          );
        }
        const killGold =
          e.kind === 'boss' ? 400 : e.kind === 'brute' ? 100 : e.kind === 'knight' ? 50 : 20;
        this.addGold(killGold);
        this.score +=
          e.kind === 'boss' ? 500 : e.kind === 'brute' ? 150 : e.kind === 'knight' ? 40 : 20;
        this.gainXp(e.kind === 'boss' ? 120 : e.kind === 'brute' ? 45 : 22);
        if (e.kind === 'boss') {
          soundEngine.playBossDeath();
          this.spawnPopup(pos.x, 2.8, pos.z, 'BOSS YIKILDI!', '#fef08a', '#0f172a');
          this.emitRoast('Yayıncı', 'Dev Kral Kebapçıyı yere serdi! Chat şokta!', 'save');
        } else if (e.kind === 'brute') {
          soundEngine.playRobotDeath();
          this.spawnPopup(pos.x, 2.6, pos.z, `${e.name} ÖLDÜ!`, '#fecaca', '#7f1d1d');
          this.callbacks.onBruteDeath?.(e.name);
        } else {
          soundEngine.playTrollDeath();
        }
        e.nameplateTex?.dispose();
        this.scene.remove(e.rig.root);
        this.enemies.splice(i, 1);
        continue;
      }
    }

    // Pairwise separation pass so robots and trolls never clip inside one another
    const enemyCount = this.enemies.length;
    for (let i = 0; i < enemyCount; i++) {
      const a = this.enemies[i];
      if (a.fallY > 0.25) continue;
      const pa = a.rig.root.position;
      for (let j = i + 1; j < enemyCount; j++) {
        const b = this.enemies[j];
        if (b.fallY > 0.25) continue;
        const pb = b.rig.root.position;
        let sx = pa.x - pb.x;
        let sz = pa.z - pb.z;
        let dSq = sx * sx + sz * sz;
        const minDist = (a.radius + b.radius) * 1.14;
        if (dSq < minDist * minDist) {
          if (dSq < 0.0004) {
            const ang = a.seed * 6.283 + b.id;
            sx = Math.cos(ang) * 0.05;
            sz = Math.sin(ang) * 0.05;
            dSq = 0.0025;
          }
          const d = Math.sqrt(dSq);
          const overlap = minDist - d;
          const nx = sx / d;
          const nz = sz / d;
          const massA = a.radius * a.radius;
          const massB = b.radius * b.radius;
          const totalMass = massA + massB;
          const pushA = (massB / totalMass) * overlap * 0.65;
          const pushB = (massA / totalMass) * overlap * 0.65;
          pa.x += nx * pushA;
          pa.z += nz * pushA;
          pb.x -= nx * pushB;
          pb.z -= nz * pushB;
        }
      }
    }

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];

      // Drop from sky animation
      if (e.fallY > 0) {
        e.fallY = Math.max(0, e.fallY - dt * 16);
        e.rig.root.position.y = e.fallY;
        if (e.fallY === 0 && e.kind === 'boss') {
          this.cameraShake = 0.8;
          this.spawnParticles(e.rig.root.position.x, 0.3, e.rig.root.position.z, 0xf59e0b, 18);
        }
      }

      // Spin beanie propeller / swing weapon arm
      if (e.rig.propeller) {
        e.rig.propeller.rotation.y += dt * 16;
      }
      if (e.rig.weaponArm) {
        e.rig.weaponArm.rotation.x = Math.sin(elapsed * 7 + e.seed) * 0.25;
      }

      // Move toward player with subtle flanking arc so robots fan out & surround
      const pos = e.rig.root.position;
      const dx = this.playerPos.x - pos.x;
      const dz = this.playerPos.z - pos.z;
      const dist = Math.max(0.05, Math.hypot(dx, dz));
      const dirX = dx / dist;
      const dirZ = dz / dist;

      const flankSign = e.id % 2 === 0 ? 1 : -1;
      const flankAmt = dist > 2.3 ? (e.kind === 'brute' ? 0.36 : 0.22) * flankSign : 0;
      const steerX = dirX - dirZ * flankAmt;
      const steerZ = dirZ + dirX * flankAmt;
      const steerLen = Math.max(0.01, Math.hypot(steerX, steerZ));

      const meleeStopDist = e.radius + 0.42;
      if (e.fallY <= 0.1 && dist > meleeStopDist) {
        pos.x += ((steerX / steerLen) * e.speed + e.vx) * dt;
        pos.z += ((steerZ / steerLen) * e.speed + e.vz) * dt;
      } else if (e.fallY <= 0.1 && (Math.abs(e.vx) > 0.05 || Math.abs(e.vz) > 0.05)) {
        pos.x += e.vx * dt;
        pos.z += e.vz * dt;
      }

      e.vx = THREE.MathUtils.damp(e.vx, 0, 8, dt);
      e.vz = THREE.MathUtils.damp(e.vz, 0, 8, dt);

      // Keep inside arena
      const rDist = Math.hypot(pos.x, pos.z);
      if (rDist > ARENA_RADIUS - 0.6) {
        const s = (ARENA_RADIUS - 0.6) / rDist;
        pos.x *= s;
        pos.z *= s;
      }

      e.rig.root.rotation.y = Math.atan2(steerX, steerZ);

      // Boss Giant Slipper Throw!
      if (e.kind === 'boss' && !this.isGameOver && e.fallY <= 0.1) {
        e.rangedCooldown -= dt;
        if (e.rangedCooldown <= 0 && dist > 2.5) {
          e.rangedCooldown = 2.7;
          const slipper = createThrownSlipperModel();
          slipper.position.set(pos.x, 1.3, pos.z);
          this.scene.add(slipper);
          this.enemyProjectiles.push({
            group: slipper,
            vx: (dx / dist) * 8.5,
            vz: (dz / dist) * 8.5,
            life: 2.2,
            damage: 15,
          });
          soundEngine.playSlipperThrow();
          this.spawnPopup(pos.x, 3.3, pos.z, 'ANNE TERLİĞİ!', '#fbcfe8', '#9d174d');
        }
      }

      // Cartoon hop gait
      const hop = Math.abs(Math.sin(elapsed * 8 + e.seed)) * (e.kind === 'boss' ? 0.22 : 0.14);
      e.rig.bodyGroup.position.y = hop;
      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        e.rig.bodyGroup.scale.set(1.22, 0.78, 1.22);
      } else {
        e.rig.bodyGroup.scale.set(1, 1, 1);
      }

      // Contact damage to streamer (light knockback & never pin player outward into walls)
      if (e.attackCooldown > 0) e.attackCooldown -= dt;
      const hitDist = e.radius + 0.6;
      if (!this.isGameOver && e.fallY <= 0.2 && dist < hitDist && e.attackCooldown <= 0) {
        e.attackCooldown = e.kind === 'boss' ? 0.9 : 1.0;
        this.applyPlayerDamage(e.damage, (dx / dist) * -2.2, (dz / dist) * -2.2);
      }
    }
  }

  private applyPlayerDamage(amount: number, knockX: number, knockZ: number): void {
    if (this.invulnTimer > 0 || this.isGameOver) return;

    if (this.shieldTimer > 0 && this.shieldHp > 0) {
      this.shieldHp = Math.max(0, this.shieldHp - amount);
      this.invulnTimer = 0.15;
      soundEngine.playHit();
      this.spawnParticles(this.playerPos.x, 1.1, this.playerPos.z, 0x38bdf8, 6);
      if (this.shieldHp === 0) this.shieldTimer = 0;
      return;
    }

    this.hp = Math.max(0, this.hp - amount);
    this.hurtFlash = 0.22;
    this.invulnTimer = 0.28;
    this.cameraShake = Math.max(this.cameraShake, 0.28);

    // Strip outward wall-pinning component when near arena perimeter
    let kX = knockX;
    let kZ = knockZ;
    const pDist = Math.hypot(this.playerPos.x, this.playerPos.z);
    if (pDist > ARENA_RADIUS * 0.65) {
      const outX = this.playerPos.x / pDist;
      const outZ = this.playerPos.z / pDist;
      const outwardDot = kX * outX + kZ * outZ;
      if (outwardDot > 0) {
        kX -= outX * outwardDot;
        kZ -= outZ * outwardDot;
      }
    }
    this.playerVel.x += kX;
    this.playerVel.z += kZ;
    soundEngine.playPlayerHurt();

    if (this.hp <= 0 && !this.isGameOver) {
      this.isGameOver = true;
      this.roundResult = 'lose';
      this.reviveCountdown = 5.0;
      this.chatWins += 1;
      this.streamer.bodyGroup.rotation.z = Math.PI * 0.44;
      soundEngine.playGameOver();
      this.spawnPopup(this.playerPos.x, 2.8, this.playerPos.z, 'CHAT KAZANDI!', '#fecaca', '#7f1d1d');
      this.emitRoast(
        'Chat Ordusu',
        `Yayıncı ${this.goldGoal.toLocaleString('tr-TR')} altına ulaşamadan düştü! 5 sn içinde yeni tur...`,
        'boss',
      );
      this.emitHudSnapshot();
    }
  }

  private addGold(amount: number): void {
    if (this.isGameOver) return;
    this.gold += amount;
    if (this.gold >= this.goldGoal) {
      this.gold = this.goldGoal;
      this.isGameOver = true;
      this.roundResult = 'win';
      this.reviveCountdown = 5.0;
      this.streamerWins += 1;
      soundEngine.playVictory();
      this.spawnParticles(this.playerPos.x, 1.4, this.playerPos.z, 0xfacc15, 26);
      this.spawnPopup(this.playerPos.x, 3.1, this.playerPos.z, 'YAYINCI KAZANDI! 🏆', '#fef08a', '#854d0e');
      this.emitRoast(
        'Yayıncı',
        `${this.goldGoal.toLocaleString('tr-TR')} altın hedefini tamamladı! 5 sn içinde yeni tur başlıyor!`,
        'save',
      );
      this.emitHudSnapshot();
    }
  }

  private gainXp(amount: number): void {
    this.xp += amount;
    while (this.xp >= this.nextXp) {
      this.xp -= this.nextXp;
      this.level += 1;
      this.nextXp = Math.round(this.nextXp * 1.35);
      this.maxHp += 10;
      this.hp = Math.min(this.maxHp, this.hp + 20);
      soundEngine.playLevelUp();
      this.spawnPopup(this.playerPos.x, 2.7, this.playerPos.z, `SEVİYE ${this.level}!`, '#fef08a', '#854d0e');
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.z += p.vz * dt;

      let hit = false;
      for (const e of this.enemies) {
        if (e.fallY > 1.2) continue;
        const dx = e.rig.root.position.x - p.mesh.position.x;
        const dz = e.rig.root.position.z - p.mesh.position.z;
        if (dx * dx + dz * dz < (e.radius + 0.35) * (e.radius + 0.35)) {
          this.damageEnemy(e, p.damage, p.vx * 0.22, p.vz * 0.22);
          this.spawnParticles(p.mesh.position.x, 0.85, p.mesh.position.z, 0x25f4ee, 6);
          soundEngine.playHit();
          hit = true;
          break;
        }
      }

      if (hit || p.life <= 0) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // Update Boss Thrown Slipper Projectiles
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const ep = this.enemyProjectiles[i];
      ep.life -= dt;
      ep.group.position.x += ep.vx * dt;
      ep.group.position.z += ep.vz * dt;
      ep.group.rotation.y += dt * 15;
      ep.group.position.y = 0.85 + Math.abs(Math.sin(ep.life * 8)) * 0.45;

      let remove = ep.life <= 0;
      if (!this.isGameOver) {
        const dx = this.playerPos.x - ep.group.position.x;
        const dz = this.playerPos.z - ep.group.position.z;
        if (dx * dx + dz * dz < 1.1) {
          this.applyPlayerDamage(ep.damage, ep.vx * 0.9, ep.vz * 0.9);
          this.spawnParticles(ep.group.position.x, 1.0, ep.group.position.z, 0xec4899, 10);
          this.spawnPopup(this.playerPos.x, 2.5, this.playerPos.z, 'TERLİK YEDİ! 🩴', '#fbcfe8', '#9d174d');
          remove = true;
        }
      }

      if (remove) {
        this.scene.remove(ep.group);
        this.enemyProjectiles.splice(i, 1);
      }
    }
  }

  private updatePickupsAndTraps(dt: number, elapsed: number): void {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.life -= dt;
      p.group.rotation.y += dt * 2.6;
      p.group.position.y = Math.sin(elapsed * 4 + p.bobOffset) * 0.12;

      const dx = this.playerPos.x - p.group.position.x;
      const dz = this.playerPos.z - p.group.position.z;
      const dist = Math.hypot(dx, dz);

      // Gentle magnet pull when close
      if (dist < 2.8 && dist > 0.05) {
        p.group.position.x += (dx / dist) * 6.5 * dt;
        p.group.position.z += (dz / dist) * 6.5 * dt;
      }

      if (dist < 1.0) {
        if (p.kind === 'coin') {
          this.addGold(60);
          this.score += 25;
          this.gainXp(12);
          soundEngine.playCoin();
        } else {
          this.hp = Math.min(this.maxHp, this.hp + 20);
          soundEngine.playHeal();
          this.spawnPopup(this.playerPos.x, 2.4, this.playerPos.z, '+20 AYRAN!', '#bbf7d0', '#166534');
        }
        this.scene.remove(p.group);
        this.pickups.splice(i, 1);
        continue;
      }

      if (p.life <= 0) {
        this.scene.remove(p.group);
        this.pickups.splice(i, 1);
      }
    }

    for (let i = this.bananas.length - 1; i >= 0; i--) {
      const b = this.bananas[i];
      b.life -= dt;
      const dx = this.playerPos.x - b.group.position.x;
      const dz = this.playerPos.z - b.group.position.z;
      if (Math.hypot(dx, dz) < 0.95 && this.slipSpinTimer <= 0 && this.freezeTimer <= 0) {
        this.slipSpinTimer = 1.25;
        soundEngine.playSlip();
        this.spawnPopup(this.playerPos.x, 2.5, this.playerPos.z, 'KAYDI! 🍌', '#fef08a', '#854d0e');
        this.scene.remove(b.group);
        this.bananas.splice(i, 1);
        continue;
      }
      if (b.life <= 0) {
        this.scene.remove(b.group);
        this.bananas.splice(i, 1);
      }
    }
  }

  private updateParticlesAndPopups(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vy -= 14 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.08, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      const s = Math.max(0.01, p.life / p.maxLife);
      p.mesh.scale.setScalar(s);

      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life -= dt;
      pop.sprite.position.y += pop.vy * dt;
      pop.vy *= 0.96;
      const alpha = Math.min(1, pop.life / (pop.maxLife * 0.4));
      pop.sprite.material.opacity = Math.max(0, alpha);

      if (pop.life <= 0) {
        this.scene.remove(pop.sprite);
        pop.sprite.material.dispose();
        pop.texture.dispose();
        this.popups.splice(i, 1);
      }
    }
  }

  private updateCamera(dt: number, elapsed: number): void {
    // Follow streamer gently while keeping full arena readable (tuned for 9:16 vertical TikTok frame)
    const isNarrow = this.camera.aspect < 0.85;
    const distZ = isNarrow ? 13.8 : 13.2;
    const heightY = isNarrow ? 22.8 : 14.5;
    const verticalOffsetZ = isNarrow ? -2.0 : 0;

    _vec3A.set(
      this.playerPos.x * 0.42,
      heightY,
      this.playerPos.z * 0.35 + distZ,
    );
    _vec3B.set(
      this.playerPos.x * 0.55,
      0.9,
      this.playerPos.z * 0.55 + verticalOffsetZ,
    );

    this.currentCamPos.x = THREE.MathUtils.damp(this.currentCamPos.x, _vec3A.x, 5, dt);
    this.currentCamPos.y = THREE.MathUtils.damp(this.currentCamPos.y, _vec3A.y, 5, dt);
    this.currentCamPos.z = THREE.MathUtils.damp(this.currentCamPos.z, _vec3A.z, 5, dt);

    this.currentLookAt.x = THREE.MathUtils.damp(this.currentLookAt.x, _vec3B.x, 7, dt);
    this.currentLookAt.y = THREE.MathUtils.damp(this.currentLookAt.y, _vec3B.y, 7, dt);
    this.currentLookAt.z = THREE.MathUtils.damp(this.currentLookAt.z, _vec3B.z, 7, dt);

    // Apply cartoon screen shake
    const shakeX = this.cameraShake > 0 ? Math.sin(elapsed * 55) * this.cameraShake * 0.45 : 0;
    const shakeY = this.cameraShake > 0 ? Math.cos(elapsed * 48) * this.cameraShake * 0.45 : 0;

    this.camera.position.set(
      this.currentCamPos.x + shakeX,
      this.currentCamPos.y + shakeY,
      this.currentCamPos.z,
    );
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this.currentLookAt);
  }

  private emitHudSnapshot(): void {
    const activeEffects: ActiveEffect[] = [];
    if (this.freezeTimer > 0) {
      activeEffects.push({
        id: 'freeze',
        label: 'Buz Küpü',
        remaining: this.freezeTimer,
        duration: 5,
        kind: 'troll',
      });
    }
    if (this.bigHeadTimer > 0) {
      activeEffects.push({
        id: 'big_head',
        label: 'Koca Kafa',
        remaining: this.bigHeadTimer,
        duration: 10,
        kind: 'troll',
      });
    }
    if (this.danceTimer > 0) {
      activeEffects.push({
        id: 'dance',
        label: 'Zorla Dans',
        remaining: this.danceTimer,
        duration: 6,
        kind: 'troll',
      });
    }
    if (this.shieldTimer > 0 && this.shieldHp > 0) {
      activeEffects.push({
        id: 'shield',
        label: 'Balon Kalkan',
        remaining: this.shieldTimer,
        duration: 10,
        kind: 'save',
      });
    }
    if (this.banHammerTimer > 0) {
      activeEffects.push({
        id: 'ban_hammer',
        label: 'Ban Çekici',
        remaining: this.banHammerTimer,
        duration: 12,
        kind: 'save',
      });
    }
    const activeBoss = this.enemies.find((e) => e.kind === 'boss') || null;

    this.callbacks.onHudUpdate({
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      shieldHp: Math.round(this.shieldHp),
      score: this.score,
      gold: this.gold,
      goldGoal: this.goldGoal,
      level: this.level,
      xp: this.xp,
      nextXp: this.nextXp,
      survivalSeconds: Math.floor(this.survivalSeconds),
      bestSurvivalSeconds: this.bestSurvivalSeconds,
      streamerWins: this.streamerWins,
      chatWins: this.chatWins,
      enemyCount: this.enemies.length,
      bossActive: Boolean(activeBoss),
      bossName: activeBoss ? activeBoss.name : '',
      bossHp: activeBoss ? Math.max(0, Math.round(activeBoss.hp)) : 0,
      bossMaxHp: activeBoss ? activeBoss.maxHp : 0,
      isGameOver: this.isGameOver,
      roundResult: this.roundResult,
      reviveCountdown: Number(this.reviveCountdown.toFixed(1)),
      activeEffects,
      topTroll: this.getTopEntry(this.trollScores),
      topSaver: this.getTopEntry(this.saverScores),
      totalLikes: this.totalLikes,
      totalGifts: this.totalGifts,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);

    const dom = this.renderer?.domElement;
    if (dom) {
      dom.removeEventListener('pointerdown', this.handlePointerDown);
      dom.removeEventListener('webglcontextlost', this.handleContextLost);
      dom.removeEventListener('webglcontextrestored', this.handleContextRestored);
      dom.remove();
    }

    for (const enemy of this.enemies) {
      enemy.nameplateTex?.dispose();
    }
    for (const pop of this.popups) {
      pop.texture.dispose();
    }

    this.scene?.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) {
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material.dispose();
        }
      }
    });

    this.renderer?.dispose();
  }
}
