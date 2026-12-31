import { Net } from '../net.js';
import { esc, L4, ini, cs, qrSvg, icons, tileLabel, startTimers, ringHtml, confetti, makeRenderer, rank } from '../ui.js';
import { N_TILES, tileType, KBC_WORTH } from '../engine.js';
import { unlock, sfx, bedStart, bedStop, audio } from '../audio.js';

export function mountScreen(root) {
  document.body.classList.add('screen');
  const net = new Net();
  const render = makeRenderer(root);
  let S = null, C = {}, prev = null, soundOn = false;
  let lastSeenV = -1, epoch = null;
  const joinUrl = location.origin + '/';

  net.on('state', (s) => {
    if (s.ping) { if (S && s.v !== S.v) net.send({ t: 'hello' }); return; }
    if (s.epoch !== epoch) { epoch = s.epoch; lastSeenV = -1; }
    if (s.v < lastSeenV) return;
    lastSeenV = s.v; sounds(prev, s); prev = S; S = s; draw();
  });
  net.on('ctl', (c) => { C = c; draw(); });
  net.on('status', draw);
  net.start('screen', { wantCtl: true }).then(() => { net.send({ t: 'hello' }); setInterval(() => { if (!S) net.send({ t: 'hello' }); }, 3000); });
  startTimers(() => net.srvNow(), (left) => { if (soundOn) (left <= 3 ? sfx.tickLow : sfx.tick)(); });

  const tchips = (turn = -1, live = null) => `<div class="strip">${S.teams.map((t) => `<div class="tchip ${t.id === turn ? 'turn' : ''}" ${cs(t)}><span class="nm">${esc(t.name)}</span><span class="sc num">${t.score}</span></div>`).join('')}</div>`;

  function sounds(a, b) {
    if (!soundOn || !b) return;
    const pa = a && a.phase === b.phase ? a : null;
    if (b.phase === 'snake' && b.snake) {
      const sa = pa && pa.snake, g = b.snake;
      const sig = (x) => (x ? x.step + x.round + (x.q ? x.q.id : '') : '');
      if (sig(sa) === sig(g)) return;
      if (g.step === 'rolling') sfx.roll();
      if (g.step === 'landed') { sfx.land(); const ty = g.tile.type; setTimeout(() => (ty === 'snake' ? sfx.snake() : ty === 'blessing' ? sfx.bless() : ty === 'steal' ? sfx.steal() : ty === 'showdown' ? sfx.versus() : 0), 500); }
      if (g.step === 'question') sfx.ask();
      if (g.step === 'reveal' && g.res) (g.res.teams.some((r) => r.ok) ? sfx.correct : sfx.wrong)();
      if (g.step === 'end') sfx.win();
    } else if (b.phase === 'kbc' && b.kbc) {
      const ka = pa && pa.kbc, k = b.kbc;
      const lifeSig = (x) => (x ? JSON.stringify(x.removed) + (x.poll ? x.poll.kind + !!x.poll.result : '') : '');
      if (ka && lifeSig(ka) !== lifeSig(k) && ka.step === k.step && k.step === 'question') sfx.lifeline();
      const sig = (x) => (x ? x.step + x.idx + x.qn : '');
      if (sig(ka) === sig(k)) return;
      if (k.step === 'intro') { sfx.intro(); bedStop(); }
      if (k.step === 'question') bedStart('kbc');
      if (k.step === 'locked') sfx.lock();
      if (k.step === 'reveal') { bedStop(); setTimeout(() => (k.outcome === 'correct' ? sfx.correct : k.outcome === 'quit' ? sfx.click : sfx.wrong)(), 250); }
      if (k.step === 'result') { if (k.result && k.result.pot > 0) sfx.win(); }
      if (k.step === 'end') { sfx.win(); bedStop(); }
    } else if (b.phase === 'bonus' && b.bonus) {
      const ba = pa && pa.bonus, bo = b.bonus;
      if (ba && ba.step === bo.step && ba.n === bo.n) return;
      if (bo.step === 'ready') [0, 1000, 2000].forEach((d) => setTimeout(sfx.beep, d + 2500)), setTimeout(sfx.go, 6000);
      if (bo.step === 'collect') sfx.lock();
      if (bo.step === 'done') sfx.win();
    } else if (b.phase === 'final' && (!pa)) sfx.win();
    if (b.phase !== 'kbc') bedStop();
  }

  function draw() {
    if (!S) {
      render('boot', `<div class="scr"><div class="cenx"><div class="big-msg">Connecting…</div></div></div>`);
      return;
    }
    const p = S.phase;
    let html = '', key = p;
    if (p === 'lobby') html = lobby();
    else if (p === 'snake') { key = 'snake' + S.snake.step + S.snake.round; html = snake(); }
    else if (p === 'kbc') { key = 'kbc' + S.kbc.step + S.kbc.idx + S.kbc.qn; html = kbc(); }
    else if (p === 'bonus') { key = 'bonus' + S.bonus.n + S.bonus.step; html = bonus(); }
    else if (p === 'final') html = final();
    const stage = p === 'kbc' ? ' stage' : '';
    render(key, `<div class="scr${stage}">${top()}${html}${p === 'kbc' || p === 'final' ? '' : tchips(S.snake && p === 'snake' ? S.snake.turn : -1)}</div>${audio.enabled ? '' : ''}<button class="snd ${soundOn ? 'on' : ''}" id="snd">${soundOn ? 'Sound on' : 'Click to enable sound'}</button>`, (r) => {
      r.querySelector('#snd').onclick = () => { unlock(); soundOn = true; sfx.join(); draw(); };
    });
  }
  const phaseName = { lobby: 'Welcome', snake: 'Snake & Ladder', kbc: 'Hot Seat', bonus: 'Rapid Fire', final: 'Final' };
  const top = () => `<div class="top"><div class="brand"><b>Y</b><span>Year End Bash 2026</span></div><div class="phase">${phaseName[S.phase]}${S.phase === 'bonus' ? ' ' + S.bonus.n : ''}</div></div>`;

  // ---------------- LOBBY ----------------
  function lobby() {
    const tot = S.teams.reduce((a, t) => a + t.n, 0);
    return `<div class="lobby">
      <div class="hero rise"><h1>Year End<br><span>Bash</span></h1><p>Six teams. Three games. One evening in the presence of Santos.</p>
        <div class="card joinbox rise">${qrSvg(joinUrl, 8)}<div><div class="tag">Join on your phone</div><div class="u">${esc(joinUrl.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</div><div class="s">Scan the code, enter your name and pick your team.</div><div class="chip" style="margin-top:.8rem">${tot} joined</div></div></div></div>
      <div class="rooster">${S.teams.map((t) => `<div class="card rcard rise" ${cs(t)}><div class="nm">${esc(t.name)}</div><div class="ct num">${t.n}</div><div class="lb"><span class="dot ${t.on ? 'on' : ''}"></span>${t.on ? 'Laptop ready' : 'Laptop not connected'}</div></div>`).join('')}</div></div>`;
  }

  // ---------------- SNAKE ----------------
  function boardHtml(g) {
    const toksAt = {};
    S.teams.forEach((t) => (toksAt[t.pos] = (toksAt[t.pos] || []).concat(t)));
    let cells = '';
    for (let i = 1; i <= N_TILES; i++) {
      const r = Math.floor((i - 1) / 8), c = (i - 1) % 8;
      const col = r % 2 === 0 ? c + 1 : 8 - c, row = 5 - r;
      const ty = tileType(i);
      const ic = ty === 'q' ? '' : ty === 'finish' ? icons.flag : icons[ty];
      const tk = (toksAt[i] || []).map((t) => `<span class="tok ${g.step === 'landed' && t.id === g.turn ? 'mv' : ''}" ${cs(t)}>${ini(t.name)}</span>`).join('');
      cells += `<div class="tile ${ty} ${g.tile.idx === i && g.step !== 'roll' ? 'now' : ''}" style="grid-column:${col};grid-row:${row}"><span class="i">${i}</span>${ic}<div class="toks">${tk}</div></div>`;
    }
    return `<div class="board">${cells}</div>`;
  }
  function snake() {
    const g = S.snake, t = S.teams[g.turn];
    const atStart = S.teams.filter((x) => x.pos === 0);
    let right = '';
    const who = `<div class="who"><div class="sw" ${cs(t)}>${ini(t.name)}</div><div><div class="tag">Round ${Math.min(g.round + 1, g.total)} of ${g.total}</div><div class="t">${esc(t.name)}${g.step === 'roll' ? ' to roll' : ''}</div></div></div>`;
    if (g.step === 'roll') right = `${who}<div class="cenx" style="flex:1"><div class="die disp" style="animation:float 2s infinite">?</div><div class="sub-msg">Waiting for ${esc(t.name)} to roll</div></div>`;
    else if (g.step === 'rolling') right = `${who}<div class="cenx" style="flex:1"><div class="die rolling">${g.die}</div></div>`;
    else if (g.step === 'landed') {
      const ty = g.tile.type, ex = {
        q: 'A question for everyone. The landing team scores full points, the rest score half.',
        snake: 'A snake. After the question the landing team gives 10% of its points to the others.',
        blessing: 'A blessing. After the question the landing team gets 50 extra points.',
        steal: 'Steal. A correct answer takes 30 points from the leader.',
        showdown: 'Showdown. Only the landing team and the leader answer. The faster correct answer wins 40.',
      }[ty];
      right = `${who}<div class="cenx" style="flex:1;text-align:center"><div class="die pop">${g.die}</div><div class="big-msg pop" style="margin-top:.6rem">${tileLabel[ty]} · tile ${g.tile.idx}</div><div class="sub-msg">${ex}</div>${g.lap ? '<div class="fx">Lap completed, +60</div>' : ''}</div>`;
    } else if (g.step === 'question' || g.step === 'reveal') {
      const q = g.q, res = g.res;
      const ans = new Set((C.ans || []));
      const opts = q.opts.map((o, i) => `<div class="opt ${res ? (i === res.correct ? 'ok' : 'no') : ''}"><span class="L">${L4[i]}</span>${esc(o)}</div>`).join('');
      right = `${who}<div style="display:flex;gap:1.2rem;align-items:flex-start">${g.step === 'question' ? ringHtml(g.startAt, g.endsAt, true) : ''}<div class="qtext">${esc(q.text)}</div></div>${q.media ? `<img class="qimg" src="/media/${esc(q.media)}" alt="">` : ''}<div class="opts">${opts}</div>`;
      if (g.step === 'question') right += `<div class="who-ans">${g.who.map((id) => `<span class="a ${ans.has(id) ? 'done' : ''}" ${cs(S.teams[id])}>${esc(S.teams[id].name)}${ans.has(id) ? ' locked' : ''}</span>`).join('')}</div>`;
      else right += `<div class="res">${res.teams.slice().sort((a, b) => b.pts - a.pts).map((r) => `<div class="row ${r.ok ? 'win' : ''}"><span><span class="dot" ${cs(S.teams[r.id])}></span> ${esc(S.teams[r.id].name)} ${r.ok ? '· ' + (r.t / 1000).toFixed(1) + 's' : r.pick == null ? '· no answer' : '· wrong'}</span><b>${r.pts ? '+' + r.pts : '0'}</b></div>`).join('')}</div>${res.fx.map((f) => `<div class="fx">${esc(f)}</div>`).join('')}`;
    } else if (g.step === 'end') {
      right = `<div class="cenx" style="flex:1"><div class="big-msg pop">Snake &amp; Ladder complete</div><div class="sub-msg">Leader: ${esc(rank(S.teams)[0].name)} with ${rank(S.teams)[0].score}</div></div>`;
    }
    return `<div class="snk"><div style="display:flex;flex-direction:column;gap:.8rem;min-height:0">${boardHtml(g)}<div class="who-ans" style="min-height:2rem"><span class="tag" style="align-self:center">At start</span>${atStart.map((x) => `<span class="a done" ${cs(x)}>${esc(x.name)}</span>`).join('') || '<span class="soft">everyone is on the board</span>'}</div></div><div class="card panel rise">${right}</div></div>`;
  }

  // ---------------- KBC ----------------
  function ladder(k) {
    const rows = KBC_WORTH.map((w, i) => `<div class="lv ${i === 1 ? 'safe' : ''} ${i === k.qn && ['question', 'locked', 'reveal'].includes(k.step) ? 'cur' : ''} ${i < k.qn || (i === k.qn && k.outcome === 'correct') ? 'won' : ''}"><span>${i + 1}</span><span>${w}</span></div>`).join('');
    return `<div class="ladder">${rows}</div>`;
  }
  function kbc() {
    const k = S.kbc, t = S.teams[k.team];
    if (k.step === 'end') {
      const r = rank(S.teams);
      return `<div class="cenx"><div class="banner pop"><div class="a">Hot seat complete</div><div class="b">${esc(r[0].name)}</div><div class="c">leads with ${r[0].score} points</div></div><div class="strip" style="width:100%;margin-top:2rem">${S.teams.map((x) => `<div class="tchip" ${cs(x)}><span class="nm">${esc(x.name)}</span><span class="sc">+${(k.gained[x.id] || 0)}</span></div>`).join('')}</div></div>`;
    }
    if (k.step === 'intro') return `<div class="cenx"><div class="banner pop"><div class="a">On the hot seat · ${k.idx + 1} of 6</div><div class="b" style="color:${t.color === '#3B7DD8' ? '#9ec0ff' : t.color}">${esc(t.name)}</div><div class="c">Five questions. Checkpoint at question 2.</div></div></div>${tchipsK()}`;
    if (k.step === 'result') {
      const r = k.result, w = { correct: 'Perfect run!', wrong: 'Not this time', timeout: 'Time ran out', quit: 'Walked away with the points' }[r.how];
      return `<div class="cenx"><div class="banner pop"><div class="a">${esc(t.name)}</div><div class="b">${r.pot}</div><div class="c">${w}</div></div></div>${tchipsK()}`;
    }
    const q = k.q, lock = k.step === 'locked' ? k.locked : null, rev = k.step === 'reveal';
    const sel = C.sel && C.sel[k.team] != null ? C.sel[k.team] : null;
    const opts = q.opts.map((o, i) => {
      let cls = k.removed.includes(i) ? 'gone' : '';
      if (rev) cls = i === k.correct ? 'ok' : (k.locked === i ? 'no' : cls);
      else if (lock === i) cls = 'lock';
      else if (sel === i && !lock) cls = 'sel';
      return `<div class="ko ${cls}"><span class="L">${L4[i]}:</span>${esc(o)}</div>`;
    }).join('');
    const used = k.used[k.team];
    const poll = k.poll && k.poll.result ? `<div class="poll">${k.poll.result.pct.map((pc, i) => `<div class="pb"><span>${pc}%</span><i style="height:${Math.max(4, pc)}%"></i><b>${L4[i]}</b></div>`).join('')}</div>` : (k.poll ? `<div class="banner"><div class="a">${k.poll.kind === 'sabha' ? 'Ask the Sabha' : 'Ask the Team'}</div><div class="c">Voting on phones · <span class="tn" data-end="${k.poll.endsAt}" data-start="${k.poll.endsAt - 15000}"></span>s · ${C.voted || 0} votes</div></div>` : '');
    return `<div class="kbc"><div class="kmain">
      <div class="khead"><div class="kteam"><i style="--c:${t.color}"></i>${esc(t.name)} <span style="opacity:.55;font-weight:500">· Q${q.level} for ${q.worth}</span></div>
        <div style="display:flex;align-items:center;gap:1.4rem"><div class="lifes"><span class="life ${used.fifty ? 'used' : ''}">50:50</span><span class="life ${used.team ? 'used' : ''}">Ask the Team</span><span class="life ${used.sabha ? 'used' : ''}">Ask the Sabha</span></div>${k.step === 'question' ? ringHtml(k.startAt, k.endsAt, true) : ''}</div></div>
      ${q.media ? `<img class="qimg" style="max-height:15rem;align-self:center" src="/media/${esc(q.media)}" alt="">` : ''}
      <div class="kq ${q.text.length > 90 ? 'long' : ''}">${esc(q.text)}</div>
      <div class="kopts">${opts}</div>${poll}</div>${ladder(k)}</div>`;
  }
  const tchipsK = () => `<div class="strip">${S.teams.map((t) => `<div class="tchip ${t.id === S.kbc.team ? 'turn' : ''}" ${cs(t)}><span class="nm">${esc(t.name)}</span><span class="sc num">${t.score}</span></div>`).join('')}</div>`;

  // ---------------- BONUS ----------------
  function bonus() {
    const b = S.bonus;
    if (b.step === 'ready') return `<div class="cenx"><div class="big-msg">Phones out. Rapid fire!</div><div class="sub-msg">${b.dur} seconds. Answer as many as you can. Your team's average counts.</div><div class="count tn pop" data-end="${b.startAt}" data-start="${b.startAt - 6000}"></div></div>`;
    if (b.step === 'play' || b.step === 'collect') {
      const live = C.live || S.teams.map((t) => ({ id: t.id, avg: 0, n: t.n }));
      const mx = Math.max(6, ...live.map((x) => x.avg));
      const lanes = live.map((x) => `<div class="lane" ${cs(S.teams[x.id])}><span class="nm">${esc(S.teams[x.id].name)}</span><div class="tr"><i style="width:${(100 * x.avg) / mx}%"></i></div><span class="vv num">${x.avg.toFixed(1)}</span></div>`).join('');
      return `<div class="cenx" style="gap:1.6rem">${b.step === 'play' ? `<div class="timer-xl tn" data-end="${b.endsAt}" data-start="${b.startAt}" data-tick="${b.endsAt}"></div>` : '<div class="big-msg">Counting the last answers…</div>'}<div class="sub-msg">Average correct answers per team member</div><div class="race">${lanes}</div></div>`;
    }
    const r = b.results;
    const lanes = r.teams.slice().sort((a, c) => c.pts - a.pts).map((x) => `<div class="lane" ${cs(S.teams[x.id])}><span class="nm">${esc(S.teams[x.id].name)}</span><div class="tr"><i style="width:${(100 * x.pts) / Math.max(1, ...r.teams.map((y) => y.pts))}%"></i></div><span class="vv num">+${x.pts}</span></div>`).join('');
    return `<div class="cenx" style="gap:1.4rem"><div class="big-msg pop">Rapid fire ${b.n} results</div><div class="race">${lanes}</div><div class="who-ans" style="margin-top:.6rem"><span class="tag" style="align-self:center">Top players</span>${r.top.map((p) => `<span class="a done" ${cs(S.teams[p.team])}>${esc(p.name)} · ${p.c}</span>`).join('')}</div></div>`;
  }

  // ---------------- FINAL ----------------
  function final() {
    const r = rank(S.teams);
    const order = [r[1], r[0], r[2]].filter(Boolean);
    const cls = ['p2', 'p1', 'p3'];
    const pods = order.map((t, i) => `<div class="pod ${cls[i]} pop" ${cs(t)}><span class="rk">${r.indexOf(t) + 1}</span><span class="nm">${esc(t.name)}</span><span class="pt num">${t.score}</span></div>`).join('');
    const rest = `<table class="table"><tr><th>Team</th><th>Snake &amp; Ladder</th><th>Hot seat</th><th>Rapid 1</th><th>Rapid 2</th><th>Total</th></tr>${r.map((t) => `<tr><td><span class="dot" ${cs(t)}></span> ${esc(t.name)}</td><td>${t.parts.snake}</td><td>${t.parts.kbc}</td><td>${t.parts.b1}</td><td>${t.parts.b2}</td><td><b>${t.score}</b></td></tr>`).join('')}</table>`;
    return `<div class="cenx" style="gap:2rem;min-height:0">${confetti(70)}<div class="podium">${pods}</div><div style="width:70%" class="card"><div style="padding:.6rem 1rem">${rest}</div></div></div>`;
  }
}
