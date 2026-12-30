import { paintings, profile, projects, stops, type Link, type Project } from '../data/profile';

/** HTML for the detail panel and the plain page. Pure strings: also runs at build time. */
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const link = (l: Link) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`;
const list = (items: string[]) => `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;

const project = (p: Project) => `
  <p class="lead">${esc(p.tagline)}</p>
  ${p.result ? `<p class="stamp">${esc(p.result)}</p>` : ''}
  <img src="./${p.shot}" alt="${esc(p.shotAlt)}" width="1120" height="700" loading="lazy">
  <div class="body"><h3>The problem</h3><p>${esc(p.problem)}</p><h3>What it does</h3>${list(p.built)}
  <h3>Built with</h3><p class="stack">${p.stack.map(esc).join(', ')}.</p><h3>Who built it</h3><p>${p.team ? 'A team project.' : 'A solo project.'}</p>
  <p class="links">${p.links.map(link).join('')}</p></div>`;

function body(id: string): string {
  const p = projects.find((q) => q.id === id);
  if (p) return project(p);
  if (id === 'about') return `<p class="lead">${esc(profile.motto)}</p><img src="./${profile.photo}" alt="${esc(profile.photoAlt)}" width="1000" height="1000" loading="lazy"><div class="body">${profile.about.map((a) => `<p>${esc(a)}</p>`).join('')}<p>${esc(profile.school)}. ${esc(profile.place)}.</p></div>`;
  if (id === 'skills') return `<dl>${profile.skills.map((g) => `<div><dt>${esc(g.group)}</dt><dd>${g.items.map(esc).join(', ')}</dd></div>`).join('')}<div><dt>Learning now</dt><dd>${esc(profile.learning)}</dd></div></dl>`;
  if (id === 'wins') return `<p>${esc(profile.awards[0].event)}: ${esc(profile.proudest)}</p><dl>${profile.awards.map((a) => `<div><dt>${esc(a.place)}</dt><dd>${esc(a.event)}<br>${esc(a.detail)}</dd></div>`).join('')}</dl>`;
  return `<p class="lead">${esc(profile.availability)}.</p><p class="links big">${profile.links.map(link).join('')}</p><p class="credit">Music: ${profile.music.map((m) => `<a href="${m.url}" target="_blank" rel="noopener">${esc(m.title)} by ${esc(m.artist)}</a>${m.licence ? ` (<a href="${m.licence}" target="_blank" rel="noopener">CC BY 4.0</a>)` : ''}`).join(', ')}.</p>`;
}

const vars = (id: string) => { const s = stops.find((q) => q.id === id)!; return `--c:${s.color};--i:${s.ink}`; };
const nameOf = (id: string) => stops.find((s) => s.id === id)!.name;

export const panelHtml = (id: string) => `<div class="sheet ${projects.some((p) => p.id === id) ? 'project' : id}" style="${vars(id)}">
  <button class="close" data-close>Close</button><h2 id="panel-title" tabindex="-1">${esc(nameOf(id))}</h2>${body(id)}</div>`;

const WALL = '--c:#17191c;--i:#f4ead6';
const wall = () => `<section id="p-paintings" class="sheet" style="${WALL}"><h2>Paintings</h2><p class="lead">${paintings.length} of my own pictures. In the game they hang around the city.</p><div class="wall">${paintings.map((p) => `<img src="./${p.src}" alt="${esc(p.alt)}" width="${p.w}" height="${p.h}" loading="lazy">`).join('')}</div></section>`;
/** Every stop in order, with the paintings just before the last one, Contact. */
const withPaintings = (one: (id: string) => string, art: string) => stops.map((s, i) => (i === stops.length - 1 ? art : '') + one(s.id)).join('');

export const pageHtml = () => `
  <header><button class="btn hot" data-play>Back to the city</button>
  <h1>${esc(profile.name)}</h1><p>${esc(profile.role)} ${esc(profile.place)}.</p>
  <nav aria-label="Sections">${withPaintings((id) => `<a href="#p-${id}" style="${vars(id)}">${esc(nameOf(id))}</a>`, `<a href="#p-paintings" style="${WALL}">Paintings</a>`)}</nav></header>
  ${withPaintings((id) => `<section id="p-${id}" class="sheet ${projects.some((p) => p.id === id) ? 'project' : id}" style="${vars(id)}"><h2>${esc(nameOf(id))}</h2>${body(id)}</section>`, wall())}`;
