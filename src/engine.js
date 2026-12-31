// Game engine. Runs only on the host laptop. Pure logic: no DOM, no network.
// Public state (pub) is broadcast to everyone, private state (H) stays on the host.

export const TEAMS = [
  { id: 0, name: 'Aagna', color: '#E8912D' },
  { id: 1, name: 'Upasana', color: '#3B7DD8' },
  { id: 2, name: 'Dharma', color: '#2E9E6B' },
  { id: 3, name: 'Gyan', color: '#D9577A' },
  { id: 4, name: 'Vairagya', color: '#8B6FD6' },
  { id: 5, name: 'Bhakti', color: '#1FA6A6' },
];

export const N_TILES = 40;
const TILE_MAP = (() => {
  const t = Array(N_TILES + 1).fill('q');
  [8, 16, 22, 30, 37].forEach((i) => (t[i] = 'snake'));
  [5, 13, 20, 27, 34].forEach((i) => (t[i] = 'blessing'));
  [10, 18, 25, 32, 38].forEach((i) => (t[i] = 'steal'));
  [12, 24, 35].forEach((i) => (t[i] = 'showdown'));
  t[0] = 'start';
  t[N_TILES] = 'finish';
  return t;
})();
export const tileType = (i) => TILE_MAP[i] || 'q';

export const KBC_WORTH = [50, 100, 200, 350, 500];
export const KBC_SAFE_AT = 1; // index of the checkpoint question (Q2 = 20 points)
const T = {
  AUTO_ROLL: 25000, ROLLING: 2300, LANDED: 3000, SNAKE_Q: 22000, SNAKE_Q_MEDIA: 30000, SNAKE_REVEAL: 8000,
  KBC_INTRO: 4000, KBC_Q: 30000, KBC_LOCKED: 3800, KBC_REVEAL: 5500, KBC_RESULT: 7000, POLL: 15000,
  BONUS_READY: 6000, BONUS_GRACE: 5000,
};

function shuffle(a, rng) {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}
const clean = (s) => String(s || '').replace(/[<>]/g, '').trim().slice(0, 24);

export class Engine {
  constructor({ bank, rng = Math.random, now = Date.now, snakeTurns = 12, saved = null }) {
    this.rng = rng;
    this.now = now;
    this.bank = bank.questions;
    this.byId = Object.fromEntries(this.bank.map((q) => [q.id, q]));
    this.snakeTurns = snakeTurns;
    this.dirty = true;
    if (saved && saved.pub && saved.H) {
      this.pub = saved.pub;
      this.H = saved.H;
      this.H.used = new Set(saved.H.used || []);
    } else this.reset();
  }

  // ---------- state helpers ----------
  reset() {
    this.pub = {
      v: 0, phase: 'lobby', auto: true,
      teams: TEAMS.map((t) => ({ id: t.id, name: t.name, color: t.color, score: 0, pos: 0, n: 0, on: false, parts: { snake: 0, kbc: 0, b1: 0, b2: 0 } })),
      snake: null, kbc: null, bonus: null, banner: null,
    };
    this.H = { players: {}, laptops: {}, used: new Set(), ans: {}, sel: {}, votes: {}, correct: null, bsc: {}, sq: null, kq: {}, order: [], turnIdx: 0, lastCats: [] };
    this.touch();
  }
  touch() { this.pub.v++; this.dirty = true; }
  serialize() { return { pub: this.pub, H: { ...this.H, used: [...this.H.used] } }; }
  recount() {
    const n = [0, 0, 0, 0, 0, 0];
    for (const p of Object.values(this.H.players)) n[p.team]++;
    this.pub.teams.forEach((t) => { t.n = n[t.id]; t.on = this.now() - (this.H.laptops[t.id] || 0) < 25000; });
  }
  ctl() {
    const g = this.pub.snake && this.pub.phase === 'snake' ? this.pub.snake : null;
    const k = this.pub.phase === 'kbc' ? this.pub.kbc : null;
    const out = { ans: Object.keys(this.H.ans).map(Number), sel: this.H.sel, voted: Object.keys(this.H.votes).length };
    if (this.pub.phase === 'bonus') {
      out.live = this.bonusLive();
    }
    return out;
  }
  drawFrom(filter, { cat } = {}) {
    let c = this.bank.filter((q) => !this.H.used.has(q.id) && filter(q));
    if (!c.length) c = this.bank.filter((q) => filter(q));
    if (!c.length) c = this.bank;
    if (cat) {
      const alt = c.filter((q) => !this.H.lastCats.slice(-2).every((x) => x === q.category));
      if (alt.length) c = alt;
    }
    const q = c[Math.floor(this.rng() * c.length)];
    this.H.used.add(q.id);
    return q;
  }
  present(q, exclude = []) {
    const idx = shuffle([0, 1, 2, 3], this.rng);
    const opts = idx.map((i) => q.options[i]);
    return {
      pubQ: { id: q.id, text: q.q, opts, media: q.media || null, cat: q.category, diff: q.difficulty },
      correct: idx.indexOf(q.answer),
    };
  }

  // ---------- upstream messages ----------
  handle(m) {
    if (!m || typeof m !== 'object') return;
    const now = this.now();
    const team = Number.isInteger(m.team) && m.team >= 0 && m.team < 6 ? m.team : null;
    switch (m.t) {
      case 'join': {
        if (team === null || !m.pid) return;
        const name = clean(m.name) || 'Guest';
        this.H.players[m.pid] = { name, team, last: now };
        this.recount(); this.touch(); break;
      }
      case 'lap': // laptop heartbeat
        if (team === null) return;
        this.H.laptops[team] = now; this.recount(); this.dirty = true; break;
      case 'hello': this.needSnapshot = true; break;
      case 'roll': this.onRoll(team); break;
      case 'sel': this.onSel(team, m.choice); break;
      case 'ans': this.onAnswer(team, m.qid, m.choice); break;
      case 'quit': this.onQuit(team); break;
      case 'life': this.onLifeline(team, m.kind); break;
      case 'vote': this.onVote(m.pid, m.choice); break;
      case 'sc': {
        if (!m.pid || !this.H.players[m.pid]) return;
        const b = this.pub.bonus;
        if (!b || b.step === 'done') return;
        const prev = this.H.bsc[m.pid];
        if (!prev || m.c >= prev.c) this.H.bsc[m.pid] = { c: Math.max(0, Math.min(200, m.c | 0)), a: Math.max(0, Math.min(400, m.a | 0)) };
        this.dirty = true;
        break;
      }
    }
  }

  // ---------- host commands ----------
  cmd(name, arg) {
    const p = this.pub;
    switch (name) {
      case 'lobby': p.phase = 'lobby'; p.banner = null; break;
      case 'startSnake': this.startSnake(arg); break;
      case 'startKbc': this.startKbc(); break;
      case 'startBonus': this.startBonus(arg); break;
      case 'final': p.phase = 'final'; break;
      case 'reset': this.reset(); return;
      case 'auto': p.auto = !!arg; break;
      case 'score': { const t = p.teams[arg.team]; if (t) t.score = Math.max(0, t.score + (arg.delta | 0)); break; }
      case 'next': this.skipNow(); break;
      case 'revealNow': this.skipNow(true); break;
      case 'roll': if (p.snake) this.onRoll(p.snake.turn, true); break;
      case 'kick': delete this.H.players[arg]; this.recount(); break;
      case 'swapQ': { const g = p.phase === 'snake' ? p.snake : null; if (g && g.step === 'question') this.snakeAsk(this.now()); break; }
    }
    this.touch();
  }
  skipNow() {
    const g = this.curGame();
    if (g) { g.until = this.now(); this.tick(); }
  }
  upcoming() {
    const p = this.pub, byId = Object.fromEntries(this.bank.map((q) => [q.id, q]));
    const nm = (i) => p.teams[i].name;
    const out = {};
    if (p.snake && p.phase === 'snake') {
      const g = p.snake, order = this.H.order, nx = [];
      for (let i = 1; i <= 4; i++) nx.push(nm(order[(this.H.turnIdx + i) % 6]));
      out.snake = { roundsLeft: Math.max(0, g.total - g.round - (g.step === 'end' ? 0 : 1)), nextTeams: nx };
    }
    if (this.H.order.length && Object.keys(this.H.kq).length) {
      const cur = p.kbc && p.phase === 'kbc' ? p.kbc.idx : -1;
      out.kbc = this.H.order.map((t, i) => ({ team: nm(t), state: i < cur ? 'done' : i === cur ? 'now' : 'next', qs: (this.H.kq[t] || []).map((id) => { const q = byId[id]; return q ? { text: q.q, answer: q.options[q.answer], cat: q.category } : null; }).filter(Boolean) }));
    }
    return out;
  }
  curGame() { const p = this.pub; return p.phase === 'snake' ? p.snake : p.phase === 'kbc' ? p.kbc : p.phase === 'bonus' ? p.bonus : null; }

  // ---------- time ----------
  tick() {
    const now = this.now();
    this.recount();
    const p = this.pub;
    const g = this.curGame();
    if (!g) return;
    if (p.phase === 'kbc' && g.poll && !g.poll.result && now >= g.poll.endsAt) this.closePoll();
    if (g.until != null && now >= g.until) {
      if (p.phase === 'snake') this.advSnake(now);
      else if (p.phase === 'kbc') this.advKbc(now);
      else if (p.phase === 'bonus') this.advBonus(now);
      this.touch();
    }
  }

  // =============== SNAKE & LADDER ===============
  startSnake(turns) {
    const p = this.pub;
    this.H.used = new Set(this.H.used);
    p.phase = 'snake';
    this.H.order = shuffle([0, 1, 2, 3, 4, 5], this.rng);
    this.H.turnIdx = 0;
    p.snake = { step: 'roll', turn: this.H.order[0], round: 0, total: turns || this.snakeTurns, die: 0, tile: { idx: 0, type: 'start' }, q: null, startAt: 0, endsAt: 0, who: [], res: null, until: this.now() + T.AUTO_ROLL, rollAt: this.now() };
    this.H.ans = {}; this.H.sel = {};
  }
  onRoll(team, force) {
    const g = this.pub.snake;
    if (this.pub.phase !== 'snake' || !g || g.step !== 'roll') return;
    if (!force && team !== g.turn) return;
    this.doRoll();
    this.touch();
  }
  doRoll() {
    const g = this.pub.snake;
    g.die = 1 + Math.floor(this.rng() * 6);
    g.step = 'rolling';
    g.until = this.now() + T.ROLLING;
  }
  advSnake(now) {
    const p = this.pub, g = p.snake;
    switch (g.step) {
      case 'roll': this.doRoll(); break;
      case 'rolling': {
        const t = p.teams[g.turn];
        let np = t.pos + g.die;
        g.lap = false;
        if (np > N_TILES) { np -= N_TILES; g.lap = true; }
        t.pos = np;
        g.tile = { idx: np, type: tileType(np) };
        if (g.lap) { t.score += 60; t.parts.snake += 60; }
        g.step = 'landed';
        g.until = now + T.LANDED;
        break;
      }
      case 'landed': this.snakeAsk(now); break;
      case 'question': this.snakeResolve(now); break;
      case 'reveal': {
        g.round++;
        if (g.round >= g.total) { g.step = 'end'; g.until = null; g.q = null; g.res = null; break; }
        this.H.turnIdx = (this.H.turnIdx + 1) % 6;
        g.turn = this.H.order[this.H.turnIdx];
        g.step = 'roll'; g.q = null; g.res = null; g.who = []; g.lap = false;
        g.until = now + T.AUTO_ROLL; g.rollAt = now;
        break;
      }
    }
  }
  snakeAsk(now) {
    const p = this.pub, g = p.snake;
    const type = g.tile.type;
    let who = [0, 1, 2, 3, 4, 5];
    let q;
    if (type === 'showdown') {
      const others = p.teams.filter((t) => t.id !== g.turn).sort((a, b) => b.score - a.score);
      who = [g.turn, others[0].id];
      q = this.drawFrom((x) => x.use === 'showdown');
    } else {
      const round = g.round;
      const maxD = round < 4 ? 2 : round < 8 ? 3 : 4;
      q = this.drawFrom((x) => x.use === 'snake' && x.difficulty <= maxD, { cat: true });
    }
    this.H.lastCats.push(q.category);
    const { pubQ, correct } = this.present(q);
    this.H.correct = correct;
    this.H.ans = {}; this.H.sel = {};
    g.q = pubQ;
    g.who = who;
    g.startAt = now;
    const lim = q.media ? T.SNAKE_Q_MEDIA : T.SNAKE_Q;
    g.endsAt = now + lim;
    g.until = g.endsAt;
    g.step = 'question';
    g.res = null;
  }
  onAnswer(team, qid, choice) {
    const p = this.pub, now = this.now();
    if (team === null || !Number.isInteger(choice)) return;
    if (p.phase === 'snake') {
      const g = p.snake;
      if (!g || g.step !== 'question' || !g.q || g.q.id !== qid || !g.who.includes(team) || this.H.ans[team]) return;
      this.H.ans[team] = { c: choice, t: now - g.startAt };
      if (g.who.every((w) => this.H.ans[w])) g.until = Math.min(g.until, now + 900);
      this.touch();
    } else if (p.phase === 'kbc') {
      const k = p.kbc;
      if (!k || k.step !== 'question' || team !== k.team || !k.q || k.q.id !== qid) return;
      if (k.removed.includes(choice) || choice < 0 || choice > 3) return;
      if (k.poll && !k.poll.result) return;
      this.H.locked = choice;
      k.locked = choice;
      k.step = 'locked';
      k.until = now + T.KBC_LOCKED;
      this.touch();
    }
  }
  snakeResolve(now) {
    const p = this.pub, g = p.snake;
    const lim = g.endsAt - g.startAt;
    const res = { correct: this.H.correct, teams: [], fx: [] };
    const turn = g.turn;
    const rows = g.who.map((id) => {
      const a = this.H.ans[id];
      return { id, pick: a ? a.c : null, ok: !!a && a.c === this.H.correct, t: a ? a.t : lim, pts: 0 };
    });
    const add = (id, n) => { const t = p.teams[id]; t.score += n; t.parts.snake += n; };
    const type = g.tile.type;
    if (type === 'showdown') {
      const w = rows.filter((r) => r.ok).sort((a, b) => a.t - b.t)[0];
      if (w) { w.pts = 40; add(w.id, 40); res.fx.push(`${p.teams[w.id].name} wins the showdown, +40`); }
      else res.fx.push('Nobody got it. No points.');
    } else {
      for (const r of rows) {
        if (!r.ok) continue;
        const base = Math.round(60 - 30 * Math.min(1, r.t / lim));
        r.pts = r.id === turn ? base : Math.round(base / 2);
        add(r.id, r.pts);
      }
      const tr = rows.find((r) => r.id === turn);
      if (type === 'blessing') { add(turn, 50); res.fx.push(`Blessing! ${p.teams[turn].name} gets +50`); }
      if (type === 'steal') {
        if (tr && tr.ok) {
          const lead = p.teams.filter((t) => t.id !== turn).sort((a, b) => b.score - a.score)[0];
          const take = Math.min(30, lead.score);
          if (take > 0) { lead.score -= take; lead.parts.snake -= take; add(turn, take); res.fx.push(`${p.teams[turn].name} takes ${take} from ${lead.name}`); }
          else res.fx.push('Nothing to take yet.');
        } else res.fx.push('Steal missed: it needed a correct answer.');
      }
      if (type === 'snake') {
        const t = p.teams[turn];
        const loss = Math.floor(t.score * 0.1);
        const each = Math.floor(loss / 5);
        if (each > 0) {
          p.teams.forEach((x) => { if (x.id !== turn) add(x.id, each); });
          t.score -= each * 5; t.parts.snake -= each * 5;
          res.fx.push(`Snake! ${t.name} gives ${each} to every other team`);
        } else res.fx.push('Snake! No points to lose yet.');
      }
    }
    if (g.lap) res.fx.unshift(`${p.teams[turn].name} completed a lap, +60`);
    res.teams = rows;
    g.res = res;
    g.step = 'reveal';
    g.until = p.auto ? now + T.SNAKE_REVEAL : null;
  }

  // =============== KBC ===============
  startKbc() {
    const p = this.pub;
    p.phase = 'kbc';
    this.H.order = shuffle([0, 1, 2, 3, 4, 5], this.rng);
    // reserve questions for every team and level, unique
    const lv = (L) => this.bank.filter((q) => q.use === `kbc:L${L}`);
    this.H.kq = {};
    const want = [[1, 1], [2, 2], [3, 3], [3, 4], [4, 5]]; // [difficulty, level]
    const picks = [];
    for (let L = 1; L <= 5; L++) {
      const pool = shuffle(lv(L).filter((q) => !this.H.used.has(q.id)), this.rng);
      const d = want[L - 1][0];
      const extra = shuffle(this.bank.filter((q) => q.use === 'snake' && !this.H.used.has(q.id) && q.category !== 'Maths' && q.category !== 'Number sequence' && Math.abs(q.difficulty - d) <= (L === 1 ? 1 : 0) && !pool.includes(q)), this.rng);
      picks.push(pool.concat(extra).slice(0, 6));
    }
    for (let i = 0; i < 6; i++) {
      const t = this.H.order[i];
      this.H.kq[t] = picks.map((arr) => arr[i % arr.length].id);
      this.H.kq[t].forEach((id) => this.H.used.add(id));
    }
    p.kbc = {
      step: 'intro', idx: 0, team: this.H.order[0], order: this.H.order.slice(), qn: 0, pot: 0, safe: 0, q: null, removed: [], poll: null,
      used: Object.fromEntries(TEAMS.map((t) => [t.id, { fifty: false, team: false, sabha: false }])),
      locked: null, outcome: null, correct: null, startAt: 0, endsAt: 0, until: this.now() + T.KBC_INTRO, result: null, gained: {},
    };
    this.H.votes = {}; this.H.sel = {};
  }
  kbcAsk(now) {
    const k = this.pub.kbc;
    const id = this.H.kq[k.team][k.qn];
    const q = this.byId[id];
    const { pubQ, correct } = this.present(q);
    this.H.correct = correct;
    this.H.sel = {}; this.H.votes = {};
    k.q = { ...pubQ, level: k.qn + 1, worth: KBC_WORTH[k.qn] };
    k.removed = []; k.poll = null; k.locked = null; k.correct = null; k.outcome = null;
    k.startAt = now; k.endsAt = now + T.KBC_Q; k.until = k.endsAt; k.step = 'question';
  }
  advKbc(now) {
    const p = this.pub, k = p.kbc;
    switch (k.step) {
      case 'intro': this.kbcAsk(now); break;
      case 'question': // timeout
        this.kbcReveal(now, true); break;
      case 'locked': this.kbcReveal(now, false); break;
      case 'reveal':
        if (k.outcome === 'correct' && k.qn < 4) { k.qn++; this.kbcAsk(now); }
        else this.kbcFinishTeam(now);
        break;
      case 'result':
        k.idx++;
        if (k.idx >= 6) { k.step = 'end'; k.until = null; k.q = null; break; }
        k.team = k.order[k.idx]; k.qn = 0; k.pot = 0; k.safe = 0; k.q = null; k.poll = null; k.removed = [];
        k.step = 'intro'; k.until = now + T.KBC_INTRO; k.outcome = null; k.result = null;
        break;
    }
  }
  kbcReveal(now, timeout) {
    const k = this.pub.kbc;
    k.correct = this.H.correct;
    if (timeout) { k.outcome = 'timeout'; k.pot = k.safe; }
    else if (k.locked === this.H.correct) {
      k.outcome = 'correct'; k.pot = KBC_WORTH[k.qn];
      if (k.qn === KBC_SAFE_AT) k.safe = KBC_WORTH[KBC_SAFE_AT];
    } else { k.outcome = 'wrong'; k.pot = k.safe; }
    k.step = 'reveal';
    k.until = this.pub.auto ? now + T.KBC_REVEAL : null;
  }
  kbcFinishTeam(now) {
    const p = this.pub, k = p.kbc;
    const t = p.teams[k.team];
    t.score += k.pot; t.parts.kbc += k.pot;
    k.gained[k.team] = k.pot;
    k.result = { team: k.team, pot: k.pot, how: k.outcome };
    k.step = 'result';
    k.until = now + T.KBC_RESULT;
  }
  onSel(team, choice) {
    const k = this.pub.kbc;
    if (this.pub.phase !== 'kbc' || !k || k.step !== 'question' || team !== k.team) return;
    if (!Number.isInteger(choice) || choice < 0 || choice > 3 || k.removed.includes(choice)) return;
    this.H.sel[team] = choice; this.dirty = true;
  }
  onQuit(team) {
    const k = this.pub.kbc;
    if (this.pub.phase !== 'kbc' || !k || k.step !== 'question' || team !== k.team) return;
    k.outcome = 'quit';
    k.correct = this.H.correct;
    // the pot stays what the team had already won
    k.step = 'reveal'; k.until = this.now() + 4500;
    this.touch();
  }
  onLifeline(team, kind) {
    const k = this.pub.kbc;
    if (this.pub.phase !== 'kbc' || !k || k.step !== 'question' || team !== k.team) return;
    if (!['fifty', 'team', 'sabha'].includes(kind) || k.used[team][kind]) return;
    if (k.poll && !k.poll.result) return;
    const now = this.now();
    k.used[team][kind] = true;
    if (kind === 'fifty') {
      const wrong = [0, 1, 2, 3].filter((i) => i !== this.H.correct && !k.removed.includes(i));
      k.removed = k.removed.concat(shuffle(wrong, this.rng).slice(0, 2));
      if (this.H.sel[team] != null && k.removed.includes(this.H.sel[team])) delete this.H.sel[team];
    } else {
      k.poll = { kind, endsAt: now + T.POLL, result: null, team };
      this.H.votes = {};
      k.endsAt += T.POLL; k.until = k.endsAt;
    }
    this.touch();
  }
  onVote(pid, choice) {
    const k = this.pub.kbc;
    if (this.pub.phase !== 'kbc' || !k || !k.poll || k.poll.result) return;
    const pl = this.H.players[pid];
    if (!pl || !Number.isInteger(choice) || choice < 0 || choice > 3 || k.removed.includes(choice)) return;
    if (k.poll.kind === 'team' && pl.team !== k.team) return;
    this.H.votes[pid] = choice; this.dirty = true;
  }
  closePoll() {
    const k = this.pub.kbc;
    const c = [0, 0, 0, 0];
    Object.values(this.H.votes).forEach((v) => c[v]++);
    const tot = c.reduce((a, b) => a + b, 0);
    k.poll.result = { counts: c, pct: c.map((x) => (tot ? Math.round((100 * x) / tot) : 0)), total: tot };
    this.touch();
  }

  // =============== BONUS (rapid fire) ===============
  startBonus(n) {
    const p = this.pub;
    n = n === 2 ? 2 : 1;
    p.phase = 'bonus';
    const dur = n === 1 ? 60 : 30;
    const take = n === 1 ? 50 : 36;
    const cand = this.bank.filter((q) => q.type !== 'photo' && q.difficulty <= 2 && q.use !== 'showdown');
    let pool = shuffle(cand.filter((q) => !this.H.used.has(q.id)), this.rng);
    if (pool.length < take) pool = pool.concat(shuffle(cand.filter((q) => this.H.used.has(q.id)), this.rng));
    const picked = pool.slice(0, take);
    picked.forEach((q) => this.H.used.add(q.id));
    const qs = picked.map((q) => { const { pubQ, correct } = this.present(q); return { t: pubQ.text, o: pubQ.opts, a: correct }; });
    const now = this.now();
    this.H.bsc = {};
    p.bonus = { n, step: 'ready', dur, startAt: now + T.BONUS_READY, endsAt: now + T.BONUS_READY + dur * 1000, qs, until: now + T.BONUS_READY, results: null };
  }
  advBonus(now) {
    const b = this.pub.bonus;
    if (b.step === 'ready') { b.step = 'play'; b.until = b.endsAt; }
    else if (b.step === 'play') { b.step = 'collect'; b.until = now + T.BONUS_GRACE; }
    else if (b.step === 'collect') this.bonusFinish();
  }
  bonusLive() {
    const teams = this.pub.teams.map((t) => ({ id: t.id, n: 0, c: 0, a: 0 }));
    for (const [pid, s] of Object.entries(this.H.bsc)) {
      const pl = this.H.players[pid]; if (!pl) continue;
      teams[pl.team].c += s.c; teams[pl.team].a += s.a;
    }
    this.pub.teams.forEach((t) => (teams[t.id].n = t.n));
    return teams.map((t) => ({ ...t, avg: t.n ? t.c / t.n : 0 }));
  }
  bonusFinish() {
    const p = this.pub, b = p.bonus;
    const live = this.bonusLive();
    const teams = live.map((t) => ({ id: t.id, avg: Math.round(t.avg * 10) / 10, pts: Math.round(t.avg * (b.n === 1 ? 15 : 25)), n: t.n, c: t.c }));
    teams.forEach((t) => { p.teams[t.id].score += t.pts; p.teams[t.id].parts['b' + b.n] += t.pts; });
    const top = Object.entries(this.H.bsc)
      .filter(([pid]) => this.H.players[pid])
      .map(([pid, s]) => ({ name: this.H.players[pid].name, team: this.H.players[pid].team, c: s.c, a: s.a }))
      .sort((x, y) => y.c - x.c || x.a - y.a).slice(0, 5);
    b.results = { teams, top };
    b.step = 'done'; b.until = null;
  }
}
