// A guest's phone in the bonus round: scan, choose a team, tap an answer, submit.
import { Link } from './link.js';
import { TEAMS } from './show.js';
import { emblem } from './kbk.js';
import * as fx from './fx.js';
import { leftOf } from './hotseat.js';
import { esc, L, clocks } from './util.js';
import { lockup } from './guess-ui.js';

const keep = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };

export function mount(root) {
  document.body.className = 'phone';
  const link = new Link('phone'), pid = keep('phx_pid') || Math.random().toString(36).slice(2, 12);
  keep('phx_pid', pid);
  const saved = keep('phx_team'); let team = saved != null && TEAMS[saved] ? +saved : -1, S = null, pick = null, qid = null, pend = null;
  const hello = () => { if (team >= 0) link.up({ t: 'player', pid, team }); };
  link.onmsg = (m) => { if (m.s) { S = m.s; draw(); } };
  link.onstatus = (on) => { if (on) hello(); draw(); };
  link.start().then(() => { hello(); draw(); }); setInterval(() => { hello(); draw(); }, 2500);
  clocks(() => S, () => link.now());
  // sent again every second until the console shows it arrived
  setInterval(() => { const b = S && S.game && S.game.bonus; if (pend && pend.link) { const g = S && S.game; if (!g || g.step !== 'live' || !g.q || g.q.id !== pend.qid || g.got[pid] != null) pend = null; else link.up(pend); return; } if (!pend || !b || S.game.step !== 'blive' || b.q.id !== pend.qid || b.got[pid] != null) pend = null; else link.up(pend); }, 1000);
  const awake = () => { try { if (!document.hidden) { navigator.wakeLock?.request('screen').catch(() => {}); hello(); } } catch { /* only on https */ } }; document.addEventListener('visibilitychange', awake);

  root.addEventListener('change', (e) => { if (e.target.id === 'team') { const btn = root.querySelector('.big'); btn.disabled = e.target.value === ''; btn.textContent = btn.disabled ? 'Choose a team to join' : `Join ${TEAMS[e.target.value].name}`; } });
  root.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]'); if (!a || a.disabled) return; awake();
    if (a.dataset.a === 'join') { team = +root.querySelector('#team').value; keep('phx_team', team); hello(); }
    if (a.dataset.a === 'change') { team = -1; keep('phx_team', ''); }
    if (a.dataset.a === 'pick') pick = +a.dataset.i;
    if (a.dataset.a === 'send' && pick != null) { const lk = S.game.id === 'link'; pend = { t: 'ans', pid, team, qid: lk ? S.game.q.id : S.game.bonus.q.id, c: pick, at: link.now(), link: lk }; link.up(pend); }
    draw();
  });

  let last = '';
  const put = (key, h) => { if (key !== last) { if (key.startsWith('res') && h.includes('Correct!')) setTimeout(() => fx.cannons(), 150); last = key; root.innerHTML = `<main class="kphone" style="--t:${team >= 0 ? TEAMS[team].color : '#F5C451'}">${h}</main>`; scrollTo(0, 0); } };
  const isGuess = () => S?.game?.id === 'guess', isLink = () => S?.game?.id === 'link', mark = () => (isLink() ? '<p style="text-align:center;font-weight:800;font-size:26px">Guess the Link</p>' : isGuess() ? lockup() : emblem());
  const head = (b) => `<div class="hd"><b>${TEAMS[team].name}</b><span>${b ? (isGuess() ? `Question ${b.n} of ${S.game.total}` : 'Bonus ' + b.n) : ''}</span></div>`;
  const mid = (b, h) => `${head(b)}<div class="mid_">${h}</div>`;
  const change = '<button class="line" data-a="change">Change team</button>';
  // Guess the Link: one answer a puzzle, sent while the pictures are still opening
  function drawLink(g) {
    const q = g.q, top = `<div class="hd"><b>${TEAMS[team].name}</b><span>Puzzle ${g.qn + 1} of ${g.total}</span></div>`, page = (key, h) => put(key, `${top}<div class="mid_">${h}</div>`);
    if (q && q.id !== qid) { qid = q.id; pick = null; pend = null; }
    const got = q ? g.got[pid] : null;
    if (g.step === 'live' && got == null) {
      put('lk' + q.id, `${top}<div class="hd"><span class="worthnow"></span><span class="secs num" data-clock="main"></span></div><div class="answers">${q.opts.map((o, i) => `<button data-a="pick" data-i="${i}" aria-pressed="false"><b>${L[i]}</b>${esc(o)}</button>`).join('')}</div><button class="big" data-a="send" disabled></button>`);
      root.querySelector('.worthnow').textContent = `Answer now for ${g.values[g.shown - 1]} points`;
      root.querySelectorAll('.answers button').forEach((x) => x.setAttribute('aria-pressed', +x.dataset.i === pick));
      const btn = root.querySelector('.big'); btn.disabled = pick == null || !!pend; btn.textContent = pend ? 'Sending' : pick == null ? 'Tap an answer' : `Send answer ${L[pick]}`;
      return;
    }
    if (g.step === 'live') return page('lksent' + q.id, `<div class="kclock org">${pick != null ? L[pick] : '✓'}</div><h1>Answer sent</h1><p>Worth ${got} points if it is right.</p>`);
    if (g.step === 'closed') return page('lkclosed' + q.id, '<h1>Answers are closed</h1><p>Watch the big screen.</p>');
    if (g.step === 'reveal') { const me = g.res.who[pid]; return page('res' + q.id, me && me.ok ? `<h1 style="color:var(--kok)">Correct!</h1><div class="pct">${me.value}</div><p>This counts towards ${TEAMS[team].name}.</p>` : `<h1 style="color:var(--kno)">${me && me.sent ? 'Not this time' : 'No answer sent'}</h1><p>The answer was ${L[g.res.correct]}. ${esc(q.opts[g.res.correct])}.</p>`); }
    page('lkin' + g.step + g.qn, `${mark()}<h1>You’re in</h1><p>Look at the big screen. The answers will appear here.</p>${change}`);
  }

  function draw() {
    const g = S && S.game, b = g && g.bonus, playing = TEAMS.filter((t) => !S || S.teams[t.id].playing);
    if (team >= 0 && !playing.some((t) => t.id === team)) team = -1;
    document.body.classList.toggle('gg', isGuess() || isLink());
    // an emptied choice must stay empty after a reload
    if (team < 0) return put('pick' + isGuess() + isLink() + playing.map((t) => t.id).join(''), `${mark()}<h1>${isGuess() || isLink() ? 'Join the game' : 'Join the bonus round'}</h1><p style="text-align:center">Everyone plays. No names needed.</p><label for="team">Which team are you in?</label><select id="team"><option value="">Choose your team</option>${playing.map((t) => `<option value="${t.id}">${t.name}</option>`).join('')}</select><button class="big" data-a="join" disabled>Choose a team to join</button>`);
    if (!S || !link.online) return put('wait', mid(null, `${mark()}<h1>Connecting</h1><p>Stay on the same Wi-Fi as the big screen.</p>`));
    if (g && g.id === 'link') return drawLink(g);
    if (b && b.q && b.q.id !== qid) { qid = b.q.id; pick = null; }
    const got = b && b.got[pid];
    if (g && g.step === 'blive' && got == null) {
      put('q' + b.q.id, `${head(b)}<div class="hd"><span>${isGuess() && S.game.kind === 'kirtan' ? 'Listen to the kirtan' : isGuess() && S.game.media ? 'Picture is on the big screen' : 'Question is on the big screen'}</span><span class="secs num" data-clock="bonus"></span></div><div class="timebar"><i data-clock="bonus" data-bar></i></div><div class="answers">${b.q.opts.map((o, i) => `<button data-a="pick" data-i="${i}" aria-pressed="false"><b>${L[i]}</b>${esc(o)}</button>`).join('')}</div><button class="big" data-a="send" disabled></button>`);
      root.querySelectorAll('.answers button').forEach((x) => x.setAttribute('aria-pressed', +x.dataset.i === pick));
      const btn = root.querySelector('.big'), out = leftOf(b.clock, link.now()) <= 0; btn.disabled = pick == null || !!pend || out; btn.textContent = pend ? 'Sending' : pick == null ? 'Tap an answer' : `${isGuess() ? 'Send answer' : 'Submit'} ${L[pick]}`;
      return;
    }
    if (g && g.step === 'blive') return put('sent' + b.q.id, mid(b, `<div class="kclock org">${pick != null ? L[pick] : '✓'}</div><h1>Answer sent</h1><p>In ${(got / 1000).toFixed(1)} seconds. You cannot change it now.</p>`));
    if (g && g.step === 'bclosed') return put('closed' + got, mid(b, got != null ? `<div class="kclock org">${pick != null ? L[pick] : '✓'}</div><h1>Answers are closed</h1><p>Watch the big screen.</p>` : `<div class="kclock no">0</div><h1>Time’s up</h1><p>No answer was sent. Be ready for the next one.</p>`));
    const me = b && b.res && b.res.who[pid];
    if (me && ['bresult', 'scores', 'final'].includes(g.step)) return put('res' + b.q.id, mid(b, me.sent ? `<h1 style="color:var(--${me.ok ? 'kok' : 'kno'})">${me.ok ? 'Correct!' : 'Not this time'}</h1><div class="pct">${me.pct}%</div><p>${me.ok ? `You answered in ${((got || 0) / 1000).toFixed(1)} seconds.<br>This counts towards ${TEAMS[team].name}.` : `The answer was ${L[b.res.correct]}. ${esc(b.q.opts[b.res.correct])}.`}</p>` : `<div class="kclock no">0</div><h1>Time’s up</h1><p>The answer was ${L[b.res.correct]}. ${esc(b.q.opts[b.res.correct])}.</p>`));
    put('in' + (g ? g.id + (g.step === 'bjoin') : 'x'), mid(b, `${mark()}<h1>You’re in</h1><p>${g && g.step === 'bjoin' ? 'The question starts soon. Keep this page open.' : isGuess() ? 'Look at the big screen. The answers will appear here.' : 'Watch the big screen. Your phone is used in the bonus rounds.'}</p>${change}`));
  }
  draw();
}
