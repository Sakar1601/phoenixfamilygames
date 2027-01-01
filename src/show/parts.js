// Pieces used by both the projector and the team laptop
import { esc, L, icon, ranked, fmt, place } from './util.js';
export const optClass = (g, i) => {
  if (g.res) return i === g.res.correct ? 'ok' : i === g.locked ? 'no' : g.removed.includes(i) ? 'gone' : 'dim';
  if (g.removed.includes(i)) return 'gone';
  if (g.step === 'locked') return i === g.locked ? 'lock' : 'dim';
  return i === g.sel ? 'sel' : '';
};
// long options and long single words (names of swamis) get smaller letters so no word breaks in two
const sSize = (o) => { const w = Math.max(...o.split(/[ -]/).map((x) => x.length)); return w > 13 ? ' class="xl"' : o.length > 20 || w > 11 ? ' class="lg"' : ''; };
export const optHtml = (g, tag = 'div') => g.q.opts.map((o, i) => `<${tag} class="opt" data-i="${i}"><b>${L[i]}</b><span${sSize(o)}>${esc(o)}</span>${icon.tick.replace('<svg', '<svg class="i-ok"')}${icon.cross.replace('<svg', '<svg class="i-no"')}</${tag}>`).join('');
export const CAT_COLORS = ['#ffb443', '#ff8a5c', '#ff8fb4', '#c0a4ff', '#74b6ff', '#4fd3b8', '#a9dc76', '#ffd98a'];
// long names get a smaller size so they stay inside the lotus
export const nSize = (t) => (t.length > 13 || t.split(' ').some((w) => w.length > 9) ? 'l' : t.length > 7 ? 'm' : '');
export const qSize = (t) => (t.length > 120 ? 'l' : t.length > 68 ? 'm' : '');
export const lifes = (l) => `<span class="life ${l.fifty ? '' : 'used'}">50:50</span><span class="life ${l.team ? '' : 'used'}">${icon.team}Ask your team</span>`;

// Scoreboard: opens on the old order, then counts up and slides rows to their new places
export function boardHtml(S, g, me) {
  const old = S.teams.map((t) => ({ ...t, score: g.before[t.id] ?? t.score })), was = ranked(old).map((t) => t.id);
  return `<div class="board" style="--n:${was.length}">${was.map((id, i) => { const t = S.teams[id], d = t.score - old[id].score; return `<div class="brow ${id === me ? 'me' : ''}" data-id="${id}" style="--p:${i};--t:${t.color}"><span class="rk num">${place(old, id)}</span><span>${esc(t.name)}</span><span class="gain num">${d > 0 ? '+' + fmt(d) : ''}</span><span class="sc num">${fmt(old[id].score)}</span></div>`; }).join('')}</div>`;
}
export function runBoard(el, S, g, onCount) {
  setTimeout(() => {
    if (!el.isConnected) return; onCount && onCount();
    const t0 = performance.now(), rows = [...el.querySelectorAll('.brow')];
    const tick = () => { const f = Math.min(1, (performance.now() - t0) / 900), e = 1 - (1 - f) ** 3; rows.forEach((r) => { const t = S.teams[r.dataset.id], a = g.before[t.id] ?? t.score; r.querySelector('.sc').textContent = fmt(Math.round(a + (t.score - a) * e)); }); if (f < 1) setTimeout(tick, 30); };
    tick();
    setTimeout(() => ranked(S.teams).forEach((t, i) => { const r = el.querySelector(`[data-id="${t.id}"]`); if (r) { r.style.setProperty('--p', i); r.querySelector('.rk').textContent = place(S.teams, t.id); r.classList.toggle('top', t.score > 0 && place(S.teams, t.id) === 1); } }), 950);
  }, 900);
}
export const winners = (S) => { const r = ranked(S.teams); return r.filter((t) => t.score === r[0].score); };
export const winLine = (S) => { const w = winners(S); return w.length === 1 ? `${w[0].name} wins` : w.length === S.teams.filter((t) => t.playing).length ? 'Everyone ties' : `${w.slice(0, -1).map((t) => t.name).join(', ')} and ${w.at(-1).name} tie`; };
