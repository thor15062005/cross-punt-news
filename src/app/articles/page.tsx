import ArticleOverview from '@/components/article-overview';
import { getEditorialArticles } from '@/lib/content';

export default async function ArticlesPage() {
  return (
    <ArticleOverview
      title="Artikelen"
      articles={await getEditorialArticles()}
    />
  );
}
