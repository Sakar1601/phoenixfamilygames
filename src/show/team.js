import { Link } from './link.js';
import { TEAMS } from './show.js';
import { GAMES } from './games.js';
import { esc, stage, clocks, fmt, L, place, ord } from './util.js';
import { optClass, boardHtml, runBoard, winLine } from './parts.js';
import { emblem, question, options } from './kbk.js';
import * as fx from './fx.js';
import { yatraTeam } from './yatra-ui.js';
import { makeMoreTeam } from './more/team.js';
import { MORE_BY } from './more/ids.js';

export function mount(root, slug) {
  document.body.className = 'lap';
  const dev = (sessionStorage.phx_dev ||= Math.random().toString(36).slice(2)), link = new Link('team');
  let me = TEAMS.findIndex((t) => t.name.toLowerCase() === slug), S = null, joined = 0, pinged = 0, show = null, asking = null, lastScore = null, side = null, pend = null, locking = null;
  const g = () => S && S.game, here = () => { if (me >= 0) link.up({ t: 'here', role: 'team', team: me, dev }); };

  const more = makeMoreTeam({ link, getS: () => S, me: () => me, redraw: () => draw() });
  root.addEventListener('click', (e) => { if (MORE_BY[g()?.id]) more.click(e); }); root.addEventListener('submit', more.submit);
  link.onmsg = (m) => {
    if (!m.s) return; S = m.s;
    if (me >= 0 && S.release && S.release.team === me && S.release.at > joined) return pick();
    if (me >= 0 && S.ping && S.ping.team === me && S.ping.at > joined && S.ping.at !== pinged) { pinged = S.ping.at; flash(); }
    draw();
  };
  link.onstatus = () => draw();
  link.start().then(() => { me >= 0 ? join(me) : pick(); }); setInterval(() => { here(); draw(); }, 2500);
  clocks(() => S, () => link.now());
  const awake = () => { try { if (!document.hidden) navigator.wakeLock?.request('screen').catch(() => {}); } catch { /* only on https */ } }; addEventListener('click', awake); document.addEventListener('visibilitychange', awake);

  // Sent again every second until the console shows it arrived, so a dropped packet never costs an answer
  const send = (m, done) => { const x = { ...m, team: me, qid: g().q.id }; link.up(x); pend = { x, done }; };
  setInterval(() => { if (!pend) return; const q = g(); if (!q || !q.q || q.q.id !== pend.x.qid || q.step !== 'answer' || pend.done(q)) pend = null; else link.up(pend.x); }, 1000);

  function flash() { const f = document.createElement('div'); f.className = 'flash'; f.style.setProperty('--t', TEAMS[me].color); f.textContent = TEAMS[me].name; document.body.append(f); setTimeout(() => f.remove(), 2700); }
  function pick() { me = -1; show = side = null; history.replaceState(null, '', '#/team'); document.body.classList.add('idle'); root.innerHTML = '<div class="picker"><div><h1>Which team are you?</h1><p>Tap once. One device for each team.</p></div><div class="tiles"></div></div>'; draw(); }
  function join(id) {
    me = id; joined = link.now(); lastScore = null; history.replaceState(null, '', '#/team/' + TEAMS[id].name.toLowerCase());
    root.innerHTML = ''; side = show = null; root.style.setProperty('--t', TEAMS[id].color); here(); draw();
  }
  // Two layouts: the waiting room before a game, and the game itself
  function frame(game) {
    const want = game ? 'klap' : 'lobby'; if (root.dataset.f === want + me && show) return;
    root.dataset.f = want + me; root.innerHTML = game ? '<div class="klap"><aside class="kside"></aside><main class="kmain"></main></div>' : '<aside class="side"></aside><main class="main"></main>';
    side = root.querySelector(game ? '.kside' : '.side'); show = stage(root.querySelector(game ? '.kmain' : '.main')); lastScore = null;
  }
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]'), o = e.target.closest('button.opt'), q = g();
    if (o && q) { const i = +o.dataset.i; if (q.step === 'answer' && q.team === me && !q.removed.includes(i)) { q.sel = i; send({ t: 'sel', c: i }, (x) => x.sel === i); draw(); } return; }
    if (!b || b.disabled) return; const a = b.dataset.a;
    if (a === 'join') join(+b.dataset.id);
    if (a === 'roll' && q?.step === 'roll') { b.disabled = true; link.up({ t: 'roll', team: me, ti: q.ti, round: q.round }); setTimeout(() => { b.disabled = false; }, 1500); }
    if (a === 'gift' && q?.step === 'gift') link.up({ t: 'gift', team: me, to: +b.dataset.id });
    if (a === 'change') pick();
    if (a === 'lock' && q && q.sel != null) { locking = q.q.id; send({ t: 'lock', c: q.sel }, () => false); draw(); }
    if (a === 'ask') { asking = b.dataset.k; draw(); }
    if (a === 'no') { asking = null; draw(); }
    if (a === 'yes') { const k = asking; asking = null; if (q && q.step === 'answer') send({ t: 'life', kind: k }, (x) => !x.life[me][k]); draw(); }
  });
  addEventListener('keydown', (e) => { const i = 'abcd'.indexOf(e.key.toLowerCase()); if (i >= 0 && e.key.length === 1 && !e.metaKey && !e.ctrlKey && !asking) root.querySelector(`button.opt[data-i="${i}"]:not(:disabled)`)?.click(); if (e.key === 'Escape' && asking) { asking = null; draw(); } });

  const put = (el, h) => { if (el && el._h !== h) { el._h = h; el.innerHTML = h; } };
  function draw() {
    if (me < 0) { document.body.classList.remove('kb'); put(root.querySelector('.tiles'), TEAMS.filter((t) => !S || S.teams[t.id].playing).map((t) => `<button class="tile" data-a="join" data-id="${t.id}" style="--t:${t.color}"><i>Team ${t.id + 1}${S && S.teams[t.id].on ? ', open on another device' : ''}</i>${t.name}</button>`).join('')); return; }
    const q = g(), t = S ? S.teams[me] : { ...TEAMS[me], score: 0 }, live = link.online && Date.now() - link.last < 9000, my = q && q.team === me && q.step === 'answer';
    const quiz = !!q && q.id === 'hotseat', yatra = !!q && q.id === 'yatra';
    document.body.classList.toggle('mg', !!MORE_BY[q?.id]);
    document.body.classList.toggle('idle', !quiz && !yatra); document.body.classList.toggle('kb', quiz || yatra); frame(quiz || yatra);
    const net = `<div class="net"><span><i class="dot ${live ? 'on' : ''}"></i>${live ? 'Connected' : 'Reconnecting'}</span>${q ? '' : '<button class="link" data-a="change">Change team</button>'}</div>`;
    const pts = S && S.teams.some((x) => x.score) ? `points, ${ord(place(S.teams, me))} place` : 'points';
    if (yatra) put(side, `<div class="nm">${esc(t.name)}</div><div><b class="sc num">${fmt(t.score)}</b>${pts}</div><div class="info">Akshardham Yatra${q.pos[me] ? `<br>Your tile: ${q.pos[me]}` : ''}</div>${net}`);
    else if (!quiz) put(side, `<div class="nm"><small>Your team</small>${esc(t.name)}</div><div class="sw"><div class="sc num">${fmt(t.score)}</div><p class="pl">${pts}</p></div><dl><div><dt>Now</dt><dd>${q ? esc(q.title) : 'Getting ready'}</dd></div></dl>${net}`);
    else put(side, `${emblem()}<div class="nm">${esc(t.name)}</div><div><b class="sc num">${fmt(t.score)}</b>${pts}</div><div class="info">${q.step === 'intro' ? '' : `Round ${q.round + 1} of ${q.rounds}<br>${q.bonus ? 'Bonus round' : q.cat ? `${esc(q.cat.name)}, ${fmt(q.worth)} points` : `${fmt(q.worth)} points`}`}</div>${net}`);
    if (!my) asking = null;
    if (q && q.step !== 'final') fx.stop();
    show(scene(q), S); sheet();
  }
  function sheet() {
    let e = document.querySelector('.sheet'); if (!asking) { e && e.remove(); return; } if (e && e.dataset.k === asking) return; e && e.remove();
    const f = asking === 'fifty'; e = document.createElement('div'); e.className = 'sheet'; e.dataset.k = asking; e.setAttribute('role', 'dialog');
    e.innerHTML = `<div><h2>${f ? 'Use 50:50?' : 'Ask your team?'}</h2><p>${f ? 'Two wrong options disappear.' : 'The clock stops and you can talk for 30 seconds.'} You can use this once in the whole game.</p><div class="two"><button class="tap" data-a="no">Keep it</button><button class="tap go" data-a="yes">Use it</button></div></div>`; root.append(e);
  }
  const msg = (key, a, b = '', color = '', extra = '') => ({ key: key + a + b, html: `<div class="kwait" ${color ? `style="--t:${color}"` : ''}><h1 class="rise">${a}</h1>${b ? `<p class="rise" style="--i:1">${b}</p>` : ''}${extra}</div>` });
  function scene(q) {
    if (!q && S && S.finale && !S.hold) { const p = place(S.teams, me); return msg('finale', p === 1 ? 'You won tonight!' : `${ord(p)} place tonight`, `${fmt(S.teams[me].score)} points. Thank you for playing.`, TEAMS[me].color); }
    if (!q) return !S ? { key: 'boot', html: '<div class="wait"><div><h1>Connecting</h1></div></div>' } : { key: 'lobby' + S.hold, html: `<div class="wait"><div><h1>${S.hold ? 'Back in a moment' : 'You’re in.'}</h1><p>Watch the big screen. The game appears here when it starts.</p></div><ol class="order">${GAMES.map((x, i) => `<li class="${i ? '' : 'next'}"><b>${i + 1}</b>${x.name}<small>${i ? 'Later' : 'Up first'}</small></li>`).join('')}</ol></div>` };
    if (S.hold) return msg('hold', 'Back in a moment');
    if (q.id === 'yatra') return yatraTeam(S, me, { locking });
    if (MORE_BY[q.id]) return more.scene(S);
    if (q.id === 'guess') {
      const p = place(S.teams, me), over = q.step === 'final';
      const [h, t] = over ? [p === 1 ? 'You won!' : `${ord(p)} place`, p === 1 ? 'The Big Guess is yours.' : winLine(S)] : q.step === 'scores' ? ['Standings', 'Look at the big screen.'] : ['Everyone plays', 'Use your own phone: scan the code on the big screen.'];
      return { key: 'guess' + h, html: `<div class="wait"><div><h1>${h}</h1><p>${esc(t)}</p></div></div>`, mount: () => { if (over && p === 1) fx.party(); } };
    }
    if (!q.life[me]) return msg('out', 'Resting', 'Your team is not in this game');
    const t = S.teams[q.team], my = q.team === me, n = esc(t.name), next = q.order.indexOf(me) === q.ti + 1, lf = q.life[me];
    switch (q.step) {
      case 'intro': return msg('intro', 'Kaun Banega Knowledgepati', 'Tap an answer, then lock it');
      case 'category': return msg('cat', `Round ${q.round + 1}`, `for ${fmt(q.worth)} points`);
      case 'spin': return msg('spin', 'Spinning', 'Watch the big screen');
      case 'round': return msg('round', esc(q.cat.name), q.order[0] === me ? 'You go first' : `You are ${ord(q.order.indexOf(me) + 1)}`, '#F5C451');
      case 'ready': return my ? msg('ready', 'You’re up', 'Your question is coming', t.color) : msg('ready', n, next ? 'is up now. You are next.' : 'is up now', t.color);
      case 'bjoin': case 'blive': case 'bclosed': case 'bresult': return msg('bonus', 'Bonus round: everyone plays', q.step === 'bresult' ? 'The results are on the big screen.' : 'Scan the code on the big screen with your own phone.', '#F5C451');
      case 'scores': return { key: 'scores' + q.round + q.afterBonus, html: `<div class="bwrap"><h2 class="rise">${q.afterBonus && q.bonus ? 'After the bonus round' : `After round ${q.round + 1}`}</h2>${boardHtml(S, q, me)}</div>`, mount: (el) => runBoard(el, S, q) };
      case 'final': { const p = place(S.teams, me); return { ...msg('final', p === 1 ? 'You won!' : `${ord(p)} place`, p === 1 ? '' : esc(winLine(S)), TEAMS[me].color), mount: () => (p === 1 ? fx.party() : fx.burst(0.6, 0.6, 60)) }; }
    }
    // The question itself is only for the team in the hot seat. Everyone else looks up at the big screen.
    if (!my) return msg('wait', q.step === 'reveal' ? n : `${n} is playing`, q.step === 'reveal' ? (q.res.ok ? `got it right, +${fmt(q.res.pts)}` : 'did not get it') : q.step === 'locked' ? 'They have locked an answer.' : next ? 'You are next.' : 'Watch the big screen.', t.color, `<p><span class="kchip ${lf.fifty ? '' : 'used'}">50:50</span> <span class="kchip ${lf.team ? '' : 'used'}">Ask your team</span></p>`);
    return {
      key: 'q' + q.q.id, html: `<div class="kplay" style="--t:${t.color}"><div class="top"></div>${question(q.q.text)}<div class="ko"></div><div class="act"></div></div>`,
      update(el) {
        const o = el.querySelector('.ko'), can = q.step === 'answer' && locking !== q.q.id;
        if (q.q.opts && !o.children.length) o.innerHTML = options(q.q.opts, 'button'); if (!q.q.opts) { o.innerHTML = ''; locking = null; }
        o.querySelectorAll('.opt').forEach((e, i) => { e.className = 'kloz opt ' + optClass(q, i).replace('dim', ''); e.disabled = !can || q.removed.includes(i); e.setAttribute('aria-pressed', q.sel === i); });
        put(el.querySelector('.top'), q.step === 'read' ? '<div class="kbig kgold">Listen to the question</div>' : q.step === 'answer' ? '<div class="kclock"><span data-clock="main"></span></div>' : q.step === 'locked' ? `<div class="kclock org">${q.locked == null ? '0' : L[q.locked]}</div>` : `<div class="kbig ${q.res.ok ? 'ok' : 'no'}">${q.res.ok ? `Correct! +${fmt(q.res.pts)}` : q.res.none ? 'Time ran out' : 'Not this time'}</div>`);
        put(el.querySelector('.act'), foot(q));
        if (q.step === 'reveal' && !el._won) { el._won = 1; if (q.res.ok) fx.cannons(t.color); } else if (q.step !== 'reveal') el._won = 0;
      } };
  }
  function foot(q) {
    if (q.step === 'read') return '<span class="say kmut">The options come next.</span>';
    if (q.step === 'reveal') return `<span class="say">${q.res.ok ? 'Well done.' : `The answer was ${L[q.res.correct]}.`}</span>`;
    if (q.step === 'locked') return `<span class="say">${q.locked == null ? 'Time is up.' : 'Locked. Watch the big screen.'}</span>`;
    const lf = q.life[me], life = (k, t) => `<button class="tap" data-a="ask" data-k="${k}" ${lf[k] ? '' : 'disabled'}>${t}<small>${lf[k] ? 'Use once' : 'Used'}</small></button>`, wait = locking === q.q.id;
    return `<div class="acts">${q.huddle ? '<div class="talk" style="grid-column:span 2"><b class="num" data-clock="huddle"></b><span>Talk to your team. The main clock is stopped.</span></div>' : life('fifty', '50:50') + life('team', 'Ask your team')}<button class="tap go" data-a="lock" ${q.sel == null || wait ? 'disabled' : ''}>${wait ? 'Locking' : q.sel == null ? 'Tap an answer first' : `Lock ${L[q.sel]}`}</button></div>`;
  }
}
