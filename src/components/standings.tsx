import Link from 'next/link';
import { riderSlug } from '@/lib/riders';
import { standings, source, type Category, type Competition, type Ranking } from '@/lib/standings';

const dateFormat = new Intl.DateTimeFormat('nl-BE', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const categories = { women: 'Vrouwen', men: 'Mannen' } as const;

const points = {
  'uci-world-cup': [40, 30, 25, ...Array.from({ length: 22 }, (_, i) => 22 - i)],
  superprestige: Array.from({ length: 15 }, (_, i) => 15 - i),
};

export function PointsGuide({ competition }: { competition: typeof standings[number] }) {
  if (competition.timed) return null;
  const scale = points[competition.id];
  const rounds = competition.women.total;
  return (
    <details className="points-guide">
      <summary>
        <strong>Punten per manche</strong>
        <span>1e plaats {scale[0]} pt · 2e {scale[1]} pt · 3e {scale[2]} pt</span>
      </summary>
      <p>
        Bij de vrouwen en de mannen krijgt de top {scale.length} punten.
        Vanaf de {scale.length + 1}e plaats krijg je geen punten. Wie alle {rounds} manches wint,
        haalt het maximum van <strong>{rounds * scale[0]} punten</strong>.
      </p>
      <dl>
        {scale.map((value, index) => (
          <div key={index}>
            <dt>{index + 1}e</dt>
            <dd>{value} pt</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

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
              <th scope="row"><Link className="rider-link" href={`/renners/${riderSlug(name)}`} prefetch={false}>{name}</Link></th>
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
          <PointsGuide competition={competition} />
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
