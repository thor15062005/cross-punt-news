import { mkdir, readFile, readdir, writeFile, appendFile } from 'node:fs/promises';
import { dailyStories } from './daily-stories.mjs';
import { transferStories } from './transfer-stories.mjs';
import { publishedPhotos } from './article-photos.mjs';
import { belgianDay, dailyCeiling, dailyCount, dailyTarget } from './daily-articles.mjs';
import { verifiedRaces, watchRaces } from './verified-races.mjs';
import { raceStory, raceContext } from './race-story.mjs';

const day = process.env.PREVIEW_DAY || belgianDay();
const edition = process.env.EDITION;
const root = 'generated-cyclocross';
const site = 'https://cross-punt-news.vercel.app';
const noonSlot = process.env.NOON_PUBLICATION === 'true';
if (noonSlot && day !== '2026-12-26') {
  console.log('De eenmalige middagpublicatie is verlopen.');
  process.exit(0);
}

const categories = { daily: 'Nieuws', races: 'Wedstrijdverslagen', transfers: 'Transfernieuws' };
if (!Object.hasOwn(categories, edition)) throw new Error('Onbekende rubriek.');
if (process.env.PREVIEW_DAY && (edition !== 'daily' || !/^\d{4}-\d{2}-\d{2}$/.test(day))) {
  throw new Error('Ongeldige testdatum voor dagartikels.');
}
const existing = (await readdir('content/articles')).filter((name) => name.endsWith('.mdoc'));
const count = dailyCount(existing, day);
const target = edition === 'daily' ? await dailyTarget(day) : 0;
const slot = process.env.DAILY_SLOT;
// Later scheduled editions can still fill the missing fourth article on this date.
const noonPublication = noonSlot || (day === '2026-12-26' && edition === 'daily' &&
  process.env.GITHUB_EVENT_NAME === 'schedule' && slot !== 'morning');
const limit = slot === 'morning' ? 1 : slot === 'afternoon' ? target - 1 : target;
const extra = noonPublication ? 'noon' : process.env.EXTRA_ARTICLE;
const ceiling = dailyCeiling(day, target, extra);
const remaining = ceiling > target ? Math.min(1, ceiling - count) : limit - count;
if (edition === 'daily') {
  console.log(`Dagdoel: ${target}. Al gepubliceerd: ${count}. Doel voor deze ronde: ${ceiling > target ? ceiling : limit}.`);
  if (remaining <= 0) {
    console.log('Het publicatiedoel voor deze ronde is bereikt.');
    process.exit(0);
  }
}
const searchDeadline = AbortSignal.timeout(12 * 60_000);

function requestTimeout(milliseconds) {
  return AbortSignal.any([searchDeadline, AbortSignal.timeout(milliseconds)]);
}

function safeText(value) {
  return value.trim().replace(/\s+/g, ' ').replace(/[<>{}\[\]`\\]/g, '');
}

const photos = await publishedPhotos();

async function getPhoto(subject, preferredTitle) {
  if (typeof subject !== 'string' || subject.length > 100 || !/^[\p{L}][\p{L} .’'-]+ [\p{L}][\p{L} .’'-]*$/u.test(subject)) return null;
  const headers = { 'user-agent': 'CrossPuntNews/1.0 (https://cross-punt-news.vercel.app)' };
  const lookup = async (query) => {
    const response = await fetch(`https://commons.wikimedia.org/w/api.php?${query}`, { headers, signal: requestTimeout(15_000) });
    if (!response.ok) throw new Error(`Wikimedia gaf HTTP ${response.status}.`);
    return Object.values((await response.json()).query?.pages ?? {});
  };
  const imageParameters = {
    action: 'query', format: 'json', prop: 'imageinfo', iiprop: 'url|mime|extmetadata|size', iiurlwidth: '1280',
  };
  if (typeof preferredTitle === 'string' && !photos.hasTitle(preferredTitle) && /^File:[^\r\n]+\.(jpe?g|png)$/i.test(preferredTitle)) {
    const [page] = await lookup(new URLSearchParams({ ...imageParameters, titles: preferredTitle, redirects: '1' }));
    const preferred = page && await readPhoto(page, subject, headers);
    if (preferred) return preferred;
  }
  const query = new URLSearchParams({
    ...imageParameters, generator: 'search', gsrnamespace: '6',
    gsrsearch: `"${subject}" filetype:bitmap`, gsrlimit: '40',
  });
  const category = name => new URLSearchParams({
    ...imageParameters, generator: 'categorymembers', gcmtitle: `Category:${name}`,
    gcmtype: 'file', gcmlimit: '40',
  });
  const rider = subject.replace(/\b(Van|De|Der|Den)\b/g, part => part.toLowerCase());
  const year = Number(day.slice(0, 4));
  const categories = [rider, ...[0, 1, 2, 3].map(offset => `${rider} in ${year - offset}`)];
  const checked = new Set();
  for (const params of [query, ...categories.map(category)]) {
    const pages = await lookup(params);
    for (const page of pages.sort((left, right) => left.index - right.index)) {
      if (checked.has(page.title)) continue;
      checked.add(page.title);
      const photo = await readPhoto(page, subject, headers);
      if (photo) return photo;
    }
  }
  return null;
}

function normalizeName(value) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

async function readPhoto(page, subject, headers) {
  if (!page?.title || photos.hasTitle(page.title)) return null;
  const info = page.imageinfo?.[0];
  if (!info || info.extmetadata?.Restrictions?.value) return null;
  const nameParts = normalizeName(subject).split(' ');
  const caption = [page.title, info.extmetadata?.ImageDescription?.value ?? '']
    .map((item) => normalizeName(item.replace(/<[^>]*>/g, ' ')));
  if (!caption.some((text) => [nameParts.join(' '), [...nameParts].reverse().join(' ')].some((name) =>
    ` ${text} `.includes(` ${name} `),
  ))) return null;
  const license = info.extmetadata?.LicenseShortName?.value;
  const licenseUrl = info.extmetadata?.LicenseUrl?.value;
  const artist = info.extmetadata?.Artist?.value?.replace(/<[^>]*>/g, '').trim();
  if (!artist || !/^CC BY(?:-SA)? [234]\.0$/.test(license ?? '') ||
      !/^https?:\/\/creativecommons\.org\/licenses\/(by|by-sa)\/[234]\.0\/?$/.test(licenseUrl ?? '')) return null;
  const url = new URL(info.url);
  if (url.protocol !== 'https:' || url.hostname !== 'upload.wikimedia.org' || !url.pathname.startsWith('/wikipedia/commons/')) return null;
  let download = url;
  if (info.size > 10 * 1024 * 1024) {
    if (!info.thumburl) return null;
    const thumb = new URL(info.thumburl);
    const path = url.pathname.replace('/wikipedia/commons/', '/wikipedia/commons/thumb/');
    if (thumb.origin !== 'https://thumb.wikimedia.org' || !thumb.pathname.startsWith(path + '/')) return null;
    download = thumb;
  }
  const image = await fetch(download, { headers, redirect: 'error', signal: requestTimeout(20_000) });
  if (!image.ok) return null;
  const bytes = Buffer.from(await image.arrayBuffer());
  const extension = info.mime === 'image/jpeg' && bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex')) ? 'jpg'
    : info.mime === 'image/png' && bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) ? 'png' : null;
  if (!extension || bytes.length > 10 * 1024 * 1024) return null;
  if (!photos.reserve(page.title, bytes)) return null;
  return { bytes, extension, artist: safeText(artist), license, licenseUrl, title: page.title };
}

function slugify(value) {
  return normalizeName(value).split(' ').join('-').slice(0, 75).replace(/-$/, '');
}

const written = [];
const results = [];
async function writeArticle(slug, article, sources, reuse = false) {
  const photo = reuse ? photos.reuse(article.photoSubject) : await getPhoto(article.photoSubject, article.photo).catch(error => {
    console.log(`Foto voor ${slug} niet beschikbaar (${error.name}).`);
    return null;
  });
  if (!photo) {
    console.log(`Geen ${reuse ? 'herbruikbare' : 'nieuwe'} foto voor ${slug}.`);
    return;
  }
  const filename = photo.file ?? `${slug}.${photo.extension}`;
  const credit = photo.credit ?? `*Archieffoto van ${safeText(article.photoSubject)}. [${photo.artist} via Wikimedia Commons](https://commons.wikimedia.org/wiki/${encodeURIComponent(photo.title.replaceAll(' ', '_'))}), [${photo.license}](${photo.licenseUrl}).*`;
  const content = [
    '---', `title: ${JSON.stringify(safeText(article.title))}`, `summary: ${JSON.stringify(safeText(article.summary))}`,
    'author: Redactie Cross Punt', `category: ${categories[edition]}`,
    `publishedAt: ${article.date ?? day}`, `readTime: ${article.readTime ?? 1}`, `hero: ${site}/images/${filename}`, '---', '',
    credit, '', article.paragraphs.map(safeText).join('\n\n'), '',
    sources.map(({ title, url }) => `[${safeText(title)}](${url})`).join(' · '), '',
  ].join('\n');

  await mkdir(`${root}/articles`, { recursive: true });
  await mkdir(`${root}/images`, { recursive: true });
  await writeFile(`${root}/articles/${slug}.mdoc`, content);
  if (reuse) console.log(`Eerder gebruikte foto voor ${slug}: ${filename}`);
  else await writeFile(`${root}/images/${filename}`, photo.bytes);
  written.push(slug);
}

if (edition === 'transfers') {
  const stories = await transferStories(day, existing);
  for (const reuse of [false, true]) {
    for (const story of stories) {
      if (searchDeadline.aborted || written.length >= 4) break;
      if (!written.includes(story.slug)) await writeArticle(story.slug, story, story.sources, reuse);
    }
  }
  if (!written.length) {
    console.log('Geen nieuwe bevestigde ploegwissel met een geschikte foto.');
    process.exit(0);
  }
}

if (edition === 'races') {
  const races = ['schedule', 'workflow_run'].includes(process.env.GITHUB_EVENT_NAME)
    ? await watchRaces(day, existing)
    : await verifiedRaces(day, existing);
  for (const race of races.slice(0, 4)) {
    const { name, date, category, winner, pdf, source } = race;
    const story = await raceStory(race).catch(error => {
      console.log(`Wedstrijdverloop voor ${race.slug} niet beschikbaar: ${error.message}`);
      return null;
    });
    const context = await raceContext(race);
    if (race.report) {
      const original = await readFile(`content/articles/${race.slug}.mdoc`, 'utf8');
      const body = race.paragraphs.map(safeText).join('\n\n');
      let updated = original;
      if (story && original.includes(body) && original.includes(`[Officiële uitslag](${pdf})`) &&
          !original.includes('[Wedstrijdverslag van de organisator](')) {
        updated = original.replace(body, story.details.map(safeText).join('\n\n') + '\n\n' + body)
          .trimEnd() + ` · [Wedstrijdverslag van de organisator](${story.url})\n`;
      }
      if (context && !original.includes(context) && original.includes('[Wedstrijdinformatie](')) {
        updated = updated.replace('\n\n[Officiële uitslag]', `\n\n${context}\n\n[Officiële uitslag]`);
      }
      if (updated !== original) {
        await mkdir(`${root}/articles`, { recursive: true });
        await writeFile(`${root}/articles/${race.slug}.mdoc`, updated);
        written.push(race.slug);
      }
    } else {
      const article = { ...race, photoSubject: winner };
      const sources = [
        { title: race.secondary ? 'Uitslag op Cyclocross24' : 'Officiële uitslag', url: pdf },
        ...(source === pdf ? [] : [{ title: race.secondary ? 'Wedstrijdverslag van de organisator' : 'Wedstrijdinformatie', url: source }]),
      ];
      if (story) {
        const place = race.place === 'Namur' ? 'Namen' : race.place;
        const [first, second, third] = race.podium;
        const gap = seconds => seconds === 0 ? 'in dezelfde tijd'
          : seconds === 1 ? 'op één seconde'
          : seconds < 60 ? `op ${seconds} seconden`
          : `op ${Math.floor(seconds / 60)} min ${seconds % 60} sec`;
        const time = first.time.replace(/^00:/, '');
        article.paragraphs = [...story.details,
          `${first.name.replace(' Van ', ' van ')} bereikte de finish in ${place} na ${time}. ${second.name} werd tweede ${gap(race.gaps[0])}. ${third.name} eindigde als derde ${gap(race.gaps[1])}.`];
        article.title = article.title.replace(' in Namur ', ' in Namen ').replace(' Van ', ' van ');
        article.summary = story.details[0];
        if (story.url !== source) sources.push({ title: 'Wedstrijdverslag van de organisator', url: story.url });
      }
      if (context) article.paragraphs.push(context);
      if (article.paragraphs.join(' ').split(/\s+/).length > 180) article.readTime = 2;
      await writeArticle(race.slug, article, sources);
      if (!written.includes(race.slug)) await writeArticle(race.slug, article, sources, true);
    }
    if (!race.report || !race.winner || written.includes(race.slug)) {
      results.push({ name, date, category, winner, pdf, slug: race.slug });
    }
  }
}

if (edition === 'daily') {
  const subjects = new Set();
  const recent = new Date(Date.parse(day) - 2 * 86400000).toISOString().slice(0, 10);
  for (const file of existing.filter(file => file.startsWith('veldritfeit-') && file.slice(12, 22) >= recent)) {
    const text = await readFile(`content/articles/${file}`, 'utf8');
    const name = text.match(/\*Archieffoto van (.+?)(?: in |\.)/)?.[1];
    if (name) subjects.add(normalizeName(name));
  }
  const stories = await dailyStories(day);
  for (const reuse of [false, true]) {
    for (const story of stories) {
      if (searchDeadline.aborted || written.length >= remaining) break;
      const topic = slugify(story.key);
      const subject = normalizeName(story.photoSubject);
      if (subjects.has(subject) || existing.some(file => file.endsWith(`-${topic}.mdoc`))) continue;
      const slug = `veldritfeit-${day}-${topic}`;
      await writeArticle(slug, story, story.sources, reuse);
      if (written.includes(slug)) subjects.add(subject);
    }
  }
}
if (edition === 'daily' && written.length < remaining) {
  console.log(`Nog ${remaining - written.length} artikel(s) nodig. De volgende ronde vult het dagdoel aan.`);
}
if (!written.length && !results.length) {
  if (edition === 'daily') throw new Error('Geen nieuw onderwerp met geverifieerde punten en een bruikbare foto.');
  console.log('Geen nieuw artikel met voldoende bronnen en een herbruikbare foto.');
  process.exit(0);
}
await mkdir(root, { recursive: true });
await writeFile(`${root}/results.json`, JSON.stringify(results));
await writeFile(`${root}/manifest.json`, JSON.stringify(written));
await appendFile(process.env.GITHUB_OUTPUT, `prepared=true\nextra=${extra || 'false'}\n`);
console.log(`${written.length} artikel(s) en ${results.length} kalenderuitslagen klaar voor de build.`);
