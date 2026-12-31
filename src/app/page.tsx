import Link from 'next/link';
import { connection } from 'next/server';
import { previewSchedule } from '@/lib/previews';
import ArticleCard, { ArticleDate, ArticleImage } from '@/components/article-card';
import { CalendarPreview, RaceLinks } from '@/components/race-calendar';
import { StandingsPreview } from '@/components/standings';
import SiteFrame from '@/components/site-frame';
import RiderPhoto from '@/components/rider-photo';
import { articleSection, getArticles, getRaceReports } from '@/lib/content';
import { directory, riderProfile } from '@/lib/rider-profiles';

const previewDate = new Intl.DateTimeFormat('nl-BE', { day: 'numeric', month: 'long', timeZone: 'UTC' });

export default async function HomePage() {
  await connection();
  const now = new Date();
  const { published } = previewSchedule(now);
  const latest = published[0];
  const previews = published.filter(item => item.entry.date === latest?.entry.date);
  const articles = await getArticles();
  const reports = getRaceReports(articles);
  const editorial = articles.filter(article => articleSection(article.category) === '/articles');
  const transfers = articles.filter(article => article.category === 'Transfernieuws').slice(0, 3);
  const lead = reports[0] ?? editorial[0];
  const headlines = [reports[1], ...editorial.slice(0, 2), ...reports.slice(2), ...editorial.slice(2)]
    .filter((article) => article && article.slug !== lead?.slug && article.hero)
    .slice(0, 4);
  const moreReports = reports.filter((report) =>
    report.slug !== lead?.slug && !headlines.some((article) => article.slug === report.slug)
  );

  return (
    <SiteFrame articles={articles}>
      <main className="container home">
        <h1 className="visually-hidden">Cross Punt | Veldritnieuws</h1>
        <RaceLinks now={now} />
        <Link className="home-profiles" href="/renners">
          <div className="home-profile-photos" aria-hidden="true">
            {['lucinda-brand', 'wout-van-aert'].map(slug => {
              const rider = riderProfile(slug);
              return rider && <div key={slug} className="rider-thumbnail"><RiderPhoto rider={rider} /></div>;
            })}
          </div>
          <h2>Uitslagen en palmares van renners</h2>
          <span>Bekijk {directory.length} profielen <span aria-hidden="true">→</span></span>
        </Link>
        {latest && (
          <section className="home-preview" aria-labelledby="preview-title">
            <div className="home-preview-header">
              <h2 id="preview-title"><Link href="/voorbeschouwing">Voorbeschouwing</Link></h2>
              <p>{latest.name} · <time dateTime={latest.entry.date}>{previewDate.format(new Date(latest.entry.date))}</time></p>
            </div>
            <div className="home-preview-stories">
              {previews.map(({ entry, title, category }) => (
                <Link key={entry.id} href={`/voorbeschouwing?wedstrijd=${entry.id}`}>
                  <div className="home-preview-meta">
                    <span>{category === 'women' ? 'Elitevrouwen' : 'Elitemannen'}</span>
                    {entry.time !== '00:00' && <time dateTime={entry.time}>{entry.time} uur</time>}
                  </div>
                  <h3>{title}</h3>
                  <span className="home-preview-arrow" aria-hidden="true">→</span>
                </Link>
              ))}
            </div>
          </section>
        )}
        {lead && (
          <section className="front-page" aria-label="Veldritnieuws">
            <Link href={`/articles/${lead.slug}`} className="lead">
              <ArticleImage article={lead} priority />
              <div className="lead-copy">
                <div className="meta"><span>{lead.category}</span><ArticleDate article={lead} /></div>
                <h2>{lead.title}</h2>
              </div>
            </Link>
            <aside className="headlines">
              <h2>Laatste nieuws</h2>
              {headlines.map((article) => (
                <Link href={`/articles/${article.slug}`} key={article.slug} className="headline">
                  <div className="thumbnail"><ArticleImage article={article} /></div>
                  <div>
                    <div className="meta"><span>{article.category}</span><ArticleDate article={article} /></div>
                    <h3>{article.title}</h3>
                  </div>
                </Link>
              ))}
            </aside>
          </section>
        )}
        <div className="home-tools">
          <Link className="quiz-link" href="/quiz">
            <h2>Veldritquiz</h2>
            <span>Speel de quiz <span aria-hidden="true">→</span></span>
          </Link>
          <Link className="quiz-link" href="/renners#vergelijken">
            <h2>Renners</h2>
            <span>Vergelijk en voorspel <span aria-hidden="true">→</span></span>
          </Link>
        </div>
        {moreReports.length > 0 && (
          <section className="reports" aria-labelledby="latest-race-reports">
            <div className="section-header">
              <h2 id="latest-race-reports">Meer wedstrijdverslagen</h2>
              <Link href="/wedstrijdverslagen">Alle verslagen <span aria-hidden="true">→</span></Link>
            </div>
            <div className="grid">
              {moreReports.slice(0, 3).map((article) => (
                <ArticleCard key={article.slug} article={article} />
              ))}
            </div>
          </section>
        )}
        {transfers.length > 0 && (
          <section className="reports" aria-labelledby="latest-transfers">
            <div className="section-header">
              <h2 id="latest-transfers">Transfernieuws</h2>
              <Link href="/transfernieuws">Alle transfers <span aria-hidden="true">→</span></Link>
            </div>
            <div className="grid">
              {transfers.map(article => <ArticleCard key={article.slug} article={article} />)}
            </div>
          </section>
        )}
        <StandingsPreview />
        <CalendarPreview />
      </main>
    </SiteFrame>
  );
}
