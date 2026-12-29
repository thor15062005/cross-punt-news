import Link from 'next/link';
import { notFound } from 'next/navigation';
import SiteFrame from '@/components/site-frame';
import { riderProfile } from '@/lib/rider-profiles';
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
  const { name, slug, category, results, history, external } = await getProfile(props);
  const years = [...new Set(history.map(({ date }) => seasonOf(date)))].sort().reverse();
  const wins = results.filter(row => row.position === '1').length;
  const podiums = results.filter(row => Number(row.position) <= 3).length;
  return (
    <SiteFrame>
      <main className="container page-shell rider-profile">
        <header className="race-header">
          <Link href="/renners">← Alle renners</Link>
          <h1>{name}</h1>
          <p>Elite · {categories[category]} · {season}</p>
          <nav aria-label="Op dit profiel">
            <a href="#uitslagen">Uitslagen</a>
            <a href="#palmares">Palmares</a>
          </nav>
        </header>
        <div className="comparison-grid">
          {standings.map(series => {
            const ranking = series[category];
            const index = ranking.results.findIndex(row => riderProfile(row.name)?.slug === slug);
            return (
              <Link key={series.id} className="comparison-card" href={`/klassementen#${series.id}`}>
                <h3>{series.title}</h3>
                <p className="standings-round">Na manche {ranking.round}</p>
                <strong>{index < 0 ? 'Geen plaats' :
                  `${index + 1}e · ${series.timed ? (index ? '+' : '') + ranking.results[index].value : ranking.results[index].value + ' pt'}`}</strong>
              </Link>
            );
          })}
        </div>
        <section id="uitslagen" className="reports">
          <div className="section-header"><h2>Uitslagen {season}</h2></div>
          {results.length ? <>
            <p className="calendar-info">{results.length} geregistreerde uitslagen · {wins} zeges · {podiums} podiumplaatsen</p>
            <p className="calendar-info">Voor sommige veldritten is alleen de winnaar bekend.</p>
            <ul className="profile-results">
              {results.slice().sort((a, b) => b.date.localeCompare(a.date)).map(row => (
                <li key={row.id}>
                  <strong className={statuses[row.position] ? 'profile-status' : undefined}>{statuses[row.position] ?? row.position + 'e'}</strong>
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
        <section id="palmares" className="reports">
          <div className="section-header"><h2>Palmares</h2></div>
          <p className="calendar-info">Onze selectie bevat vroegere podiumplaatsen en eindklassementen, vooral uit de Wereldbeker en Superprestige.</p>
          {!years.length && <p>Geen eerdere podiumplaatsen gevonden in ons archief.</p>}
          {years.map((year, index) => (
            <details key={year} className="points-guide" open={index === 0}>
              <summary><strong>{year}</strong></summary>
              <ul className="profile-results">
                {history.filter(({ date }) => seasonOf(date) === year).sort((a, b) => b.date.localeCompare(a.date))
                  .map(({ date, title, position, source }) => (
                    <li key={date + title}>
                      <strong>{position}e</strong>
                      <div>{date !== year && <time dateTime={date}>{dates.format(new Date(date))}</time>}{title}</div>
                      <a href={source} aria-label={`Bron voor ${title} ${year}`}>Bron ↗</a>
                    </li>
                  ))}
              </ul>
            </details>
          ))}
          {external && <a className="rider-link" href={external}>Meer uitslagen op Cyclocross24 ↗</a>}
        </section>
      </main>
    </SiteFrame>
  );
}
