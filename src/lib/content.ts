import { createReader } from '@keystatic/core/reader';
import config from '@/keystatic/config';

const posts = createReader(process.cwd(), config).collections.posts;

type Entry = NonNullable<Awaited<ReturnType<typeof posts.read<[{ resolveLinkedFiles: false }]>>>>;

function toArticle(slug: string, entry: Entry) {
  return { ...entry, slug, excerpt: entry.summary };
}

export async function getArticles() {
  const entries = await posts.all({ resolveLinkedFiles: false });
  return entries
    .map(({ slug, entry }) => toArticle(slug, entry))
    .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? '') || a.slug.localeCompare(b.slug));
}

export function articleSection(category: Entry['category']) {
  if (category === 'Wedstrijdverslagen') return '/wedstrijdverslagen';
  if (category === 'Transfernieuws') return '/transfernieuws';
  return '/articles';
}

export async function getEditorialArticles() {
  const articles = await getArticles();
  return articles.filter(article => articleSection(article.category) === '/articles');
}

export function getRaceReports(articles: Awaited<ReturnType<typeof getArticles>>) {
  // Automated report slugs start with the race date, including for later publications.
  const raceDate = (article: (typeof articles)[number]) =>
    article.slug.match(/^\d{4}-\d{2}-\d{2}(?=-)/)?.[0] ?? article.publishedAt ?? '';

  return articles
    .filter((article) => article.category === 'Wedstrijdverslagen')
    .sort((a, b) => raceDate(b).localeCompare(raceDate(a)));
}

export async function getArticleBySlug(slug: string) {
  const entry = await posts.read(slug, { resolveLinkedFiles: false });
  return entry ? toArticle(slug, entry) : null;
}
