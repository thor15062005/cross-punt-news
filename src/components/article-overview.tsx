import Link from 'next/link';
import ArticleCard from '@/components/article-card';
import type { getArticles } from '@/lib/content';

type ArticleOverviewProps = {
  title: string;
  description: string;
  articles: Awaited<ReturnType<typeof getArticles>>;
};

export default function ArticleOverview({ title, description, articles }: ArticleOverviewProps) {
  return (
    <>
      <header className="site-header">
        <div className="container site-header-inner">
          <Link href="/" className="brand" aria-label="Cross Punt home">
            <img src="/brand/logo.svg" alt="Cross Punt logo" className="brand-mark" />
            <span className="brand-text">Cross Punt</span>
          </Link>
          <nav className="site-nav" aria-label="Hoofdnavigatie">
            <Link href="/">Home</Link>
            <Link href="/articles">Artikelen</Link>
            <Link href="/wedstrijdverslagen">Wedstrijdverslagen</Link>
            <Link href="/about">Over ons</Link>
            {process.env.NODE_ENV === 'development' && <Link href="/keystatic">Keystatic</Link>}
          </nav>
        </div>
      </header>

      <main className="page-shell">
        <div className="container">
          <div className="page-intro">
            <h1>{title}</h1>
            <p>{description}</p>
          </div>

          <div className="grid grid-3">
            {articles.map((article) => (
              <ArticleCard key={article.slug} article={article} />
            ))}
          </div>
        </div>
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <span>© 2026 Cross Punt</span>
          <span>De toekomst van nieuws, lokaal en duidelijk.</span>
        </div>
      </footer>
    </>
  );
}
