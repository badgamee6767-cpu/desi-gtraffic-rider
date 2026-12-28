// Procedural Web Audio API engine for authentic Pakistani bike sounds, cycle bell, near-miss whoosh, cash & crash

class SoundEngine {
  private ctx: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
  private subOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private muted = false;
  private activeProfile: 'cycle' | 'cd70' | 'cg125' | 'ybr' | 'gs150' | 'sport' | 'electric' = 'cd70';
  private exhaustPitch = 1.0;
  private isPlayingEngine = false;
  private lastClickAt = 0;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainBuffer: AudioBuffer | null = null;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (m) {
      this.stopEngine();
      this.stopRain();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public startEngine(profile: 'cycle' | 'cd70' | 'cg125' | 'ybr' | 'gs150' | 'sport' | 'electric', exhaustPitch = 1.0) {
    this.activeProfile = profile;
    this.exhaustPitch = exhaustPitch;
    if (this.muted || profile === 'cycle') {
      this.stopEngine();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.stopEngine();

    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    if (profile === 'cg125') {
      osc.type = 'sawtooth';
      sub.type = 'square';
      filter.type = 'lowpass';
      filter.frequency.value = 340;
    } else if (profile === 'cd70') {
      osc.type = 'sawtooth';
      sub.type = 'triangle';
      filter.type = 'lowpass';
      filter.frequency.value = 420;
    } else if (profile === 'electric') {
      osc.type = 'sine';
      sub.type = 'triangle';
      filter.type = 'bandpass';
      filter.frequency.value = 980;
    } else if (profile === 'sport') {
      osc.type = 'sawtooth';
      sub.type = 'sawtooth';
      filter.type = 'bandpass';
      filter.frequency.value = 520;
      filter.Q.value = 1.6;
    } else {
      osc.type = 'sawtooth';
      sub.type = 'triangle';
      filter.type = 'lowpass';
      filter.frequency.value = 460;
    }

    osc.frequency.value = 55;
    sub.frequency.value = 27.5;
    gain.gain.value = 0.04;

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    sub.start();

    this.engineOsc = osc;
    this.subOsc = sub;
    this.engineFilter = filter;
    this.engineGain = gain;
    this.isPlayingEngine = true;
  }

  public updateEngine(speedRatio: number, rpmPct: number, throttle: boolean, nitro: boolean) {
    if (this.muted) return;

    // Cycle freewheel click
    if (this.activeProfile === 'cycle') {
      const ctx = this.ctx;
      if (!ctx || speedRatio < 0.05) return;
      const now = ctx.currentTime;
      const interval = Math.max(0.05, 0.24 - speedRatio * 0.16);
      if (now - this.lastClickAt >= interval) {
        this.lastClickAt = now;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(1400, now);
        o.frequency.exponentialRampToValueAtTime(600, now + 0.02);
        g.gain.setValueAtTime(0.025, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now);
        o.stop(now + 0.025);
      }
      return;
    }

    if (!this.isPlayingEngine || !this.engineOsc || !this.subOsc || !this.engineGain || !this.engineFilter || !this.ctx) {
      return;
    }
    const now = this.ctx.currentTime;
    const baseFreq =
      this.activeProfile === 'cg125'
        ? 44
        : this.activeProfile === 'cd70'
        ? 56
        : this.activeProfile === 'sport'
        ? 88
        : this.activeProfile === 'gs150'
        ? 52
        : 62;

    const rpmSpan = this.activeProfile === 'sport' ? 195 : this.activeProfile === 'cg125' ? 115 : 120;
    const targetFreq = (baseFreq + rpmPct * rpmSpan + (nitro ? 48 : 0)) * this.exhaustPitch;
    this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.05);
    this.subOsc.frequency.setTargetAtTime(targetFreq * (this.activeProfile === 'cg125' ? 0.5 : 0.49), now, 0.05);

    const cutFreq = (this.activeProfile === 'cg125' ? 280 : 380) + rpmPct * 820 + (nitro ? 450 : 0);
    this.engineFilter.frequency.setTargetAtTime(cutFreq, now, 0.06);

    const vol = (throttle ? 0.07 : 0.036) + speedRatio * 0.028 + (nitro ? 0.025 : 0);
    this.engineGain.gain.setTargetAtTime(Math.min(0.14, vol), now, 0.08);
  }

  public stopEngine() {
    if (this.engineOsc) {
      try { this.engineOsc.stop(); } catch {}
      this.engineOsc.disconnect();
      this.engineOsc = null;
    }
    if (this.subOsc) {
      try { this.subOsc.stop(); } catch {}
      this.subOsc.disconnect();
      this.subOsc = null;
    }
    if (this.engineFilter) {
      this.engineFilter.disconnect();
      this.engineFilter = null;
    }
    if (this.engineGain) {
      this.engineGain.disconnect();
      this.engineGain = null;
    }
    this.isPlayingEngine = false;
  }

  public playHorn(isCycle = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (isCycle) {
      // Classic Pakistani bicycle bell: tring-tring!
      for (let i = 0; i < 2; i++) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(2200 + i * 160, now + i * 0.12);
        g.gain.setValueAtTime(0.12, now + i * 0.12);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.25);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now + i * 0.12);
        o.stop(now + i * 0.12 + 0.28);
      }
      return;
    }

    // Dual-tone bike horn
    [440, 554].forEach((freq) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(freq, now);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 1400;
      g.gain.setValueAtTime(0.07, now);
      g.gain.setValueAtTime(0.07, now + 0.2);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      o.connect(f);
      f.connect(g);
      g.connect(ctx.destination);
      o.start(now);
      o.stop(now + 0.3);
    });
  }

  public playNearMiss(combo: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    const base = 360 + Math.min(combo, 6) * 70;
    o.frequency.setValueAtTime(base * 1.4, now);
    o.frequency.exponentialRampToValueAtTime(base * 0.45, now + 0.22);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(now);
    o.stop(now + 0.26);
  }

  public playCash() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1175].forEach((f, idx) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, now + idx * 0.06);
      g.gain.setValueAtTime(0.09, now + idx * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.18);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(now + idx * 0.06);
      o.stop(now + idx * 0.06 + 0.2);
    });
  }

  public playClick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(660, now);
    g.gain.setValueAtTime(0.04, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(now);
    o.stop(now + 0.06);
  }

  public playCrash() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.stopEngine();
    const now = ctx.currentTime;

    // Noise burst
    const bufSize = ctx.sampleRate * 0.35;
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.25));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(120, now + 0.35);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    noise.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    noise.start(now);

    // Low thump
    const o = ctx.createOscillator();
    const og = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, now);
    o.frequency.exponentialRampToValueAtTime(28, now + 0.28);
    og.gain.setValueAtTime(0.25, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    o.connect(og);
    og.connect(ctx.destination);
    o.start(now);
    o.stop(now + 0.32);
  }

  public playWheelTick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1180, now);
    o.frequency.exponentialRampToValueAtTime(420, now + 0.025);
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(now);
    o.stop(now + 0.032);
  }

  public playWheelWin(isRare = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = isRare ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = isRare ? 'triangle' : 'sine';
      const t = now + idx * 0.085;
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.38);
    });
  }

  public startRain() {
    if (this.muted || this.rainSource) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (!this.rainBuffer) {
      const length = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        // Soft pink-ish rain bed
        data[i] = (lastOut + 0.08 * white) / 1.08;
        lastOut = data[i];
        data[i] *= 2.4;
      }
      this.rainBuffer = buf;
    }

    const src = ctx.createBufferSource();
    src.buffer = this.rainBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1450;
    filter.Q.value = 0.65;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.055, ctx.currentTime + 0.45);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    this.rainSource = src;
    this.rainFilter = filter;
    this.rainGain = gain;
  }

  public stopRain() {
    if (this.rainSource) {
      try { this.rainSource.stop(); } catch {}
      this.rainSource.disconnect();
      this.rainSource = null;
    }
    if (this.rainFilter) {
      this.rainFilter.disconnect();
      this.rainFilter = null;
    }
    if (this.rainGain) {
      this.rainGain.disconnect();
      this.rainGain = null;
    }
  }
}

export const soundEngine = new SoundEngine();
