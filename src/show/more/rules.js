// Rules of the four last-stretch games. Pure logic, runs only in the console.
// Answer keys live in `h`; only `s` is ever sent to the projector and the team devices.
import { leftOf } from '../hotseat.js';
import { MORE_BY } from './ids.js';
import link from '../../data/link.json' with { type: 'json' };
import category from '../../data/category.json' with { type: 'json' };
import memory from '../../data/memory.json' with { type: 'json' };
import { feudQuestions } from './feud-data.js';

const stopped = (ms) => ({ total: ms, left: ms, end: 0, run: false });
const start = (c, now) => { if (c && !c.run) { c.end = now + c.left; c.run = true; } };
const stop = (c, now) => { if (c && c.run) { c.left = leftOf(c, now); c.run = false; } };
const shuffle = (a, rng) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clamp = (v, lo, hi, d) => Math.max(lo, Math.min(hi, Number.isFinite(+v) ? +v : d));
export const words = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\b(a|an|the|my|their|your|our|some)\b/g, ' ').replace(/\s+/g, ' ').trim();
// unused first, so the spares come out only when needed
const draw = (pool, n, used, rng) => { const fresh = shuffle(pool.filter((q) => !used.includes(q.id)), rng), old = shuffle(pool.filter((q) => used.includes(q.id)), rng); return [...fresh, ...old].slice(0, n); };

class Base {
  constructor(show, saved) { this.show = show; if (saved) { this.s = saved.s; this.h = saved.h; } }
  get now() { return this.show.now(); }
  begin(extra, h) {
    const C = this.constructor;
    this.s = { id: C.id, title: C.title, step: 'intro', teams: this.show.playing().map((t) => t.id), qn: 0, clock: stopped(1000), before: {}, ...extra };
    this.s.before = this.scores(); this.h = h;
  }
  scores() { return Object.fromEntries(this.s.teams.map((t) => [t, this.show.team(t).score])); }
  add(team, pts) { const t = this.show.team(team), was = t.score; t.score = Math.max(0, t.score + pts); return t.score - was; }
  clock(ms) { this.s.clock = stopped(ms); start(this.s.clock, this.now); }
  pause() { const c = this.s.clock; if (!this.timed()) return false; c.run ? stop(c, this.now) : start(c, this.now); return true; }
  addTime(ms) { if (!this.timed()) return false; const c = this.s.clock, run = c.run; stop(c, this.now); c.left = Math.max(5000, c.left + ms); c.total = Math.max(c.total, c.left); if (run) start(c, this.now); return true; }
  out() { return this.s.clock.run && leftOf(this.s.clock, this.now) <= 0; }
  cmd(name, a) { if (name === 'next') return this.next(); if (name === 'pause') return this.pause(); if (name === 'time') return this.addTime(a); return !!this.own(name, a); }
  own() { return false; }
  team() { return false; }
  answer() { return false; }
  freeze() { stop(this.s.clock, this.now); }
  serialize() { return { s: this.s, h: this.h }; }
}

// Guess the Link and Guess the Category: clues open one at a time, each team locks one of four choices once.
// The earlier the lock, the more it is worth; the first right team gets a bonus; a wrong lock costs a little.
export const FIRST_BONUS = 100, WRONG_COST = 100, LAST_MS = 12000;
class Pick extends Base {
  constructor({ show, saved, opts = {} }) {
    super(show, saved); if (saved) return;
    const C = this.constructor, n = clamp(opts.count, 1, C.data.puzzles.length, 5);
    const deck = draw(C.data.puzzles, n, opts.used || [], show.rng).sort((a, b) => (a.difficulty === 'hard') - (b.difficulty === 'hard'));
    const gap = clamp(opts.gap, 4, 20, 8);
    this.begin({ total: deck.length, values: C.values, gap, penalty: opts.penalty === false ? 0 : WRONG_COST, bonus: FIRST_BONUS, shown: 0, locked: {}, res: null, q: null, phones: !!C.phones, got: {}, answered: {} }, { deck, used: [...(opts.used || [])], picks: {}, points: {}, roster: {} });
  }
  item() { return this.h.deck[this.s.qn]; }
  timed() { return this.s.step === 'live'; }
  open(i) {
    const s = this.s;
    s.qn = i; s.step = 'ready'; s.shown = 0; s.locked = {}; s.got = {}; s.answered = {}; s.res = null; s.q = null; this.h.picks = {}; this.h.roster = {};
  }
  ask() {
    const s = this.s, p = this.item();
    s.q = { id: p.id, text: p.question || 'What is the category?', opts: Object.values(p.options), clues: [] };
    this.h.used.push(p.id); s.step = 'live'; this.clue();
    if (s.phones) this.h.roster = this.show.roster(s.teams);
  }
  clue() {
    const s = this.s, p = this.item(); if (s.shown >= p.clues.length) return false;
    const c = p.clues[s.shown++];
    s.q.clues.push(c.image ? { img: `media/link/${c.image}` } : { text: c.text });
    this.clock(s.shown >= p.clues.length ? LAST_MS : s.gap * 1000); return true;
  }
  close() { stop(this.s.clock, this.now); this.s.step = 'closed'; return true; }
  reveal() {
    const s = this.s, p = this.item(), correct = Object.keys(p.options).indexOf(p.answer);
    // the pictures' captions and what each one means come out with the answer
    const clues = p.clues.map((c) => (c.image ? { img: `media/link/${c.image}`, cap: c.shows, why: c.meaning } : { text: c.text }));
    if (s.phones) { this.scorePhones(correct); s.q.clues = clues; s.shown = p.clues.length; s.res.note = this.constructor.note(p); s.step = 'reveal'; return; }
    let first = null;
    const rows = s.teams.map((team) => {
      const k = this.h.picks[team], ok = !!k && k.c === correct;
      return { team, c: k ? k.c : null, ok, value: k ? k.value : 0, order: k ? k.order : 99, bonus: 0, pts: 0 };
    });
    rows.filter((r) => r.ok).sort((a, b) => a.order - b.order).slice(0, 1).forEach((r) => { r.bonus = s.bonus; first = r.team; });
    rows.forEach((r) => { r.pts = this.add(r.team, r.ok ? r.value + r.bonus : r.c == null ? 0 : -s.penalty); this.h.points[r.team] = (this.h.points[r.team] || 0) + r.pts; });
    s.q.clues = clues;
    s.shown = p.clues.length;
    s.res = { correct, first, rows, note: this.constructor.note(p) }; s.step = 'reveal';
  }
  // Phone play, as in The Big Guess: a team gets the average of its players. An earlier answer is worth more.
  answer(m) {
    const s = this.s;
    if (!s.phones || s.step !== 'live' || !s.q || m.qid !== s.q.id || typeof m.pid !== 'string' || m.pid.length >= 40 || !s.teams.includes(m.team) || this.h.picks[m.pid] || ![0, 1, 2, 3].includes(m.c)) return false;
    const value = s.values[s.shown - 1];
    this.h.picks[m.pid] = { c: m.c, team: m.team, value }; this.h.roster[m.pid] = m.team; this.show.players[m.pid] = { team: m.team, at: this.now };
    s.got[m.pid] = value; s.answered[m.team] = (s.answered[m.team] || 0) + 1; s.locked[m.team] = value;
    if (Object.keys(this.h.roster).every((pid) => this.h.picks[pid])) this.close();
    return true;
  }
  scorePhones(correct) {
    const s = this.s, who = {};
    for (const [pid, team] of Object.entries(this.h.roster)) { const a = this.h.picks[pid], ok = !!a && a.c === correct; who[pid] = { team, ok, sent: !!a, value: ok ? a.value : 0 }; }
    const rows = s.teams.map((team) => {
      const mine = Object.values(who).filter((x) => x.team === team), avg = mine.length ? mine.reduce((n, x) => n + x.value, 0) / mine.length : 0;
      return { team, players: mine.length, right: mine.filter((x) => x.ok).length, pts: this.add(team, Math.round(avg / 10) * 10) };
    });
    rows.forEach((r) => { this.h.points[r.team] = (this.h.points[r.team] || 0) + r.pts; });
    s.res = { correct, first: null, rows, who };
  }
  team(m) {
    const s = this.s;
    if (s.phones || m.t !== 'lock' || s.step !== 'live' || !s.q || m.qid !== s.q.id || !s.teams.includes(m.team) || this.h.picks[m.team] || ![0, 1, 2, 3].includes(m.c)) return false;
    this.h.picks[m.team] = { c: m.c, value: s.values[s.shown - 1], order: Object.keys(this.h.picks).length }; s.locked[m.team] = s.values[s.shown - 1];
    if (Object.keys(this.h.picks).length >= s.teams.length) this.close();
    return true;
  }
  own(name) {
    const s = this.s;
    if (name === 'clue') return s.step === 'live' && this.clue();
    if (name === 'skipQ' && ['ready', 'live', 'closed'].includes(s.step)) { this.h.used.push(this.item().id); if (s.qn + 1 < s.total) this.open(s.qn + 1); else s.step = 'final'; return true; }
    return false;
  }
  next() {
    const s = this.s;
    if (s.step === 'intro') this.open(0);
    else if (s.step === 'ready') this.ask();
    else if (s.step === 'live') return this.clue() || this.close();
    else if (s.step === 'closed') this.reveal();
    else if (s.step === 'reveal') { if (s.qn + 1 < s.total) this.open(s.qn + 1); else s.step = 'final'; }
    else return false;
    return true;
  }
  tick() { if (this.s.step !== 'live' || !this.out()) return false; if (!this.clue()) this.close(); return true; }
  primary() {
    const s = this.s, noun = this.constructor.noun;
    switch (s.step) {
      case 'intro': return { label: 'Start puzzle 1', cmd: 'next' };
      case 'ready': return { label: `Show the first ${noun}`, cmd: 'next' };
      case 'live': return s.shown < s.values.length ? { label: `Show next ${noun} now`, cmd: 'next' } : { label: 'Close answers', cmd: 'next', key: false };
      case 'closed': return { label: 'Reveal the answer', cmd: 'next' };
      case 'reveal': return s.qn + 1 < s.total ? { label: `Start puzzle ${s.qn + 2}`, cmd: 'next' } : { label: 'Show the winner', cmd: 'next' };
      default: return { label: 'Return to the lobby', cmd: 'endGame' };
    }
  }
  key() { const p = this.item(); return p && { text: p.question || 'What is the category?', correct: Object.keys(p.options).indexOf(p.answer), opts: Object.values(p.options), note: this.constructor.note(p), clues: p.clues, picks: this.h.picks }; }
}
export class LinkGame extends Pick {
  static id = 'link'; static title = MORE_BY.link.name; static data = link; static values = [400, 300, 200, 100]; static noun = 'picture'; static phones = true;
  static note(p) { return [p.hostNote, p.clues.map((c) => `${c.shows}: ${c.meaning}`).join('. ') + '.'].filter(Boolean).join(' '); }
}
export class CategoryGame extends Pick {
  static id = 'category'; static title = MORE_BY.category.name; static data = category; static values = [500, 400, 300, 200, 100]; static noun = 'word';
  static note(p) { return p.hostNote || ''; }
}

// Top 5 Answers: one team plays, three strikes or time up, then the next team gets one steal.
export const FEUD_POINTS = [500, 400, 300, 200, 100];
export class FeudGame extends Base {
  static id = 'feud'; static title = MORE_BY.feud.name;
  constructor({ show, saved, opts = {} }) {
    super(show, saved); if (saved) return;
    const all = feudQuestions(), n = clamp(opts.count, 1, all.list.length, 6);
    const used = opts.used || [], deck = [...all.list.filter((q) => !used.includes(q.id)), ...all.list.filter((q) => used.includes(q.id))].slice(0, n);
    this.begin({ total: deck.length, secs: clamp(opts.secs, 15, 90, 30), surveyed: all.surveyed, board: [], open: [], strikes: 0, playing: null, stealer: null, pending: null, last: null, q: null, won: {} }, { deck, used: [...used] });
  }
  item() { return this.h.deck[this.s.qn]; }
  timed() { return ['play', 'steal'].includes(this.s.step) && !this.s.pending; }
  setUp(i) {
    const s = this.s, n = s.teams.length;
    Object.assign(s, { qn: i, step: 'ready', playing: s.teams[i % n], stealer: s.teams[(i + 1) % n], strikes: 0, pending: null, last: null, q: null, won: {}, board: this.h.deck[i].answers.map(() => null), clock: stopped(s.secs * 1000) });
  }
  actor() { return this.s.step === 'steal' ? this.s.stealer : this.s.playing; }
  show_(i, team) {
    const s = this.s, a = this.item().answers[i], pts = FEUD_POINTS[i];
    s.board[i] = { text: a.text, pts, team };
    if (team != null) { this.add(team, pts); s.won[team] = (s.won[team] || 0) + pts; }
  }
  finish() { const s = this.s; stop(s.clock, this.now); s.pending = null; s.step = 'done'; }
  steal() { const s = this.s; s.pending = null; if (s.board.every(Boolean)) return this.finish(); s.step = 'steal'; this.clock(Math.min(20, s.secs) * 1000); }
  hit(i) {
    const s = this.s; if (!['play', 'steal'].includes(s.step) || !Number.isInteger(i) || !this.item().answers[i] || s.board[i]) return false;
    const who = this.actor(), stealing = s.step === 'steal';
    this.show_(i, who); s.pending = null; s.last = { ok: true, i, team: who, at: this.now };
    if (stealing || s.board.every(Boolean)) this.finish(); else start(s.clock, this.now);
    return true;
  }
  strike(why) {
    const s = this.s; if (!['play', 'steal'].includes(s.step)) return false;
    const who = this.actor(); s.last = { ok: false, text: s.pending ? s.pending.text : why || '', team: who, at: this.now }; s.pending = null;
    if (s.step === 'steal') { this.finish(); return true; }
    s.strikes++; if (s.strikes >= 3) this.steal(); else start(s.clock, this.now);
    return true;
  }
  team(m) {
    const s = this.s;
    if (m.t !== 'g' || !['play', 'steal'].includes(s.step) || s.pending || !s.q || m.qid !== s.q.id || m.team !== this.actor()) return false;
    const text = String(m.text || '').trim().slice(0, 40), w = words(text); if (!w) return false;
    const i = this.item().answers.findIndex((a) => [a.text, ...(a.also || [])].some((x) => words(x) === w));
    if (i >= 0 && !s.board[i]) return this.hit(i);
    if (i >= 0) { s.last = { ok: null, text, team: m.team, at: this.now }; return true; }
    // not an exact match: the gamemaster decides, and the clock waits
    stop(s.clock, this.now); s.pending = { team: m.team, text }; return true;
  }
  own(name, a) {
    const s = this.s;
    if (name === 'hit') return this.hit(a);
    if (name === 'strike') return this.strike();
    if (name === 'endTurn') { if (s.step === 'play') { this.steal(); return true; } if (s.step === 'steal') { this.finish(); return true; } return false; }
    if (name === 'skipQ' && ['ready', 'play'].includes(s.step) && !s.board.some(Boolean)) { this.h.used.push(this.item().id); if (s.qn + 1 < s.total) this.setUp(s.qn + 1); else s.step = 'final'; return true; }
    return false;
  }
  next() {
    const s = this.s;
    if (s.step === 'intro') this.setUp(0);
    else if (s.step === 'ready') { s.q = { id: this.item().id, text: this.item().q }; this.h.used.push(this.item().id); s.step = 'play'; this.clock(s.secs * 1000); }
    else if (s.step === 'done') { if (!s.board.every(Boolean)) this.item().answers.forEach((_, i) => { if (!s.board[i]) this.show_(i, null); }); else if (s.qn + 1 < s.total) this.setUp(s.qn + 1); else s.step = 'final'; }
    else return false;
    return true;
  }
  tick() { const s = this.s; if (!['play', 'steal'].includes(s.step) || s.pending || !this.out()) return false; if (s.step === 'play') this.steal(); else this.finish(); return true; }
  primary() {
    const s = this.s;
    switch (s.step) {
      case 'intro': return { label: 'Start question 1', cmd: 'next' };
      case 'ready': return { label: 'Show the question and start the clock', cmd: 'next' };
      case 'play': return { label: 'Wrong answer (strike)', cmd: 'strike', key: false };
      case 'steal': return { label: 'Steal missed', cmd: 'strike', key: false };
      case 'done': return !s.board.every(Boolean) ? { label: 'Open the other answers', cmd: 'next' } : s.qn + 1 < s.total ? { label: `Start question ${s.qn + 2}`, cmd: 'next' } : { label: 'Show the winner', cmd: 'next' };
      default: return { label: 'Return to the lobby', cmd: 'endGame' };
    }
  }
  key() { const p = this.item(); return p && { q: p.q, answers: p.answers.map((a) => a.text) }; }
}

// Memory Challenge: 20 pictures, write on paper, then the same pictures with three missing.
export const MEM_RIGHT = 50, MEM_WRONG = 50;
export class MemoryGame extends Base {
  static id = 'memory'; static title = MORE_BY.memory.name;
  constructor({ show, saved, opts = {} }) {
    super(show, saved); if (saved) return;
    const board = memory.boards.find((b) => b.id === opts.board) || memory.boards.find((b) => !(opts.used || []).includes('mem-' + b.id)) || memory.boards[0];
    this.begin({ board: board.id, part: 1, look: clamp(opts.look, 10, 90, 30), write: clamp(opts.write, 20, 180, 60), pics: [], missing: [], tally: {}, gained: null }, { board, used: [...(opts.used || [])] });
  }
  timed() { return ['show', 'write'].includes(this.s.step); }
  begin_(part) { const s = this.s; s.part = part; s.step = 'ready'; s.pics = []; s.missing = []; s.tally = Object.fromEntries(s.teams.map((t) => [t, { right: 0, wrong: 0 }])); s.gained = null; s.before = this.scores(); }
  look() {
    const s = this.s, items = this.h.board.items;
    s.pics = s.part === 1 ? items.slice() : shuffle(items.filter((_, i) => !this.h.board.missing.includes(i)), this.show.rng);
    if (s.part === 1) this.h.used.push('mem-' + this.h.board.id);
    s.step = 'show'; this.clock(s.look * 1000);
  }
  hide() { const s = this.s; s.step = 'write'; s.pics = []; this.clock(s.write * 1000); }
  mark() { const s = this.s; stop(s.clock, this.now); s.step = 'mark'; s.pics = this.h.board.items.slice(); s.missing = s.part === 2 ? this.h.board.missing.slice() : []; }
  max() { return this.s.part === 1 ? this.h.board.items.length : this.h.board.missing.length; }
  own(name, a) {
    const s = this.s;
    if (name === 'tally') {
      const t = s.tally[a.team]; if (s.step !== 'mark' || !t || !['right', 'wrong'].includes(a.k)) return false;
      const v = clamp(t[a.k] + a.d, 0, a.k === 'right' ? this.max() : 40, 0); if (v === t[a.k]) return false; t[a.k] = v; return true;
    }
    return false;
  }
  next() {
    const s = this.s;
    if (s.step === 'intro') this.begin_(1);
    else if (s.step === 'ready') this.look();
    else if (s.step === 'show') this.hide();
    else if (s.step === 'write') this.mark();
    else if (s.step === 'mark') { s.gained = Object.fromEntries(s.teams.map((t) => [t, this.add(t, s.tally[t].right * MEM_RIGHT - s.tally[t].wrong * MEM_WRONG)])); s.step = 'scores'; }
    else if (s.step === 'scores') { if (s.part === 1) this.begin_(2); else s.step = 'final'; }
    else return false;
    return true;
  }
  tick() { const s = this.s; if (!this.timed() || !this.out()) return false; if (s.step === 'show') this.hide(); else this.mark(); return true; }
  primary() {
    const s = this.s;
    switch (s.step) {
      case 'intro': return { label: 'Start round 1', cmd: 'next' };
      case 'ready': return { label: `Show the pictures for ${s.look} seconds`, cmd: 'next' };
      case 'show': return { label: 'Hide the pictures now', cmd: 'next', key: false };
      case 'write': return { label: 'Pens down, show the answers', cmd: 'next', key: false };
      case 'mark': return { label: 'Add these points', cmd: 'next', key: false };
      case 'scores': return { label: s.part === 1 ? 'Start round 2' : 'Show the winner', cmd: 'next' };
      default: return { label: 'Return to the lobby', cmd: 'endGame' };
    }
  }
  key() { return { items: this.h.board.items, missing: this.h.board.missing, id: this.h.board.id }; }
}
export const MORE_GAMES = { link: LinkGame, category: CategoryGame, feud: FeudGame, memory: MemoryGame };
