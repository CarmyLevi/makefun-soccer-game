// Senja Strikers — synthesized sound effects.
// Every sound is built from oscillators and filtered noise in WebAudio;
// there are no audio files and nothing is fetched from a network.

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
  }

  // Browsers only let audio start after a user gesture, so the game
  // calls this from the first key or click it sees.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.4;
    this.master.connect(this.ctx.destination);
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise(dur, vol, filterFreq) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq || 1200;
    filter.Q.value = 0.8;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  // A kicked ball: a low thump with a short click on top.
  kick(power) {
    const p = power == null ? 0.6 : power;
    this._tone(140 + p * 60, 0.12, 'sine', 0.5 + p * 0.3, 55);
    this._noise(0.05, 0.25, 2400);
  }

  // A pass is a softer, shorter kick.
  pass() {
    this._tone(170, 0.08, 'sine', 0.3, 80);
  }

  // Referee whistle: two quick blasts, or one long blast for full time.
  whistle(long) {
    this._tone(2350, long ? 0.9 : 0.28, 'square', 0.12);
    if (!long) {
      const ctx = this.ctx;
      if (!ctx) return;
      const delay = 0.34;
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = 2350;
      gain.gain.setValueAtTime(0.12, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    }
  }

  // The crowd: a swell of noise with a few rising cheers layered in.
  cheer() {
    this._noise(1.6, 0.5, 900);
    this._tone(520, 0.5, 'sine', 0.08, 880);
    this._tone(660, 0.6, 'sine', 0.06, 990);
  }
}
