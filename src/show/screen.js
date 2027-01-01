import { Link } from './link.js';
import { esc, stage, clocks, ranked, fmt, L } from './util.js';
import { optClass, boardHtml, runBoard } from './parts.js';
import * as fx from './fx.js';
import { makeGuess } from './guess-ui.js';
import { yatraScreen } from './yatra-ui.js';
import { scene as moreScene, finale } from './more/screen.js';
import { MORE_BY } from './more/ids.js';
import { emblem, trophy, beams, question, options, lifeChips, teamStrip, joinUrl, qrSvg, wheelSvg, runWheel, landWheel } from './kbk.js';

const RINGS = `<svg class="rings" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${[170, 260, 360, 470, 590].map((r) => `<circle cx="640" cy="250" r="${r}"/>`).join('')}</svg>`;

export function mount(root) {
  const preview = /preview/.test(location.hash);
  document.body.className = 'proj';
  root.innerHTML = `<div class="stage">${beams}<div class="view"></div></div>`;
  const view = root.querySelector('.view'), show = stage(view), link = new Link('screen');
  let S = null;
  const pictures = new Map(), guess = makeGuess(link, pictures);

  link.onmsg = (m) => { if (m.media) { pictures.set(m.media.id, m.media.url); if (S) draw(); return; } if (!m.s) return; S = m.s; draw(); };
  link.start().then(() => { here(); draw(); }); setInterval(here, 2500);
  function here() { if (!preview) link.up({ t: 'here', role: 'screen', has: S?.game?.media && pictures.has(S.game.media.id) ? S.game.media.id : null }); const lost = !S || Date.now() - link.last > 9000; pill('lost', S && lost ? 'Waiting for the console' : ''); if (!S) draw(); }
  function pill(cls, text) { let e = document.querySelector('.pill.' + cls); if (!text) { e && e.remove(); return; } if (!e) { e = document.createElement('div'); e.className = 'pill ' + cls; document.body.append(e); } e.textContent = text; }
  // no sound here: it all comes from the console computer
  if (!preview) {
    pill('ask', 'Tap once for full screen');
    addEventListener('click', () => { pill('ask', ''); if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {}); try { navigator.wakeLock?.request('screen').catch(() => {}); } catch { /* not over plain http */ } });
  }
  clocks(() => S, () => link.now());

  function draw() {
    const g = S && S.game, end = !!S && !g && S.finale && !S.hold; document.body.classList.toggle('idle', !g && !end); document.body.classList.toggle('kb', !!g && (g.id === 'hotseat' || g.id === 'yatra')); document.body.classList.toggle('gg', g?.id === 'guess' || !!MORE_BY[g?.id] || end); document.body.classList.toggle('mg', !!MORE_BY[g?.id] || end);
    if (!end && (!g || g.step !== 'final' || S.hold)) fx.stop();
    show(scene(g), S);
  }
  const put = (el, h) => { if (el && el._h !== h) { el._h = h; el.innerHTML = h; } };
  const cur = (g) => S.teams[g.team];
  function scene(g) {
    if (g && S.hold) return { key: 'hold', html: g.id === 'guess' || MORE_BY[g.id] ? '<div class="gc"><h1 style="font-size:calc(64 * var(--u))">Back in a moment</h1></div>' : `<div class="kcentre">${g.id === 'yatra' ? '' : emblem()}<h1>Back in a moment</h1></div>` };
    if (!g && S && S.finale && !S.hold) return finale(S);
    if (g && g.id === 'guess') return guess(S);
    if (g && g.id === 'yatra') return yatraScreen(S, link);
    if (g && MORE_BY[g.id]) return moreScene(S, link);
    if (!g) return { key: !S ? 'boot' : S.hold ? 'hold' : 'lobby', html: `${RINGS}<div class="lob"><div class="mast"><p class="eye rise">Year End Bash</p><h1 class="rise" style="--i:1">${S && S.hold ? 'Back in<br>a moment' : 'Phoenix<br>Family Games'}</h1><p class="rise" style="--i:2">${!S ? 'Starting soon' : S.hold ? 'Stay close.' : 'Find your seats. We start soon.'}</p></div><div class="ready6"></div></div>`, update(el) { if (!S || S.hold) return; const scored = S.teams.some((t) => t.score), h = S.teams.filter((t) => t.playing).map((t) => `<div class="${t.on ? 'in_' : ''}" style="--t:${t.color}">${esc(t.name)}<small>${scored ? fmt(t.score) + ' points' : t.on ? 'Ready' : 'Joining'}</small></div>`).join(''), e = el.querySelector('.ready6'); if (e._h !== h) { e._h = h; e.innerHTML = h; } } };
    switch (g.step) {
      case 'intro': return { key: 'intro', html: `<div class="kcentre ktitle first">${emblem()}<p>${g.rounds} ${g.rounds === 1 ? 'round' : 'rounds'}${g.bonusOn && g.rounds >= 3 ? ', with a bonus round after every 3' : ''}</p></div><div class="kcentre krules"><h1 class="kgold">How to play</h1><div><div><b>${g.rounds} ${g.rounds === 1 ? 'round' : 'rounds'}</b>Each team answers one question in every round.</div><div><b>${g.secs % 60 ? g.secs + ' seconds' : g.secs / 60 + (g.secs === 60 ? ' minute' : ' minutes')}</b>Tap an answer on your team device, then lock it.</div><div><b>2 lifelines</b>50:50 and Ask your team, once each in the whole game.</div><div><b>Bonus rounds</b>${g.bonusOn && g.rounds >= 3 ? 'After every 3rd round everyone plays on their own phone.' : 'None this time.'}</div></div></div>` };
      case 'category': case 'spin': case 'round': return {
        key: 'wheel' + g.round, html: `<div class="kspin">${wheelSvg(g.cats)}<div class="side_"></div></div>`,
        update(el) {
          const side = el.querySelector('.side_'), say = (name, sub) => put(side, `<p>Round ${g.round + 1} of ${g.rounds}</p><h1>${name}</h1><p>${fmt(g.worth)} points a question</p>${sub ? `<p style="color:${S.teams[g.order[0]].color}">${sub}</p>` : ''}`);
          el.querySelectorAll('.seg').forEach((x, i) => x.classList.toggle('was', g.cats[i].used != null && !(g.cat && g.cat.id === g.cats[i].id)));
          if (g.step === 'category') { el._spun = 0; el.querySelectorAll('.seg').forEach((x) => x.classList.remove('on')); say('Spin the wheel'); }
          else if (g.step === 'spin') { if (el._spun !== g.spin.at) { el._spun = g.spin.at; el.querySelectorAll('.seg').forEach((x) => x.classList.remove('on')); runWheel(el, g, () => link.now(), (i, done) => { say(esc(g.cats[i].name)); if (done) el.querySelector(`.seg[data-i="${i}"]`).classList.add('on'); }); } }
          else { landWheel(el, g.cats.findIndex((x) => x.id === g.cat.id)); say(esc(g.cat.name), `${esc(S.teams[g.order[0]].name)} goes first`); }
        } };
      case 'ready': { const t = cur(g); return { mount: () => fx.burst(0.5, 0.42, 50, t.color), key: 'ready' + g.round + '.' + g.ti, html: `<div class="kcentre">${emblem('rise')}<p class="rise" style="--i:1">In the hot seat</p><h1 class="rise" style="--i:2;font-size:calc(96 * var(--u));color:${t.color}">${esc(t.name)}</h1><p class="rise" style="--i:3">${esc(g.cat.name)}, for ${fmt(g.worth)} points</p></div>` }; }
      case 'read': case 'answer': case 'locked': case 'reveal': return {
        key: 'q' + g.q.id, html: `<div class="kstage" style="--t:${cur(g).color}"><div class="khead"><div class="who">${emblem()}<div><b>Round ${g.round + 1} of ${g.rounds}</b><span class="kmut">${esc(g.cat.name)}</span></div></div><div class="mid_"></div><div class="worth"><b>${fmt(g.worth)} points</b><div class="lf" style="display:contents"></div></div></div>${question(g.q.text)}<div class="ko"></div><div class="kstrip"></div></div>`,
        update(el) {
          const t = cur(g), o = el.querySelector('.ko');
          if (g.q.opts && !o.children.length) o.innerHTML = options(g.q.opts); if (!g.q.opts) o.innerHTML = '';
          // the room sees a choice only once it is locked, so nobody can coach
          o.querySelectorAll('.opt').forEach((e, i) => { e.className = 'kloz opt ' + optClass({ ...g, sel: null }, i).replace('dim', ''); });
          const clk = (k, cls = '') => `<div class="kclock ${cls}"><span data-clock="${k}"></span></div>`, n = esc(t.name);
          const mid = g.step === 'read' ? `<div class="kclock">?</div><span>${n}, listen to the question</span>` : g.step === 'answer' ? (g.huddle ? clk('huddle', 'ok') + `<span>${n}, talk it over. The main clock is paused</span>` : clk('main') + `<span>${g.clock.run ? n + ' in the hot seat' : 'Clock paused'}</span>`) : g.step === 'locked' ? `<div class="kclock org">${g.locked == null ? '0' : L[g.locked]}</div><span>${g.locked == null ? 'Time is up' : 'Locked. Is it right?'}</span>` : `<div class="kbig ${g.res.ok ? 'ok' : 'no'}">${g.res.ok ? `Correct! +${fmt(g.res.pts)}` : g.res.none ? 'Time ran out' : 'Not this time'}</div><span>${g.res.ok ? esc(g.res.explain) : `The answer is ${L[g.res.correct]}. ${esc(g.res.explain)}`}</span>`;
          put(el.querySelector('.mid_'), mid); if (g.step === 'reveal' && !el._won) { el._won = 1; el.firstChild.classList.add(g.res.ok ? 'win' : 'miss'); if (g.res.ok) { fx.cannons(t.color); fx.burst(0.5, 0.3, 90, '#35D07F'); } } else if (g.step !== 'reveal' && el._won) { el._won = 0; el.firstChild.classList.remove('win', 'miss'); } put(el.querySelector('.lf'), lifeChips(g.life[g.team])); put(el.querySelector('.kstrip'), teamStrip(S, g.team));
        } };
      case 'bjoin': { const url = joinUrl(link); return {
        key: 'bjoin' + g.bonus.n, html: `<div class="kjoin"><div><h1>Bonus round: everyone plays</h1><div class="qrbox">${qrSvg(url)}</div><p>Scan with your phone camera, then choose your team.<br>Or type <code>${esc(url.replace(/^https?:\/\//, ''))}</code></p></div><div class="kcounts"></div></div>`,
        update(el) { const T = S.teams.filter((t) => t.playing), all = T.reduce((n, t) => n + (S.joined[t.id] || 0), 0); put(el.querySelector('.kcounts'), `<b>${all} ${all === 1 ? 'player' : 'players'} ready</b>${T.map((t) => `<div style="--t:${t.color}"><i></i><span>${esc(t.name)}</span><em class="num">${S.joined[t.id] || 0}</em></div>`).join('')}`); } }; }
      case 'blive': case 'bclosed': return {
        key: 'blive' + g.bonus.q.id, html: `<div class="kstage"><div class="khead"><div class="who">${emblem()}</div><div class="mid_"></div><div class="worth"><span class="kchip">Bonus ${g.bonus.n}</span></div></div>${question(g.bonus.q.text)}${options(g.bonus.q.opts)}<div class="kanswered"></div></div>`,
        update(el) {
          put(el.querySelector('.mid_'), g.step === 'blive' ? '<div class="kclock org"><span data-clock="bonus"></span></div><span>Answer on your phone</span>' : '<div class="kclock org">0</div><span>Answers are closed</span>');
          put(el.querySelector('.kanswered'), S.teams.filter((t) => t.playing).map((t) => `<div style="--t:${t.color}"><b>${esc(t.name)}</b><em class="num">${g.bonus.answered[t.id] || 0} of ${Math.max(S.joined[t.id] || 0, g.bonus.answered[t.id] || 0)}</em>answered</div>`).join(''));
        } };
      case 'bresult': { const r = g.bonus.res; return { key: 'bres' + g.bonus.q.id, html: `<div class="kres"><h1>Bonus ${g.bonus.n} results</h1><p>Right answer: <b>${L[r.correct]}. ${esc(g.bonus.q.opts[r.correct])}</b></p>${r.rows.map((x, i) => { const t = S.teams[x.team]; return `<div class="r rise" style="--i:${i};--t:${t.color};--w:${x.pct}%"><span>${esc(t.name)}</span><span class="track"><i></i></span><span class="num">${x.pct}%</span><span class="num">+${fmt(x.pts)}</span></div>`; }).join('')}<p>Faster right answers count for more.</p></div>`, mount: () => setTimeout(() => S.game?.step === 'bresult' && fx.cannons(S.teams[r.rows[0].team].color), 1300) }; }
      case 'scores': return { key: 'scores' + g.round + g.afterBonus, html: `<div class="bwrap"><h2 class="rise">${g.afterBonus && g.bonus ? 'Scores after the bonus round' : `Scores after round ${g.round + 1}`}</h2>${boardHtml(S, g)}</div>`, mount: (el) => { runBoard(el, S, g); setTimeout(() => S.game?.step === 'scores' && fx.burst(0.5, 0.25, 60), 2200); } };
      default: {
        const r = ranked(S.teams), top = r.slice(0, 3), pos = (x) => 1 + r.filter((y) => y.score > x.score).length, H = [250, 190, 145], champs = r.filter((x) => x.score === r[0].score), c = champs[0].color;
        const pods = [top[1], top[0], top[2]].filter(Boolean).map((x) => `<div class="kpod ${pos(x) === 1 ? 'first' : ''}" style="--t:${x.color};--h:${H[pos(x) - 1]};--d:${[1.9, 1.1, 0.4][top.indexOf(x)]}s"><b class="nm">${esc(x.name)}</b><div class="blk"><i>${pos(x)}</i><span class="num" data-count="${x.score}">0</span><small>points</small></div></div>`).join('');
        return { key: 'final', html: `<div class="kwin" style="--t:${c}"><div class="rays"></div><p class="eye rise">Kaun Banega Knowledgepati</p><div class="champ">${trophy}<h1 class="${champs.length > 1 ? 'many' : ''}">${champs.length === r.length ? 'Everyone ties' : esc(champs.map((x) => x.name).join(' and '))}</h1>${trophy}</div><p class="tag rise" style="--i:6">${champs.length === 1 ? 'are the Knowledgepati of the night!' : 'share the crown!'}</p><div class="pods">${pods}</div><div class="rest">${r.slice(3).map((x, i) => `<span class="rise" style="--i:${24 + i * 2};--t:${x.color}"><em>${pos(x)}</em><b>${esc(x.name)}</b><i class="num">${fmt(x.score)}</i></span>`).join('')}</div></div>`,
          mount: (el) => {
            setTimeout(() => S.game?.step === 'final' && fx.party(), 1400);
            const t0 = performance.now(), tick = () => { if (!el.isConnected) return; const f = Math.max(0, Math.min(1, (performance.now() - t0 - 900) / 1800)); el.querySelectorAll('[data-count]').forEach((n) => { n.textContent = fmt(Math.round(+n.dataset.count * f)); }); if (f < 1) setTimeout(tick, 40); }; tick();
          } };
      }
    }
  }
}
