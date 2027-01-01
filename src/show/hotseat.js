// Kaun Banega Knowledgepati: one question per team per round, and a bonus round on everyone's phones after every 3rd round.
// Pure logic. `s` (this.s) is public and goes to every screen. `h` (this.h) holds the answers and stays on the host.
import { CATS } from './bank.js';

export const WORTH = [100, 200, 300, 500, 700, 1000];
export const HUDDLE_MS = 30000;
export const SPIN_MS = 7000;
export const BONUS_WORTH = 1000;
export const BONUS_STEPS = ['bjoin', 'blive', 'bclosed', 'bresult'];
// right answers earn 50 to 100 percent, more the sooner they arrive. Wrong or missing is 0.
export const playerPct = (ok, left, total) => (ok ? Math.round(50 + 50 * Math.max(0, Math.min(1, left / total))) : 0);
const shuffle = (a, rng) => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };

// Clocks: while running only `end` matters, while stopped only `left` matters.
export const clock = (ms) => ({ run: false, end: 0, left: ms, total: ms });
export const leftOf = (c, now) => (c ? (c.run ? Math.max(0, c.end - now) : c.left) : 0);
const start = (c, now) => { if (!c.run) { c.end = now + c.left; c.run = true; } };
const stop = (c, now) => { if (c.run) { c.left = Math.max(0, c.end - now); c.run = false; } };

export class HotSeat {
  static id = 'hotseat';
  static title = 'Kaun Banega Knowledgepati';

  constructor({ show, bank, saved, opts = {} }) {
    this.show = show; this.bank = bank; this.byId = Object.fromEntries(bank.map((q) => [q.id, q]));
    if (saved) { this.s = saved.s; this.h = saved.h; return; }
    const teams = show.playing().map((t) => t.id);
    const rounds = Math.max(1, Math.min(6, opts.rounds || 6));
    this.s = {
      id: HotSeat.id, title: HotSeat.title, step: 'intro', round: 0, rounds, secs: Math.max(15, Math.min(300, opts.secs || 120)),
      teams, order: teams.slice(), bonus: null, bonusOn: opts.bonus !== false, bsecs: Math.max(10, Math.min(90, opts.bsecs || 30)), afterBonus: false, ti: 0, team: teams[0], worth: WORTH[0],
      cat: null, spin: null, usedCats: {}, cats: [], q: null, clock: null, huddle: null, removed: [], sel: null, locked: null, res: null,
      life: Object.fromEntries(teams.map((t) => [t, { fifty: true, team: true }])),
      grid: [], before: {}, start: Object.fromEntries(teams.map((t) => [t, show.team(t).score])),
    };
    this.h = { used: [...(opts.used || [])], deck: {}, qid: null, correct: null };
    this.refreshCats();
  }
  get now() { return this.show.now(); }
  name(t = this.s.team) { return this.show.team(t).name; }
  free(cat) { return this.bank.filter((q) => q.cat === cat && !this.h.used.includes(q.id)); }
  refreshCats() {
    this.s.cats = CATS.map((c) => ({ ...c, left: this.free(c.id).length, ok: this.free(c.id).length >= this.s.teams.length, used: this.s.usedCats[c.id] ?? null }));
  }
  setRound() {
    const s = this.s, n = s.teams.length;
    // each round starts with a different team, so nobody always goes first
    s.order = s.teams.map((_, i) => s.teams[(i + s.round) % n]);
    s.ti = 0; s.team = s.order[0]; s.worth = WORTH[s.round]; s.cat = null; s.spin = null;
    s.before = Object.fromEntries(s.teams.map((t) => [t, this.show.team(t).score])); s.bonus = null; s.afterBonus = false;
    this.clearQ(); this.refreshCats();
  }
  clearQ() { Object.assign(this.s, { q: null, clock: null, huddle: null, removed: [], sel: null, locked: null, res: null }); this.h.qid = null; this.h.correct = null; }

  // Everyone in a round should face the same level, so take the questions closest to one target difficulty.
  target() { const s = this.s; return s.rounds === 1 ? 2 : 1 + (s.round / (s.rounds - 1)) * 3; }
  pick(cat, n) {
    const t = this.target();
    return this.free(cat).map((q) => ({ q, k: Math.abs(q.d - t) + this.show.rng() * 0.4 })).sort((a, b) => a.k - b.k).slice(0, n).map((x) => x.q.id);
  }
  // The wheel. The result is drawn here, then every screen plays the same spin and lands together.
  // Categories not played yet come first, so the evening stays varied.
  spin() {
    const s = this.s; if (!['category', 'round'].includes(s.step)) return false;
    if (s.cat) this.dropCat();
    const ok = s.cats.filter((c) => c.ok), fresh = ok.filter((c) => c.used == null), pool = fresh.length ? fresh : ok;
    if (!pool.length) return false;
    s.spin = { at: this.now, T: SPIN_MS, to: pool[Math.floor(this.show.rng() * pool.length)].id, from: Math.floor(this.show.rng() * 8) };
    s.step = 'spin'; return true;
  }
  dropCat() {
    const s = this.s, ids = Object.values(this.h.deck);
    this.h.used = this.h.used.filter((q) => !ids.includes(q)); this.h.deck = {};
    if (s.usedCats[s.cat.id] === s.round) delete s.usedCats[s.cat.id];
    s.cat = null; this.refreshCats();
  }
  chooseCat(id) {
    const s = this.s, c = s.cats.find((x) => x.id === id);
    if (!['category', 'spin', 'round'].includes(s.step) || !c || (s.cat && s.cat.id === id)) return false;
    if (s.cat) this.dropCat();
    if (!s.cats.find((x) => x.id === id).ok) return false;
    const ids = shuffle(this.pick(id, s.order.length), this.show.rng);
    this.h.deck = Object.fromEntries(s.order.map((t, i) => [t, ids[i]]));
    this.h.used.push(...ids);
    s.cat = { id: c.id, name: c.name }; s.usedCats[id] = s.round; s.step = 'round'; s.spin = null; this.refreshCats();
    return true;
  }
  loadQ(qid) {
    const q = this.byId[qid], order = shuffle([0, 1, 2, 3], this.show.rng);
    this.clearQ();
    this.h.qid = qid; this.h.correct = order.indexOf(q.answer);
    this.h.opts = order.map((i) => q.options[i]);
    this.s.q = { id: qid, text: q.text, opts: null };
    this.s.clock = clock(this.s.secs * 1000);
  }

  // ---------- bonus round: everyone answers on their own phone ----------
  bonusDue() { const s = this.s; return s.bonusOn && !s.afterBonus && (s.round + 1) % 3 === 0; }
  bonusPick() {
    const free = this.bank.filter((q) => !this.h.used.includes(q.id) && q.d <= 3), q = free[Math.floor(this.show.rng() * free.length)];
    if (!q) return false;
    const order = shuffle([0, 1, 2, 3], this.show.rng);
    this.h.used.push(q.id); this.h.b = { qid: q.id, correct: order.indexOf(q.answer), opts: order.map((i) => q.options[i]), ans: {}, roster: {} };
    const b = this.s.bonus; b.q = { id: q.id, text: q.text, opts: null }; return true;
  }
  bonusOpen() {
    this.clearQ(); this.s.bonus = { n: (this.s.round + 1) / 3, worth: BONUS_WORTH, q: null, clock: null, got: {}, answered: {}, res: null };
    if (!this.bonusPick()) return this.skipBonus();
    this.s.step = 'bjoin'; return true;
  }
  bonusStart() {
    const b = this.s.bonus; this.h.b.roster = this.show.roster(this.s.teams);
    b.q.opts = this.h.b.opts; b.clock = clock(this.s.bsecs * 1000); start(b.clock, this.now); this.s.step = 'blive';
  }
  bonusClose() { const b = this.s.bonus; stop(b.clock, this.now); this.s.step = 'bclosed'; return true; }
  // A phone's answer. `at` is when it was pressed, by the console's clock; a slow network may not cost more than 3 s.
  answer({ pid, team, qid, c, at }) {
    const s = this.s, b = s.bonus;
    if (s.step !== 'blive' || !b.q || qid !== b.q.id || !pid || b.got[pid] != null || !(c >= 0 && c < 4) || !s.teams.includes(team)) return false;
    const when = Math.min(this.now, Math.max(Number(at) || this.now, this.now - 3000)), left = b.clock.run ? leftOf(b.clock, when) : b.clock.left;
    this.h.b.roster[pid] = team; this.h.b.ans[pid] = { c, left }; b.got[pid] = b.clock.total - left; b.answered[team] = (b.answered[team] || 0) + 1;
    return true;
  }
  bonusReveal() {
    const s = this.s, b = s.bonus, H = this.h.b, who = {};
    for (const [pid, team] of Object.entries(H.roster)) { const a = H.ans[pid], ok = !!a && a.c === H.correct; who[pid] = { team, ok, sent: !!a, pct: playerPct(ok, a ? a.left : 0, b.clock.total) }; }
    const rows = s.teams.map((team) => {
      const p = Object.values(who).filter((x) => x.team === team), pct = p.length ? Math.round(p.reduce((n, x) => n + x.pct, 0) / p.length) : 0;
      return { team, players: p.length, pct, pts: Math.round((pct * b.worth) / 1000) * 10 };
    }).sort((x, y) => y.pct - x.pct || x.team - y.team);
    b.res = { correct: H.correct, explain: this.byId[H.qid].explain, rows, who }; s.step = 'bresult';
  }
  bonusAdd() {
    const s = this.s; s.before = Object.fromEntries(s.teams.map((t) => [t, this.show.team(t).score]));
    s.bonus.res.rows.forEach((r) => { this.show.team(r.team).score += r.pts; });
    s.afterBonus = true; s.step = 'scores'; return true;
  }
  skipBonus() { const s = this.s; if (!s.bonus) return false; s.before = Object.fromEntries(s.teams.map((t) => [t, this.show.team(t).score])); s.bonus = null; s.afterBonus = true; s.step = 'scores'; return true; }

  // What the big button on the console does next. key:false means Space must not trigger it.
  primary() {
    const s = this.s;
    switch (s.step) {
      case 'intro': return { label: 'Go to the round 1 wheel', cmd: 'next' };
      case 'category': return { label: 'Spin the wheel', cmd: 'spin' };
      case 'spin': return { label: 'Spinning', disabled: true };
      case 'round': return { label: `Call up ${this.name(s.order[0])}`, cmd: 'next' };
      case 'ready': return { label: 'Show the question', cmd: 'next' };
      case 'read': return { label: 'Show options and start the clock', cmd: 'next' };
      case 'answer': return s.sel == null ? { label: `Waiting for ${this.name()} to choose`, disabled: true } : { label: `Lock ${'ABCD'[s.sel]} for ${this.name()}`, cmd: 'lock', key: false };
      case 'locked': return { label: 'Reveal the answer', cmd: 'next' };
      case 'reveal': return s.ti + 1 < s.order.length ? { label: `Call up ${this.name(s.order[s.ti + 1])}`, cmd: 'next' } : { label: `Show round ${s.round + 1} scores`, cmd: 'next' };
      case 'bjoin': return { label: 'Start the question', cmd: 'next' };
      case 'blive': return { label: 'Close answers', cmd: 'next', key: false };
      case 'bclosed': return { label: 'Reveal the answer', cmd: 'next' };
      case 'bresult': return { label: 'Add the points', cmd: 'next' };
      case 'scores': return this.bonusDue() ? { label: 'Bonus round: show the QR code', cmd: 'next' } : s.round + 1 < s.rounds ? { label: `Go to the round ${s.round + 2} wheel`, cmd: 'next' } : { label: 'Show the winner', cmd: 'next' };
      default: return { label: 'Return to the lobby', cmd: 'endGame' };
    }
  }
  next() {
    const s = this.s;
    if (s.step === 'intro') { this.setRound(); s.step = 'category'; }
    else if (s.step === 'round') s.step = 'ready';
    else if (s.step === 'ready') { this.loadQ(this.h.deck[s.team]); s.step = 'read'; }
    else if (s.step === 'read') { s.q.opts = this.h.opts; s.step = 'answer'; start(s.clock, this.now); }
    else if (s.step === 'locked') this.reveal();
    else if (s.step === 'reveal') {
      if (s.ti + 1 < s.order.length) { s.ti++; s.team = s.order[s.ti]; this.clearQ(); s.step = 'ready'; } else { this.clearQ(); s.step = 'scores'; }
    } else if (s.step === 'scores' && this.bonusDue()) return this.bonusOpen();
    else if (s.step === 'bjoin') this.bonusStart();
    else if (s.step === 'blive') return this.bonusClose();
    else if (s.step === 'bclosed') this.bonusReveal();
    else if (s.step === 'bresult') return this.bonusAdd();
    else if (s.step === 'scores') {
      if (s.round + 1 < s.rounds) { s.round++; this.setRound(); s.step = 'category'; } else s.step = 'final';
    } else return false;
    return true;
  }
  select(c) { const s = this.s; if (s.step !== 'answer' || s.removed.includes(c) || !(c >= 0 && c < 4) || s.sel === c) return false; s.sel = c; return true; }
  lock(by = 'team') {
    const s = this.s; if (s.step !== 'answer' || (s.sel == null && by !== 'time')) return false;
    stop(s.clock, this.now); s.huddle = null; s.locked = s.sel; s.lockedBy = by; s.step = 'locked'; return true;
  }
  reveal() {
    const s = this.s, ok = s.locked != null && s.locked === this.h.correct, pts = ok ? s.worth : 0;
    s.res = { correct: this.h.correct, ok, pts, none: s.locked == null, explain: this.byId[this.h.qid].explain };
    if (pts) this.show.team(s.team).score += pts;
    (s.grid[s.round] ||= {})[s.team] = ok ? 'ok' : s.locked == null ? 'none' : 'no';
    s.step = 'reveal';
  }
  life(kind) {
    const s = this.s, L = s.life[s.team];
    if (s.step !== 'answer' || s.huddle || !L[kind]) return false;
    if (kind === 'fifty') {
      const wrong = shuffle([0, 1, 2, 3].filter((i) => i !== this.h.correct), this.show.rng).slice(0, 2);
      s.removed = wrong.sort(); if (s.removed.includes(s.sel)) s.sel = null;
    } else if (kind === 'team') {
      stop(s.clock, this.now); s.huddle = clock(HUDDLE_MS); start(s.huddle, this.now);
    } else return false;
    L[kind] = false; return true;
  }
  endHuddle() { const s = this.s; if (!s.huddle) return false; s.huddle = null; start(s.clock, this.now); return true; }
  pause() { const live = this.s.step === 'blive', c = live ? this.s.bonus.clock : this.s.huddle || this.s.clock; if (!live && this.s.step !== 'answer') return false; c.run ? stop(c, this.now) : start(c, this.now); return true; }
  addTime(ms) { const live = this.s.step === 'blive', c = live ? this.s.bonus.clock : this.s.huddle || this.s.clock; if (!live && this.s.step !== 'answer') return false; const run = c.run; stop(c, this.now); c.left = Math.max(5000, c.left + ms); c.total = Math.max(c.total, c.left); if (run) start(c, this.now); return true; }
  canSwap() { return ['read', 'answer'].includes(this.s.step) && this.free(this.s.cat.id).length > 0; }
  swap() {
    if (!this.canSwap()) return false;
    const s = this.s, [id] = this.pick(s.cat.id, 1);
    this.h.used.push(id); this.h.deck[s.team] = id; this.loadQ(id); s.step = 'read'; return true;
  }
  giveLife({ team, kind }) { const L = this.s.life[team]; if (!L || !(kind in L)) return false; L[kind] = !L[kind]; return true; }

  // Host commands
  cmd(name, a) {
    switch (name) {
      case 'next': return this.next();
      case 'spin': return this.spin();
      case 'cat': return this.chooseCat(a);
      case 'select': return this.select(a);
      case 'lock': return this.lock('host');
      case 'life': return this.life(a);
      case 'endHuddle': return this.endHuddle();
      case 'pause': return this.pause();
      case 'time': return this.addTime(a);
      case 'swap': return this.swap();
      case 'giveLife': return this.giveLife(a);
      case 'newBonusQ': return this.s.step === 'bjoin' && this.bonusPick();
      case 'skipBonus': return BONUS_STEPS.includes(this.s.step) && this.skipBonus();
      default: return false;
    }
  }
  // Messages from the team laptop. Only the team in the hot seat, and only for the question on screen.
  team(m) {
    const s = this.s; if (s.step !== 'answer' || m.team !== s.team || !s.q || m.qid !== s.q.id) return false;
    if (m.t === 'sel') return this.select(m.c);
    if (m.t === 'lock') { if (m.c != null) this.select(m.c); return this.lock('team'); }
    if (m.t === 'life') return this.life(m.kind);
    return false;
  }
  tick() {
    const s = this.s;
    if (s.step === 'spin') return this.now >= s.spin.at + s.spin.T && this.chooseCat(s.spin.to);
    if (s.step === 'blive') {
      const b = s.bonus, n = Object.keys(this.h.b.roster).length;
      // closes by itself when the time is up, or when every phone has answered
      return (b.clock.run && (leftOf(b.clock, this.now) <= 0 || (n > 0 && Object.keys(this.h.b.ans).length >= n))) ? this.bonusClose() : false;
    }
    if (s.step !== 'answer') return false;
    if (s.huddle) { if (s.huddle.run && leftOf(s.huddle, this.now) <= 0) return this.endHuddle(); return false; }
    if (s.clock.run && leftOf(s.clock, this.now) <= 0) return this.lock('time');
    return false;
  }
  // Freeze clocks, used for undo and restore so nobody loses time.
  freeze() { const s = this.s; [s.clock, s.huddle, s.bonus && s.bonus.clock].forEach((c) => c && stop(c, this.now)); }
  answerKey() { const q = this.byId[this.h.qid]; return q ? { correct: this.h.correct, opts: this.h.opts, explain: q.explain, review: q.review, d: q.d } : null; }
  serialize() { return { s: this.s, h: this.h }; }
}
