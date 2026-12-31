import type { Metadata } from 'next';
import ArticleOverview from '@/components/article-overview';
import { getArticles } from '@/lib/content';

export const metadata: Metadata = {
  title: 'Transfernieuws | Cross Punt',
  description: 'Bevestigde ploegwissels, contractverlengingen en nieuwe ploegnamen in het veldrijden.',
};

export default async function TransferNewsPage() {
  const articles = (await getArticles()).filter(article => article.category === 'Transfernieuws');
  return <ArticleOverview title="Transfernieuws" articles={articles} />;
}
