// Akshardham Yatra: snakes and ladders. A team rolls, moves, and answers the question where it lands.
// Pure rules, runs only in the console. `s` is public, `h` holds the answers.
import { clock, leftOf } from './hotseat.js';

export const FINISH = 100;
export const CORRECT = 100, ARRIVE = 500;
export const ROLL_MS = 1200, STEP_MS = 260, SETTLE_MS = 900;
export const LADDERS = [[4, 25, 'Seva'], [13, 46, 'Niyam'], [33, 49, 'Katha'], [42, 63, 'Bhakti'], [50, 69, 'Das-bhav'], [62, 81, 'Samp'], [74, 92, 'Nishtha']];
// head, tail, name, what it costs
export const SNAKES = [
  [99, 78, 'Maya', 'Lose 300 points'],
  [87, 57, 'Maan', 'Half your Yatra points are shared among the other teams'],
  [66, 48, 'Kusang', 'One member answers your next question alone'],
  [56, 35, 'Lobh', 'Give 200 points to the team with the least'],
  [44, 17, 'Krodh', 'Lose 200 points'],
  [38, 2, 'Irshya', 'Gift 100 points to a team of your choice'],
  [27, 5, 'Aalas', 'Miss your next turn'],
];
export const QUESTION_STEPS = ['read', 'answer', 'locked', 'reveal'];
const CATS = ['satsang', 'mandirs', 'scriptures'];
const shuffle = (a, rng) => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const stop = (c, now) => { if (c && c.run) { c.left = leftOf(c, now); c.run = false; } };
const go = (c, now) => { if (!c.run) { c.end = now + c.left; c.run = true; } };

export class Yatra {
  static id = 'yatra';
  static title = 'Akshardham Yatra';

  // opts.extra: the questions in src/data/yatra.json
  constructor({ show, bank, saved, opts = {} }) {
    this.show = show; this.bank = bank;
    if (saved) { this.s = saved.s; this.h = saved.h; return; }
    const teams = show.playing().map((t) => t.id), each = (v) => Object.fromEntries(teams.map((t) => [t, v]));
    const extra = (opts.extra || []).map((q) => ({ id: q.id, cat: 'satsang', text: q.q, img: q.img || null, options: q.options, answer: q.answer, explain: q.explain || '', review: /reviewer/i.test(q.status || '') }));
    this.s = {
      id: Yatra.id, title: Yatra.title, step: 'intro', teams, order: shuffle(teams, show.rng), ti: 0, team: null, round: 0,
      rounds: Math.max(1, Math.min(30, opts.turns || 6)), secs: Math.max(15, Math.min(180, opts.secs || 45)),
      pos: each(1), earned: each(0), skip: each(false), alone: each(false), die: 0, dice: [0, 0], move: null, snake: null, ladder: null, out: '', missed: '', arrived: null,
      q: null, clock: null, sel: null, locked: null, res: null, removed: [], solo: false, before: {},
      start: Object.fromEntries(teams.map((t) => [t, show.team(t).score])),
    };
    this.s.team = this.s.order[0];
    this.h = { used: [...(opts.used || [])], extra, q: null, correct: null, opts: null };
  }
  get now() { return this.show.now(); }
  name(t = this.s.team) { return this.show.team(t).name; }

  // Points won in this game only can be taken back, so a snake never touches the earlier games.
  give(t, n) { this.show.team(t).score += n; this.s.earned[t] += n; }
  take(t, n) { const v = Math.max(0, Math.min(n, this.s.earned[t], this.show.team(t).score)); this.show.team(t).score -= v; this.s.earned[t] -= v; return v; }

  roll() {
    const s = this.s; if (s.step !== 'roll') return false;
    const dice = [0, 1].map(() => 1 + Math.floor(this.show.rng() * 6)), die = dice[0] + dice[1], from = s.pos[s.team], to = Math.min(FINISH, from + die);
    s.dice = dice; s.die = die; s.pos[s.team] = to; s.missed = '';
    s.move = { at: this.now, from, to, T: ROLL_MS + (to - from) * STEP_MS + SETTLE_MS };
    s.step = 'move'; return true;
  }
  land() {
    const s = this.s, at = s.pos[s.team], snake = SNAKES.find((x) => x[0] === at), ladder = LADDERS.find((x) => x[0] === at);
    if (at >= FINISH) { this.give(s.team, ARRIVE); s.arrived = s.team; s.step = 'final'; }
    else if (snake) { s.snake = { from: snake[0], to: snake[1], name: snake[2], text: snake[3] }; s.step = 'snake'; }
    else if (ladder) { s.ladder = { from: ladder[0], to: ladder[1], name: ladder[2] }; s.step = 'ladder'; }
    else this.ask();
    return true;
  }

  // Satsang first. Other categories only if those run out.
  draw() {
    const H = this.h, all = [...this.bank, ...H.extra], free = (list) => list.filter((q) => !H.used.includes(q.id));
    const satsang = all.filter((q) => CATS.includes(q.cat));
    let pool = free(satsang); if (!pool.length) pool = free(all); if (!pool.length) pool = satsang.filter((q) => q.id !== H.q?.id);
    const q = pool[Math.floor(this.show.rng() * pool.length)];
    H.used.push(q.id); return q;
  }
  ask() {
    const s = this.s, q = this.draw(), order = shuffle([0, 1, 2, 3], this.show.rng);
    this.h.q = q; this.h.correct = order.indexOf(q.answer); this.h.opts = order.map((i) => q.options[i]);
    s.q = { id: q.id, text: q.text, img: q.img || null, opts: null };
    s.clock = clock(s.secs * 1000); s.sel = null; s.locked = null; s.res = null; s.step = 'read';
    s.solo = s.alone[s.team]; s.alone[s.team] = false;
  }
  select(c) { const s = this.s; if (s.step !== 'answer' || !(c >= 0 && c < 4) || s.sel === c) return false; s.sel = c; return true; }
  lock(by = 'team') {
    const s = this.s; if (s.step !== 'answer' || (s.sel == null && by !== 'time')) return false;
    stop(s.clock, this.now); s.locked = s.sel; s.lockedBy = by; s.step = 'locked'; return true;
  }
  reveal() {
    const s = this.s, ok = s.locked != null && s.locked === this.h.correct;
    if (ok) this.give(s.team, CORRECT);
    s.res = { correct: this.h.correct, ok, pts: ok ? CORRECT : 0, none: s.locked == null, explain: this.h.q.explain };
    s.step = 'reveal';
  }

  punish() {
    const s = this.s, t = s.team, name = s.snake.name, others = s.teams.filter((x) => x !== t), score = (x) => this.show.team(x).score;
    if (name === 'Irshya') { s.step = 'gift'; return; }
    if (name === 'Maya') s.out = `${this.name()} lose ${this.take(t, 300)} points.`;
    if (name === 'Krodh') s.out = `${this.name()} lose ${this.take(t, 200)} points.`;
    if (name === 'Maan') {
      const each = Math.floor(s.earned[t] / 2 / others.length);
      this.take(t, each * others.length); others.forEach((x) => this.give(x, each));
      s.out = each ? `Every other team gets ${each} points.` : 'No Yatra points to share yet.';
    }
    if (name === 'Lobh') { const low = others.reduce((a, x) => (score(x) < score(a) ? x : a)), v = this.take(t, 200); this.give(low, v); s.out = v ? `${this.name(low)} receive ${v} points.` : 'No Yatra points to give yet.'; }
    if (name === 'Kusang') { s.alone[t] = true; s.out = 'Their next question is for one member alone.'; }
    if (name === 'Aalas') { s.skip[t] = true; s.out = `${this.name()} miss their next turn.`; }
    this.slide();
  }
  gift(to) {
    const s = this.s; if (s.step !== 'gift' || to === s.team || !s.teams.includes(to)) return false;
    const v = this.take(s.team, 100); this.give(to, v); s.out = v ? `${this.name(to)} receive ${v} points.` : 'No Yatra points to gift yet.';
    this.slide(); return true;
  }
  slide() { const s = this.s; s.pos[s.team] = s.snake.to; s.step = 'slid'; }

  nextTurn() {
    const s = this.s; s.q = null; s.clock = null; s.sel = null; s.locked = null; s.res = null; s.snake = null; s.ladder = null; s.move = null; s.out = ''; s.die = 0; s.dice = [0, 0]; this.h.correct = null;
    const missed = [];
    for (;;) {
      s.ti++; if (s.ti >= s.order.length) { s.ti = 0; s.round++; }
      if (s.round >= s.rounds) { s.step = 'final'; return; }
      s.team = s.order[s.ti];
      if (!s.skip[s.team]) break;
      s.skip[s.team] = false; missed.push(this.name());
    }
    s.missed = missed.length ? `${missed.join(' and ')} missed a turn (Aalas).` : '';
    s.step = 'roll';
  }

  next() {
    const s = this.s;
    switch (s.step) {
      case 'intro': s.step = 'roll'; break;
      case 'move': return this.land();
      case 'snake': this.punish(); break;
      case 'ladder': s.pos[s.team] = s.ladder.to; this.ask(); break;
      case 'read': s.q.opts = this.h.opts; s.step = 'answer'; go(s.clock, this.now); break;
      case 'locked': this.reveal(); break;
      case 'reveal': case 'slid': this.nextTurn(); break;
      default: return false;
    }
    return true;
  }
  primary() {
    const s = this.s, last = s.round + 1 >= s.rounds && s.ti + 1 >= s.order.length, onward = { label: last ? 'Show the winner' : 'Next team', cmd: 'next' };
    switch (s.step) {
      case 'intro': return { label: 'Show the board', cmd: 'next' };
      case 'roll': return { label: `Roll for ${this.name()}`, cmd: 'roll' };
      case 'move': return { label: 'Moving', disabled: true };
      case 'snake': return { label: s.snake.name === 'Irshya' ? 'Choose who gets the gift' : 'Apply and slide down', cmd: 'next' };
      case 'gift': return { label: `Waiting for ${this.name()} to choose a team`, disabled: true };
      case 'ladder': return { label: 'Climb and ask the question', cmd: 'next' };
      case 'read': return { label: 'Show options and start the clock', cmd: 'next' };
      case 'answer': return s.sel == null ? { label: `Waiting for ${this.name()} to choose`, disabled: true } : { label: `Lock ${'ABCD'[s.sel]} for ${this.name()}`, cmd: 'lock', key: false };
      case 'locked': return { label: 'Reveal the answer', cmd: 'next' };
      case 'reveal': case 'slid': return onward;
      default: return { label: 'Return to the lobby', cmd: 'endGame' };
    }
  }
  canSwap() { return ['read', 'answer'].includes(this.s.step); }
  cmd(name, a) {
    const s = this.s;
    switch (name) {
      case 'next': return this.next();
      case 'roll': return this.roll();
      case 'select': return this.select(a);
      case 'lock': return this.lock('host');
      case 'gift': return this.gift(a);
      case 'swap': if (!this.canSwap()) return false; { const solo = s.solo; this.ask(); s.solo = solo; } return true;
      case 'finish': if (s.step === 'final') return false; s.clock && stop(s.clock, this.now); s.step = 'final'; return true;
      case 'pause': if (s.step !== 'answer') return false; s.clock.run ? stop(s.clock, this.now) : go(s.clock, this.now); return true;
      case 'time': { if (s.step !== 'answer') return false; const c = s.clock, run = c.run; stop(c, this.now); c.left = Math.max(5000, c.left + a); c.total = Math.max(c.total, c.left); if (run) go(c, this.now); return true; }
      default: return false;
    }
  }
  // Messages from the team laptop. Only the team whose turn it is.
  team(m) {
    const s = this.s; if (m.team !== s.team) return false;
    if (m.t === 'roll') return m.ti === s.ti && m.round === s.round && this.roll();
    if (m.t === 'gift') return this.gift(m.to);
    if (s.step !== 'answer' || !s.q || m.qid !== s.q.id) return false;
    if (m.t === 'sel') return this.select(m.c);
    if (m.t === 'lock') { if (m.c != null) this.select(m.c); return this.lock('team'); }
    return false;
  }
  answer() { return false; } // phones are not used in this game
  tick() {
    const s = this.s;
    if (s.step === 'move') return this.now >= s.move.at + s.move.T && this.land();
    if (s.step === 'answer' && s.clock.run && leftOf(s.clock, this.now) <= 0) return this.lock('time');
    return false;
  }
  freeze() { stop(this.s.clock, this.now); }
  answerKey() { const q = this.h.q; return q && this.h.correct != null ? { correct: this.h.correct, opts: this.h.opts, explain: q.explain, review: q.review } : null; }
  serialize() { return { s: this.s, h: this.h }; }
}
