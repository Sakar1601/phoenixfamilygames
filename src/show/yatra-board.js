// The Akshardham Yatra board, drawn in SVG: 10 by 10, from 1 bottom left to Akshardham at 100.
import { LADDERS, SNAKES } from './yatra.js';

const NS = 'http://www.w3.org/2000/svg';
const COLORS = { Maya: ['#6b2d8f', '#f0c44c'], Maan: ['#1f6b45', '#f2d35b'], Kusang: ['#2b4f8c', '#9fd0f5'], Lobh: ['#b4531a', '#ffd36e'], Krodh: ['#a51d24', '#ffb347'], Irshya: ['#3f6b1c', '#d6e86b'], Aalas: ['#5a4a42', '#d9c3a5'] };
const el = (tag, a, parent) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); parent && parent.appendChild(e); return e; };
const txt = (p, s, a) => { const t = el('text', a, p); t.textContent = s; return t; };
const pos = (n) => { const r = Math.floor((n - 1) / 10), i = (n - 1) % 10, c = r % 2 ? 9 - i : i; return { x: c * 100, y: (9 - r) * 100 }; };
const mid = (n) => { const p = pos(n); return { x: p.x + 50, y: p.y + 50 }; };

// a stylised mandir in a 200 by 120 box
function mandir(g) {
  const stone = '#e9a189', shade = '#c9735f', line = '#7a2f25', s = { stroke: line, 'stroke-width': 1.2, 'stroke-linejoin': 'round' };
  const path = (d, f) => el('path', { d, fill: f, ...s }, g);
  const dome = (x, base, w, h) => { path(`M${x - w / 2} ${base}C${x - w / 2} ${base - h * 0.7} ${x - w * 0.18} ${base - h * 0.75} ${x} ${base - h}C${x + w * 0.18} ${base - h * 0.75} ${x + w / 2} ${base - h * 0.7} ${x + w / 2} ${base}Z`, stone); el('circle', { cx: x, cy: base - h - 2.5, r: 2.5, fill: '#f5c542', ...s }, g); };
  const shikhar = (x, base, w, h) => { path(`M${x - w / 2} ${base}C${x - w / 2} ${base - h * 0.6} ${x - w * 0.2} ${base - h * 0.85} ${x - 3} ${base - h}L${x + 3} ${base - h}C${x + w * 0.2} ${base - h * 0.85} ${x + w / 2} ${base - h * 0.6} ${x + w / 2} ${base}Z`, stone);
    for (let k = 1; k < 5; k++) el('path', { d: `M${x - (w / 2) * (1 - k * k * 0.035)} ${base - h * k * 0.18}h${w * (1 - k * k * 0.035)}`, stroke: shade, 'stroke-width': 1.4, fill: 'none' }, g);
    el('ellipse', { cx: x, cy: base - h - 2, rx: 6, ry: 3, fill: '#f5c542', ...s }, g); };
  shikhar(100, 74, 40, 58); el('path', { d: 'M100 12V2', stroke: line, 'stroke-width': 1.5 }, g); path('M100 2l16 4-16 5z', '#ff8c1a');
  shikhar(66, 80, 26, 36); shikhar(134, 80, 26, 36); dome(36, 86, 30, 24); dome(164, 86, 30, 24); dome(100, 84, 46, 28);
  path('M16 86h168v22H16z', stone);
  for (let i = 0; i < 9; i++) { const x = 24 + i * 17.5; path(`M${x} 108V96q5-9 10 0v12z`, i === 4 ? '#6d2a1e' : shade); }
  path('M10 108h180v5H10zM4 113h192v6H4z', shade);
}
export function mandirSvg(cls = '') { const svg = el('svg', { viewBox: '0 0 200 120', class: cls, 'aria-hidden': 'true' }); mandir(svg); return svg.outerHTML; }

let made = 0;
// Returns { svg, place(spots, opts) }. spots: [{ id, name, color, at }]
export function board({ onPick } = {}) {
  const u = `yb${++made}`, b = el('svg', { viewBox: '0 0 1000 1000', class: 'yboard', role: 'img', 'aria-label': 'Akshardham Yatra board' });
  el('defs', {}, b).innerHTML = `<filter id="${u}s" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="5" dy="7" stdDeviation="4" flood-color="#2a0800" flood-opacity=".4"/></filter><radialGradient id="${u}g"><stop offset="0" stop-color="#fff6c8"/><stop offset="1" stop-color="#f0a92e"/></radialGradient>`;
  const fills = ['#fbf1dc', '#f8c98b', '#f3ddae', '#f2a98f'], shadow = `url(#${u}s)`;
  for (let n = 1; n <= 100; n++) {
    const { x, y } = pos(n);
    el('rect', { x, y, width: 100, height: 100, fill: n === 100 ? `url(#${u}g)` : fills[(x / 100 + (y / 100) * 3) % 4], stroke: '#8a4a22', 'stroke-width': 1.5 }, b);
  }
  const m = el('g', { transform: 'translate(2 12) scale(.48)' }, b); mandir(m);
  txt(b, 'AKSHARDHAM', { x: 50, y: 88, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 800, fill: '#5b1420' });
  const tracks = {};
  for (const [from, to, name] of LADDERS) {
    const a = mid(from), z = mid(to), dx = z.x - a.x, dy = z.y - a.y, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, px = -uy * 20, py = ux * 20, g = el('g', { filter: shadow, 'data-k': name }, b);
    tracks[name] = (t) => [a.x + dx * t, a.y + dy * t];
    const line = (x1, y1, x2, y2, c, w) => el('line', { x1, y1, x2, y2, stroke: c, 'stroke-width': w, 'stroke-linecap': 'round' }, g);
    for (let d = 20; d < L - 10; d += 30) { const x = a.x + ux * d, y = a.y + uy * d; line(x + px, y + py, x - px, y - py, '#6e3d12', 10); line(x + px, y + py, x - px, y - py, '#e0a64b', 6); }
    for (const s of [1, -1]) { const r = [a.x + px * s, a.y + py * s, z.x + px * s, z.y + py * s]; line(...r, '#5e3210', 13); line(...r, '#c98a32', 8); line(r[0] - 2, r[1], r[2] - 2, r[3], '#f6cf7c', 2.5); }
  }
  for (const [head, tail, name] of SNAKES) {
    const [body, spot] = COLORS[name], a = mid(head), z = mid(tail), dx = z.x - a.x, dy = z.y - a.y, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L, waves = Math.max(2, Math.round(L / 130)), amp = Math.min(34, L / 8), N = 90;
    const pt = (t) => { const w = Math.sin(t * Math.PI * waves) * amp * Math.min(1, t * 4); return [a.x + dx * t + nx * w, a.y + dy * t + ny * w]; };
    const left = [], right = [], spine = [];
    for (let i = 0; i <= N; i++) { const t = i / N, p = pt(t), q = pt(Math.min(1, t + 0.005)), o = pt(Math.max(0, t - 0.005)), tx = q[0] - o[0], ty = q[1] - o[1], l = Math.hypot(tx, ty), w = 2 + 17 * (1 - t) ** 0.75;
      left.push([p[0] - (ty / l) * w, p[1] + (tx / l) * w]); right.push([p[0] + (ty / l) * w, p[1] - (tx / l) * w]); spine.push([p, w]); }
    tracks[name] = pt;
    const g = el('g', { filter: shadow, 'data-k': name }, b);
    el('path', { d: 'M' + left.concat(right.reverse()).join('L') + 'Z', fill: body, stroke: '#2b1208', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, g);
    for (let i = 8; i < 80; i += 7) { const [p, w] = spine[i]; el('circle', { cx: p[0], cy: p[1], r: w * 0.38, fill: spot }, g); }
    const q = pt(0.03), ang = (Math.atan2(a.y - q[1], a.x - q[0]) * 180) / Math.PI, h = el('g', { transform: `translate(${a.x} ${a.y}) rotate(${ang})` }, g);
    el('path', { d: 'M24 0h16l9-7M40 0l9 7', fill: 'none', stroke: '#d3122b', 'stroke-width': 3.5, 'stroke-linecap': 'round' }, h);
    el('ellipse', { cx: 6, cy: 0, rx: 27, ry: 21, fill: body, stroke: '#2b1208', 'stroke-width': 2.5 }, h);
    for (const s of [-9, 9]) { el('circle', { cx: 12, cy: s, r: 7, fill: '#fff', stroke: '#2b1208', 'stroke-width': 1.5 }, h); el('circle', { cx: 14, cy: s, r: 3.2, fill: '#14070a' }, h); }
  }
  const plate = (n, name, bg, fg) => { const c = mid(n), w = name.length * 10 + 18, g = el('g', { 'data-k': name }, b); el('rect', { x: c.x - w / 2, y: c.y + 22, width: w, height: 24, rx: 12, fill: bg, stroke: '#fff4d6', 'stroke-width': 1.5 }, g); txt(g, name, { x: c.x, y: c.y + 39, 'text-anchor': 'middle', 'font-size': 17, 'font-weight': 800, fill: fg }); };
  LADDERS.forEach(([f, , n]) => plate(f, n, '#fff4d6', '#5e3210')); SNAKES.forEach(([h, , n]) => plate(h, n, '#3d0c16', '#fff4d6'));
  // numbers go on top, so nothing hides them
  for (let n = 1; n <= 100; n++) { const { x, y } = pos(n); txt(b, n, { x: x + 8, y: y + 30, 'font-size': n === 100 ? 16 : 25, 'font-weight': 800, fill: '#4a1d10', stroke: '#fff6e2', 'stroke-width': 5, 'stroke-linejoin': 'round', 'paint-order': 'stroke', 'pointer-events': 'none' }); }

  // tap a snake or a ladder to read what it does
  const info = Object.fromEntries([...LADDERS.map(([from, to, name]) => [name, { good: true, title: `Ladder of ${name}`, line: `From ${from} up to ${to}`, text: 'Climb, then answer your question.' }]), ...SNAKES.map(([from, to, name, text]) => [name, { good: false, title: `Snake of ${name}`, line: `From ${from} down to ${to}`, text }])]);
  if (onPick) b.addEventListener('click', (e) => { const k = e.target.closest('[data-k]')?.getAttribute('data-k'); if (k) onPick(info[k]); });

  const tokens = new Map();
  // the tile where a snake or ladder ends lights up while a token travels to it
  const goal = el('rect', { class: 'ygoal', width: 100, height: 100, rx: 10, visibility: 'hidden' }, b);
  let done = null;
  // one snake or ladder stands out and the rest fade
  function focus(name) {
    b.classList.toggle('focus', !!name);
    for (const g of b.querySelectorAll('[data-k]')) g.classList.toggle('hot', g.getAttribute('data-k') === name);
    const end = name && (SNAKES.find((x) => x[2] === name) || LADDERS.find((x) => x[2] === name));
    goal.setAttribute('visibility', end ? 'visible' : 'hidden'); if (end) { const p = pos(end[1]); goal.setAttribute('x', p.x); goal.setAttribute('y', p.y); }
  }
  // trip: { id, name, key, delay } sends a token along the body of a snake or up a ladder
  function place(spots, { active, slide, trip, hot } = {}) {
    for (const t of spots) {
      let g = tokens.get(t.id);
      if (!g) {
        g = el('g', { class: 'ytoken' }, b); const i = el('g', { filter: shadow }, g);
        el('path', { d: 'M-17 0q0-12 12-26h10q12 14 12 26z', fill: t.color, stroke: '#3a1a12', 'stroke-width': 3 }, i);
        el('circle', { cy: -34, r: 13, fill: t.color, stroke: '#3a1a12', 'stroke-width': 3 }, i);
        txt(i, t.name[0], { y: -6, 'text-anchor': 'middle', 'font-size': 18, 'font-weight': 800, fill: '#14070a' });
        tokens.set(t.id, g);
      }
      const here = spots.filter((x) => x.at === t.at), n = here.findIndex((x) => x.id === t.id), c = mid(t.at);
      const x = here.length > 1 ? c.x - 28 + (n % 3) * 28 : c.x, y = c.y + 40 - Math.floor(n / 3) * 34;
      g.classList.toggle('slide', !!slide); g.classList.toggle('me', t.id === active);
      const s = t.id === active ? 1.2 : 1, to = `translate(${x}px, ${y}px) scale(${s})`;
      const go = trip && trip.id === t.id && done !== trip.key && tracks[trip.name];
      if (go) {
        done = trip.key; g.style.transition = 'none';
        const path = Array.from({ length: 41 }, (_, i) => { const [px, py] = go(i / 40); return { transform: `translate(${px}px, ${py + 30}px) scale(${s * (1 + 0.25 * Math.sin((i / 40) * Math.PI))})` }; });
        const a = g.animate?.([...path, { transform: to }], { duration: 2400, delay: trip.delay || 0, easing: 'ease-in-out', fill: 'backwards' });
        if (a) a.onfinish = () => { g.style.transition = ''; };
      }
      g.style.transform = to;
      if (t.id === active && b.lastChild !== g) b.appendChild(g);
    }
    focus(hot);
  }
  return { svg: b, place };
}
