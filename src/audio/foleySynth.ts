export type FoleySoundName =
  | 'wheelOpen'
  | 'wheelTick'
  | 'wheelSelect'
  | 'pageTurn'
  | 'deadEyeIn'
  | 'deadEyeOut'
  | 'bountyComplete'
  | 'stationHover'
  | 'waxSeal';

/**
 * Procedural Web Audio Foley Engine for FrontierOS.
 * Synthesizes pitch-randomized (±4%) RDR2-inspired acoustic leather, brass,
 * revolver notch, paper, and iron camp bell foley with zero external MP3 assets.
 */
class FrontierFoleySynth {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterVolume = 0.65;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || this.masterVolume <= 0.001) return null;
    if (typeof window === 'undefined') return null;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.noiseBuffer && this.ctx) {
      const length = this.ctx.sampleRate * 1.0;
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    return this.ctx;
  }

  /** ±4% pitch multiplier for organic mechanical realism */
  private pitchJitter(): number {
    return 0.96 + Math.random() * 0.08;
  }

  public setVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.65));
  }

  public getVolume(): number {
    return this.masterVolume;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public play(sound: FoleySoundName): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const p = this.pitchJitter();
    const vol = this.masterVolume;

    switch (sound) {
      case 'wheelOpen':
        this.synthLeatherDraw(ctx, now, p, vol);
        break;
      case 'wheelTick':
        this.synthCylinderNotch(ctx, now, p, vol);
        break;
      case 'wheelSelect':
        this.synthInkStamp(ctx, now, p, vol);
        break;
      case 'pageTurn':
        this.synthPaperRustle(ctx, now, p, vol);
        break;
      case 'deadEyeIn':
        this.synthDeadEyeIn(ctx, now, p, vol);
        break;
      case 'deadEyeOut':
        this.synthBrassSnap(ctx, now, p, vol);
        break;
      case 'bountyComplete':
        this.synthIronCampBell(ctx, now, p, vol);
        break;
      case 'stationHover':
        this.synthStationHover(ctx, now, p, vol);
        break;
      case 'waxSeal':
        this.synthWaxSeal(ctx, now, p, vol);
        break;
    }
  }

  private synthLeatherDraw(ctx: AudioContext, now: number, p: number, vol: number): void {
    if (!this.noiseBuffer) return;

    // Soft textured leather friction swell
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340 * p, now);
    filter.frequency.exponentialRampToValueAtTime(760 * p, now + 0.09);
    filter.frequency.exponentialRampToValueAtTime(280 * p, now + 0.19);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.26 * vol, now + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.22);

    // Subtle weighted body thump
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118 * p, now);
    osc.frequency.exponentialRampToValueAtTime(54 * p, now + 0.11);

    const thumpGain = ctx.createGain();
    thumpGain.gain.setValueAtTime(0.16 * vol, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(thumpGain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  private synthCylinderNotch(ctx: AudioContext, now: number, p: number, vol: number): void {
    // Crisp metallic revolver cylinder click (dual high-Q metallic partials + transient)
    const freqs = [2450, 4680];
    freqs.forEach((baseFreq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(baseFreq * p, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.72 * p, now + 0.028);

      const g = ctx.createGain();
      g.gain.setValueAtTime((idx === 0 ? 0.15 : 0.09) * vol, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.032);

      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.036);
    });

    if (this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 3200 * p;

      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.14 * vol, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.014);

      n.connect(hp).connect(ng).connect(ctx.destination);
      n.start(now);
      n.stop(now + 0.018);
    }
  }

  private synthInkStamp(ctx: AudioContext, now: number, p: number, vol: number): void {
    // Heavy woodblock / ink-stamp impact
    const body = ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(195 * p, now);
    body.frequency.exponentialRampToValueAtTime(72 * p, now + 0.095);

    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(0.32 * vol, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    body.connect(bodyGain).connect(ctx.destination);
    body.start(now);
    body.stop(now + 0.12);

    // Crisp dry paper stamp click
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1180 * p;
      bp.Q.value = 1.8;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.24 * vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

      src.connect(bp).connect(g).connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.06);
    }
  }

  private synthPaperRustle(ctx: AudioContext, now: number, p: number, vol: number): void {
    if (!this.noiseBuffer) return;

    // Two staggered dry cotton-paper brush gestures
    [0, 0.055].forEach((offset, i) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime((i === 0 ? 1500 : 2100) * p, now + offset);
      bp.frequency.exponentialRampToValueAtTime((i === 0 ? 2750 : 1150) * p, now + offset + 0.11);
      bp.Q.value = 1.4;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime((i === 0 ? 0.18 : 0.14) * vol, now + offset + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);

      src.connect(bp).connect(g).connect(ctx.destination);
      src.start(now + offset);
      src.stop(now + offset + 0.15);
    });
  }

  private synthDeadEyeIn(ctx: AudioContext, now: number, p: number, vol: number): void {
    // Deep cinematic low-pass downward drone sweep
    const saw = ctx.createOscillator();
    saw.type = 'sawtooth';
    saw.frequency.setValueAtTime(110 * p, now);
    saw.frequency.exponentialRampToValueAtTime(46 * p, now + 0.56);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(920 * p, now);
    lp.frequency.exponentialRampToValueAtTime(120 * p, now + 0.58);
    lp.Q.value = 4.2;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24 * vol, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

    saw.connect(lp).connect(g).connect(ctx.destination);
    saw.start(now);
    saw.stop(now + 0.65);

    // Subtle double heartbeat thump ("lub-dub")
    [0.08, 0.27].forEach((offset, idx) => {
      const hb = ctx.createOscillator();
      hb.type = 'sine';
      hb.frequency.setValueAtTime((idx === 0 ? 64 : 54) * p, now + offset);
      hb.frequency.exponentialRampToValueAtTime(34 * p, now + offset + 0.14);

      const hbg = ctx.createGain();
      hbg.gain.setValueAtTime((idx === 0 ? 0.28 : 0.2) * vol, now + offset);
      hbg.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);

      hb.connect(hbg).connect(ctx.destination);
      hb.start(now + offset);
      hb.stop(now + offset + 0.18);
    });
  }

  private synthBrassSnap(ctx: AudioContext, now: number, p: number, vol: number): void {
    // Crisp pocket-watch brass clasp snap
    const freqs = [1680, 3420, 5210];
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * p, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.94 * p, now + 0.08);

      const g = ctx.createGain();
      g.gain.setValueAtTime((0.14 / (i + 1)) * vol, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);

      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    });
  }

  private synthIronCampBell(ctx: AudioContext, now: number, p: number, vol: number): void {
    // Warm distant iron camp bell using authentic inharmonic metallic bell partial ratios
    const fundamental = 528 * p;
    const partials = [
      { ratio: 1.0, amp: 0.22, decay: 1.35 },
      { ratio: 2.0, amp: 0.13, decay: 0.95 },
      { ratio: 2.756, amp: 0.09, decay: 0.72 },
      { ratio: 4.07, amp: 0.05, decay: 0.45 },
    ];

    partials.forEach((part) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(fundamental * part.ratio, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(part.amp * vol, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0006, now + part.decay);

      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + part.decay + 0.05);
    });
  }

  /** Crisp 50ms brass-and-wood hover cue for interactive camp stations */
  private synthStationHover(ctx: AudioContext, now: number, p: number, vol: number): void {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1120 * p, now);
    osc.frequency.exponentialRampToValueAtTime(760 * p, now + 0.044);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(0.095 * vol, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0006, now + 0.048);

    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  /** Heavy brass signet pressing into warm crimson wax on the Oak Tree Bounty Post */
  private synthWaxSeal(ctx: AudioContext, now: number, p: number, vol: number): void {
    const thud = ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(155 * p, now);
    thud.frequency.exponentialRampToValueAtTime(52 * p, now + 0.11);

    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.32 * vol, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    thud.connect(tg).connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.14);

    // Warm brass ring chime
    const ring = ctx.createOscillator();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(1320 * p, now + 0.02);
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.08 * vol, now + 0.02);
    rg.gain.exponentialRampToValueAtTime(0.0006, now + 0.24);
    ring.connect(rg).connect(ctx.destination);
    ring.start(now + 0.02);
    ring.stop(now + 0.25);
  }
}

export const foleySynth = new FrontierFoleySynth();
