// Sound: every effect is synthesised with WebAudio, so the game ships no
// audio files. A thunk when a beam is placed, a wooden creak while a beam
// strains, a crack when one snaps, a thud on collapse and a little arpeggio
// when the cart crosses. All of it behind a mute toggle.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this._creakGain = null;
  }

  /** Create the AudioContext on the first user gesture (browsers require it). */
  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = muted;
    if (muted) this.stopCreak();
  }

  _tone(freq, duration, type, volume, slideTo = null, delay = 0) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + duration);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.05);
  }

  _noise(duration, volume, filterFreq, delay = 0) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t0);
  }

  /** A short wooden thunk when a beam or node is placed. */
  place() {
    this._tone(180, 0.09, 'triangle', 0.16, 90);
    this._noise(0.05, 0.1, 900);
  }

  /** A dry crack when a beam snaps. */
  snap() {
    this._noise(0.16, 0.32, 2400);
    this._tone(220, 0.12, 'square', 0.08, 60);
  }

  /** A low thud when the cart or a bridge hits the ground. */
  thud() {
    this._tone(70, 0.22, 'sine', 0.3, 38);
    this._noise(0.18, 0.2, 320);
  }

  /** A bright arpeggio when the cart crosses. */
  success() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this._tone(f, 0.22, 'triangle', 0.16, null, i * 0.09));
  }

  /** A sad two-note fall when the bridge goes down. */
  fail() {
    this._tone(330, 0.25, 'triangle', 0.14, 220);
    this._tone(220, 0.4, 'triangle', 0.14, 147, 0.18);
  }

  /** A coin-like ping when the player earns a streak bonus. */
  ping() {
    this._tone(880, 0.12, 'sine', 0.12, 1320);
  }

  /**
   * The creak loop: a filtered-noise bed whose gain follows the bridge's
   * worst stress, so a straining bridge groans before it snaps.
   */
  setCreak(stress) {
    if (this.muted) {
      this.stopCreak();
      return;
    }
    const ctx = this.ensure();
    if (!ctx) return;
    if (stress < 0.25) {
      this.stopCreak();
      return;
    }
    if (!this._creakGain) {
      const len = ctx.sampleRate;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 320;
      filter.Q.value = 6;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start();
      this._creakGain = gain;
      this._creakSrc = src;
    }
    const target = Math.min(0.12, (stress - 0.25) * 0.16);
    this._creakGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
  }

  stopCreak() {
    if (this._creakSrc) {
      try {
        this._creakSrc.stop();
      } catch {
        // Already stopped.
      }
      this._creakSrc = null;
      this._creakGain = null;
    }
  }
}
