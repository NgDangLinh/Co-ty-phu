class SoundManager {
  private ctx: AudioContext | null = null;
  private muted = false;

  constructor() {
    try {
      this.muted = localStorage.getItem('monopoly_vn_muted') === '1';
    } catch {
      this.muted = false;
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    try {
      localStorage.setItem('monopoly_vn_muted', muted ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private getCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainLevel = 0.08,
    delay = 0
  ) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainLevel, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  dice() {
    this.tone(240, 0.06, 'triangle', 0.07, 0);
    this.tone(360, 0.06, 'triangle', 0.07, 0.06);
    this.tone(290, 0.07, 'triangle', 0.07, 0.12);
    this.tone(440, 0.09, 'triangle', 0.08, 0.18);
  }

  step() {
    this.tone(520, 0.045, 'sine', 0.045);
  }

  buy() {
    this.tone(523.25, 0.1, 'triangle', 0.08, 0);
    this.tone(659.25, 0.1, 'triangle', 0.08, 0.08);
    this.tone(783.99, 0.18, 'triangle', 0.09, 0.16);
  }

  money() {
    this.tone(880, 0.09, 'sine', 0.06, 0);
    this.tone(1174.66, 0.16, 'sine', 0.07, 0.07);
  }

  rent() {
    this.tone(330, 0.12, 'sawtooth', 0.04, 0);
    this.tone(262, 0.18, 'sawtooth', 0.04, 0.1);
  }

  card() {
    this.tone(440, 0.07, 'sine', 0.06, 0);
    this.tone(587.33, 0.12, 'sine', 0.06, 0.06);
  }

  jail() {
    this.tone(180, 0.2, 'square', 0.05, 0);
    this.tone(130, 0.28, 'square', 0.05, 0.14);
  }

  build() {
    this.tone(392, 0.09, 'triangle', 0.08, 0);
    this.tone(523.25, 0.12, 'triangle', 0.08, 0.08);
  }

  auction() {
    this.tone(660, 0.07, 'triangle', 0.06, 0);
  }

  win() {
    this.tone(523.25, 0.14, 'triangle', 0.09, 0);
    this.tone(659.25, 0.14, 'triangle', 0.09, 0.12);
    this.tone(783.99, 0.14, 'triangle', 0.09, 0.24);
    this.tone(1046.5, 0.38, 'triangle', 0.1, 0.36);
  }
}

export const sound = new SoundManager();
