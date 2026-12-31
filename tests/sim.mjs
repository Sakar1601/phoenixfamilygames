import { Engine, TEAMS } from '../src/engine.js';
import fs from 'fs';
const bank = JSON.parse(fs.readFileSync('src/data/questions.json','utf8'));
let t = 1_000_000;
let seed = 7; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const e = new Engine({ bank, rng, now: () => t });
for (let i = 0; i < 90; i++) e.handle({ t: 'join', pid: 'p' + i, name: 'P' + i, team: i % 6 });
for (let i = 0; i < 6; i++) e.handle({ t: 'lap', team: i });
const step = (ms) => { t += ms; e.tick(); };
let guard = 0;
// ---- snake
e.cmd('startSnake', 12);
const log = [];
while (e.pub.snake.step !== 'end' && guard++ < 20000) {
  const g = e.pub.snake;
  if (g.step === 'roll') e.handle({ t: 'roll', team: g.turn });
  if (g.step === 'question') {
    for (const tm of g.who) if (!e.H.ans[tm] && rng() < 0.2) {
      const right = rng() < 0.6; const c = right ? e.H.correct : (e.H.correct + 1) % 4;
      e.handle({ t: 'ans', team: tm, qid: g.q.id, choice: c });
    }
  }
  step(400);
}
if (guard >= 20000) throw new Error('snake did not finish');
console.log('snake done, scores', e.pub.teams.map(x => x.score), 'rounds', e.pub.snake.round);
// ---- kbc
e.cmd('startKbc');
guard = 0;
const types = new Set();
while (e.pub.kbc.step !== 'end' && guard++ < 40000) {
  const k = e.pub.kbc;
  if (k.step === 'question' && k.q) {
    const r = rng();
    if (!k.used[k.team].fifty && rng() < 0.2) e.handle({ t: 'life', team: k.team, kind: 'fifty' });
    if (!k.used[k.team].team && rng() < 0.15) e.handle({ t: 'life', team: k.team, kind: 'team' });
    if (k.poll && !k.poll.result) {
      for (let i = 0; i < 90; i++) if (rng() < 0.1) e.handle({ t: 'vote', pid: 'p' + i, choice: e.H.correct });
    } else if (r < 0.15) {
      e.handle({ t: 'quit', team: k.team });
    } else if (r < 0.4) {
      const ok = rng() < 0.75; const c = ok ? e.H.correct : [0,1,2,3].filter(x => x !== e.H.correct && !k.removed.includes(x))[0];
      e.handle({ t: 'ans', team: k.team, qid: k.q.id, choice: c });
    }
  }
  step(500);
}
if (guard >= 40000) throw new Error('kbc did not finish');
console.log('kbc done, scores', e.pub.teams.map(x => x.score), 'gained', JSON.stringify(e.pub.kbc.gained));
// unique questions in kbc
const all = Object.values(e.H.kq).flat(); console.log('kbc q unique', new Set(all).size, '/', all.length);
// ---- bonus
for (const n of [1, 2]) {
  e.cmd('startBonus', n);
  step(6500);
  if (e.pub.bonus.step !== 'play') throw new Error('bonus not play ' + e.pub.bonus.step);
  for (let i = 0; i < 90; i++) e.handle({ t: 'sc', pid: 'p' + i, c: Math.floor(rng() * 14), a: 20 });
  step(e.pub.bonus.dur * 1000 + 100);
  step(5200);
  console.log('bonus', n, e.pub.bonus.step, JSON.stringify(e.pub.bonus.results.teams.map(x => x.pts)), 'top', e.pub.bonus.results.top[0]);
}
e.cmd('final');
const sc = e.pub.teams.map(x => x.score);
if (sc.some(x => !Number.isInteger(x) || x < 0)) throw new Error('bad score ' + sc);
console.log('FINAL', sc, JSON.stringify(e.pub.teams.map(x => x.parts)));
// serialization round trip
const s = JSON.parse(JSON.stringify(e.serialize()));
const e2 = new Engine({ bank, rng, now: () => t, saved: s });
console.log('restore ok', e2.pub.phase, e2.H.used.size);
console.log('questions used', e.H.used.size, 'of', bank.questions.length);
