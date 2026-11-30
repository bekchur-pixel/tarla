import { createVillageMosque } from './villageMosque';
import { FIELD_HALF, FIELD_BOUNDS, FARM_CAMERA_TARGET_Z, COOP, outsideCoop, farmCameraPosition } from './farmLayout';
import { ChickenFlockEvent, FLOCK_CATCH_POINTS } from './chickenFlock';
import { applyChatBoost, type ChatBoostState } from './chatBoost';
import { isRoseGift, isRosaGift, isTeaGift, farmSpeedMultiplier, GIFT_BOOST_SECONDS } from './gifts';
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
import { isJoinCommand } from './chatCommands';
import { GoldenChickenEvent, CHICKEN_CATCH_POINTS } from './goldenChicken';
import { createGoldenChicken, disposeChickenObject, type ChickenRig } from './chickenModels';
import { CrazyTractorEvent, TRACTOR_HIT_PENALTY } from './crazyTractor';
import { createCrazyTractor, type TractorRig } from './tractorModels';

const GRID_N = 34; // Preserve wheat spacing when extending the terrain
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
  teaTimer: number;
  roseBoostTimer?:number;
  rosaTimer?:number;
  likeStacks: number;
  likeTimer: number;
  chatStacks?:number;
  chatTimer?:number;
  lastBoostChatAt?:number;
  recentBoostChats?:string[];
  badgeDirty: boolean;
  badgeRoseDrawn: number;
  chickenDashTimer: number;
  tractorTossTimer: number;
  tossFromX: number;
  tossFromZ: number;
  tossToX: number;
  tossToZ: number;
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
  private inactiveFarmers = new Map<string, HarvestLeaderboardEntry>();
  private flockEvent = new ChickenFlockEvent();
  private flockRigs = new Map<number, ChickenRig>();
  private chickenEvent = new GoldenChickenEvent();
  private tractorEvent = new CrazyTractorEvent();
  private tractorRig: TractorRig | null = null;
  private landingHay: { root: THREE.Group; life: number }[] = [];
  private tractorSmoke: THREE.Group | null = null;
  private chickenRig: ChickenRig | null = null;
  private chickenCrown: THREE.Group | null = null;
  private chickenCrownOwner: number | null = null;
  private eggMeshes = new Map<number, THREE.Mesh>();
  private eggGeometry = new THREE.SphereGeometry(0.32, 10, 8);
  private eggMaterial = new THREE.MeshStandardMaterial({ color: 0xfde047, metalness: 0.7, roughness: 0.25, emissive: 0x854d0e, emissiveIntensity: 0.4 });
  private particles: ChaffParticle[] = [];
  private popups: FloatingText[] = [];
  private sharedBoxGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  private particleMats = new Map<number, THREE.MeshBasicMaterial>();

  private totalWheatHarvested = 0;
  private roseAlert?: { id: string; username: string; kind?: 'rose' | 'tea' | 'rosa' };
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
    this.camera = new THREE.PerspectiveCamera(50, width / height, 0.5, 260);
    this.updateCamera(0);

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
    const fieldWidth = FIELD_BOUNDS.right - FIELD_BOUNDS.left;
    const fieldDepth = FIELD_BOUNDS.front - FIELD_BOUNDS.back;
    const field = new THREE.Mesh(
      new THREE.BoxGeometry(fieldWidth, 0.24, fieldDepth),
      new THREE.MeshStandardMaterial({
        map: soilTex,
        roughness: 0.95,
      }),
    );
    field.position.set((FIELD_BOUNDS.left + FIELD_BOUNDS.right) / 2, -0.12, (FIELD_BOUNDS.back + FIELD_BOUNDS.front) / 2);
    field.receiveShadow = true;
    this.scene.add(field);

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
      bale.position.set(bx < -FIELD_HALF ? bx - 7 : bx > FIELD_HALF ? bx + 7 : bx, 0, bz < -FIELD_HALF ? bz - 3 : bz > FIELD_HALF ? bz + 8 : bz);
      bale.rotation.y = rot;
      this.scene.add(bale);
    }

    // Farm coop and colorful cottages on the meadow beyond the back edge.
    const houseConfigs: Array<{
      x: number;
      z: number;
      rotY: number;
      roof: number;
      wall: number;
      scale: number;
    }> = [
      { x: COOP.x, z: COOP.z, rotY: 0.25, roof: 0xc2410c, wall: 0xfef3c7, scale: 1.18 },
      { x: 2, z: -32, rotY: -0.22, roof: 0x256d85, wall: 0xf5d0a9, scale: 1.08 },
      { x: 16, z: -32.5, rotY: 0.4, roof: 0x7c3f58, wall: 0xd9e4b0, scale: 0.98 },
    ];
    for (const cfg of houseConfigs) {
      const house = createPixelVillageHouseModel(cfg.roof, cfg.wall);
      house.position.set(cfg.x, 0, cfg.z);
      house.rotation.y = cfg.rotY;
      house.scale.setScalar(cfg.scale);
      this.scene.add(house);
    }

    const mosque = createVillageMosque();
    mosque.position.set(-24, 0, -32.4);
    mosque.scale.setScalar(1.2);
    mosque.rotation.y = THREE.MathUtils.degToRad(10);
    this.scene.add(mosque);

    // A sandy village lane follows the grass edge, with paths to every door.
    const roadMaterial = new THREE.MeshStandardMaterial({ color: 0xbfa47b, roughness: 1 });
    const gravelMaterial = new THREE.MeshStandardMaterial({ color: 0xdbc6a5, roughness: 1 });
    const addLane = (points: Array<[number, number]>, width: number) => {
      for (let i = 1; i < points.length; i++) {
        const [ax, az] = points[i - 1], [bx, bz] = points[i];
        const length = Math.hypot(bx - ax, bz - az);
        const lane = new THREE.Mesh(new THREE.BoxGeometry(width, 0.025, length + 0.2), roadMaterial);
        lane.position.set((ax + bx) / 2, -0.02, (az + bz) / 2);
        lane.rotation.y = Math.atan2(bx - ax, bz - az);
        lane.receiveShadow = true;
        this.scene.add(lane);
        // Sparse pale gravel keeps the road in the same blocky style as the farm.
        const gravelCount = Math.min(48, Math.floor(length * 1.5));
        for (let j = 0; j < gravelCount; j++) {
          const t = (j + 0.5) / Math.max(1, gravelCount);
          const side = Math.sin(j * 7.3 + i) * width * 0.35;
          const pebble = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.23), gravelMaterial);
          pebble.position.set(ax + (bx - ax) * t + Math.cos(lane.rotation.y) * side, 0.003, az + (bz - az) * t - Math.sin(lane.rotation.y) * side);
          pebble.rotation.y = j * 1.7;
          this.scene.add(pebble);
        }
      }
    };
    addLane([[-125, -44], [-70, -36], [-35, -30], [-19, -28.4], [-9, -28.4], [1, -28.2], [15, -28.5], [35, -30], [70, -38], [125, -43]], 1.9);
    addLane([[-24, -27.1], [-24, -28.9]], 2.8);
    for (const cfg of houseConfigs) {
      const doorX = cfg.x + Math.sin(cfg.rotY) * 2.85 * cfg.scale;
      const doorZ = cfg.z + Math.cos(cfg.rotY) * 2.85 * cfg.scale;
      addLane([[doorX, doorZ], [doorX, -28.4]], 1.1);
    }

    // Small groves between the cottages, with taller trees behind the roofs.
    // Keep all trunks and crowns clear of the lane and the house entrances.
    const villageTrees: Array<[number, number, number]> = [
      [-12.8, -31.4, 0.8], [-10.3, -32.8, 1.12], [-8.5, -31.3, 0.6],
      [-13.5, -35.2, 1.3], [-10.5, -36.1, 0.9], [-7.8, -35.5, 0.72],
      [2.1, -31.3, 0.68], [4.3, -32.2, 1.15], [6.3, -31.4, 0.78],
      [1.5, -35.1, 1.28], [4.5, -35.8, 0.95], [6.7, -35.1, 0.65],
      [-24.4, -32.4, 0.92], [-25.8, -35.2, 1.25], [-22.8, -36.2, 0.68],
      [17.1, -32.6, 0.85], [19.7, -34.3, 1.22], [22.1, -32.8, 0.62],
      [-20.5, -39.3, 1.35], [-16.9, -38.1, 0.82], [-13.2, -40.4, 1.1],
      [-8.8, -39.2, 1.3], [-4.7, -38.2, 0.75], [-0.6, -40, 1.15],
      [3.1, -39.1, 0.85], [7.1, -40.2, 1.32], [11.5, -38.9, 1.05],
      [15.5, -40.1, 0.72], [19.1, -38.2, 1.25], [23.1, -39.8, 0.95],
    ];
    for (const [x, z, scale] of villageTrees) {
      if (houseConfigs.some(h => Math.hypot(x - h.x, z - h.z) < 4.5 + scale)) continue;
      if (x > -31 && x < -17.5 && z > -39.5 && z < -26.5) continue;
      const tree = createPixelTreeModel();
      tree.position.set(x, 0, z);
      tree.scale.set(scale * 0.92, scale, scale * 0.92);
      tree.rotation.y = (x * 1.7 + z * 0.3) % (Math.PI * 2);
      this.scene.add(tree);
    }

    const treeCoords: Array<[number, number, number]> = [
      [-27, -FIELD_HALF - 12, 1.05],
      [-24, -FIELD_HALF - 5.5, 0.95],
      [23, -FIELD_HALF - 4.2, 1.08],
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
      tree.position.set(tx < -FIELD_HALF ? tx - 7 : tx > FIELD_HALF ? tx + 7 : tx, 0, tz < -FIELD_HALF ? tz - 3 : tz > FIELD_HALF ? tz + 8 : tz);
      tree.scale.setScalar(sc);
      this.scene.add(tree);
    }
  }

  private buildWheatGrid(): void {
    this.cells = [];
    const columns = Math.floor((FIELD_BOUNDS.right - FIELD_BOUNDS.left - 1.8) / CELL_SIZE);
    const rows = Math.floor((FIELD_BOUNDS.front - FIELD_BOUNDS.back - 1.8) / CELL_SIZE);
    const startX = (FIELD_BOUNDS.left + FIELD_BOUNDS.right - (columns - 1) * CELL_SIZE) / 2;
    const startZ = (FIELD_BOUNDS.back + FIELD_BOUNDS.front - (rows - 1) * CELL_SIZE) / 2;

    for (let gz = 0; gz < rows; gz++) {
      for (let gx = 0; gx < columns; gx++) {
        const index = this.cells.length;
        const x = startX + gx * CELL_SIZE + ((gz % 2) * 0.06 - 0.03);
        const z = startZ + gz * CELL_SIZE;
        if (!outsideCoop(x, z)) continue;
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

    const totalPlots = this.cells.length;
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
    this.flockEvent.reset();
    this.clearFlockVisuals();
    this.chickenEvent.reset();
    this.clearChickenVisuals();
    this.tractorEvent.reset();
    this.clearTractorVisuals();
    for (const f of this.farmers) {
      this.scene.remove(f.rig.root);
      if (f.rig.badgeSprite.material.map) {
        f.rig.badgeSprite.material.map.dispose();
      }
    }
    this.farmers = [];
    this.inactiveFarmers.clear();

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
    this.roseAlert = undefined;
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
    const ownerKey = username.trim().toLowerCase();
    const saved = this.inactiveFarmers.get(ownerKey);
    avatarUrl = avatarUrl || saved?.avatarUrl;
    const colorNum = saved ? Number.parseInt(saved.color.slice(1), 16) : SHIRT_COLORS[(id - 1) % SHIRT_COLORS.length];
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
      score: saved?.score ?? 0,
      roses: saved?.roses ?? 0,
      likes: saved?.likes ?? 0,
      roseStacks: 0,
      roseTimer: 0,
      teaTimer: 0,
      likeStacks: 0,
      likeTimer: 0,
      badgeDirty: true,
      badgeRoseDrawn: 0,
      chickenDashTimer: 0,
      tractorTossTimer: 0,
      tossFromX: x, tossFromZ: z, tossToX: x, tossToZ: z,
    };

    this.refreshFarmerBadge(farmer);
    if (avatarUrl) {
      this.loadAvatarForFarmer(farmer, avatarUrl);
    }

    this.farmers.push(farmer);
    this.inactiveFarmers.delete(ownerKey);
    if (!isBot && !silent) {
      window.dispatchEvent(new CustomEvent('farm-player-joined', { detail: username }));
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

    const joinsFromChat = ev.action === 'chat_command' && isJoinCommand(ev.detail ?? ev.label);
    const boostChat=(farmer:ChatBoostState)=>{
      if(!ev.giftJoin && (ev.action==='chat_command'||ev.action==='chat_heavy'||ev.action==='chat_troll'))applyChatBoost(farmer,ev.detail??ev.label,this.elapsed);
    };
    if(existingActor)boostChat(existingActor);
    if (ev.action === 'chat_heavy' || ev.action === 'follow_drop' || joinsFromChat) {
      if (existingActor) {
        this.emitHudSnapshot();
        return;
      }
      const joined=this.spawnFarmer(cleanUser, ev.avatarUrl, false);
      boostChat(joined);
      this.emitRoast(cleanUser, 'Orakla tarlaya daldı! 🌾', 'save');
      this.emitHudSnapshot();
      return;
    }

    if (ev.action === 'like_wave') {
      const amount = Math.max(1, ev.amount ?? 1);
      this.totalLikes += amount;
      if(ev.source==='youtube'&&ev.community){
        for(const farmer of this.farmers){farmer.likeStacks=Math.min(10,farmer.likeStacks+Math.max(0.45,Math.min(3.5,amount*0.16)));farmer.likeTimer=9;}
        this.emitHudSnapshot();return;
      }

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

    const giftActions = ['troll_army', 'random_gift', 'freeze', 'big_head_rain',
      'dance_curse', 'slipper_rain', 'mega_boss', 'heal', 'shield', 'ban_hammer'];
    const gift = Boolean(ev.giftId || ev.giftName) || giftActions.includes(ev.action);

    if (gift) {
      const roseCount = Math.max(1, ev.amount ?? 1);
      this.totalRoses += roseCount;

      const farmer = this.spawnFarmer(cleanUser, ev.avatarUrl, false);
      this.focusFarmerId = farmer.id;
      this.lastFocusedId = farmer.id;
      this.focusTimer = 3;
      this.nextRandomFocusIn = 7;
      if (this.chickenEvent.active) {
        farmer.chickenDashTimer = 1.2;
        this.spawnPopup(farmer.x, 3.6, farmer.z, 'TAVUK ATAĞI!', '#fef08a', '#854d0e');
      }
      farmer.roses += roseCount;
      farmer.roseStacks += roseCount;
      farmer.roseTimer = Math.max(farmer.roseTimer, GIFT_BOOST_SECONDS);
      farmer.score += roseCount * 12;
      this.totalWheatHarvested += roseCount * 12;
      farmer.badgeDirty = true;

      if (isTeaGift(ev)) {
        farmer.teaTimer = GIFT_BOOST_SECONDS;
        this.roseAlert = { id: ev.id, username: cleanUser, kind: 'tea' };
      }
      if (isRoseGift(ev)) {farmer.roseBoostTimer=GIFT_BOOST_SECONDS;this.roseAlert = { id: ev.id, username: cleanUser };}
      if (isRosaGift(ev)) {farmer.rosaTimer=GIFT_BOOST_SECONDS;this.roseAlert = { id: ev.id, username: cleanUser,kind:'rosa' };}
      soundEngine.playRoseBoost();
      this.spawnParticles(farmer.x, 1.2, farmer.z, 0xf43f5e, 14);
      this.spawnPopup(
        farmer.x,
        3.5,
        farmer.z,
        `+${roseCount * 12} PUAN!`,
        '#fecdd3',
        '#be123c',
      );
      this.emitRoast(
        cleanUser,
        `Hasada devam! +${roseCount * 12} puan!`,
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
      if (!c.ripe || Math.abs(c.x) > FIELD_HALF - 0.7 || Math.abs(c.z) > FIELD_HALF - 0.7) continue;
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
    const flockTargets = this.flockEvent?.active ? this.flockEvent.targets(this.farmers.filter(f => !f.tractorTossTimer)) : null;
    // Watching silently must not remove a player: interaction is not presence.
    for (const f of this.farmers) {
      f.chatTimer=Math.max(0,(f.chatTimer??0)-dt);
      if(f.chatTimer===0)f.chatStacks=0;
      f.teaTimer = Math.max(0, (f.teaTimer ?? 0) - dt);
      f.roseBoostTimer=Math.max(0,(f.roseBoostTimer??0)-dt);
      f.rosaTimer=Math.max(0,(f.rosaTimer??0)-dt);
      f.chickenDashTimer = Math.max(0, f.chickenDashTimer - dt);
      if (f.tractorTossTimer > 0) {
        f.tractorTossTimer = Math.max(0, f.tractorTossTimer - dt);
        const t = 1 - f.tractorTossTimer / 1.4;
        f.x = THREE.MathUtils.lerp(f.tossFromX, f.tossToX, t);
        f.z = THREE.MathUtils.lerp(f.tossFromZ, f.tossToZ, t);
        f.rig.root.position.set(f.x, Math.sin(t * Math.PI) * 4, f.z);
        f.rig.root.rotation.z = t * Math.PI * 2;
        f.vx = 0;
        f.vz = 0;
        if (f.tractorTossTimer === 0) {
          f.rig.root.rotation.z = 0;
          f.rig.root.position.y = 0;
        }
        continue;
      }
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

      f.rig.boostRing.visible = (f.chatTimer??0)>0 || f.teaTimer > 0 || f.roseStacks > 0 || f.likeStacks > 0.2;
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
        farmSpeedMultiplier(f);
      const speed = (this.flockEvent?.active ? 8.2 : BASE_FARMER_SPEED) * speedMult + (this.chickenEvent.active && f.chickenDashTimer > 0 ? 7 : 0);

      let dirX = 0;
      let dirZ = 0;
      if (this.flockEvent?.active && flockTargets?.has(f.id)) {
        const target = flockTargets.get(f.id)!;
        const dx = target.x - f.x, dz = target.z - f.z;
        const distance = Math.max(0.01, Math.hypot(dx, dz));
        dirX = dx / distance; dirZ = dz / distance;
      } else if (this.chickenEvent.active) {
        const dx = this.chickenEvent.x - f.x;
        const dz = this.chickenEvent.z - f.z;
        const dist = Math.max(0.01, Math.hypot(dx, dz));
        dirX = dx / dist;
        dirZ = dz / dist;
      } else if (this.tractorEvent.active) {
        const tractor = this.tractorEvent;
        const distance = Math.hypot(f.x - tractor.x, f.z - tractor.z);
        if (distance < 8) {
          // Flee sideways as well as backwards so farmers escape the tractor's path.
          const side = f.id % 2 ? 1 : -1;
          dirX = (f.x - tractor.x) / Math.max(0.1, distance) + Math.cos(tractor.heading) * side * 0.8;
          dirZ = (f.z - tractor.z) / Math.max(0.1, distance) - Math.sin(tractor.heading) * side * 0.8;
        } else if (f.targetCellIdx >= 0) {
          const cell = this.cells[f.targetCellIdx];
          const d = Math.max(0.1, Math.hypot(cell.x - f.x, cell.z - f.z));
          dirX = (cell.x - f.x) / d;
          dirZ = (cell.z - f.z) / d;
        }
      } else if (f.targetCellIdx >= 0) {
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

      // Keep the solid coop footprint clear while allowing movement around it.
      const coopDistance = Math.hypot(f.x - COOP.x, f.z - COOP.z);
      if (coopDistance < COOP.radius) {
        const angle = coopDistance > 0.001 ? Math.atan2(f.z - COOP.z, f.x - COOP.x) : 0;
        f.x = COOP.x + Math.cos(angle) * COOP.radius;
        f.z = COOP.z + Math.sin(angle) * COOP.radius;
      }

      // Harvest ripe wheat cells within sickle reach!
      const sickleReach = f.roseStacks > 0 ? 1.8 : 1.28;
      let harvestedNow = 0;
      for (let i = 0; i < this.cells.length; i++) {
        const c = this.cells[i];
        if (this.chickenEvent.active || this.flockEvent?.active || !c.ripe) continue;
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

  public startChickenFlock(): boolean {
    if (this.chickenEvent.active || this.tractorEvent.active || !this.flockEvent.start(this.farmers)) return false;
    this.announceFlock(); this.emitHudSnapshot(); return true;
  }
  private announceFlock(): void {
    this.focusFarmerId = null; this.focusTimer = 0;
    soundEngine.playChickenCluck();
    this.spawnPopup(-12.5, 4, -23.5, 'TAVUKLAR KAÇTI!', '#ffffff', '#9a3412');
    this.emitRoast('Tavuklar', this.flockEvent.total + ' tavuk evden kaçtı! Her tavuk +50 puan!', 'info');
  }
  private updateFlock(dt: number): void {
    const event = this.flockEvent;
    const result = event.step(dt, this.farmers.filter(f => !f.tractorTossTimer), !this.chickenEvent.active && !this.tractorEvent.active);
    if (result.started) this.announceFlock();
    for (const { runner, bird } of result.catches) {
      runner.score += FLOCK_CATCH_POINTS; this.totalWheatHarvested += FLOCK_CATCH_POINTS;
      this.spawnPopup(bird.x, 3, bird.z, runner.username + ' +50', '#fef3c7', '#9a3412');
      this.spawnParticles(bird.x, 1, bird.z, 0xfffbeb, 6);
      soundEngine.playChickenCluck();
      this.emitRoast(runner.username, 'Tavuk yakaladı! +50 puan!', 'save');
    }
    const alive = new Set(event.birds.map(b => b.id));
    for (const [id, rig] of this.flockRigs) if (!alive.has(id)) { disposeChickenObject(rig.root); this.flockRigs.delete(id); }
    for (const bird of event.birds) {
      let rig = this.flockRigs.get(bird.id);
      if (!rig) { rig = createGoldenChicken(false); rig.root.scale.setScalar(0.7); this.scene.add(rig.root); this.flockRigs.set(bird.id, rig); }
      rig.root.position.set(bird.x, Math.abs(Math.sin(event.age * 21 + bird.id)) * 0.2, bird.z);
      rig.root.rotation.y = bird.heading;
      rig.wings.forEach((w,i) => { w.rotation.z = Math.sin(event.age * 24 + bird.id) * (i ? -0.7 : 0.7); });
      rig.feet.forEach((f,i) => { f.rotation.x = Math.sin(event.age * 23 + i * Math.PI) * 0.7; });
    }
    if (result.finished) { this.focusFarmerId = null; this.focusTimer = 0; this.emitRoast('Tavuklar', 'Kovalamaca bitti, hasada devam!', 'info'); }
    if (result.started || result.finished || result.catches.length) this.emitHudSnapshot();
  }
  private clearFlockVisuals(): void {
    for (const rig of this.flockRigs?.values() ?? []) disposeChickenObject(rig.root);
    this.flockRigs?.clear();
  }

  public startGoldenChicken(): boolean {
    if (this.tractorEvent.active || this.flockEvent?.active) return false;
    if (!this.chickenEvent.start(this.farmers)) return false;
    this.announceChicken();
    this.emitHudSnapshot();
    return true;
  }

  private announceChicken(): void {
    this.focusFarmerId = null;
    this.spawnPopup(0, 5, 0, 'ALTIN TAVUK KAÇIYOR!', '#fef08a', '#92400e');
    this.spawnParticles(0, 1.5, 0, 0xfacc15, 24);
    soundEngine.playChickenCluck();
    this.emitRoast('Altın Tavuk', '20 saniye! Yakala +1.000, altın yumurta +25 puan!', 'info');
  }

  private updateChicken(dt: number): void {
    const event = this.chickenEvent;
    const result = event.step(dt, this.farmers, !this.tractorEvent.active && !this.flockEvent?.active);
    if (result.started) this.announceChicken();
    for (const award of result.eggAwards) {
      const farmer = this.farmers.find(f => f.id === award.runner.id);
      if (!farmer) continue;
      farmer.score += award.points;
      this.totalWheatHarvested += award.points;
      this.spawnPopup(farmer.x, 2.8, farmer.z, '+25 ALTIN YUMURTA', '#fef08a', '#854d0e');
      soundEngine.playCoin();
    }
    if (result.caught) {
      const farmer = this.farmers.find(f => f.id === result.caught!.id);
      if (farmer) {
        farmer.score += CHICKEN_CATCH_POINTS;
        this.totalWheatHarvested += CHICKEN_CATCH_POINTS;
        this.focusFarmerId = farmer.id;
        this.lastFocusedId = farmer.id;
        this.focusTimer = 5;
        this.nextRandomFocusIn = 10;
        this.spawnParticles(farmer.x, 2, farmer.z, 0xfacc15, 30);
        this.spawnPopup(farmer.x, 4, farmer.z, '+1.000 TAVUK KRALI!', '#fef08a', '#854d0e');
        this.emitRoast(farmer.username, 'Altın tavuğu yakaladı! +1.000 puan ve 60 saniyelik tavuk tacı!', 'save');
        soundEngine.playVictory();
      }
    } else if (result.finished) {
      this.emitRoast('Altın Tavuk', 'Gıt gıt! Tavuk kaçtı; toplanan yumurta puanları sizde kaldı!', 'info');
      soundEngine.playChickenCluck();
    }

    if (event.active && !this.chickenRig) {
      this.chickenRig = createGoldenChicken();
      this.chickenRig.root.scale.setScalar(1.5);
      this.scene.add(this.chickenRig.root);
    }
    if (this.chickenRig) {
      const rig = this.chickenRig;
      rig.root.visible = event.active;
      rig.root.position.set(event.x, Math.abs(Math.sin(event.age * 15)) * 0.3, event.z);
      rig.root.rotation.y = event.heading;
      rig.body.rotation.z = Math.sin(event.age * 12) * 0.12;
      rig.wings.forEach((wing, i) => { wing.rotation.z = Math.sin(event.age * 19) * (i ? -0.7 : 0.7); });
      rig.feet.forEach((foot, i) => { foot.rotation.x = Math.sin(event.age * 18 + i * Math.PI) * 0.6; });
      if (event.active && Math.floor(event.age / 4) !== Math.floor((event.age - dt) / 4)) soundEngine.playChickenCluck();
    }
    const eggs = new Set(event.eggs.map(egg => egg.id));
    for (const [id, mesh] of this.eggMeshes) {
      if (eggs.has(id)) continue;
      mesh.removeFromParent();
      this.eggMeshes.delete(id);
    }
    for (const egg of event.eggs) {
      let mesh = this.eggMeshes.get(egg.id);
      if (!mesh) {
        mesh = new THREE.Mesh(this.eggGeometry, this.eggMaterial);
        mesh.scale.set(0.85, 1.3, 0.85);
        this.eggMeshes.set(egg.id, mesh);
        this.scene.add(mesh);
      }
      mesh.position.set(egg.x, 0.65 + Math.sin(this.elapsed * 5 + egg.id) * 0.12, egg.z);
      mesh.rotation.y += dt * 2;
    }

    const champion = event.crownRemaining > 0 ? this.farmers.find(f => f.id === event.winner?.id) : undefined;
    if (this.chickenCrown && this.chickenCrownOwner !== champion?.id) {
      disposeChickenObject(this.chickenCrown);
      this.chickenCrown = null;
      this.chickenCrownOwner = null;
    }
    if (champion && !this.chickenCrown) {
      this.chickenCrown = createGoldenChicken().root;
      this.chickenCrown.scale.setScalar(0.28);
      this.chickenCrown.position.y = 3.1;
      champion.rig.root.add(this.chickenCrown);
      this.chickenCrownOwner = champion.id;
    }
    if (this.chickenCrown) this.chickenCrown.rotation.y += dt * 1.3;
    if (result.started || result.finished) this.emitHudSnapshot();
  }

  private clearChickenVisuals(): void {
    if (this.chickenRig) disposeChickenObject(this.chickenRig.root);
    if (this.chickenCrown) disposeChickenObject(this.chickenCrown);
    this.chickenRig = null;
    this.chickenCrown = null;
    this.chickenCrownOwner = null;
    for (const mesh of this.eggMeshes.values()) mesh.removeFromParent();
    this.eggMeshes.clear();
  }

  public startCrazyTractor(): boolean {
    if (this.chickenEvent.active || this.flockEvent?.active || !this.tractorEvent.start(this.farmers)) return false;
    this.announceTractor();
    this.emitHudSnapshot();
    return true;
  }

  private announceTractor(): void {
    this.focusFarmerId = null;
    soundEngine.playTractorHorn();
    this.emitRoast('Deli Traktör', `Freni tutmuyor! Çarpılma −${TRACTOR_HIT_PENALTY} puan!`, 'info');
  }

  private updateTractor(dt: number): void {
    const event = this.tractorEvent;
    const runners = this.farmers.map(f => ({ id: f.id, username: f.username, x: f.x, z: f.z, score: f.score, airborne: f.tractorTossTimer > 0 }));
    const result = event.step(dt, runners, !this.chickenEvent.active && !this.flockEvent?.active);
    if (result.started) this.announceTractor();
    for (const hit of result.hits) {
      const farmer = this.farmers.find(f => f.id === hit.id);
      if (!farmer) continue;
      const dx = farmer.x - event.x;
      const dz = farmer.z - event.z;
      const distance = Math.max(0.1, Math.hypot(dx, dz));
      const side = farmer.id % 2 ? 1 : -1;
      farmer.tossFromX = farmer.x;
      farmer.tossFromZ = farmer.z;
      farmer.tossToX = Math.max(-20, Math.min(20, farmer.x + (dx / distance || side) * 4));
      farmer.tossToZ = Math.max(-20, Math.min(20, farmer.z + (dz / distance || side) * 4));
      farmer.tractorTossTimer = 1.4;
      const lostPoints = Math.min(farmer.score, TRACTOR_HIT_PENALTY);
      farmer.score -= lostPoints;
      const hay = createHayBaleModel();
      hay.position.set(farmer.tossToX, 0, farmer.tossToZ);
      this.scene.add(hay);
      this.landingHay.push({ root: hay, life: 3 });
      this.spawnParticles(farmer.x, 1.5, farmer.z, 0xd6a75b, 12);
      this.spawnPopup(farmer.x, 3.5, farmer.z, `HOOOP! −${lostPoints} PUAN`, '#fecaca', '#991b1b');
      this.emitRoast(farmer.username, `Traktöre yakalandı! −${lostPoints} puan!`, 'info');
      soundEngine.playBonk();
    }
    if (result.finished) {
      this.focusFarmerId = null;
      this.focusTimer = 0;
      this.nextRandomFocusIn = 7;
      if (this.camera) {
        this.updateCamera(0);
      }
      this.emitRoast('Deli Traktör', 'Traktör durdu! Motor dağıldı, hasada devam!', 'info');
      soundEngine.playTractorCrash();
      this.spawnParticles(event.x, 1, event.z, 0xd6a75b, 24);
      if (this.tractorSmoke) disposeChickenObject(this.tractorSmoke);
      this.tractorSmoke = new THREE.Group();
      const geometry = new THREE.SphereGeometry(0.65, 7, 5);
      const material = new THREE.MeshBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.65, depthWrite: false });
      for (let i = 0; i < 8; i++) {
        const puff = new THREE.Mesh(geometry, material);
        this.tractorSmoke.add(puff);
      }
      this.scene.add(this.tractorSmoke);
    }
    const visible = event.active || event.snapshot().phase === 'finished';
    if (visible && !this.tractorRig) {
      this.tractorRig = createCrazyTractor();
      this.scene.add(this.tractorRig.root);
    }
    if (this.tractorRig) {
      this.tractorRig.root.visible = visible;
      this.tractorRig.root.position.set(event.x, event.active ? Math.abs(Math.sin(event.age * 14)) * 0.1 : 0, event.z);
      this.tractorRig.root.rotation.y = event.heading;
      this.tractorRig.root.rotation.z = event.active ? Math.sin(event.age * 8) * 0.06 : -0.12;
      if (event.active) this.tractorRig.wheels.forEach(wheel => { wheel.rotation.y += dt * 12; });
      if (event.active && Math.floor(event.age / 3) !== Math.floor((event.age - dt) / 3)) soundEngine.playTractorHorn();
    }
    for (let i = this.landingHay.length - 1; i >= 0; i--) {
      const hay = this.landingHay[i];
      hay.life -= dt;
      if (hay.life <= 0) {
        disposeChickenObject(hay.root);
        this.landingHay.splice(i, 1);
      }
    }
    if (this.tractorSmoke) {
      this.tractorSmoke.visible = visible && !event.active;
      this.tractorSmoke.position.set(event.x + 0.5, 2.8, event.z + 0.5);
      this.tractorSmoke.children.forEach((puff, i) => {
        const t = (this.elapsed * 0.6 + i / 8) % 1;
        puff.position.set(Math.sin(i * 2 + t * 3) * t, t * 5, Math.cos(i * 3) * t);
        puff.scale.setScalar(0.3 + t * 1.5);
      });
    }
    if (result.started || result.finished || result.hits.length) this.emitHudSnapshot();
  }

  private clearTractorVisuals(): void {
    if (this.tractorRig) disposeChickenObject(this.tractorRig.root);
    if (this.tractorSmoke) disposeChickenObject(this.tractorSmoke);
    for (const hay of this.landingHay) disposeChickenObject(hay.root);
    this.landingHay = [];
    this.tractorRig = null;
    this.tractorSmoke = null;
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
    const actionActive = this.chickenEvent?.active || this.tractorEvent?.active || this.flockEvent?.active;
    let focused: FarmerActor | undefined;
    if (actionActive) {
      this.focusFarmerId = null;
      this.focusTimer = 0;
      this.nextRandomFocusIn = 7;
    } else if (this.focusFarmerId != null) {
      this.focusTimer -= dt;
      focused = this.farmers.find(f => f.id === this.focusFarmerId);
      if (!focused || this.focusTimer <= 0) {
        this.focusFarmerId = null;
        focused = undefined;
      }
    } else if (dt > 0 && this.farmers.length > 0) {
      this.nextRandomFocusIn -= dt;
      if (this.nextRandomFocusIn <= 0) {
        const alternatives = this.farmers.filter(f => f.id !== this.lastFocusedId);
        const candidates = alternatives.length ? alternatives : this.farmers;
        focused = candidates[Math.floor(Math.random() * candidates.length)];
        this.focusFarmerId = focused.id;
        this.lastFocusedId = focused.id;
        this.focusTimer = 3;
        this.nextRandomFocusIn = 7 + Math.random() * 3;
      }
    }
    const position = farmCameraPosition(this.camera.aspect, this.camera.fov);
    const look = new THREE.Vector3(0, 0, FARM_CAMERA_TARGET_Z);
    const target = new THREE.Vector3(position.x, position.y, position.z);
    if (focused) {
      const zoomDistance = this.camera.aspect < 0.85 ? 20 : 14;
      const direction = target.clone().sub(look).normalize();
      look.set(focused.x, 1.1, focused.z);
      target.copy(look).addScaledVector(direction, zoomDistance);
    }
    // Smooth both ends of each close-up, retaining the established viewing angle.
    const blend = dt > 0 ? 1 - Math.exp(-4.4 * dt) : 1;
    this.camera.position.lerp(target, blend);
    this.currentLookAt.lerp(look, blend);
    const distance = Math.hypot(position.y, position.z - FARM_CAMERA_TARGET_Z);
    if (this.scene?.fog instanceof THREE.Fog) {
      this.scene.fog.near = distance + 30;
      this.scene.fog.far = distance + 160;
    }
    const far = Math.max(260, distance + 100);
    if (this.camera.far !== far) {
      this.camera.far = far;
      this.camera.updateProjectionMatrix();
    }
    this.camera.lookAt(this.currentLookAt);
  }

  private emitHudSnapshot(): void {
    let ripeCount = 0;
    for (let i = 0; i < this.cells.length; i++) {
      if (this.cells[i].ripe) ripeCount++;
    }
    const activeEntries: HarvestLeaderboardEntry[] = this.farmers.map((f) => ({
        username: f.username,
        avatarUrl: f.avatarUrl,
        color: f.colorHex,
        score: f.score,
        roses: f.roses,
        likes: f.likes,
        speedMultiplier: Number(
          (farmSpeedMultiplier(f)).toFixed(1),
        ),
        isBot: f.isBot,
      }));
    const leaderboard = [...activeEntries, ...this.inactiveFarmers.values()]
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);

    this.callbacks.onHudUpdate({
      roseAlert: this.roseAlert,
      farmerCount: this.farmers.length,
      totalWheatHarvested: this.totalWheatHarvested,
      ripeRatioPct: Math.round((ripeCount / Math.max(1, this.cells.length)) * 100),
      totalRoses: this.totalRoses,
      totalLikes: this.totalLikes,
      elapsedSeconds: Math.floor(this.elapsed),
      leaderboard,
      flock: this.flockEvent?.snapshot(),
      chicken: this.chickenEvent.snapshot(),
      tractor: this.tractorEvent.snapshot(),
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

    this.updateFlock(dt);
    this.updateFarmers(dt);
    this.updateChicken(dt);
    this.updateTractor(dt);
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
    this.clearFlockVisuals();
    this.clearChickenVisuals();
    this.clearTractorVisuals();
    this.eggGeometry.dispose();
    this.eggMaterial.dispose();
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
