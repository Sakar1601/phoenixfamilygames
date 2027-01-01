// Routes
//   #/          pick which screen this computer is
//   #/host      gamemaster console
//   #/team      team laptop (pick a team, or #/team/aagna)
//   #/screen    projector
//   #/join      a guest's phone in the bonus round (the QR code on the projector)
//   #/classic/  the earlier Snake & Ladder / hot seat / rapid fire build (host, screen, team/<name>, play)
const root = document.getElementById('app');
const path = location.hash.replace(/^#\/?/, '').split('?')[0].toLowerCase().split('/');

async function classic(r) {
  await import('./style.css');
  if (r === 'screen') (await import('./views/screen.js')).mountScreen(root);
  else if (r === 'team') (await import('./views/team.js')).mountTeam(root);
  else if (r === 'host') (await import('./views/host.js')).mountHost(root);
  else (await import('./views/phone.js')).mountPhone(root);
}
async function show(r) {
  await import('./show/show.css');
  if (r === 'host') (await import('./show/host.js')).mount(root);
  else if (r === 'team') (await import('./show/team.js')).mount(root, path[1]);
  else if (r === 'screen') (await import('./show/screen.js')).mount(root);
  else if (r === 'join') (await import('./show/phone.js')).mount(root);
  else (await import('./show/home.js')).mount(root);
}
addEventListener('hashchange', () => location.reload());
if (path[0] === 'classic') classic(path[1]); else show(path[0]);
