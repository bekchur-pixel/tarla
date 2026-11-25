import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  GameSettings,
  HarvestHudSnapshot,
  HarvestLeaderboardEntry,
  RoastBanner,
  StreamEventPayload,
  TikTokConnectionStatus,
} from '../types/game';
import {
  buildFarmerBadgeTexture,
  createHayBaleModel,
  createPixelFarmerModel,
  createPixelMeadowTexture,
  createPixelSoilTexture,
  createPixelTreeModel,
  createPixelVillageHouseModel,
  type FarmerRig,
} from './harvestModels';
import { soundEngine } from './soundEngine';

const FIELD_HALF = 21.5; // 43m x 43m enlarged square field
const GRID_N = 34; // 34 x 34 = 1,156 pixel wheat plots
const CELL_SIZE = (FIELD_HALF * 2 - 1.8) / GRID_N;
const BASE_FARMER_SPEED = 4.5;

const SHIRT_COLORS = [
  0xef4444,
  0x3b82f6,
  0x10b981,
  0xf59e0b,
  0xa855f7,
  0xec4899,
  0x06b6d4,
  0xf97316,
  0x84cc16,
];

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

interface WheatCell {
  index: number;
  gx: number;
  gz: number;
  x: number;
  z: number;
  ripe: boolean;
  regrowTimer: number;
  growScale: number;
  seed: number;
}

interface FarmerActor {
  id: number;
  ownerKey: string;
  username: string;
  avatarUrl?: string;
  avatarImg?: HTMLImageElement | null;
  colorNum: number;
  colorHex: string;
  isBot: boolean;
  isBroadcaster: boolean;
  lastActiveAt: number;
  rig: FarmerRig;
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  targetCellIdx: number;
  walkPhase: number;
  slashPhase: number;
  score: number;
  roses: number;
  likes: number;
  roseStacks: number;
  roseTimer: number;
  likeStacks: number;
  likeTimer: number;
  badgeDirty: boolean;
  badgeRoseDrawn: number;
}

interface FloatingText {
  sprite: THREE.Sprite;
  vy: number;
  life: number;
  maxLife: number;
}

interface ChaffParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export interface HarvestEngineCallbacks {
  onHudUpdate: (snapshot: HarvestHudSnapshot) => void;
  onRoast: (banner: RoastBanner) => void;
  onWebGlError: (message: string) => void;
}

export class HarvestEngine {
  private container: HTMLElement;
  private callbacks: HarvestEngineCallbacks;

  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private pmremGenerator: THREE.PMREMGenerator | null = null;
  private envTexture: THREE.Texture | null = null;
  private isSoftwareGl = false;

  private clock = new THREE.Clock();
  private elapsed = 0;
  private frameId = 0;
  private disposed = false;
  private hudSyncTimer = 0;
  private nextFarmerId = 1;

  private settings: GameSettings = {
    autoPilot: true,
    tiktokVerticalFrame: true,
    greenScreen: false,
    muted: false,
    sfxVolume: 60,
  };

  private liveConnection: TikTokConnectionStatus = {
    state: 'disconnected',
    username: '',
    viewerCount: 0,
  };

  private cells: WheatCell[] = [];
  private stemMesh!: THREE.InstancedMesh;
  private headMesh!: THREE.InstancedMesh;
  private skyColor = new THREE.Color(0xbae6fd);

  private farmers: FarmerActor[] = [];
  private particles: ChaffParticle[] = [];
  private popups: FloatingText[] = [];
  private sharedBoxGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  private particleMats = new Map<number, THREE.MeshBasicMaterial>();

  private totalWheatHarvested = 0;
  private totalRoses = 0;
  private totalLikes = 0;

  private focusFarmerId: number | null = null;
  private lastFocusedId: number | null = null;
  private focusTimer = 0;
  private nextRandomFocusIn = 7.0;
  private currentLookAt = new THREE.Vector3(0, 0, -4.5);

  constructor(container: HTMLElement, callbacks: HarvestEngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    try {
      this.initThree();
      this.buildFarmEnvironment();
      this.buildWheatGrid();
      this.bindEvents();
      this.emitHudSnapshot();
      this.tick();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'WebGL tarla sahnesi başlatılamadı.';
      this.callbacks.onWebGlError(msg);
    }
  }

  private detectSoftwareGl(): boolean {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return false;
    }
  }

  private initThree(): void {
    this.isSoftwareGl = this.detectSoftwareGl();

    this.scene = new THREE.Scene();
    this.scene.background = this.skyColor.clone();
    this.scene.fog = new THREE.Fog(0xbae6fd, 94, 215);

    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const isNarrow = width / Math.max(1, height) < 0.85;
    this.camera = new THREE.PerspectiveCamera(50, width / height, 0.5, 260);
    this.camera.position.set(0, isNarrow ? 62 : 38, isNarrow ? 42 : 30);
    this.currentLookAt.set(0, 0, isNarrow ? -4.5 : -1.8);
    this.camera.lookAt(this.currentLookAt);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    this.pmremGenerator.dispose();
    this.pmremGenerator = null;

    // Warm sunlit key + cool sky/ground fill
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x65a30d, 1.05);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff7ed, 1.9);
    sun.position.set(24, 40, 22);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 4;
    sun.shadow.camera.far = 105;
    sun.shadow.camera.left = -32;
    sun.shadow.camera.right = 32;
    sun.shadow.camera.top = 32;
    sun.shadow.camera.bottom = -32;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0x93c5fd, 0.55);
    rim.position.set(-22, 18, -24);
    this.scene.add(rim);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private buildFarmEnvironment(): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Extended surrounding pixel meadow (prevents floating box in void)
    const meadowTex = createPixelMeadowTexture(maxAniso);
    const meadow = new THREE.Mesh(
      new THREE.PlaneGeometry(260, 260),
      new THREE.MeshStandardMaterial({
        map: meadowTex,
        roughness: 0.94,
      }),
    );
    meadow.rotation.x = -Math.PI / 2;
    meadow.position.y = -0.04;
    meadow.receiveShadow = true;
    this.scene.add(meadow);

    // Large Square Tilled Soil Field
    const soilTex = createPixelSoilTexture(maxAniso);
    const fieldSize = FIELD_HALF * 2;
    const field = new THREE.Mesh(
      new THREE.BoxGeometry(fieldSize, 0.24, fieldSize),
      new THREE.MeshStandardMaterial({
        map: soilTex,
        roughness: 0.95,
      }),
    );
    field.position.y = -0.12;
    field.receiveShadow = true;
    this.scene.add(field);

    // Timber border curb around the square field
    const postMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.88 });
    const fenceOffset = FIELD_HALF + 0.45;
    const span = fenceOffset * 2;

    // 4 continuous horizontal split rails on all 4 sides
    const sides: Array<{ x: number; z: number; rotY: number }> = [
      { x: 0, z: -fenceOffset, rotY: 0 },
      { x: 0, z: fenceOffset, rotY: 0 },
      { x: -fenceOffset, z: 0, rotY: Math.PI / 2 },
      { x: fenceOffset, z: 0, rotY: Math.PI / 2 },
    ];

    for (const side of sides) {
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(span, 0.14, 0.14), railMat);
      topRail.position.set(side.x, 0.78, side.z);
      topRail.rotation.y = side.rotY;
      topRail.castShadow = true;

      const lowRail = new THREE.Mesh(new THREE.BoxGeometry(span, 0.12, 0.12), railMat);
      lowRail.position.set(side.x, 0.38, side.z);
      lowRail.rotation.y = side.rotY;
      lowRail.castShadow = true;
      this.scene.add(topRail, lowRail);
    }

    // Fence posts along each side
    const postsPerSide = 11;
    for (let i = 0; i < postsPerSide; i++) {
      const t = -fenceOffset + (i / (postsPerSide - 1)) * span;
      const corners: Array<[number, number]> = [
        [t, -fenceOffset],
        [t, fenceOffset],
        [-fenceOffset, t],
        [fenceOffset, t],
      ];
      for (const [px, pz] of corners) {
        if (i === 0 || i === postsPerSide - 1) {
          // Corner posts once
          if (px !== -fenceOffset && px !== fenceOffset) continue;
        }
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.05, 0.24), postMat);
        post.position.set(px, 0.5, pz);
        post.castShadow = true;
        this.scene.add(post);
      }
    }

    // Pixel hay bales & trees around the exterior perimeter
    const baleCoords: Array<[number, number, number]> = [
      [-FIELD_HALF - 2.2, -FIELD_HALF + 3.5, 0.2],
      [-FIELD_HALF - 2.5, -FIELD_HALF + 5.2, -0.15],
      [FIELD_HALF + 2.2, FIELD_HALF - 3.8, 0.4],
      [FIELD_HALF + 2.4, -FIELD_HALF + 4.2, -0.3],
      [-FIELD_HALF + 4.5, -FIELD_HALF - 2.2, 0.1],
    ];
    for (const [bx, bz, rot] of baleCoords) {
      const bale = createHayBaleModel();
      bale.position.set(bx, 0, bz);
      bale.rotation.y = rot;
      this.scene.add(bale);
    }

    // Cozy pixel village house on the upper green meadow
    const houseConfigs: Array<{
      x: number;
      z: number;
      rotY: number;
      roof: number;
      wall: number;
      scale: number;
    }> = [
      { x: -12.5, z: -FIELD_HALF - 3.6, rotY: 0.25, roof: 0xc2410c, wall: 0xfef3c7, scale: 1.18 },
    ];
    for (const cfg of houseConfigs) {
      const house = createPixelVillageHouseModel(cfg.roof, cfg.wall);
      house.position.set(cfg.x, 0, cfg.z);
      house.rotation.y = cfg.rotY;
      house.scale.setScalar(cfg.scale);
      this.scene.add(house);
    }

    const treeCoords: Array<[number, number, number]> = [
      [-18.0, -FIELD_HALF - 3.2, 1.05],
      [-5.5, -FIELD_HALF - 3.5, 0.95],
      [15.5, -FIELD_HALF - 3.2, 1.08],
      [-17.5, FIELD_HALF + 3.4, 1.02],
      [0.5, FIELD_HALF + 3.6, 0.96],
      [17.8, FIELD_HALF + 3.2, 1.1],
      [-FIELD_HALF - 3.6, -9, 1.05],
      [-FIELD_HALF - 3.8, 9, 0.95],
      [FIELD_HALF + 3.6, -8, 1.04],
      [FIELD_HALF + 3.8, 8, 1.08],
    ];
    for (const [tx, tz, sc] of treeCoords) {
      const tree = createPixelTreeModel();
      tree.position.set(tx, 0, tz);
      tree.scale.setScalar(sc);
      this.scene.add(tree);
    }
  }

  private buildWheatGrid(): void {
    this.cells = [];
    const totalPlots = GRID_N * GRID_N;
    const start = -((GRID_N - 1) * CELL_SIZE) / 2;

    for (let gz = 0; gz < GRID_N; gz++) {
      for (let gx = 0; gx < GRID_N; gx++) {
        const index = gz * GRID_N + gx;
        const x = start + gx * CELL_SIZE + ((gz % 2) * 0.06 - 0.03);
        const z = start + gz * CELL_SIZE;
        this.cells.push({
          index,
          gx,
          gz,
          x,
          z,
          ripe: true,
          regrowTimer: 0,
          growScale: 1,
          seed: (gx * 1.73 + gz * 2.41) % (Math.PI * 2),
        });
      }
    }

    // Pixel wheat stems (2 per plot -> crisp tuft)
    const stemGeo = new THREE.BoxGeometry(0.16, 0.68, 0.16);
    stemGeo.translate(0, 0.34, 0);
    const stemMat = new THREE.MeshStandardMaterial({
      color: 0xa3e635,
      roughness: 0.88,
    });
    this.stemMesh = new THREE.InstancedMesh(stemGeo, stemMat, totalPlots);
    this.stemMesh.frustumCulled = false;

    // Pixel golden wheat head (buğday başağı)
    const headGeo = new THREE.BoxGeometry(0.32, 0.44, 0.32);
    headGeo.translate(0, 0.86, 0);
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.8,
    });
    this.headMesh = new THREE.InstancedMesh(headGeo, headMat, totalPlots);
    this.headMesh.castShadow = !this.isSoftwareGl;
    this.headMesh.frustumCulled = false;

    const goldPalette = [0xfacc15, 0xfde047, 0xeab308, 0xfbbf24];
    for (let i = 0; i < totalPlots; i++) {
      _color.setHex(goldPalette[i % goldPalette.length]);
      this.headMesh.setColorAt(i, _color);
    }
    if (this.headMesh.instanceColor) {
      this.headMesh.instanceColor.needsUpdate = true;
    }

    this.scene.add(this.stemMesh, this.headMesh);
    this.syncWheatInstances(0);
  }

  private syncWheatInstances(elapsed: number): void {
    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i];
      const sway = c.ripe
        ? Math.sin(elapsed * 2.2 + c.x * 0.24 + c.z * 0.18) * 0.11
        : 0;

      // Stem
      _dummy.position.set(c.x, 0, c.z);
      _dummy.rotation.set(sway * 0.5, c.seed, sway);
      _dummy.scale.set(1, c.growScale, 1);
      _dummy.updateMatrix();
      this.stemMesh.setMatrixAt(i, _dummy.matrix);

      // Golden pixel wheat head (hidden/shrunk to tiny bud when harvested)
      const headScale = c.ripe ? c.growScale : 0.001;
      _dummy.position.set(c.x, 0, c.z);
      _dummy.rotation.set(sway * 0.6, c.seed + 0.35, sway * 1.1);
      _dummy.scale.set(headScale, headScale, headScale);
      _dummy.updateMatrix();
      this.headMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.stemMesh.instanceMatrix.needsUpdate = true;
    this.headMesh.instanceMatrix.needsUpdate = true;
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    const dom = this.renderer?.domElement;
    if (dom) {
      dom.addEventListener('webglcontextlost', this.handleContextLost);
    }
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleResize = (): void => {
    this.resize();
  };

  public resize(): void {
    if (!this.renderer || !this.camera) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  public updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    soundEngine.muted = this.settings.muted;
    soundEngine.setSfxVolume((this.settings.sfxVolume ?? 60) / 100);
    if (this.scene) {
      const bgHex = this.settings.greenScreen ? 0x00ff00 : 0xbae6fd;
      this.scene.background = new THREE.Color(bgHex);
      if (this.scene.fog && this.scene.fog instanceof THREE.Fog) {
        this.scene.fog.color.setHex(bgHex);
      }
    }
  }

  public setLiveStatus(status: TikTokConnectionStatus): void {
    this.liveConnection = { ...status };
    if (status.state === 'connected' && status.username) {
      this.ensureBroadcasterFarmer(status.username, status.ownerAvatarUrl);
      this.emitHudSnapshot();
    }
  }

  private ensureBroadcasterFarmer(username: string, avatarUrl?: string): void {
    const clean = username.trim();
    if (!clean) return;
    const existing = this.findFarmer(clean);
    if (existing) {
      if (avatarUrl && !existing.avatarUrl) {
        this.loadAvatarForFarmer(existing, avatarUrl);
      }
      return;
    }
    this.spawnFarmer(clean, avatarUrl, false, true);
  }

  public resetGame(): void {
    for (const f of this.farmers) {
      this.scene.remove(f.rig.root);
      if (f.rig.badgeSprite.material.map) {
        f.rig.badgeSprite.material.map.dispose();
      }
    }
    this.farmers = [];

    for (const p of this.particles) this.scene.remove(p.mesh);
    this.particles = [];

    for (const pop of this.popups) {
      this.scene.remove(pop.sprite);
      pop.sprite.material.map?.dispose();
      pop.sprite.material.dispose();
    }
    this.popups = [];

    for (const c of this.cells) {
      c.ripe = true;
      c.regrowTimer = 0;
      c.growScale = 1;
    }

    this.totalWheatHarvested = 0;
    this.totalRoses = 0;
    this.totalLikes = 0;
    this.elapsed = 0;
    this.focusFarmerId = null;
    this.lastFocusedId = null;
    this.focusTimer = 0;
    this.nextRandomFocusIn = 7.0;
    if (this.liveConnection.state === 'connected' && this.liveConnection.username) {
      this.ensureBroadcasterFarmer(
        this.liveConnection.username,
        this.liveConnection.ownerAvatarUrl,
      );
    }
    this.emitHudSnapshot();
  }

  private findFarmer(username: string): FarmerActor | undefined {
    const key = username.trim().toLowerCase();
    return this.farmers.find((f) => f.ownerKey === key);
  }

  private refreshFarmerBadge(f: FarmerActor): void {
    const mat = f.rig.badgeSprite.material;
    const oldTex = mat.map;
    mat.map = buildFarmerBadgeTexture(f.username, f.colorHex, f.roseStacks, f.avatarImg);
    mat.needsUpdate = true;
    oldTex?.dispose();
    f.badgeDirty = false;
    f.badgeRoseDrawn = f.roseStacks;
  }

  private loadAvatarForFarmer(f: FarmerActor, avatarUrl: string): void {
    f.avatarUrl = avatarUrl;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (this.disposed) return;
      f.avatarImg = img;
      f.badgeDirty = true;
    };
    img.src = `/api/avatar-proxy?url=${encodeURIComponent(avatarUrl)}`;
  }

  private spawnFarmer(
    username: string,
    avatarUrl?: string,
    isBot = false,
    silent = false,
  ): FarmerActor {
    const existing = this.findFarmer(username);
    if (existing) {
      existing.lastActiveAt = this.elapsed;
      if (silent) existing.isBroadcaster = true;
      if (avatarUrl && (!existing.avatarImg || existing.avatarUrl !== avatarUrl)) {
        this.loadAvatarForFarmer(existing, avatarUrl);
      }
      return existing;
    }

    const id = this.nextFarmerId++;
    const colorNum = SHIRT_COLORS[(id - 1) % SHIRT_COLORS.length];
    const colorHex = `#${colorNum.toString(16).padStart(6, '0')}`;
    const rig = createPixelFarmerModel(colorNum);
    rig.root.scale.setScalar(1.16);

    const spawnLimit = FIELD_HALF - 2.0;
    const x = silent ? 0 : (Math.random() * 2 - 1) * spawnLimit;
    const z = silent ? 0 : (Math.random() * 2 - 1) * spawnLimit;
    rig.root.position.set(x, 0, z);
    this.scene.add(rig.root);

    const farmer: FarmerActor = {
      id,
      ownerKey: username.trim().toLowerCase(),
      username: username.trim(),
      avatarUrl,
      colorNum,
      colorHex,
      isBot,
      isBroadcaster: silent,
      lastActiveAt: this.elapsed,
      rig,
      x,
      z,
      vx: 0,
      vz: 0,
      yaw: Math.random() * Math.PI * 2,
      targetCellIdx: -1,
      walkPhase: Math.random() * Math.PI * 2,
      slashPhase: Math.random() * Math.PI * 2,
      score: 0,
      roses: 0,
      likes: 0,
      roseStacks: 0,
      roseTimer: 0,
      likeStacks: 0,
      likeTimer: 0,
      badgeDirty: true,
      badgeRoseDrawn: 0,
    };

    this.refreshFarmerBadge(farmer);
    if (avatarUrl) {
      this.loadAvatarForFarmer(farmer, avatarUrl);
    }

    this.farmers.push(farmer);
    if (!isBot && !silent) {
      this.spawnPopup(x, 3.6, z, `${username} KATILDI!`, '#fef08a', '#854d0e');
      this.spawnParticles(x, 0.8, z, colorNum, 10);
      soundEngine.playHeal();
      // Zoom camera onto the newly joined farmer for 3 seconds
      this.focusFarmerId = farmer.id;
      this.lastFocusedId = farmer.id;
      this.focusTimer = 3.0;
      this.nextRandomFocusIn = 7.0;
    }
    return farmer;
  }

  public handleStreamEvent(ev: StreamEventPayload): void {
    const cleanUser = (ev.username || 'izleyici').trim();
    const existingActor = this.findFarmer(cleanUser);
    if (existingActor) {
      existingActor.lastActiveAt = this.elapsed;
      if (ev.avatarUrl && (!existingActor.avatarImg || existingActor.avatarUrl !== ev.avatarUrl)) {
        this.loadAvatarForFarmer(existingActor, ev.avatarUrl);
      }
    }

    if (ev.action === 'chat_heavy') {
      if (existingActor) {
        return;
      }
      this.spawnFarmer(cleanUser, ev.avatarUrl, false);
      this.emitRoast(cleanUser, 'Orakla tarlaya daldı! 🌾', 'save');
      this.emitHudSnapshot();
      return;
    }

    if (ev.action === 'like_wave') {
      const amount = Math.max(1, ev.amount ?? 1);
      this.totalLikes += amount;

      let target = existingActor;
      // In simulator tests, random viewer likes boost a random active farmer visibly
      if (!target && ev.source === 'simulator' && this.farmers.length > 0) {
        target = this.farmers[Math.floor(Math.random() * this.farmers.length)];
      }

      if (target) {
        target.likes += amount;
        const boostGain = Math.max(0.45, Math.min(3.5, amount * 0.16));
        target.likeStacks = Math.min(10, target.likeStacks + boostGain);
        target.likeTimer = 9.0;
        this.spawnParticles(target.x, 1.1, target.z, 0x38bdf8, 6);
        this.spawnPopup(target.x, 3.2, target.z, 'HIZLANDI! ⚡', '#bae6fd', '#0369a1');
      }
      this.emitHudSnapshot();
      return;
    }

    // Only Rose (Gül) gifts count in Harvest mode!
    const giftLower = (ev.giftName || ev.label || '').toLowerCase();
    const isNamedRose =
      giftLower.includes('gül') ||
      giftLower.includes('gul') ||
      giftLower.includes('rose');
    const isRoseGift = ev.giftName
      ? isNamedRose
      : isNamedRose || (ev.source === 'simulator' && ev.action === 'troll_army');

    if (isRoseGift) {
      const roseCount = Math.max(1, ev.amount ?? 1);
      this.totalRoses += roseCount;

      const farmer = this.spawnFarmer(cleanUser, ev.avatarUrl, false);
      farmer.roses += roseCount;
      farmer.roseStacks += roseCount;
      farmer.roseTimer = Math.max(farmer.roseTimer, 15.0);
      farmer.score += roseCount * 12;
      this.totalWheatHarvested += roseCount * 12;
      farmer.badgeDirty = true;

      soundEngine.playRoseBoost();
      this.spawnParticles(farmer.x, 1.2, farmer.z, 0xf43f5e, 14);
      this.spawnPopup(
        farmer.x,
        3.5,
        farmer.z,
        `+${roseCount} GÜL TURBO! 🌹`,
        '#fecdd3',
        '#be123c',
      );
      this.emitRoast(
        cleanUser,
        `${roseCount} Gül attı! x${farmer.roseStacks} hız & +${roseCount * 12} puan!`,
        'troll',
      );
      this.emitHudSnapshot();
    }
  }

  private emitRoast(username: string, text: string, kind: RoastBanner['kind']): void {
    this.callbacks.onRoast({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      username,
      text,
      kind,
      timestamp: Date.now(),
    });
  }

  private spawnParticles(x: number, y: number, z: number, colorHex: number, count: number): void {
    if (this.particles.length > 140) return;
    let mat = this.particleMats.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: colorHex });
      this.particleMats.set(colorHex, mat);
    }
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.sharedBoxGeo, mat);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 3.8;
      this.particles.push({
        mesh,
        vx: Math.cos(ang) * spd,
        vy: 2.5 + Math.random() * 3.5,
        vz: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
      });
    }
  }

  private spawnPopup(
    x: number,
    y: number,
    z: number,
    text: string,
    fg = '#ffffff',
    bg = '#0f172a',
  ): void {
    if (this.popups.length > 18) return;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
    const w = Math.min(246, ctx.measureText(text).width + 26);
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(128 - w / 2, 10, w, 44, 12);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 33);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }),
    );
    sprite.position.set(x, y, z);
    sprite.scale.set(3.2, 0.8, 1);
    this.scene.add(sprite);
    this.popups.push({ sprite, vy: 1.8, life: 1.0, maxLife: 1.0 });
  }

  private pickBestWheatTarget(f: FarmerActor): number {
    let bestIdx = -1;
    let bestScore = Infinity;
    // Sample up to 64 cells or scan all 784 cleanly (784 is super fast in JS)
    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i];
      if (!c.ripe) continue;
      const dx = c.x - f.x;
      const dz = c.z - f.z;
      const dSq = dx * dx + dz * dz;
      // Add small farmer-id spread bias so multiple farmers fan out across different rows
      const spreadBias = ((c.gx + f.id * 7) % 5) * 0.45;
      const cost = dSq + spreadBias;
      if (cost < bestScore) {
        bestScore = cost;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  private updateFarmers(dt: number): void {
    // Remove non-broadcaster viewers who have been inactive for 3 minutes (since TikTok sends no leave event)
    for (let i = this.farmers.length - 1; i >= 0; i--) {
      const f = this.farmers[i];
      if (!f.isBroadcaster && this.elapsed - f.lastActiveAt > 180) {
        this.scene.remove(f.rig.root);
        f.rig.badgeSprite.material.map?.dispose();
        if (this.focusFarmerId === f.id) this.focusFarmerId = null;
        this.farmers.splice(i, 1);
      }
    }

    for (const f of this.farmers) {
      // Decay timers
      if (f.likeTimer > 0) {
        f.likeTimer -= dt;
        if (f.likeTimer <= 0) {
          f.likeStacks = 0;
        }
      }
      if (f.roseTimer > 0) {
        f.roseTimer -= dt;
        if (f.roseTimer <= 0 && f.roseStacks > 0) {
          f.roseStacks = 0;
          f.badgeDirty = true;
        }
      }

      if (f.badgeDirty || f.badgeRoseDrawn !== f.roseStacks) {
        this.refreshFarmerBadge(f);
      }

      f.rig.boostRing.visible = f.roseStacks > 0 || f.likeStacks > 0.2;
      if (f.rig.boostRing.visible) {
        const mat = f.rig.boostRing.material as THREE.MeshBasicMaterial;
        mat.color.setHex(f.roseStacks > 0 ? 0xf43f5e : 0x38bdf8);
        const pulse = 1 + Math.sin(this.elapsed * 8 + f.id) * 0.08;
        f.rig.boostRing.scale.setScalar(pulse);
      }

      // Find ripe target cell
      const currentTarget =
        f.targetCellIdx >= 0 ? this.cells[f.targetCellIdx] : undefined;
      if (!currentTarget || !currentTarget.ripe) {
        f.targetCellIdx = this.pickBestWheatTarget(f);
      }

      // Speed scales directly with Roses + Likes!
      const speedMult =
        1 + Math.min(3.6, f.roseStacks * 0.3 + f.likeStacks * 0.14);
      const speed = BASE_FARMER_SPEED * speedMult;

      let dirX = 0;
      let dirZ = 0;
      if (f.targetCellIdx >= 0) {
        const tc = this.cells[f.targetCellIdx];
        const dx = tc.x - f.x;
        const dz = tc.z - f.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.05) {
          dirX = dx / dist;
          dirZ = dz / dist;
        }
      }

      // Gentle separation from other farmers so characters stay readable
      for (const other of this.farmers) {
        if (other.id === f.id) continue;
        const ox = f.x - other.x;
        const oz = f.z - other.z;
        const od = Math.hypot(ox, oz);
        if (od < 1.35 && od > 0.01) {
          const push = (1.35 - od) * 1.4;
          dirX += (ox / od) * push;
          dirZ += (oz / od) * push;
        }
      }

      const dLen = Math.hypot(dirX, dirZ);
      if (dLen > 0.01) {
        dirX /= dLen;
        dirZ /= dLen;
        f.vx = THREE.MathUtils.damp(f.vx, dirX * speed, 10, dt);
        f.vz = THREE.MathUtils.damp(f.vz, dirZ * speed, 10, dt);

        const desiredYaw = Math.atan2(dirX, dirZ);
        let diff = desiredYaw - f.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        f.yaw += diff * Math.min(1, dt * 12);
      } else {
        f.vx = THREE.MathUtils.damp(f.vx, 0, 8, dt);
        f.vz = THREE.MathUtils.damp(f.vz, 0, 8, dt);
      }

      f.x += f.vx * dt;
      f.z += f.vz * dt;

      // Clamp cleanly inside large square field
      const clampLimit = FIELD_HALF - 0.7;
      f.x = Math.max(-clampLimit, Math.min(clampLimit, f.x));
      f.z = Math.max(-clampLimit, Math.min(clampLimit, f.z));

      // Harvest ripe wheat cells within sickle reach!
      const sickleReach = f.roseStacks > 0 ? 1.8 : 1.28;
      let harvestedNow = 0;
      for (let i = 0; i < this.cells.length; i++) {
        const c = this.cells[i];
        if (!c.ripe) continue;
        const dx = c.x - f.x;
        const dz = c.z - f.z;
        if (dx * dx + dz * dz <= sickleReach * sickleReach) {
          c.ripe = false;
          c.regrowTimer = 7.5 + Math.random() * 2.5;
          c.growScale = 0.22;
          harvestedNow += 1;
          this.spawnParticles(c.x, 0.55, c.z, 0xfacc15, 2);
        }
      }

      if (harvestedNow > 0) {
        const perWheatPoints = 1 + Math.min(5, f.roseStacks);
        const gained = harvestedNow * perWheatPoints;
        f.score += gained;
        this.totalWheatHarvested += gained;
        soundEngine.playWheatSnip();
        if (f.roseStacks > 0 && Math.random() < 0.28) {
          this.spawnParticles(f.x, 0.9, f.z, 0xf43f5e, 3);
        }
      }

      // Animate walk + rhythmic sickle slash
      const velMag = Math.hypot(f.vx, f.vz);
      f.walkPhase += dt * Math.max(2, velMag * 2.2);
      f.slashPhase += dt * (7.5 + speedMult * 2.5);

      const legSwing = Math.sin(f.walkPhase) * 0.55;
      f.rig.leftLeg.rotation.x = legSwing;
      f.rig.rightLeg.rotation.x = -legSwing;
      f.rig.leftArm.rotation.x = -legSwing * 0.7;

      // Sweeping sickle harvest arc on rightArm
      f.rig.rightArm.rotation.x = -0.65 + Math.sin(f.slashPhase) * 0.62;
      f.rig.rightArm.rotation.y = Math.cos(f.slashPhase) * 0.45;

      f.rig.bodyGroup.position.y = Math.abs(Math.sin(f.walkPhase)) * 0.11;
      f.rig.root.position.set(f.x, 0, f.z);
      f.rig.root.rotation.y = f.yaw;
    }
  }

  private updateWheatRegrowth(dt: number): void {
    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i];
      if (!c.ripe) {
        c.regrowTimer -= dt;
        if (c.regrowTimer <= 0) {
          c.ripe = true;
          c.growScale = 0.35;
        }
      } else if (c.growScale < 1) {
        c.growScale = Math.min(1, c.growScale + dt * 2.2);
      }
    }
    this.syncWheatInstances(this.elapsed);
  }

  private updateEffects(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 12 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(Math.max(0.15, p.life / p.maxLife));
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life -= dt;
      if (pop.life <= 0) {
        this.scene.remove(pop.sprite);
        pop.sprite.material.map?.dispose();
        pop.sprite.material.dispose();
        this.popups.splice(i, 1);
        continue;
      }
      pop.sprite.position.y += pop.vy * dt;
      pop.sprite.material.opacity = Math.min(1, pop.life / pop.maxLife);
    }
  }

  private updateCamera(dt: number): void {
    const aspect = this.camera.aspect || 1;
    const isNarrow = aspect < 0.85;

    let focused: FarmerActor | undefined;
    if (this.focusFarmerId !== null) {
      this.focusTimer -= dt;
      focused = this.farmers.find((f) => f.id === this.focusFarmerId);
      if (!focused || this.focusTimer <= 0) {
        this.focusFarmerId = null;
        focused = undefined;
      }
    } else if (this.farmers.length > 0) {
      this.nextRandomFocusIn -= dt;
      if (this.nextRandomFocusIn <= 0) {
        const candidates =
          this.farmers.length > 1
            ? this.farmers.filter((f) => f.id !== this.lastFocusedId)
            : this.farmers;
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        if (pick) {
          this.focusFarmerId = pick.id;
          this.lastFocusedId = pick.id;
          this.focusTimer = 3.0;
          this.nextRandomFocusIn = 6.5 + Math.random() * 4.0;
          focused = pick;
        }
      }
    }

    const targetPosX = focused ? focused.x : 0;
    const targetPosY = focused ? (isNarrow ? 11.5 : 8.5) : isNarrow ? 62 : 38;
    const targetPosZ = focused
      ? focused.z + (isNarrow ? 10.5 : 9.2)
      : isNarrow
        ? 42
        : 30;

    const targetLookX = focused ? focused.x : 0;
    const targetLookY = focused ? 1.15 : 0;
    const targetLookZ = focused
      ? focused.z - (isNarrow ? 1.4 : 0.6)
      : isNarrow
        ? -4.5
        : -1.8;

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetPosX, 4.4, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetPosY, 4.4, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetPosZ, 4.4, dt);

    this.currentLookAt.x = THREE.MathUtils.damp(this.currentLookAt.x, targetLookX, 5.2, dt);
    this.currentLookAt.y = THREE.MathUtils.damp(this.currentLookAt.y, targetLookY, 5.2, dt);
    this.currentLookAt.z = THREE.MathUtils.damp(this.currentLookAt.z, targetLookZ, 5.2, dt);
    this.camera.lookAt(this.currentLookAt);
  }

  private emitHudSnapshot(): void {
    let ripeCount = 0;
    for (let i = 0; i < this.cells.length; i++) {
      if (this.cells[i].ripe) ripeCount++;
    }
    const leaderboard: HarvestLeaderboardEntry[] = [...this.farmers]
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((f) => ({
        username: f.username,
        avatarUrl: f.avatarUrl,
        color: f.colorHex,
        score: f.score,
        roses: f.roses,
        likes: f.likes,
        speedMultiplier: Number(
          (1 + Math.min(3.6, f.roseStacks * 0.3 + f.likeStacks * 0.14)).toFixed(1),
        ),
        isBot: f.isBot,
      }));

    this.callbacks.onHudUpdate({
      farmerCount: this.farmers.length,
      totalWheatHarvested: this.totalWheatHarvested,
      ripeRatioPct: Math.round((ripeCount / Math.max(1, this.cells.length)) * 100),
      totalRoses: this.totalRoses,
      totalLikes: this.totalLikes,
      elapsedSeconds: Math.floor(this.elapsed),
      leaderboard,
    });
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync?.(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync?.(sync);
          this.frameId = window.setTimeout(() => this.tick(), 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private tick(): void {
    if (this.disposed) return;
    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsed += dt;

    this.updateFarmers(dt);
    this.updateWheatRegrowth(dt);
    this.updateEffects(dt);
    this.updateCamera(dt);

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.25) {
      this.hudSyncTimer = 0;
      this.emitHudSnapshot();
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    const dom = this.renderer?.domElement;
    if (dom) {
      dom.removeEventListener('webglcontextlost', this.handleContextLost);
      dom.remove();
    }

    for (const f of this.farmers) {
      f.rig.badgeSprite.material.map?.dispose();
    }
    for (const pop of this.popups) {
      pop.sprite.material.map?.dispose();
      pop.sprite.material.dispose();
    }
    this.sharedBoxGeo.dispose();
    for (const mat of this.particleMats.values()) {
      mat.dispose();
    }
    this.particleMats.clear();
    this.stemMesh?.geometry.dispose();
    (this.stemMesh?.material as THREE.Material | undefined)?.dispose();
    this.headMesh?.geometry.dispose();
    (this.headMesh?.material as THREE.Material | undefined)?.dispose();
    this.envTexture?.dispose();
    this.renderer?.dispose();
  }
}
