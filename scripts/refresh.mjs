import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { renderSite } from './render.mjs';

const run = promisify(execFile);
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const curated = JSON.parse(await readFile(join(root, 'people.json'), 'utf8'));
const previous = await readFile(join(root, 'profiles.json'), 'utf8').then(JSON.parse).catch(() => ({ profiles: [] }));
const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const psQuote = s => "'" + s.replace(/'/g, "''") + "'";
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const ps = async command => (await run('powershell', ['-NoProfile', '-Command',
  "[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new(); $ProgressPreference='SilentlyContinue'; " + command
], { maxBuffer: 32 * 1024 * 1024, timeout: 60000, encoding: 'utf8' })).stdout;

async function getJson(url) {
  let data;
  if (process.platform === 'win32') {
    data = JSON.parse((await ps('Invoke-RestMethod -UserAgent "Famefolio/1.0 (biography directory)" -Uri ' + psQuote(url) + ' | ConvertTo-Json -Depth 20 -Compress')).replace(/^\uFEFF/, ''));
  } else {
    const res = await fetch(url, { headers: { 'User-Agent': 'Famefolio/1.0 (biography directory)' }, signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    data = await res.json();
  }
  if (data.error) throw new Error(data.error.info || data.error.code);
  return data;
}
async function saveImage(url, target) {
  try {
    if (process.platform === 'win32') {
      await ps('Invoke-WebRequest -UseBasicParsing -Uri ' + psQuote(url) + ' -OutFile ' + psQuote(target));
    } else {
      const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) return false;
      await writeFile(target, Buffer.from(await res.arrayBuffer()));
    }
    return true;
  } catch { return false; }
}
function api(base, params) { return base + '?' + new URLSearchParams(params); }
const wiki = 'https://en.wikipedia.org/w/api.php';
const occupations = {
  Q33999: ['Film','Actor'], Q10800557: ['Film','Film actor'], Q2526255: ['Film','Film director'],
  Q177220: ['Music','Singer'], Q639669: ['Music','Musician'], Q488205: ['Music','Singer-songwriter'],
  Q36834: ['Music','Composer'], Q2252262: ['Music','Dancer'],
  Q2066131: ['Sports','Athlete'], Q937857: ['Sports','Footballer'], Q12299841: ['Sports','Cricketer'],
  Q10833314: ['Sports','Tennis player'], Q10833354: ['Sports','Basketball player'],
  Q901: ['Pioneers','Scientist'], Q36180: ['Pioneers','Writer'], Q82955: ['Pioneers','Politician']
};
async function discover() {
  const date = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10).replaceAll('-', '/');
  const top = await getJson('https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia.org/all-access/' + date);
  const titles = (top.items?.[0]?.articles || []).map(a => a.article)
    .filter(t => !t.includes(':') && t !== 'Main_Page').slice(0, 100).map(t => t.replaceAll('_', ' '));
  const found = [];
  const known = new Set(curated.map(p => slug(p.title)));
  for (let i = 0; i < titles.length && found.length < 6; i += 25) {
    await delay(1700);
    const data = await getJson(api('https://www.wikidata.org/w/api.php', {
      action:'wbgetentities', sites:'enwiki', titles:titles.slice(i, i + 25).join('|'),
      props:'claims|sitelinks', sitefilter:'enwiki', format:'json'
    }));
    for (const entity of Object.values(data.entities || {})) {
      const title = entity.sitelinks?.enwiki?.title;
      const claims = entity.claims || {};
      const values = prop => (claims[prop] || []).map(c => c.mainsnak?.datavalue?.value?.id);
      if (!title || known.has(slug(title)) || !values('P31').includes('Q5')) continue;
      const occupation = values('P106').find(id => occupations[id]);
      if (!occupation) continue;
      const [category, role] = occupations[occupation];
      found.push({ title, category, role });
      known.add(slug(title));
      if (found.length === 6) break;
    }
  }
  return found;
}
let trending = [];
try { trending = await discover(); }
catch (err) { console.warn('Daily discovery unavailable; using curated profiles:', err.message); }
const people = [...curated, ...trending];
await mkdir(join(root, 'images'), { recursive: true });
const profiles = [];
for (let i = 0; i < people.length; i += 8) {
  const batch = people.slice(i, i + 8);
  const params = {
    action:'query', format:'json', redirects:'1', titles:batch.map(p => p.title).join('|'),
    prop:'extracts|pageimages|info', exintro:'1', explaintext:'1', exlimit:'max',
    piprop:'thumbnail|name', pithumbsize:'900', inprop:'url'
  };
  let data;
  for (let attempt = 0; attempt < 3; attempt++) {
    try { data = await getJson(api(wiki, params)); break; }
    catch (err) {
      console.warn('Batch request:', err.message);
      await delay(3000 * (attempt + 1));
    }
  }
  const pages = Object.values(data?.query?.pages || {});
  const aliases = new Map([...(data?.query?.normalized || []), ...(data?.query?.redirects || [])].map(x => [x.from, x.to]));
  for (const person of batch) {
    let title = person.title;
    for (let j = 0; j < 5 && aliases.has(title); j++) title = aliases.get(title);
    const page = pages.find(p => p.title === title);
    const id = slug(person.title);
    const old = previous.profiles.find(p => p.id === id);
    if (!page?.extract) {
      if (old) profiles.push(old);
      continue;
    }
    const photoUrl = page.thumbnail?.source?.split('?')[0];
    const ext = photoUrl?.match(/\.(jpe?g|png|webp|gif)$/i)?.[1]?.toLowerCase() || 'jpg';
    const imagePath = 'images/' + id + '.' + ext;
    const imageSource = page.pageimage ? 'https://en.wikipedia.org/wiki/File:' + encodeURIComponent(page.pageimage) : '';
    let image = '';
    if (old?.imageSource === imageSource && old.image) {
      try { await access(join(root, old.image)); image = old.image; } catch {}
    }
    if (!image && photoUrl && await saveImage(photoUrl, join(root, imagePath))) image = imagePath;
    profiles.push({ ...person, id, title:page.title, extract:page.extract, source:page.fullurl, image, imageSource });
    console.log('Prepared ' + page.title);
  }
  await delay(1700);
}
if (profiles.length < Math.max(8, Math.floor(previous.profiles.length * 0.8))) {
  throw new Error('Too few profiles retrieved; keeping the existing site.');
}
const updated = new Date().toISOString().slice(0, 10);
await writeFile(join(root, 'profiles.json'), JSON.stringify({ updated, profiles }, null, 2));
await renderSite(root, { updated, profiles }, process.argv.includes('--initial'));
console.log('Published ' + profiles.length + ' local profiles.');
