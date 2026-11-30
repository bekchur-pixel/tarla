export interface ChickenRunner {
  id: number;
  username: string;
  x: number;
  z: number;
  score: number;
}

export interface ChickenSnapshot {
  phase: 'waiting' | 'active' | 'caught' | 'escaped';
  seconds: number;
  winner: string | null;
}

export const CHICKEN_CATCH_POINTS = 1000;
export const GOLDEN_EGG_POINTS = 25;

export class GoldenChickenEvent {
  active = false;
  x = 0;
  z = 0;
  heading = 0;
  remaining = 0;
  nextIn = 45;
  age = 0;
  winner: ChickenRunner | null = null;
  crownRemaining = 0;
  eggs: { id: number; x: number; z: number; life: number }[] = [];
  private eggClock = 0;
  private nextEggId = 1;
  private resultTimer = 0;
  private escaped = false;

  start(runners: ChickenRunner[]): boolean {
    if (this.active || !runners.length) return false;
    this.active = true;
    this.remaining = 20;
    this.age = 0;
    this.x = 0;
    this.z = 0;
    this.heading = Math.random() * Math.PI * 2;
    this.eggClock = 0;
    this.eggs = [];
    this.resultTimer = 0;
    this.escaped = false;
    return true;
  }

  reset(): void {
    this.active = false;
    this.remaining = 0;
    this.nextIn = 45;
    this.age = 0;
    this.eggs = [];
    this.winner = null;
    this.crownRemaining = 0;
    this.resultTimer = 0;
    this.escaped = false;
  }

  private nearest(runners: ChickenRunner[], x: number, z: number): ChickenRunner | undefined {
    return runners.reduce<ChickenRunner | undefined>((best, runner) => {
      if (!best) return runner;
      const distance = Math.hypot(runner.x - x, runner.z - z);
      const bestDistance = Math.hypot(best.x - x, best.z - z);
      return distance < bestDistance || (distance === bestDistance && runner.score < best.score) ? runner : best;
    }, undefined);
  }

  step(dt: number, runners: ChickenRunner[], allowStart = true): {
    started: boolean;
    finished: boolean;
    caught: ChickenRunner | null;
    eggAwards: { runner: ChickenRunner; points: number }[];
  } {
    const result = { started: false, finished: false, caught: null as ChickenRunner | null, eggAwards: [] as { runner: ChickenRunner; points: number }[] };
    this.resultTimer = Math.max(0, this.resultTimer - dt);
    this.crownRemaining = Math.max(0, this.crownRemaining - dt);
    if (!this.active) {
      if (runners.length && allowStart) this.nextIn = Math.max(0, this.nextIn - dt);
      if (this.nextIn <= 0 && allowStart && this.start(runners)) result.started = true;
      return result;
    }

    this.age += dt;
    this.remaining = Math.max(0, this.remaining - dt);
    if (this.remaining <= 0 || !runners.length) {
      this.finish(null);
      result.finished = true;
      return result;
    }

    const nearest = this.nearest(runners, this.x, this.z);
    const fleeAngle = nearest ? Math.atan2(this.x - nearest.x, this.z - nearest.z) : this.heading;
    // Zigzags and a slower final stretch let unboosted farmers catch up too.
    let desired = fleeAngle + Math.sin(this.age * 3.1) * 1.05;
    if (Math.hypot(this.x, this.z) > 15) desired = Math.atan2(-this.x, -this.z);
    const turn = Math.atan2(Math.sin(desired - this.heading), Math.cos(desired - this.heading));
    this.heading += turn * Math.min(1, dt * 4);
    const speed = this.age < 5 ? 8.5 : this.age < 12 ? 6.2 : 3.6;
    this.x = Math.max(-18, Math.min(18, this.x + Math.sin(this.heading) * speed * dt));
    this.z = Math.max(-18, Math.min(18, this.z + Math.cos(this.heading) * speed * dt));

    this.eggClock += dt;
    if (this.eggClock >= 1.5) {
      this.eggClock -= 1.5;
      this.eggs.push({ id: this.nextEggId++, x: this.x, z: this.z, life: 7 });
    }
    this.eggs = this.eggs.filter(egg => {
      egg.life -= dt;
      const collector = this.nearest(runners, egg.x, egg.z);
      if (collector && Math.hypot(collector.x - egg.x, collector.z - egg.z) < 1.5) {
        result.eggAwards.push({ runner: collector, points: GOLDEN_EGG_POINTS });
        return false;
      }
      return egg.life > 0;
    });

    const catcher = this.nearest(runners, this.x, this.z);
    if (this.age >= 4 && catcher && Math.hypot(catcher.x - this.x, catcher.z - this.z) < 1.65) {
      this.finish(catcher);
      result.caught = catcher;
      result.finished = true;
    }
    return result;
  }

  private finish(winner: ChickenRunner | null): void {
    this.active = false;
    this.eggs = [];
    this.nextIn = 90;
    this.resultTimer = 6;
    this.escaped = !winner;
    if (winner) {
      this.winner = { ...winner };
      this.crownRemaining = 60;
    }
  }

  snapshot(): ChickenSnapshot {
    return {
      phase: this.active ? 'active' : this.resultTimer > 0 ? (this.escaped ? 'escaped' : 'caught') : 'waiting',
      seconds: Math.ceil(this.active ? this.remaining : this.nextIn),
      winner: this.winner?.username ?? null,
    };
  }
}
