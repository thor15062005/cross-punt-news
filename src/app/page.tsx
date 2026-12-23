import Link from 'next/link';
import ArticleCard from '@/components/article-card';
import { getArticles } from '@/lib/content';

export default async function HomePage() {
  const articles = await getArticles();
  const [lead, ...rest] = articles.filter((article) => article.category !== 'Wedstrijdverslagen').slice(0, 3);
  const recentRaceReports = articles.filter((article) => article.category === 'Wedstrijdverslagen').slice(0, 2);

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

      <main>
        <section className="hero">
          <div className="container hero-shell">
            <div>
              <p className="eyebrow">Media, technologie & urban life</p>
              <h1 className="display">Nieuws dat waarde toevoegt.</h1>
              <p className="lede">
                Cross Punt volgt de veranderingen in onze digitale samenleving: van AI en nieuwsproductie tot de lokale economie van vertrouwen.
              </p>
              <Link href="/articles" className="primary-action">Bekijk alle artikelen</Link>
            </div>
            <div className="hero-visual" aria-label="Nieuwsbeeld" />
          </div>
        </section>

        {rest.length > 0 && <section className="page-shell">
          <div className="container">
            <div className="section-header">
              <h2>Featured</h2>
              <Link href="/articles">Alle verhalen</Link>
            </div>

            <div className="grid grid-3">
              {rest.map((article) => (
                <ArticleCard key={article.slug} article={article} />
              ))}
            </div>
          </div>
        </section>}

        {lead && <section className="page-shell">
          <div className="container">
            <div className="section-header">
              <h2>Vandaag bij Cross Punt</h2>
            </div>

            <div className="article-card">
              <div className="article-card-image" style={{ backgroundImage: `url(${lead.hero})` }} />
              <div className="article-card-body">
                <div className="meta">
                  <span>{lead.category}</span>
                  <span>{lead.publishedAt}</span>
                  <span>{lead.readTime} min</span>
                </div>
                <h3>
                  <Link href={`/articles/${lead.slug}`}>{lead.title}</Link>
                </h3>
                <p>{lead.excerpt}</p>
              </div>
            </div>
          </div>
        </section>}
        {recentRaceReports.length > 0 && (
          <section className="page-shell" aria-labelledby="latest-race-reports">
            <div className="container">
              <div className="section-header">
                <h2 id="latest-race-reports">Recente wedstrijdverslagen</h2>
                <Link href="/wedstrijdverslagen">Alle wedstrijdverslagen</Link>
              </div>

              <div className="grid grid-2">
                {recentRaceReports.map((article) => (
                  <ArticleCard key={article.slug} article={article} />
                ))}
              </div>
            </div>
          </section>
        )}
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
