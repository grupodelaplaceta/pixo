// ---------------------------------------------------------------------------
// Tiny WebAudio sound effects for PIXO. No audio assets needed — sounds are
// synthesized. Swap for real samples/CDN audio later.
// ---------------------------------------------------------------------------

export class SoundFX {
  private ctx: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
  private musicTimer: number | null = null;
  private chordIndex = 0;

  ensure(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    if (!this.ctx) this.ctx = new AC();
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  private beep(freq: number, dur: number, type: OscillatorType = "sine", gain = 0.06, slideTo?: number): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  }

  /** Coin pickup. */
  ding(): void {
    this.beep(880, 0.16, "sine", 0.06, 1320);
  }

  /** Jump. */
  jump(): void {
    this.beep(280, 0.18, "triangle", 0.05, 560);
  }

  /** Footstep. */
  footstep(): void {
    this.beep(110, 0.06, "square", 0.018, 90);
  }

  /** Enemy stomped. */
  kill(): void {
    this.beep(220, 0.16, "square", 0.05, 70);
  }

  /** Player hit. */
  hit(): void {
    this.beep(150, 0.28, "sawtooth", 0.06, 55);
  }

  /** Continuous engine hum while driving. */
  engine(on: boolean): void {
    const ctx = this.ensure();
    if (!ctx) return;
    if (on && !this.engineOsc) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = 52;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 260;
      const g = ctx.createGain();
      g.gain.value = 0.025;
      osc.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      osc.start();
      this.engineOsc = osc;
    } else if (!on && this.engineOsc) {
      try {
        this.engineOsc.stop();
      } catch {
        /* already stopped */
      }
      this.engineOsc = null;
    }
  }

  /** Looping ambient music pad (synthesized — swap for real tracks later). */
  music(on: boolean): void {
    const ctx = this.ensure();
    if (!ctx) return;
    if (on && this.musicTimer === null) {
      const playChord = () => {
        if (!this.ctx || this.musicTimer === null) return;
        const chords: number[][] = [
          [110, 164.81, 220],
          [98, 146.83, 196],
          [130.81, 196, 261.63],
        ];
        const chord = chords[this.chordIndex % chords.length];
        this.chordIndex += 1;
        chord.forEach((f) => {
          const osc = this.ctx!.createOscillator();
          osc.type = "sine";
          osc.frequency.value = f;
          const g = this.ctx!.createGain();
          const now = this.ctx!.currentTime;
          g.gain.setValueAtTime(0, now);
          g.gain.linearRampToValueAtTime(0.013, now + 1.1);
          g.gain.linearRampToValueAtTime(0.002, now + 2.9);
          osc.connect(g);
          g.connect(this.ctx!.destination);
          osc.start();
          osc.stop(now + 3.1);
        });
      };
      playChord();
      this.musicTimer = window.setInterval(playChord, 3000);
    } else if (!on && this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
      this.chordIndex = 0;
    }
  }
}

// Global, shared sound/music instance used by every world.
export const sfx = new SoundFX();
