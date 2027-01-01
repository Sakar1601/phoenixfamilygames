// What the console shows and does for Akshardham Yatra.
import { esc, L, fmt, icon } from './util.js';
import { optClass, winLine } from './parts.js';

export const yatraSub = (g) => (g.step === 'intro' ? 'Introduction' : g.step === 'final' ? 'Finished' : `Turn ${g.round + 1} of ${g.rounds}`);

export function yatraFlow(g) {
  if (['intro', 'final'].includes(g.step)) return '';
  const at = { roll: 0, move: 1, snake: 2, gift: 2, slid: 2, ladder: 2, read: 2, answer: 3, locked: 3, reveal: 4 }[g.step];
  return `<ol class="flow">${['Roll', 'Move', 'Question or snake', 'Team answers', 'Reveal'].map((n, i) => `<li class="${i === at ? 'now' : ''}" ${i === at ? 'aria-current="step"' : ''}><small>Step ${i + 1}</small>${n}</li>`).join('')}</ol>`;
}

export function yatraAir(s, show, B) {
  const g = show.game.s, t = s.teams[g.team], k = show.game.answerKey(), n = esc(t.name);
  const head = (h, p, right = '') => `<div class="now" style="--t:${t.color}"><div><h3>${h}</h3><p>${p}</p></div>${right}</div>`;
  const end = g.step === 'final' ? '' : `<div class="tools">${B('finish', 'Finish the game now', { sure: 'Press again to finish' })}</div>`;
  if (g.step === 'intro') return head('Welcome everyone', 'The rules are on the projector.') + `<p class="note">Say: <b>Roll, move and answer on your laptop. Ladders are sadguns, snakes are doshas. Most points wins.</b></p>`;
  if (g.step === 'final') return head(esc(winLine(s)), 'The final scores are on the projector.');
  if (g.step === 'roll') return head(`${n} to roll`, `On tile ${g.pos[g.team]}. They press Roll on their laptop, or you can.`) + (g.missed ? `<p class="note">${esc(g.missed)}</p>` : '') + (t.on ? '' : '<p class="note"><span class="flag">Their screen is not connected.</span> Roll for them here.</p>') + end;
  if (g.step === 'move') return head(`${n} rolled ${g.dice[0]} + ${g.dice[1]} = ${g.die}`, `Moving from ${g.move.from} to ${g.move.to}.`) + end;
  if (g.step === 'ladder') return head(`Ladder of ${esc(g.ladder.name)}`, `${n} climb from ${g.ladder.from} to ${g.ladder.to}, then get a question.`) + end;
  if (g.step === 'snake') return head(`Snake of ${esc(g.snake.name)}`, esc(g.snake.text)) + end;
  if (g.step === 'gift') return head('Who gets the gift?', `${n} choose on their laptop, or press a team here.`) + `<div class="tools">${g.teams.filter((id) => id !== g.team).map((id) => B('gift', esc(s.teams[id].name), { v: id })).join('')}</div>` + end;
  if (g.step === 'slid') return head(esc(g.snake.name), esc(g.out)) + end;
  const line = { read: 'Read the question aloud. The room cannot see the options yet.', answer: g.clock.run ? (g.sel == null ? 'Thinking. Nothing chosen yet.' : `Leaning towards ${L[g.sel]}. Not locked.`) : 'Clock paused.', locked: g.locked == null ? 'Time ran out with nothing chosen.' : `Locked ${L[g.locked]}. Hold the moment, then reveal.`, reveal: g.res && (g.res.ok ? `Correct. ${g.res.pts} points added.` : 'Not correct. No points lost.') }[g.step];
  const an = g.step === 'answer', opts = k.opts.map((o, i) => `<button class="opt ${g.q.opts ? optClass(g, i) : ''} ${i === k.correct ? 'key' : ''}" data-c="select" data-v="${i}" ${an ? '' : 'disabled'}><b>${L[i]}</b><span>${esc(o)}</span>${i === k.correct ? '<em>Right answer</em>' : ''}</button>`).join('');
  return (an && !g.clock.run ? `<div class="banner">The clock is paused.${B('pause', 'Resume')}</div>` : '')
    + head(`${n}, tile ${g.pos[g.team]}`, line, g.step === 'read' ? '' : '<div class="hck num" data-clock="main"></div>') + (g.solo ? '<p class="note"><span class="flag">Kusang: one member answers alone.</span></p>' : '') + `<p class="hq">${esc(g.q.text)}</p>${g.q.img ? `<img src="${esc(g.q.img)}" alt="" style="max-height:140px">` : ''}<div class="opts">${opts}</div>
    <div class="tools">${an ? B('pause', g.clock.run ? icon.pause + 'Pause' : icon.play + 'Resume') + B('time', '+30 seconds', { v: 30000 }) : ''}${['read', 'answer'].includes(g.step) ? B('swap', 'Swap question', { sure: 'Press again to swap' }) : ''}${B('finish', 'Finish the game now', { sure: 'Press again to finish' })}</div>
    <p class="note">${k.explain ? `<b>To tell the room:</b> ${esc(k.explain)}` : ''}${k.review ? ' <span class="flag">This answer has not been checked by a reviewer.</span>' : ''}</p>`;
}
