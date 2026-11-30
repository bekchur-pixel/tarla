import { SIMULATED_NAMES } from './simulatedNames';

export class SimulatedAudience {
  private players: string[] = [];
  constructor(private random: () => number = Math.random) {}
  remember(name: string): void {
    if (name && !this.players.includes(name)) this.players.push(name);
  }
  next(): string {
    const newcomers = SIMULATED_NAMES.filter(name => !this.players.includes(name));
    // Returning viewers keep the same identity, score and speed boosts.
    const returning = this.players.length > 0 && (!newcomers.length || this.random() < 0.4);
    const candidates = returning ? this.players : newcomers;
    const name = candidates[Math.floor(this.random() * candidates.length)];
    this.remember(name);
    return name;
  }
}
