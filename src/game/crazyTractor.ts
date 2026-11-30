import type { ChickenRunner } from './goldenChicken';

export const TRACTOR_HIT_PENALTY = 100;
interface TractorRunner extends ChickenRunner { airborne?: boolean }
export interface TractorSnapshot {
  phase: 'waiting' | 'active' | 'finished';
  seconds: number;
  lastHit: string | null;
}

export class CrazyTractorEvent {
  active = false;
  x = -24;
  z = 0;
  heading = Math.PI / 2;
  age = 0;
  remaining = 0;
  nextIn = 90;
  lastHit: string | null = null;
  private hitPlayers = new Set<number>();
  private resultTimer = 0;
  private route = -1;
  private angle = 0;
  private amplitude = 12;
  private frequency = 0.85;
  private phase = 0;

  constructor(private random: () => number = Math.random) {}

  private positionAt(age: number): { x: number; z: number } {
    const forward = -24 + Math.min(1, age / 15) * 48;
    const sideways = Math.sin(age * this.frequency + this.phase) * this.amplitude;
    return {
      x: forward * Math.cos(this.angle) - sideways * Math.sin(this.angle),
      z: forward * Math.sin(this.angle) + sideways * Math.cos(this.angle),
    };
  }

  start(runners: ChickenRunner[]): boolean {
    if (this.active || !runners.length) return false;
    this.active = true;
    this.age = 0;
    this.remaining = 15;
    let route = Math.floor(this.random() * 4);
    if (route === this.route) route = (route + 1 + Math.floor(this.random() * 3)) % 4;
    this.route = route;
    this.angle = route * Math.PI / 2;
    this.amplitude = 12 - this.random() * 4;
    this.frequency = 0.85 + this.random() * 0.35;
    this.phase = this.random() * Math.PI * 2;
    const start = this.positionAt(0);
    this.x = start.x;
    this.z = start.z;
    const ahead = this.positionAt(0.01);
    this.heading = Math.atan2(ahead.x - this.x, ahead.z - this.z);
    this.lastHit = null;
    this.hitPlayers.clear();
    this.resultTimer = 0;
    return true;
  }

  reset(): void {
    this.active = false;
    this.remaining = 0;
    this.nextIn = 90;
    this.lastHit = null;
    this.resultTimer = 0;
    this.hitPlayers.clear();
  }

  step(dt: number, runners: TractorRunner[], allowStart = true): {
    started: boolean; finished: boolean; hits: ChickenRunner[];
  } {
    const result = { started: false, finished: false, hits: [] as ChickenRunner[] };
    this.resultTimer = Math.max(0, this.resultTimer - dt);
    if (!this.active) {
      if (runners.length && allowStart) this.nextIn = Math.max(0, this.nextIn - dt);
      if (this.nextIn <= 0 && allowStart) result.started = this.start(runners);
      return result;
    }

    const previousX = this.x;
    const previousZ = this.z;
    this.age += dt;
    this.remaining = Math.max(0, 15 - this.age);
    const position = this.positionAt(this.age);
    this.x = position.x;
    this.z = position.z;
    this.heading = Math.atan2(this.x - previousX, this.z - previousZ);

    for (const runner of runners) {
      if (runner.airborne || this.hitPlayers.has(runner.id)) continue;
      if (Math.hypot(runner.x - this.x, runner.z - this.z) < 2.5) {
        this.hitPlayers.add(runner.id);
        this.lastHit = runner.username;
        result.hits.push(runner);
      }
    }
    if (this.remaining <= 0 || !runners.length) {
      this.active = false;
      this.nextIn = 90;
      this.resultTimer = 5;
      result.finished = true;
    }
    return result;
  }

  snapshot(): TractorSnapshot {
    return {
      phase: this.active ? 'active' : this.resultTimer > 0 ? 'finished' : 'waiting',
      seconds: Math.ceil(this.active ? this.remaining : this.nextIn),
      lastHit: this.lastHit,
    };
  }
}
