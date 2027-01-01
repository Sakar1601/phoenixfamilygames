// Confetti and fireworks on one canvas over the screen. Nothing is drawn when nothing is flying.
const COLORS = ['#F5C451', '#FF9D2E', '#FF8CC3', '#3FD9C4', '#6CB2FF', '#B5E55A', '#B7A2FF', '#FFFFFF'];
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || /preview/.test(location.hash);
let cv, cx, bits = [], raf = 0, rain = 0, last = 0;

function ready() {
  if (cv?.isConnected) return true; if (still()) return false;
  cv = document.createElement('canvas'); cv.className = 'fx'; document.body.append(cv); cx = cv.getContext('2d'); return true;
}
function size() { const d = Math.min(2, devicePixelRatio || 1); if (cv.width !== innerWidth * d || cv.height !== innerHeight * d) { cv.width = innerWidth * d; cv.height = innerHeight * d; } cx.setTransform(d, 0, 0, d, 0, 0); }
function frame(t) {
  const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t; size(); cx.clearRect(0, 0, innerWidth, innerHeight);
  const k = innerHeight / 720;
  bits = bits.filter((b) => (b.life -= dt) > 0 && b.y < innerHeight + 30);
  for (const b of bits) {
    b.vy += b.g * k * dt; b.vx *= 1 - b.drag * dt; b.vy *= 1 - b.drag * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.spin * dt;
    cx.save(); cx.globalAlpha = Math.min(1, b.life); cx.translate(b.x, b.y); cx.fillStyle = b.c;
    if (b.spark) { cx.beginPath(); cx.arc(0, 0, b.w, 0, 7); cx.fill(); } else { cx.rotate(b.a); cx.fillRect(-b.w / 2, (-b.h / 2) * Math.abs(Math.cos(b.a * 1.7)), b.w, b.h * Math.abs(Math.cos(b.a * 1.7)) + 1); }
    cx.restore();
  }
  raf = bits.length || rain ? requestAnimationFrame(frame) : ((last = 0), 0);
}
const go = () => { raf ||= requestAnimationFrame(frame); };
const pick = (c) => (c && Math.random() < 0.55 ? c : COLORS[(Math.random() * COLORS.length) | 0]);
const piece = (o) => { const k = innerHeight / 720; return { w: (7 + Math.random() * 7) * k, h: (10 + Math.random() * 8) * k, a: Math.random() * 6, spin: (Math.random() - 0.5) * 12, g: 420, drag: 1.1, life: 5, ...o }; };

// thrown up from a point, given as parts of the screen
export function burst(x = 0.5, y = 0.6, n = 120, color) {
  if (!ready()) return; const k = innerHeight / 720;
  for (let i = 0; i < n; i++) { const d = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = (260 + Math.random() * 620) * k; bits.push(piece({ x: x * innerWidth, y: y * innerHeight, vx: Math.cos(d) * v, vy: Math.sin(d) * v, c: pick(color) })); }
  go();
}
export const cannons = (color) => { burst(0.04, 0.96, 110, color); burst(0.96, 0.96, 110, color); };
export function firework(x = 0.2 + Math.random() * 0.6, y = 0.12 + Math.random() * 0.3, color = COLORS[(Math.random() * 7) | 0]) {
  if (!ready()) return; const k = innerHeight / 720;
  for (let i = 0; i < 70; i++) { const d = (i / 70) * Math.PI * 2, v = (170 + Math.random() * 90) * k; bits.push(piece({ x: x * innerWidth, y: y * innerHeight, vx: Math.cos(d) * v, vy: Math.sin(d) * v, c: color, spark: true, w: (2 + Math.random() * 2) * k, g: 110, drag: 1.6, life: 1.7 })); }
  go();
}
// steady fall with a firework now and then, until stop()
export function party() {
  if (!ready() || rain) return; let i = 0;
  rain = setInterval(() => { for (let j = 0; j < 5; j++) bits.push(piece({ x: Math.random() * innerWidth, y: -20, vx: (Math.random() - 0.5) * 80, vy: 90 + Math.random() * 90, g: 60, drag: 0.5, life: 9, c: pick() })); if (++i % 12 === 0) firework(); go(); }, 110);
  cannons();
}
// leaving a winner screen also clears what is still in the air, so it does not fall into the next game
export function stop() { if (rain) bits = []; clearInterval(rain); rain = 0; }
