import type { SoundPackId } from '../types';

/** Gentle procedural Web Audio synthesizer for keypad ticks, sound packs, completion chimes, and arcade FX. */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private hapticsEnabled = true;
  private soundPack: SoundPackId = 'soft';

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  setHaptics(enabled: boolean) {
    this.hapticsEnabled = enabled;
  }

  setSoundPack(pack: SoundPackId) {
    this.soundPack = pack;
  }

  isMuted(): boolean {
    return this.muted;
  }

  vibrate(ms = 8) {
    if (!this.hapticsEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(ms);
      } catch {
        // Ignore on unsupported browsers
      }
    }
  }

  private getCtx(): AudioContext | null {
    if (this.muted || this.soundPack === 'silent') return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private beep(freq: number, dur: number, type: OscillatorType = 'sine', gainVal = 0.05, slideTo?: number) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  click(packOverride?: SoundPackId) {
    this.vibrate(8);
    const pack = packOverride ?? this.soundPack;
    if (pack === 'silent') return;
    if (pack === 'mechanical') {
      this.beep(190 + (Math.random() - 0.5) * 28, 0.028, 'triangle', 0.055, 85);
      setTimeout(() => this.beep(1250, 0.014, 'square', 0.015), 4);
      return;
    }
    if (pack === 'casio') {
      this.beep(1960, 0.032, 'square', 0.022);
      return;
    }
    if (pack === 'bubble') {
      this.beep(360 + (Math.random() - 0.5) * 50, 0.065, 'sine', 0.045, 760);
      return;
    }
    this.beep(520 + (Math.random() - 0.5) * 40, 0.035, 'triangle', 0.03);
  }

  calcDone() {
    this.beep(523.25, 0.14, 'sine', 0.045);
    setTimeout(() => this.beep(659.25, 0.16, 'sine', 0.04), 80);
    setTimeout(() => this.beep(783.99, 0.24, 'sine', 0.04), 160);
  }

  brickHit(pitchBoost = 0) {
    this.beep(420 + pitchBoost * 35, 0.07, 'square', 0.025, 280);
  }

  paddleBounce() {
    this.beep(260, 0.06, 'triangle', 0.035, 340);
  }

  merge(value: number) {
    const boost = Math.min(480, Math.log2(Math.max(2, value)) * 40);
    this.beep(300 + boost, 0.09, 'sine', 0.04, 340 + boost);
  }

  correct() {
    this.beep(587.33, 0.08, 'triangle', 0.04, 783.99);
  }

  wrong() {
    this.beep(190, 0.16, 'sawtooth', 0.03, 130);
  }

  gameOver() {
    this.beep(330, 0.14, 'triangle', 0.04, 240);
    setTimeout(() => this.beep(220, 0.28, 'triangle', 0.035, 130), 120);
  }
}

export const sound = new SoundEngine();
