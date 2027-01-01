// Akshardham Yatra on the projector and on a team's laptop.
import { esc, L, fmt, ranked } from './util.js';
import { optClass, winLine } from './parts.js';
import { question, options, teamStrip } from './kbk.js';
import { board, mandirSvg } from './yatra-board.js';
import { ROLL_MS, STEP_MS, CORRECT, QUESTION_STEPS } from './yatra.js';
import * as fx from './fx.js';
import './yatra.css';

const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
export const die = (n, rolling) => `<div class="ydie ${rolling ? 'rolling' : ''}" aria-label="Dice ${n || ''}">${Array.from({ length: 9 }, (_, i) => `<i class="${PIPS[n]?.includes(i) ? 'on' : ''}"></i>`).join('')}</div>`;
const put = (el, h) => { if (el && el._h !== h) { el._h = h; el.innerHTML = h; } };
const url = (src) => esc(new URL(src, location.origin + location.pathname).href);
const turnLine = (g) => `Turn ${g.round + 1} of ${g.rounds}`;

// a tapped snake or ladder explains itself over the board for a few seconds
function makeBoard(frame) {
  const tip = document.createElement('button'); tip.type = 'button'; tip.className = 'yinfo'; tip.hidden = true;
  let t; tip.onclick = () => { tip.hidden = true; };
  const b = board({ onPick: (x) => { tip.className = 'yinfo ' + (x.good ? 'good' : 'bad'); tip.innerHTML = `<b>${x.title}</b><span>${x.line}</span><span>${x.text}</span>`; tip.hidden = false; clearTimeout(t); t = setTimeout(() => { tip.hidden = true; }, 7000); } });
  frame.append(b.svg, tip);
  return b;
}
const LAND = ['snake', 'gift', 'slid', 'ladder'];
// puts the tokens down, with the walk along a snake or up a ladder
function settle(b, S, at) {
  const g = S.game, turn = `${g.round}.${g.ti}`;
  const name = LAND.includes(g.step) ? (g.step === 'ladder' ? g.ladder?.name : g.snake?.name) : null;
  const trip = g.step === 'slid' ? { id: g.team, name, key: 's' + turn, delay: 200 } : g.step === 'ladder' ? { id: g.team, name, key: 'l' + turn, delay: 900 } : null;
  b.place(g.teams.map((id) => ({ id, name: S.teams[id].name, color: S.teams[id].color, at: g.step === 'ladder' && id === g.team ? g.ladder.to : at(id) })), { active: g.team, slide: g.step === 'slid' || g.step === 'gift', trip, hot: name });
}

// The board stays on screen between turns, so tokens can walk and slide.
function boardScene(S, link) {
  return {
    key: 'yboard', html: '<div class="yshow"><div class="yframe"></div><div class="yside"></div></div>',
    mount(el) {
      el._b = makeBoard(el.querySelector('.yframe'));
      // walks the token one tile at a time, in step with the console's clock
      el._t = setInterval(() => { if (!el.isConnected) return clearInterval(el._t); el._walk?.(); }, 60);
    },
    update(el, S) {
      const g = S.game; if (!g || g.id !== 'yatra') return;
      el._walk = () => {
        const moving = g.step === 'move', since = moving ? link.now() - g.move.at : 0;
        const at = (id) => (moving && id === g.team ? Math.min(g.move.to, g.move.from + Math.max(0, Math.floor((since - ROLL_MS) / STEP_MS) + 1)) : g.pos[id]);
        settle(el._b, S, at);
        const rolling = moving && since < ROLL_MS, t = S.teams[g.team], n = esc(t.name);
        const tumble = Math.floor(since / 90), face = rolling ? [1 + (tumble % 6), 1 + ((tumble + 3) % 6)] : g.die ? g.dice : [6, 6];
        const card = g.step === 'snake' || g.step === 'gift' ? `<div class="ycard bad"><h2>Snake of ${esc(g.snake.name)}</h2><p>${esc(g.snake.text)}</p><small>${g.step === 'gift' ? `${n} are choosing a team` : `Slide from ${g.snake.from} to ${g.snake.to}`}</small></div>`
          : g.step === 'slid' ? `<div class="ycard bad"><h2>${esc(g.snake.name)}</h2><p>${esc(g.out)}</p></div>`
            : g.step === 'ladder' ? `<div class="ycard good"><h2>Ladder of ${esc(g.ladder.name)}</h2><p>Climb from ${g.ladder.from} to ${g.ladder.to}</p></div>`
              : moving ? `<p class="ybig">${rolling ? 'Rolling' : `${g.dice[0]} + ${g.dice[1]} = ${g.die}`}</p>` : `<p class="ybig">Roll the dice</p>${g.missed ? `<p class="ymut">${esc(g.missed)}</p>` : ''}`;
        put(el.querySelector('.yside'), `<header><h1>Akshardham Yatra</h1><p>${turnLine(g)}</p></header><div class="yturn" style="--t:${t.color}"><small>Now playing</small><b>${n}</b></div><div class="ydice">${die(face[0], rolling)}${die(face[1], rolling)}</div>${card}<div class="yscores">${teamStrip(S, g.team)}</div>`);
      };
      el._walk();
    },
  };
}

export function yatraScreen(S, link) {
  const g = S.game;
  if (g.step === 'intro') return { key: 'yintro', html: `<div class="ycentre">${mandirSvg('yhero rise')}<h1 class="rise" style="--i:1">Akshardham Yatra</h1><p class="rise" style="--i:2">Roll, move, and answer. Ladders of sadgun lift you, snakes of dosh pull you down.</p><div class="yrules rise" style="--i:3"><div><b>${CORRECT} points</b>for every right answer</div><div><b>${g.secs} seconds</b>to answer on your laptop</div><div><b>${g.rounds} turns each</b>or until a team reaches Akshardham</div></div></div>` };
  if (QUESTION_STEPS.includes(g.step)) return {
    key: 'yq' + g.q.id, html: `<div class="kstage yq" style="--t:${S.teams[g.team].color}"><div class="yhead"></div>${question(g.q.text)}${g.q.img ? `<img class="ypic" src="${url(g.q.img)}" alt="">` : ''}<div class="ko"></div><div class="kstrip"></div></div>`,
    update(el, S) {
      const g = S.game; if (!g?.q) return; const t = S.teams[g.team], n = esc(t.name), o = el.querySelector('.ko');
      if (g.q.opts && !o.children.length) o.innerHTML = options(g.q.opts); if (!g.q.opts) o.innerHTML = '';
      // the room sees a choice only once it is locked, so nobody can coach
      o.querySelectorAll('.opt').forEach((e, i) => { e.className = 'kloz opt ' + optClass({ ...g, sel: null }, i).replace('dim', ''); });
      const mid = g.step === 'read' ? `<div class="kclock">?</div><span>${n}, listen to the question</span>` : g.step === 'answer' ? `<div class="kclock"><span data-clock="main"></span></div><span>${g.clock.run ? `${n} are answering` : 'Clock paused'}</span>` : g.step === 'locked' ? `<div class="kclock org">${g.locked == null ? '0' : L[g.locked]}</div><span>${g.locked == null ? 'Time is up' : 'Locked. Is it right?'}</span>` : `<div class="kbig ${g.res.ok ? 'ok' : 'no'}">${g.res.ok ? `Correct! +${g.res.pts}` : g.res.none ? 'Time ran out' : 'Not this time'}</div><span>${g.res.ok ? esc(g.res.explain) : `The answer is ${L[g.res.correct]}. ${esc(g.res.explain)}`}</span>`;
      put(el.querySelector('.yhead'), `<div class="ytile">Tile <b>${g.pos[g.team]}</b>${g.solo ? '<em>One member answers alone</em>' : ''}</div><div class="ymid">${mid}</div><div class="ytile">${n}<b>${fmt(t.score)}</b></div>`);
      put(el.querySelector('.kstrip'), teamStrip(S, g.team));
      if (g.step === 'reveal' && !el._won) { el._won = 1; if (g.res.ok) fx.cannons(t.color); } else if (g.step !== 'reveal') el._won = 0;
    },
  };
  if (g.step === 'final') {
    const r = ranked(S.teams), arrived = g.arrived != null ? `${S.teams[g.arrived].name} reached Akshardham` : 'The yatra is complete';
    return { key: 'yfinal', html: `<div class="ycentre">${mandirSvg('yhero rise')}<p class="rise" style="--i:1">${esc(arrived)}</p><h1 class="rise" style="--i:2;color:${r[0].color}">${esc(winLine(S))}</h1><div class="yfinal">${r.map((x, i) => `<div class="rise" style="--i:${3 + i};--t:${x.color}"><b>${esc(x.name)}</b><span class="num">${fmt(x.score)}</span><small>${g.teams.includes(x.id) ? `+${fmt(g.earned[x.id])} in the Yatra` : ''}</small></div>`).join('')}</div></div>`, mount: () => setTimeout(() => fx.party(), 600) };
  }
  return boardScene(S, link);
}

// Between questions a laptop shows the board too, so the team can tap the snakes and ladders.
function teamBoard(S, me) {
  return {
    key: 'yteam', html: '<div class="yteam"><div class="ythead"></div><div class="yframe"></div><p class="ymut">Tap a snake or a ladder to see what it does.</p></div>',
    mount(el) { el._b = makeBoard(el.querySelector('.yframe')); },
    update(el, S) {
      const g = S.game; if (!g || g.id !== 'yatra') return;
      const t = S.teams[g.team], my = g.team === me, n = esc(t.name), who = my ? 'You' : n;
      const h = g.step === 'roll' ? (my ? `<h1>Your turn</h1><button class="tap go yroll" data-a="roll">Roll both dice</button>` : `<h1>${n} are rolling</h1>${g.order[(g.ti + 1) % g.order.length] === me ? '<p>You are next.</p>' : ''}`)
        : g.step === 'move' ? `<h1>${who} rolled ${g.die} (${g.dice[0]} + ${g.dice[1]})</h1>`
          : g.step === 'ladder' ? `<h1 style="color:#35D07F">Ladder of ${esc(g.ladder.name)}!</h1><p>${my ? 'Climb, then answer your question.' : `${n} climb to ${g.ladder.to}.`}</p>`
            : `<h1 style="color:#FF6B6B">${g.step === 'snake' ? `Snake of ${esc(g.snake.name)}` : esc(g.snake.name)}</h1><p>${esc(g.step === 'snake' ? g.snake.text : g.out)}</p>`;
      put(el.querySelector('.ythead'), h);
      settle(el._b, S, (id) => g.pos[id]);
    },
  };
}

// What a team's laptop shows. Only the team on turn gets anything to press.
export function yatraTeam(S, me, { locking }) {
  const g = S.game, t = S.teams[g.team], my = g.team === me, n = esc(t.name);
  const msg = (key, a, b = '', color = t.color) => ({ key: 'y' + key + a + b, html: `<div class="kwait" style="--t:${color}"><h1 class="rise">${a}</h1>${b ? `<p class="rise" style="--i:1">${b}</p>` : ''}</div>` });
  if (!g.teams.includes(me)) return msg('out', 'Resting', 'Your team is not in this game');
  switch (g.step) {
    case 'intro': return msg('intro', 'Akshardham Yatra', 'Roll when it is your turn, then answer', '#F5C451');
    case 'final': return msg('final', esc(winLine(S)), `Your team has ${fmt(S.teams[me].score)} points`, S.teams[me].color);
    case 'roll': case 'move': case 'ladder': case 'snake': case 'slid': return teamBoard(S, me);
    case 'gift': return my ? { key: 'ygift' + g.round + g.ti, html: `<div class="kwait"><h1>Gift 100 points to</h1><div class="ygift">${g.teams.filter((id) => id !== me).map((id) => `<button class="tap" data-a="gift" data-id="${id}" style="--t:${S.teams[id].color}">${esc(S.teams[id].name)}</button>`).join('')}</div></div>` } : msg('gift', `${n} are choosing`, 'Irshya: they must gift points.');
  }
  if (!my) return msg('q', g.step === 'reveal' ? n : `${n} are answering`, g.step === 'reveal' ? (g.res.ok ? `got it right, +${g.res.pts}` : 'did not get it') : 'Watch the big screen.');
  return {
    key: 'yq' + g.q.id, html: `<div class="kplay yplay" style="--t:${t.color}"><div class="top"></div>${question(g.q.text)}${g.q.img ? `<img class="ypic" src="${url(g.q.img)}" alt="">` : ''}<div class="ko"></div><div class="act"></div></div>`,
    update(el, S) {
      const g = S.game; if (!g?.q) return; const o = el.querySelector('.ko'), wait = locking === g.q.id;
      if (g.q.opts && !o.children.length) o.innerHTML = options(g.q.opts, 'button'); if (!g.q.opts) o.innerHTML = '';
      o.querySelectorAll('.opt').forEach((e, i) => { e.className = 'kloz opt ' + optClass(g, i).replace('dim', ''); e.disabled = g.step !== 'answer' || wait; e.setAttribute('aria-pressed', g.sel === i); });
      put(el.querySelector('.top'), g.step === 'read' ? '<div class="kbig kgold">Listen to the question</div>' : g.step === 'answer' ? '<div class="kclock"><span data-clock="main"></span></div>' : g.step === 'locked' ? `<div class="kclock org">${g.locked == null ? '0' : L[g.locked]}</div>` : `<div class="kbig ${g.res.ok ? 'ok' : 'no'}">${g.res.ok ? `Correct! +${g.res.pts}` : g.res.none ? 'Time ran out' : 'Not this time'}</div>`);
      put(el.querySelector('.act'), g.step === 'answer' ? `<div class="acts yacts">${g.solo ? '<span class="say">One member answers alone.</span>' : ''}<button class="tap go" data-a="lock" ${g.sel == null || wait ? 'disabled' : ''}>${wait ? 'Locking' : g.sel == null ? 'Tap an answer first' : `Lock ${L[g.sel]}`}</button></div>` : `<span class="say">${g.step === 'read' ? 'The options come next.' : g.step === 'locked' ? (g.locked == null ? 'Time is up.' : 'Locked. Watch the big screen.') : g.res.ok ? 'Well done.' : `The answer was ${L[g.res.correct]}.`}</span>`);
    },
  };
}
