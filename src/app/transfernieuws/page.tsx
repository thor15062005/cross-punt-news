import type { Metadata } from 'next';
import ArticleOverview from '@/components/article-overview';
import { getArticles } from '@/lib/content';

export const metadata: Metadata = {
  title: 'Transfernieuws | Cross Punt',
  description: 'Bevestigde ploegwissels van veldrijders en veldrijdsters, met hun nieuwe ploeg en plannen voor het seizoen.',
};

export default async function TransferNewsPage() {
  const articles = (await getArticles()).filter(article => article.category === 'Transfernieuws');
  return <ArticleOverview title="Transfernieuws" articles={articles} />;
}
