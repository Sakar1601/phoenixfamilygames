import { leftOf } from './hotseat.js';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const L = ['A', 'B', 'C', 'D'];
export const mmss = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const fmt = (n) => Number(n).toLocaleString('en-US');
export const ranked = (teams) => teams.filter((t) => t.playing).slice().sort((a, b) => b.score - a.score || a.id - b.id);
export const place = (teams, id) => { const me = teams[id]; return 1 + teams.filter((t) => t.playing && t.score > me.score).length; };
export const ord = (n) => n + (['th', 'st', 'nd', 'rd'][n] || 'th');
const ic = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const sv = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const icon = {
  home: sv('<path d="M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-7H9v7H4a1 1 0 01-1-1z"/>'), screen: sv('<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>'), music: sv('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'), gear: sv('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'), lock: sv('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>'), team: sv('<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M17 4a4 4 0 010 8M22 21c0-3-1-5-4-6"/>'),
  tick: ic('<path d="M5 12.5l4.5 4.5L19 7.5"/>'), cross: ic('<path d="M6 6l12 12M18 6L6 18"/>'),
  team: ic('<circle cx="9" cy="8" r="3.2"/><path d="M3 19c.6-3.4 2.9-5 6-5s5.400 1.600 6 5"/><path d="M16 5.200a3.200 3.200 0 010 5.600M18 14.500c1.700.7 2.700 2.200 3 4.500"/>'),
  lock: ic('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>'),
  sound: ic('<path d="M4 10v4h4l5 4V6L8 10H4z"/><path d="M16.500 9a4 4 0 010 6"/>'), mute: ic('<path d="M4 10v4h4l5 4V6L8 10H4z"/><path d="M17 10l4 4M21 10l-4 4"/>'),
  undo: ic('<path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 016 6"/>'), pause: ic('<path d="M8 5v14M16 5v14"/>'), play: ic('<path d="M7 5l12 7-12 7z"/>'),
};
// Swaps scenes with a leaving and an entering animation. Inside one scene, update() changes things in place.
export function stage(root, onScene) {
  let key = null, cur = null, scene = null;
  return (next, S) => {
    if (next.key !== key) {
      if (cur) { const old = cur; old.classList.remove('enter'); old.classList.add('leave'); old.inert = true; setTimeout(() => old.remove(), 320); }
      cur = document.createElement('div'); cur.className = 'scene enter ' + (next.cls || ''); cur.innerHTML = next.html; root.append(cur); key = next.key; scene = next;
      onScene && onScene(cur); next.mount && next.mount(cur, S);
    }
    scene = next; scene.update && scene.update(cur, S);
  };
}
// Runs every frame while the page is visible: fills [data-clock] with the time left.
export function clocks(getState, now, onSecond) {
  let last = null;
  const run = () => {
    const S = getState(), g = S && S.game;
    if (g) {
      const all = { main: g.clock, huddle: g.huddle, bonus: g.bonus && g.bonus.clock };
      const main = leftOf(all.main, now()), hud = leftOf(all.huddle, now());
      document.querySelectorAll('[data-clock]').forEach((el) => {
        const k = el.dataset.clock, h = k === 'huddle', c = all[k]; if (!c) return; const l = leftOf(c, now());
        if (el.dataset.bar != null) el.style.setProperty('--f', (l / c.total).toFixed(4));
        else { const t = k !== 'main' ? String(Math.ceil(l / 1000)) : mmss(l); if (el.textContent !== t) el.textContent = t; }
        el.classList.toggle('low', !h && l <= (k === 'bonus' ? 5000 : 10000));
      });
      const active = g.step === 'blive' ? !!all.bonus && all.bonus.run : g.step === 'answer' && !!all.main && (g.huddle ? g.huddle.run : g.clock.run), sec = Math.ceil((g.step === 'blive' ? leftOf(all.bonus, now()) : g.huddle ? hud : main) / 1000);
      if (active && sec !== last) { last = sec; onSecond && onSecond(sec, !!g.huddle, g); }
    }
  };
  setInterval(run, 100);
}
