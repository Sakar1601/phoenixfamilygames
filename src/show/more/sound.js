// Which sound belongs to each moment of the last-stretch games. Played by the console only.
export function moreBed(g) {
  if (g.step === 'final') return 'celebrate';
  if (g.id === 'memory') return { intro: 'lounge', ready: 'lounge', show: 'tension', write: 'suspense', mark: 'lounge', scores: 'lounge' }[g.step] || 'off';
  return { intro: 'lounge', ready: 'lounge', live: 'suspense', closed: 'tension', reveal: 'lounge', play: g.pending ? 'tension' : 'suspense', steal: 'tension', done: 'lounge' }[g.step] || 'off';
}
export function moreCue(x, y) {
  const same = x && x.id === y.id && x.qn === y.qn && x.part === y.part && x.step === y.step;
  if (y.id === 'feud' && x && x.id === 'feud' && x.qn === y.qn) {
    if (y.last && y.last.at !== x.last?.at) return y.last.ok ? 'correct' : y.last.ok === false ? 'wrong' : 'pass';
    if (y.pending && !x.pending) return 'pass';
    if (!same && y.step === 'done' && y.board.filter(Boolean).length > x.board.filter(Boolean).length) return 'option';
    if (x.step === 'done' && y.board.filter(Boolean).length > x.board.filter(Boolean).length) return 'option';
  }
  if (same) {
    if (y.step === 'live' && y.shown > x.shown) return 'option';
    if (y.step === 'live' && Object.keys(y.locked).length > Object.keys(x.locked).length) return 'life';
    return null;
  }
  if (y.step === 'intro') return 'open';
  if (y.step === 'reveal') return y.res.rows.some((r) => r.ok) ? 'correct' : 'wrong';
  return { ready: 'spot', live: 'ask', play: 'ask', steal: 'spot', closed: 'lock', show: 'ask', write: 'lock', mark: 'option', scores: 'count', final: 'win' }[y.step] || null;
}
