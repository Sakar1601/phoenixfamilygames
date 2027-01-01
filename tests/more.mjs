import assert from 'node:assert/strict';
import { Show } from '../src/show/show.js';

let now = 1000;
const make = () => new Show({ bank: [], now: () => now, rng: () => 0.42 });
const go = (s) => s.cmd(s.game.primary().cmd);
const ok = (m) => console.log('ok  ' + m);
const total = (s) => s.s.teams.map((t) => t.score);

{
  const s = make(); assert(s.cmd('start', { id: 'link', count: 2 }));
  const join = (pid, team) => s.handle({ t: 'player', pid, team }); join('a', 0); join('b', 0); join('c', 1);
  go(s); go(s);
  const g = () => s.game.s, key = () => s.game.key().correct, ans = (pid, team, c) => s.handle({ t: 'ans', pid, team, qid: g().q.id, c });
  s.handle({ t: 'lock', team: 0, qid: g().q.id, c: key() }); assert.deepEqual(g().got, {}, 'team devices do not answer');
  ans('a', 0, key()); ans('a', 0, (key() + 1) % 4); now += 9000; s.tick(); ans('b', 0, (key() + 1) % 4);
  assert.equal(g().step, 'live'); ans('c', 1, key()); assert.equal(g().step, 'closed', 'closes when every phone answered');
  go(s); assert.deepEqual(total(s).slice(0, 3), [200, 300, 0]);
  assert(s.cmd('undo')); assert.equal(total(s)[0], 0); go(s); assert.equal(total(s)[0], 200);
  ok('link: phones, one answer each, team average, earlier worth more, no penalty, undo');
}
for (const id of ['category']) {
  const s = make(); assert(s.cmd('start', { id, count: 2 })); go(s); go(s);
  const g = () => s.game.s, key = () => s.game.key().correct;
  assert.equal(g().shown, 1);
  assert(!JSON.stringify(s.pub()).match(/answerText|"answer"|hostNote|meaning/), 'answer stays hidden');
  const top = g().values[0];
  s.handle({ t: 'lock', team: 0, qid: g().q.id, c: key() });
  s.handle({ t: 'lock', team: 0, qid: g().q.id, c: (key() + 1) % 4 }); // second try ignored
  s.handle({ t: 'lock', team: 1, qid: g().q.id, c: (key() + 1) % 4 });
  now += 9000; s.tick(); assert.equal(g().shown, 2);
  s.handle({ t: 'lock', team: 2, qid: g().q.id, c: key() });
  for (let i = 0; i < 9; i++) { now += 13000; s.tick(); }
  assert.equal(g().step, 'closed'); go(s);
  assert.deepEqual(total(s).slice(0, 4), [top + 100, 0, g().values[1], 0]);
  assert.equal(g().res.first, 0);
  assert(s.cmd('undo')); assert.equal(g().step, 'closed'); assert.equal(total(s)[0], 0); go(s);
  go(s); go(s); for (const t of g().teams) s.handle({ t: 'lock', team: t, qid: g().q.id, c: key() });
  assert.equal(g().step, 'closed', 'closes when all lock'); go(s); go(s); assert.equal(g().step, 'final');
  ok(`${id}: one lock each, earlier worth more, first bonus, wrong floored at 0, undo, auto close`);
}
{
  const s = make(); assert(s.cmd('start', { id: 'feud', count: 6, secs: 30 })); go(s); go(s);
  const g = () => s.game.s, ans = () => s.game.item().answers, type = (team, text) => s.handle({ t: 'g', team, qid: g().q.id, text });
  type(3, ans()[0].text); assert.equal(g().board[0], null, 'only the playing team');
  type(0, ans()[0].also[0] || ans()[0].text); assert.equal(g().board[0].pts, 500);
  type(0, 'zzzz'); assert(g().pending, 'unknown guess waits for the host');
  now += 100000; s.tick(); assert.equal(g().step, 'play', 'clock waits while judging');
  s.cmd('strike'); s.cmd('strike'); assert.equal(g().strikes, 2); s.cmd('strike'); assert.equal(g().step, 'steal');
  type(1, ans()[2].text); assert.equal(g().step, 'done'); assert.deepEqual(total(s).slice(0, 2), [500, 300]);
  go(s); assert(g().board.every(Boolean)); go(s); assert.equal(g().playing, 1); assert.equal(g().stealer, 2);
  go(s); now += 31000; s.tick(); assert.equal(g().step, 'steal'); now += 21000; s.tick(); assert.equal(g().step, 'done');
  ok('feud: turn order, typed match, host judging, three strikes, steal, time up');
}
{
  const s = make(); assert(s.cmd('start', { id: 'memory' })); const g = () => s.game.s;
  go(s); go(s); assert.equal(g().pics.length, 20); now += 31000; s.tick(); assert.equal(g().step, 'write'); assert.equal(g().pics.length, 0, 'hidden while writing');
  now += 61000; s.tick(); assert.equal(g().step, 'mark');
  s.cmd('tally', { team: 0, k: 'right', d: 12 }); s.cmd('tally', { team: 0, k: 'wrong', d: 2 }); s.cmd('tally', { team: 1, k: 'wrong', d: 3 }); go(s);
  assert.deepEqual(total(s).slice(0, 2), [500, 0]);
  go(s); go(s); assert.equal(g().pics.length, 17); assert.equal(g().missing.length, 0); go(s); go(s); assert.equal(g().missing.length, 3);
  s.cmd('tally', { team: 0, k: 'right', d: 9 }); assert.equal(g().tally[0].right, 3, 'capped at three'); go(s); assert.equal(total(s)[0], 650); go(s); assert.equal(g().step, 'final');
  const copy = new Show({ bank: [], saved: s.serialize(), now: () => now }); assert.equal(copy.game.s.step, 'final');
  ok('memory: pictures hidden while writing, plus 50 minus 50, round two, reload');
}
