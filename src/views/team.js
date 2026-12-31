import { Net } from '../net.js';
import { esc, L4, cs, startTimers, ringHtml, makeRenderer, rank, tileLabel } from '../ui.js';
import { TEAMS, KBC_WORTH } from '../engine.js';
import { unlock, sfx } from '../audio.js';

export function mountTeam(root) {
  const net = new Net();
  const render = makeRenderer(root);
  let S = null, me = parseInt(localStorage.getItem('phx_team') ?? '', 10);
  const slug = (location.hash.split('?')[0].split('/')[2] || '').toLowerCase();
  const si = TEAMS.findIndex((x) => x.name.toLowerCase() === slug);
  const fixedTeam = si >= 0;
  if (fixedTeam) me = si;
  else if (new URLSearchParams(location.search).get('tm')) me = parseInt(new URLSearchParams(location.search).get('tm'), 10);
  if (!(me >= 0 && me < 6)) me = null;
  let picked = null, pickedQ = null, locked = {}, lastV = -1, epoch = null;

  net.on('state', (s) => {
    if (s.ping) { if (S && s.v !== S.v) net.send({ t: 'hello' }); return; }
    if (s.epoch !== epoch) { epoch = s.epoch; lastV = -1; }
    if (s.v < lastV) return;
    lastV = s.v; S = s; draw();
  });
  net.on('ctl', () => {});
  net.on('status', draw);
  net.start('laptop', { wantCtl: false }).then(() => { net.send({ t: 'hello' }); beat(); });
  setInterval(beat, 8000);
  setInterval(() => { if (!S) net.send({ t: 'hello' }); }, 3000);
  function beat() { if (me !== null) net.send({ t: 'lap', team: me }); }
  startTimers(() => net.srvNow());

  function send(m) { net.send({ team: me, ...m }); }
  window.__act = (a, v) => {
    unlock();
    if (a === 'team') { me = v; localStorage.setItem('phx_team', v); beat(); draw(); return; }
    if (a === 'pick') { picked = v; pickedQ = curQ(); sfx.click(); if (S.phase === 'kbc') send({ t: 'sel', choice: v }); draw(); return; }
    if (a === 'lock') { const q = curQ(); if (picked == null || !q) return; locked[q] = picked; send({ t: 'ans', qid: q, choice: picked }); sfx.click(); draw(); return; }
    if (a === 'roll') { send({ t: 'roll' }); sfx.click(); return; }
    if (a === 'quit') { if (confirm('Take your points and stop?')) send({ t: 'quit' }); return; }
    if (a === 'life') { send({ t: 'life', kind: v }); sfx.lifeline(); return; }
    if (a === 'switch') { localStorage.removeItem('phx_team'); me = null; draw(); }
  };
  const curQ = () => (S && S.phase === 'snake' && S.snake && S.snake.q ? S.snake.q.id : S && S.phase === 'kbc' && S.kbc && S.kbc.q ? S.kbc.q.id : null);

  function draw() {
    if (me === null) {
      render('pick', `<div class="lap"><div class="msg rise"><h2>Which team is this laptop?</h2><p>Choose once. It is remembered.</p></div><div class="tgrid" style="max-width:560px;margin:0 auto;width:100%">${TEAMS.map((t) => `<button class="tpick" style="--c:${t.color}" onclick="__act('team',${t.id})"><b>${t.name}</b></button>`).join('')}</div></div>`);
      return;
    }
    if (!S) { render('wait', `<div class="lap"><div class="msg"><h2>Connecting…</h2></div></div>`); return; }
    const t = S.teams[me];
    const hd = `<div class="hd" ${cs(t)}><div><div class="tag" style="color:rgba(255,255,255,.75)">Team laptop</div><div class="t">${esc(t.name)}</div></div><div style="text-align:right"><div class="tag" style="color:rgba(255,255,255,.75)">Points</div><div class="s num">${t.score}</div></div></div>`;
    let body = '', key = S.phase;
    if (S.phase === 'lobby') body = `<div class="msg rise"><h2>You are connected</h2><p>${t.n} of your team have joined on their phones. The host will start shortly.</p>${fixedTeam ? '' : '<p style="margin-top:22px"><button class="btn alt" onclick="__act(\'switch\')">Wrong team? Change</button></p>'}</div>`;
    else if (S.phase === 'snake') { key = 'snake' + S.snake.step + S.snake.round; body = snake(t); }
    else if (S.phase === 'kbc') { key = 'kbc' + S.kbc.step + S.kbc.idx + S.kbc.qn; body = kbc(t); }
    else if (S.phase === 'bonus') body = `<div class="msg rise"><h2>Rapid fire is on phones</h2><p>Everyone in your team plays on their own phone. Your team's average counts. Keep this laptop open.</p></div>`;
    else body = final(t);
    render(key + (picked ?? '') + (locked[curQ()] ?? ''), `<div class="lap" ${cs(t)}>${hd}${body}</div>`);
  }

  function optsHtml(q, { removed = [], locked: lk = null, correct = null, enabled = true }) {
    return `<div class="opts">${q.opts.map((o, i) => {
      if (removed.includes(i)) return `<div class="opt gone"></div>`;
      let cls = '';
      if (correct != null) cls = i === correct ? 'ok' : 'no';
      else if (lk != null) cls = i === lk ? 'locked' : 'no';
      else if (picked === i) cls = 'sel';
      return `<button class="opt ${cls}" ${enabled && lk == null && correct == null ? `onclick="__act('pick',${i})"` : ''}><span class="L">${L4[i]}</span>${esc(o)}</button>`;
    }).join('')}</div>`;
  }

  function snake(t) {
    const g = S.snake;
    if (g.q && pickedQ !== g.q.id) { picked = null; }
    const tt = S.teams[g.turn];
    if (g.step === 'roll') {
      if (g.turn === me) return `<div class="msg rise"><h2>Your turn, ${esc(t.name)}</h2><p>Roll the dice for your team.</p></div><button class="roll" onclick="__act('roll')">Roll the dice</button>`;
      return `<div class="msg rise"><h2>${esc(tt.name)} is rolling</h2><p>Get ready. Every team answers each question.</p></div>`;
    }
    if (g.step === 'rolling') return `<div class="msg"><h2>Rolling…</h2></div>`;
    if (g.step === 'landed') return `<div class="msg rise"><h2>${esc(tt.name)} landed on tile ${g.tile.idx}</h2><p>${tileLabel[g.tile.type]}. Question coming up.</p></div>`;
    if (g.step === 'question') {
      if (!g.who.includes(me)) return `<div class="msg rise"><h2>Showdown!</h2><p>Only ${g.who.map((i) => esc(S.teams[i].name)).join(' and ')} answer this one.</p></div>`;
      const lk = locked[g.q.id] ?? null;
      return `<div style="display:flex;gap:18px;align-items:center">${ringHtml(g.startAt, g.endsAt)}<div class="q">${esc(g.q.text)}</div></div>${g.q.media ? `<img class="qimg" src="/media/${esc(g.q.media)}" alt="">` : ''}${optsHtml(g.q, { locked: lk })}${lk == null ? `<button class="btn gold big" ${picked == null ? 'disabled' : ''} onclick="__act('lock')">Lock answer${picked != null ? ' ' + L4[picked] : ''}</button>` : `<div class="msg" style="padding:10px"><p>Locked ${L4[lk]}. Waiting for the others…</p></div>`}`;
    }
    if (g.step === 'reveal') {
      const r = g.res.teams.find((x) => x.id === me);
      const ok = r && r.ok;
      return `<div class="msg rise"><h2 style="color:${ok ? 'var(--ok)' : 'var(--bad)'}">${r ? (ok ? 'Correct!' : r.pick == null ? 'No answer' : 'Not this time') : 'Round over'}${r && r.pts ? ' +' + r.pts : ''}</h2><p>Answer: ${L4[g.res.correct]}. ${esc(g.q.opts[g.res.correct])}</p></div>${g.res.fx.map((f) => `<div class="fx" style="font-size:20px">${esc(f)}</div>`).join('')}`;
    }
    return `<div class="msg"><h2>Snake &amp; Ladder is complete</h2></div>`;
  }

  function kbc(t) {
    const k = S.kbc, ht = S.teams[k.team], mine = k.team === me;
    if (k.step === 'end') return `<div class="msg"><h2>Hot seat is complete</h2><p>You won ${k.gained[me] ?? 0} points in your round.</p></div>`;
    const slot = k.order.indexOf(me) + 1;
    if (!mine) {
      const when = slot > k.idx ? `Your turn is number ${slot} of 6. Take your seats when ${esc(S.teams[k.order[slot - 2] ?? k.team].name)} finishes.` : 'Your round is done.';
      return `<div class="msg rise"><h2>${esc(ht.name)} is on the hot seat</h2><p>${when}</p></div>`;
    }
    if (k.step === 'intro') return `<div class="msg rise"><h2>You are on the hot seat!</h2><p>Five questions. Talk it over, pick together, then lock.</p></div>`;
    if (k.step === 'result') return `<div class="msg rise"><h2>${k.result.pot} points for ${esc(t.name)}</h2><p>${{ correct: 'A perfect run!', wrong: 'Better luck next time', timeout: 'Time ran out', quit: 'Wise choice, you kept your points' }[k.result.how]}</p></div>`;
    const q = k.q, lk = k.step !== 'question' ? k.locked : null;
    if (k.step === 'question' && pickedQ !== q.id) picked = null;
    const u = k.used[me];
    const life = (key, label) => `<button class="life ${u[key] || (k.poll && !k.poll.result) ? 'used' : ''}" onclick="__act('life','${key}')">${label}</button>`;
    const ladder = `<div class="ladder">${KBC_WORTH.map((w, i) => `<div class="lv ${i === 1 ? 'safe' : ''} ${i === k.qn ? 'cur' : ''}"><span>${i + 1}</span><span>${w}</span></div>`).join('')}</div>`;
    const pollTxt = k.poll ? (k.poll.result ? `<div class="fx">Poll result: ${k.poll.result.pct.map((p, i) => `${L4[i]} ${p}%`).join('  ')}</div>` : `<div class="fx">Voting is open on phones…</div>`) : '';
    const rev = k.step === 'reveal' ? k.correct : null;
    return `<div class="row2"><div style="display:flex;flex-direction:column;gap:14px">
      <div style="display:flex;gap:18px;align-items:center">${k.step === 'question' ? ringHtml(k.startAt, k.endsAt) : ''}<div class="q">${esc(q.text)}</div></div>
      ${q.media ? `<img class="qimg" src="/media/${esc(q.media)}" alt="">` : ''}
      ${optsHtml(q, { removed: k.removed, locked: lk, correct: rev, enabled: k.step === 'question' && !(k.poll && !k.poll.result) })}
      ${pollTxt}
      ${k.step === 'question' ? `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><button class="btn gold big" ${picked == null || (k.poll && !k.poll.result) ? 'disabled' : ''} onclick="__act('lock')">Final answer${picked != null ? ' ' + L4[picked] : ''}</button><div class="lifes">${life('fifty', '50:50')}${life('team', 'Ask the Team')}${life('sabha', 'Ask the Sabha')}</div><button class="btn alt" onclick="__act('quit')">Quit and keep ${k.pot}</button></div>` : ''}
      ${k.step === 'locked' ? `<div class="msg" style="padding:10px"><p>Locked ${L4[k.locked]}. Fingers crossed…</p></div>` : ''}
      ${k.step === 'reveal' ? `<div class="msg" style="padding:10px"><h2 style="color:${k.outcome === 'correct' ? 'var(--ok)' : 'var(--bad)'}">${{ correct: 'Correct!', wrong: 'Wrong answer', timeout: 'Time is up', quit: 'You quit' }[k.outcome]}</h2></div>` : ''}
    </div>${ladder}</div>`;
  }

  function final(t) {
    const r = rank(S.teams), pos = r.findIndex((x) => x.id === me) + 1;
    return `<div class="msg rise"><h2>${S.phase === 'final' ? `${esc(t.name)} finished #${pos}` : ''}</h2><p>${t.score} points. Thank you for playing.</p></div>`;
  }
}
