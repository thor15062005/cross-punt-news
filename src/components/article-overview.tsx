import ArticleCard from '@/components/article-card';
import SiteFrame from '@/components/site-frame';
import type { getArticles } from '@/lib/content';

type ArticleOverviewProps = {
  title: string;
  articles: Awaited<ReturnType<typeof getArticles>>;
};

export default function ArticleOverview({ title, articles }: ArticleOverviewProps) {
  return (
    <SiteFrame>
      <main className="container page-shell">
        <h1 className="page-title">{title}</h1>
        <div className="grid">
          {articles.map((article) => (
            <ArticleCard key={article.slug} article={article} />
          ))}
        </div>
      </main>
    </SiteFrame>
  );
}
