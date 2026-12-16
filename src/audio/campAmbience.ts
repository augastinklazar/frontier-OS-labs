export interface CampAmbienceLevels {
  fireCrackle: number;
  forestWind: number;
  nightCrickets: number;
  distantGuitar: number;
}

/**
 * Procedural Web Audio Campfire Ambience Mixer.
 * Synthesizes 4 continuous, organic frontier layers with zero external audio files:
 *  - Fire Crackle (lowpass hearth rumble + stochastic crackling sparks)
 *  - Forest Wind (slow LFO-swept bandpass pine & Spanish moss rustle)
 *  - Night Crickets (gentle harmonic stridulation chirps)
 *  - Distant Guitar (warm sparse acoustic cowboy arpeggios in D Dorian)
 */
class CampAmbienceMixer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private fireGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private cricketGain: GainNode | null = null;
  private guitarGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private running = false;
  private muted = false;
  private masterVolume = 0.65;
  private levels: CampAmbienceLevels = {
    fireCrackle: 0.45,
    forestWind: 0.35,
    nightCrickets: 0.2,
    distantGuitar: 0.25,
  };

  private crackleTimer: number | null = null;
  private cricketTimer: number | null = null;
  private guitarTimer: number | null = null;
  private liveEnergy = 0;

  // D Dorian / Frontier campfire notes (Hz): D3, F3, G3, A3, C4, D4, E4, A4
  private readonly guitarNotes = [146.83, 174.61, 196.0, 220.0, 261.63, 293.66, 329.63, 440.0];
  private guitarStep = 0;

  public getLevels(): CampAmbienceLevels {
    return { ...this.levels };
  }

  public isRunning(): boolean {
    return this.running;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncGains();
  }

  public setMasterVolume(vol: number): void {
    this.masterVolume = Math.max(0, Math.min(1, Number.isFinite(vol) ? vol : 0.65));
    this.syncGains();
  }

  public setChannel(channel: keyof CampAmbienceLevels, value: number): void {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
    this.levels = { ...this.levels, [channel]: clamped };
    if (clamped > 0.01 && !this.running) {
      this.start();
    } else {
      this.syncGains();
    }
  }

  public applyPreset(preset: CampAmbienceLevels): void {
    this.levels = { ...preset };
    if (!this.running) {
      this.start();
    } else {
      this.syncGains();
    }
  }

  public start(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return;
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.running && this.ctx) {
      this.buildGraph(this.ctx);
      this.running = true;
      this.startSchedulers();
    }
    this.syncGains();
  }

  public stop(): void {
    if (this.crackleTimer !== null) window.clearInterval(this.crackleTimer);
    if (this.cricketTimer !== null) window.clearInterval(this.cricketTimer);
    if (this.guitarTimer !== null) window.clearInterval(this.guitarTimer);
    this.crackleTimer = null;
    this.cricketTimer = null;
    this.guitarTimer = null;
    this.running = false;
    this.liveEnergy = 0;

    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
  }

  private buildGraph(ctx: AudioContext): void {
    // 3-second warm pink-ish noise buffer shared by hearth rumble & forest wind
    const length = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.08) * 1.6));
    }
    this.noiseBuffer = buffer;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0;
    this.masterGain.connect(ctx.destination);

    // 1. Fire Crackle base hearth bed
    this.fireGain = ctx.createGain();
    this.fireGain.connect(this.masterGain);
    const hearthSrc = ctx.createBufferSource();
    hearthSrc.buffer = buffer;
    hearthSrc.loop = true;
    const hearthFilter = ctx.createBiquadFilter();
    hearthFilter.type = 'lowpass';
    hearthFilter.frequency.value = 180;
    const hearthBedGain = ctx.createGain();
    hearthBedGain.gain.value = 0.36;
    hearthSrc.connect(hearthFilter).connect(hearthBedGain).connect(this.fireGain);
    hearthSrc.start();

    // 2. Forest Wind slow-LFO bandpass bed
    this.windGain = ctx.createGain();
    this.windGain.connect(this.masterGain);
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = buffer;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 440;
    windFilter.Q.value = 1.9;
    const windLfo = ctx.createOscillator();
    windLfo.type = 'sine';
    windLfo.frequency.value = 0.14;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 210;
    windLfo.connect(windLfoGain).connect(windFilter.frequency);
    windLfo.start();
    const windBedGain = ctx.createGain();
    windBedGain.gain.value = 0.22;
    windSrc.connect(windFilter).connect(windBedGain).connect(this.windGain);
    windSrc.start();

    // 3. Night Crickets channel bus
    this.cricketGain = ctx.createGain();
    this.cricketGain.connect(this.masterGain);

    // 4. Distant Guitar channel bus
    this.guitarGain = ctx.createGain();
    this.guitarGain.connect(this.masterGain);
  }

  private syncGains(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const effectiveMaster = this.running && !this.muted ? this.masterVolume * 0.55 : 0;
    this.masterGain.gain.setTargetAtTime(effectiveMaster, now, 0.08);
    this.fireGain?.gain.setTargetAtTime(this.levels.fireCrackle, now, 0.08);
    this.windGain?.gain.setTargetAtTime(this.levels.forestWind, now, 0.08);
    this.cricketGain?.gain.setTargetAtTime(this.levels.nightCrickets, now, 0.08);
    this.guitarGain?.gain.setTargetAtTime(this.levels.distantGuitar, now, 0.08);
  }

  private startSchedulers(): void {
    // Stochastic wood crackles (every 220ms chance)
    this.crackleTimer = window.setInterval(() => {
      if (!this.ctx || !this.fireGain || !this.noiseBuffer || this.muted || this.levels.fireCrackle < 0.03) return;
      if (Math.random() > 0.58) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const offset = Math.random() * 2.5;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 2200 + Math.random() * 2600;
      hp.Q.value = 2.4;
      const g = this.ctx.createGain();
      const peak = 0.14 + Math.random() * 0.18;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.003);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.025 + Math.random() * 0.02);
      src.connect(hp).connect(g).connect(this.fireGain);
      src.start(now, offset, 0.055);
      this.liveEnergy = Math.min(1, this.liveEnergy + 0.22 * this.levels.fireCrackle);
    }, 210);

    // Night crickets rhythmic pulse (every 900ms)
    this.cricketTimer = window.setInterval(() => {
      if (!this.ctx || !this.cricketGain || this.muted || this.levels.nightCrickets < 0.03) return;
      if (Math.random() > 0.65) return;
      const now = this.ctx.currentTime;
      const baseFreq = 4150 + Math.random() * 280;
      for (let pulse = 0; pulse < 3; pulse++) {
        const start = now + pulse * 0.065;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq, start);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0005, start);
        g.gain.linearRampToValueAtTime(0.032, start + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0005, start + 0.048);
        osc.connect(g).connect(this.cricketGain);
        osc.start(start);
        osc.stop(start + 0.055);
      }
    }, 920);

    // Distant frontier acoustic guitar pluck (every 1.65s)
    this.guitarTimer = window.setInterval(() => {
      if (!this.ctx || !this.guitarGain || this.muted || this.levels.distantGuitar < 0.03) return;
      if (Math.random() > 0.68) return;
      const now = this.ctx.currentTime;
      const pattern = [0, 3, 5, 4, 2, 3, 1, 0, 5, 6, 3, 2];
      const noteIdx = pattern[this.guitarStep % pattern.length];
      this.guitarStep += 1;
      const freq = this.guitarNotes[noteIdx];

      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      const overtone = this.ctx.createOscillator();
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, now);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1600, now);
      lp.frequency.exponentialRampToValueAtTime(340, now + 1.35);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0008, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 1.6);

      const og = this.ctx.createGain();
      og.gain.value = 0.25;

      osc.connect(lp);
      overtone.connect(og).connect(lp);
      lp.connect(g).connect(this.guitarGain);

      osc.start(now);
      overtone.start(now);
      osc.stop(now + 1.65);
      overtone.stop(now + 1.65);

      this.liveEnergy = Math.min(1, this.liveEnergy + 0.16 * this.levels.distantGuitar);
    }, 1650);
  }

  /**
   * Returns smoothly decaying 0..1 audio energy to drive subtle campfire lantern flicker.
   */
  public sampleEnergy(): number {
    this.liveEnergy *= 0.92;
    if (!this.running || this.muted) return 0;
    const base =
      this.levels.fireCrackle * 0.35 +
      this.levels.distantGuitar * 0.2 +
      this.levels.forestWind * 0.1;
    return Math.min(1, base + this.liveEnergy);
  }
}

export const campAmbience = new CampAmbienceMixer();
