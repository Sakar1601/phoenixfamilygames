// The last-stretch games, in playing order. Small enough to load everywhere.
export const MORE = [
  { id: 'link', name: 'Guess the Link', about: 'Four pictures, one link. Team devices.', color: '#0A6FD1' },
  { id: 'category', name: 'Guess the Category', about: 'Five words, fastest right answer. Team devices.', color: '#C2410C' },
  { id: 'feud', name: 'Top 5 Answers', about: 'Name the popular answers, then steal.', color: '#7A35D6' },
  { id: 'memory', name: 'Memory Challenge', about: 'Everyone plays, with pen and paper.', color: '#0B7A57' },
];
export const MORE_IDS = MORE.map((g) => g.id);
export const MORE_BY = Object.fromEntries(MORE.map((g) => [g.id, g]));
