// Turns the raw question files into hot seat categories.
const MAP = {
  'Satsang': 'satsang', 'Mandirs': 'mandirs', 'Scriptures & culture': 'scriptures',
  'General knowledge': 'gk', 'India': 'india', 'Science & nature': 'science', 'Sports': 'sports',
  'Maths': 'logic', 'Logic': 'logic', 'Number sequence': 'logic',
};
export const CATS = [
  { id: 'satsang', name: 'Satsang' },
  { id: 'mandirs', name: 'Mandirs' },
  { id: 'scriptures', name: 'Scriptures and culture' },
  { id: 'gk', name: 'General knowledge' },
  { id: 'india', name: 'India' },
  { id: 'science', name: 'Science and nature' },
  { id: 'sports', name: 'Sports' },
  { id: 'logic', name: 'Maths and logic' },
];
export function buildBank(...sources) {
  const out = [];
  for (const src of sources) for (const q of src.questions) {
    if (q.type === 'photo' || !MAP[q.category] || !q.options || q.options.length !== 4) continue;
    out.push({ id: q.id, cat: MAP[q.category], d: q.difficulty, text: q.q, options: q.options.map(String), answer: q.answer, explain: q.explain || '', review: /reviewer/i.test(q.status || '') });
  }
  return out;
}
