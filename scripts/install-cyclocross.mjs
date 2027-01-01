import { copyFile, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { publishedPhotos } from './article-photos.mjs';
import { belgianDay, dailyCeiling, dailyCount, dailyTarget } from './daily-articles.mjs';
import { installResults } from './calendar-results.mjs';
import { verifiedRaces } from './verified-races.mjs';
import { raceContext } from './race-story.mjs';
import { transferStories } from './transfer-stories.mjs';

const root = 'generated-cyclocross';
const site = 'https://cross-punt-news.vercel.app';
const slugs = JSON.parse(await readFile(`${root}/manifest.json`, 'utf8'));
const results = JSON.parse(await readFile(`${root}/results.json`, 'utf8'));
if (!Array.isArray(slugs) || slugs.length > 4 || new Set(slugs).size !== slugs.length) {
  throw new Error('Ongeldig publicatiemanifest.');
}

// GitHub artifacts omit empty directories when all covers are reused.
const imageNames = await readdir(`${root}/images`).catch(error => {
  if (error.code === 'ENOENT') return [];
  throw error;
});
const current = new Set(await readdir('content/articles'));
const installed = [];
const photos = await publishedPhotos();
if (!Array.isArray(results) || results.length > 4) throw new Error('Ongeldige kalenderuitslagen.');
const transfers = slugs.some(slug => slug.startsWith('transfer-'))
  ? await transferStories(belgianDay(), [...current]) : [];
const confirmed = results.length || slugs.some(slug => !slug.startsWith('veldritfeit-') && !slug.startsWith('transfer-'))
  ? await verifiedRaces(belgianDay(), [...current]) : [];
for (const result of results) {
  const match = confirmed.find(race => ['name', 'date', 'category', 'winner', 'pdf', 'slug']
    .every(key => race[key] === result[key]));
  if (!match) throw new Error('Uitslag niet bevestigd bij publicatie.');
}

for (const slug of slugs) {
  if (typeof slug !== 'string' || slug.length > 120 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new Error('Ongeldige artikelslug.');
  }
  const article = slug + '.mdoc';
  const transfer = slug.startsWith('transfer-');
  if (current.has(article) && (transfer || slug.startsWith('veldritfeit-'))) continue;
  const daily = slug.match(/^veldritfeit-(\d{4}-\d{2}-\d{2})-/);
  if (!daily && !transfer && !/^\d{4}-\d{2}-\d{2}-.+-elite-(vrouwen|mannen)$/.test(slug)) {
    throw new Error('Onbekend artikeltype.');
  }
  const extra = slugs.length === 1 && daily?.[1] === belgianDay() ? process.env.EXTRA_ARTICLE : '';
  if (daily) {
    const ceiling = dailyCeiling(daily[1], await dailyTarget(daily[1]), extra);
    if (dailyCount(current, daily[1]) >= ceiling) continue;
  }

  const uploaded = imageNames.find((image) => image === slug + '.jpg' || image === slug + '.png');
  const source = `${root}/articles/${article}`;
  if ((await stat(source)).size > 50_000 || (uploaded && (await stat(`${root}/images/${uploaded}`)).size > 10 * 1024 * 1024)) {
    throw new Error('Artikel of foto overschrijdt de publicatievoorwaarden.');
  }
  const text = await readFile(source, 'utf8');
  const name = text.match(/^hero: https:\/\/cross-punt-news\.vercel\.app\/images\/([a-z0-9-]+\.(?:jpg|png))$/m)?.[1];
  const caption = text.match(/^\*Archieffoto van .+$/m)?.[0];
  const subject = caption?.match(/^\*Archieffoto van (.+?)(?: in | uit |\.)/)?.[1];
  if (transfer) {
    const story = transfers.find(item => item.slug === slug);
    if (!story || subject !== story.photoSubject || !text.includes(story.sources[0].url) ||
        !text.includes(story.paragraphs.join('\n\n'))) {
      throw new Error('Transferbericht niet bevestigd bij publicatie.');
    }
  } else if (!daily) {
    const race = confirmed.find(result => result.slug === slug);
    if (!results.some(result => result.slug === slug)) throw new Error('Uitslag ontbreekt in het manifest.');
    const label = race?.secondary ? 'Uitslag op Cyclocross24' : 'Officiële uitslag';
    if (!race || !text.includes(`[${label}](${race.pdf})`) || subject !== race.winner ||
        (race.secondary && !text.includes(`[Wedstrijdverslag van de organisator](${race.source})`))) {
      throw new Error('Wedstrijdverslag zonder bevestigde uitslag of juiste winnaar.');
    }
  }
  const category = transfer ? 'Transfernieuws' : daily ? 'Nieuws' : 'Wedstrijdverslagen';
  if (!name || !subject || !text.includes(`\ncategory: ${category}\n`) || !text.includes(`\nhero: ${site}/images/${name}\n`) ||
      !text.includes('https://commons.wikimedia.org/wiki/') || !text.includes('creativecommons.org/licenses/')) {
    throw new Error('Rubriek, omslag of fotovermelding ontbreekt.');
  }
  const credit = text.match(/commons\.wikimedia\.org\/wiki\/(File(?::|%3A)[^\s)#?]+)/i);
  if (current.has(article)) {
    const original = await readFile(`content/articles/${article}`, 'utf8');
    if (uploaded || daily) continue;
    const context = await raceContext(confirmed.find(race => race.slug === slug));
    const addition = context && !original.includes(context) ? `\n\n${context}` : '';
    const withoutContext = addition ? text.replace(addition + '\n\n[Officiële uitslag]', '\n\n[Officiële uitslag]') : text;
    const added = withoutContext.match(/ · \[Wedstrijdverslag van de organisator\]\(https:\/\/[^\s)]+\)\n$/);
    if (withoutContext !== original && (!added || original.includes('[Wedstrijdverslag van de organisator]('))) continue;
    const originalBody = original.split('\n\n').slice(2).join('\n\n');
    const originalHeader = original.slice(0, -originalBody.length);
    if (withoutContext !== original && (!withoutContext.startsWith(originalHeader) ||
        !withoutContext.endsWith(originalBody.trimEnd() + added[0]))) continue;
  } else if (uploaded) {
    if (uploaded !== name || !credit || !photos.reserve(decodeURIComponent(credit[1]), await readFile(`${root}/images/${name}`))) {
      throw new Error(`Foto voor ${slug} is al gebruikt of heeft geen geldig bronbestand.`);
    }
    await copyFile(`${root}/images/${name}`, `public/images/${name}`);
  } else if (!photos.reuse(subject, name, caption)) {
    throw new Error(`Geen eerder geverifieerde foto met dezelfde bronvermelding voor ${slug}.`);
  }
  await copyFile(source, `content/articles/${article}`);
  current.add(article);
  installed.push({ slug, name, section: transfer ? '/transfernieuws' : daily ? '/articles' : '/wedstrijdverslagen' });
}
await installResults(results);
await writeFile(`${root}/installed.json`, JSON.stringify(installed));
