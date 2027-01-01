// What the console shows and does for The Big Guess.
import { esc, L, fmt, icon } from './util.js';
import { ROUNDS, ROUND } from './guess.js';
import { NEEDS } from './content.js';

const TABS = [['kirtan', 'Kirtans', 'audio'], ['mandir', 'Mandirs', 'photo'], ['prasang', 'Prasangs', 'picture'], ['country', 'Countries', '']];

export function contentPage(content, tab) {
  const [, plural, word] = TABS.find((t) => t[0] === tab), list = content.list(tab);
  const count = (k) => { const l = content.list(k); return `${l.filter((q) => q.ready).length} of ${l.length} ready`; };
  const field = (q, k, label, value, extra = '') => `<label class="qf ${extra}"><span>${label}</span><input data-q="${q.id}" data-k="${k}" value="${esc(value)}" autocomplete="off"></label>`;
  const row = (q, i) => {
    const needs = NEEDS[tab], url = content.url(q.id);
    return `<div class="card qrow"><div class="qtop"><b>${i + 1}</b><span class="pill2 ${q.ready ? 'yes' : ''}">${q.ready ? 'Ready' : !q.title ? 'Needs the answer' : `Needs ${word}`}</span>${needs === 'image' && url ? `<img src="${esc(url)}" alt="">` : ''}<span class="sp"></span>${needs === 'audio' && url ? `<button class="btn" data-play="${q.id}">Play</button>` : ''}${needs ? `<label class="btn filebtn ${q.ready ? '' : 'soft'}">${url ? `Change ${word}` : `Choose ${word}`}<input type="file" accept="${needs}/*" data-media="${q.id}" data-kind="${tab}" aria-label="${word} for question ${i + 1}"></label>` : ''}${q.own ? `<button class="btn" data-unmedia="${q.id}">Remove ${word}</button>` : ''}${q.added ? `<button class="btn" data-drop="${q.id}">Delete question</button>` : ''}</div>
    <div class="qfields">${field(q, 'title', 'Right answer', q.title)}${field(q, 'wrong', 'Wrong choices, separated by commas', q.wrong.join(', '), 'wide')}${tab === 'country' ? field(q, 'emoji', 'Emojis', q.emoji) : ''}</div></div>`;
  };
  return `<div class="seg" role="group" aria-label="Round">${TABS.map(([k, l]) => `<button data-tab="${k}" aria-pressed="${k === tab}">${l}<small>${count(k)}</small></button>`).join('')}</div>
    <p class="note">${NEEDS[tab] ? `Files you choose stay on this computer, in this browser. A question with no ${word} is left out of the game.` : 'Any question with an answer and emojis is ready.'} Wrong choices left empty are filled from the other answers.</p>
    <div class="qlist">${list.map(row).join('')}</div><div class="tools"><button class="btn pri" data-add="${tab}">Add a question</button></div><p class="note">Please have someone check the ${plural.toLowerCase()} before the event.</p>`;
}

export function guessFlow(g) {
  const at = { blive: 1, bclosed: 2, bresult: 2, scores: 3 }[g.step] ?? 0;
  if (['intro', 'join', 'final'].includes(g.step)) return '';
  return `<ol class="flow">${['Show question', 'Players answer', 'Reveal', 'Scores'].map((n, i) => `<li class="${i === at ? 'now' : ''}" ${i === at ? 'aria-current="step"' : ''}><small>Step ${i + 1}</small>${n}</li>`).join('')}</ol>`;
}

export function guessAir(s, show, content, B) {
  const g = show.game.s, r = ROUND[g.kind], b = g.bonus, joined = Object.values(s.joined).reduce((a, n) => a + n, 0);
  const head = (h, p, right = '') => `<div class="now" style="--t:${r.color}"><div><h3>${h}</h3><p>${p}</p></div>${right}</div>`;
  if (g.step === 'intro') return head('Welcome everyone', 'The title, then the four rounds, are on the projector.') + `<p class="note">Say: <b>Everyone plays on their own phone. A quicker right answer earns more, and your team scores the average of its players.</b></p>`;
  if (g.step === 'join') return head('Players join', `The QR code is on the projector. ${joined} ${joined === 1 ? 'player' : 'players'} ready. Wait until everyone is in.`);
  if (g.step === 'round') return head(`Round ${g.round + 1}: ${r.name}`, `${g.total} ${g.total === 1 ? 'question' : 'questions'}. ${r.about}`) + (g.kind === 'kirtan' ? '<p class="note">The clip plays from this computer as soon as you show the question.</p>' : '');
  if (g.step === 'scores') return head(`Scores after round ${g.round + 1}`, 'Standings are on the projector.') + `<p class="note">If a score needs fixing, press Adjust on the Teams page.</p>`;
  if (g.step === 'final') { const top = Math.max(...g.teams.map((t) => s.teams[t].score)); return head(g.teams.filter((t) => s.teams[t].score === top).map((t) => esc(s.teams[t].name)).join(' and '), 'The podium is on the projector.'); }
  const k = show.game.answerKey(), live = g.step === 'blive', n = Object.keys(b.got).length;
  const h = live ? head(`Question ${g.qn + 1} of ${g.total}`, b.clock.run ? `${n} ${n === 1 ? 'phone has' : 'phones have'} answered.` : 'Clock paused.', '<div class="hck num" data-clock="bonus"></div>')
    : g.step === 'bclosed' ? head('Answers are closed', `${n} answered. Pause for suspense, then reveal.`) : head(`${b.res.right} of ${b.res.of} got it right`, 'Points have been added.');
  const opts = k.opts.map((o, i) => `<div class="opt ${i === k.correct ? 'key' : ''}"><b>${L[i]}</b><span>${esc(o)}</span>${i === k.correct ? '<em>Right answer</em>' : ''}</div>`).join('');
  const url = g.media && content.url(g.media.id);
  const peek = g.kind === 'country' ? `<p class="qemoji">${esc(b.q.emoji)}</p>` : url && g.kind !== 'kirtan' ? `<img class="qpeek" src="${esc(url)}" alt="The picture on the projector">` : '';
  const per = g.step === 'bresult' ? `<table class="btab"><tr><th>Team</th><th>Players</th><th>Score</th><th>Points added</th></tr>${b.res.rows.map((x) => `<tr><td>${esc(s.teams[x.team].name)}</td><td>${x.players}</td><td>${x.pct}%</td><td>+${fmt(x.pts)}</td></tr>`).join('')}</table>`
    : `<div class="qteams">${g.teams.map((t) => `<div style="--t:${s.teams[t].color}"><i class="swatch"></i>${esc(s.teams[t].name)}<b class="num">${b.answered[t] || 0} of ${Math.max(s.joined[t] || 0, b.answered[t] || 0)}</b></div>`).join('')}</div>`;
  const tools = (live ? B('pause', b.clock.run ? icon.pause + 'Pause' : icon.play + 'Resume') + B('time', '+10 seconds', { v: 10000 }) : '')
    + (live && g.kind === 'kirtan' ? '<button class="btn" data-again>Play the clip again</button>' : '') + (live && g.kind === 'mandir' ? B('more', 'Show more of the photo', { dis: g.more }) : '')
    + (g.step !== 'bresult' ? B('skipQ', 'Skip question', { sure: 'Press again to skip' }) : '');
  return (live && !b.clock.run ? `<div class="banner">The clock is paused.${B('pause', 'Resume')}</div>` : '') + h + `<p class="hq">${esc(b.q.text)}</p>${peek}<div class="opts">${opts}</div><div class="tools">${tools}</div>${per}${k.explain && g.step !== 'blive' ? `<p class="note"><b>To tell the room:</b> ${esc(k.explain)}</p>` : ''}`;
}

// The clip plays here; a picture chosen on this computer is sent to the projector.
export function guessMedia(link, sfx, content, getShow) {
  let sent = '', sentAt = 0;
  const send = async (id) => { const key = id; sent = key; sentAt = Date.now(); const url = await content.picture(id); if (url) link.down({ media: { id, url } }); };
  return {
    sync() {
      const show = getShow(), g = show.game && show.game.s.id === 'guess' ? show.game.s : null;
      sfx.track(g && g.kind === 'kirtan' && g.step === 'blive' && g.bonus.clock.run && !show.s.hold && g.media ? content.url(g.media.id) : null);
      if (g && g.media && !g.media.src && g.kind !== 'kirtan' && sent !== g.media.id) send(g.media.id);
    },
    // a projector that was opened late, or reloaded, asks again
    heard(m) {
      const show = getShow(), g = show.game && show.game.s;
      if (m.t === 'here' && m.role === 'screen' && g && g.id === 'guess' && g.media && !g.media.src && g.kind !== 'kirtan' && m.has !== g.media.id && Date.now() - sentAt > 2000) send(g.media.id);
    },
  };
}
export { ROUNDS };
