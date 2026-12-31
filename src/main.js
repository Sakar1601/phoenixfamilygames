import './style.css';

const root = document.getElementById('app');
async function boot() {
  const r = (location.hash.replace(/^#\/?/, '').split('?')[0].split('/')[0] || 'play').toLowerCase();
  document.body.className = '';
  root.innerHTML = '';
  if (r === 'screen') (await import('./views/screen.js')).mountScreen(root);
  else if (r === 'team') (await import('./views/team.js')).mountTeam(root);
  else if (r === 'host') (await import('./views/host.js')).mountHost(root);
  else (await import('./views/phone.js')).mountPhone(root);
}
addEventListener('hashchange', () => location.reload());
boot();
