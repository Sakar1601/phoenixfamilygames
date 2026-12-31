import { Net } from '../net.js';
import { esc, L4, cs, startTimers, ringHtml, makeRenderer, rank } from '../ui.js';
import { TEAMS } from '../engine.js';
import { vibrate } from '../audio.js';

const uid = () => localStorage.phx_pid || (localStorage.phx_pid = 'p' + Math.random().toString(36).slice(2, 10));

export function mountPhone(root) {
  const net = new Net();
  const render = makeRenderer(root);
  const qp = new URLSearchParams(location.search);
  const pid = qp.get('pid') || uid();
  let S = null, epoch = null, lastV = -1;
  let name = localStorage.phx_name || '', team = localStorage.phx_ptm != null ? parseInt(localStorage.phx_ptm, 10) : null, joined = !!localStorage.phx_joined;
  if (qp.get('pid')) { name = qp.get('name') || 'Test'; team = parseInt(qp.get('tm') || '0', 10); joined = true; }
  let tempTeam = team;
  let voted = {}, bonus = null; // bonus: local rapid-fire state

  net.on('state', (s) => {
    if (s.ping) { if (S && s.v !== S.v) net.send({ t: 'hello' }); return; }
    if (s.epoch !== epoch) { epoch = s.epoch; lastV = -1; if (joined) sendJoin(); }
    if (s.v < lastV) return;
    lastV = s.v; S = s;
    if (s.phase === 'bonus' && s.bonus) initBonus(s.bonus);
    draw();
  });
  net.on('status', draw);
  net.start('phone').then(() => { net.send({ t: 'hello' }); if (joined) sendJoin(); });
  setInterval(() => { if (!S) net.send({ t: 'hello' }); }, 3000);
  setInterval(() => { if (joined && S) sendJoin(); }, 60000);
  startTimers(() => net.srvNow());
  function sendJoin() { net.send({ t: 'join', pid, name, team }); }

  window.__p = (a, v) => {
    if (a === 'name') { name = v; return; }
    if (a === 'team') { tempTeam = v; draw(); return; }
    if (a === 'join') {
      name = (document.getElementById('nm')?.value || name).trim();
      if (!name || tempTeam == null) return;
      team = tempTeam; joined = true;
      localStorage.phx_name = name; localStorage.phx_ptm = team; localStorage.phx_joined = '1';
      sendJoin(); vibrate(30); draw(); return;
    }
    if (a === 'change') { joined = false; localStorage.removeItem('phx_joined'); draw(); return; }
    if (a === 'vote') { const k = S.kbc; voted[k.q.id + k.poll.kind] = v; net.send({ t: 'vote', pid, choice: v }); vibrate(20); draw(); return; }
    if (a === 'bans') { answerBonus(v); }
  };

  // ---------- rapid fire runs locally for speed ----------
  function seedRand(str) { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507)) >>> 0) / 4294967296; }
  function initBonus(b) {
    if (bonus && bonus.key === b.n + ':' + b.startAt) return;
    const rnd = seedRand(pid + b.n);
    const order = b.qs.map((_, i) => i).sort(() => rnd() - 0.5);
    bonus = { key: b.n + ':' + b.startAt, order, i: 0, c: 0, a: 0, lastSend: 0, flash: null };
  }
  function answerBonus(choice) {
    const b = S.bonus; if (!bonus || b.step !== 'play' || net.srvNow() >= b.endsAt) return;
    const q = b.qs[bonus.order[bonus.i % bonus.order.length]];
    const ok = choice === q.a;
    bonus.a++; if (ok) bonus.c++;
    bonus.flash = ok ? 'ok' : 'no'; vibrate(ok ? 15 : [10, 40, 10]);
    bonus.i++;
    const now = Date.now();
    if (now - bonus.lastSend > 3000) { bonus.lastSend = now; net.send({ t: 'sc', pid, c: bonus.c, a: bonus.a }); }
    draw();
    setTimeout(() => { if (bonus) { bonus.flash = null; draw(); } }, 160);
  }
  let finalSent = null;
  setInterval(() => {
    const b = S && S.phase === 'bonus' && S.bonus;
    if (!b || !bonus) return;
    if ((b.step === 'collect' || net.srvNow() >= b.endsAt) && finalSent !== bonus.key) {
      finalSent = bonus.key;
      [0, 800, 2200].forEach((d) => setTimeout(() => net.send({ t: 'sc', pid, c: bonus.c, a: bonus.a }), d));
    }
    if (b.step === 'ready' || b.step === 'play') draw();
  }, 250);

  function top(t) {
    return `<div class="ptop"><span class="badge" ${cs(t)}>${esc(t.name)}</span><span class="chip">${esc(name)}</span></div>`;
  }
  function mini(t) {
    const r = rank(S.teams);
    return `<div class="mini">${S.teams.map((x) => `<div ${cs(x)} class="${x.id === team ? 'me' : ''}"><b class="num">${x.score}</b><span>${esc(x.name)}</span></div>`).join('')}</div>`;
  }
  function draw() {
    if (!joined) {
      render('join' + tempTeam, `<div class="ph"><div><div class="tag">Year End Bash 2026</div><h1 style="margin-top:6px">Join the game</h1><p class="lead" style="margin-top:8px">Enter your name and pick your team.</p></div>
        <input id="nm" placeholder="Your name" maxlength="20" autocomplete="given-name" value="${esc(name)}" oninput="__p('name',this.value)">
        <div class="tgrid">${TEAMS.map((t) => `<button class="tpick ${tempTeam === t.id ? 'sel' : ''}" style="--c:${t.color}" onclick="__p('team',${t.id})"><b>${t.name}</b><span>${S ? S.teams[t.id].n + ' joined' : ''}</span></button>`).join('')}</div>
        <button class="btn big" style="margin-top:auto" onclick="__p('join')">Join</button></div>`);
      return;
    }
    if (!S) { render('wait', `<div class="ph"><div class="center"><div class="big">Connecting…</div></div></div>`); return; }
    const t = S.teams[team];
    let body = '', key = S.phase;
    if (S.phase === 'lobby') body = `<div class="center"><div class="big">You are in, ${esc(name)}</div><p class="lead">Team ${esc(t.name)}. Keep this page open. The games start soon.</p><div class="chip">${t.n} on your team</div><button class="btn alt" style="margin-top:18px" onclick="__p('change')">Change name or team</button></div>`;
    else if (S.phase === 'snake') { const g = S.snake; key = 'sn' + g.step + g.round; body = `<div class="center"><div class="tag">Snake &amp; Ladder</div><div class="big">${g.step === 'end' ? 'All done' : esc(S.teams[g.turn].name) + (g.step === 'roll' ? ' to roll' : ' is up')}</div><p class="lead">${g.step === 'question' ? 'Your two players are answering on the laptop. Look at the big screen.' : 'Watch the big screen and cheer your team on.'}</p></div>${mini(t)}`; }
    else if (S.phase === 'kbc') { body = kbcBody(t); key = 'kb' + S.kbc.step + S.kbc.idx + S.kbc.qn + (S.kbc.poll ? S.kbc.poll.kind + !!S.kbc.poll.result : ''); }
    else if (S.phase === 'bonus') { body = bonusBody(t); key = 'bo' + S.bonus.n + S.bonus.step; }
    else { const r = rank(S.teams), pos = r.findIndex((x) => x.id === team) + 1; body = `<div class="center"><div class="tag">Final</div><div class="big">${esc(t.name)} finished #${pos}</div><p class="lead">${t.score} points. Jai Swaminarayan!</p></div>${mini(t)}`; }
    render(key + (bonus ? bonus.i : '') + (bonus && bonus.flash || ''), `<div class="ph" ${cs(t)}>${top(t)}${body}</div>${net.status !== 'online' ? '<div class="netbar">Reconnecting…</div>' : ''}`);
  }

  function kbcBody(t) {
    const k = S.kbc, ht = S.teams[k.team];
    if (k.poll && !k.poll.result && k.q && (k.poll.kind === 'sabha' || k.team === team)) {
      const mv = voted[k.q.id + k.poll.kind];
      return `<div><div class="tag">${k.poll.kind === 'sabha' ? 'Ask the Sabha' : 'Ask the Team'} · help ${esc(ht.name)}</div><div class="pq" style="margin:8px 0 12px">${esc(k.q.text)}</div></div>
        <div style="display:grid;gap:10px">${k.q.opts.map((o, i) => k.removed.includes(i) ? '' : `<button class="popt ${mv === i ? 'picked' : ''}" ${mv == null ? `onclick="__p('vote',${i})"` : ''}><span class="L">${L4[i]}</span>${esc(o)}</button>`).join('')}</div>
        <div class="bar" style="--c:var(--ink)" data-start="${k.poll.endsAt - 15000}" data-end="${k.poll.endsAt}"><i></i></div><p class="lead" style="text-align:center">${mv == null ? 'Tap your answer' : 'Vote sent. Thank you!'}</p>`;
    }
    if (k.step === 'end') return `<div class="center"><div class="big">Hot seat complete</div><p class="lead">Rapid fire is next. Get your phone ready.</p></div>${mini(t)}`;
    return `<div class="center"><div class="tag">Hot seat ${k.idx + 1} of 6</div><div class="big" style="color:${ht.color}">${esc(ht.name)}</div><p class="lead">${k.step === 'intro' ? 'Taking their seats…' : k.step === 'result' ? `${k.result.pot} points won` : `Question ${k.qn + 1} for ${k.q ? k.q.worth : ''}. Look at the big screen.`}</p>${k.team === team ? '<div class="chip">That is your team. If asked, help with your vote.</div>' : ''}</div>${mini(t)}`;
  }

  function bonusBody(t) {
    const b = S.bonus;
    if (b.step === 'ready') return `<div class="center"><div class="tag">Rapid fire ${b.n}</div><div class="big">Get ready</div><p class="lead">${b.dur} seconds. Tap an answer to jump to the next question.</p><div class="xl tn num" data-end="${b.startAt}" data-start="${b.startAt - 6000}"></div></div>`;
    if (b.step === 'play' && bonus) {
      if (net.srvNow() >= b.endsAt) return `<div class="center"><div class="big">Time!</div></div>`;
      const q = b.qs[bonus.order[bonus.i % bonus.order.length]];
      return `<div class="tbar"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><span class="chip">Correct ${bonus.c}</span><span class="chip tn num" data-end="${b.endsAt}" data-start="${b.startAt}"></span></div><div class="bar" style="--c:${t.color}" data-start="${b.startAt}" data-end="${b.endsAt}"><i></i></div></div>
        <div class="pq" style="margin:6px 0 4px">${esc(q.t)}</div><div style="display:grid;gap:10px">${q.o.map((o, i) => `<button class="popt ${bonus.flash && i === q.a ? 'ok' : ''} ${bonus.flash === 'no' && false ? '' : ''}" onclick="__p('bans',${i})"><span class="L">${L4[i]}</span>${esc(o)}</button>`).join('')}</div>`;
    }
    if (b.step === 'play' || b.step === 'collect') return `<div class="center"><div class="big">${bonus ? bonus.c + ' correct' : 'Time!'}</div><p class="lead">Counting every team's answers…</p></div>`;
    const r = b.results, me = r.teams.find((x) => x.id === team);
    return `<div class="center"><div class="tag">Rapid fire ${b.n}</div><div class="big">${bonus ? bonus.c : 0} correct</div><p class="lead">Team ${esc(t.name)} average ${me ? me.avg : 0}. +${me ? me.pts : 0} points.</p></div>${mini(t)}`;
  }
}
