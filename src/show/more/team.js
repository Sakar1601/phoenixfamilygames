// What a team laptop or iPad shows in the last-stretch games. Never the answer key.
import { esc, L, fmt } from '../util.js';
import * as fx from '../fx.js';
import { MORE_BY } from './ids.js';
import './more.css';

const put = (el, h) => { if (el && el._h !== h) { el._h = h; el.innerHTML = h; } };
const url = (p) => new URL(p, location.href.split('#')[0]).href;

export function makeMoreTeam({ link, getS, me, redraw }) {
  let chosen = null, pend = null;
  const game = () => getS()?.game;
  // sent again every second until the console shows it arrived
  const send = (x, done) => { pend = { x, done }; link.up(x); };
  setInterval(() => { if (!pend) return; const g = game(); if (!g || !g.q || g.q.id !== pend.x.qid || pend.done(g)) pend = null; else link.up(pend.x); }, 1000);

  function click(e) {
    const g = game(), o = e.target.closest('[data-pick]'), lk = e.target.closest('[data-lockin]');
    if (!g) return;
    if (o && g.step === 'live' && !g.locked[me()]) { chosen = { q: g.q.id, c: +o.dataset.pick }; redraw(); }
    if (lk && g.step === 'live' && chosen?.q === g.q.id && !g.locked[me()]) send({ t: 'lock', c: chosen.c, team: me(), qid: g.q.id }, (x) => !!x.locked[me()]);
  }
  function submit(e) {
    const f = e.target.closest('form.mguess'); if (!f) return; e.preventDefault();
    const g = game(), text = f.elements.a.value.trim(); if (!g || !text) return;
    const before = g.last?.at; f.elements.a.value = '';
    send({ t: 'g', text, team: me(), qid: g.q.id }, (x) => !!x.pending || x.last?.at !== before || !['play', 'steal'].includes(x.step));
  }

  const wait = (key, h, p = '', color = '') => ({ key, html: `<div class="mlap mwait" ${color ? `style="--t:${color}"` : ''}><h1>${h}</h1><p>${p}</p></div>` });
  function scene(S) {
    const g = S.game, id = me(), meta = MORE_BY[g.id], t = S.teams[id];
    if (!g.teams.includes(id)) return wait('out', 'Resting', 'Your team is not in this game.');
    if (g.step === 'intro') return wait(g.id + 'intro', meta.name, 'The rules are on the big screen.', meta.color);
    if (g.step === 'final') { const here = g.teams.map((x) => S.teams[x].score - (g.start?.[x] ?? 0)), mine = t.score - (g.start?.[id] ?? 0), p = 1 + here.filter((x) => x > mine).length; return { ...wait('fin' + g.id, p === 1 ? 'You won!' : `Number ${p}`, `${mine > 0 ? '+' : ''}${mine} points in ${meta.name}`, t.color), mount: () => { if (p === 1) fx.party(); } }; }
    if (g.id === 'memory') return wait('m' + g.part + g.step, g.step === 'ready' ? `Round ${g.part}` : g.step === 'show' ? 'Look at the big screen' : g.step === 'write' ? 'Write on your paper' : g.step === 'mark' ? 'Pens down' : `${g.gained[id] > 0 ? '+' : ''}${g.gained[id]} points`, g.step === 'write' ? (g.part === 1 ? 'Everything you remember.' : 'The three missing pictures.') : g.step === 'ready' ? 'Everyone watches the big screen.' : g.step === 'mark' ? 'Hand your paper to the volunteer.' : '', meta.color);

    if (g.id === 'feud') {
      const actor = g.step === 'steal' ? g.stealer : g.playing;
      if (g.step === 'ready') return wait('fr' + g.qn + id, id === g.playing ? 'You are playing' : id === g.stealer ? 'Get ready to steal' : `${esc(S.teams[g.playing].name)} are playing`, id === g.playing ? 'Talk softly. One person types.' : '', S.teams[g.playing].color);
      if (g.step === 'done') return wait('fd' + g.qn, g.won[id] ? `+${g.won[id]} points` : 'Turn over', 'The answers are on the big screen.', t.color);
      if (id !== actor) return wait('fw' + g.qn + actor, `${esc(S.teams[actor].name)} ${g.step === 'steal' ? 'are stealing' : 'are playing'}`, id === g.stealer && g.step === 'play' ? 'You can steal next. Think quietly.' : 'Watch the big screen.', S.teams[actor].color);
      return {
        key: 'fp' + g.q.id + g.step,
        html: `<div class="mlap mfeudt" style="--t:${t.color}"><div class="top"><div class="gclock"><span data-clock="main" class="secs"></span></div><p class="state"></p></div><h1>${esc(g.q.text)}</h1><form class="mguess"><input name="a" maxlength="40" autocomplete="off" autocapitalize="sentences" enterkeyhint="send" placeholder="Type one answer" aria-label="Your answer"><button>${g.step === 'steal' ? 'Steal' : 'Guess'}</button></form><ol class="mine"></ol></div>`,
        update(el) {
          const checking = !!g.pending || !!pend, i = el.querySelector('input');
          i.disabled = checking; el.querySelector('form button').disabled = checking;
          put(el.querySelector('.state'), checking ? `Checking “${esc(g.pending?.text || pend.x.text)}”` : g.step === 'steal' ? 'One guess to steal' : g.last && g.last.ok === false ? `Strike ${g.strikes} of 3` : g.last && g.last.ok ? 'Yes! It is on the board' : g.last && g.last.ok === null ? 'That one is already open' : 'Three wrong ones end your turn');
          put(el.querySelector('.mine'), g.board.map((a, n) => `<li class="${a ? 'open' : ''}"><em>${n + 1}</em><span>${a ? esc(a.text) : ''}</span><b>${a ? a.pts : ''}</b></li>`).join(''));
          if (!checking && document.activeElement !== i) i.focus({ preventScroll: true });
        },
      };
    }

    if (g.phones) return wait('ph' + g.qn + g.step, g.step === 'reveal' ? 'Look at the big screen' : 'Use your own phone', g.step === 'reveal' ? '' : 'Scan the code on the big screen and answer there.', meta.color);

    // link and category
    if (g.step === 'ready') return wait('pr' + g.qn, `Puzzle ${g.qn + 1}`, 'One lock only. Agree first, then lock.', meta.color);
    return {
      key: g.id + g.q.id,
      html: `<div class="mlap mpickt k-${g.id}" style="--t:${t.color}"><div class="top"><div class="gclock"><span data-clock="main" class="secs"></span></div><p class="state"></p></div><div class="clues"></div><div class="choices">${g.q.opts.map((o, i) => `<button data-pick="${i}"><b>${L[i]}</b><span>${esc(o)}</span></button>`).join('')}</div><button class="lockin" data-lockin></button></div>`,
      update(el) {
        const mine = g.locked[id], live = g.step === 'live', c = chosen?.q === g.q.id ? chosen.c : null, r = g.res?.rows.find((x) => x.team === id);
        put(el.querySelector('.clues'), g.q.clues.map((x) => (x.img ? `<img src="${esc(url(x.img))}" alt="">` : `<span>${esc(x.text)}</span>`)).join(''));
        el.querySelectorAll('[data-pick]').forEach((b, i) => { b.disabled = !live || !!mine; b.setAttribute('aria-pressed', c === i); b.className = g.res ? (i === g.res.correct ? 'ok' : i === r.c ? 'no' : 'dim') : ''; });
        el.querySelector('.gclock').style.display = live ? '' : 'none';
        put(el.querySelector('.state'), g.res ? (r.ok ? `Right! +${r.pts}${r.bonus ? ', first in' : ''}` : r.c == null ? 'No lock this time' : `Not this one${r.pts ? `, ${r.pts}` : ''}`) : mine ? `Locked for ${mine}. Watch the big screen.` : live ? `Worth ${g.values[g.shown - 1]} points now` : 'Answers closed');
        const k = el.querySelector('.lockin'); k.hidden = !live || !!mine; k.disabled = c == null || !!pend; k.textContent = pend ? 'Locking' : c == null ? 'Choose an answer' : `Lock ${L[c]} for ${g.values[g.shown - 1]}`;
        if (r?.ok && !el._won) { el._won = 1; fx.cannons(t.color); }
      },
    };
  }
  return { scene, click, submit };
}
