import { readFile } from 'node:fs/promises';

const source = 'https://www.veldritkrant.be';
const normalize = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ').trim();
const slugify = text => normalize(text).replaceAll(' ', '-');
const plain = html => html.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&')
  .replace(/&(?:nbsp|ldquo|rdquo|lsquo|rsquo|quot|#\d+);/g, ' ').replace(/\s+/g, ' ').trim();

async function page(path) {
  const response = await fetch(source + path, { redirect: 'error', signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Veldritkrant HTTP ${response.status}`);
  return response.text();
}

export function parseTransfer(html, path) {
  const date = path.split('/')[2];
  if (!html.includes(`rel="canonical" href="${source + path}"`) ||
      !html.includes(date.split('-').reverse().join('-'))) return null;
  const title = plain(html.match(/<h1[^>]*>([^]*?)<\/h1>/i)?.[1] ?? '');
  const body = plain(html.split('id="detailimage"')[1]?.split('class="vk-delen"')[0] ?? '');
  if (!body || /gerucht|mogelijk|zou (?:kunnen |gaan )?|onderhandelingen|contractverlenging|verlengt|nieuwe naam|naamswijziging|blijft bij/i.test(title + ' ' + body)) return null;
  const match = title.match(/^([\p{L} .’'-]+?) (?:stapt over naar|trekt naar|tekent bij|verhuist naar|gaat naar|sluit aan bij|kiest voor|versterkt) (?:team )?([\p{L}\d .&’'-]+)$/iu);
  const welcome = title.match(/^([\p{L}\d .&’'-]+) verwelkomt ([\p{L} .’'-]+)$/iu);
  if (!match && !welcome) return null;
  const [, rider, team] = match ?? [null, welcome[2], welcome[1]];
  if (!rider.includes(' ') || !normalize(body).includes(normalize(rider)) ||
      !normalize(body).includes(normalize(team))) return null;
  const move = body.match(/(?:overstap|transfer|verhuizing|stapt|verhuist|komt over) (?:van|uit) ([\p{L}\d &’'-]{2,55}?) naar ([\p{L}\d &’'-]{2,55})[.,]/iu);
  if (!move || normalize(move[2]) !== normalize(team) || normalize(move[1]) === normalize(team)) return null;
  const previous = move[1];
  const year = body.match(/(?:tot (?:eind |en met )?|t\.?e\.?m\.? )(20\d{2})\b/i)?.[1];
  const start = body.match(/(?:vanaf|per|op) (\d{1,2} (?:januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december))\b/i)?.[1];
  return { rider, team, previous, year, start, body, date, url: source + path };
}

function story(move, results, events) {
  const { rider, team, previous, year, start, body, date, url } = move;
  const opening = `${rider} verruilt ${previous} ${start ? 'op ' + start + ' ' : ''}voor ${team}.`;
  const paragraphs = [opening];
  const details = [];
  if (year && Number(year) >= Number(date.slice(0, 4))) details.push(`De overeenkomst loopt tot eind ${year}.`);
  if (/veld(rijden|rit).*gravel|gravel.*veld(rijden|rit)/i.test(body) && /toeleggen|focus|toekomst/i.test(body)) {
    details.push(`${rider} wil zich bij de nieuwe ploeg vooral toeleggen op het veldrijden en gravel.`);
  }
  if (/debuteert .*nieuwe kleuren in Baal/i.test(body)) {
    details.push(`Het debuut in de kleuren van ${team} staat gepland voor de GP Sven Nys in Baal.`);
  }
  if (details.length) paragraphs.push(details.join(' '));
  const sources = [{ title: 'Transferbericht van Veldritkrant', url }];
  for (const event of [...events].reverse()) {
    const race = [event.women, event.men].find(entry => entry.date <= date && results[entry.id]?.rows
      .some(row => normalize(row.name) === normalize(rider) && /^\d+$/.test(row.position)));
    if (!race) continue;
    const table = results[race.id];
    const result = table.rows.find(row => normalize(row.name) === normalize(rider));
    const when = new Intl.DateTimeFormat('nl-BE', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(race.date));
    paragraphs.push(`Op ${when} eindigde ${rider} als ${result.position}e in de ${event.name}.`);
    sources.push({ title: 'Wedstrijduitslag', url: table.source });
    break;
  }
  return {
    slug: `transfer-${slugify(rider)}-${slugify(team)}`, photoSubject: rider, date,
    title: `${rider} trekt naar ${team}`, summary: opening + (details[0] ? ' ' + details[0] : ''),
    paragraphs, sources,
  };
}

export async function transferStories(day, files) {
  const index = await page('/nieuws');
  const paths = [...new Set([...index.matchAll(/href="(\/nieuws\/\d{4}-\d{2}-\d{2}\/[a-z0-9-]+)"/g)].map(m => m[1]))];
  if (!paths.length) throw new Error('Geen nieuwsberichten gevonden bij Veldritkrant.');
  const [results, calendar] = await Promise.all(['rider-results', 'calendar'].map(async name =>
    JSON.parse(await readFile(`content/${name}.json`, 'utf8'))));
  const published = await Promise.all(files.filter(file => file.endsWith('.mdoc')).map(file => readFile(`content/articles/${file}`, 'utf8')));
  const stories = [];
  const earliest = new Date(Date.parse(day) - 7 * 86400000).toISOString().slice(0, 10);
  for (const path of paths) {
    const date = path.split('/')[2];
    if (date > day || date < earliest || !/stapt-over|trekt-naar|tekent-bij|verhuist-naar|gaat-naar|sluit-aan-bij|kiest-voor|versterkt|verwelkomt/.test(path)) continue;
    if (published.some(text => text.includes(source + path))) continue;
    const move = parseTransfer(await page(path), path);
    if (!move) continue;
    const article = story(move, results, calendar.events);
    if (files.includes(article.slug + '.mdoc') || stories.some(item => item.slug === article.slug)) continue;
    if (published.some(text => text.includes('category: Transfernieuws') &&
        normalize(text).includes(normalize(move.rider)) && normalize(text).includes(normalize(move.team)))) continue;
    console.log(`Bevestigde transfer: ${move.rider} van ${move.previous} naar ${move.team}.`);
    stories.push(article);
  }
  return stories;
}
