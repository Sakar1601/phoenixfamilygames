// The evening's games, in playing order. Add a game here once it is built.
import { MORE } from './more/ids.js';
export const GAMES = [{ id: 'hotseat', name: 'Knowledgepati', about: 'Quiz, one question per team each round', ready: true }, { id: 'guess', name: 'The Big Guess', about: 'Everyone plays on their phone', ready: true }, { id: 'yatra', name: 'Akshardham Yatra', about: 'Snakes and ladders with satsang questions', ready: true }, ...MORE.map((g) => ({ ...g, ready: true }))];
