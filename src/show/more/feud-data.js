// Top 5 answers: the shipped samples, replaced question by question with what the mandir survey says.
import feud from '../../data/feud.json' with { type: 'json' };
const KEY = 'phx_feud';
const read = () => { try { return JSON.parse(localStorage[KEY] || '{}'); } catch { return {}; } };
export function feudQuestions() {
  const own = read(), list = feud.questions.map((q) => (own[q.id] ? { ...q, answers: own[q.id], own: true } : q));
  return { list, surveyed: feud.surveyed || list.every((q) => q.own) };
}
export function saveFeud(id, answers) {
  const own = read(); if (answers) own[id] = answers; else delete own[id];
  try { localStorage[KEY] = JSON.stringify(own); return true; } catch { return false; }
}
// "Phone | mobile, cell" on each line, most popular first
export const parseAnswers = (text) => String(text).split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 5).map((l) => { const [t, also = ''] = l.split('|'); return { text: t.trim(), also: also.split(',').map((x) => x.trim()).filter(Boolean) }; });
export const formatAnswers = (a) => a.map((x) => (x.also?.length ? `${x.text} | ${x.also.join(', ')}` : x.text)).join('\n');
// raw survey replies, one a line, counted into the five most given
export function tallySurvey(text) {
  const n = new Map();
  for (const raw of String(text).split(/[\n,;]+/)) { const t = raw.trim(); if (!t) continue; const k = t.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/s\b/g, ''); const x = n.get(k) || { text: t[0].toUpperCase() + t.slice(1), n: 0 }; x.n++; n.set(k, x); }
  return [...n.values()].sort((a, b) => b.n - a.n).slice(0, 5);
}
