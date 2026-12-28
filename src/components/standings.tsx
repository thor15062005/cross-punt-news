import Link from 'next/link';
import { standings, source, type Category, type Competition, type Ranking } from '@/lib/standings';

const dateFormat = new Intl.DateTimeFormat('nl-BE', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const categories = { women: 'Vrouwen', men: 'Mannen' } as const;

function Round({ ranking }: { ranking: Ranking }) {
  return (
    <p className="standings-round">
      Manche {ranking.round} van {ranking.total} · <time dateTime={ranking.date}>{dateFormat.format(new Date(ranking.date))}</time>
    </p>
  );
}

export function StandingsPreview() {
  return (
    <section className="reports" aria-labelledby="standings-heading">
      <div className="section-header">
        <h2 id="standings-heading">Klassementen</h2>
        <Link href="/klassementen">Alle standen <span aria-hidden="true">→</span></Link>
      </div>
      <div className="leaders">
        {standings.map(competition => (
          <Link className="leader-card" key={competition.id} href={`/klassementen#${competition.id}`}>
            <h3>{competition.title}</h3>
            {competition.women.round === competition.men.round && <Round ranking={competition.women} />}
            {(['women', 'men'] as const).map(category => {
              const leader = competition[category].results[0];
              return (
                <div className="leader" key={category}>
                  <span>{categories[category]}{competition.women.round !== competition.men.round && ` · M${competition[category].round}`}</span>
                  <strong>{leader.name}</strong>
                  <b>{leader.value}{!competition.timed && ' pt'}</b>
                </div>
              );
            })}
          </Link>
        ))}
      </div>
    </section>
  );
}

function RankingTable({ competition, category, ranking, showRound }: {
  showRound: boolean;
  competition: Competition;
  category: Category;
  ranking: Ranking;
}) {
  const label = categories[category];
  return (
    <div className="ranking">
      <h3>{label}</h3>
      {showRound && <Round ranking={ranking} />}
      <table aria-label={`${competition.title} – ${label}`}>
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Naam</th>
            <th scope="col">{competition.timed ? 'Tijd / verschil' : 'Punten'}</th>
          </tr>
        </thead>
        <tbody>
          {ranking.results.map(({ name, value }, i) => (
            <tr key={i}>
              <td>{i + 1}</td>
              <th scope="row">{name}</th>
              <td>{competition.timed && i > 0 && '+'}{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <a className="ranking-source" href={source(competition.id, category, ranking)}>Bron {ranking.source ?? (ranking.round <= 5 ? 'Cyclocross24' : competition.title)} · {label}</a>
    </div>
  );
}

export default function Standings() {
  return (
    <>
      <nav className="calendar-months" aria-label="Kies een klassement">
        {standings.map(({ id, title }) => <a key={id} href={`#${id}`}>{title}</a>)}
      </nav>
      {standings.map(competition => (
        <section key={competition.id} id={competition.id} className="calendar-month">
          <h2>{competition.title}</h2>
          {competition.women.round === competition.men.round && <Round ranking={competition.women} />}
          <div className="rankings">
            {(['women', 'men'] as const).map(category => (
              <RankingTable key={category} competition={competition} category={category} ranking={competition[category]}
                showRound={competition.women.round !== competition.men.round} />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
