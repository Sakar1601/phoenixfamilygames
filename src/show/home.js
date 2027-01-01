import { icon } from './util.js';
export function mount(root) {
  document.body.className = 'homebody';
  const door = (href, c, i, t, d) => `<a href="${href}" style="--c:${c}"><i>${i}</i><span><b>${t}</b><span>${d}</span></span></a>`;
  root.innerHTML = `<div class="home"><div><p class="eye">Phoenix Family Games</p><h1>What is this device for?</h1></div><div class="doors">
    ${door('#/team', '#3FD9C4', icon.team, 'Team', 'For a team laptop or iPad.')}${door('#/screen', '#6CB2FF', icon.screen, 'Projector', 'The big screen everyone watches.')}${door('#/host', '#FFC857', icon.lock, 'Gamemaster', 'Runs the show. Needs the PIN.')}
    </div><a class="old" href="#/classic/host">Open the earlier games</a></div>`;
}
