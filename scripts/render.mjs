import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const short = (s, n = 180) => { const line = String(s || '').replace(/\s+/g, ' ').trim(); return line.length <= n ? line : line.slice(0, n).replace(/\s+\S*$/, '') + '…'; };
const categoryName = category => category || 'Biography';
const icon = (name, size = 18) => {
  const paths = { search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>', arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>', diagonal:'<path d="M6 18 18 6M8 6h10v10"/>', star:'<path d="m12 2 2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4Z"/>', globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z"/>' };
  return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[name]+'</svg>';
};
const mark = '<svg class="brand-mark" viewBox="0 0 44 44" fill="none" aria-hidden="true"><rect x=".5" y=".5" width="43" height="43" rx="14" stroke="#C6A66A"/><path d="M12 31V13h19M12 22h14" stroke="#E9D4A3" stroke-width="2.4"/><circle cx="31" cy="30" r="3" fill="#C6A66A"/></svg>';
function header(base = '') {
 return `<header class="site-header"><div class="header-inner wrap"><a class="brand" href="${base}index.html">${mark}<span>FAMEFOLIO<span class="brand-dot">.</span></span></a><nav class="nav"><a href="${base}index.html">The Index</a><a href="${base}index.html#categories">Explore</a><a href="${base}about.html">About</a></nav><form class="header-search" action="${base}index.html#explore" role="search"><label class="sr-only" for="header-search">Search biographies</label>${icon('search')}<input id="header-search" name="q" placeholder="Find a name, a story…" autocomplete="off"><kbd>/</kbd></form></div></header>`;
}
function footer(base = '') {
 return `<footer class="site-footer"><div class="wrap footer-inner"><div><a class="brand footer-brand" href="${base}index.html">${mark}<span>FAMEFOLIO<span class="brand-dot">.</span></span></a><p>People, lives and legacies — thoughtfully indexed. Biographical extracts and structured facts are attributed to their respective public sources.</p></div><div class="footer-links"><a href="${base}about.html">About</a><a href="${base}editorial-policy.html">Editorial standards</a><a href="${base}privacy-policy.html">Privacy</a><a href="${base}disclaimer.html">Disclaimer</a><a href="${base}contact.html">Corrections</a></div></div><div class="wrap footer-bottom">Independent biographical reference · Sources linked on every profile</div></footer>`;
}
function shell(title, description, base, content, script = '', extraHead = '') {
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(description)}"><meta name="theme-color" content="#090909"><link rel="stylesheet" href="${base}site.css"><link rel="icon" type="image/svg+xml" href="${base}favicon.svg"><meta property="og:site_name" content="Famefolio"><meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta name="twitter:card" content="summary_large_image">${extraHead}</head><body>${header(base)}${content}${footer(base)}${script}</body></html>`;
}
function portrait(p, base = '') {
 return p.image ? `<img src="${base}${esc(p.image)}" alt="Portrait of ${esc(p.title)}" loading="lazy" decoding="async">` : `<div class="initials">${esc(p.title.split(' ').map(w=>w[0]).slice(0,2).join(''))}</div>`;
}
function card(p) {
 return `<article class="person-card" data-category="${esc(p.category)}" data-name="${esc((p.title+' '+p.role).toLowerCase())}"><a class="card-link" href="people/${esc(p.id)}.html"><div class="card-image">${portrait(p)}<span class="card-index">${String(p.id).slice(0,2).toUpperCase()}</span></div><div class="card-body"><span class="category-label">${esc(categoryName(p.category))}</span><h3>${esc(p.title)}</h3><p>${esc(p.role)}</p><span class="card-read">Explore biography ${icon('arrow',15)}</span></div></a></article>`;
}
function formatDate(date) {
 if (!date) return '';
 if (/^\d{4}$/.test(date)) return date;
 if (/^\d{4}-\d{2}$/.test(date)) return new Date(date+'-01T00:00:00Z').toLocaleDateString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'});
 if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return '';
 return new Date(date+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
}
function fact(label, value) {
 if (!value || (Array.isArray(value) && !value.length)) return '';
 return `<div class="fact-row"><dt>${esc(label)}</dt><dd>${esc(Array.isArray(value) ? value.join(', ') : value)}</dd></div>`;
}
function familyCard(person) {
 const img = person.url ? `<img src="${esc(person.url)}" alt="Portrait of ${esc(person.name)}" loading="lazy" decoding="async">` : `<span class="family-initial">${esc(person.name.split(' ').map(w=>w[0]).slice(0,2).join(''))}</span>`;
 return `<article class="family-card"><div class="family-photo">${img}</div><div><span>${esc(person.relation)}</span><h3>${esc(person.name)}</h3>${person.source ? `<a href="${esc(person.source)}" rel="nofollow noopener">Image source ↗</a>` : ''}</div></article>`;
}
export async function renderSite(root, data) {
 const { profiles, updated } = data;
 const people = profiles.filter(p => p.category !== 'Adult');
 const featured = people.find(p => p.image) || people[0];
 const categories = ['All people','Film','Music','Sports','Pioneers'];
 const content = `<main class="wrap home-main"><section class="home-intro"><div class="intro-copy"><span class="eyebrow">AN INDEPENDENT PEOPLE INDEX</span><h1>Every life has<br><em>a story.</em></h1><p>Explore the people behind the work, the milestones and the moments that shaped culture.</p></div><div class="intro-aside"><span class="intro-rule"></span><span>CURATED BIOGRAPHIES<br>PEOPLE · CULTURE · LEGACY</span></div></section>
 <section class="featured-panel"><div class="featured-photo">${featured.image ? `<img src="${esc(featured.image)}" alt="Portrait of ${esc(featured.title)}" fetchpriority="high">` : ''}</div><div class="featured-copy"><span class="eyebrow">THE DAILY PORTRAIT <b> / 01</b></span><h2>${esc(featured.title)}</h2><p class="featured-role">${esc(featured.role)} · ${esc(featured.category)}</p><p class="featured-desc">${esc(short(featured.extract,260))}</p><a class="gold-link" href="people/${esc(featured.id)}.html">Read the biography ${icon('arrow')}</a></div><div class="featured-vertical">FAMEFOLIO / PEOPLE IN FOCUS</div></section>
 <section class="explore" id="explore"><div class="section-heading"><div><span class="eyebrow">THE COLLECTION</span><h2>Discover a life</h2></div><span class="updated">UPDATED ${esc(updated)}</span></div><div class="category-bar" id="categories">${categories.map((c,i)=>`<button type="button" class="chip${i===0?' active':''}" data-filter="${esc(c)}" aria-pressed="${i===0}">${esc(c)}</button>`).join('')}</div><p class="result-count" id="result-count">${people.length} biographies</p><div class="card-grid" id="card-grid">${people.map(card).join('')}</div><div class="empty" id="empty" hidden>No biographies match your search.</div></section></main>`;
 await mkdir(join(root,'people'),{recursive:true});
 await writeFile(join(root,'index.html'),shell('Famefolio — People, Lives & Legacies','Explore detailed biographies of notable people in film, music, sport and public life.','',content,'<script src="site.js" defer></script>'));
 for (const p of people) {
  const d = p.details || {};
  const ageLabel = d.deathDate ? 'Age at death' : 'Age';
  const birthLine = d.birthDate ? formatDate(d.birthDate) : '';
  const factRows = [
   fact('Date of birth',birthLine),fact(ageLabel,d.age !== null && d.age !== undefined ? d.age+' years' : ''),
   fact('Place of birth',d.birthPlace),fact('Nationality',d.nationality),fact('Profession',d.occupations?.length ? d.occupations : p.role),
   fact('Education',d.education),fact('Career began',formatDate(d.careerStart)),fact('Career ended',formatDate(d.careerEnd)),fact('Years active',d.careerStart ? (() => { const start = Number(String(d.careerStart).slice(0,4)); const end = d.careerEnd ? Number(String(d.careerEnd).slice(0,4)) : new Date().getUTCFullYear(); return start && end >= start ? (end-start) + '+ years' : ''; })() : ''),fact('Awards & honours',d.awards)
  ].filter(Boolean).join('');
  const family = (d.family || []).filter((x,i,a)=>a.findIndex(y=>y.id===x.id)===i);
  const paragraphs = String(p.extract||'').split(/\n+/).map(x=>x.trim()).filter(Boolean);
  const bio = paragraphs.length ? paragraphs.map((t,i)=>`<p>${esc(t)}</p>`).join('') : '<p>A detailed biography is not yet available from the linked reference source.</p>';
  const familySection = family.length ? `<section class="profile-section family-section"><div class="section-kicker">THE PEOPLE AROUND THEM</div><h2>Family & relationships</h2><p class="section-intro">Family details shown here are limited to relationships recorded in the linked public knowledge source.</p><div class="family-grid">${family.map(familyCard).join('')}</div></section>` : '';
  const factSection = factRows ? `<aside class="facts-panel"><div class="panel-label">AT A GLANCE</div><h2>Profile details</h2><dl>${factRows}</dl><p class="facts-source">Structured facts: <a href="https://www.wikidata.org/wiki/${esc(p.wikidataId||'')}" rel="nofollow noopener">Wikidata ↗</a></p></aside>` : '';
  const body = `<main class="profile-main"><div class="wrap"><div class="breadcrumb"><a href="../index.html">The Index</a><span>/</span><span>${esc(p.title)}</span></div><section class="profile-hero"><div class="profile-hero-image">${portrait(p,'../')}<span class="image-veil"></span><span class="portrait-caption">FAMEFOLIO / PROFILE Nº ${esc(p.id.toUpperCase())}</span></div><div class="profile-hero-copy"><span class="eyebrow">${esc(p.category)} / BIOGRAPHY</span><h1>${esc(p.title)}</h1><p class="profile-role">${esc(p.role)}</p><p class="profile-deck">${esc(short(p.extract,360))}</p><div class="profile-meta">${birthLine ? `<span><b>BORN</b> ${esc(birthLine)}</span>`:''}${d.age!==null&&d.age!==undefined?`<span><b>${esc(ageLabel.toUpperCase())}</b> ${d.age}</span>`:''}</div><a class="gold-link" href="#biography">Explore the story ${icon('arrow')}</a></div></section>
 <div class="profile-content-grid"><article class="story-column"><section class="profile-section" id="biography"><div class="section-kicker">01 / THE STORY</div><h2>Biography & career</h2><div class="bio-copy">${bio}</div><p class="source-note">Biography source: <a href="${esc(p.source)}" rel="nofollow noopener">Read the original reference ↗</a>. Text is excerpted and attributed to its source; consult the original for full context.</p></section>${familySection}<section class="profile-section source-section"><div class="section-kicker">02 / REFERENCES</div><h2>Sources & attribution</h2><p>Biographical text is sourced from the linked reference article. Structured profile facts are attributed to Wikidata. Portrait and family image credits link to the relevant source pages where available. Famefolio is an independent publication and is not affiliated with this person.</p><div class="source-links"><a href="${esc(p.source)}">Biography source ↗</a>${p.wikidataId?`<a href="https://www.wikidata.org/wiki/${esc(p.wikidataId)}">Structured data ↗</a>`:''}${p.imageSource?`<a href="${esc(p.imageSource)}">Portrait credit ↗</a>`:''}</div></section></article>${factSection}</div></div></main>`;
  const description = short(p.extract,155);
  const schema = '<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@type':'Person',name:p.title,jobTitle:p.role,description:p.extract,url:'https://popcornmovieshub.github.io/famcelbsbios/people/'+p.id+'.html',image:p.image?'https://popcornmovieshub.github.io/famcelbsbios/'+p.image:undefined,birthDate:d.birthDate||undefined,deathDate:d.deathDate||undefined,birthPlace:d.birthPlace?{'@type':'Place',name:d.birthPlace}:undefined,nationality:d.nationality?.length?d.nationality:undefined,sameAs:[p.source,...(p.wikidataId?['https://www.wikidata.org/wiki/'+p.wikidataId]:[])].filter(Boolean)})+'</script>';
  const og = p.image ? '<meta property="og:image" content="https://popcornmovieshub.github.io/famcelbsbios/'+esc(p.image)+'">' : '';
  await writeFile(join(root,'people',p.id+'.html'),shell(p.title+' Biography, Age, Family & Career | Famefolio',description,'../',body,schema,og));
 }
}
