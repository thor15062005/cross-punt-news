import type { Metadata } from 'next';
import ArticleOverview from '@/components/article-overview';
import { getArticles, getRaceReports } from '@/lib/content';

export const metadata: Metadata = {
  title: 'Wedstrijdverslagen | Cross Punt',
  description: 'Verslagen van UCI-veldritten bij de elitevrouwen en elitemannen.',
};

export default async function RaceReportsPage() {
  const articles = getRaceReports(await getArticles());

  return (
    <ArticleOverview
      title="Wedstrijdverslagen"
      description="Verslagen van UCI-veldritten bij de elitevrouwen en elitemannen."
      articles={articles}
    />
  );
}
