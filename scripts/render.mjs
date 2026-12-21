import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const categoryName = category => category === 'Adult' ? 'Adult industry · 18+' : category;
const short = (s, n = 180) => {
  const line = s.replace(/\s+/g, ' ').trim();
  if (line.length <= n) return line;
  return line.slice(0, n).replace(/\s+\S*$/, '') + '…';
};
const icon = (name, size = 20) => {
  const paths = {
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
    arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
    diagonal: '<path d="M6 18 18 6M8 6h10v10"/>',
    sparkle: '<path d="m12 2 2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4Z"/>',
    book: '<path d="M12 6c-3-2-6-2-9-1v13c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v13"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z"/>'
  };
  return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths[name] + '</svg>';
};
const mark = '<svg class="brand-mark" viewBox="0 0 40 40" fill="none" aria-hidden="true"><rect width="40" height="40" rx="12" fill="#E96B52"/><path d="M12 11h17v4H17v4h10v4H17v7h-5V11Z" fill="#fff8ee"/><path d="m29 23 1.2 3.8L34 28l-3.8 1.2L29 33l-1.2-3.8L24 28l3.8-1.2L29 23Z" fill="#fff8ee"/></svg>';
function header(base = '') {
  return `<header class="site-header"><div class="header-inner wrap">
    <a class="brand" href="${base}index.html" aria-label="Famefolio home">${mark}<span>Famefolio<span class="brand-dot">.</span></span></a>
    <nav class="nav" aria-label="Main navigation">
      <a href="${base}index.html" class="nav-home">Discover</a>
      <a href="${base}index.html#categories">Categories</a>
      <a href="${base}index.html#about">About</a>
    </nav>
    <form class="header-search" action="${base}index.html#explore" role="search">
      <label class="sr-only" for="header-search">Search biographies</label>
      ${icon('search', 19)}<input id="header-search" name="q" placeholder="Search people..." autocomplete="off"><kbd>/</kbd>
    </form>
  </div></header>`;
}
function footer(base = '') {
  return `<footer class="site-footer" id="about"><div class="wrap footer-inner">
    <div><a class="brand footer-brand" href="${base}index.html">${mark}<span>Famefolio<span class="brand-dot">.</span></span></a>
    <p>A living index of remarkable people. Biographies are sourced from <a href="https://en.wikipedia.org/">Wikipedia</a> and refreshed automatically.</p></div>
    <div class="footer-links"><a href="${base}index.html#explore">Explore profiles</a><a href="${base}about.html">About</a><a href="${base}editorial-policy.html">Editorial policy</a><a href="${base}privacy-policy.html">Privacy</a><a href="${base}disclaimer.html">Disclaimer</a><a href="${base}contact.html">Contact</a><a href="https://creativecommons.org/licenses/by-sa/4.0/">Text license: CC BY-SA</a></div>
  </div></footer>`;
}
function shell(title, description, base, content, script = '') {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}">
<link rel="stylesheet" href="${base}site.css"><meta name="theme-color" content="#090909"><meta property="og:site_name" content="Famefolio"><meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta name="twitter:card" content="summary_large_image"></head><body>
${header(base)}${content}${footer(base)}${script}</body></html>`;
}
function portrait(p, base = '') {
  return p.image
    ? `<img src="${base}${esc(p.image)}" alt="Portrait of ${esc(p.title)}" loading="lazy" decoding="async">`
    : `<div class="initials" aria-label="No portrait available">${esc(p.title.split(' ').map(w => w[0]).slice(0, 2).join(''))}</div>`;
}
function card(p, base = '') {
  return `<article class="person-card" data-category="${esc(p.category)}" data-name="${esc((p.title + ' ' + p.role).toLowerCase())}">
    <a class="card-link" href="${base}people/${esc(p.id)}.html">
      <div class="card-image">${portrait(p, base)}<span class="card-arrow">${icon('diagonal', 17)}</span></div>
      <div class="card-body"><span class="category-label cat-${p.category.toLowerCase()}">${esc(categoryName(p.category))}</span>
      <h3>${esc(p.title)}</h3><p>${esc(p.role)}</p></div>
    </a></article>`;
}
export async function renderSite(root, data, initial = false) {
  const { profiles, updated } = data;
  const day = Math.floor(Date.parse(updated + 'T00:00:00Z') / 86400000);
  const generalProfiles = profiles.filter(p => p.category !== 'Adult');
  const featured = initial ? profiles.find(p => p.title === 'Taylor Swift') || profiles[0] : generalProfiles[day % generalProfiles.length] || profiles[0];
  const categories = ['All people', 'Film', 'Music', 'Sports', 'Pioneers', 'Adult'];
  const featureImage = featured.image ? `<img class="hero-photo" src="${esc(featured.image)}" alt="Portrait of ${esc(featured.title)}" fetchpriority="high">` : '';
  const content = `<main class="wrap">
    <section class="hero" aria-labelledby="hero-title">
      <div class="hero-art" aria-hidden="true"><div class="hero-rings"></div>${featureImage}</div>
      <div class="hero-content">
        <div class="spotlight">${icon('sparkle', 16)} <span>SPOTLIGHT</span><span class="spot-divider"></span><span class="spot-index">01 / 01</span></div>
        <h1 id="hero-title">${esc(featured.title)}</h1>
        <p class="hero-role">${esc(featured.role)} <span>·</span> ${esc(featured.category)}</p>
        <p class="hero-summary">${esc(short(featured.extract, 180))}</p>
        <a class="hero-button" href="people/${esc(featured.id)}.html">Read biography ${icon('arrow', 19)}</a>
      </div>
      <span class="hero-caption">THE PEOPLE INDEX</span>
    </section>
    <section class="explore" id="explore">
      <div class="section-heading"><div><div class="eyebrow"><span></span> THE DIRECTORY</div><h2>Explore biographies</h2></div>
        <div class="updated">${icon('globe', 16)} Updated ${esc(updated)}</div></div>
      <div class="category-bar" id="categories" aria-label="Filter by category">
        ${categories.map((c, i) => `<button type="button" class="chip${i === 0 ? ' active' : ''}" data-filter="${esc(c)}" aria-pressed="${i === 0}">${esc(categoryName(c))}</button>`).join('')}
      </div>
      <p class="adult-notice" id="adult-notice" hidden>Biographies about the adult entertainment industry. Profiles contain career information and public portraits.</p>
      <p class="result-count" id="result-count" aria-live="polite">${profiles.length} profiles</p>
      <div class="card-grid" id="card-grid">${profiles.map(p => card(p)).join('\n')}</div>
      <div class="empty" id="empty" hidden><h3>No profiles found</h3><p>Try another name or choose a different category.</p></div>
    </section>
  </main>`;
  await mkdir(join(root, 'people'), { recursive: true });
  await writeFile(join(root, 'index.html'), shell('Famefolio — Celebrity Biographies', 'Explore biographies of actors, musicians, athletes and pioneers.', '', content, '<script src="site.js" defer></script>'));
  for (const p of profiles) {
    const paragraphs = p.extract.split(/\n+/).filter(Boolean).slice(0, 5);
    const body = `<main class="wrap profile-page">
      <a class="back-link" href="../index.html#explore">← All biographies</a>
      <article class="profile-layout"><div class="profile-image">${portrait(p, '../')}
        ${p.imageSource ? `<a class="image-credit" href="${esc(p.imageSource)}">Photo credit & license ↗</a>` : ''}</div>
        <div class="profile-text"><span class="category-label cat-${p.category.toLowerCase()}">${esc(categoryName(p.category))}</span>
          <h1>${esc(p.title)}</h1><p class="profile-role">${esc(p.role)}</p>
          ${p.category === 'Adult' ? '<p class="adult-notice">18+ · Adult entertainment industry biography.</p>' : ''}
          <div class="bio-copy"><h2>Biography</h2>${paragraphs.map(t => `<p>${esc(t)}</p>`).join('')}</div>
          <p class="source-note">Source: <a href="${esc(p.source)}">Wikipedia contributors ↗</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Text excerpted from the source.</p>
        </div></article></main>`;
    const personSchema = '<script type="application/ld+json">' + JSON.stringify({ '@context':'https://schema.org', '@type':'Person', name:p.title, jobTitle:p.role, description:short(p.extract,300), url:'https://popcornmovieshub.github.io/famcelbsbios/people/'+p.id+'.html', image:p.image ? 'https://popcornmovieshub.github.io/famcelbsbios/'+p.image : undefined, sameAs:p.source ? [p.source] : [] }) + '</script>';
    await writeFile(join(root, 'people', p.id + '.html'), shell(p.title + ' — Famefolio', short(p.extract, 155), '../', body, personSchema));
  }
}

