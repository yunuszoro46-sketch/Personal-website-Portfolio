import '@fontsource/league-gothic';
import '@fontsource/b612'; import '@fontsource/b612/700.css'; import '@fontsource/b612-mono';
import './style.css';
import { profile } from './data/profile';

const root = document.documentElement;
const game = document.getElementById('game')!, page = document.getElementById('page')!;

function show(view: 'game' | 'page') {
  root.classList.toggle('page', view === 'page');
  game.inert = view === 'page'; page.inert = view !== 'page';
  dispatchEvent(new CustomEvent('view', { detail: view }));
  if (view === 'page') { scrollTo(0, 0); page.querySelector<HTMLElement>('h1')!.tabIndex = -1; page.querySelector<HTMLElement>('h1')!.focus(); }
}

function webgl(): boolean {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}

function plainOnly() {
  document.querySelectorAll('[data-play]').forEach((b) => b.remove());
  show('page');
}

document.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('[data-page]')) show('page');
  if (t.closest('[data-play]')) show('game');
});

show('game');
if (!webgl()) plainOnly();
else import('./game').then((g) => g.boot(plainOnly)).catch((e) => { console.error(e); plainOnly(); });
console.info(`${profile.name}. There is no spoon.`);
