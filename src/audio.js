// All sounds are synthesised here with the Web Audio API. Nothing is copied from the TV show.
let ctx = null, master = null, bed = null;
export const audio = { enabled: false };

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.8;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp); comp.connect(ctx.destination);
  }
  if (ctx.state !== 'running') ctx.resume();
  audio.enabled = true;
  return true;
}

function tone(f, dur = 0.2, { type = 'sine', vol = 0.2, at = 0, glide = null, attack = 0.01 } = {}) {
  if (!ctx || !audio.enabled) return;
  const t0 = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0);
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master);
  o.start(t0); o.stop(t0 + dur + 0.05);
}
function noise(dur = 0.2, { vol = 0.1, at = 0, freq = 2000 } = {}) {
  if (!ctx || !audio.enabled) return;
  const t0 = ctx.currentTime + at;
  const b = ctx.createBuffer(1, Math.max(1, ctx.sampleRate * dur), ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(); s.buffer = b;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t0);
}
const N = (n) => 440 * Math.pow(2, (n - 69) / 12); // midi to Hz

export const sfx = {
  click: () => tone(880, 0.06, { type: 'triangle', vol: 0.12 }),
  join: () => { tone(N(72), 0.12, { vol: 0.12 }); tone(N(79), 0.18, { vol: 0.12, at: 0.08 }); },
  roll: () => { for (let i = 0; i < 14; i++) noise(0.05, { vol: 0.12, at: i * 0.14 + i * i * 0.004, freq: 900 + i * 90 }); },
  land: () => { tone(N(48), 0.3, { type: 'triangle', vol: 0.3 }); noise(0.15, { vol: 0.12, freq: 400 }); },
  ask: () => { [76, 79, 83].forEach((m, i) => tone(N(m), 0.25, { vol: 0.14, at: i * 0.09 })); },
  tick: () => tone(1500, 0.03, { type: 'square', vol: 0.05 }),
  tickLow: () => tone(220, 0.08, { type: 'sine', vol: 0.18 }),
  lock: () => { tone(N(43), 0.6, { type: 'sawtooth', vol: 0.18 }); tone(N(50), 0.6, { type: 'sine', vol: 0.18 }); },
  correct: () => { [67, 72, 76, 79, 84].forEach((m, i) => tone(N(m), 0.4, { type: 'triangle', vol: 0.18, at: i * 0.09 })); tone(N(60), 1.0, { vol: 0.15, at: 0.3 }); },
  wrong: () => { tone(160, 0.7, { type: 'sawtooth', vol: 0.2, glide: 70 }); tone(N(46), 0.7, { type: 'square', vol: 0.08, glide: 40 }); },
  snake: () => { tone(500, 0.9, { type: 'sawtooth', vol: 0.12, glide: 90 }); noise(0.6, { vol: 0.12, freq: 3000 }); },
  bless: () => { [72, 76, 79, 84, 88].forEach((m, i) => tone(N(m), 0.5, { vol: 0.12, at: i * 0.1 })); },
  steal: () => { tone(N(60), 0.12, { type: 'square', vol: 0.1 }); tone(N(67), 0.12, { type: 'square', vol: 0.1, at: 0.1 }); tone(N(72), 0.25, { type: 'square', vol: 0.1, at: 0.2 }); },
  versus: () => { tone(N(50), 0.4, { type: 'sawtooth', vol: 0.18 }); tone(N(57), 0.4, { type: 'sawtooth', vol: 0.18, at: 0.25 }); tone(N(62), 0.8, { type: 'sawtooth', vol: 0.2, at: 0.5 }); },
  lifeline: () => { for (let i = 0; i < 6; i++) tone(N(84 + (i % 3) * 3), 0.25, { vol: 0.1, at: i * 0.07 }); },
  intro: () => { [48, 55, 60, 63, 67, 72].forEach((m, i) => tone(N(m), 1.2, { type: 'triangle', vol: 0.12, at: i * 0.18 })); tone(N(36), 2.4, { type: 'sine', vol: 0.3 }); },
  go: () => { tone(N(84), 0.5, { type: 'square', vol: 0.12 }); },
  beep: () => tone(N(72), 0.14, { type: 'square', vol: 0.1 }),
  win: () => { [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => { tone(N(m), 0.5, { type: 'triangle', vol: 0.18, at: i * 0.11 }); }); [72, 76, 79, 84].forEach((m) => tone(N(m), 1.6, { vol: 0.12, at: 0.8 })); },
};

// Suspense bed for the hot seat: a low pulse that rises while the clock runs.
export function bedStart(kind = 'kbc') {
  bedStop();
  if (!ctx || !audio.enabled) return;
  const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
  o1.type = 'sine'; o1.frequency.value = N(kind === 'kbc' ? 38 : 45);
  o2.type = 'triangle'; o2.frequency.value = N(kind === 'kbc' ? 45 : 52);
  lfo.frequency.value = 1.6; lg.gain.value = 0.05;
  g.gain.value = 0.08;
  lfo.connect(lg); lg.connect(g.gain);
  o1.connect(g); o2.connect(g); g.connect(master);
  o1.start(); o2.start(); lfo.start();
  bed = { o1, o2, lfo, g };
}
export function bedStop() {
  if (!bed) return;
  try { const { o1, o2, lfo, g } = bed; g.gain.setTargetAtTime(0, ctx.currentTime, 0.1); setTimeout(() => { o1.stop(); o2.stop(); lfo.stop(); }, 400); } catch (e) { /* ignore */ }
  bed = null;
}
export const vibrate = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* ignore */ } };
