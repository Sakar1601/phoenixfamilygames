import qrcode from 'qrcode-generator';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const L4 = ['A', 'B', 'C', 'D'];
export const ini = (name) => (name || '?').trim().charAt(0).toUpperCase();
export const cs = (t) => `style="--c:${t.color}"`;

export function qrSvg(text, cell = 6) {
  const q = qrcode(0, 'M');
  q.addData(text); q.make();
  return q.createSvgTag({ cellSize: cell, margin: 2, scalable: true });
}

const I = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
export const icons = {
  snake: I('<path d="M4 18c3-5 5 1 8-4s5 1 8-5"/><circle cx="20" cy="5" r="1.2" fill="currentColor"/>'),
  blessing: I('<path d="M12 3l2.3 5.3 5.7.6-4.3 3.8 1.3 5.6L12 15.4 7 18.3l1.3-5.6L4 8.9l5.7-.6z"/>'),
  steal: I('<path d="M4 8h13l-3-3M20 16H7l3 3"/>'),
  showdown: I('<path d="M5 19L19 5M14 5h5v5M5 5l14 14"/>'),
  flag: I('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
};
export const tileLabel = { q: 'Question', snake: 'Snake', blessing: 'Blessing', steal: 'Steal', showdown: 'Showdown', start: 'Start', finish: 'Finish' };

// Countdown elements update themselves: data-end (server ms). Optional data-start for bars and rings.
export function startTimers(srvNow, onSecond) {
  let lastSec = null;
  setInterval(() => {
    const now = srvNow();
    document.querySelectorAll('[data-end]').forEach((el) => {
      const end = +el.dataset.end, start = +el.dataset.start || end - 1000;
      const left = Math.max(0, end - now);
      const frac = Math.max(0, Math.min(1, left / (end - start)));
      if (el.classList.contains('tn')) el.textContent = Math.ceil(left / 1000);
      else if (el.classList.contains('bar')) el.firstElementChild.style.transform = `scaleX(${frac})`;
      else if (el.classList.contains('ring')) {
        const c = el.querySelector('.fg'); const len = 2 * Math.PI * 45;
        c.style.strokeDasharray = len; c.style.strokeDashoffset = len * (1 - frac);
        el.querySelector('span').textContent = Math.ceil(left / 1000);
        c.style.stroke = left < 6000 ? '#D64B4B' : '';
      }
    });
    const tickEl = document.querySelector('[data-tick]');
    if (tickEl && onSecond) {
      const left = Math.ceil((+tickEl.dataset.tick - now) / 1000);
      if (left !== lastSec) { lastSec = left; if (left >= 0 && left <= 5) onSecond(left); }
    } else lastSec = null;
  }, 100);
}
export const ringHtml = (start, end, tick = false) => `<div class="ring" data-start="${start}" data-end="${end}" ${tick ? `data-tick="${end}"` : ''}><svg viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="45"/><circle class="fg" cx="50" cy="50" r="45"/></svg><span></span></div>`;

export function confetti(n = 60) {
  const cols = ['#E8912D', '#3B7DD8', '#2E9E6B', '#D9577A', '#8B6FD6', '#1FA6A6', '#F5C451'];
  return Array.from({ length: n }, (_, i) => `<i class="conf" style="left:${Math.random() * 100}%;background:${cols[i % 7]};animation-delay:${(Math.random() * 4).toFixed(2)}s;animation-duration:${(3 + Math.random() * 3).toFixed(2)}s"></i>`).join('');
}

// Re-render only when the markup changes; tag the root with .enter when the step key changes so entry animations replay once.
export function makeRenderer(root) {
  let lastHtml = '', lastKey = '';
  return (key, html, after) => {
    if (html === lastHtml) return;
    root.className = key !== lastKey ? 'enter' : '';
    lastKey = key; lastHtml = html;
    root.innerHTML = html;
    if (after) after(root);
  };
}
export const rank = (teams) => teams.slice().sort((a, b) => b.score - a.score);
