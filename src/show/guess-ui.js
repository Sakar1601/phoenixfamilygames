// The Big Guess on the projector. Drawn from the approved mockups.
import { esc, L, fmt, ranked } from './util.js';
import * as fx from './fx.js';
import { ROUND, ROUNDS, NUM, GUESS_WORTH } from './guess.js';
import { joinUrl, qrSvg } from './kbk.js';
import './guess.css';

export const lockup = (cls = '') => `<div class="glock ${cls}"><span>THE BIG</span><b>GUESS</b><i></i></div>`;
const put = (el, h) => { if (el && el._h !== h) { el._h = h; el.innerHTML = h; } };
const mandala = (cls = '') => `<svg class="gmandala ${cls}" viewBox="0 0 400 400" aria-hidden="true">${Array.from({ length: 16 }, (_, i) => `<path d="M200 200C166 140 178 60 200 24C222 60 234 140 200 200" transform="rotate(${i * 22.5} 200 200)"/>`).join('')}${[52, 120, 184, 196].map((r) => `<circle cx="200" cy="200" r="${r}"/>`).join('')}</svg>`;
const opts = (list, cls = '') => `<div class="gopts ${cls}">${list.map((o, i) => `<div class="gopt" data-i="${i}"><b>${L[i]}</b><span>${esc(o)}</span></div>`).join('')}</div>`;
const W = 600, H = 440;
const ARCH = `M0 ${H}V150C0 70 120 66 180 48C252 31 276 18 300 0C324 18 348 31 420 48C480 66 600 70 600 150V${H}Z`;
// the picture in a mandir arch; the quarters not in `show` are covered
const arch = (uid, cover) => `<svg class="garch" viewBox="-5 -5 ${W + 10} ${H + 10}" role="img" aria-label="Picture to guess"><defs><clipPath id="${uid}"><path d="${ARCH}"/></clipPath></defs><g clip-path="url(#${uid})"><rect width="${W}" height="${H}" class="blank"/><image width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"/>${cover ? [0, 1, 2, 3].map((i) => `<g class="cover" data-q="${i}"><rect x="${(i % 2) * W / 2}" y="${Math.floor(i / 2) * H / 2}" width="${W / 2}" height="${H / 2}"/><text x="${(i % 2) * W / 2 + W / 4}" y="${Math.floor(i / 2) * H / 2 + H / 4 + 18}">?</text></g>`).join('') : ''}</g><path class="edge" d="${ARCH}"/></svg>`;
const WAVE = `<svg class="gwave" viewBox="0 0 930 150" role="img" aria-label="The clip is playing">${Array.from({ length: 85 }, (_, i) => { const h = 8 + 130 * Math.abs(Math.sin(i * 0.9) * Math.sin(i * 0.23 + 1)) * Math.sin((Math.PI * (i + 2)) / 88); return `<rect x="${i * 11}" y="${(75 - h / 2).toFixed(1)}" width="4" height="${h.toFixed(1)}" rx="2" style="animation-delay:${(-(i % 13) * 0.11).toFixed(2)}s"/>`; }).join('')}</svg>`;

export function makeGuess(link, pictures) {
  return function scene(S) {
    const g = S.game, r = ROUND[g.kind], b = g.bonus, T = S.teams.filter((t) => t.playing);
    const url = () => g.media && (g.media.src || pictures.get(g.media.id));
    const head = (right, clock = true) => `<div class="ghead" style="--r:${r.color}"><div class="who"><em>${NUM[g.round]}</em><div><b>${r.name}</b><span>Question ${g.qn + 1} of ${g.total}</span></div></div><div>${clock ? '<div class="gclock"><span data-clock="bonus"></span></div>' : ''}</div><div class="right"><b>THE BIG GUESS</b><span>${right}</span></div></div>`;
    const strip = () => T.map((t) => { const done = b.answered[t.id] || 0; return `<div style="--t:${t.color}"><i></i>${esc(t.name)}<span>${done}/${Math.max(S.joined[t.id] || 0, done)}</span></div>`; }).join('');
    const setPic = (el) => { const u = url(), im = el.querySelector('image'); if (im && u && im.getAttribute('href') !== u) im.setAttribute('href', u); };
    switch (g.step) {
      case 'intro': return { key: 'gintro', html: `<div class="gc gtitle first">${mandala()}${lockup()}<p>See it. Hear it. Guess it.</p><div class="names">${g.rounds.map((k, i) => `<div><em>${NUM[i]}</em>${ROUND[k].name}</div>`).join('')}</div></div><div class="gc grules"><h1>How to play</h1><div class="list">${g.rounds.map((k, i) => `<div><em>${NUM[i]}</em><b>${ROUND[k].name}</b><span>${ROUND[k].about}</span></div>`).join('')}</div><p>A quicker right answer earns more. A team scores the average of its players.</p></div>` };
      case 'join': { const u = joinUrl(link); return {
        key: 'gjoin', html: `<div class="gjoin"><div><h1>Scan to join</h1><div class="qr">${qrSvg(u)}</div><p>Open your phone camera, scan, and choose your team.<br>Or type <code>${esc(u.replace(/^https?:\/\//, ''))}</code></p></div><div class="counts"></div></div>`,
        update(el) { const all = T.reduce((n, t) => n + (S.joined[t.id] || 0), 0); put(el.querySelector('.counts'), `<span>Players ready</span><strong class="num">${all}</strong>${T.map((t) => `<div style="--t:${t.color}"><i></i><span>${esc(t.name)}</span><em class="num">${S.joined[t.id] || 0}</em></div>`).join('')}`); } }; }
      case 'round': return { key: 'ground' + g.round, cls: 'gfill', html: `<div class="gc ground" style="--r:${r.color}">${mandala('light')}<em>${NUM[g.round]}</em><h1>${r.name}</h1><p>${g.total} ${g.total === 1 ? 'question' : 'questions'}. ${r.about}</p></div>` };
      case 'blive': case 'bclosed': {
        const pictured = g.kind === 'mandir' || g.kind === 'prasang';
        const body = g.kind === 'kirtan' ? `${WAVE}<h2>${esc(b.q.text)}</h2>${opts(b.q.opts, 'two')}` : g.kind === 'country' ? `<div class="gemoji">${[...new Intl.Segmenter().segment(b.q.emoji)].map((x) => `<span>${x.segment}</span>`).join('')}</div><h2>${esc(b.q.text)}</h2>${opts(b.q.opts, 'two')}` : `<div class="gside">${arch('a' + b.q.id, g.kind === 'mandir')}<div><h2>${esc(b.q.text)}</h2>${opts(b.q.opts)}</div></div>`;
        return { key: 'gq' + b.q.id, html: `<div class="gpage">${head(`Up to ${GUESS_WORTH} points`)}<div class="gbody ${pictured ? 'pic' : ''}">${body}</div><div class="gteams"></div></div>`,
          update(el) {
            if (pictured) setPic(el);
            const show = g.more ? g.tiles : g.tiles.slice(0, 1);
            el.querySelectorAll('.cover').forEach((c) => c.classList.toggle('off', show.includes(+c.dataset.q)));
            el.querySelector('.gpage').classList.toggle('closed', g.step === 'bclosed');
            put(el.querySelector('.gclock'), g.step === 'blive' ? '<span data-clock="bonus"></span>' : '<span>0</span>');
            put(el.querySelector('.gteams'), strip());
          } };
      }
      case 'bresult': {
        const res = b.res, pictured = g.kind === 'mandir' || g.kind === 'prasang', name = b.q.opts[res.correct];
        const gains = `<div class="ggains">${res.rows.map((x) => { const t = S.teams[x.team]; return `<div style="--t:${t.color}"><b>${esc(t.name)}</b><em>+${fmt(x.pts)}</em></div>`; }).join('')}</div>`;
        const answers = opts(b.q.opts, pictured ? '' : 'two').replace(/class="gopt" data-i="(\d)"/g, (m, i) => `class="gopt ${+i === res.correct ? 'ok' : 'dim'}" data-i="${i}"`);
        const text = `<h2 class="gname">${esc(name)}</h2>${res.explain ? `<p>${esc(res.explain)}</p>` : ''}${answers}`;
        return { key: 'gr' + b.q.id, mount: () => setTimeout(() => S.game?.step === 'bresult' && res.right && fx.cannons(r.color), 300),
          html: `<div class="gpage">${head(`${res.right} of ${res.of} answered correctly`, false)}<div class="gbody ${pictured ? 'pic' : ''}">${pictured ? `<div class="gside">${arch('a' + b.q.id, false)}<div>${text}</div></div>` : `${g.kind === 'country' ? `<div class="gemoji small">${[...new Intl.Segmenter().segment(b.q.emoji)].map((x) => `<span>${x.segment}</span>`).join('')}</div>` : ''}${text}`}</div>${gains}</div>`,
          update(el) { if (pictured) setPic(el); } };
      }
      case 'scores': {
        const list = ranked(S.teams), max = Math.max(1, list[0].score);
        return { key: 'gs' + g.round, mount: () => setTimeout(() => S.game?.step === 'scores' && fx.burst(0.5, 0.2, 60), 900),
          html: `<div class="gc gscores"><h1>Standings</h1><p>After round ${NUM[g.round]}</p><div class="list">${list.map((t, i) => `<div class="rise" style="--i:${i};--t:${t.color};--w:${(t.score / max) * 100}%"><em>${i + 1}</em><b>${esc(t.name)}</b><span class="bar"><i></i></span><small>+${fmt(t.score - (g.before[t.id] ?? t.score))}</small><strong class="num">${fmt(t.score)}</strong></div>`).join('')}</div></div>` };
      }
      default: {
        const list = ranked(S.teams), pos = (x) => 1 + list.filter((y) => y.score > x.score).length, top = list.slice(0, 3), champs = list.filter((x) => x.score === list[0].score), hi = [230, 170, 128];
        return { key: 'gfinal', mount: () => setTimeout(() => S.game?.step === 'final' && fx.party(), 900),
          html: `<div class="gc gwin">${mandala('top')}<div><p>The Big Guess</p><h1 class="${champs.length > 1 ? 'many' : ''}">${champs.length === list.length ? 'Everyone ties' : esc(champs.map((x) => x.name).join(' and '))}</h1><p class="sub">${champs.length === 1 ? 'In the lead this evening' : 'Level on points'}</p></div><div class="pods">${[top[1], top[0], top[2]].filter(Boolean).map((x) => `<div style="--t:${x.color};--h:${hi[pos(x) - 1]};--d:${[0.9, 0.5, 0.2][top.indexOf(x)]}s"><b>${esc(x.name)}</b><div><em>${['I', 'II', 'III', 'IV', 'V', 'VI'][pos(x) - 1]}</em><span>${fmt(x.score)} points</span></div></div>`).join('')}</div></div>` };
      }
    }
  };
}
export const guessRounds = ROUNDS;
