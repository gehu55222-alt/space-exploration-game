// Starfall Survey — sound, synthesized with WebAudio. No audio files:
// every effect is a short oscillator or filtered-noise burst made at run
// time. Audio only starts after the player's first gesture, and M mutes.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let thrustNodes = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  /** Call from any user gesture: unlocks audio on browsers that need it. */
  function unlock() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = null) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + when;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, gain, filterFreq) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(c.destination);
    src.start();
  }

  return {
    unlock,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (muted) this.stopThrust();
      return muted;
    },
    /** A soft blip when a scan locks on. */
    scanTick() {
      tone(880, 0.08, 'sine', 0.12);
    },
    /** A bright two-note chime when a discovery is logged. */
    discovery() {
      tone(523.25, 0.14, 'triangle', 0.16);
      tone(783.99, 0.22, 'triangle', 0.16, 0.1);
    },
    /** A dull thud for an asteroid hit. */
    thud() {
      noise(0.18, 0.25, 320);
      tone(90, 0.18, 'sine', 0.2, 0, 55);
    },
    /** A warm chord when the ship docks and refuels. */
    dock() {
      tone(392, 0.2, 'sine', 0.12);
      tone(493.88, 0.24, 'sine', 0.12, 0.08);
    },
    /** Rising arpeggio for a completed survey. */
    win() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.3, 'triangle', 0.16, i * 0.13));
    },
    /** Falling notes for a lost run. */
    lose() {
      [392, 329.63, 261.63].forEach((f, i) => tone(f, 0.32, 'sine', 0.15, i * 0.16));
    },
    /** A low engine hum while thrusting; call every frame, it stays on. */
    startThrust() {
      if (muted || thrustNodes) return;
      const c = ensure();
      if (!c) return;
      const osc = c.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 58;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 240;
      const g = c.createGain();
      g.gain.value = 0.045;
      osc.connect(filter).connect(g).connect(c.destination);
      osc.start();
      thrustNodes = { osc, g };
    },
    stopThrust() {
      if (!thrustNodes) return;
      try {
        thrustNodes.g.gain.setTargetAtTime(0.0001, ensure().currentTime, 0.05);
        thrustNodes.osc.stop(ensure().currentTime + 0.2);
      } catch {
        /* audio already gone */
      }
      thrustNodes = null;
    },
  };
}
