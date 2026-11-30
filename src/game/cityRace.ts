import { CITY_NAMES, normalizePlace, parseCity } from './cities';
import type { StreamEventPayload } from '../types/game';

export interface CityPlayer {
  key: string; username: string; city: number; district: string;
  score: number; boost: number; boostTimer: number; lastActive: number;
}
export interface CityStanding { code: number; name: string; score: number; players: number }
export interface CityRaceSnapshot {
  round: number; seconds: number; phase: 'playing' | 'result'; players: number;
  cities: CityStanding[]; daily: CityStanding[];
  districts: { name: string; score: number }[];
  contributors: { username: string; city: number; score: number }[];
  leader: number | null; winner: string | null; notice: string;
}

export class CityRace {
  players = new Map<string, CityPlayer>();
  daily = new Map<number, number>();
  round = 1;
  remaining = 600;
  elapsed = 0;
  resultTimer = 0;
  winner: string | null = null;
  notice = 'Plakanı veya şehrini yaz, memleketine katıl!';
  private previousLeader: number | null = null;

  handle(event: StreamEventPayload): boolean {
    if (this.resultTimer > 0) return false;
    const key = normalizePlace(event.username);
    if (!key) return false;
    const existing = this.players.get(key);
    if (event.action === 'like_wave') {
      if (!existing) return false;
      existing.lastActive = this.elapsed;
      existing.boost = Math.min(3, existing.boost + Math.max(1, Math.min(100, event.amount ?? 1)) * 0.05);
      existing.boostTimer = 10;
      this.notice = `@${existing.username}, ${CITY_NAMES[existing.city - 1]} için hızlandı!`;
      return true;
    }
    if (event.action !== 'chat_command' && event.action !== 'chat_heavy') return false;
    const text = event.detail ?? event.label;
    const selection = parseCity(text);
    if (selection) {
      if (existing) {
        existing.lastActive = this.elapsed;
        if (existing.city !== selection.code) {
          this.notice = `@${existing.username}, bu tur ${CITY_NAMES[existing.city - 1]} takımındasın. Yeni turda değiştirebilirsin.`;
          return true;
        }
        if (selection.district) existing.district = selection.district;
        this.notice = `@${existing.username} · ${CITY_NAMES[existing.city - 1]}${existing.district ? ' / ' + existing.district : ''}`;
        return true;
      }
      this.players.set(key, { key, username: event.username.trim(), city: selection.code, district: selection.district ?? '', score: 0, boost: 1, boostTimer: 0, lastActive: this.elapsed });
      this.notice = `@${event.username}, ${CITY_NAMES[selection.code - 1]} takımına katıldı!`;
      return true;
    }
    if (existing) {
      existing.lastActive = this.elapsed;
      const district = text.match(/^il[cç]e\s+(.{2,32})$/iu)?.[1];
      if (district && /^[\p{L} ]+$/u.test(district)) existing.district = district.trim();
      return Boolean(district);
    }
    return false;
  }

  step(dt: number): void {
    if (this.resultTimer > 0) {
      this.resultTimer = Math.max(0, this.resultTimer - dt);
      if (this.resultTimer === 0) {
        this.round++;
        this.remaining = 600;
        this.players.clear();
        this.previousLeader = null;
        this.notice = 'Yeni tur! Plakanı yeniden yaz, memleketine katıl!';
      }
      return;
    }
    if (!this.players.size) return;
    const delta = Math.max(0, Math.min(dt, this.remaining));
    this.remaining -= delta;
    this.elapsed += delta;
    for (const player of this.players.values()) {
      const boostedTime = Math.min(delta, player.boostTimer);
      const gain = boostedTime * player.boost + (delta - boostedTime);
      player.score += gain;
      this.daily.set(player.city, (this.daily.get(player.city) ?? 0) + gain);
      player.boostTimer = Math.max(0, player.boostTimer - delta);
      if (!player.boostTimer) player.boost = 1;
    }
    const standings = this.standings();
    const leader = standings[0]?.code ?? null;
    if (leader !== this.previousLeader && leader !== null) {
      if (this.previousLeader !== null) this.notice = `${CITY_NAMES[leader - 1]}, ${CITY_NAMES[this.previousLeader - 1]} takımını geçti!`;
      this.previousLeader = leader;
    }
    if (this.remaining <= 0) {
      this.resultTimer = 8;
      this.winner = standings[0]?.name ?? null;
      this.notice = `${this.winner ?? 'Memleket'} turu kazandı! Yeni tur 8 saniye sonra.`;
    }
  }

  standings(): CityStanding[] {
    const cities = new Map<number, CityStanding>();
    for (const player of this.players.values()) {
      const entry = cities.get(player.city) ?? { code: player.city, name: CITY_NAMES[player.city - 1], score: 0, players: 0 };
      entry.score += player.score;
      entry.players++;
      cities.set(player.city, entry);
    }
    return [...cities.values()].sort((a, b) => b.score - a.score || a.code - b.code);
  }

  snapshot(): CityRaceSnapshot {
    const cities = this.standings();
    const leader = cities[0]?.code ?? null;
    const districts = new Map<string, { name: string; score: number }>();
    for (const player of this.players.values()) {
      if (player.city !== leader || !player.district) continue;
      const key = normalizePlace(player.district);
      const entry = districts.get(key) ?? { name: player.district, score: 0 };
      entry.score += player.score;
      districts.set(key, entry);
    }
    return {
      round: this.round, seconds: Math.ceil(this.resultTimer || this.remaining), phase: this.resultTimer > 0 ? 'result' : 'playing', players: this.players.size,
      cities, leader, winner: this.winner, notice: this.notice,
      daily: [...this.daily].map(([code, score]) => ({ code, score, name: CITY_NAMES[code - 1], players: 0 })).sort((a, b) => b.score - a.score),
      districts: [...districts.values()].sort((a, b) => b.score - a.score).slice(0, 5),
      contributors: [...this.players.values()].sort((a, b) => b.score - a.score).slice(0, 3).map(p => ({ username: p.username, city: p.city, score: p.score })),
    };
  }
}
