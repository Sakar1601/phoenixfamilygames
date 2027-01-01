// The Big Guess: four rounds, everyone answers on their own phone. Pure rules, runs only in the console.
// It uses the same answering steps as the quiz bonus round (blive, bclosed, bresult), so phones and clocks work alike.
import { HotSeat, playerPct, leftOf } from './hotseat.js';

export const ROUNDS = [
  { id: 'kirtan', name: 'Kirtan', about: 'Hear the opening. Name the kirtan.', color: '#E4580B', prompt: 'Which kirtan starts like this?' },
  { id: 'mandir', name: 'Mandir', about: 'See a part of the photo. Name the mandir.', color: '#0A6FD1', prompt: 'Which mandir is this?' },
  { id: 'prasang', name: 'Prasang', about: 'Study the picture. Name the prasang.', color: '#0B8A63', prompt: 'Which prasang is this?' },
  { id: 'country', name: 'Country', about: 'Read the signs. Name the country.', color: '#7A35D6', prompt: 'Which country is this?' },
];
export const ROUND = Object.fromEntries(ROUNDS.map((r) => [r.id, r]));
export const NUM = ['I', 'II', 'III', 'IV'];
export const GUESS_WORTH = 500;
const shuffle = (a, rng) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const stopped = (ms) => ({ total: ms, left: ms, end: 0, run: false });
const start = (c, now) => { if (!c.run) { c.end = now + c.left; c.run = true; } };
const stop = (c, now) => { if (c && c.run) { c.left = leftOf(c, now); c.run = false; } };

export class BigGuess {
  static id = 'guess';
  static title = 'The Big Guess';

  // opts.deck: ready questions, each { id, kind, options (answer first), emoji, explain, src, media }
  constructor({ show, saved, opts = {} }) {
    this.show = show;
    if (saved) { this.s = saved.s; this.h = saved.h; return; }
    const per = Math.max(1, Math.min(10, opts.per || 5)), deck = {};
    for (const r of ROUNDS) { const seen = opts.used || [], all = shuffle((opts.deck || []).filter((q) => q.kind === r.id), show.rng), list = [...all.filter((q) => !seen.includes(q.id)), ...all.filter((q) => seen.includes(q.id))].slice(0, per); if (list.length) deck[r.id] = list; }
    const rounds = Object.keys(deck); if (!rounds.length) throw new Error('No questions are ready');
    this.s = { id: BigGuess.id, title: BigGuess.title, step: 'intro', teams: show.playing().map((t) => t.id), rounds, round: 0, qn: 0, total: deck[rounds[0]].length, kind: rounds[0], secs: Math.max(10, Math.min(90, opts.secs || 20)), tiles: [], more: false, media: null, bonus: null, before: {}, start: {} };
    this.s.before = this.scores();
    this.h = { deck, used: [...(opts.used || [])], b: null };
  }
  get now() { return this.show.now(); }
  scores() { return Object.fromEntries(this.s.teams.map((t) => [t, this.show.team(t).score])); }
  q() { return this.h.deck[this.s.kind][this.s.qn]; }

  // puts the question on the screens and starts the clock
  ask() {
    const s = this.s, q = this.q(), order = shuffle([0, 1, 2, 3], this.show.rng);
    this.h.used.push(q.id);
    this.h.b = { correct: order.indexOf(0), opts: order.map((i) => q.options[i]), ans: {}, roster: this.show.roster(s.teams), explain: q.explain || '' };
    const secs = s.kind === 'kirtan' ? Math.round(s.secs * 1.5) : s.secs;
    s.bonus = { n: s.qn + 1, worth: GUESS_WORTH, q: { id: q.id, text: ROUND[s.kind].prompt, opts: this.h.b.opts, emoji: q.emoji || '' }, clock: stopped(secs * 1000), got: {}, answered: {}, res: null };
    // opposite quarters, so the two parts never give a whole side away
    s.tiles = this.show.rng() < 0.5 ? [0, 3] : [1, 2]; if (this.show.rng() < 0.5) s.tiles.reverse();
    s.more = false; s.media = q.src || q.media ? { id: q.id, src: q.src || null } : null;
    start(s.bonus.clock, this.now); s.step = 'blive';
  }
  close() { stop(this.s.bonus.clock, this.now); this.s.step = 'bclosed'; return true; }
  reveal() {
    const s = this.s, b = s.bonus, H = this.h.b, who = {};
    for (const [pid, team] of Object.entries(H.roster)) { const a = H.ans[pid], ok = !!a && a.c === H.correct; who[pid] = { team, ok, sent: !!a, pct: playerPct(ok, a ? a.left : 0, b.clock.total) }; }
    const rows = s.teams.map((team) => {
      const p = Object.values(who).filter((x) => x.team === team), pct = p.length ? Math.round(p.reduce((n, x) => n + x.pct, 0) / p.length) : 0;
      return { team, players: p.length, pct, pts: Math.round((pct * b.worth) / 1000) * 10 };
    });
    rows.forEach((r) => { this.show.team(r.team).score += r.pts; });
    b.res = { correct: H.correct, explain: H.explain, rows, who, right: Object.values(who).filter((x) => x.ok).length, of: Object.keys(who).length };
    s.step = 'bresult';
  }
  setRound(i) { const s = this.s; s.round = i; s.kind = s.rounds[i]; s.qn = 0; s.total = this.h.deck[s.kind].length; s.bonus = null; s.media = null; s.before = this.scores(); s.step = 'round'; }

  primary() {
    const s = this.s, r = ROUND[s.kind];
    switch (s.step) {
      case 'intro': return { label: 'Show the QR code', cmd: 'next' };
      case 'join': return { label: `Start round 1: ${r.name}`, cmd: 'next' };
      case 'round': return { label: 'Show question 1', cmd: 'next' };
      case 'blive': return { label: 'Close answers', cmd: 'next', key: false };
      case 'bclosed': return { label: 'Reveal the answer', cmd: 'next' };
      case 'bresult': return s.qn + 1 < s.total ? { label: `Show question ${s.qn + 2}`, cmd: 'next' } : { label: 'Show the scores', cmd: 'next' };
      case 'scores': return s.round + 1 < s.rounds.length ? { label: `Start round ${s.round + 2}: ${ROUND[s.rounds[s.round + 1]].name}`, cmd: 'next' } : { label: 'Show the winner', cmd: 'next' };
      default: return { label: 'Return to the lobby', cmd: 'endGame' };
    }
  }
  next() {
    const s = this.s;
    if (s.step === 'intro') s.step = 'join';
    else if (s.step === 'join') this.setRound(0);
    else if (s.step === 'round') this.ask();
    else if (s.step === 'blive') return this.close();
    else if (s.step === 'bclosed') this.reveal();
    else if (s.step === 'bresult') { if (s.qn + 1 < s.total) { s.qn++; this.ask(); } else s.step = 'scores'; }
    else if (s.step === 'scores') { if (s.round + 1 < s.rounds.length) this.setRound(s.round + 1); else s.step = 'final'; }
    else return false;
    return true;
  }
  // a question that is not working can be left out; nobody gains or loses
  skip() {
    const s = this.s; if (!['blive', 'bclosed'].includes(s.step)) return false;
    s.bonus = null; s.media = null;
    if (s.qn + 1 < s.total) { s.qn++; this.ask(); } else s.step = 'scores';
    return true;
  }
  pause() { const s = this.s; if (s.step !== 'blive') return false; const c = s.bonus.clock; c.run ? stop(c, this.now) : start(c, this.now); return true; }
  addTime(ms) { const s = this.s; if (s.step !== 'blive') return false; const c = s.bonus.clock, run = c.run; stop(c, this.now); c.left = Math.max(5000, c.left + ms); c.total = Math.max(c.total, c.left); if (run) start(c, this.now); return true; }
  cmd(name, a) {
    switch (name) {
      case 'next': return this.next();
      case 'pause': return this.pause();
      case 'time': return this.addTime(a);
      case 'more': if (this.s.step !== 'blive' || this.s.kind !== 'mandir' || this.s.more) return false; this.s.more = true; return true;
      case 'skipQ': return this.skip();
      default: return false;
    }
  }
  team() { return false; }
  tick() {
    const s = this.s; if (s.step !== 'blive') return false;
    const b = s.bonus, n = Object.keys(this.h.b.roster).length;
    if (b.clock.run && (leftOf(b.clock, this.now) <= 0 || (n > 0 && Object.keys(this.h.b.ans).length >= n))) return this.close();
    // half way through, more of the mandir shows
    if (s.kind === 'mandir' && !s.more && leftOf(b.clock, this.now) <= b.clock.total / 2) { s.more = true; return true; }
    return false;
  }
  freeze() { stop(this.s.bonus && this.s.bonus.clock, this.now); }
  answerKey() { const H = this.h.b; return H ? { correct: H.correct, opts: H.opts, explain: H.explain } : null; }
  serialize() { return { s: this.s, h: this.h }; }
}
// a phone's answer is taken exactly as in the quiz bonus round
BigGuess.prototype.answer = HotSeat.prototype.answer;
