// All the sound of the evening, played by the console computer and nowhere else.
import * as music from './music.js';
import { INTRO_MS } from './clip.js';
import { ROLL_MS, STEP_MS } from './yatra.js';
import { MORE_BY } from './more/ids.js';
import { moreBed, moreCue } from './more/sound.js';

export const CUES = [['open', 'Intro'], ['ask', 'Next question'], ['suspense', 'Suspense'], ['lock', 'Lock'], ['correct', 'Correct'], ['wrong', 'Wrong']];

// your own recordings can replace any cue; they are kept in this browser
const db = () => new Promise((ok, no) => { const r = indexedDB.open('phx_cues', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('f', mode), q = fn(t.objectStore('f')); t.oncomplete = () => ok(q.result); t.onerror = () => no(t.error); }); };

export class Sound {
  constructor() {
    this.a = null; this.prev = null; this.files = {}; this.playing = []; this.loop = null; this.spins = []; this.changed = () => {}; this.clip = null; this.clipUntil = 0; this.song = null; this.gains = {};
    CUES.forEach(([k]) => tx('readonly', (s) => s.get(k)).then((f) => { if (f) { this.files[k] = f; this.changed(); } }).catch(() => {}));
  }
  async unlock() { if (music.ready()) return; if (await music.unlock() && this.a) { music.level(this.a); this.bed(this.prev); } }
  setFile(k, f) { if (f) { this.files[k] = f; tx('readwrite', (s) => s.put(f, k)).catch(() => {}); } else { delete this.files[k]; tx('readwrite', (s) => s.delete(k)).catch(() => {}); } this.changed(); }
  audio(k, loop) {
    const e = new Audio(URL.createObjectURL(this.files[k])); e.loop = !!loop; e.volume = this.a.mute ? 0 : this.a.fx; e.play().catch(() => {});
    e.onended = () => { URL.revokeObjectURL(e.src); this.playing = this.playing.filter((x) => x !== e); }; this.playing.push(e); return e;
  }
  cue(k) {
    if (k === 'suspense') { if (this.files.suspense) { this.loop ||= this.audio('suspense', true); music.play('off'); } else music.play('suspense'); return; }
    if (this.files[k]) return this.audio(k);
    if (k === 'open' && this.clip?.play()) { this.clipUntil = Date.now() + INTRO_MS; music.play('off'); clearTimeout(this.after); this.after = setTimeout(() => { this.clipUntil = 0; if (this.prev) this.bed(this.prev); }, INTRO_MS); return; }
    music.sting[k]?.();
  }
  // the kirtan to be guessed: plays while its question is open, and keeps its place through a pause
  track(url) {
    if (!url) { this.song?.pause(); return; }
    if (this.song?.dataset.url !== url) { this.song?.pause(); this.song = new Audio(url); this.song.dataset.url = url; }
    this.even(url); this.songLevel(); if (this.song.paused && !this.song.ended) this.song.play().catch(() => {});
  }
  songLevel() { if (this.song) this.song.volume = this.a.mute ? 0 : this.a.fx * (this.gains[this.song.dataset.url] ?? 1); }
  // some recordings are much louder than others, so a loud one is turned down to match the rest
  async even(url) {
    if (url in this.gains) return; this.gains[url] = 1;
    try {
      const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext, d = (await new AC(1, 1, 44100).decodeAudioData(await (await fetch(url)).arrayBuffer())).getChannelData(0);
      let sq = 0; for (let i = 0; i < d.length; i += 7) sq += d[i] * d[i];
      this.gains[url] = Math.min(1, 0.075 / Math.sqrt(sq / Math.ceil(d.length / 7))) || 1; this.songLevel();
    } catch { /* leave it at full volume */ }
  }
  replay() { if (this.song) { this.song.currentTime = 0; this.song.play().catch(() => {}); } }
  endLoop() { if (this.loop) { this.loop.pause(); this.playing = this.playing.filter((x) => x !== this.loop); this.loop = null; } }
  stopAll() { this.endLoop(); this.song?.pause(); this.clip?.stop(); this.clipUntil = 0; clearTimeout(this.after); this.playing.forEach((e) => e.pause()); this.playing = []; this.spins.forEach(clearTimeout); music.play('off'); }
  level(a) { this.a = { ...a }; music.level(a); this.clip?.level(a.mute ? 0 : a.fx); this.songLevel(); this.playing.forEach((e) => { e.volume = a.mute ? 0 : a.fx; }); }
  // what should be playing underneath right now
  bed(S) {
    const g = S && S.game, live = g && !S.hold && ((g.step === 'answer' && !g.huddle && g.clock.run) || (g.step === 'blive' && g.bonus.clock.run));
    if (live && g.kind === 'kirtan') { this.endLoop(); return music.play('off'); }
    if (live) return this.cue('suspense');
    this.endLoop();
    if (g && this.clipUntil > Date.now()) { if (g.step === 'intro' || g.step === 'bjoin') return music.play('off'); this.clip.stop(); this.clipUntil = 0; clearTimeout(this.after); }
    if (!g) { if (S?.finale && !S.hold) return this.afterFanfare(); clearTimeout(this.finalAt); this.finalAt = 0; return music.play('calm'); }
    if (S.hold) return music.play('off');
    if (MORE_BY[g.id] && g.step !== 'final') { clearTimeout(this.finalAt); this.finalAt = 0; this.endLoop(); return music.play(moreBed(g)); }
    const bed = { intro: 'lounge', join: 'lounge', category: 'lounge', round: 'lounge', ready: 'lounge', read: 'tension', answer: 'tension', locked: 'tension', bjoin: 'lounge', bclosed: 'tension', scores: 'lounge', final: 'celebrate', roll: 'lounge', move: 'lounge', ladder: 'lounge', slid: 'lounge', snake: 'tension', gift: 'tension' }[g.step] || 'off';
    if (g.step === 'final') return this.afterFanfare();
    clearTimeout(this.finalAt); this.finalAt = 0;
    music.play(bed);
  }
  // let the fanfare finish before the music comes in
  afterFanfare() {
    if (this.finalAt === 'on') return music.play('celebrate');
    this.finalAt ||= setTimeout(() => { this.finalAt = 'on'; if (this.prev?.game?.step === 'final' || (!this.prev?.game && this.prev?.finale)) music.play('celebrate'); }, 6000);
    music.play('off');
  }
  heat(sec, huddle, step) { if (!huddle) music.setHeat(Math.max(0, 1 - sec / (step === 'blive' ? 20 : 60))); if (sec > 0 && sec <= (huddle ? 3 : step === 'blive' ? 5 : 10)) music.sting.tick(); }
  // clicks as the wheel passes each category, in step with the picture on the projector
  wheel(g, now) {
    const to = 360 * 5 - g.cats.findIndex((c) => c.id === g.spin.to) * 45, from = -g.spin.from * 45, total = to - from, T = g.spin.T - 700;
    this.spins = Array.from({ length: Math.floor(total / 45) }, (_, i) => setTimeout(() => this.a && !this.a.mute && music.sting.pass(), Math.max(0, g.spin.at + T * (1 - Math.cbrt(1 - (45 * i + 22) / total)) - now)));
  }
  // S is the public state; called each time it changes
  update(S, now) {
    const p = this.prev; this.prev = S; this.level(S.audio); this.bed(S);
    const x = p && p.game, y = S.game; if (p && !y && S.finale && !p.finale) return this.cue('win'); if (!p || !y || S.hold) return;
    if (MORE_BY[y.id]) { const k = moreCue(x, y); if (k === 'pass') music.sting.pass(); else if (k) this.cue(k); return; }
    if (y.id === 'guess') {
      if (x && x.step === y.step && x.round === y.round && x.qn === y.qn) return;
      // the intro clip belongs to the quiz, so this game opens with our own fanfare
      if (y.step === 'intro') return music.sting.open?.();
      const k = { round: 'spot', blive: y.kind === 'kirtan' ? null : 'ask', bclosed: 'lock', bresult: y.bonus?.res?.right ? 'correct' : 'wrong', scores: 'count', final: 'win' }[y.step];
      if (k) this.cue(k);
      return;
    }
    if (y.id === 'yatra') {
      if (x && x.step === y.step && x.team === y.team && x.round === y.round && x.q?.id === y.q?.id) return;
      // the intro clip belongs to the quiz, so this game opens with our own fanfare
      if (y.step === 'intro') return music.sting.open?.();
      const k = { roll: 'spot', read: 'ask', answer: x?.step === 'read' ? 'option' : null, locked: 'lock', reveal: y.res && (y.res.ok ? 'correct' : 'wrong'), snake: 'wrong', ladder: 'correct', final: 'win' }[y.step];
      // one soft click for each tile walked
      if (y.step === 'move') {
        const click = (ms) => setTimeout(() => this.a && !this.a.mute && music.sting.pass(), Math.max(0, y.move.at + ms - now));
        this.spins = [...[0, 90, 180, 290, 410, 550, 720, 920].map(click), ...Array.from({ length: y.move.to - y.move.from }, (_, i) => click(ROLL_MS + i * STEP_MS))];
      }
      if (k) this.cue(k);
      return;
    }
    const key = (g) => g && [g.step, g.round, g.ti, g.q && g.q.id].join();
    if (key(x) === key(y)) { if (y.step === 'answer' && (y.removed.length !== x.removed.length || (y.huddle && !x.huddle))) this.cue('life'); return; }
    if (y.step === 'spin') return this.wheel(y, now);
    const was = x && x.step;
    const k = { intro: 'open', ready: 'spot', read: 'ask', answer: was === 'read' ? 'option' : null, locked: was === 'answer' ? 'lock' : null, reveal: y.res && (y.res.ok ? 'correct' : 'wrong'), bjoin: 'open', blive: 'ask', bclosed: 'lock', bresult: 'correct', scores: 'count', final: 'win' }[y.step];
    if (k) this.cue(k);
  }
}
