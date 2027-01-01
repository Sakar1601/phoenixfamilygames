// Plays the whole Hot Seat game many times and checks the rules hold.
import fs from 'fs';
import assert from 'assert/strict';
import { Show } from '../src/show/show.js';
import { buildBank, CATS } from '../src/show/bank.js';
import { WORTH } from '../src/show/hotseat.js';
const read = (f) => JSON.parse(fs.readFileSync(new URL('../src/data/' + f, import.meta.url)));
const bank = buildBank(read('questions.json'), read('hotseat-extra.json'));
let t, seed; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const mk = (s = 7) => { t = 1e6; seed = s; return new Show({ bank, now: () => t, rng }); };
const toAnswer = (S) => { S.cmd('next'); S.cmd('cat', 'gk'); S.cmd('next'); S.cmd('next'); S.cmd('next'); return S.game.s; };
const test = (n, f) => { f(); console.log('ok  ' + n); };

test('bank: ids unique, every category can fill a round', () => {
  assert.equal(new Set(bank.map((q) => q.id)).size, bank.length);
  assert.equal(new Set(bank.map((q) => q.text)).size, bank.length);
  for (const c of CATS) assert.ok(bank.filter((q) => q.cat === c.id).length >= 7, c.id);
  for (const q of bank) { assert.equal(new Set(q.options).size, 4, q.id); assert.ok(q.answer >= 0 && q.answer < 4); }
});
test('60 full games: 36 questions, none repeated, scores add up, answer never leaked early', () => {
  for (let run = 1; run <= 60; run++) {
    const S = mk(run); assert.ok(S.cmd('start', { id: 'hotseat', rounds: 6, secs: 120 }));
    const seen = [], turns = {}, exp = [0, 0, 0, 0, 0, 0], firsts = []; let guard = 0;
    while (S.game.s.step !== 'final') {
      assert.ok(guard++ < 3000); const g = S.game.s;
      if (g.step === 'category' && run % 2) { S.cmd('next'); S.cmd('spin'); const to = S.game.s.spin.to; assert.equal(S.game.s.usedCats[to], undefined, 'wheel prefers new categories'); t += 6999; S.tick(); assert.equal(S.game.s.step, 'spin'); t += 1; S.tick(); assert.equal(S.game.s.cat.id, to); }
      else if (g.step === 'category') { const c = g.cats.filter((x) => x.ok); assert.ok(c.length); S.cmd('cat', c[Math.floor(rng() * c.length)].id); }
      else if (g.step === 'answer') {
        const team = g.team, qid = g.q.id, pub = JSON.stringify(S.pub()); assert.ok(!pub.includes('"correct":')); assert.ok(!pub.includes(S.game.byId[qid].explain) || !S.game.byId[qid].explain);
        const other = (team + 1) % 6, v = S.s.v; S.handle({ t: 'lock', team: other, qid, c: 0 }); assert.equal(S.s.v, v, 'other team cannot answer');
        if (rng() < 0.2) S.handle({ t: 'life', team, qid, kind: 'fifty' });
        if (rng() < 0.2) S.handle({ t: 'life', team, qid, kind: 'team' });
        if (rng() < 0.1) { while (S.game.s.step === 'answer') { t += 1000; S.tick(); } assert.equal(S.game.s.locked, null); }
        else { const open = [0, 1, 2, 3].filter((i) => !g.removed.includes(i)); const c = open[Math.floor(rng() * open.length)]; if (c === S.game.h.correct) exp[team] += WORTH[g.round]; S.handle({ t: 'sel', team, qid, c }); S.handle({ t: 'lock', team, qid, c }); assert.equal(S.game.s.step, 'locked'); }
      } else {
        if (g.step === 'round') firsts.push(g.order[0]);
        if (g.step === 'read') { assert.equal(g.q.opts, null, 'options hidden while the question is read'); seen.push(g.q.id); turns[g.team] = (turns[g.team] || 0) + 1; }
        S.cmd('next');
      }
    }
    assert.equal(seen.length, 36); assert.equal(new Set(seen).size, 36); assert.deepEqual(Object.values(turns), [6, 6, 6, 6, 6, 6]);
    assert.deepEqual([...new Set(firsts)], [0]); assert.deepEqual(S.s.teams.map((x) => x.score), exp);
  }
});
test('50:50 keeps the right answer, works once, clears a removed choice', () => {
  for (let i = 1; i < 40; i++) {
    const S = mk(i); S.cmd('start', { id: 'hotseat' }); const g = toAnswer(S), c = S.game.h.correct, w = [0, 1, 2, 3].filter((x) => x !== c);
    S.handle({ t: 'sel', team: g.team, qid: g.q.id, c: w[0] }); S.handle({ t: 'life', team: g.team, qid: g.q.id, kind: 'fifty' });
    assert.equal(g.removed.length, 2); assert.ok(!g.removed.includes(c)); if (g.removed.includes(w[0])) assert.equal(g.sel, null);
    assert.equal(S.cmd('life', 'fifty'), false); assert.equal(S.cmd('select', g.removed[0]), false);
  }
});
test('ask your team stops the main clock for 30 s, then it carries on', () => {
  const S = mk(); S.cmd('start', { id: 'hotseat' }); const g = toAnswer(S); t += 20000; S.tick();
  S.handle({ t: 'life', team: g.team, qid: g.q.id, kind: 'team' }); assert.equal(g.clock.left, 100000);
  t += 29000; S.tick(); assert.ok(g.huddle); t += 1000; S.tick(); assert.equal(g.huddle, null); assert.equal(g.clock.end - t, 100000);
  assert.equal(S.cmd('life', 'team'), false);
});
test('time out locks the highlighted option', () => {
  const S = mk(); S.cmd('start', { id: 'hotseat' }); const g = toAnswer(S); S.handle({ t: 'sel', team: g.team, qid: g.q.id, c: 2 });
  t += 119999; S.tick(); assert.equal(g.step, 'answer'); t += 1; S.tick(); assert.equal(g.step, 'locked'); assert.equal(g.locked, 2);
});
test('pause, add time, swap', () => {
  const S = mk(); S.cmd('start', { id: 'hotseat' }); let g = toAnswer(S); S.cmd('pause'); t += 500000; S.tick(); assert.equal(g.step, 'answer'); assert.equal(g.clock.left, 120000);
  S.cmd('time', 30000); assert.equal(g.clock.left, 150000); const id = g.q.id; assert.ok(S.cmd('swap')); assert.notEqual(S.game.s.q.id, id); assert.equal(S.game.s.step, 'read'); assert.equal(S.game.s.q.opts, null);
});
test('undo takes back a reveal with its points, and a wrong lock with time intact', () => {
  const S = mk(); S.cmd('start', { id: 'hotseat' }); const g = toAnswer(S); t += 10000; const c = S.game.h.correct;
  S.handle({ t: 'lock', team: g.team, qid: g.q.id, c }); S.cmd('next'); assert.equal(S.team(g.team).score, 100);
  S.cmd('undo'); assert.equal(S.game.s.step, 'locked'); assert.equal(S.team(g.team).score, 0);
  t += 60000; S.cmd('undo'); assert.equal(S.game.s.step, 'answer'); assert.equal(S.game.s.clock.left, 110000); assert.equal(S.game.s.clock.run, false);
});
test('changing the category returns its questions', () => {
  const S = mk(); S.cmd('start', { id: 'hotseat' }); S.cmd('next'); S.cmd('cat', 'mandirs'); assert.equal(S.game.h.used.length, 6);
  S.cmd('cat', 'sports'); assert.equal(S.game.h.used.length, 6); assert.equal(S.game.s.usedCats.mandirs, undefined); assert.ok(S.game.free('mandirs').length >= 8);
});
test('refresh in the middle of a question restores it with the clock stopped', () => {
  const S = mk(); S.cmd('start', { id: 'hotseat' }); toAnswer(S); t += 30000; const saved = JSON.parse(JSON.stringify(S.serialize()));
  const R = new Show({ bank, saved, now: () => t, rng }); assert.equal(R.game.s.step, 'answer'); assert.equal(R.game.s.clock.run, false); assert.equal(R.game.s.clock.left, 90000);
  R.cmd('pause'); assert.equal(R.game.s.clock.run, true);
});
test('works with fewer teams and rounds', () => {
  const S = mk(); S.cmd('playing', { team: 1, on: false }); S.cmd('playing', { team: 4, on: false }); S.cmd('start', { id: 'hotseat', rounds: 2, secs: 60 });
  assert.deepEqual(S.game.s.teams, [0, 2, 3, 5]); let n = 0;
  while (S.game.s.step !== 'final') { assert.ok(n++ < 200); const g = S.game.s; if (g.step === 'category') S.cmd('cat', 'satsang'); else if (g.step === 'answer') { S.cmd('select', 0); S.cmd('lock'); } else S.cmd('next'); }
  assert.ok(S.cmd('endGame')); assert.equal(S.used.length, 8);
});
test('wheel lands on every category, never on one without enough questions, and can spin again', () => {
  const hit = new Set();
  for (let i = 1; i < 200; i++) { const S = mk(i * 7919); S.cmd('start', { id: 'hotseat' }); S.cmd('next'); S.game.h.used = bank.filter((q) => q.cat === 'mandirs').map((q) => q.id); S.game.refreshCats(); S.cmd('spin'); t += 7000; S.tick(); hit.add(S.game.s.cat.id);
    const n = S.game.h.used.length; assert.ok(S.cmd('spin')); assert.equal(S.game.h.used.length, n - 6); t += 7000; S.tick(); assert.equal(S.game.h.used.length, n); assert.equal(Object.keys(S.game.s.usedCats).length, 1); }
  assert.equal(hit.size, 7); assert.ok(!hit.has('mandirs'));
});
test('bonus round after rounds 3 and 6: phones join, speed and accuracy set the team percentage', () => {
  const S = mk(); S.cmd('start', { id: 'hotseat', rounds: 6 });
  const join = (pid, team) => S.handle({ t: 'player', pid, team });
  let bonuses = 0, guard = 0;
  while (S.game.s.step !== 'final') {
    assert.ok(guard++ < 2000); const g = S.game.s;
    if (g.step === 'category') S.cmd('cat', g.cats.find((c) => c.ok && c.used == null)?.id || g.cats.find((c) => c.ok).id);
    else if (g.step === 'answer') { S.cmd('select', (S.game.h.correct + 1) % 4); S.cmd('lock'); }
    else if (g.step === 'bjoin') {
      bonuses++; assert.ok(g.round === 2 || g.round === 5);
      join('a', 0); join('b', 0); join('c', 1); join('d', 2); assert.deepEqual(S.s.joined, { 0: 2, 1: 1, 2: 1 });
      assert.equal(g.bonus.q.opts, null, 'options hidden until the question starts'); S.cmd('next');
      const qid = g.bonus.q.id, c = S.game.h.b.correct, before = S.s.teams.map((x) => x.score);
      assert.ok(!JSON.stringify(S.pub()).includes('"correct"'));
      t += 3000; S.handle({ t: 'ans', pid: 'a', team: 0, qid, c, at: t }); S.handle({ t: 'ans', pid: 'a', team: 0, qid, c: (c + 1) % 4, at: t });
      t += 12000; S.handle({ t: 'ans', pid: 'b', team: 0, qid, c, at: t }); S.handle({ t: 'ans', pid: 'c', team: 1, qid, c: (c + 1) % 4, at: t });
      S.tick(); assert.equal(g.step, 'blive'); t += 15000; S.tick(); assert.equal(g.step, 'bclosed');
      S.handle({ t: 'ans', pid: 'd', team: 2, qid, c, at: t }); assert.equal(g.bonus.got.d, undefined, 'late answers do not count');
      S.cmd('next'); const r = Object.fromEntries(g.bonus.res.rows.map((x) => [x.team, x]));
      assert.equal(g.bonus.res.who.a.pct, 95); assert.equal(g.bonus.res.who.b.pct, 75); assert.equal(r[0].pct, 85); assert.equal(r[0].pts, 850); assert.equal(r[1].pct, 0); assert.equal(r[2].pct, 0);
      S.cmd('next'); assert.equal(g.step, 'scores'); assert.equal(S.team(0).score, before[0] + 850);
      S.cmd('undo'); assert.equal(S.game.s.step, 'bresult'); assert.equal(S.team(0).score, before[0]); S.cmd('next');
    } else S.cmd('next');
  }
  assert.equal(bonuses, 2); assert.equal(S.team(0).score, 1700);
});
test('bonus closes when every phone has answered, and can be skipped', () => {
  const S = mk(); S.cmd('start', { id: 'hotseat', rounds: 3 });
  while (S.game.s.step !== 'bjoin') { const g = S.game.s; if (g.step === 'category') S.cmd('cat', 'satsang'); else if (g.step === 'answer') { S.cmd('select', 0); S.cmd('lock'); } else S.cmd('next'); }
  S.handle({ t: 'player', pid: 'a', team: 0 }); const id = S.game.s.bonus.q.id; assert.ok(S.cmd('newBonusQ')); assert.notEqual(S.game.s.bonus.q.id, id);
  S.cmd('next'); S.handle({ t: 'ans', pid: 'a', team: 0, qid: S.game.s.bonus.q.id, c: 0, at: t }); S.tick(); assert.equal(S.game.s.step, 'bclosed');
  assert.ok(S.cmd('skipBonus')); assert.equal(S.game.s.step, 'scores'); S.cmd('next'); assert.equal(S.game.s.step, 'final');
});

const deck = ['kirtan', 'mandir', 'prasang', 'country'].flatMap((kind) => [1, 2, 3].map((n) => ({ id: kind + n, kind, options: ['right', 'w1', 'w2', 'w3'].map((o) => `${o} ${kind}${n}`), emoji: kind === 'country' ? 'x' : '', explain: 'because' })));
const guess = () => { const S = mk(11); assert.ok(S.cmd('start', { id: 'guess', deck, per: 2, secs: 20 })); for (const [pid, team] of [['a', 0], ['b', 0], ['c', 1]]) S.handle({ t: 'player', pid, team }); S.cmd('next'); S.cmd('next'); S.cmd('next'); return S; };
const say = (S, pid, team, right) => { const c = S.game.h.b.correct; S.handle({ t: 'ans', pid, team, qid: S.game.s.bonus.q.id, c: right ? c : (c + 1) % 4, at: t }); };
test('Big Guess: speed and team average set the points, and the answer stays hidden', () => {
  const S = guess(); assert.equal(S.game.s.step, 'blive'); assert.equal(S.game.s.bonus.clock.total, 30000, 'kirtan gets longer');
  assert.ok(!JSON.stringify(S.pub()).includes('"correct":'));
  say(S, 'a', 0, true); say(S, 'b', 0, false); say(S, 'c', 1, true); S.tick(); assert.equal(S.game.s.step, 'bclosed', 'closes when everyone has answered');
  S.cmd('next'); assert.equal(S.team(0).score, 250); assert.equal(S.team(1).score, 500); assert.equal(S.team(2).score, 0);
  S.cmd('next', null); assert.equal(S.game.s.qn, 1); S.cmd('undo'); assert.equal(S.game.s.step, 'bresult'); assert.equal(S.team(1).score, 500);
});
test('Big Guess: all four rounds, skipping, the half-time mandir and the winner', () => {
  const S = guess(); let guard = 0, opened = false;
  while (S.game.s.step !== 'final') {
    assert.ok(guard++ < 100); const g = S.game.s;
    if (g.step === 'blive' && g.kind === 'kirtan' && g.qn === 1) { const before = S.team(1).score; S.cmd('skipQ'); assert.equal(S.team(1).score, before); }
    else if (g.step === 'blive') { if (g.kind === 'mandir' && !opened) { assert.equal(g.more, false); t += 10000; S.tick(); assert.equal(S.game.s.more, true); opened = true; } say(S, 'c', 1, true); S.cmd('next'); }
    else S.cmd('next');
  }
  assert.ok(opened); assert.equal(S.game.s.rounds.length, 4); assert.ok(S.team(1).score > 0);
});
test('Big Guess: a game with no ready questions does not start', () => { const S = mk(3); assert.ok(!S.cmd('start', { id: 'guess', deck: [] })); assert.equal(S.game, null); });
