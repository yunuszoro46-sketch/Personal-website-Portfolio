import { profile, projects, stops, type Link, type Project } from '../data/profile';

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
  if (id === 'wins') return `<dl>${profile.awards.map((a) => `<div><dt>${esc(a.place)}</dt><dd>${esc(a.event)}<br>${esc(a.detail)}</dd></div>`).join('')}</dl>`;
  return `<p class="lead">${esc(profile.availability)}.</p><p class="links big">${profile.links.map(link).join('')}</p><p class="credit">Music: <a href="${profile.music.url}" target="_blank" rel="noopener">${esc(profile.music.title)} by ${esc(profile.music.artist)}</a>.</p>`;
}

const vars = (id: string) => { const s = stops.find((q) => q.id === id)!; return `--c:${s.color};--i:${s.ink}`; };
const nameOf = (id: string) => stops.find((s) => s.id === id)!.name;

export const panelHtml = (id: string) => `<div class="sheet ${projects.some((p) => p.id === id) ? 'project' : id}" style="${vars(id)}">
  <button class="close" data-close>Close</button><h2 id="panel-title" tabindex="-1">${esc(nameOf(id))}</h2>${body(id)}</div>`;

export const pageHtml = () => `
  <header><button class="btn hot" data-play>Back to the city</button>
  <h1>${esc(profile.name)}</h1><p>${esc(profile.role)} ${esc(profile.place)}.</p>
  <nav aria-label="Sections">${stops.map((s) => `<a href="#p-${s.id}" style="${vars(s.id)}">${esc(s.name)}</a>`).join('')}</nav></header>
  ${stops.map((s) => `<section id="p-${s.id}" class="sheet ${projects.some((p) => p.id === s.id) ? 'project' : s.id}" style="${vars(s.id)}"><h2>${esc(s.name)}</h2>${body(s.id)}</section>`).join('')}`;
