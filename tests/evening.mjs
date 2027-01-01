// Plays many whole evenings, all seven games one after another, and keeps its own score sheet.
// After every step the console's scores must match the sheet, through undo and reloads too.
import fs from 'fs';
import assert from 'assert/strict';
import { Show } from '../src/show/show.js';
import { buildBank } from '../src/show/bank.js';
const read = (f) => JSON.parse(fs.readFileSync(new URL('../src/data/' + f, import.meta.url)));
const bank = buildBank(read('questions.json'), read('hotseat-extra.json')), extra = read('yatra.json').questions;
const deck = Object.entries(read('guess.json')).filter(([k]) => ['kirtan', 'mandir', 'prasang', 'country'].includes(k))
  .flatMap(([kind, list]) => list.map((q) => ({ id: q.id, kind, options: [q.options[q.answer], ...q.options.filter((_, i) => i !== q.answer)], emoji: q.emoji || '', explain: '', src: null, media: false })));

let t, seed; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = (n) => Math.floor(rng() * n), chance = (p) => rng() < p;
const OPTS = {
  hotseat: { rounds: 3, secs: 60, bsecs: 20 }, guess: { deck, per: 3, secs: 20 }, yatra: { turns: 4, secs: 45, extra },
  link: { count: 3 }, category: { count: 3 }, feud: { count: 6, secs: 30 }, memory: { look: 30, write: 60 },
};
const seen = {};

function evening(run) {
  t = 1e6; seed = run * 977 + 3;
  let S = new Show({ bank, now: () => t, rng });
  const nTeams = [6, 6, 4, 2][run % 4];
  S.s.teams.forEach((x, i) => { x.playing = i < nTeams; });
  const sheet = [0, 0, 0, 0, 0, 0], add = (i, n) => { sheet[i] = Math.max(0, sheet[i] + n); };
  const check = (where) => assert.deepEqual(S.s.teams.map((x) => x.score), sheet, `${where} (evening ${run})`);

  // the same guests' phones stay on all evening
  const phones = []; for (let team = 0; team < nTeams; team++) for (let p = 0; p < 1 + pick(3); p++) phones.push({ pid: `p${team}-${p}`, team });
  for (const id of Object.keys(OPTS)) {
    assert.ok(S.cmd('start', { id, ...OPTS[id] }), 'start ' + id);
    assert.equal(S.cmd('finale'), false, 'no final standings during a game');
    const ping = () => phones.forEach((p) => S.handle({ t: 'player', ...p }));
    let guard = 0, sent = [], yEarned = null, picks = {}, order = 0;
    const g = () => S.game.s;

    // one ordinary step, then score it on the sheet
    while (g().step !== 'final') {
      assert.ok(guard++ < 4000, `${id} must end (stuck at ${g().step})`);
      (seen[id] ||= new Set()).add(g().step);
      ping();
      // now and then the console page is reloaded, or a step is undone and done again
      if (chance(0.03)) { S = new Show({ bank, now: () => t, rng, saved: JSON.parse(JSON.stringify(S.serialize())) }); check(id + ' reload'); if (g().clock && !g().clock.run && ['answer', 'live', 'play', 'steal', 'show', 'write'].includes(g().step)) assert.ok(S.cmd('pause'), id + ' resume'); if (g().bonus?.clock && g().step === 'blive' && !g().bonus.clock.run) assert.ok(S.cmd('pause')); }
      const step = g().step, before = JSON.stringify(sheet);

      if (id === 'hotseat' || id === 'guess') {
        if (step === 'category') assert.ok(S.cmd('spin'));
        else if (step === 'spin') { t += 8000; S.tick(); }
        else if (step === 'answer') { const c = chance(0.6) ? S.game.h.correct : (S.game.h.correct + 1) % 4; if (chance(0.15)) { t += 61000; S.tick(); } else S.handle({ t: 'lock', team: g().team, qid: g().q.id, c }); }
        else if (step === 'blive') {
          const total = g().bonus.clock.total, correct = S.game.h.b.correct; sent = [];
          for (const p of phones) if (chance(0.8)) { t += pick(900); const c = chance(0.6) ? correct : (correct + 1) % 4; S.handle({ t: 'ans', ...p, qid: g().bonus.q.id, c, at: t }); const got = g().bonus.got[p.pid]; if (got != null) sent.push({ ...p, ok: c === correct, left: total - got }); }
          if (g().step === 'blive') { t += total; S.tick(); }
          assert.equal(g().step, 'bclosed');
        } else {
          const worth = g().worth, team = g().team, b = g().bonus;
          assert.ok(S.cmd('next'), `${id} next at ${step}`);
          if (id === 'hotseat' && step === 'locked' && g().res.ok) add(team, worth);
          // bonus and Big Guess points: the average of the team's phones, each 50 to 100 percent by speed
          const points = () => g().teams.forEach((tm) => { const mine = phones.filter((p) => p.team === tm), pcts = mine.map((p) => { const a = sent.find((x) => x.pid === p.pid); return a?.ok ? Math.round(50 + 50 * Math.max(0, Math.min(1, a.left / b.clock.total))) : 0; }); const avg = Math.round(pcts.reduce((x, y) => x + y, 0) / pcts.length); add(tm, Math.round((avg * b.worth) / 1000) * 10); });
          if (id === 'guess' && step === 'bclosed') points();
          if (id === 'hotseat' && step === 'bresult') points();
        }
      } else if (id === 'yatra') {
        if (step === 'roll') assert.ok(S.cmd('roll'));
        else if (step === 'move') { t += g().move.T; S.tick(); }
        else if (step === 'gift') assert.ok(S.cmd('gift', g().teams.find((x) => x !== g().team)));
        else if (step === 'answer') { if (chance(0.15)) { t += 46000; S.tick(); } else S.handle({ t: 'lock', team: g().team, qid: g().q.id, c: chance(0.6) ? S.game.h.correct : (S.game.h.correct + 1) % 4 }); }
        else assert.ok(S.cmd('next'), 'yatra next at ' + step);
        // the Yatra can move points between teams, so its own ledger is the sheet; it may only touch points won in it
        yEarned ||= Object.fromEntries(g().teams.map((x) => [x, 0]));
        for (const x of g().teams) { assert.ok(g().earned[x] >= 0); sheet[x] += g().earned[x] - yEarned[x]; yEarned[x] = g().earned[x]; }
      } else if (id === 'link') {
        if (step === 'live') {
          const correct = S.game.key().correct;
          for (const p of phones) if (!picks[p.pid] && chance(0.4) && g().step === 'live') { const c = chance(0.55) ? correct : (correct + 1) % 4, value = g().values[g().shown - 1]; S.handle({ t: 'ans', ...p, qid: g().q.id, c }); assert.equal(g().got[p.pid], value); picks[p.pid] = { ok: c === correct, value }; }
          if (g().step === 'live') { t += 13000; S.tick(); }
        } else {
          assert.ok(S.cmd('next'), `${id} next at ${step}`);
          if (step === 'closed') {
            for (const tm of g().teams) { const mine = phones.filter((p) => p.team === tm), avg = mine.reduce((n, p) => n + (picks[p.pid]?.ok ? picks[p.pid].value : 0), 0) / mine.length; add(tm, Math.round(avg / 10) * 10); }
            picks = {};
          }
        }
      } else if (id === 'category') {
        if (step === 'live') {
          const correct = S.game.key().correct;
          for (const tm of g().teams) if (!picks[tm] && chance(0.35) && g().step === 'live') { const c = chance(0.55) ? correct : (correct + 1) % 4, value = g().values[g().shown - 1]; S.handle({ t: 'lock', team: tm, qid: g().q.id, c }); assert.equal(g().locked[tm], value); picks[tm] = { ok: c === correct, value, order: order++ }; }
          if (g().step === 'live') { t += 13000; S.tick(); }
        } else {
          assert.ok(S.cmd('next'), `${id} next at ${step}`);
          if (step === 'closed') {
            const first = Object.entries(picks).filter(([, p]) => p.ok).sort((a, b) => a[1].order - b[1].order)[0]?.[0];
            for (const [tm, p] of Object.entries(picks)) add(+tm, p.ok ? p.value + (tm === first ? 100 : 0) : -100);
            picks = {}; order = 0;
          }
        }
      } else if (id === 'feud') {
        if (step === 'play' || step === 'steal') {
          const who = step === 'steal' ? g().stealer : g().playing, free = g().board.map((x, i) => (x ? -1 : i)).filter((i) => i >= 0), r = rng();
          if (r < 0.45) { const i = free[pick(free.length)]; assert.ok(S.cmd('hit', i)); add(who, [500, 400, 300, 200, 100][i]); }
          else if (r < 0.85) assert.ok(S.cmd('strike'));
          else { t += 31000; S.tick(); }
        } else assert.ok(S.cmd('next'), 'feud next at ' + step);
      } else {
        if (step === 'show' || step === 'write') { t += 200000; S.tick(); if (g().step === step) assert.ok(S.cmd('next')); }
        else if (step === 'mark') {
          const counts = g().teams.map((tm) => { const right = pick(g().part === 1 ? 12 : 4), wrong = pick(3); for (let i = 0; i < right; i++) S.cmd('tally', { team: tm, k: 'right', d: 1 }); for (let i = 0; i < wrong; i++) S.cmd('tally', { team: tm, k: 'wrong', d: 1 }); return [tm, right, wrong]; });
          assert.ok(S.cmd('next')); for (const [tm, r, w] of counts) add(tm, (r - w) * 50);
        } else assert.ok(S.cmd('next'), 'memory next at ' + step);
      }
      check(`${id} after ${step}`);

      // undo the step that changed points, and do nothing but redo it from the saved state
      if (JSON.stringify(sheet) !== before && chance(0.25)) {
        const after = JSON.stringify(S.serialize());
        assert.ok(S.cmd('undo'));
        if (id !== 'memory' && id !== 'yatra') assert.notDeepEqual(S.s.teams.map((x) => x.score), sheet, id + ' undo takes the points back');
        S = new Show({ bank, now: () => t, rng, saved: JSON.parse(after) });
        if (g().clock && !g().clock.run && ['answer', 'live', 'play', 'steal', 'show', 'write'].includes(g().step)) S.cmd('pause');
        check(id + ' after undo and redo');
      }
    }
    assert.ok(S.cmd('endGame')); check(id + ' ended');
  }
  // the end of the evening
  if (sheet.some(Boolean)) { assert.ok(S.cmd('finale')); assert.equal(S.pub().finale, true); assert.ok(S.cmd('finale')); assert.equal(S.pub().finale, false); S.cmd('finale'); assert.ok(S.cmd('start', { id: 'memory' })); assert.equal(S.s.finale, false); S.cmd('endGame'); }
  check('end of evening');
  assert.ok(sheet.slice(nTeams).every((x) => x === 0), 'teams not playing stay at zero');
  assert.ok(S.cmd('reset')); assert.ok(S.s.teams.every((x) => x.score === 0)); assert.equal(S.cmd('finale'), false);
}

const RUNS = 60;
for (let r = 1; r <= RUNS; r++) evening(r);
console.log(`ok  ${RUNS} whole evenings of seven games with 6, 4 and 2 teams: every score matched, through undo and reload`);
console.log('    steps reached:', Object.entries(seen).map(([k, v]) => `${k} ${v.size}`).join(', '));
