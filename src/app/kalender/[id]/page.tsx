import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import ArticleCard from '@/components/article-card';
import QuizGame from '@/components/quiz-game';
import RaceRefresh from '@/components/race-refresh';
import { CurrentEdition, PreviousEdition } from '@/components/race-video';
import { RacePredictions } from '@/components/rider-tools';
import SiteFrame from '@/components/site-frame';
import { PointsGuide } from '@/components/standings';
import { getArticles, getRaceReports } from '@/lib/content';
import { previewSchedule } from '@/lib/previews';
import { formatDate, questionsFor, quizSchedule } from '@/lib/quiz';
import { shuffleQuestions } from '@/lib/quiz-order';
import { racePage, reportSlug } from '@/lib/race-pages';
import { belgianTime, categories, type Race } from '@/lib/riders';
import { standings } from '@/lib/standings';
import history from '../../../../content/race-standings.json';

type Props = { params: Promise<{ id: string }> };
type Round = { round: number; leaders: { name: string; value: string; change: number | null }[] };
const rounds: Record<string, Round> = history;
const groups = ['women', 'men'] as const;
const countries = new Intl.DisplayNames('nl-BE', { type: 'region' });

export async function generateMetadata({ params }: Props) {
  const event = racePage((await params).id);
  return { title: event ? `${event.name} | Cross Punt` : 'Wedstrijd | Cross Punt' };
}

function RoundStandings({ event }: { event: Race }) {
  const series = standings.find(item => event.name.startsWith(item.id === 'uci-world-cup' ? 'UCI Wereldbeker ' : item.title + ' '));
  if (!series) return null;
  const hasRound = groups.some(key => rounds[event[key].id]);
  if (!hasRound && groups.every(key => series[key].date >= event[key].date)) {
    return (
      <>
        <Link href={`/klassementen#${series.id}`} className="primary-action">Bekijk de huidige stand in de {series.title} →</Link>
        <PointsGuide competition={series} />
      </>
    );
  }
  return (
    <section className="reports">
      <div className="section-header">
        <h2>{hasRound ? 'Stand na deze manche' : series.title}</h2>
        <Link href={`/klassementen#${series.id}`}>Volledig klassement →</Link>
      </div>
      <PointsGuide competition={series} />
      <div className="rankings">
        {groups.map(key => {
          const entry = event[key];
          const round = rounds[entry.id];
          const latest = series[key];
          const previous = !round && latest.date < entry.date;
          if (!round && !previous) return null;
          const leaders = round?.leaders ?? latest.results.slice(0, 5).map(row => ({ ...row, change: null }));
          const changes = leaders.some(row => row.change !== null);
          return (
            <section className="ranking" key={key}>
              <h3>{categories[key]}</h3>
              <p className="standings-round">
                {round ? `Manche ${round.round}` : `Laatste stand · ${formatDate(latest.date)}`}
              </p>
              <table aria-label={`Top vijf ${categories[key]}`}>
                <thead><tr><th scope="col">#</th><th scope="col">Renner</th>
                  {changes && <th scope="col">+/−</th>}
                  <th scope="col">{series.timed ? 'Tijd' : 'Punten'}</th>
                </tr></thead>
                <tbody>
                  {leaders.map(({ name, change, value }, i) => (
                    <tr key={name}>
                      <td>{i + 1}</td><th scope="row">{name}</th>
                      {changes && <td className="race-change">
                        {change === null ? '—' : change === 0 ? '=' : (
                          <span aria-label={`${Math.abs(change)} plaatsen ${change > 0 ? 'gestegen' : 'gezakt'}`}>
                            {change > 0 ? '↑' : '↓'} {Math.abs(change)}
                          </span>
                        )}
                      </td>}
                      <td>{series.timed && i > 0 && '+'}{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          );
        })}
      </div>
    </section>
  );
}

export default async function RacePage({ params }: Props) {
  await connection();
  const event = racePage((await params).id);
  if (!event) notFound();
  const now = new Date();
  const localTime = belgianTime(now);
  const today = localTime.slice(0, 10);
  const articles = await getArticles();
  const reports = getRaceReports(articles);
  const previews = previewSchedule(now).published;
  const quizzes = quizSchedule(now).released.filter(day => day.title === event.name &&
    groups.some(key => event[key].date === day.date && !event[key].cancelled));
  const active = groups.some(key => !event[key].cancelled && event[key].date >= today &&
    Date.parse(event[key].date) - Date.parse(today) <= 10 * 86400000);
  const upcoming = groups.filter(key => event[key].date >= today && !event[key].cancelled && !event[key].winner);
  const dates = [...new Set(groups.map(key => event[key].date))].sort();
  const stories = groups.map(key => ({
    key,
    report: reports.find(item => item.slug === reportSlug(event, key)),
    preview: previews.find(item => item.entry.id === event[key].id),
  }));
  return (
    <SiteFrame articles={articles}>
      <main className="container page-shell race-page">
        {active && <RaceRefresh />}
        <header className="race-header">
          <Link href={`/kalender#${dates[0].slice(0, 7)}`}>← Kalender</Link>
          <h1>{event.name}</h1>
          <p>{dates.map(formatDate).join(' en ')} {dates[0].slice(0, 4)} · {countries.of(event.country)} · {event.class}</p>
        </header>
        <RacePredictions initialTime={localTime} event={event} />
        {upcoming.length > 0 && <p className="calendar-info">
          Alle starturen zijn Belgisch. Je voorspelling blijft in deze browser.
        </p>}
        {stories.some(story => story.report || story.preview) && (
          <div className="race-stories">
            {stories.map(({ key, report, preview }) => {
              if (report) return <ArticleCard key={key} article={report} />;
              if (!preview) return null;
              return (
                <Link key={key} className="preview-card" href={`/voorbeschouwing?wedstrijd=${preview.entry.id}`}>
                  <span className="eyebrow">Voorbeschouwing · {categories[key]}</span>
                  <h2>{preview.title}</h2>
                  <p>{preview.lead}</p>
                  <strong>Lees de voorbeschouwing →</strong>
                </Link>
              );
            })}
          </div>
        )}
        {event.featured && upcoming.some(key => localTime < event[key].date + 'T08:00') && (
          <p className="race-release">De voorbeschouwing en quiz verschijnen op de wedstrijddag om 8 uur Belgische tijd.</p>
        )}
        {quizzes.map(day => (
          <details key={day.date} className="race-quiz">
            <summary>Speel de wedstrijdquiz{day.split && (day.women ? ' · Vrouwen' : ' · Mannen')} · 5 vragen</summary>
            <QuizGame questions={shuffleQuestions(questionsFor(day))} />
          </details>
        ))}
        <CurrentEdition event={event} />
        <PreviousEdition event={event} />
        <RoundStandings event={event} />
      </main>
    </SiteFrame>
  );
}
