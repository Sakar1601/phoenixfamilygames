// Built-in music and effects, made here with Web Audio so they work with no internet and copy nothing.
// Only the console plays them. Between games: Raga Yaman on tanpura, bansuri, harmonium, soft tabla and manjira.
// In the quiz: our own quiz-show cues (fanfare, suspense pulse, lock, right and wrong), in D minor.
let ctx, comp, musicBus, fxBus, wet, bed = null, bedOut, timer = null, step = 0, nextAt = 0, heat = 0, flute = null;
const SA = 62; // D
const Y = [0, 2, 4, 6, 7, 9, 11];
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
// scale degree to note: 0 is Sa, 1 Re, 2 Ga, 3 Ma, 4 Pa, 5 Dha, 6 Ni, 7 the next Sa, -1 the Ni below
const n = (d) => SA + 12 * Math.floor(d / 7) + Y[((d % 7) + 7) % 7];
export const ready = () => !!ctx && ctx.state === 'running';
export const context = () => ({ ctx, out: comp && comp.post });

export async function unlock() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; const post = (comp.post = ctx.createGain()); post.gain.value = 0.75; comp.connect(post); post.connect(ctx.destination);
    musicBus = ctx.createGain(); fxBus = ctx.createGain(); musicBus.connect(comp); fxBus.connect(comp);
    const len = ctx.sampleRate * 3.2, ir = ctx.createBuffer(2, len, ctx.sampleRate); // a stone hall
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.35; d[i] = lp * (1 - i / len) ** 2.6; } }
    const rev = ctx.createConvolver(); rev.buffer = ir;
    wet = ctx.createGain(); wet.gain.value = 0.5; fxBus.connect(wet); wet.connect(rev); rev.connect(comp);
    const mw = ctx.createGain(); mw.gain.value = 0.6; musicBus.connect(mw); mw.connect(rev);
  }
  await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 250))]);
  return ready();
}
export function level(a) {
  if (!ctx) return; const t = ctx.currentTime;
  musicBus.gain.setTargetAtTime(a.mute || !a.on || a.src !== 'built' ? 0 : a.music ** 1.4 * 1.7, t, 0.25); fxBus.gain.setTargetAtTime(a.mute ? 0 : a.fx ** 1.4 * 1.5, t, 0.05);
}

// ---------- instruments ----------
const strings = new Map();
// Tanpura: the bridge makes each overtone bloom a little after the one below it. That slow shimmer is its sound.
function tanpura(m, at, vol, dest) {
  if (!strings.has(m)) {
    const sr = 22050, L = Math.floor(sr * 5), b = ctx.createBuffer(1, L, sr), d = b.getChannelData(0), f = hz(m); let max = 0;
    for (let k = 1; k <= 22 && f * k < 6500; k++) { const w = (2 * Math.PI * f * k * (1 + 0.00004 * k * k)) / sr, pk = 0.03 + k * 0.05, a = 1 / k ** 0.75, dec = 1.9 - k * 0.045; for (let i = 0; i < L; i++) { const t = i / sr, e = t < pk ? (t / pk) ** 1.5 : Math.exp(-(t - pk) / dec); d[i] += a * e * Math.sin(w * i); } }
    for (let i = 0; i < L; i++) max = Math.max(max, Math.abs(d[i])); for (let i = 0; i < L; i++) d[i] = (d[i] / max) * Math.min(1, (L - i) / 6000);
    strings.set(m, b);
  }
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = strings.get(m); g.gain.value = vol; s.connect(g); g.connect(dest); s.start(at);
}
const osc = (type, f, dest) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(dest); return o; };
let breath; const noise = () => { if (!breath) { breath = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = breath.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = ctx.createBufferSource(); s.buffer = breath; s.loop = true; return s; };
// Bansuri: one breath plays a whole phrase, and the pitch slides between notes (meend)
function bansuri(phrase, at, beat, vol, dest) {
  const total = phrase.reduce((a, p) => a + p[1], 0) * beat, g = ctx.createGain(), end = at + total, pitch = ctx.createConstantSource(); pitch.offset.value = 0;
  g.connect(dest); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + 0.28); g.gain.setValueAtTime(vol, Math.max(at + 0.3, end - 0.7)); g.gain.linearRampToValueAtTime(0.0001, end + 0.25);
  const parts = [[1, 1], [2, 0.16], [3, 0.05]].map(([k, a]) => { const pg = ctx.createGain(); pg.gain.value = a; pg.connect(g); return { k, o: osc('sine', 440, pg) }; });
  const vib = osc('sine', 4.6, (() => { const v = ctx.createGain(); v.gain.setValueAtTime(0, at); v.gain.linearRampToValueAtTime(11, at + 1.4); parts.forEach((p) => v.connect(p.o.detune)); return v; })());
  const ns = noise(), bp = ctx.createBiquadFilter(), ng = ctx.createGain(); bp.type = 'bandpass'; bp.Q.value = 3; ng.gain.value = 0.07; ns.connect(bp); bp.connect(ng); ng.connect(g);
  let t = at; phrase.forEach(([deg, len], i) => { const f = hz(n(deg)); parts.forEach(({ k, o }) => (i ? o.frequency.setTargetAtTime(f * k, t, 0.055) : o.frequency.setValueAtTime(f * k, t))); i ? bp.frequency.setTargetAtTime(f * 2, t, 0.05) : bp.frequency.setValueAtTime(f * 2, t); t += len * beat; });
  [...parts.map((p) => p.o), vib, ns].forEach((o) => { o.start(at); o.stop(end + 0.4); }); return { g, end };
}
// Harmonium: reeds, slightly apart, through a soft filter
function reed(ms, at, dur, vol, dest, bright = 1100) {
  const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = bright; f.connect(g); g.connect(dest); const up = Math.min(0.5, dur * 0.3);
  g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + up); g.gain.setValueAtTime(vol, at + dur - up); g.gain.linearRampToValueAtTime(0.0001, at + dur);
  ms.forEach((m) => [-3, 3].forEach((c) => { const o = osc('sawtooth', hz(m), f); o.detune.value = c; o.start(at); o.stop(at + dur + 0.05); }));
}
function hit(f0, f1, at, dur, vol, dest, bend = 0.4) { const g = ctx.createGain(), o = osc('sine', f0, g); g.connect(dest); o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + dur * bend); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); o.start(at); o.stop(at + dur + 0.03); }
const tabla = {
  ge: (t, v, d) => hit(78, 104, t, 0.5, v, d, 0.25), // the left drum, pressed so it swells upward
  na: (t, v, d) => { hit(294, 293, t, 0.22, v * 0.5, d); hit(587, 586, t, 0.14, v * 0.3, d); },
  tin: (t, v, d) => { hit(294, 294, t, 0.5, v * 0.4, d); },
  ti: (t, v, d) => hit(420, 300, t, 0.05, v * 0.35, d),
};
const metal = (parts, at, dur, vol, dest) => parts.forEach(([f, a, k = 1]) => { const g = ctx.createGain(), o = osc('sine', f, g); g.connect(dest); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol * a, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + dur * k); o.start(at); o.stop(at + dur * k + 0.05); });
const manjira = (t, v, d) => metal([[2349, 1], [2361, 0.7], [5010, 0.25, 0.4]], t, 0.9, v, d);
const bell = (t, v, d, m = 62) => { const f = hz(m); metal([[f, 0.9], [f * 2, 0.8, 0.8], [f * 2.4, 0.5, 0.6], [f * 3, 0.4, 0.5], [f * 4.5, 0.2, 0.3], [f * 1.003, 0.6]], t, 3.6, v, d); };
const key = (m, t, dur, v, d) => metal([[hz(m), 1], [hz(m) * 2, 0.25, 0.5], [hz(m) * 3, 0.07, 0.3]], t, dur, v, d);

// ---------- pieces ----------
// Slow phrases that follow the raga: rise from Ni, rest on Ga and Ni, come home to Sa
const ALAP = [
  [[-1, 2], [1, 2], [2, 5]], [[2, 1], [3, 1], [4, 4], [2, 1], [1, 2]], [[-1, 1], [1, 1], [2, 1], [1, 2], [0, 5]],
  [[2, 1], [3, 1], [5, 2], [4, 4]], [[3, 1], [5, 1], [6, 5], [5, 1], [4, 2]], [[4, 1], [3, 1], [2, 3], [1, 1], [2, 1], [0, 4]],
  [[6, 2], [7, 5], [6, 1], [5, 1]], [[5, 1], [4, 2], [3, 1], [2, 2], [1, 1], [0, 4]],
];
const drone = (i, t, v = 0.2) => { if (i % 8 === 0) tanpura([SA - 5, SA, SA, SA - 12][(i / 8) % 4], t, v, bedOut); };
const keherwa = (i, t, v) => { const s = i % 16, h = () => 1 + (Math.random() - 0.5) * 0.16; if (s === 0) { tabla.ge(t, v * h(), bedOut); tabla.na(t, v * h(), bedOut); } if (s === 2) tabla.ge(t, v * 0.6 * h(), bedOut); if (s === 4) tabla.na(t, v * h(), bedOut); if (s === 6) tabla.ti(t, v * h(), bedOut); if (s === 8) tabla.na(t, v * 0.8 * h(), bedOut); if (s === 10) tabla.ti(t, v * 0.8 * h(), bedOut); if (s === 12) { tabla.ge(t, v * 0.8 * h(), bedOut); tabla.tin(t, v * h(), bedOut); } if (s === 14) tabla.na(t, v * 0.7 * h(), bedOut); };
const lead = (i, t, every, beat, v) => { if (i % every === 16) { const k = Math.floor(i / every) % ALAP.length; flute = bansuri(ALAP[k], t, beat, v, bedOut); } };
const BEDS = {
  calm: { bpm: 62, play(i, t) { drone(i, t); lead(i, t, 64, 0.62, 0.11); if (i % 64 === 0) reed([SA - 12, SA - 5], t, 14, 0.012, bedOut, 700); if (i >= 128) keherwa(i, t, 0.1); if (i >= 128 && i % 16 === 8) manjira(t, 0.012, bedOut); } },
  read: { bpm: 60, play(i, t) { drone(i, t, 0.17); } },
  think: { bpm: 66, play(i, t) { drone(i, t, 0.15); keherwa(i, t, 0.09 + heat * 0.06); if (heat > 0.5 && i % 8 === 4) manjira(t, 0.012, bedOut); if (i % 64 === 0) reed([SA - 12, SA - 5, i % 128 ? SA - 3 : SA], t, 14, 0.011, bedOut, 800); } },
  hush: { bpm: 60, play(i, t) { if (i % 16 === 0) tanpura(SA - 12, t, 0.18, bedOut); if (i % 8 === 0) tabla.ge(t, 0.16, bedOut); } },
  bright: { bpm: 84, play(i, t) { drone(i, t, 0.15); keherwa(i, t, 0.17); if (i % 8 === 4) manjira(t, 0.02, bedOut); lead(i, t, 48, 0.4, 0.1); if (i % 32 === 0) reed(i % 64 ? [SA - 5, SA - 1, SA + 2] : [SA - 12, SA - 5, SA], t, 5.6, 0.013, bedOut, 1200); } },
};
export function setHeat(h) { heat = h; }
export function play(name) {
  if (bed === name || !ctx) return; bed = name;
  if (bedOut) { const o = bedOut; o.gain.cancelScheduledValues(ctx.currentTime); o.gain.setTargetAtTime(0, ctx.currentTime, 0.5); setTimeout(() => o.disconnect(), 4000); }
  bedOut = ctx.createGain(); bedOut.connect(BEDS[name] && BEDS[name].game ? fxBus : musicBus); bedOut.gain.setValueAtTime(0.0001, ctx.currentTime); bedOut.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.6);
  step = 0; nextAt = ctx.currentTime + 0.15; heat = 0;
  timer ||= setInterval(() => { if (!bed || !ready()) return; const b = BEDS[bed], d = 60 / (b ? b.bpm * (b.game ? 1 + heat * 0.25 : 1) : 60) / 4; if (nextAt < ctx.currentTime - 0.5) nextAt = ctx.currentTime + 0.05; while (b && nextAt < ctx.currentTime + 1.2) { b.play(step++, nextAt); nextAt += d; } }, 100);
}
// The suspense under a question: a heartbeat, a low pulse and a slowly climbing line. It quickens as time runs out.
BEDS.suspense = { game: true, bpm: 92, play(i, t) {
  const s = i % 16;
  if (i % 64 === 0) reed([38, 45], t, 10.2, 0.03, bedOut, 420);
  if (s === 0 || s === 3) hit(70, 42, t, 0.32, s ? 0.3 : 0.45, bedOut, 0.6);
  if (s % 4 === 2) hit(147, 146, t, 0.16, 0.09 + heat * 0.08, bedOut);
  if (s % (heat > 0.5 ? 2 : 4) === 0) key([74, 77, 76, 81, 74, 77, 79, 76][(i >> 2) % 8], t, 0.5, 0.025 + heat * 0.035, bedOut);
} };
// Waiting and in-between: a light, expectant pulse with a turning arpeggio
BEDS.lounge = { game: true, bpm: 100, play(i, t) {
  const s = i % 16, ch = [[38, 62, 65, 69], [34, 58, 62, 65], [36, 60, 64, 67], [33, 57, 61, 64]][(i >> 4) % 4];
  if (s === 0) reed(ch.slice(1), t, 2.5, 0.012, bedOut, 900);
  if (s === 0 || s === 8) hit(62, 44, t, 0.3, 0.3, bedOut, 0.6);
  if (s % 8 === 4) hit(180, 160, t, 0.08, 0.1, bedOut);
  if (s % 4 === 2) key(ch[0], t, 0.35, 0.09, bedOut);
  if (s % 2 === 0) key(ch[1 + [0, 1, 2, 1, 0, 2, 1, 2][s >> 1]] + 12, t, 0.45, 0.028, bedOut);
} };
// The question is being read, or an answer is locked: a held note and a slow heartbeat
BEDS.tension = { game: true, bpm: 60, play(i, t) {
  const s = i % 8;
  if (i % 32 === 0) reed([38, 45, 50], t, 8.2, 0.022, bedOut, 380);
  if (s === 0) hit(64, 40, t, 0.4, 0.34, bedOut, 0.6); if (s === 2) hit(58, 38, t, 0.3, 0.2, bedOut, 0.6);
  if (i % 16 === 12) key(86, t, 1.4, 0.02, bedOut);
} };
// Winners: brass, drums and bells going round
BEDS.celebrate = { game: true, bpm: 112, play(i, t) {
  const s = i % 16, ch = [[50, 62, 66, 69], [55, 62, 67, 71], [57, 61, 64, 69], [50, 62, 66, 74]][(i >> 4) % 4];
  if (s === 0 || s === 6) reed(ch, t, s ? 0.7 : 0.55, 0.026, bedOut, 2400);
  if (s % 4 === 0) hit(96, 42, t, 0.35, 0.34, bedOut, 0.5);
  if (s % 8 === 4) { hit(220, 180, t, 0.12, 0.2, bedOut); manjira(t, 0.02, bedOut); }
  if (s % 2 === 0) key(ch[1 + ((s >> 1) % 3)] + 12, t, 0.5, 0.05, bedOut);
} };
export const beds = Object.keys(BEDS);
const S = (f) => () => { if (ready()) f(ctx.currentTime + 0.02, fxBus); };
const brass = (ms, t, dur, d, vol = 0.05, bright = 1900) => reed(ms, t, dur, vol, d, bright);
const boom = (t, d, v = 0.7) => { hit(110, 36, t, 1.1, v, d, 0.5); };
const rise = (t, d, from = 62, steps = 8, gap = 0.06) => { for (let i = 0; i < steps; i++) key(from + [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24][i % 11], t + i * gap, 0.7, 0.08, d); };
export const sting = {
  open: S((t, d) => { boom(t, d); brass([50, 57, 62, 65], t, 0.9, d); brass([46, 53, 58, 62], t + 0.9, 0.9, d); brass([48, 55, 60, 64], t + 1.8, 0.8, d); boom(t + 2.6, d, 0.8); brass([50, 57, 62, 66, 69], t + 2.6, 2.6, d, 0.05, 2600); rise(t + 2.6, d, 74, 9); manjira(t + 2.7, 0.06, d); }),
  spot: S((t, d) => { boom(t, d, 0.55); brass([50, 57, 62], t + 0.05, 1.4, d, 0.045); rise(t + 0.3, d, 62, 6, 0.09); }),
  ask: S((t, d) => { boom(t, d, 0.5); brass([38, 50], t, 0.5, d, 0.06, 900); brass([39, 51], t + 0.45, 0.5, d, 0.06, 900); brass([38, 50, 57], t + 0.95, 1.6, d, 0.05, 1200); }),
  option: S((t, d) => rise(t, d, 62, 8, 0.08)),
  lock: S((t, d) => { boom(t, d, 0.85); brass([38, 50, 56, 62], t, 3.2, d, 0.045, 800); [0, 0.55, 1.1, 1.65].forEach((x, i) => hit(73 + i * 6, 72, t + 0.5 + x, 0.3, 0.25, d)); }),
  life: S((t, d) => { rise(t, d, 74, 8, 0.05); manjira(t + 0.45, 0.05, d); }),
  correct: S((t, d) => { boom(t, d, 0.6); [62, 66, 69, 74, 78, 81, 86].forEach((m, i) => key(m, t + i * 0.07, 1.4, 0.14, d)); brass([50, 57, 62, 66], t + 0.5, 1, d, 0.055, 2800); brass([55, 59, 62, 67], t + 1.1, 0.5, d, 0.055, 2800); brass([50, 62, 66, 69, 74], t + 1.55, 2.2, d, 0.055, 3000); bell(t + 1.55, 0.14, d, 74); manjira(t + 1.6, 0.07, d); }),
  wrong: S((t, d) => { brass([53, 56, 59], t, 0.6, d, 0.06, 1200); brass([52, 55, 58], t + 0.55, 0.6, d, 0.06, 1000); brass([45, 51, 54], t + 1.1, 2.2, d, 0.065, 700); boom(t + 1.1, d, 0.8); }),
  pass: S((t, d) => key(86, t, 0.12, 0.07, d)),
  tick: S((t, d) => { key(81, t, 0.18, 0.12, d); hit(90, 60, t, 0.15, 0.3, d); }),
  win: S((t, d) => { [0, 0.9, 1.8].forEach((x, i) => { boom(t + x, d, 0.6); brass([[50, 57, 62, 66], [55, 59, 62, 67], [57, 61, 64, 69]][i], t + x, 0.85, d, 0.05, 2600); }); brass([50, 62, 66, 69, 74, 78], t + 2.7, 3.8, d, 0.045, 3000); rise(t + 2.7, d, 74, 11, 0.09); bell(t + 2.7, 0.13, d, 74); [2.7, 3.2, 3.7].forEach((x) => manjira(t + x, 0.05, d)); }),
  count: S((t, d) => [0, 0.25, 0.5, 0.75].forEach((x, i) => key(74 + i * 3, t + x, 0.3, 0.09, d))),
};
