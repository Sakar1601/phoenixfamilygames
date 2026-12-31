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

  net.on('up', (m) => { if (m && m.t === 'hello') { hello = true; return; } engine.handle(m); });
  net.on('status', () => draw());
  await net.start('host');

  const sig = () => { const p = engine.pub; const g = engine.curGame(); return p.phase + '|' + (g ? g.step + '|' + (g.q ? g.q.id : '') + '|' + (g.idx ?? '') + (g.qn ?? '') + (g.poll ? JSON.stringify(g.poll.result) : '') : ''); };
  setInterval(() => {
    engine.tick();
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
    if (a === 'roll') cmd('roll');
    if (a === 'auto') cmd('auto', v);
    if (a === 'score') cmd('score', v);
    if (a === 'reset' && go('Reset EVERYTHING? Scores and players are lost.') && go('Really reset?')) { localStorage.removeItem(SAVE); cmd('reset'); }
    if (a === 'turns') turns = Math.max(3, Math.min(24, parseInt(v, 10) || 12));
    if (a === 'screen') window.open('/#/screen', 'phx_screen', 'popup,width=1280,height=720');
    if (a === 'dl') { const b = new Blob([JSON.stringify(engine.serialize(), null, 1)], { type: 'application/json' }); const l = document.createElement('a'); l.href = URL.createObjectURL(b); l.download = 'phx-state.json'; l.click(); }
  };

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
      ${g ? `<div class="card"><div class="tag">Now playing</div><div>${stepInfo}</div>${ans}<div class="btns"><button class="btn" onclick="__h('next')">Next / skip step</button>${p.phase === 'snake' && g.step === 'roll' ? '<button class="btn alt" onclick="__h(\'roll\')">Roll for the team</button>' : ''}<label class="chip" style="cursor:pointer"><input type="checkbox" ${p.auto ? 'checked' : ''} onchange="__h('auto',this.checked)"> Auto-advance after reveals</label></div></div>` : ''}
      <div class="card"><div class="tag">Teams</div><table><tr><th>Team</th><th>Players</th><th>Laptop</th><th>Score</th><th>Snake</th><th>Hot seat</th><th>R1</th><th>R2</th><th>Adjust</th></tr>${p.teams.map((t) => `<tr><td><span class="dot" ${cs(t)}></span> <b>${esc(t.name)}</b></td><td>${t.n}</td><td><span class="dot ${t.on ? 'on' : ''}"></span> ${t.on ? 'online' : 'offline'}</td><td><b>${t.score}</b></td><td>${t.parts.snake}</td><td>${t.parts.kbc}</td><td>${t.parts.b1}</td><td>${t.parts.b2}</td><td class="ad">${[-50, -10, 10, 50].map((d) => `<button onclick="__h('score',{team:${t.id},delta:${d}})">${d > 0 ? '+' : ''}${d}</button>`).join(' ')}</td></tr>`).join('')}</table></div>
      <div class="grid2"><div class="card"><div class="tag">Links</div><div>Phones: <b>${esc(location.origin)}/</b></div><div>Team laptops: <b>${esc(location.origin)}/#/team</b></div><div>Projector: <b>${esc(location.origin)}/#/screen</b></div></div>
      <div class="card"><div class="tag">Danger zone</div><div class="btns"><button class="btn alt" style="color:var(--bad)" onclick="__h('reset')">Reset everything</button></div><div class="soft" style="font-size:13px">Keep only one host window open. Refreshing it is safe: the game resumes where it was.</div></div></div>
    </div>`;
    render('host', html);
  }
  draw();
}
