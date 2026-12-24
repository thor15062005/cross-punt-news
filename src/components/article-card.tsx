import Link from 'next/link';
import Image from 'next/image';
import type { getArticles } from '@/lib/content';

type Article = Awaited<ReturnType<typeof getArticles>>[number];

const dateFormat = new Intl.DateTimeFormat('nl-BE', { day: 'numeric', month: 'long', timeZone: 'UTC' });

export function ArticleDate({ article }: { article: Article }) {
  const date = article.publishedAt;
  return date ? <time dateTime={date}>{dateFormat.format(new Date(date))}</time> : null;
}

export function ArticleImage({ article, priority = false }: { article: Article; priority?: boolean }) {
  if (!article.hero) return null;
  const src = article.hero.replace(/^https:\/\/cross-punt-news\.vercel\.app\/images\//, '/images/');
  return (
    <Image
      src={src}
      alt=""
      fill
      priority={priority}
      sizes={priority ? '(max-width: 800px) 100vw, 800px' : '(max-width: 600px) 100vw, 580px'}
      unoptimized={!src.startsWith('/images/')}
    />
  );
}

export default function ArticleCard({ article }: { article: Article }) {
  return (
    <article className="article-card">
      <Link href={`/articles/${article.slug}`}>
        {article.hero && <div className="article-card-image"><ArticleImage article={article} /></div>}
        <div className="article-card-body">
          <div className="meta"><span>{article.category}</span><ArticleDate article={article} /></div>
          <h3>{article.title}</h3>
          <p>{article.excerpt}</p>
        </div>
      </Link>
    </article>
  );
}
