class CartoonSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private lastPlayedAt = new Map<string, number>();
  private sfxVolume = 1.0;
  private musicDuckActive = false;
  public muted = false;

  private getTargetGain(): number {
    return this.musicDuckActive ? this.sfxVolume * 0.38 : this.sfxVolume;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.getTargetGain(), this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setMusicDucking(active: boolean): void {
    this.musicDuckActive = active;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        this.getTargetGain(),
        this.ctx.currentTime,
        0.12,
      );
    }
  }

  public setSfxVolume(volume: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        this.getTargetGain(),
        this.ctx.currentTime,
        0.06,
      );
    }
  }

  private canPlay(key: string, minGapMs: number): boolean {
    const now = performance.now();
    const prev = this.lastPlayedAt.get(key) ?? 0;
    if (now - prev < minGapMs) return false;
    this.lastPlayedAt.set(key, now);
    return true;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainLevel = 0.12,
    delay = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainLevel, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playHit(): void {
    if (!this.canPlay('hit', 45)) return;
    const jitter = 0.92 + Math.random() * 0.16;
    this.tone(250 * jitter, 95 * jitter, 0.08, 'triangle', 0.1);
  }

  public playBlasterShot(): void {
    if (!this.canPlay('shot', 90)) return;
    const jitter = 0.94 + Math.random() * 0.12;
    this.tone(760 * jitter, 270 * jitter, 0.07, 'sine', 0.045);
  }

  public playDash(): void {
    if (!this.canPlay('dash', 180)) return;
    this.tone(260, 680, 0.14, 'triangle', 0.09);
  }

  public playTrollDeath(): void {
    if (!this.canPlay('troll_death', 65)) return;
    // Comic rubbery boing + bubble pop
    const jitter = 0.9 + Math.random() * 0.22;
    this.tone(520 * jitter, 130 * jitter, 0.12, 'sine', 0.11);
    this.tone(620 * jitter, 1120 * jitter, 0.07, 'triangle', 0.08, 0.055);
  }

  public playRobotDeath(): void {
    if (!this.canPlay('robot_death', 120)) return;
    // Funny metallic robot power-down + clunk
    this.tone(440, 75, 0.28, 'sawtooth', 0.11);
    this.tone(240, 62, 0.22, 'square', 0.07, 0.08);
    this.tone(160, 90, 0.1, 'triangle', 0.1, 0.24);
  }

  public playBossDeath(): void {
    if (!this.canPlay('boss_death', 250)) return;
    this.tone(180, 55, 0.36, 'sawtooth', 0.14);
    this.tone(523, 784, 0.14, 'triangle', 0.11, 0.12);
    this.tone(784, 1046, 0.22, 'sine', 0.11, 0.24);
  }

  public playBonk(): void {
    if (!this.canPlay('bonk', 80)) return;
    this.tone(380, 120, 0.15, 'square', 0.1);
    this.tone(180, 75, 0.18, 'sawtooth', 0.08, 0.03);
  }

  public playCoin(): void {
    if (!this.canPlay('coin', 50)) return;
    const jitter = 0.96 + Math.random() * 0.1;
    this.tone(940 * jitter, 1420 * jitter, 0.08, 'sine', 0.095);
    this.tone(1420 * jitter, 1960 * jitter, 0.11, 'sine', 0.08, 0.055);
  }

  public playHeal(): void {
    if (!this.canPlay('heal', 120)) return;
    this.tone(360, 540, 0.12, 'sine', 0.1);
    this.tone(540, 820, 0.16, 'sine', 0.1, 0.09);
  }

  public playLevelUp(): void {
    if (!this.canPlay('level_up', 220)) return;
    this.tone(523, 659, 0.1, 'triangle', 0.09, 0);
    this.tone(659, 784, 0.1, 'triangle', 0.09, 0.08);
    this.tone(784, 1046, 0.16, 'sine', 0.1, 0.16);
  }

  public playVictory(): void {
    if (!this.canPlay('victory', 400)) return;
    this.tone(523, 523, 0.11, 'triangle', 0.11, 0);
    this.tone(659, 659, 0.11, 'triangle', 0.11, 0.1);
    this.tone(784, 784, 0.11, 'triangle', 0.11, 0.2);
    this.tone(1046, 1318, 0.34, 'sine', 0.13, 0.31);
  }

  public playShield(): void {
    if (!this.canPlay('shield', 120)) return;
    this.tone(280, 620, 0.22, 'triangle', 0.11);
    this.tone(420, 920, 0.24, 'sine', 0.08, 0.06);
  }

  public playFreeze(): void {
    if (!this.canPlay('freeze', 120)) return;
    this.tone(1400, 980, 0.14, 'sine', 0.09);
    this.tone(1760, 1220, 0.2, 'triangle', 0.08, 0.07);
  }

  public playSlip(): void {
    if (!this.canPlay('slip', 120)) return;
    this.tone(400, 1150, 0.14, 'sine', 0.1);
    this.tone(1150, 320, 0.22, 'sine', 0.1, 0.12);
  }

  public playBossSpawn(): void {
    if (!this.canPlay('boss_spawn', 180)) return;
    this.tone(110, 68, 0.45, 'sawtooth', 0.14);
    this.tone(146, 82, 0.45, 'square', 0.09, 0.06);
  }

  public playPlayerHurt(): void {
    if (!this.canPlay('hurt', 110)) return;
    // Cartoon "ouch-bonk!" wobble
    const jitter = 0.94 + Math.random() * 0.12;
    this.tone(340 * jitter, 115 * jitter, 0.15, 'sawtooth', 0.11);
    this.tone(220 * jitter, 145 * jitter, 0.12, 'triangle', 0.09, 0.045);
  }

  public playDiscoDance(): void {
    if (!this.canPlay('disco', 200)) return;
    const notes = [523, 659, 784, 659, 880, 1046];
    notes.forEach((n, idx) => {
      this.tone(n, n * 1.04, 0.1, 'triangle', 0.08, idx * 0.08);
    });
  }

  public playSlipperThrow(): void {
    if (!this.canPlay('slipper', 80)) return;
    this.tone(680, 260, 0.2, 'sine', 0.09);
  }

  public playGameOver(): void {
    if (!this.canPlay('game_over', 400)) return;
    this.tone(392, 370, 0.22, 'sawtooth', 0.11, 0);
    this.tone(349, 330, 0.22, 'sawtooth', 0.11, 0.24);
    this.tone(311, 293, 0.22, 'sawtooth', 0.11, 0.48);
    this.tone(261, 140, 0.55, 'sawtooth', 0.13, 0.72);
  }

  public playWheatSnip(): void {
    if (!this.canPlay('wheat_snip', 280)) return;
    const jitter = 0.92 + Math.random() * 0.16;
    this.tone(980 * jitter, 420 * jitter, 0.045, 'triangle', 0.022);
  }

  public playChickenCluck(): void {
    if (!this.canPlay('chicken_cluck', 400)) return;
    this.tone(650, 320, 0.065, 'triangle', 0.08);
    this.tone(780, 390, 0.07, 'triangle', 0.08, 0.09);
    this.tone(900, 260, 0.15, 'sine', 0.07, 0.2);
  }

  public playTractorHorn(): void {
    if (!this.canPlay('tractor_horn', 500)) return;
    this.tone(180, 145, 0.2, 'sawtooth', 0.045);
    this.tone(240, 190, 0.28, 'triangle', 0.055, 0.12);
  }

  public playTractorCrash(): void {
    if (!this.canPlay('tractor_crash', 500)) return;
    this.tone(130, 35, 0.4, 'sawtooth', 0.07);
    this.tone(420, 90, 0.2, 'triangle', 0.06, 0.08);
  }

  public playRoseBoost(): void {
    if (!this.canPlay('rose_boost', 220)) return;
    this.tone(587, 880, 0.09, 'triangle', 0.065, 0);
    this.tone(880, 1280, 0.12, 'sine', 0.075, 0.06);
  }
}

export const soundEngine = new CartoonSoundEngine();
