import ArticleOverview from '@/components/article-overview';
import { getEditorialArticles } from '@/lib/content';

export default async function ArticlesPage() {
  return (
    <ArticleOverview
      title="Een overzicht van de laatste verhalen"
      description="Van AI en mediatransformatie tot de rol van data in lokale journalistiek: hier staan onze vaste thema's centraal."
      articles={await getEditorialArticles()}
    />
  );
}
