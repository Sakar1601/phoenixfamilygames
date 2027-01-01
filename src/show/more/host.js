// What the console shows and does for the last-stretch games.
import { esc, L, fmt, icon } from '../util.js';
import { MORE_BY } from './ids.js';
import { FEUD_POINTS } from './rules.js';
import { feudQuestions, saveFeud, parseAnswers, formatAnswers, tallySurvey } from './feud-data.js';
import './more.css';

const STEPS = { link: ['Ready', 'Pictures open', 'All locked', 'Reveal'], category: ['Ready', 'Words open', 'All locked', 'Reveal'], feud: ['Ready', 'Team guesses', 'Steal', 'Answers'], memory: ['Ready', 'Look', 'Write', 'Check', 'Scores'] };
const AT = { link: ['ready', 'live', 'closed', 'reveal'], category: ['ready', 'live', 'closed', 'reveal'], feud: ['ready', 'play', 'steal', 'done'], memory: ['ready', 'show', 'write', 'mark', 'scores'] };

export function moreFlow(g) {
  const at = AT[g.id].indexOf(g.step); if (at < 0) return '';
  return `<ol class="flow">${STEPS[g.id].map((n, i) => `<li class="${i === at ? 'now' : ''}" ${i === at ? 'aria-current="step"' : ''}><small>Step ${i + 1}</small>${n}</li>`).join('')}</ol>`;
}

export function moreStatus(g) {
  if (g.step === 'intro') return 'Introduction'; if (g.step === 'final') return 'Finished';
  return g.id === 'memory' ? `Round ${g.part} of 2` : `${g.id === 'feud' ? 'Question' : 'Puzzle'} ${g.qn + 1} of ${g.total}`;
}

export function moreAir(s, show, B) {
  const game = show.game, g = game.s, meta = MORE_BY[g.id], name = (t) => esc(s.teams[t].name);
  const head = (h, p, clock) => `<div class="now" style="--t:${meta.color}"><div><h3>${h}</h3><p>${p}</p></div>${clock ? '<div class="hck num" data-clock="main"></div>' : ''}</div>`;
  const wrap = (h) => `<div class="mhost">${g.clock && !g.clock.run && game.timed() ? `<div class="banner">The clock is paused.${B('pause', 'Resume')}</div>` : ''}${h}</div>`;
  const clockTools = () => (game.timed() ? B('pause', g.clock.run ? icon.pause + 'Pause' : icon.play + 'Resume') + B('time', '+10 seconds', { v: 10000 }) : '');
  if (g.step === 'intro') return wrap(head('Welcome to ' + meta.name, 'The rules are on the projector.') + `<p class="note">Say: <b>${{ link: 'Scan the code with your own phone. Four pictures share one link. One answer each, and earlier is worth more.', category: 'Find what the words have in common. Fastest right team gets extra. A wrong lock costs ten.', feud: 'Guess what people said. Three wrong guesses and the next team can steal.', memory: 'Look well, then write. Five for a right one, minus five for a wrong one. No phones, no photos.' }[g.id]}</b></p>`);
  if (g.step === 'final') return wrap(head('Finished', 'The podium is on the projector. Points are already in the evening’s scores.'));

  if (g.id === 'link' || g.id === 'category') {
    const k = game.key(), n = Object.keys(g.locked).length, sent = Object.keys(g.got || {}).length;
    const h = g.step === 'ready' ? head(`Puzzle ${g.qn + 1} of ${g.total}`, g.phones ? `${Object.values(s.joined).reduce((a, b) => a + b, 0)} phones joined. Open it when they are ready.` : 'Check every team device is on, then open it.') : g.step === 'live' ? head(g.phones ? `${sent} phones answered` : `${n} of ${g.teams.length} teams locked`, `Worth ${g.values[g.shown - 1]} points now`, true) : g.step === 'closed' ? head('All closed', 'Pause for suspense, then reveal.') : head(g.phones ? 'Team averages added' : g.res.first != null ? `${name(g.res.first)} were first` : 'Nobody got it', 'Points have been added.');
    const clues = `<div class="mgrid">${k.clues.map((c, i) => `<div class="${i < g.shown ? 'gone' : ''}">${esc(c.image ? `${c.shows}: ${c.meaning}` : c.text)}</div>`).join('')}</div>`;
    const opts = k.opts.map((o, i) => `<div class="opt ${i === k.correct ? 'key' : ''}"><b>${L[i]}</b><span>${esc(o)}</span>${i === k.correct ? '<em>Right answer</em>' : ''}</div>`).join('');
    const teams = `<div class="qteams">${g.teams.map((t) => { const p = k.picks[t]; if (g.phones) return `<div style="--t:${s.teams[t].color}"><i class="swatch"></i>${name(t)}<b class="num">${g.answered[t] || 0} of ${s.joined[t] || 0} answered</b></div>`; return `<div style="--t:${s.teams[t].color}"><i class="swatch"></i>${name(t)}<b class="num">${p ? `${L[p.c]} at ${p.value}` : 'waiting'}</b></div>`; }).join('')}</div>`;
    return wrap(h + `<p class="hq">${esc(k.text)}</p>${clues}<div class="opts">${opts}</div><div class="tools">${clockTools()}${['ready', 'live', 'closed'].includes(g.step) ? B('skipQ', 'Skip puzzle', { sure: 'Press again to skip' }) : ''}</div>${teams}${k.note ? `<p class="note"><b>To tell the room:</b> ${esc(k.note)}</p>` : ''}`);
  }

  if (g.id === 'feud') {
    const k = game.key(), actor = g.step === 'steal' ? g.stealer : g.playing, live = ['play', 'steal'].includes(g.step);
    const h = g.step === 'ready' ? head(`${name(g.playing)} play`, `${name(g.stealer)} get the steal.`) : g.step === 'play' ? head(`${name(actor)} are guessing`, `${g.strikes} of 3 strikes`, true) : g.step === 'steal' ? head(`${name(actor)} can steal`, 'One guess.', true) : head('Turn over', 'Open the rest, then move on.');
    const said = g.pending ? `<div class="said"><span>${name(g.pending.team)} typed</span><b>${esc(g.pending.text)}</b><span>Same meaning as one below? Press it. If not:</span>${B('strike', 'Not on the board', { cls: 'warn' })}</div>` : '';
    const ans = `<div class="ans">${k.answers.map((a, i) => `<button class="btn" data-c="hit" data-v="${i}" ${live && !g.board[i] ? '' : 'disabled'}><b>${FEUD_POINTS[i]}</b><span>${esc(a)}</span>${g.board[i] ? `<small>${g.board[i].team == null ? 'shown' : name(g.board[i].team)}</small>` : ''}</button>`).join('')}</div>`;
    return wrap(h + `<p class="hq">${esc(k.q)}</p>${said}${ans}<div class="tools">${clockTools()}${live ? B('endTurn', g.step === 'play' ? 'End turn, go to steal' : 'End the steal', { sure: 'Press again to end' }) : ''}${['ready', 'play'].includes(g.step) && !g.board.some(Boolean) ? B('skipQ', 'Skip question', { sure: 'Press again to skip' }) : ''}</div><p class="note">${g.surveyed ? 'These answers come from your survey.' : '<span class="flag">Sample answers, not yet surveyed.</span> Add real ones on the Game content page.'} Quietly spoken answers: press the answer or Wrong yourself.</p>`);
  }

  const k = game.key();
  const grid = `<div class="mgrid">${k.items.map((p, i) => `<div class="${k.missing.includes(i) && g.part === 2 ? 'gone' : ''}">${p.e} ${esc(p.n)}</div>`).join('')}</div>`;
  if (g.step === 'mark') {
    const F = (t, x, d, label) => `<button class="btn" data-c="tally" data-v='${JSON.stringify({ team: t, k: x, d })}' aria-label="${label}">${d > 0 ? '+' : '−'}</button>`;
    const rows = g.teams.map((t) => { const x = g.tally[t], pts = (x.right - x.wrong) * 50; return `<tr><td>${name(t)}</td><td>${F(t, 'right', -1, `one fewer right, ${name(t)}`)}<b class="num">${x.right}</b>${F(t, 'right', 1, `one more right, ${name(t)}`)}</td><td>${F(t, 'wrong', -1, `one fewer wrong, ${name(t)}`)}<b class="num">${x.wrong}</b>${F(t, 'wrong', 1, `one more wrong, ${name(t)}`)}</td><td class="num">${pts > 0 ? '+' : ''}${pts}</td></tr>`; }).join('');
    return wrap(head('Check the papers', 'A volunteer reads each paper against this list. Enter the counts.') + `<table class="tally"><tr><th>Team</th><th>Right (max ${game.max()})</th><th>Wrong</th><th>Points</th></tr>${rows}</table>${g.part === 2 ? '<p class="note">The three highlighted pictures were missing.</p>' : ''}${grid}`);
  }
  const text = { ready: [`Round ${g.part}`, g.part === 1 ? 'Ask everyone to put pens down and phones away.' : 'The same pictures return with three missing.'], show: ['The pictures are up', 'They hide by themselves.'], write: ['Teams are writing', 'The answers stay hidden until the time ends.'], scores: ['Points added', 'Standings are on the projector.'] }[g.step];
  return wrap(head(text[0], text[1], game.timed()) + `<div class="tools">${clockTools()}</div>${grid}`);
}

// Top 5 answers, editable on the Game content page
export function feudPage() {
  const { list, surveyed } = feudQuestions();
  return `<div class="mfeude"><p class="note">${surveyed ? 'All questions use your survey answers.' : 'The answers shipped here are samples I wrote, not a survey. Ask 20 to 30 mandir members, paste what they said on the right, and press Count.'} Answers are saved in this browser.</p>${list.map((q, i) => `<div class="card" data-feud="${q.id}"><div class="qtop"><b>${i + 1}</b><span class="pill2 ${q.own ? 'yes' : ''}">${q.own ? 'From your survey' : 'Sample'}</span><strong>${esc(q.q)}</strong></div><div class="two"><label><span>Answers, most popular first. Other spellings after “|”</span><textarea data-fa>${esc(formatAnswers(q.answers))}</textarea></label><label><span>Survey replies, one on each line</span><textarea data-fr placeholder="Phone&#10;Mala&#10;Phone"></textarea></label></div><div class="tools"><button class="btn" data-fcount>Count the replies</button><button class="btn pri" data-fsave>Save answers</button>${q.own ? '<button class="btn" data-freset>Use the samples</button>' : ''}</div></div>`).join('')}</div>`;
}
export function feudClick(e, changed) {
  const card = e.target.closest('[data-feud]'); if (!card) return false;
  const box = card.querySelector('[data-fa]');
  if (e.target.closest('[data-fcount]')) { const top = tallySurvey(card.querySelector('[data-fr]').value); if (top.length < 5) alert('Five different replies are needed before they can be counted.'); else box.value = top.map((x) => x.text).join('\n'); return true; }
  if (e.target.closest('[data-fsave]')) { const a = parseAnswers(box.value); if (a.length !== 5) alert('Write exactly five answers, one on each line.'); else { saveFeud(card.dataset.feud, a); changed(); } return true; }
  if (e.target.closest('[data-freset]')) { saveFeud(card.dataset.feud, null); changed(); return true; }
  return false;
}
