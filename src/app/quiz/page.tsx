import Link from 'next/link';
import { connection } from 'next/server';
import QuizGame from '@/components/quiz-game';
import SiteFrame from '@/components/site-frame';
import { formatDate, questionsFor, quizSchedule } from '@/lib/quiz';

export const metadata = {
  title: 'Veldritquiz | Cross Punt',
  description: 'Speel de wedstrijdquiz met vijf vragen of test je kennis van de vijf recentste veldritseizoenen met tien vragen.',
};

export default async function QuizPage({ searchParams }: { searchParams: Promise<{ datum?: string }> }) {
  await connection();
  const { datum } = await searchParams;
  const { released, next } = quizSchedule(new Date());
  const day = datum ? released.find(item => item.date === datum) : released[0];
  const links = released.map(item => (
    <Link key={item.date} href={`/quiz?datum=${item.date}`} aria-current={day === item ? 'page' : undefined}>
      {formatDate(item.date)} · {item.place}{item.split && (item.women ? ' (vrouwen)' : ' (mannen)')}
    </Link>
  ));
  const questions = day && questionsFor(day).map((question, index) => {
    const shift = (Number(day.date.slice(-2)) + index * 2) % question.choices.length;
    return { ...question, choices: [...question.choices.slice(shift), ...question.choices.slice(0, shift)] };
  });

  return (
    <SiteFrame>
      <main className="container page-shell">
        <h1 className="page-title">Veldritquiz</h1>
        <div className="quiz-layout">
          <section>
            {day && questions ? (
              <>
                <p className="quiz-date">{formatDate(day.date)} {day.date.slice(0, 4)}{day.split && (day.women ? ' · Elitevrouwen' : ' · Elitemannen')}</p>
                <h2 className="quiz-race">{day.title}</h2>
                <QuizGame key={day.date} questions={questions} />
              </>
            ) : (
              <p>{datum ? 'Deze quiz is nog niet beschikbaar.' : 'De eerste quiz verschijnt op de ochtend van de wedstrijd.'}</p>
            )}
          </section>
          <aside className="quiz-sidebar">
            {next && (
              <section>
                <h2>Volgende quiz</h2>
                <p>{next.title}{next.split && (next.women ? ' · Elitevrouwen' : ' · Elitemannen')}</p>
                <p>{formatDate(next.date)} om 8 uur Belgische tijd · {'edition' in next ? 10 : 5} vragen</p>
              </section>
            )}
            {released.length > 0 && (
              <nav aria-label="Alle quizzen">
                <h2>Recente quizzen</h2>
                {links.slice(0, 7)}
                {links.length > 7 && (
                  <details open={day && released.indexOf(day) >= 7}>
                    <summary>Oudere quizzen</summary>
                    {links.slice(7)}
                  </details>
                )}
              </nav>
            )}
          </aside>
        </div>
      </main>
    </SiteFrame>
  );
}
