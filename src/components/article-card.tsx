import Link from 'next/link';
import type { getArticles } from '@/lib/content';

type Article = Awaited<ReturnType<typeof getArticles>>[number];

export default function ArticleCard({ article }: { article: Article }) {
  return (
    <article className="article-card">
      <div className="article-card-image" style={{ backgroundImage: `url(${article.hero})` }} />
      <div className="article-card-body">
        <div className="meta">
          <span>{article.category}</span>
          <span>{article.publishedAt}</span>
          <span>{article.readTime} min</span>
        </div>
        <h3>
          <Link href={`/articles/${article.slug}`}>{article.title}</Link>
        </h3>
        <p>{article.excerpt}</p>
      </div>
    </article>
  );
}
