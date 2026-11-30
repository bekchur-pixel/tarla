import * as THREE from 'three';
import { CityRace, type CityRaceSnapshot } from './cityRace';
import { cityColor, plate } from './cities';
import { createPixelFarmerModel, buildFarmerBadgeTexture, createPixelTreeModel, type FarmerRig } from './harvestModels';
import { disposeChickenObject } from './chickenModels';
import { soundEngine } from './soundEngine';
import type { GameSettings, StreamEventPayload, TikTokConnectionStatus } from '../types/game';

interface CityTower { root: THREE.Group; tower: THREE.Mesh; label: THREE.Sprite; crown: THREE.Group; text: string }
interface CityWalker { rig: FarmerRig; city: number; phase: number; radius: number }

const VISIBLE_PLAYERS_PER_CITY = 10;

export class CityEngine {
  public race = new CityRace();
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(48, 1, 0.1, 200);
  private renderer!: THREE.WebGLRenderer;
  private towers = new Map<number, CityTower>();
  private walkers = new Map<string, CityWalker>();
  private frame = 0;
  private lastTime = 0;
  private hudTimer = 0;
  private storageTimer = 0;
  private disposed = false;
  private settings: Partial<GameSettings> = {};
  private dateKey = '';
  private previousPhase = 'playing';

  constructor(private container: HTMLElement, private callbacks: { onHudUpdate: (hud: CityRaceSnapshot) => void; onWebGlError: (message: string) => void }) {
    try {
      this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.scene.background = new THREE.Color(0x071c2b);
      this.scene.fog = new THREE.Fog(0x071c2b, 85, 160);
      this.scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x155e75, 2.5));
      const light = new THREE.DirectionalLight(0xfff7ed, 2.5);
      light.position.set(10, 30, 20);
      this.scene.add(light);
      const ground = new THREE.Mesh(new THREE.CylinderGeometry(31, 33, 1.2, 64), new THREE.MeshStandardMaterial({ color: 0x123948, roughness: 1 }));
      ground.position.y = -0.7;
      this.scene.add(ground);
      const border = new THREE.Mesh(new THREE.TorusGeometry(30.5, 0.12, 6, 96), new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
      border.rotation.x = Math.PI / 2;
      this.scene.add(border);
      for (let i = 0; i < 14; i++) {
        const tree = createPixelTreeModel();
        const a = i / 14 * Math.PI * 2;
        tree.position.set(Math.cos(a) * 28, 0, Math.sin(a) * 28);
        tree.scale.setScalar(0.8);
        this.scene.add(tree);
      }
      this.container.appendChild(this.renderer.domElement);
      this.restoreDaily();
      window.addEventListener('resize', this.resize);
      this.container.addEventListener('pointerdown', this.unlock);
      this.resize();
      this.callbacks.onHudUpdate(this.race.snapshot());
      this.frame = requestAnimationFrame(this.tick);
    } catch (error) {
      this.callbacks.onWebGlError(error instanceof Error ? error.message : 'Memleket sahnesi açılamadı.');
    }
  }

  private unlock = () => soundEngine.unlock();
  public resize = (): void => {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    const narrow = this.camera.aspect < 0.85;
    this.camera.position.set(0, narrow ? 53 : 35, narrow ? 43 : 33);
    this.camera.lookAt(0, 0, narrow ? -8 : -2);
    this.camera.updateProjectionMatrix();
    this.renderer?.setSize(width, height);
  };
  public updateSettings(settings: Partial<GameSettings>): void {
    this.settings = { ...this.settings, ...settings };
    soundEngine.muted = Boolean(this.settings.muted);
    soundEngine.setSfxVolume((this.settings.sfxVolume ?? 60) / 100);
    this.scene.background = new THREE.Color(this.settings.greenScreen ? 0x00ff00 : 0x071c2b);
  }
  public setLiveStatus(_status: TikTokConnectionStatus): void { /* Selection requires a city comment. */ }
  public handleStreamEvent(event: StreamEventPayload): void {
    if (this.race.handle(event)) {
      this.syncVisuals();
      this.callbacks.onHudUpdate(this.race.snapshot());
    }
  }
  public resetGame(): void {
    const daily = this.race.daily;
    this.race = new CityRace();
    this.race.daily = daily;
    this.syncVisuals();
    this.callbacks.onHudUpdate(this.race.snapshot());
  }

  private restoreDaily(): void {
    const key = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul' }).format(new Date());
    if (key === this.dateKey) return;
    this.dateKey = key;
    this.race.daily.clear();
    try {
      const scores = JSON.parse(localStorage.getItem('memleket-daily-' + key) || '{}');
      for (const [code, score] of Object.entries(scores)) {
        if (Number(code) >= 1 && Number(code) <= 81 && Number.isInteger(Number(code)) && typeof score === 'number' && Number.isFinite(score) && score >= 0) this.race.daily.set(Number(code), score);
      }
    } catch { /* A blocked or corrupted local store never stops the game. */ }
  }
  private saveDaily(): void {
    try { localStorage.setItem('memleket-daily-' + this.dateKey, JSON.stringify(Object.fromEntries(this.race.daily))); } catch { /* Optional storage. */ }
  }
  private labelTexture(text: string, color: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 768; canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#071c2b'; ctx.fillRect(0, 0, 768, 256);
    ctx.strokeStyle = color; ctx.lineWidth = 12; ctx.strokeRect(6, 6, 756, 244);
    const [name, score] = text.split('\n');
    ctx.textAlign = 'center'; ctx.fillStyle = color; ctx.font = 'bold 78px sans-serif';
    ctx.fillText(name, 384, 100, 720);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 80px sans-serif'; ctx.fillText(score || '0', 384, 215);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }
  private createTower(code: number): CityTower {
    const root = new THREE.Group();
    const color = cityColor(code);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.4, 0.4, 24), new THREE.MeshStandardMaterial({ color, roughness: 0.6 }));
    root.add(pad);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1, 2.7), new THREE.MeshStandardMaterial({ color, metalness: 0.25, roughness: 0.5 }));
    root.add(tower);
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: false, depthTest: false }));
    label.scale.set(9, 3, 1);
    root.add(label);
    const crown = new THREE.Group();
    const gold = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.6, roughness: 0.3 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.18, 6, 16), gold);
    ring.rotation.x = Math.PI / 2;
    crown.add(ring);
    for (let i = 0; i < 5; i++) {
      const point = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.9, 4), gold);
      const a = i / 5 * Math.PI * 2;
      point.position.set(Math.cos(a) * 1.3, 0.4, Math.sin(a) * 1.3);
      crown.add(point);
    }
    root.add(crown);
    this.scene.add(root);
    return { root, tower, label, crown, text: '' };
  }
  private syncVisuals(): void {
    const standings = this.race.standings().slice(0, 6);
    const visible = new Set(standings.map(city => city.code));
    for (const [code, tower] of this.towers) {
      if (visible.has(code)) continue;
      tower.label.material.map?.dispose();
      disposeChickenObject(tower.root);
      tower.label.material.dispose();
      this.towers.delete(code);
    }
    const visiblePlayers = new Set<string>();
    standings.forEach((city, rank) => {
      let tower = this.towers.get(city.code);
      if (!tower) { tower = this.createTower(city.code); this.towers.set(city.code, tower); }
      tower.root.position.set((rank % 3 - 1) * 11.5, 0, -12 + Math.floor(rank / 3) * 12);
      const height = Math.min(12, 0.6 + Math.sqrt(city.score) * 0.32);
      tower.tower.scale.y = height;
      tower.tower.position.y = height / 2 + 0.2;
      tower.label.position.set(0, height + 2.1, 0);
      tower.crown.visible = rank === 0;
      tower.crown.position.y = height + 7;
      const text = `${plate(city.code)} ${city.name.toLocaleUpperCase('tr-TR')}\n${Math.floor(city.score).toLocaleString('tr-TR')}`;
      if (text !== tower.text) {
        tower.label.material.map?.dispose();
        tower.label.material.map = this.labelTexture(text, cityColor(city.code));
        tower.label.material.needsUpdate = true;
        tower.text = text;
      }
      [...this.race.players.values()].filter(player => player.city === city.code).slice(0, VISIBLE_PLAYERS_PER_CITY).forEach((player, index) => {
        visiblePlayers.add(player.key);
        let walker = this.walkers.get(player.key);
        if (!walker) {
          const rig = createPixelFarmerModel(new THREE.Color(cityColor(city.code)).getHex());
          rig.sickleGroup.visible = false;
          rig.root.scale.setScalar(1.1);
          rig.badgeSprite.material.map?.dispose();
          rig.badgeSprite.material.map = buildFarmerBadgeTexture(`${plate(city.code)} · ${player.username}`, cityColor(city.code), 0, null);
          rig.badgeSprite.material.needsUpdate = true;
          this.scene.add(rig.root);
          walker = { rig, city: city.code, phase: (index % 5) * Math.PI * 2 / 5 + Math.floor(index / 5) * 0.35, radius: 3.4 + Math.floor(index / 5) * 1.3 };
          this.walkers.set(player.key, walker);
        }
      });
    });
    for (const [key, walker] of this.walkers) {
      if (visiblePlayers.has(key)) continue;
      walker.rig.badgeSprite.material.map?.dispose();
      walker.rig.badgeSprite.material.dispose();
      disposeChickenObject(walker.rig.root);
      this.walkers.delete(key);
    }
  }
  private tick = (time: number): void => {
    if (this.disposed) return;
    const dt = this.lastTime ? Math.min(0.1, (time - this.lastTime) / 1000) : 0;
    this.lastTime = time;
    this.race.step(dt);
    this.hudTimer += dt;
    this.storageTimer += dt;
    if (this.hudTimer >= 0.5) {
      this.hudTimer = 0;
      this.syncVisuals();
      this.callbacks.onHudUpdate(this.race.snapshot());
      const phase = this.race.resultTimer > 0 ? 'result' : 'playing';
      if (phase === 'result' && this.previousPhase !== phase) soundEngine.playVictory();
      this.previousPhase = phase;
    }
    if (this.storageTimer >= 3) { this.storageTimer = 0; this.restoreDaily(); this.saveDaily(); }
    for (const [key, walker] of this.walkers) {
      const player = this.race.players.get(key);
      const tower = this.towers.get(walker.city);
      if (!player || !tower) continue;
      const moving = !this.race.resultTimer;
      if (moving) walker.phase += dt * player.boost * 0.65;
      const angle = walker.phase;
      walker.rig.root.position.set(tower.root.position.x + Math.cos(angle) * walker.radius, 0.2, tower.root.position.z + Math.sin(angle) * walker.radius);
      walker.rig.root.rotation.y = -angle;
      const swing = moving ? Math.sin(time * 0.008 * player.boost) * 0.5 : 0;
      walker.rig.leftLeg.rotation.x = swing;
      walker.rig.rightLeg.rotation.x = -swing;
      walker.rig.rightArm.rotation.x = -0.7 + swing;
      walker.rig.boostRing.visible = player.boost > 1;
    }
    for (const tower of this.towers.values()) tower.crown.rotation.y += dt * 0.6;
    this.renderer.render(this.scene, this.camera);
    this.frame = requestAnimationFrame(this.tick);
  };
  public dispose(): void {
    this.disposed = true;
    this.saveDaily();
    cancelAnimationFrame(this.frame);
    window.removeEventListener('resize', this.resize);
    this.container.removeEventListener('pointerdown', this.unlock);
    this.scene.traverse(object => {
      if (object instanceof THREE.Sprite) { object.material.map?.dispose(); object.material.dispose(); }
    });
    disposeChickenObject(this.scene);
    this.renderer?.domElement.remove();
    this.renderer?.dispose();
  }
}
