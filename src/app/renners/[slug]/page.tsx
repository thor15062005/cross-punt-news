import Link from 'next/link';
import { notFound } from 'next/navigation';
import SiteFrame from '@/components/site-frame';
import { riderProfile, seasonStats } from '@/lib/rider-profiles';
import RiderPhoto from '@/components/rider-photo';
import { categories } from '@/lib/riders';
import { season, standings } from '@/lib/standings';

type Props = { params: Promise<{ slug: string }> };
const dates = new Intl.DateTimeFormat('nl-BE', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const statuses: Record<string, string> = {
  DNF: 'Uitgevallen', DNS: 'Niet gestart', DSQ: 'Gediskwalificeerd', OTL: 'Buiten tijd',
};

async function getProfile({ params }: Props) {
  const profile = riderProfile((await params).slug);
  if (!profile) notFound();
  return profile;
}

export async function generateMetadata(props: Props) {
  const { name } = await getProfile(props);
  return { title: `${name} | Uitslagen en palmares | Cross Punt` };
}

function seasonOf(date: string) {
  if (date.length === 9) return date;
  const year = Number(date.slice(0, 4)) - (date.slice(5, 7) < '08' ? 1 : 0);
  return `${year}-${year + 1}`;
}

export default async function RiderPage(props: Props) {
  const profile = await getProfile(props);
  const { name, slug, category, results, history, external, photo } = profile;
  const years = [...new Set(history.map(({ date }) => seasonOf(date)))].sort().reverse();
  const { wins, podiums } = seasonStats(results);
  return (
    <SiteFrame>
      <main className="container page-shell rider-profile">
        <header className="rider-banner">
          <div className="rider-banner-text">
            <Link href="/renners">← Alle renners</Link>
            <h1>{name}</h1>
            <p>Elite · {categories[category]} · {season}</p>
            <dl className="season-stats">
              <div><dt>Uitslagen</dt><dd>{results.length}</dd></div>
              <div><dt>Zeges</dt><dd>{wins}</dd></div>
              <div><dt>Podiums</dt><dd>{podiums}</dd></div>
            </dl>
            <nav aria-label="Op dit profiel">
              <a href="#uitslagen">Uitslagen ↓</a>
              <a href="#palmares">Palmares ↓</a>
              <Link href={`/renners?vergelijk=${slug}#vergelijken`}>Vergelijken →</Link>
            </nav>
          </div>
          <div className="rider-banner-photo">
            <RiderPhoto rider={profile} large />
            {photo && <Link href={`/articles/${photo.credit}`}>Fotobron ↗</Link>}
          </div>
        </header>
        <div className="profile-standings">
          {standings.map(series => {
            const ranking = series[category];
            const index = ranking.results.findIndex(row => riderProfile(row.name)?.slug === slug);
            return (
              <Link key={series.id} href={`/klassementen#${series.id}`}>
                <h3>{series.title}</h3>
                <p className="standings-round">Na manche {ranking.round}</p>
                <strong>{index < 0 ? 'Geen plaats' :
                  `${index + 1}e · ${series.timed ? (index ? '+' : '') + ranking.results[index].value : ranking.results[index].value + ' pt'}`}</strong>
              </Link>
            );
          })}
        </div>
        <div className="profile-columns">
          <section id="uitslagen">
            <div className="section-header"><h2>Uitslagen {season}</h2></div>
            {results.length ? <>
              <p className="calendar-info">Bij sommige veldritten kennen we alleen de winnaar.</p>
              <ul className="profile-results">
                {results.slice().sort((a, b) => b.date.localeCompare(a.date)).map(row => (
                  <li key={row.id}>
                    <strong data-place={row.position} className={statuses[row.position] ? 'profile-status' : undefined}>
                  {statuses[row.position] ?? row.position + 'e'}
                </strong>
                    <div>
                      <time dateTime={row.date}>{dates.format(new Date(row.date))}</time>
                      <Link href={`/kalender/${row.id}`}>{row.title}</Link>
                    </div>
                    <a href={row.source} aria-label={`Bron voor ${row.title}`}>Bron ↗</a>
                  </li>
                ))}
              </ul>
            </> : <p>Er zijn nog geen uitslagen voor deze renner in onze gegevens.</p>}
          </section>
          <section id="palmares">
            <div className="section-header"><h2>Palmares</h2></div>
            <p className="calendar-info">Een selectie van podiumplaatsen en eindklassementen.</p>
            {!years.length && <p>Geen eerdere podiumplaatsen gevonden in ons archief.</p>}
            {years.map((year, index) => {
              const entries = history.filter(({ date }) => seasonOf(date) === year).sort((a, b) => b.date.localeCompare(a.date));
              const victories = entries.filter(row => row.position === 1).length;
              return (
                <details key={year} className="points-guide" open={index === 0}>
                  <summary>
                    <strong>{year}</strong>
                    <span>{victories} {victories === 1 ? 'zege' : 'zeges'} · {entries.length} {entries.length === 1 ? 'podium' : 'podiums'}</span>
                  </summary>
                  <ul className="profile-results">
                    {entries.map(({ date, title, position, source }) => (
                        <li key={date + title}>
                          <strong data-place={position}>{position}e</strong>
                          <div>{date !== year && <time dateTime={date}>{dates.format(new Date(date))}</time>}{title}</div>
                          <a href={source} aria-label={`Bron voor ${title} ${year}`}>Bron ↗</a>
                        </li>
                      ))}
                  </ul>
                </details>
              );
            })}
            {external && <a className="rider-link" href={external}>Meer uitslagen op Cyclocross24 ↗</a>}
          </section>
        </div>
      </main>
    </SiteFrame>
  );
}
