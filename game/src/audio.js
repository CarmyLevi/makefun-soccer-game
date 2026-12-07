// All sound is synthesized with WebAudio: no audio files, nothing fetched.
// Kick thump, referee whistle, crowd cheer swell and the goal horn.
export function makeAudio() {
  let ctx = null;
  let master = null;
  let enabled = true;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    } catch {
      return null;
    }
    return ctx;
  }

  function tone(freqStart, freqEnd, seconds, type, gainValue, when = 0) {
    const c = ensure();
    if (!c || !enabled) return;
    const t0 = c.currentTime + when;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + seconds);
    gain.gain.setValueAtTime(gainValue, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  function noise(seconds, gainValue, filterFreq, when = 0) {
    const c = ensure();
    if (!c || !enabled) return;
    const t0 = c.currentTime + when;
    const length = Math.max(1, Math.floor(c.sampleRate * seconds));
    const buffer = c.createBuffer(1, length, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = c.createGain();
    gain.gain.setValueAtTime(gainValue, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
    src.stop(t0 + seconds + 0.02);
  }

  return {
    unlock() { ensure(); },
    kick(power = 0.5) { tone(160, 55, 0.12, 'sine', 0.5 + power * 0.5); },
    pass() { tone(300, 190, 0.07, 'triangle', 0.25); },
    whistle(long = false) {
      tone(2350, 2350, long ? 0.55 : 0.16, 'square', 0.12);
      tone(2350, 2350, long ? 0.55 : 0.16, 'square', 0.12, long ? 0.65 : 0.2);
      if (long) tone(2350, 2350, 0.9, 'square', 0.12, 1.3);
    },
    cheer() {
      noise(1.4, 0.5, 900);
      noise(1.1, 0.3, 1600, 0.08);
    },
    goalHorn() {
      tone(196, 196, 0.7, 'sawtooth', 0.22);
      tone(262, 262, 0.7, 'sawtooth', 0.18, 0.02);
      tone(330, 330, 0.7, 'sawtooth', 0.14, 0.04);
    },
    setEnabled(value) { enabled = value; },
  };
}
