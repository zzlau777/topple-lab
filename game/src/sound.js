// Synthesised sound: no audio files, just a small WebAudio kit. Thuds scale
// with impact speed (steel rings higher, wood knocks lower), joints snap,
// bombs pop with a noise burst, and a little two-note chime marks a finished
// challenge. The context starts lazily on the first pointer press, as
// browsers require, and every call is guarded so a muted tab never breaks
// the game.

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.lastThud = 0;
  }

  ensure() {
    if (this.ctx || typeof window === 'undefined') return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.4;
        this.master.connect(this.ctx.destination);
      }
    } catch {
      this.ctx = null;
    }
  }

  tone(freq, endFreq, seconds, gain, type = 'sine') {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + seconds);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  noise(seconds, gain, cutoff) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t);
  }

  click() {
    this.tone(660, 440, 0.05, 0.12, 'triangle');
  }

  place() {
    this.tone(240, 160, 0.07, 0.15, 'triangle');
  }

  thud(speed, ring) {
    const now = performance.now();
    if (now - this.lastThud < 45) return;
    this.lastThud = now;
    const gain = Math.min(0.5, 0.08 + speed / 900);
    this.noise(0.09, gain, ring ? 2600 : 700);
    this.tone(ring ? 320 : 130, 60, 0.1, gain * 0.7, 'sine');
  }

  snap() {
    this.noise(0.06, 0.3, 3200);
    this.tone(900, 220, 0.08, 0.16, 'square');
  }

  explosion() {
    this.noise(0.5, 0.85, 900);
    this.tone(120, 34, 0.5, 0.7, 'sine');
  }

  success() {
    this.tone(523, 523, 0.12, 0.2, 'triangle');
    setTimeout(() => this.tone(659, 659, 0.12, 0.2, 'triangle'), 90);
    setTimeout(() => this.tone(784, 784, 0.22, 0.24, 'triangle'), 180);
  }
}
