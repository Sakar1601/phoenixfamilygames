import { Link } from './link.js';
import { Show, TEAMS } from './show.js';
import { buildBank } from './bank.js';
import { esc, clocks, icon, fmt, L, mmss } from './util.js';
import { optClass, winLine } from './parts.js';
import { GAMES } from './games.js';
import { Tunes } from './tunes.js';
import { Sound, CUES } from './sound.js';
import { Clip } from './clip.js';
import { joinUrl } from './kbk.js';
import { BONUS_STEPS } from './hotseat.js';
import { Content } from './content.js';
import { contentPage, guessFlow, guessAir, guessMedia } from './host-guess.js';
import { ROUND } from './guess.js';
import { yatraSub, yatraFlow, yatraAir } from './host-yatra.js';
import yatraBank from '../data/yatra.json';
import { MORE_BY } from './more/ids.js';
import { moreAir, moreFlow, moreStatus, feudPage, feudClick } from './more/host.js';

const PIN = import.meta.env.VITE_HOST_PIN || '3112';
const SAVE = 'phx_show_v3';

export async function mount(root) {
  document.body.className = 'desk';
  if (sessionStorage.phx_show_pin !== PIN) {
    root.innerHTML = '<div class="gate"><h1>Gamemaster</h1><form><input name="p" type="password" inputmode="numeric" placeholder="PIN" aria-label="PIN" autocomplete="off" autofocus><button class="prime">Open the console</button></form><p class="msg" role="status"></p></div>';
    root.querySelector('form').onsubmit = (e) => { e.preventDefault(); if (e.target.p.value === PIN) { sessionStorage.phx_show_pin = PIN; mount(root); } else { e.target.p.value = ''; root.querySelector('.msg').textContent = 'That PIN is not right. Try again.'; } };
    return;
  }
  const [a, b] = await Promise.all([import('../data/questions.json'), import('../data/hotseat-extra.json')]);
  const bank = buildBank(a.default, b.default), id = Math.random().toString(36).slice(2), link = new Link('host');
  let show = null, active = false, found = null;

  link.onmsg = (m) => {
    if (m.t === 'host?' && active) link.up({ t: 'host!', to: m.id, state: show.serialize() });
    else if (m.t === 'host!' && m.to === id && !active) found = m.state;
    else if (m.t === 'take' && m.id !== id && active) { active = false; root.innerHTML = '<div class="gate"><h1>Another window is running the show</h1><p>This console has stopped so the two do not clash. You can close it.</p><button class="btn" onclick="location.reload()">Reopen here</button></div>'; }
    else if (active) { show.handle(m); media.heard(m); flush(); }
  };
  await link.start();
  link.up({ t: 'host?', id });
  await new Promise((r) => setTimeout(r, 700));
  if (found) {
    root.innerHTML = '<div class="gate"><h1>The show is already running</h1><p>Another console window is in control. Take over and this window continues from exactly where it is.</p><button class="prime">Take over here</button></div>';
    await new Promise((r) => { root.querySelector('button').onclick = r; });
    found = null; link.up({ t: 'host?', id }); await new Promise((r) => setTimeout(r, 500));
    link.up({ t: 'take', id }); 
  }
  let saved = found; if (!saved) try { saved = JSON.parse(localStorage[SAVE] || 'null'); } catch { /* start fresh */ }
  try { show = new Show({ bank, saved }); } catch (e) { console.error('saved game could not be read', e); show = new Show({ bank }); }
  active = true;

  const opt = { rounds: 6, secs: 120, bsecs: 30, per: 5, gsecs: 20, yturns: 6, ysecs: 45, puzzles: 5, gap: 8, fq: 6, fsecs: 30, look: 30, write: 60, game: ['guess', 'yatra'].includes(localStorage.phx_next) || MORE_BY[localStorage.phx_next] ? localStorage.phx_next : 'hotseat' };
  const moreOpts = (id) => ({ id, ...(id === 'feud' ? { count: opt.fq, secs: opt.fsecs } : id === 'memory' ? { look: opt.look, write: opt.write } : { count: opt.puzzles, gap: opt.gap }) });
  const content = new Content(); let tab = 'kirtan';
  const pick = (id) => { opt.game = id; try { localStorage.phx_next = id; } catch { /* private window */ } };
  const title = () => GAMES.find((x) => x.id === opt.game).name; let armed = null, armT = 0, lastPrime = 0, lastPub = 0, copied = '', fixing = null;
  let view = 't';
  const NAV = [['t', 'Tonight', icon.home], ['m', 'Teams', icon.team], ['s', 'Screens', icon.screen], ['c', 'Game content', icon.team], ['a', 'Sound', icon.music], ['g', 'Settings', icon.gear]];
  const vw = (k, h) => `<section class="vw v-${k}" ${k === 't' ? '' : 'data-off'}>${h}</section>`, ph = (t, d) => `<div class="pagehead"><div><h1>${t}</h1><p>${d}</p></div></div>`;
  root.innerHTML = `<aside class="rail"><div class="brand"><i>PF</i><span>Phoenix<br>Family Games</span></div><nav aria-label="Console">${NAV.map(([k, l, i]) => `<button data-v_="${k}" ${k === 't' ? 'aria-current="page"' : ''}>${i}${l}</button>`).join('')}</nav><div class="player"><button data-m="on"></button><span><b></b><span></span></span></div></aside>
    <main class="stagew"><div class="views">
      ${vw('t', '<div class="pagehead t-head"></div><div class="tonight"></div>')}
      ${vw('m', ph('Teams', 'Who is playing, and fixing scores.') + '<div class="card teams-w"></div>')}
      ${vw('s', ph('Screens', 'Connect the projector and the team devices.') + '<div class="screens-w" style="display:grid;gap:16px"></div>')}
      ${vw('c', ph('Game content', 'Questions, pictures and clips, and the Top 5 survey answers.') + '<div class="content-w"></div>')}
      ${vw('a', ph('Sound', 'Your background music plays between games. During a game the quiz music takes over.') + '<div class="card"><div class="seg" role="group" aria-label="Music source"><button data-src="baps">BAPS lofi<small>Needs internet</small></button><button data-src="built">Raga Yaman<small>Built in, works offline</small></button><button data-src="files">My files<small>Your own kirtan or dhun</small></button></div><label class="file" hidden><input type="file" accept="audio/*" multiple aria-label="Choose music files"></label><div class="yt" hidden></div><p class="mnote"></p><div class="row2" style="margin:0 0 10px"><button class="btn" data-m="mute"></button></div><label class="sl">Music<input type="range" data-r="music" min="0" max="1" step="0.05"></label><label class="sl">Effects<input type="range" data-r="fx" min="0" max="1" step="0.05"></label><p class="mnote">All sound plays from this computer. Connect it to the hall speakers.</p></div><div class="card cues-w"></div>')}
      ${vw('g', ph('Settings', 'Game length and resets.') + '<div class="card settings-w"></div>')}
    </div><aside class="side2"><section class="card"><h2>On the projector now</h2><div class="mon"><iframe src="${location.pathname}${location.search}#/screen?preview" title="Projector preview" tabindex="-1"></iframe></div></section><section class="card clip-w"><h2>Intro clip</h2><div class="clipbox"></div></section><section class="card mini-w"></section><section class="card run-w"></section><section class="card log-w"></section></aside></main><footer class="foot2"></footer>`;
  const go = (k) => { view = k; root.querySelectorAll('.vw').forEach((e) => e.toggleAttribute('data-off', !e.classList.contains('v-' + k))); root.querySelectorAll('[data-v_]').forEach((b) => (b.dataset.v_ === k ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'))); $('.stagew').scrollTop = 0; };
  const $ = (s) => root.querySelector(s), put = (s, h) => { const e = $(s); if (e && e._h !== h) { e._h = h; e.innerHTML = h; } };

  let mnote = ''; const setNote = (t) => { mnote = t; const e = $('.mnote'); if (e) e.textContent = t; };
  const tunes = new Tunes({ box: $('.yt'), note: setNote, fail: (why) => { cmd('audio', { src: 'built' }); setNote(why); } });
  $('.file input').onchange = (e) => { if (e.target.files.length) tunes.setFiles(e.target.files); };
  const sfx = new Sound();
  const media = guessMedia(link, sfx, content, () => show);
  sfx.clip = new Clip($('.clipbox'));
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { if (active) { tunes.kick(); sfx.unlock(); } });
  const fit = () => { const m = $('.mon'); if (m) m.style.setProperty('--s', m.clientWidth / 1280); }; addEventListener('resize', fit); fit();

  function flush(force) {
    if (!active) return;
    if (show.dirty || force || Date.now() - lastPub > 2000) {
      if (show.dirty) try { localStorage[SAVE] = JSON.stringify(show.serialize()); } catch { /* storage full or blocked */ }
      const changed = show.dirty; show.dirty = false; lastPub = Date.now(); link.down({ s: show.pub() });
      if (changed || force) sfx.update(JSON.parse(JSON.stringify(show.pub())), Date.now());
    }
    draw();
  }
  // A worker keeps time even when this tab is in the background
  const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),100)'])));
  w.onmessage = () => { if (active) { show.tick(); flush(); } };
  const cmd = (n, v) => { const last = show.game?.s.id; const ok = show.cmd(n, v); if (n === 'reset' && ok) pick(GAMES[0].id); if (n === 'endGame' && ok) { const i = GAMES.findIndex((x) => x.id === last); if (GAMES[i + 1]) pick(GAMES[i + 1].id); } flush(true); return ok; };
  const prime = (byKey) => {
    const p = show.game ? show.game.primary() : { cmd: 'start' }; if (p.disabled || (byKey && p.key === false) || Date.now() - lastPrime < 450) return;
    lastPrime = Date.now(); p.cmd === 'start' ? cmd('start', MORE_BY[opt.game] ? moreOpts(opt.game) : opt.game === 'guess' ? { id: 'guess', deck: content.deck(), per: opt.per, secs: opt.gsecs } : opt.game === 'yatra' ? { id: 'yatra', turns: opt.yturns, secs: opt.ysecs, extra: yatraBank.questions } : { id: 'hotseat', ...opt }) : cmd(p.cmd);
  };
  const drawCues = () => put('.cues-w', `<h2>Game sounds</h2><p class="mute">Ours are built in. You can use your own recording for any of them.</p>${CUES.map(([k, l]) => `<div class="line"><strong>${l}</strong><button class="btn" data-cue="${k}">Play</button><label class="btn filebtn">${sfx.files[k] ? 'Change file' : 'Use my file'}<input type="file" accept="audio/*" data-file="${k}" aria-label="File for ${l}"></label>${sfx.files[k] ? `<button class="btn" data-unfile="${k}">Use built in</button>` : ''}</div>`).join('')}<div class="row2"><button class="btn" data-cue="stop">Stop all</button></div>`);
  sfx.changed = () => { if ($('.cues-w')) { drawCues(); draw(); } };
  root.addEventListener('change', (e) => { const k = e.target.dataset.file; if (k && e.target.files[0]) sfx.setFile(k, e.target.files[0]); });
  const urls = () => { const h = ['localhost', '127.0.0.1'].includes(location.hostname) ? link.ips : []; return (h.length ? h.map((i) => `${location.protocol}//${i}${location.port ? ':' + location.port : ''}`) : [location.origin]).map((u) => u + location.pathname + location.search); };

  content.changed = () => { if (active) draw(); };
  content.load();
  let heard = null;
  root.addEventListener('change', (e) => {
    const d = e.target.dataset;
    if (d.media && e.target.files[0]) content.setFile(d.media, d.kind, e.target.files[0]).catch(() => alert('That file could not be read. Use a JPG or PNG picture, or an MP3.'));
    else if (d.q) content.edit(d.q, d.k, e.target.value);
  });
  root.addEventListener('click', (e) => {
    if (feudClick(e, () => { draw(); })) return;
    const tb = e.target.closest('[data-tab]'); if (tb) { tab = tb.dataset.tab; draw(); return; }
    const add = e.target.closest('[data-add]'); if (add) { content.add(add.dataset.add); return; }
    const un2 = e.target.closest('[data-unmedia]'); if (un2) { content.setFile(un2.dataset.unmedia, null, null); return; }
    const drop = e.target.closest('[data-drop]'); if (drop) { if (confirm('Delete this question and its file?')) content.remove(drop.dataset.drop); return; }
    const play = e.target.closest('[data-play]'); if (play) { heard?.pause(); if (heard?.dataset.id === play.dataset.play) { heard = null; return; } heard = new Audio(content.url(play.dataset.play)); heard.dataset.id = play.dataset.play; heard.play().catch(() => {}); return; }
    if (e.target.closest('[data-again]')) { sfx.replay(); return; }
    const pg = e.target.closest('[data-game]'); if (pg) { pick(pg.dataset.game); draw(); return; }
    const nv = e.target.closest('[data-v_]'); if (nv) { go(nv.dataset.v_); return; }
    const cue = e.target.closest('[data-cue]'), un = e.target.closest('[data-unfile]');
    if (cue) { sfx.unlock().then(() => (cue.dataset.cue === 'stop' ? sfx.stopAll() : (sfx.stopAll(), sfx.cue(cue.dataset.cue)))); return; }
    if (un) { sfx.setFile(un.dataset.unfile, null); return; }
    const src = e.target.closest('[data-src]'), mb = e.target.closest('[data-m]');
    if (src) { setNote(src.dataset.src === 'built' ? 'Tanpura, bansuri and soft tabla. Needs no internet.' : ''); cmd('audio', { src: src.dataset.src, on: true }); return; }
    if (mb) { cmd('audio', { [mb.dataset.m]: !show.s.audio[mb.dataset.m] }); return; }
    const t = e.target.closest('[data-c]'); if (!t || t.disabled) return; const c = t.dataset.c, v = t.dataset.v ? JSON.parse(t.dataset.v) : undefined;
    // steps that throw work away need a second press
    if (t.dataset.sure && armed !== c) { armed = c; clearTimeout(armT); armT = setTimeout(() => { armed = null; draw(); }, 3000); draw(); return; }
    armed = null;
    if (c === 'prime') { prime(); go('t'); }
    else if (c === 'open') window.open(`${location.pathname}${location.search}#/screen`, 'phx_projector', 'popup,width=1280,height=720');
    else if (c === 'copy') { navigator.clipboard?.writeText(v).then(() => { copied = v; draw(); setTimeout(() => { copied = ''; draw(); }, 1500); }); }
    else if (c === 'fix') { fixing = fixing === v ? null : v; draw(); }
    else if (c === 'opt') { opt[v.k] = Math.max(v.min, Math.min(v.max, opt[v.k] + v.d)); draw(); }
    else cmd(c, v);
  });
  root.addEventListener('input', (e) => { if (e.target.dataset.r) cmd('audio', { [e.target.dataset.r]: +e.target.value }); });
  addEventListener('keydown', (e) => {
    if (!active || e.target.matches('input:not([type=range])')) return;
    if (e.code === 'Space') { e.preventDefault(); document.activeElement?.blur(); if (!e.repeat && (show.game || view === 't')) prime(true); }
    else if (e.key === 'p' && !e.metaKey && !e.ctrlKey) cmd('pause');
    else if (e.key === 'z' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); cmd('undo'); }
  });
  addEventListener('keyup', (e) => { if (e.code === 'Space' && active) e.preventDefault(); });
  clocks(() => (show ? { game: show.game && show.game.s } : null), () => Date.now(), (sec, huddle, g) => sfx.heat(sec, huddle, g.step));

  const B = (c, text, { v, cls = '', dis = false, sure } = {}) => `<button class="btn ${cls} ${armed === c ? 'warn' : ''}" data-c="${c}" ${v !== undefined ? `data-v='${esc(JSON.stringify(v))}'` : ''} ${sure ? 'data-sure="1"' : ''} ${dis ? 'disabled' : ''}>${armed === c ? sure : text}</button>`;
  function draw() {
    if (!active) return; const s = show.s, g = show.game && show.game.s, mg = !!g && !!MORE_BY[g.id], bg = g?.id === 'guess' || mg, yt = g?.id === 'yatra', deck = g ? null : content.deck(), scr = !!show.screen && Date.now() - show.screen.at < 8000, playing = s.teams.filter((t) => t.playing), missing = playing.filter((t) => !t.on), a = s.audio;
    const flag = (ok, yes, no) => `<span class="pill2 ${ok ? 'yes' : ''}">${ok ? yes : no}</span>`, F = (c, x, v, cls = '') => `<button class="btn ${cls}" data-c="${c}" data-v='${esc(JSON.stringify(v))}'>${x}</button>`;
    put('.t-head', `<div><h1>${g ? esc(g.title) : 'Get the room ready'}</h1><p>${mg ? moreStatus(g) : g ? (g.step === 'intro' ? 'Introduction' : g.step === 'join' ? 'Players join' : g.step === 'final' ? 'Finished' : yt ? yatraSub(g) : bg ? `Round ${g.round + 1} of ${g.rounds.length}, ${ROUND[g.kind].name}` : `Round ${g.round + 1} of ${g.rounds}${g.cat ? ', ' + esc(g.cat.name) : ''}`) : 'Three steps, then start. No game is running.'}</p></div><div class="status">${flag(link.online, 'Online', 'Offline')}${flag(scr, 'Projector open', 'Projector closed')}${g ? B('endGame', 'End game', { sure: 'Press again to end' }) : ''}${B('reset', 'Reset for testing', { sure: 'Press again: clears scores' })}</div>`);
    put('.tonight', g ? `${mg ? moreFlow(g) : yt ? yatraFlow(g) : bg ? guessFlow(g) : flow(g)}<div class="card">${mg ? moreAir(s, show, B) : yt ? yatraAir(s, show, B) : bg ? guessAir(s, show, content, B) : BONUS_STEPS.includes(g.step) ? bonusAir(s, g) : air(s, g)}</div>${snd}` : setup(s, scr, playing, missing, deck));
    if (view === 'c' && !root.querySelector('.content-w textarea:focus')) put('.content-w', contentPage(content, tab) + '<h2 style="margin:28px 0 10px">Top 5 Answers</h2>' + feudPage());
    media.sync();
    put('.teams-w', s.teams.map((t) => { const lf = g?.life?.[t.id];
      return `<div class="trow ${t.playing ? '' : 'out'}" style="--t:${t.color}"><i class="swatch"></i><span class="n">${esc(t.name)}</span>${t.playing ? flag(t.on, t.on > 1 ? t.on + ' devices' : 'Connected', 'Not connected') : '<span class="pill2">Sitting out</span>'}<span class="acts2"><span class="s num">${fmt(t.score)}</span>${g ? '' : F('playing', t.playing ? 'Sit out' : 'Play', { team: t.id, on: !t.playing })}${F('fix', fixing === t.id ? 'Close' : 'Adjust', t.id)}</span>${fixing === t.id ? `<div class="fix">${F('score', 'Take 50', { team: t.id, delta: -50 })}${F('score', 'Give 50', { team: t.id, delta: 50 })}${lf ? F('giveLife', lf.fifty ? '50:50 ready' : 'Give 50:50 back', { team: t.id, kind: 'fifty' }) + F('giveLife', lf.team ? 'Ask team ready' : 'Give Ask team back', { team: t.id, kind: 'team' }) : ''}${t.on ? F('identify', 'Flash its screen', t.id) + (g ? '' : F('release', 'Choose team again', t.id)) : ''}</div>` : ''}</div>`; }).join(''));
    put('.screens-w', `<div class="card"><h2>Projector</h2><p class="mute">${scr ? 'Open. Click once on it for full screen.' : 'Open it, drag the window to the big screen, then click it once for full screen.'}</p><div class="row2">${B('open', scr ? 'Open again' : 'Open projector', { cls: scr ? '' : 'pri' })}</div></div>
      <div class="card"><h2>Team laptops and iPads</h2><p class="mute">${link.kind === 'tabs' ? 'Only tabs in this browser can connect right now. Start the local server or set up Supabase to use other devices.' : 'Open this address on each one, then tap the team.'}</p>${urls().map((u) => `<div class="row2"><code class="join">${esc(u)}#/team</code>${F('copy', copied === u + '#/team' ? 'Copied' : 'Copy', u + '#/team')}</div>`).join('')}</div><div class="card"><h2>Guests’ phones (bonus rounds)</h2><p class="mute">The projector shows a QR code for this. Phones must be on the same Wi-Fi.</p><div class="row2"><code class="join">${esc(joinUrl(link))}</code>${F('copy', copied === joinUrl(link) ? 'Copied' : 'Copy', joinUrl(link))}</div></div>`);
    drawCues();
    const step = (l, k, d, min, max, val) => `<div class="line"><strong>${l}</strong>${g ? '' : F('opt', '−', { k, d: -d, min, max })}<b class="num">${val}</b>${g ? '' : F('opt', '+', { k, d, min, max })}</div>`;
    put('.settings-w', step('Rounds', 'rounds', 1, 1, 6, opt.rounds) + step('Time to answer', 'secs', 15, 30, 180, mmss(opt.secs * 1000)) + step('Bonus question time', 'bsecs', 5, 10, 90, opt.bsecs + ' seconds') + step('Big Guess: questions in a round', 'per', 1, 1, 10, opt.per) + step('Big Guess: time for a question', 'gsecs', 5, 10, 60, opt.gsecs + ' seconds') + step('Yatra: turns for each team', 'yturns', 1, 1, 30, opt.yturns) + step('Yatra: time to answer', 'ysecs', 15, 15, 180, opt.ysecs + ' seconds') + step('Link and Category: puzzles', 'puzzles', 1, 1, 10, opt.puzzles) + step('Link and Category: seconds between clues', 'gap', 1, 4, 20, opt.gap + ' seconds') + step('Top 5: questions', 'fq', 1, 1, 8, opt.fq) + step('Top 5: time for a turn', 'fsecs', 5, 15, 90, opt.fsecs + ' seconds') + step('Memory: time to look', 'look', 5, 10, 90, opt.look + ' seconds') + step('Memory: time to write', 'write', 10, 20, 180, opt.write + ' seconds') + (g ? '<p class="note">Length can be changed once the game ends.</p>' : `<div class="row2">${B('reset', 'Reset all scores', { sure: 'Press again to reset' })}</div>`));
    put('.mini-w', g && !mg && (bg ? ['join', 'blive', 'bclosed'].includes(g.step) : BONUS_STEPS.includes(g.step)) ? `<h2>Players joined</h2>${playing.map((t) => `<div class="mini" style="--t:${t.color}"><i class="swatch"></i><b>${esc(t.name)}</b><span class="num">${s.joined[t.id] || 0}</span></div>`).join('')}` : `<h2>Teams</h2>${playing.map((t) => `<div class="mini ${g && t.id === g.team && ['ready', 'read', 'answer', 'locked', 'reveal', ...(yt ? ['roll', 'move', 'snake', 'ladder', 'gift', 'slid'] : [])].includes(g.step) ? 'cur' : ''}" style="--t:${t.color}"><i class="swatch"></i><b>${esc(t.name)}</b>${g || t.score ? `${t.on || (bg && !mg) || (!g && opt.game === 'guess') ? '' : '<span class="pill2">Offline</span>'}<span class="num">${fmt(t.score)}</span>` : flag(t.on, 'Connected', 'Waiting')}</div>`).join('')}`);
    put('.run-w', g && !bg && !yt ? `<h2>Results</h2><table class="run"><tr><th></th>${g.teams.map((t) => `<th><i style="--t:${TEAMS[t].color}" title="${TEAMS[t].name}">${TEAMS[t].name[0]}</i></th>`).join('')}</tr>${Array.from({ length: g.rounds }, (_, r) => { const cat = g.cats.find((c) => c.used === r); return `<tr><td>${r + 1} ${cat ? esc(cat.name) : ''}</td>${g.teams.map((t) => { const x = (g.grid[r] || {})[t]; return `<td><i class="${x || ''} ${r === g.round && t === g.team && ['ready', 'read', 'answer', 'locked', 'reveal'].includes(g.step) ? 'cur' : ''}">${x === 'ok' ? icon.tick : x ? icon.cross : ''}</i></td>`; }).join('')}</tr>`; }).join('')}</table>` : '');
    put('.log-w', show.log.length ? `<h2>What happened</h2><div class="log">${show.log.slice(0, 10).map((l) => `<div><time>${new Date(l.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>${esc(l.t)}</div>`).join('')}</div>` : '');
    $('.log-w').hidden = !g || !show.log.length; $('.run-w').hidden = !g || bg || yt; $('.clip-w').hidden = bg || yt || (!g && opt.game !== 'hotseat');
    const empty = !g && opt.game === 'guess' && !deck.length;
    const p = g ? show.game.primary() : { label: `Start ${title()}`, disabled: playing.length < 2 || empty };
    const note = g ? '' : playing.length < 2 ? 'At least two teams need to play.' : empty ? 'No questions are ready. Open Game content.' : opt.game === 'guess' ? 'Players join on their phones after you start.' : opt.game === 'memory' ? 'Hand out paper and pens before you start.' : missing.length ? `${missing.map((t) => t.name).join(', ')} not connected yet. You can still start.` : 'Every team is connected.';
    put('.foot2', `<div class="what"><b>${g ? 'Next step' : `Next: ${title()}`}</b><span>${g ? 'Press the button, or Space.' : esc(note)}</span></div>${g || show.hist.length ? B('undo', icon.undo + 'Undo', { dis: !show.hist.length }) : ''}${g ? B('hold', s.hold ? 'Resume screens' : 'Hold screens', { cls: s.hold ? 'on' : '' }) : ''}<button class="prime" data-c="prime" ${p.disabled ? 'disabled' : ''}>${esc(p.label)}${p.disabled || p.key === false ? '' : '<kbd>Space</kbd>'}</button>`);
    root.querySelectorAll('[data-src]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.src === a.src)); $('.file').hidden = a.src !== 'files';
    const lab = (b, h) => { if (b._h !== h) { b._h = h; b.innerHTML = h; } };
    lab($('.player button'), a.on ? icon.pause : icon.play); $('.player button').setAttribute('aria-label', a.on ? 'Pause music' : 'Play music'); lab($('.player b'), { baps: 'BAPS lofi', built: 'Raga Yaman', files: 'My files' }[a.src]); lab($('.player span span'), a.mute ? 'Muted' : a.on ? 'Playing' : 'Paused');
    const mute = $('[data-m=mute]'); lab(mute, a.mute ? icon.mute + 'Muted' : icon.sound + 'Mute all'); mute.classList.toggle('warn', a.mute);
    root.querySelectorAll('[data-r]').forEach((r_) => { if (document.activeElement !== r_ && +r_.value !== a[r_.dataset.r]) r_.value = a[r_.dataset.r]; });
    tunes.sync(a, s.hold ? null : g ? g.step : s.finale ? 'finale' : null); fit();
  }
  const snd = `<div class="card sndbar"><h2>Sound <small>plays only from this computer</small></h2><div class="tools">${CUES.map(([k, l]) => `<button class="btn" data-cue="${k}">${l}</button>`).join('')}<button class="btn" data-cue="stop">Stop all</button></div></div>`;
  // where we are, as five steps
  function flow(g) {
    const bonus = BONUS_STEPS.includes(g.step) || (g.step === 'scores' && g.afterBonus && g.bonus);
    if (['intro', 'final'].includes(g.step) || (g.step === 'scores' && !bonus)) return '';
    const names = bonus ? ['Show QR', 'Players join', 'Start question', 'Close and reveal', 'Add points'] : ['Spin category', 'Show question', 'Team locks', 'Reveal', 'Next team'];
    const at = bonus ? { bjoin: 1, blive: 2, bclosed: 3, bresult: 4, scores: 4 }[g.step] : { category: 0, spin: 0, round: 0, ready: 1, read: 1, answer: 2, locked: 3, reveal: 4 }[g.step];
    return `<ol class="flow">${names.map((n, i) => `<li class="${i === at ? 'now' : ''}" ${i === at ? 'aria-current="step"' : ''}><small>Step ${i + 1}</small>${n}</li>`).join('')}</ol>`;
  }
  function bonusAir(s, g) {
    const b = g.bonus, k = show.game.h.b, all = Object.values(s.joined).reduce((a, n) => a + n, 0), answered = Object.keys(b.got).length;
    const head = (h, p, right = '') => `<div class="now"><div><h3>${h}</h3><p>${p}</p></div>${right}</div>`;
    const clock = g.step === 'blive' ? '<div class="hck num" data-clock="bonus"></div>' : '';
    const top = { bjoin: head(`Bonus round ${b.n}`, `The QR code is on the projector. ${all} ${all === 1 ? 'player' : 'players'} ready.`), blive: head('Question is live', `${answered} ${answered === 1 ? 'phone has' : 'phones have'} answered.`, clock), bclosed: head('Answers are closed', `${answered} answered. Pause for suspense, then reveal.`), bresult: head(`Bonus ${b.n} results`, 'Check the points, then add them.') }[g.step];
    if (g.step === 'bresult') return top + `<table class="btab"><tr><th>Team</th><th>Players</th><th>Score</th><th>Points to add</th></tr>${b.res.rows.map((r) => `<tr><td>${esc(s.teams[r.team].name)}</td><td>${r.players}</td><td>${r.pct}%</td><td>+${fmt(r.pts)}</td></tr>`).join('')}</table><div class="tools">${B('skipBonus', 'Skip these points', { sure: 'Press again to skip' })}</div>`;
    const opts = k.opts.map((o, i) => `<div class="opt ${i === k.correct ? 'key' : ''}"><b>${L[i]}</b><span>${esc(o)}</span>${i === k.correct ? '<em>Right answer</em>' : ''}</div>`).join('');
    return top + `<p class="hq">${esc(b.q.text)}</p><div class="opts">${opts}</div><div class="tools">${g.step === 'bjoin' ? B('newBonusQ', 'Change question') : ''}${g.step === 'blive' ? B('pause', b.clock.run ? icon.pause + 'Pause' : icon.play + 'Resume') + B('time', '+10 seconds', { v: 10000 }) : ''}${B('skipBonus', 'Skip bonus round', { sure: 'Press again to skip' })}</div>`;
  }
  function setup(s, scr, playing, missing, deck) {
    const guess = opt.game === 'guess', more = MORE_BY[opt.game], rounds = guess ? ['kirtan', 'mandir', 'prasang', 'country'].map((k) => [ROUND[k].name, Math.min(opt.per, deck.filter((q) => q.kind === k).length)]) : [];
    const n = playing.length * opt.rounds, bonus = Math.floor(opt.rounds / 3), on = playing.length - missing.length;
    const step = (i, t, done, d, act) => `<div class="card step ${done ? 'done' : ''}"><div><i>${done ? icon.tick : i}</i><strong>${t}</strong></div><p>${d}</p>${act}</div>`, jump = (k, l, cls = '') => `<button class="btn ${cls}" data-v_="${k}">${l}</button>`;
    return `<div class="steps">${step(1, 'Projector', scr, scr ? 'Open. Click it once for full screen.' : 'Not open yet.', B('open', scr ? 'Show it again' : 'Open projector', { cls: scr ? '' : 'pri' }))}
      ${guess ? step(2, 'Phones', true, 'Everyone scans a QR code on the projector after you start.', jump('s', 'Show join address')) : step(2, 'Teams', playing.length > 1 && !missing.length, `${on} of ${playing.length} team devices connected.`, jump('s', 'Show join address', missing.length ? 'soft' : ''))}
      ${guess ? step(3, 'Questions', rounds.every((r) => r[1] >= opt.per), rounds.map(([n_, c]) => `${n_} ${c}`).join(', ') + '.', jump('c', 'Add pictures and clips', rounds.every((r) => r[1] >= opt.per) ? '' : 'soft')) : opt.game === 'yatra' ? step(3, 'Game', true, `Akshardham Yatra. ${opt.yturns} turns for each team, ${opt.ysecs} seconds to answer.`, jump('g', 'Change length')) : more ? step(3, 'Game', true, `${more.name}. ${opt.game === 'feud' ? `${opt.fq} questions` : opt.game === 'memory' ? `2 rounds, paper and pens` : `${opt.puzzles} puzzles`}.`, jump('g', 'Change length')) : step(3, 'Game', true, `Knowledgepati. ${opt.rounds} ${opt.rounds === 1 ? 'round' : 'rounds'}, ${n} questions${bonus ? `, ${bonus} bonus ${bonus === 1 ? 'round' : 'rounds'}` : ''}.`, jump('g', 'Change length'))}</div>
      ${s.teams.some((t) => t.score) ? `<div class="card"><h2>End of the evening</h2><p class="mute">${s.finale ? 'The final standings are on the projector.' : 'When the games are done, show who won tonight. It adds every game together.'}</p><div class="tools">${B('finale', s.finale ? 'Hide the final standings' : 'Show tonight’s final standings', { cls: s.finale ? '' : 'pri' })}</div></div>` : ''}<div class="card"><h2>Tonight's games</h2><p class="mute">Play them one at a time. Choose which one is next.</p><div class="glist">${GAMES.map((x, i) => `<div class="${x.id === opt.game ? 'now_' : ''}"><b>${i + 1}</b><span>${x.name}<small>${x.about}</small></span>${!x.ready ? '<em>Coming later</em>' : x.id === opt.game ? '<span class="pill2 yes" style="flex:none">Up next</span>' : `<button class="btn" data-game="${x.id}">Play this next</button>`}</div>`).join('')}</div></div>`;
  }
  function air(s, g) {
    const t = s.teams[g.team], k = show.game.answerKey(), head = (h, p, right = '') => `<div class="now" style="--t:${t.color}"><div><h3>${h}</h3><p>${p}</p></div>${right}</div>`;
    if (g.step === 'intro') return head('Welcome everyone', 'The logo, then the rules, are on the projector.') + `<p class="note">Say: <b>${g.rounds} rounds, one question per team each round, and bonus rounds on your phones. Two lifelines for the whole game. A wrong answer costs nothing.</b></p>`;
    if (g.step === 'spin') return head('The wheel is spinning', 'It stops by itself. Let the room watch.');
    if (g.step === 'category' || g.step === 'round') { const rd = g.step === 'round'; return head(rd ? esc(g.cat.name) : `Round ${g.round + 1}, ${fmt(g.worth)} points`, rd ? `${esc(s.teams[g.order[0]].name)} go first.` : 'The wheel is on the projector. Press the button to spin it.') + (rd ? `<div class="tools">${B('spin', 'Spin again')}</div>` : '') + `<p class="note">Or choose the category yourself:</p><div class="hcats">${g.cats.map((c) => { const on = g.cat && g.cat.id === c.id; return `<button class="hcat ${on ? 'on' : ''}" data-c="cat" data-v='"${c.id}"' ${c.ok && !on ? '' : 'disabled'}>${esc(c.name)}<small>${on ? 'Chosen' : c.used != null ? `Played in round ${c.used + 1}` : c.ok ? `${c.left} questions` : 'Not enough left'}</small></button>`; }).join('')}</div>`; }
    if (g.step === 'ready') return head(`${esc(t.name)} to the hot seat`, `Team ${g.ti + 1} of ${g.order.length} this round, ${fmt(g.worth)} points`) + `<p class="note">${t.on ? 'Their screen is connected and shows “You’re up”.' : `<span class="flag">Their screen is not connected.</span> You can still play: click their answer here for them.`}</p>`;
    if (g.step === 'scores') return head(g.afterBonus && g.bonus ? 'Bonus points added' : `Scores after round ${g.round + 1}`, 'The projector is counting up and moving teams into place.') + `<p class="note">If a score needs fixing, press Adjust on the Teams page.</p>`;
    if (g.step === 'final') return head(esc(winLine(s)), 'The podium is on the projector.') + '<p class="note">Scores are kept for the next game. Use Reset all scores in Settings to start again from zero.</p>';
    const line = { read: 'Read the question aloud. The room cannot see the options yet.', answer: g.huddle ? 'Asking their team. The main clock is stopped.' : g.clock.run ? (g.sel == null ? 'Thinking. Nothing chosen yet.' : `Leaning towards ${L[g.sel]}. Not locked.`) : 'Clock paused.', locked: g.locked == null ? 'Time ran out with nothing chosen.' : `Locked ${L[g.locked]}${g.lockedBy === 'time' ? ' when time ran out' : ''}. Hold the moment, then reveal.`, reveal: g.res && (g.res.ok ? `Correct. ${fmt(g.res.pts)} points added.` : 'Not correct. No points lost.') }[g.step];
    const an = g.step === 'answer', opts = k.opts.map((o, i) => `<button class="opt ${g.q.opts ? optClass(g, i) : ''} ${i === k.correct ? 'key' : ''}" data-c="select" data-v="${i}" ${an && !g.removed.includes(i) ? '' : 'disabled'}><b>${L[i]}</b><span>${esc(o)}</span>${i === k.correct ? '<em>Right answer</em>' : ''}</button>`).join('');
    const lf = g.life[g.team];
    return (an && !g.clock.run && !g.huddle ? `<div class="banner">The clock is paused.${B('pause', 'Resume')}</div>` : '')
      + head(esc(t.name), line, g.step === 'read' ? '' : `<div class="hck num" data-clock="${g.huddle ? 'huddle' : 'main'}"></div>`) + `<p class="hq">${esc(g.q.text)}</p><div class="opts">${opts}</div>
      <div class="tools">${an ? B('pause', (g.huddle || g.clock).run ? icon.pause + 'Pause' : icon.play + 'Resume') + B('time', '+30 seconds', { v: 30000 }) + (g.huddle ? B('endHuddle', 'End team talk') : B('life', 'Use 50:50', { v: 'fifty', dis: !lf.fifty }) + B('life', 'Use Ask your team', { v: 'team', dis: !lf.team })) : ''}${['read', 'answer'].includes(g.step) ? B('swap', 'Swap question', { dis: !show.game.canSwap(), sure: 'Press again to swap' }) : ''}</div>
      <p class="note">${k.explain ? `<b>To tell the room:</b> ${esc(k.explain)}` : ''}${k.review ? ' <span class="flag">This answer has not been checked by a reviewer.</span>' : ''}</p>`;
  }
  flush(true);
  if (import.meta.env.DEV) window.__show = show;
}
