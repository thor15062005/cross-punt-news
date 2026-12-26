import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { dailyTarget } from './daily-articles.mjs';

const articles = JSON.parse(await readFile('generated-cyclocross/installed.json', 'utf8'));
const preview = process.env.PREVIEW_DAY;
const testing = process.env.CHECK_BUILD === 'true';
const site = testing ? 'http://127.0.0.1:3100' : 'https://cross-punt-news.vercel.app';
if (testing && !preview && articles.length !== 1) throw new Error('Verwacht één extra artikel.');
if (preview && articles.length !== await dailyTarget(preview)) {
  throw new Error(`Het dagdoel voor ${preview} is niet gehaald.`);
}

async function appearsLive({ slug, name, section }) {
  const articlePath = `/articles/${slug}`;
  const paths = [section, articlePath, `/images/${name}`];
  const [overview, article, image] = await Promise.all(paths.map((path) =>
    fetch(site + path, { signal: AbortSignal.timeout(10_000) }),
  ));
  if (!overview.ok || !article.ok || !image.ok || !/^image\/(jpeg|png)\b/.test(image.headers.get('content-type') ?? '')) {
    return false;
  }
  const [listing, html, bytes] = await Promise.all([overview.text(), article.text(), image.arrayBuffer()]);
  if (!Buffer.from(bytes).equals(await readFile(`public/images/${name}`))) return false;
  if (testing && (!html.includes('creativecommons.org/licenses/') || !html.includes('Punten per manche'))) return false;
  return listing.includes(`href="${articlePath}"`) && html.includes(`/images/${name}`) &&
    html.includes('https://commons.wikimedia.org/wiki/');
}

for (let attempt = 0; attempt < 30; attempt++) {
  const checks = await Promise.allSettled(articles.map(appearsLive));
  if (checks.every((check) => check.status === 'fulfilled' && check.value)) {
    for (const { slug } of articles) console.log(`${testing ? 'Testbuild' : 'Live'}: ${site}/articles/${slug}`);
    process.exit(0);
  }
  await delay(10_000);
}
throw new Error('Vercel toont na de push nog niet alle artikels in de juiste rubriek met foto.');
