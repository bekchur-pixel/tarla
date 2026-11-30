import { COOP } from './farmLayout';
import type { ChickenRunner } from './goldenChicken';
export const FLOCK_CATCH_POINTS = 50;
export const FLOCK_ESCAPE_GRACE = 3;
export interface FlockBird { id: number; x: number; z: number; heading: number; turnIn: number; speed: number; targetX: number; targetZ: number }
export interface FlockSnapshot { active: boolean; seconds: number; remaining: number; total: number; lastCatch: string | null }
export class ChickenFlockEvent {
  active = false;
  birds: FlockBird[] = [];
  age = 0;
  nextIn = 70;
  total = 0;
  lastCatch: string | null = null;
  constructor(private random: () => number = Math.random) {}
  reset(): void { this.active = false; this.birds = []; this.age = 0; this.nextIn = 70; this.total = 0; this.lastCatch = null; }
  start(runners: ChickenRunner[]): boolean {
    if (this.active || !runners.length) return false;
    this.active = true; this.age = 0; this.lastCatch = null;
    this.total = 20 + Math.floor(this.random() * 6);
    this.birds = Array.from({ length: this.total }, (_, id) => {
      const angle = -0.65 + id / Math.max(1, this.total - 1) * 2.05 + (this.random() - 0.5) * 0.08;
      const region = id * 7 % 15;
      return { id, x: COOP.x + Math.cos(angle) * 1.3, z: COOP.z + 3.2 + Math.sin(angle) * 0.6, heading: angle,
        turnIn: 1.5 + id * 0.07, speed: 6.5 + this.random() * 2.5,
        targetX: -16 + (region % 5) * 8, targetZ: -14 + Math.floor(region / 5) * 16 };
    });
    return true;
  }
  // Assign one pursuer per bird before sharing targets, so the crowd fans out.
  targets(runners: ChickenRunner[]): Map<number, FlockBird> {
    const result = new Map<number, FlockBird>(), loads = new Map<number, number>();
    for (const runner of runners) {
      let best: FlockBird | undefined, cost = Infinity;
      for (const bird of this.birds) {
        const score = Math.hypot(bird.x - runner.x, bird.z - runner.z) + (loads.get(bird.id) ?? 0) * 80;
        if (score < cost) { best = bird; cost = score; }
      }
      if (best) { result.set(runner.id, best); loads.set(best.id, (loads.get(best.id) ?? 0) + 1); }
    }
    return result;
  }
  step(dt: number, runners: ChickenRunner[], allowStart = true): { started: boolean; finished: boolean; catches: { runner: ChickenRunner; bird: FlockBird }[] } {
    const result = { started: false, finished: false, catches: [] as { runner: ChickenRunner; bird: FlockBird }[] };
    if (!this.active) {
      if (runners.length && allowStart) this.nextIn = Math.max(0, this.nextIn - dt);
      if (this.nextIn <= 0 && allowStart) result.started = this.start(runners);
      return result;
    }
    this.age += dt;
    const positions = this.birds.map(b => ({ id: b.id, x: b.x, z: b.z }));
    for (const bird of this.birds) {
      bird.turnIn -= dt;
      if (bird.turnIn <= 0) {
        const region = bird.id * 7 % 15;
        bird.targetX = Math.max(-19.5, Math.min(19.5, -16 + (region % 5) * 8 + (this.random() - 0.5) * 10));
        bird.targetZ = Math.max(-19.5, Math.min(19.5, -14 + Math.floor(region / 5) * 16 + (this.random() - 0.5) * 12));
        bird.turnIn = 1.2 + this.random() * 1.2;
      }
      let dx = bird.targetX - bird.x, dz = bird.targetZ - bird.z;
      const targetDistance = Math.max(0.01, Math.hypot(dx, dz));
      dx /= targetDistance; dz /= targetDistance;
      if (this.age < 1.25) { dx = Math.sin(bird.heading); dz = Math.cos(bird.heading); }
      else for (const other of positions) {
        if (other.id === bird.id) continue;
        const awayX = bird.x - other.x, awayZ = bird.z - other.z;
        const distance = Math.hypot(awayX, awayZ);
        if (distance > 0.01 && distance < 3.5) {
          const force = (1 - distance / 3.5) * 2.4;
          dx += awayX / distance * force; dz += awayZ / distance * force;
        }
      }
      const nearest = runners.reduce<ChickenRunner | undefined>((best, r) => !best || Math.hypot(r.x - bird.x, r.z - bird.z) < Math.hypot(best.x - bird.x, best.z - bird.z) ? r : best, undefined);
      if (nearest && this.age > 2) {
        const distance = Math.hypot(bird.x - nearest.x, bird.z - nearest.z);
        if (distance < 4 && distance > 0.01) { dx += (bird.x - nearest.x) / distance * 1.8; dz += (bird.z - nearest.z) / distance * 1.8; }
      }
      // Outside the arena, return directly from the coop before fleeing players.
      // At the edges, turn inward instead of getting pinned against the clamp.
      if (this.age >= FLOCK_ESCAPE_GRACE) {
        if (Math.abs(bird.x) > 20 || Math.abs(bird.z) > 20) {
          dx = -bird.x; dz = -bird.z;
        } else {
          if (bird.x > 18.5) dx = -Math.max(1, Math.abs(dx));
          if (bird.x < -18.5) dx = Math.max(1, Math.abs(dx));
          if (bird.z > 18.5) dz = -Math.max(1, Math.abs(dz));
          if (bird.z < -18.5) dz = Math.max(1, Math.abs(dz));
        }
      }
      const length = Math.max(0.01, Math.hypot(dx, dz));
      const escapeBoost = this.age < 1.25 ? 2.8 : this.age < FLOCK_ESCAPE_GRACE ? 1.6 : 1;
      const speed = bird.speed * escapeBoost * (this.age >= 12 ? 0.65 : 1);
      bird.x = Math.max(-20, Math.min(20, bird.x + dx / length * speed * dt));
      bird.z = Math.max(Math.min(-20, bird.z), Math.min(20, bird.z + dz / length * speed * dt));
      bird.heading = Math.atan2(dx, dz);
      if (this.age < FLOCK_ESCAPE_GRACE) continue;
      const catcher = runners.filter(r => Math.hypot(r.x - bird.x, r.z - bird.z) < 1.65).sort((a,b) => Math.hypot(a.x - bird.x,a.z - bird.z) - Math.hypot(b.x - bird.x,b.z - bird.z))[0];
      if (catcher) { result.catches.push({ runner: catcher, bird }); this.lastCatch = catcher.username; }
    }
    const caught = new Set(result.catches.map(c => c.bird.id));
    this.birds = this.birds.filter(b => !caught.has(b.id));
    if (this.age >= 28 || !this.birds.length || !runners.length) {
      this.active = false; this.birds = []; this.nextIn = 120; result.finished = true;
    }
    return result;
  }
  snapshot(): FlockSnapshot { return { active: this.active, seconds: Math.ceil(this.active ? Math.max(0,28-this.age) : this.nextIn), remaining: this.birds.length, total: this.total, lastCatch: this.lastCatch }; }
}
