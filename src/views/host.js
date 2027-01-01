import { Net, ROOM, LOCAL } from '../net.js';
import { Engine, TEAMS } from '../engine.js';
import { esc, cs, makeRenderer, L4 } from '../ui.js';

const PIN = import.meta.env.VITE_HOST_PIN || '3112';
const SAVE = 'phx_host_state_' + ROOM;

export async function mountHost(root) {
  const render = makeRenderer(root);
  if (localStorage.phx_host_ok !== PIN) {
    root.innerHTML = `<div class="gate"><form onsubmit="event.preventDefault();if(this.p.value==='${PIN}'){localStorage.phx_host_ok='${PIN}';location.reload()}else{this.p.value='';this.p.placeholder='wrong'}"><h2 class="disp" style="text-align:center">Host console</h2><input name="p" type="password" inputmode="numeric" placeholder="PIN" autofocus><button class="btn big">Open</button></form></div>`;
    return;
  }
  root.innerHTML = '<div class="gate"><div class="disp">Loading questions…</div></div>';
  const bank = (await import('../data/questions.json')).default;
  // drop photo questions whose image file has not been uploaded
  const ok = await Promise.all(bank.questions.map(async (q) => {
    if (q.type !== 'photo') return true;
    try { const r = await fetch('/media/' + q.media, { method: 'HEAD' }); return r.ok && (r.headers.get('content-type') || '').startsWith('image'); } catch (e) { return false; }
  }));
  const usable = { questions: bank.questions.filter((_, i) => ok[i]) };
  const skipped = bank.questions.length - usable.questions.length;
  let saved = null;
  try { saved = JSON.parse(localStorage[SAVE] || 'null'); } catch (e) { /* ignore */ }
  const engine = new Engine({ bank: usable, saved });
  const epoch = Date.now();
  const net = new Net();
  let turns = 12, lastDown = 0, lastSig = '', lastCtl = '', lastCtlAt = 0, lastBeat = 0, lastSave = 0, hello = false;
  window.__eng = engine;
  const log = [];
  const stamp = () => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' });
  const addLog = (t) => { log.unshift(stamp() + '  ' + t); if (log.length > 60) log.pop(); };
  let lastLogSig = '';
  const logTick = () => {
    const p = engine.pub, g = engine.curGame();
    const k = p.phase + '|' + (g ? g.step + '|' + (g.q ? g.q.id : '') + '|' + (g.idx ?? '') + (g.qn ?? '') + (g.n ?? '') + (g.round ?? '') : '');
    if (k === lastLogSig) return; lastLogSig = k;
    if (!g) { addLog(p.phase === 'final' ? 'Final results shown' : 'Lobby'); return; }
    const tn = (i) => (p.teams[i] || {}).name;
    if (p.phase === 'snake') {
      if (g.step === 'roll') addLog(`Snake & Ladder round ${g.round + 1}: ${tn(g.turn)} to roll`);
      else if (g.step === 'landed') addLog(`${tn(g.turn)} rolled ${g.die}, tile ${g.tile.idx} (${g.tile.type})`);
      else if (g.step === 'question') addLog(`Question: ${g.q.text}`);
      else if (g.step === 'reveal' && g.res) addLog('Answer: ' + g.q.opts[g.res.correct] + '. Correct: ' + (g.res.teams.filter((r) => r.ok).map((r) => tn(r.id)).join(', ') || 'nobody'));
      else if (g.step === 'end') addLog('Snake & Ladder finished');
    } else if (p.phase === 'kbc') {
      if (g.step === 'intro') addLog(`Hot seat ${g.idx + 1}/6: ${tn(g.team)}`);
      else if (g.step === 'question') addLog(`${tn(g.team)} Q${g.qn + 1}: ${g.q.text}`);
      else if (g.step === 'result') addLog(`${tn(g.team)} finished with ${g.result.pot} (${g.result.how})`);
      else if (g.step === 'end') addLog('Hot seat finished');
    } else if (p.phase === 'bonus') addLog(`Rapid fire ${g.n}: ${g.step}`);
  };

  net.on('up', (m) => { if (m && m.t === 'hello') { hello = true; return; } engine.handle(m); });
  net.on('status', () => draw());
  await net.start('host');

  const sig = () => { const p = engine.pub; const g = engine.curGame(); return p.phase + '|' + (g ? g.step + '|' + (g.q ? g.q.id : '') + '|' + (g.idx ?? '') + (g.qn ?? '') + (g.poll ? JSON.stringify(g.poll.result) : '') : ''); };
  setInterval(() => {
    engine.tick(); logTick();
    const now = Date.now();
    const s = sig();
    const urgent = s !== lastSig;
    if ((engine.dirty && now - lastDown > 700) || (urgent && now - lastDown > 120) || hello && now - lastDown > 1500) {
      engine.recount();
      net.pubState({ ...engine.pub, epoch });
      lastDown = now; lastSig = s; engine.dirty = false; hello = false; lastBeat = now;
      if (now - lastSave > 1500) { lastSave = now; try { localStorage[SAVE] = JSON.stringify(engine.serialize()); } catch (e) { /* ignore */ } }
    } else if (now - lastBeat > 6000) { net.pubState({ ping: true, v: engine.pub.v, epoch }); lastBeat = now; }
    const c = JSON.stringify(engine.ctl());
    if (c !== lastCtl && now - lastCtlAt > 250) { net.pubCtl(JSON.parse(c)); lastCtl = c; lastCtlAt = now; }
    draw();
  }, 200);

  const cmd = (n, a) => { engine.cmd(n, a); draw(true); };
  window.__h = (a, v) => {
    const go = (msg) => !msg || confirm(msg);
    if (a === 'lobby' && go('Back to the lobby?')) cmd('lobby');
    if (a === 'snake' && go('Start Snake & Ladder?')) cmd('startSnake', turns);
    if (a === 'kbc' && go('Start the hot seat round?')) cmd('startKbc');
    if (a === 'b1' && go('Start Rapid Fire 1 (60 s)?')) cmd('startBonus', 1);
    if (a === 'b2' && go('Start Rapid Fire 2 (30 s)?')) cmd('startBonus', 2);
    if (a === 'final' && go('Show the final results?')) cmd('final');
    if (a === 'next') cmd('next');
    if (a === 'swap' && go('Replace the current question with a new one? The timer restarts.')) cmd('swapQ');
    if (a === 'copy') { navigator.clipboard && navigator.clipboard.writeText(v); }
    if (a === 'roll') cmd('roll');
    if (a === 'auto') cmd('auto', v);
    if (a === 'score') cmd('score', v);
    if (a === 'reset' && go('Reset EVERYTHING? Scores and players are lost.') && go('Really reset?')) { localStorage.removeItem(SAVE); cmd('reset'); }
    if (a === 'turns') turns = Math.max(3, Math.min(24, parseInt(v, 10) || 12));
    if (a === 'screen') window.open('/#/classic/screen', 'phx_screen', 'popup,width=1280,height=720');
    if (a === 'dl') { const b = new Blob([JSON.stringify(engine.serialize(), null, 1)], { type: 'application/json' }); const l = document.createElement('a'); l.href = URL.createObjectURL(b); l.download = 'phx-state.json'; l.click(); }
  };

  function answersTable(p, g) {
    if (!['question', 'locked', 'reveal'].includes(g.step) || !g.q) return '';
    const H = engine.H;
    const teams = p.phase === 'snake' ? g.who : p.phase === 'kbc' ? [g.team] : [];
    if (!teams.length) return '';
    const cell = (t) => { const a = H.ans[t]; const sel = H.sel[t]; const ok = a && a.c === H.correct;
      return `<tr><td><span class="dot" ${cs(p.teams[t])}></span> ${esc(p.teams[t].name)}</td><td>${a ? '<b>locked ' + L4[a.c] + '</b>' : sel != null ? 'thinking: ' + L4[sel] : '<span class="soft">no answer yet</span>'}</td><td>${a ? (ok ? '<span style="color:var(--ok)">correct</span>' : '<span style="color:var(--bad)">wrong</span>') + ' · ' + (a.t / 1000).toFixed(1) + 's' : ''}</td></tr>`; };
    return `<table style="margin-top:10px"><tr><th>Team</th><th>Choice</th><th>Result</th></tr>${teams.map(cell).join('')}</table>`;
  }
  function upHtml() {
    const u = engine.upcoming(), p = engine.pub;
    let h = '';
    if (u.snake) h += `<div><b>Snake & Ladder</b>: ${u.snake.roundsLeft} round(s) left. Next to roll: ${u.snake.nextTeams.map(esc).join(', ')}</div>`;
    if (u.kbc) h += `<div style="margin-top:8px"><b>Hot seat order</b></div>` + u.kbc.map((x) => `<details ${x.state === 'next' && u.kbc.find((y) => y.state === 'next') === x ? 'open' : ''}><summary>${x.state === 'done' ? '✓ ' : x.state === 'now' ? 'NOW · ' : ''}${esc(x.team)}</summary><ol style="margin:4px 0 8px 18px;padding:0;font-size:13px">${x.qs.map((q) => `<li>${esc(q.text)} <span class="soft">(answer: ${esc(String(q.answer))})</span></li>`).join('')}</ol></details>`).join('');
    if (p.phase === 'lobby' || p.phase === 'final') h += '<div class="soft" style="margin-top:8px">Planned order: Snake & Ladder, Hot seat, Rapid fire 1, Rapid fire 2, Final.</div>';
    return h || '<span class="soft">Start a game to see what is next.</span>';
  }
  function draw(force) {
    const p = engine.pub, g = engine.curGame(), H = engine.H;
    const live = p.phase === 'snake' ? 'Snake & Ladder' : p.phase === 'kbc' ? 'Hot seat' : p.phase === 'bonus' ? 'Rapid fire ' + p.bonus.n : p.phase === 'final' ? 'Final' : 'Lobby';
    const ans = g && (g.step === 'question' || g.step === 'locked' || g.step === 'reveal') && g.q ? `<div class="fx" style="background:#E6F6EE;border-color:#9ED9BB;color:#14573a">Correct answer: <b>${L4[H.correct]}</b> · ${esc(g.q.opts[H.correct] ?? '')}<br><span style="font-weight:400">${esc(g.q.text)}</span></div>` : '';
    const stepInfo = g ? `${p.phase === 'snake' ? `Round ${g.round + 1}/${g.total} · turn ${esc(p.teams[g.turn].name)}` : p.phase === 'kbc' ? `Hot seat ${g.idx + 1}/6 · ${esc(p.teams[g.team].name)} · Q${g.qn + 1}` : `Bonus ${g.n}`} · step <b>${g.step}</b>` : '';
    const html = `<div class="host">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px"><div><div class="tag">Host console · room ${esc(ROOM)}${LOCAL ? ' · LOCAL TEST MODE' : ''}</div><h2>${live}</h2></div><div class="btns"><span class="chip"><span class="dot ${net.status === 'online' ? 'on' : ''}"></span>${net.status}</span>${skipped ? `<span class="chip">${skipped} photo questions skipped (no image yet)</span>` : ''}<button class="btn alt" onclick="__h('screen')">Open projector screen</button><button class="btn alt" onclick="__h('dl')">Save backup</button></div></div>
      <div class="card"><div class="tag">Phase</div><div class="btns">
        <button class="btn alt" onclick="__h('lobby')">Lobby</button>
        <span style="display:inline-flex;gap:6px;align-items:center"><button class="btn" onclick="__h('snake')">Start Snake &amp; Ladder</button><input type="number" value="${turns}" min="3" max="24" style="width:60px;padding:8px;border-radius:10px;border:1px solid var(--line)" onchange="__h('turns',this.value)" title="rounds"><span class="soft" style="font-size:13px">rounds</span></span>
        <button class="btn" onclick="__h('kbc')">Start Hot Seat</button><button class="btn" onclick="__h('b1')">Rapid Fire 1 (60s)</button><button class="btn" onclick="__h('b2')">Rapid Fire 2 (30s)</button><button class="btn gold" onclick="__h('final')">Final results</button></div></div>
      ${g ? `<div class="card"><div class="tag">Now playing</div><div>${stepInfo}</div>${ans}${answersTable(p, g)}<div class="btns"><button class="btn" onclick="__h('next')">Next / skip step</button>${p.phase === 'snake' && g.step === 'question' ? '<button class="btn alt" onclick="__h(\'swap\')">Swap this question</button>' : ''}${p.phase === 'snake' && g.step === 'roll' ? '<button class="btn alt" onclick="__h(\'roll\')">Roll for the team</button>' : ''}<label class="chip" style="cursor:pointer"><input type="checkbox" ${p.auto ? 'checked' : ''} onchange="__h('auto',this.checked)"> Auto-advance after reveals</label></div></div>` : ''}
      <div class="grid2"><div class="card"><div class="tag">Coming up</div>${upHtml()}</div><div class="card"><div class="tag">Event log</div><div class="log">${log.map((l) => `<div>${esc(l)}</div>`).join('') || '<span class="soft">Nothing yet</span>'}</div></div></div>
      <div class="card"><div class="tag">Teams</div><table><tr><th>Team</th><th>Players</th><th>Laptop</th><th>Score</th><th>Snake</th><th>Hot seat</th><th>R1</th><th>R2</th><th>Adjust</th></tr>${p.teams.map((t) => `<tr><td><span class="dot" ${cs(t)}></span> <b>${esc(t.name)}</b></td><td>${t.n}</td><td><span class="dot ${t.on ? 'on' : ''}"></span> ${t.on ? 'online' : 'offline'}</td><td><b>${t.score}</b></td><td>${t.parts.snake}</td><td>${t.parts.kbc}</td><td>${t.parts.b1}</td><td>${t.parts.b2}</td><td class="ad">${[-50, -10, 10, 50].map((d) => `<button onclick="__h('score',{team:${t.id},delta:${d}})">${d > 0 ? '+' : ''}${d}</button>`).join(' ')}</td></tr>`).join('')}</table></div>
      <div class="card"><div class="tag">Links to open</div><table><tr><th>Device</th><th>URL</th><th></th></tr>
        <tr><td><b>Projector</b></td><td>${esc(location.origin)}/#/classic/screen</td><td><button class="mini" onclick="__h('copy','${esc(location.origin)}/#/classic/screen')">Copy</button></td></tr>
        ${p.teams.map((t) => { const u = location.origin + '/#/classic/team/' + t.name.toLowerCase(); return `<tr><td><span class="dot" ${cs(t)}></span> <b>${esc(t.name)} laptop</b></td><td>${esc(u)}</td><td><button class="mini" onclick="__h('copy','${esc(u)}')">Copy</button></td></tr>`; }).join('')}
        <tr><td><b>Phones (QR)</b></td><td>${esc(location.origin)}/#/classic/play</td><td><button class="mini" onclick="__h('copy','${esc(location.origin)}/#/classic/play')">Copy</button></td></tr></table></div>
      <div class="grid2"><div class="card"><div class="tag">Danger zone</div><div class="btns"><button class="btn alt" style="color:var(--bad)" onclick="__h('reset')">Reset everything</button></div><div class="soft" style="font-size:13px">Keep only one host window open. Refreshing it is safe: the game resumes where it was.</div></div></div>
    </div>`;
    render('host', html);
  }
  draw();
}
