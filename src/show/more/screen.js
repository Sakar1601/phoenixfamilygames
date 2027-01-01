// The four last-stretch games on the projector, in the same light look as The Big Guess.
import { esc, L, fmt, ranked } from '../util.js';
import * as fx from '../fx.js';
import { joinUrl, qrSvg } from '../kbk.js';
import { MORE_BY } from './ids.js';
import './more.css';

const put = (el, h) => { if (el && el._h !== h) { el._h = h; el.innerHTML = h; } };
const url = (p) => new URL(p, location.href.split('#')[0]).href;
const HOW = {
  link: [['Join', 'Everyone plays on their own phone. Scan the code.'], ['Look', 'Four pictures open one at a time. You get one answer.'], ['Earn', 'Earlier is worth more: 400, 300, 200, 100.'], ['Together', 'Your team gets the average of its players. A wrong answer costs nothing.']],
  category: [['Read', 'Five words open one at a time.'], ['Lock', 'Your team device gets one choice. Fastest wins.'], ['Earn', 'Earlier is worth more: 500, 400, 300, 200, 100. First right team gets 100 extra.'], ['Careful', 'A wrong lock costs 100. No lock costs nothing.']],
  feud: [['Guess', 'Five popular answers are hidden. Type them on your team device.'], ['Earn', 'The most popular is worth 500, then 400, 300, 200, 100.'], ['Three strikes', 'Three wrong guesses, or time up, ends the turn.'], ['Steal', 'The next team gets one guess.']],
  memory: [['Look', '20 pictures. Only eyes, no phones and no pens.'], ['Write', 'Pictures hide. Write what you remember.'], ['Score', '50 points for each right one, minus 50 for each wrong one.'], ['Round 2', 'The pictures come back with three missing. Name them.']],
};
const tint = (t) => `--t:${t.color}`;

export function scene(S, net) {
  const g = S.game, meta = MORE_BY[g.id], T = g.teams.map((i) => S.teams[i]);
  const head = (sub, right = '', clock = false) => `<div class="ghead" style="--r:${meta.color}"><div class="who"><div><b>${meta.name}</b><span>${sub}</span></div></div><div>${clock ? '<div class="gclock"><span data-clock="main" class="secs"></span></div>' : ''}</div><div class="right"><b>PHOENIX FAMILY GAMES</b><span>${right}</span></div></div>`;
  const title = (k, h, p = '') => ({ key: k, html: `<div class="gc ground mtitle" style="--r:${meta.color}"><div class="bloom"></div><em class="rise">${h[0]}</em><h1 class="rise" style="--i:1">${h[1]}</h1><p class="rise" style="--i:2">${p}</p></div>` });
  const qr = () => `<div class="mqr"><div>${qrSvg(joinUrl(net))}</div><span>Scan to play</span></div>`;
  if (g.step === 'intro') return { key: g.id + 'intro', html: `<div class="gc mintro" style="--r:${meta.color}"><h1 class="rise">${meta.name}</h1><div class="how">${HOW[g.id].map(([b, t], i) => `<div class="rise" style="--i:${i + 2}"><em>${i + 1}</em><b>${b}</b><span>${t}</span></div>`).join('')}</div>${g.phones ? qr() : ''}</div>` };
  if (g.step === 'final') return final(S, g, meta);

  if (g.id === 'link' || g.id === 'category') {
    const link = g.id === 'link', noun = `Puzzle ${g.qn + 1} of ${g.total}`;
    if (g.step === 'ready') { const page = title(g.id + 'ready' + g.qn, [meta.name, `Puzzle ${g.qn + 1}`], g.phones ? 'Phones ready. One answer each.' : 'Team devices ready. One lock for each team.'); if (g.phones) page.html = page.html.replace(/<\/div>$/, qr() + '</div>'); return page; }
    const done = g.step === 'reveal';
    const slots = g.values.map((v, i) => `<div class="${link ? 'ltile' : 'crow'}" data-i="${i}"><span class="pv">${v}</span><div class="in"></div></div>`).join('');
    return {
      key: g.id + g.q.id + (done ? 'r' : ''),
      html: `<div class="gpage mpick k-${g.id} ${done ? 'done' : ''}" style="--r:${meta.color}">${head(noun, '', !done)}<div class="mbody"><h2>${esc(g.q.text)}</h2><div class="${link ? 'ltiles' : 'crows'}">${slots}</div><div class="gopts two">${g.q.opts.map((o, i) => `<div class="gopt" data-i="${i}"><b>${L[i]}</b><span>${esc(o)}</span></div>`).join('')}</div></div><div class="mteams"></div></div>`,
      update(el) {
        el.querySelectorAll('.ltile, .crow').forEach((box, i) => {
          const c = g.q.clues[i]; if (!c) return;
          put(box.querySelector('.in'), c.img ? `<img src="${esc(url(c.img))}" alt="">${c.cap ? `<p><b>${esc(c.cap)}</b>${esc(c.why)}</p>` : ''}` : `<b>${esc(c.text)}</b>`);
          box.classList.add('open'); box.classList.toggle('new', !done && i === g.q.clues.length - 1);
        });
        if (done) el.querySelectorAll('.gopt').forEach((o, i) => { o.classList.toggle('ok', i === g.res.correct); o.classList.toggle('dim', i !== g.res.correct); });
        el.querySelector('.gpage').classList.toggle('closed', g.step === 'closed');
        put(el.querySelector('.right span'), g.step === 'live' ? `Lock now for ${g.values[g.shown - 1]} points` : g.step === 'closed' ? 'All locked. Who is right?' : g.phones ? 'Team averages' : g.res.first != null ? `${esc(S.teams[g.res.first].name)} were first` : 'Nobody got this one');
        put(el.querySelector('.mteams'), T.map((t) => {
          if (done && g.phones) { const r = g.res.rows.find((x) => x.team === t.id); return `<div class="${r.pts ? 'yes' : 'idle'}" style="${tint(t)}"><b>${esc(t.name)}</b><span>${r.right} of ${r.players} right</span><em>+${r.pts}</em></div>`; }
          if (g.phones) { const n = g.answered[t.id] || 0; return `<div class="${n ? 'in_' : ''}" style="${tint(t)}"><b>${esc(t.name)}</b><span>${n} answered</span></div>`; }
          if (done) { const r = g.res.rows.find((x) => x.team === t.id); return `<div class="${r.ok ? 'yes' : r.c == null ? 'idle' : 'no'}" style="${tint(t)}"><b>${esc(t.name)}</b><span>${r.c == null ? 'No lock' : L[r.c]}</span><em>${r.pts > 0 ? '+' : ''}${r.pts}</em></div>`; }
          const v = g.locked[t.id]; return `<div class="${v ? 'in_' : ''}" style="${tint(t)}"><b>${esc(t.name)}</b><span>${v ? 'Locked' : 'Thinking'}</span></div>`;
        }).join(''));
      },
      mount: () => { if (done && g.res.rows.some((r) => r.ok || r.pts)) setTimeout(() => fx.cannons(g.res.first != null ? S.teams[g.res.first].color : meta.color), 500); },
    };
  }

  if (g.id === 'feud') {
    if (g.step === 'ready') return title('fready' + g.qn, [`Question ${g.qn + 1} of ${g.total}`, esc(S.teams[g.playing].name)], `You are playing. ${esc(S.teams[g.stealer].name)} can steal.`);
    return {
      key: 'f' + g.q.id,
      html: `<div class="gpage mfeud" style="--r:${meta.color}">${head(`Question ${g.qn + 1} of ${g.total}`, g.surveyed ? 'We asked our mandir' : '', true)}<div class="mbody"><h2>${esc(g.q.text)}</h2><div class="board5">${[0, 1, 2, 3, 4].map((i) => `<div class="flip" data-i="${i}"><div class="card3"><div class="front"><em>${i + 1}</em></div><div class="back"><b></b><span></span><i></i></div></div></div>`).join('')}</div><div class="fbar"><div class="turn"></div><div class="strikes">${[0, 1, 2].map(() => '<i>✕</i>').join('')}</div></div></div><div class="bigx" aria-hidden="true">✕</div></div>`,
      update(el) {
        g.board.forEach((a, i) => {
          const f = el.querySelector(`.flip[data-i="${i}"]`); if (!a) { f.classList.remove('open', 'spare'); return; }
          f.querySelector('b').textContent = a.text; f.querySelector('.back span').textContent = a.pts; f.querySelector('.back i').textContent = a.team == null ? '' : S.teams[a.team].name;
          f.style.setProperty('--t', a.team == null ? '#8B93AE' : S.teams[a.team].color); f.classList.add('open'); f.classList.toggle('spare', a.team == null);
        });
        const actor = S.teams[g.step === 'steal' ? g.stealer : g.playing];
        put(el.querySelector('.turn'), g.step === 'done' ? `<b>Turn over</b><span>${Object.entries(g.won).map(([t, p]) => `${esc(S.teams[t].name)} +${p}`).join(' · ') || 'No points this time'}</span>` : g.pending ? `<b style="${tint(actor)}" class="tc">${esc(actor.name)} say</b><span class="said">“${esc(g.pending.text)}”</span>` : `<b style="${tint(actor)}" class="tc">${esc(actor.name)}${g.step === 'steal' ? ' can steal' : ''}</b><span>${g.step === 'steal' ? 'One guess only' : g.last && g.last.ok === false && g.last.text ? `“${esc(g.last.text)}” is not there` : g.last && g.last.ok === null ? 'Already on the board' : 'Type your answer'}</span>`);
        el.querySelectorAll('.strikes i').forEach((x, i) => x.classList.toggle('on', i < g.strikes));
        el.querySelector('.gclock').style.visibility = g.step === 'done' ? 'hidden' : '';
        const miss = g.last && g.last.ok === false ? g.last.at : 0;
        if (miss && el._miss !== miss) { el._miss = miss; if (el._seen) { const x = el.querySelector('.bigx'); x.classList.remove('go'); void x.offsetWidth; x.classList.add('go'); } }
        const hit = g.last && g.last.ok ? g.last.at : 0;
        if (hit && el._hit !== hit) { el._hit = hit; if (el._seen) setTimeout(() => fx.burst(0.5, 0.5, 70, S.teams[g.last.team].color), 450); }
        el._seen = true;
      },
    };
  }

  // memory
  const r = `Round ${g.part} of 2`;
  if (g.step === 'ready') return title('mready' + g.part, [r, g.part === 1 ? 'Look well' : 'What is missing?'], g.part === 1 ? `20 pictures for ${g.look} seconds. Pens down until they hide.` : `The same pictures, three taken away. ${g.look} seconds to look.`);
  if (g.step === 'show') return { key: 'mshow' + g.part, html: `<div class="gpage mmem" style="--r:${meta.color}">${head(r, 'Eyes only. No pens.', true)}<div class="mbody"><div class="pics n${g.pics.length}">${g.pics.map((p, i) => `<div style="--i:${i}"><em>${p.e}</em><span>${esc(p.n)}</span></div>`).join('')}</div></div></div>` };
  if (g.step === 'write') return { key: 'mwrite' + g.part, html: `<div class="gpage mmem" style="--r:${meta.color}">${head(r, 'Pictures are hidden')}<div class="mbody mwrite"><div class="ring"><span data-clock="main" class="secs"></span></div><h2>${g.part === 1 ? 'Write everything you remember' : 'Write the three that are missing'}</h2><p>One paper for each team. Talk softly.</p></div></div>` };
  if (g.step === 'mark') return { key: 'mmark' + g.part, html: `<div class="gpage mmem" style="--r:${meta.color}">${head(r, g.part === 1 ? 'Pens down. Check your list.' : 'These three were missing')}<div class="mbody"><div class="pics n20 ${g.part === 2 ? 'find' : ''}">${g.pics.map((p, i) => `<div style="--i:${i}" class="${g.missing.includes(i) ? 'gone' : ''}"><em>${p.e}</em><span>${esc(p.n)}</span></div>`).join('')}</div></div></div>`, mount: () => { if (g.part === 2) setTimeout(() => fx.burst(0.5, 0.5, 60, meta.color), 700); } };
  // scores
  const list = g.teams.map((t) => ({ ...S.teams[t], gain: g.gained[t], tally: g.tally[t] })).sort((a, b) => b.score - a.score || a.id - b.id), max = Math.max(1, list[0].score);
  return { key: 'mscores' + g.part, html: `<div class="gc gscores"><h1>Standings</h1><p>After ${r.toLowerCase()}</p><div class="list">${list.map((t, i) => `<div class="rise" style="--i:${i};--t:${t.color};--w:${(t.score / max) * 100}%"><em>${i + 1}</em><b>${esc(t.name)}</b><span class="bar"><i></i></span><small>${t.tally.right} right, ${t.tally.wrong} wrong: ${t.gain > 0 ? '+' : ''}${t.gain}</small><strong class="num">${fmt(t.score)}</strong></div>`).join('')}</div></div>` };
}

// what each team won in this game, then the evening's total
function final(S, g, meta) {
  const list = g.teams.map((t) => ({ ...S.teams[t], here: S.teams[t].score - (g.start?.[t] ?? 0) })).sort((a, b) => b.here - a.here || a.id - b.id);
  const pos = (x) => 1 + list.filter((y) => y.here > x.here).length, top = list.slice(0, 3), champs = list.filter((x) => x.here === list[0].here), hi = [230, 170, 128], all = ranked(S.teams);
  return {
    key: g.id + 'final', mount: (el) => setTimeout(() => el.isConnected && S.game?.step === 'final' && fx.party(), 900),
    html: `<div class="gc gwin mwin" style="--r:${meta.color}"><div><p>${meta.name}</p><h1 class="${champs.length > 1 ? 'many' : ''}">${champs.length === list.length ? 'Everyone ties' : esc(champs.map((x) => x.name).join(' and '))}</h1></div><div class="pods">${[top[1], top[0], top[2]].filter(Boolean).map((x) => `<div style="--t:${x.color};--h:${hi[Math.min(2, pos(x) - 1)]};--d:${[0.9, 0.5, 0.2][top.indexOf(x)]}s"><b>${esc(x.name)}</b><div><em>${pos(x)}</em><span>${x.here > 0 ? '+' : ''}${fmt(x.here)} points</span></div></div>`).join('')}</div><p class="evening">Evening so far: ${all.map((t) => `<span style="--t:${t.color}">${esc(t.name)} <b>${fmt(t.score)}</b></span>`).join('')}</p></div>`,
  };
}

// the whole evening: every game added together
export function finale(S) {
  const list = ranked(S.teams.filter((t) => t.playing)), pos = (x) => 1 + list.filter((y) => y.score > x.score).length, champs = list.filter((x) => x.score === list[0].score), hi = [230, 170, 128], top = list.slice(0, 3);
  return {
    key: 'finale' + list.map((t) => t.score).join('.'), mount: (el) => setTimeout(() => el.isConnected && fx.party(), 900),
    html: `<div class="gc gwin mwin" style="--r:#4F46E5"><div><p>Phoenix Family Games, tonight's result</p><h1 class="${champs.length > 1 ? 'many' : ''}">${champs.length === list.length ? 'Everyone ties' : esc(champs.map((x) => x.name).join(' and '))}</h1></div><div class="pods">${[top[1], top[0], top[2]].filter(Boolean).map((x) => `<div style="--t:${x.color};--h:${hi[Math.min(2, pos(x) - 1)]};--d:${[0.9, 0.5, 0.2][top.indexOf(x)]}s"><b>${esc(x.name)}</b><div><em>${pos(x)}</em><span>${fmt(x.score)} points</span></div></div>`).join('')}</div><p class="evening">${list.slice(3).map((t) => `<span style="--t:${t.color}">${pos(t)}. ${esc(t.name)} <b>${fmt(t.score)}</b></span>`).join('')}</p></div>`,
  };
}
