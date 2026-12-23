import type { Metadata } from 'next';
import ArticleOverview from '@/components/article-overview';
import { getArticles } from '@/lib/content';

export const metadata: Metadata = {
  title: 'Wedstrijdverslagen | Cross Punt',
  description: 'Verslagen van UCI-veldritten bij de elitevrouwen en elitemannen.',
};

export default async function RaceReportsPage() {
  const articles = (await getArticles()).filter((article) => article.category === 'Wedstrijdverslagen');

  return (
    <ArticleOverview
      title="Wedstrijdverslagen"
      description="Verslagen van UCI-veldritten bij de elitevrouwen en elitemannen."
      articles={articles}
    />
  );
}
