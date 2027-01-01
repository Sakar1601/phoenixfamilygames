// Plays Akshardham Yatra many times and checks the rules hold.
import fs from 'fs';
import assert from 'assert/strict';
import { Show } from '../src/show/show.js';
import { buildBank } from '../src/show/bank.js';
import { SNAKES, LADDERS, FINISH } from '../src/show/yatra.js';
const read = (f) => JSON.parse(fs.readFileSync(new URL('../src/data/' + f, import.meta.url)));
const bank = buildBank(read('questions.json'), read('hotseat-extra.json')), extra = read('yatra.json').questions;
let t, seed; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const mk = (s = 7) => { t = 1e6; seed = s; return new Show({ bank, now: () => t, rng }); };
const start = (S, turns = 6) => assert.ok(S.cmd('start', { id: 'yatra', turns, secs: 45, extra }));
const test = (n, f) => { f(); console.log('ok  ' + n); };

test('board: no two snakes or ladders share a square', () => {
  const ends = [...SNAKES, ...LADDERS].flatMap((x) => [x[0], x[1]]);
  assert.equal(new Set(ends).size, ends.length);
  for (const [h, tail] of SNAKES) assert.ok(h > tail && h < FINISH);
  for (const [a, b] of LADDERS) assert.ok(a < b && b < FINISH);
});
test('200 games finish, scores stay honest, earlier games are never touched, answer never leaked early', () => {
  const seen = new Set();
  for (let run = 1; run <= 200; run++) {
    const S = mk(run), base = [500, 0, 900, 100, 50, 700];
    S.s.teams.forEach((x, i) => { x.score = base[i]; });
    start(S, run % 2 ? 6 : 30);
    let guard = 0;
    while (S.game.s.step !== 'final') {
      assert.ok(guard++ < 3000, 'game must end'); const g = S.game.s; seen.add(g.step + (g.snake ? g.snake.name : ''));
      if (['read', 'answer', 'locked'].includes(g.step)) assert.ok(!JSON.stringify(S.pub()).includes('"correct":'));
      if (g.step === 'roll') { S.handle({ t: 'roll', team: (g.team + 1) % 6, ti: g.ti, round: g.round }); assert.equal(g.step, 'roll', 'only the team on turn rolls'); S.handle({ t: 'roll', team: g.team, ti: g.ti, round: g.round }); assert.equal(S.game.s.step, 'move'); }
      else if (g.step === 'move') { t += g.move.T; S.tick(); }
      else if (g.step === 'gift') assert.ok(S.cmd('gift', g.teams.find((x) => x !== g.team)));
      else if (g.step === 'answer') { if (rng() < 0.2) { t += 45000; S.tick(); } else { const c = rng() < 0.6 ? S.game.h.correct : (S.game.h.correct + 1) % 4; S.handle({ t: 'lock', team: g.team, qid: g.q.id, c }); } }
      else assert.ok(S.cmd('next'), g.step);
      for (const x of S.game.s.teams) { assert.ok(S.game.s.earned[x] >= 0); assert.equal(S.s.teams[x].score, base[x] + S.game.s.earned[x]); assert.ok(S.game.s.pos[x] >= 1 && S.game.s.pos[x] <= FINISH); }
    }
  }
  for (const [, , n] of SNAKES) assert.ok(seen.has('snake' + n), 'snake ' + n + ' was met');
});
test('two dice: every total is the sum, 2 to 12, and the token moves that far', () => {
  const seen = new Set();
  for (let run = 1; run <= 300; run++) {
    const S = mk(run * 104729); start(S); S.cmd('next'); S.cmd('roll'); const g = S.game.s;
    assert.equal(g.dice.length, 2); for (const d of g.dice) assert.ok(d >= 1 && d <= 6);
    assert.equal(g.die, g.dice[0] + g.dice[1]); assert.equal(g.move.to, 1 + g.die); seen.add(g.die);
  }
  assert.equal(seen.size, 11);
});
test('undo takes back a roll; a reload keeps the game with the clock stopped', () => {
  const S = mk(3); start(S); S.cmd('next'); const before = JSON.stringify(S.game.s.pos);
  S.cmd('roll'); S.cmd('undo'); assert.equal(S.game.s.step, 'roll'); assert.equal(JSON.stringify(S.game.s.pos), before);
  let n = 0; while (S.game.s.step !== 'answer') { assert.ok(n++ < 50); const g = S.game.s; g.step === 'roll' ? S.cmd('roll') : g.step === 'gift' ? S.cmd('gift', g.teams.find((x) => x !== g.team)) : S.cmd('next'); }
  t += 5000; const R = new Show({ bank, saved: JSON.parse(JSON.stringify(S.serialize())), now: () => t, rng });
  assert.equal(R.game.s.step, 'answer'); assert.equal(R.game.s.clock.run, false); assert.ok(R.game.answerKey());
});
test('satsang questions only until they run out, none repeated', () => {
  const S = mk(5); start(S, 30); const ids = [], cats = new Set(), all = [...bank, ...extra.map((q) => ({ ...q, cat: 'satsang' }))];
  for (let i = 0; i < 40; i++) { S.game.ask(); ids.push(S.game.s.q.id); cats.add(all.find((q) => q.id === S.game.s.q.id).cat); }
  assert.equal(new Set(ids).size, 40); for (const c of cats) assert.ok(['satsang', 'mandirs', 'scriptures'].includes(c));
});
