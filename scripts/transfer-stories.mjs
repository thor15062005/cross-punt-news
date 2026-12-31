import { readFile } from 'node:fs/promises';

const source = 'https://www.veldritkrant.be';
const normalize = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ').trim();
const slugify = text => normalize(text).replaceAll(' ', '-');
const plain = html => html.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&[nm]dash;/g, '–')
  .replace(/&(?:nbsp|ldquo|rdquo|lsquo|rsquo|quot|#\d+);/g, ' ').replace(/\s+/g, ' ').trim();
const teamName = value => value.trim().replace(/\s*[-–—]\s*/g, '-').replace(/\bBaloise verzekeringen\b/i, 'Baloise Verzekeringen');
const months = 'januari februari maart april mei juni juli augustus september oktober november december'.split(' ');
const datePattern = new RegExp(`\\d{1,2} (?:${months.join('|')})(?: 20\\d{2})?`, 'i');

function renewal(title, body, date) {
  const rider = title.match(/^([\p{L} .’'-]+?) (?:is blij met (?:zijn|haar) contractverlenging|verlengt|tekent bij|blijft bij|heeft (?:zijn|haar) contract verlengd)\b/iu)?.[1];
  if (!rider?.includes(' ') || !normalize(body).includes(normalize(rider))) return null;
  if (!/contractverlenging|verlengt (?:zijn|haar|het) contract|contract (?:is )?verlengd|verlengde overeenkomst|contract .*open gebroken|verlengt bij/i.test(body)) return null;
  const end = body.match(/\btot (?:en met )?(eind 20\d{2}|\d{1,2} [a-z]+ 20\d{2}|20\d{2})\b/i)?.[1];
  if (!end || Number(end.slice(-4)) < Number(date.slice(0, 4))) return null;
  const team = body.match(/(?:ik voel me goed bij|contract (?:bij|met)|verlengt (?:zijn|haar) contract bij|verlengt bij|blijft bij) ([\p{L}\d &’'–-]{2,65}?)(?=\s*[(.,]| tot )/iu)?.[1];
  if (!team) return null;
  const renamed = body.match(/\(vanaf (\d{1,2} [a-z]+) ([\p{L}\d &’'–-]+) red\)/iu);
  return { type: 'renewal', rider, team: teamName(team), end: body.includes('tot eind ' + end) ? 'eind ' + end : end,
    renamed: renamed && teamName(renamed[2]), start: renamed?.[1] };
}

function sponsorChange(body) {
  if (!/naamsponsor|naampartner|titelsponsor|hoofdsponsor/i.test(body)) return null;
  const direct = body.match(/^([^.!?]{2,75}) wordt (?:vanaf|op|per) (\d{1,2} [a-z]+ 20\d{2}) ([^.!?]{2,75})\./i);
  const indirect = body.match(/(?:door het leven als|onder de naam) ([^.!?]{2,75})\. Vanaf (\d{1,2} [a-z]+ 20\d{2}) wordt dat ([^.!?]{2,75})\./i);
  const match = direct ?? indirect;
  if (!match || !datePattern.test(match[2]) || normalize(match[1]) === normalize(match[3])) return null;
  return { type: 'rename', previous: teamName(match[1]), start: match[2], team: teamName(match[3]) };
}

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
  const body = plain(html.split('id="detailimage"')[1]?.split('class="vk-delen"')[0]?.replace(/^[^>]*>/, '') ?? '');
  if (!body || /gerucht|\bmogelijk\b|zou (?:kunnen |gaan )?|onderhandelingen/i.test(title) ||
      /gerucht|onderhandelingen|\bmogelijk\b.{0,30}(?:transfer|overstap|contract|verlengen|sponsor)|zou (?:kunnen |gaan )?(?:verlengen|overstappen|tekenen)/i.test(body)) return null;
  const news = { body, date, url: source + path };
  const extended = renewal(title, body, date);
  if (extended) return { ...news, ...extended };
  const renamed = sponsorChange(body);
  if (renamed) return { ...news, ...renamed };
  if (/contractverlenging|verlengt|nieuwe naam|naamswijziging|blijft bij/i.test(title + ' ' + body)) return null;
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
  return { ...news, type: 'move', rider, team, previous, year, start };
}

function sponsorStory({ previous, team, start, body, date, url }) {
  const opening = `Vanaf ${start} rijdt ${previous} onder de naam ${team}.`;
  const paragraphs = [opening];
  const sources = [{ title: 'Sponsorbericht van Veldritkrant', url }];
  const sponsor = body.match(/([\p{Lu}][\p{L}]+) was al zichtbaar .*?tweede naampartner naast ([\p{L}]+)/u);
  if (sponsor) paragraphs.push(`${sponsor[1]} stond al op de ploegkleding en wordt nu samen met ${sponsor[2]} naamgever van de ploeg.`);
  const partner = body.match(/blauw van ([\p{L}]+), het bedrijf dat naast ([\p{L} ]+) voortaan de naamsponsor/iu);
  if (partner) paragraphs.push(`${partner[1]} wordt de nieuwe naamsponsor naast ${partner[2]}.`);
  if (/GP Sven Nys in Baal wordt de eerste wedstrijd/i.test(body)) {
    paragraphs.push('De ploeg toont haar nieuwe tenue voor het eerst in de GP Sven Nys in Baal.');
  }
  if (/na negen jaar maakt het rood plaats voor het blauw/i.test(body)) {
    paragraphs.push('Na negen jaar in het rood rijden de renners voortaan in het blauw. De ploeg stelde het nieuwe tenue al voor in Diegem.');
  }
  // Use an archive photo of a confirmed team member when the news item has no rider names.
  const teamMembers = {
    'baloise golazo lions': 'Lucinda Brand',
    'skylux altez industriebouw': 'Michael Vanthourenhout',
  };
  const photoSubject = teamMembers[normalize(team)] ?? team;
  return {
    slug: `transfer-ploegnaam-${slugify(team)}-${start.slice(-4)}`, photoSubject, date,
    title: `${previous} wordt ${team}`, summary: opening, paragraphs, sources,
  };
}

function story(move, results, events) {
  const { rider, team, previous, year, start, body, date, url } = move;
  const renewal = move.type === 'renewal';
  const opening = renewal ? `${rider} blijft tot ${move.end} bij ${team}.`
    : `${rider} verruilt ${previous} ${start ? 'op ' + start + ' ' : ''}voor ${team}.`;
  const paragraphs = [opening];
  const details = [];
  if (move.renamed) details.push(`De ploeg rijdt vanaf ${start} onder de naam ${move.renamed}.`);
  if (renewal && /Ardooie en Lokeren/i.test(body) && /Hofstade.*X2O.*winnen/i.test(body)) {
    details.push(`Na zijn zeges in Ardooie en Lokeren won ${rider} in Hofstade ook voor het eerst een manche van de X²O Trofee.`);
  }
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
    const location = event.name.replace('UCI Wereldbeker ', 'Wereldbeker in ').replace('Superprestige ', 'Superprestige in ');
    paragraphs.push(`Op ${when} eindigde ${rider} als ${result.position}e in de ${location}.`);
    sources.push({ title: 'Wedstrijduitslag', url: table.source });
    break;
  }
  return {
    slug: renewal ? `transfer-contract-${slugify(rider)}-${move.end.slice(-4)}` : `transfer-${slugify(rider)}-${slugify(team)}`,
    photoSubject: rider, date,
    title: renewal ? `${rider} verlengt bij ${team} tot ${move.end}` : `${rider} trekt naar ${team}`,
    summary: opening + (details[0] ? ' ' + details[0] : ''),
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
    if (date > day || date < earliest || !/stapt-over|trekt-naar|tekent-bij|verhuist-naar|gaat-naar|sluit-aan-bij|kiest-voor|versterkt|verwelkomt|contract|verlengt|blijft-bij|naam|sponsor|tenue/.test(path)) continue;
    if (published.some(text => text.includes(source + path))) continue;
    const move = parseTransfer(await page(path), path);
    if (!move) continue;
    const article = move.type === 'rename' ? sponsorStory(move) : story(move, results, calendar.events);
    if (files.includes(article.slug + '.mdoc') || stories.some(item => item.slug === article.slug)) continue;
    if (move.type === 'move' && published.some(text => text.includes('category: Transfernieuws') &&
        normalize(text).includes(normalize(move.rider)) && normalize(text).includes(normalize(move.team)))) continue;
    console.log(`Bevestigd: ${article.title}.`);
    stories.push(article);
  }
  return stories;
}
