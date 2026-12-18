// Synthesised WebAudio: no audio files, everything is oscillators and
// filtered noise. Created lazily on the first user gesture; M mutes.

let ctx = null;
let master = null;
let muted = false;
let ambientTimer = null;

export function isMuted() { return muted; }

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startAmbient();
  return ctx;
}

function tone(freq, { type = 'sine', dur = 0.25, gain = 0.2, delay = 0, slide = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise({ dur = 0.2, gain = 0.15, delay = 0, freq = 1200, q = 0.8 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

// Pentatonic ladder for suit chimes and ambient plucks.
const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

export const sfx = {
  flip() { noise({ dur: 0.09, gain: 0.10, freq: 2600, q: 0.6 }); },
  play(suitNote = 0, value = 5) {
    noise({ dur: 0.12, gain: 0.12, freq: 1800, q: 0.7 });
    const base = SCALE[(suitNote + Math.min(4, Math.floor(value / 3))) % SCALE.length];
    tone(base, { type: 'triangle', dur: 0.5, gain: 0.22 });
    tone(base * 2, { type: 'sine', dur: 0.35, gain: 0.08, delay: 0.03 });
  },
  denied() { tone(160, { type: 'square', dur: 0.12, gain: 0.06 }); },
  strike(power = 5) {
    noise({ dur: 0.35, gain: 0.28, freq: 500, q: 0.5 });
    tone(90 + power * 4, { type: 'sine', dur: 0.45, gain: 0.35, slide: -50 });
    tone(523.25, { type: 'triangle', dur: 0.3, gain: 0.10, delay: 0.05 });
  },
  blocked() { tone(220, { type: 'triangle', dur: 0.25, gain: 0.14 }); noise({ dur: 0.15, gain: 0.08, freq: 900 }); },
  heal() { [523.25, 659.25, 783.99].forEach((f, i) => tone(f, { type: 'sine', dur: 0.5, gain: 0.12, delay: i * 0.09 })); },
  gust() { noise({ dur: 0.5, gain: 0.18, freq: 700, q: 2.5 }); },
  spark() { noise({ dur: 0.15, gain: 0.16, freq: 3400, q: 1.5 }); tone(1174.66, { type: 'sawtooth', dur: 0.15, gain: 0.05, slide: -600 }); },
  draw() { noise({ dur: 0.08, gain: 0.07, freq: 3000, q: 0.6 }); },
  turn() { tone(392, { type: 'triangle', dur: 0.3, gain: 0.12 }); tone(523.25, { type: 'triangle', dur: 0.4, gain: 0.12, delay: 0.1 }); },
  win() { [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.9, gain: 0.2, delay: i * 0.14 })); },
  lose() { [440, 392, 329.63, 261.63].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.9, gain: 0.18, delay: i * 0.2 })); },
  click() { tone(660, { type: 'sine', dur: 0.08, gain: 0.08 }); },
};

function startAmbient() {
  if (ambientTimer) return;
  const pluck = () => {
    if (!muted && ctx && ctx.state === 'running') {
      const f = SCALE[Math.floor(Math.random() * 6)];
      tone(f / 2, { type: 'sine', dur: 2.4, gain: 0.04 });
      tone(f, { type: 'triangle', dur: 1.8, gain: 0.022, delay: 0.02 });
    }
    ambientTimer = setTimeout(pluck, 2600 + Math.random() * 3400);
  };
  ambientTimer = setTimeout(pluck, 1200);
}
