// The whole evening: teams, scores, which game is on, undo. Runs only in the gamemaster window.
// To add a game: write a class like HotSeat and list it in GAMES.
import { HotSeat } from './hotseat.js';
import { BigGuess, ROUND } from './guess.js';
import { Yatra } from './yatra.js';
import { MORE_GAMES } from './more/rules.js';

export const TEAMS = [
  { id: 0, name: 'Aagna', color: '#FF9F5A' },
  { id: 1, name: 'Upasana', color: '#6CB2FF' },
  { id: 2, name: 'Dharma', color: '#3FD9C4' },
  { id: 3, name: 'Gyan', color: '#FF8CC3' },
  { id: 4, name: 'Vairagya', color: '#B7A2FF' },
  { id: 5, name: 'Bhakti', color: '#B5E55A' },
];
export const GAMES = { [HotSeat.id]: HotSeat, [BigGuess.id]: BigGuess, [Yatra.id]: Yatra, ...MORE_GAMES };
const NO_UNDO = new Set(['audio', 'hold', 'identify', 'release', 'select', 'undo']);
// what each team had when a game began, so the game can show its own winner
const opening = (game, teams) => { if (game.s.id in MORE_GAMES) game.s.start = Object.fromEntries(teams.map((t) => [t.id, t.score])); };
const clone = (o) => JSON.parse(JSON.stringify(o));

export class Show {
  constructor({ bank, saved = null, now = Date.now, rng = Math.random }) {
    this.bank = bank; this.now = now; this.rng = rng; this.hist = []; this.used = []; this.log = [];
    this.seen = {}; this.screen = null; this.players = {};
    this.s = { v: 0, phase: 'lobby', hold: false, teams: TEAMS.map((t) => ({ ...t, score: 0, playing: true, on: 0 })), audio: { src: 'baps', on: true, music: 0.55, fx: 0.7, mute: false }, ping: null, joined: {} };
    this.game = null;
    if (saved) this.load(saved, true);
  }
  team(id) { return this.s.teams[id]; }
  playing() { return this.s.teams.filter((t) => t.playing); }
  touch() { this.s.v++; this.dirty = true; }

  serialize() { return { s: this.s, used: this.used, players: this.players, game: this.game ? { id: this.game.s.id, ...this.game.serialize() } : null }; }
  load(d, frozen) {
    d = clone(d); const v = this.s.v;
    this.s = d.s; this.s.v = Math.max(v, d.s.v || 0); this.used = d.used || []; this.players = d.players || {};
    this.game = d.game ? new GAMES[d.game.id]({ show: this, bank: this.bank, saved: d.game }) : null;
    if (frozen && this.game) this.game.freeze();
    this.touch();
  }
  snap(label) {
    // clocks are stored stopped, with the time that was left at this moment
    const d = clone(this.serialize()), t = this.now();
    if (d.game) for (const c of [d.game.s.clock, d.game.s.huddle, d.game.s.bonus && d.game.s.bonus.clock]) if (c && c.run) { c.left = Math.max(0, c.end - t); c.run = false; }
    this.hist.push({ label, d }); if (this.hist.length > 40) this.hist.shift();
  }
  note(t) { this.log.unshift({ at: this.now(), t }); if (this.log.length > 80) this.log.pop(); }

  cmd(name, a) {
    const undoable = !NO_UNDO.has(name);
    if (undoable) this.snap(name);
    const ok = this.run(name, a);
    if (!ok && undoable) this.hist.pop();
    if (ok) this.touch();
    return !!ok;
  }
  run(name, a) {
    const s = this.s;
    switch (name) {
      case 'start': {
        const G = GAMES[a.id]; if (!G || this.playing().length < 2) return false;
        if (this.game?.h?.used) this.used = this.game.h.used;
        try { this.game = new G({ show: this, bank: this.bank, opts: { ...a, used: this.used } }); } catch { return false; } opening(this.game, this.playing()); s.phase = 'game'; s.hold = false; s.finale = false; this.note(`${G.title} started`); return true;
      }
      case 'endGame': if (!this.game) return false; this.used = this.game.h.used; this.game = null; s.phase = 'lobby'; this.note('Back to the lobby'); return true;
      // tonight's overall result, shown from the lobby once the games are done
      case 'finale': if (this.game || !s.teams.some((t) => t.score)) return false; s.finale = !s.finale; return true;
      case 'playing': if (this.game) return false; this.team(a.team).playing = a.on; return true;
      case 'score': { const t = this.team(a.team); t.score = Math.max(0, t.score + a.delta); this.note(`${t.name} ${a.delta > 0 ? '+' : ''}${a.delta} by hand`); return true; }
      case 'audio': Object.assign(s.audio, a); return true;
      case 'hold': s.hold = !s.hold; return true;
      case 'identify': s.ping = { team: a, at: this.now() }; return true;
      case 'release': s.release = { team: a, at: this.now() }; return true;
      case 'undo': { const h = this.hist.pop(); if (!h) return false; const keep = { audio: s.audio, hold: s.hold, on: s.teams.map((t) => t.on) }, players = this.players; this.load(h.d); this.players = players; this.s.audio = keep.audio; this.s.hold = keep.hold; this.s.teams.forEach((t, i) => { t.on = keep.on[i]; }); this.note('Undid the last step'); return true; }
      case 'reset': s.teams.forEach((t) => { t.score = 0; }); this.used = []; this.game = null; s.phase = 'lobby'; s.finale = false; this.note('Everything reset'); return true;
      default: {
        if (!this.game) return false;
        const step = this.game.s.step, ok = this.game.cmd(name, a);
        if (ok) this.describe(name, step);
        return ok;
      }
    }
  }
  describe(name, from) {
    const g = this.game.s;
    if (g.id === 'yatra') {
      const n = this.team(g.team).name;
      if (g.step === 'move' && from === 'roll') this.note(`${n} rolled ${g.dice[0]} + ${g.dice[1]} = ${g.die}`);
      else if (g.step === 'slid') this.note(`${g.snake.name}: ${g.out}`);
      else if (g.step === 'ladder' && from !== 'ladder') this.note(`${n} found the ladder of ${g.ladder.name}`);
      else if (g.step === 'reveal' && from === 'locked') this.note(g.res.ok ? `${n} correct, +${g.res.pts}` : `${n} ${g.res.none ? 'gave no answer' : 'wrong'}`);
      return;
    }
    if (g.id in MORE_GAMES) { if (g.step !== from) this.note(`${g.title}: ${g.step === 'final' ? 'finished' : g.id === 'memory' ? `round ${g.part}, ${g.step}` : `${g.qn + 1}, ${g.step}`}`); return; }
    if (g.id === 'guess') {
      if (g.step === 'round' && from !== 'round') this.note(`Round ${g.round + 1}: ${ROUND[g.kind].name}`);
      else if (g.step === 'bclosed' && from === 'blive') this.note(`Question ${g.qn + 1}: ${Object.keys(g.bonus.got).length} phones answered`);
      else if (g.step === 'bresult' && from === 'bclosed') this.note(`${g.bonus.res.right} of ${g.bonus.res.of} got it right`);
      return;
    }
    const n = this.team(g.team).name;
    if (g.step === 'round' && from !== 'round') this.note(`Round ${g.round + 1}: ${g.cat.name}`);
    else if (g.step === 'locked' && from === 'answer') this.note(g.locked == null ? `${n} ran out of time` : `${n} locked ${'ABCD'[g.locked]}`);
    else if (g.step === 'bjoin' && from === 'scores') this.note(`Bonus round ${g.bonus.n}`);
    else if (g.step === 'bclosed' && from === 'blive') this.note(`Answers closed, ${Object.keys(g.bonus.got).length} phones answered`);
    else if (g.step === 'scores' && from === 'bresult') this.note('Bonus points added');
    else if (g.step === 'reveal' && from === 'locked') this.note(g.res.ok ? `${n} correct, +${g.res.pts}` : `${n} ${g.res.none ? 'gave no answer' : 'wrong'}`);
    else if (name === 'swap') this.note(`Question swapped for ${n}`);
    else if (name === 'life') this.note(`${n} used ${this.game.s.huddle ? 'Ask your team' : '50:50'}`);
  }
  // Phones that joined the bonus round. A phone silent for a minute is not counted.
  roster(teams) { const t = this.now(); return Object.fromEntries(Object.entries(this.players).filter(([, p]) => t - p.at < 60000 && teams.includes(p.team)).map(([id, p]) => [id, p.team])); }
  countPhones() {
    const n = {}; Object.values(this.roster(this.playing().map((t) => t.id))).forEach((t) => { n[t] = (n[t] || 0) + 1; });
    if (JSON.stringify(n) !== JSON.stringify(this.s.joined)) { this.s.joined = n; this.touch(); }
  }
  // Messages from laptops, phones and the projector
  handle(m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'here') {
      if (m.role === 'screen') { this.screen = { at: this.now() }; return; }
      if (m.role === 'team' && this.s.teams[m.team]) { this.seen[m.dev] = { team: m.team, at: this.now() }; this.presence(); }
      return;
    }
    if (m.t === 'player') {
      if (typeof m.pid === 'string' && m.pid.length < 40 && this.s.teams[m.team] && (this.players[m.pid] || Object.keys(this.players).length < 400)) { this.players[m.pid] = { team: m.team, at: this.now() }; this.countPhones(); }
      return;
    }
    if (m.t === 'ans') { if (this.game && this.game.answer(m)) this.touch(); return; }
    if (this.game && ['sel', 'lock', 'life', 'roll', 'gift', 'g'].includes(m.t)) {
      const from = this.game.s.step; if (m.t !== 'sel') this.snap('team ' + m.t);
      if (this.game.team(m)) { this.describe(m.t, from); this.touch(); } else if (m.t !== 'sel') this.hist.pop();
    }
  }
  presence() {
    const n = this.s.teams.map(() => 0), t = this.now();
    for (const [d, x] of Object.entries(this.seen)) { if (t - x.at > 8000) delete this.seen[d]; else n[x.team]++; }
    this.s.teams.forEach((x, i) => { if (x.on !== n[i]) { x.on = n[i]; this.touch(); } });
  }
  tick() {
    this.presence(); this.countPhones();
    if (!this.game) return;
    const from = this.game.s.step;
    if (this.game.tick()) { this.describe('tick', from); this.touch(); }
  }
  pub() { return { ...this.s, game: this.game ? this.game.s : null }; }
}
