// Look of Kaun Banega Knowledgepati, shared by the projector, team devices and phones. The logo is our own.
import qrcode from 'qrcode-generator';
import { esc, L, fmt } from './util.js';
import './kbk.css';

export const SHORT = ['Satsang', 'Mandirs', 'Scriptures', 'General', 'India', 'Science', 'Sports', 'Maths'];
let n = 0;
export function emblem(cls = '') {
  const u = `em${++n}`, ticks = Array.from({ length: 48 }, (_, i) => { const a = (i * Math.PI) / 24, p = (r) => `${(200 + r * Math.cos(a)).toFixed(1)} ${(200 + r * Math.sin(a)).toFixed(1)}`; return `M${p(170)}L${p(184)}`; }).join('');
  return `<svg class="emblem ${cls}" role="img" aria-label="Kaun Banega Knowledgepati" viewBox="0 0 400 400"><circle cx="200" cy="200" r="196" fill="#171060" stroke="#F5C451" stroke-width="6"/><path d="${ticks}" stroke="#F5C451" stroke-width="3" opacity=".7"/><circle cx="200" cy="200" r="160" fill="#0B0736" stroke="#8C7BFF" stroke-width="3"/><circle cx="200" cy="200" r="112" fill="none" stroke="#F5C451" stroke-width="2"/><path id="${u}t" d="M64 200a136 136 0 01272 0" fill="none"/><path id="${u}b" d="M52 200a148 148 0 00296 0" fill="none"/><text fill="#F8F7FF" font-size="30" font-weight="800" letter-spacing="6" text-anchor="middle"><textPath href="#${u}t" startOffset="50%">KAUN BANEGA</textPath></text><text fill="#F5C451" font-size="22" font-weight="700" letter-spacing="4" text-anchor="middle"><textPath href="#${u}b" startOffset="50%">YEAR END BASH</textPath></text><path d="M200 118c20 26 26 40 26 52a26 26 0 01-52 0c0-12 6-26 26-52z" fill="#FF9D2E"/><path d="M200 148c8 12 11 18 11 24a11 11 0 01-22 0c0-6 3-12 11-24z" fill="#FFF3C4"/><path d="M14 218l26-30h320l26 30-26 30H40z" fill="#1D1670" stroke="#F5C451" stroke-width="4"/><text x="200" y="230" fill="#F5C451" font-size="33" font-weight="800" letter-spacing="1" text-anchor="middle">KNOWLEDGEPATI</text></svg>`;
}
export const trophy = '<svg class="ktrophy" viewBox="0 0 100 100" aria-hidden="true"><path d="M28 10h44v26c0 16-10 26-22 26S28 52 28 36z" fill="#F5C451"/><path d="M28 18H12c0 16 8 24 20 26M72 18h16c0 16-8 24-20 26" fill="none" stroke="#F5C451" stroke-width="6"/><path d="M44 60h12v14H44zM30 74h40l4 16H26z" fill="#FF9D2E"/><path d="M50 18l5 10 11 1.500-8 8 2 11-10-5.500-10 5.500 2-11-8-8 11-1.500z" fill="#FFF3C4"/></svg>';
export const beams = `<div class="kbeams" aria-hidden="true"><i></i><i></i><i></i><i></i>${Array.from({ length: 22 }, (_, i) => `<b style="--x:${(i * 47) % 100};--s:${3 + (i % 4)};--d:${-(i * 1.7).toFixed(1)}s;--t:${11 + (i % 5) * 3}s"></b>`).join('')}</div>`;
export const long = (t) => (t.length > 120 ? 'l' : t.length > 68 ? 'm' : '');
export const question = (t) => `<div class="kloz kq ${long(t)}"><span>${esc(t)}</span></div>`;
export const options = (opts, tag = 'div') => `<div class="kopts">${opts.map((o, i) => `<${tag} class="kloz opt" data-i="${i}"><span><b>${L[i]}</b><em class="${o.length > 24 || o.split(' ').some((w) => w.length > 13) ? 'lg' : ''}">${esc(o)}</em></span></${tag}>`).join('')}</div>`;
export const lifeChips = (l) => `<span class="kchip ${l.fifty ? '' : 'used'}">50:50</span><span class="kchip ${l.team ? '' : 'used'}">Ask your team</span>`;
export const teamStrip = (S, cur) => S.teams.filter((t) => t.playing).map((t) => `<div class="${t.id === cur ? 'on' : ''}" style="--t:${t.color}"><b>${esc(t.name)}</b><span class="num">${fmt(t.score)}</span></div>`).join('');

// Where phones go. On the event computer "localhost" means nothing to a phone, so use its Wi-Fi address.
export function joinUrl(link) {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname), base = local && link.ips[0] ? `${location.protocol}//${link.ips[0]}${location.port ? ':' + location.port : ''}` : location.origin;
  return base + location.pathname + location.search + '#/join';
}
export function qrSvg(text) { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 8, margin: 0, scalable: true }); }

export function wheelSvg(cats) {
  const P = (a, r) => `${(250 + r * Math.cos(a)).toFixed(1)} ${(250 + r * Math.sin(a)).toFixed(1)}`, rad = (d) => (d * Math.PI) / 180;
  const seg = cats.map((c, i) => { const m = i * 45 - 90; return `<g class="seg ${c.used != null ? 'was' : ''}" data-i="${i}"><path d="M250 250L${P(rad(m - 22.5), 240)}A240 240 0 01${P(rad(m + 22.5), 240)}z"/><text transform="translate(${P(rad(m), 162)}) rotate(${m > 90 ? m + 180 : m})" dy="7">${SHORT[i]}</text></g>`; }).join('');
  return `<svg class="kwheel" viewBox="0 0 500 500" role="img" aria-label="Category wheel"><g class="rot">${seg}</g><circle cx="250" cy="250" r="56" class="hub"/><path d="M250 42l-20-36h40z" class="pin"/></svg>`;
}
// Turns the wheel so every screen lands on the same category at the same moment
export function runWheel(el, g, now, onName) {
  const rot = el.querySelector('.rot'), from = -g.spin.from * 45, to = 360 * 5 - g.cats.findIndex((c) => c.id === g.spin.to) * 45, T = g.spin.T - 700;
  const tick = () => {
    if (!rot.isConnected) return clearInterval(k);
    const f = Math.max(0, Math.min(1, (now() - g.spin.at) / T)), a = from + (to - from) * (1 - (1 - f) ** 3);
    rot.style.transform = `rotate(${a}deg)`; const i = ((Math.round(-a / 45) % 8) + 8) % 8; onName(i, f === 1); if (f === 1) clearInterval(k);
  };
  const k = setInterval(tick, 30); tick();
}
export const landWheel = (el, i) => { el.querySelector('.rot').style.transform = `rotate(${-i * 45}deg)`; el.querySelector(`.seg[data-i="${i}"]`).classList.add('on'); };
