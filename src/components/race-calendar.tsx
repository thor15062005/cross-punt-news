import Link from 'next/link';
import calendar from '../../content/calendar.json';
import { belgianTime, calendarRaces, riderSlug } from '@/lib/riders';

type Race = { id: number; date: string; winner?: string; cancelled?: boolean };
type Event = { name: string; country: string; class: string; women?: Race; men?: Race };

const events: Event[] = calendar.events;
const months = new Intl.DateTimeFormat('nl-BE', { month: 'long', timeZone: 'UTC' });
const dates = new Intl.DateTimeFormat('nl-BE', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const countries = new Intl.DisplayNames('nl-BE', { type: 'region' });

function eventDate(event: Event) {
  const women = event.women?.date;
  const men = event.men?.date;
  if (!women) return men!;
  return men && men < women ? men : women;
}

function RaceResult({ race, showDate }: { race?: Race; showDate: boolean }) {
  if (!race) return <span className="race-status">Geen wedstrijd</span>;
  return (
    <>
      {showDate && <time dateTime={race.date}>{dates.format(new Date(race.date))}</time>}
      {race.winner ? (
        <Link prefetch={false} href={`/renners/${riderSlug(race.winner)}`}>{race.winner}</Link>
      ) : (
        <span className="race-status">{race.cancelled ? 'Afgelast' : 'Nog geen uitslag'}</span>
      )}
    </>
  );
}

function RaceTable({ rows, label }: { rows: Event[]; label: string }) {
  return (
    <table className="race-table" aria-label={label}>
      <thead>
        <tr><th scope="col">Datum</th><th scope="col">Veldrit</th><th scope="col">Vrouwen</th><th scope="col">Mannen</th></tr>
      </thead>
      <tbody>
        {rows.map(event => {
          const date = eventDate(event);
          const split = !!event.women && !!event.men && event.women.date !== event.men.date;
          const lastDate = event.women?.date === date ? event.men?.date : event.women?.date;
          return (
            <tr key={event.women?.id ?? event.men?.id}>
              <td>
                <time dateTime={date}>{dates.format(new Date(date))}</time>
                {split && <span> – {dates.format(new Date(lastDate!))}</span>}
              </td>
              <th scope="row">
                <Link className="race-name" href={`/kalender/${event.women?.id ?? event.men?.id}`} prefetch={false}>
                  {event.name} <span aria-hidden="true">→</span>
                </Link>
                <small>{countries.of(event.country)} · {event.class}</small>
              </th>
              <td><span className="race-label">Vrouwen</span><RaceResult race={event.women} showDate={split} /></td>
              <td><span className="race-label">Mannen</span><RaceResult race={event.men} showDate={split} /></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function RaceLinks({ now }: { now: Date }) {
  const today = belgianTime(now).slice(0, 10);
  const upcoming = calendarRaces.flatMap(event => {
    const pending = [event.women, event.men].filter(race => !race.cancelled && !race.winner && race.date >= today);
    if (!pending.length) return [];
    const date = pending.map(race => race.date).sort()[0];
    return [{ event, date, label: date === today ? 'Vandaag' : 'Binnenkort' }];
  }).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 2);
  const recent = calendarRaces.flatMap(event => {
    if (upcoming.some(item => item.event === event)) return [];
    const dates = [event.women, event.men].filter(race => race.winner && race.date <= today)
      .map(race => race.date);
    if (!dates.length) return [];
    return [{ event, date: dates.sort().at(-1)!, label: 'Uitslagen' }];
  }).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3 - upcoming.length);
  const links = [...upcoming, ...recent];
  if (!links.length) return null;
  return (
    <nav className="home-races" aria-labelledby="race-links-title">
      <div className="home-races-header">
        <h2 id="race-links-title">Wedstrijdpagina’s</h2>
        <Link href="/kalender">Alle veldritten <span aria-hidden="true">→</span></Link>
      </div>
      <div className="home-race-links">
        {links.map(({ event, date, label }, index) => (
          <Link key={event.women.id} href={`/kalender/${event.women.id}`}>
            <span className="home-race-date">
              {index === 0 && label === 'Binnenkort' ? 'Volgende cross' : label}
              {' · '}<time dateTime={date}>{dates.format(new Date(date))}</time>
            </span>
            <strong>{event.name}</strong>
            <span className="home-race-arrow" aria-hidden="true">→</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}

export function CalendarPreview() {
  const results = events.filter(event => event.women?.winner || event.men?.winner).slice(-3);
  const upcoming = events.filter(event =>
    !results.includes(event) && [event.women, event.men].some(race => race && !race.cancelled && !race.winner)
  ).slice(0, 3);
  return (
    <section className="reports" aria-labelledby="calendar-heading">
      <div className="section-header">
        <h2 id="calendar-heading">Kalender</h2>
        <Link href="/kalender">Volledige kalender <span aria-hidden="true">→</span></Link>
      </div>
      <RaceTable rows={[...results, ...upcoming]} label="Recente uitslagen en volgende veldritten" />
    </section>
  );
}

export default function RaceCalendar() {
  const groups = new Map<string, Event[]>();
  for (const event of events) {
    const month = eventDate(event).slice(0, 7);
    if (!groups.has(month)) groups.set(month, []);
    groups.get(month)!.push(event);
  }
  const monthName = (month: string) => months.format(new Date(month + '-01'));
  return (
    <main className="container page-shell">
      <h1 className="page-title">Kalender {calendar.season}</h1>
      <p className="calendar-info">
        {events.length} UCI-veldritten voor elitevrouwen en elitemannen · Bron{' '}
        <a href={`https://cyclocross24.com/nl/calendar/${calendar.season}/WE/`}>Cyclocross24</a>
      </p>
      <nav className="calendar-months" aria-label="Ga naar maand">
        {[...groups.keys()].map(month => <a key={month} href={`#${month}`}>{monthName(month)}</a>)}
      </nav>
      {[...groups].map(([month, rows]) => (
        <section key={month} id={month} className="calendar-month">
          <h2>{monthName(month)} {month.slice(0, 4)}</h2>
          <RaceTable rows={rows} label={monthName(month)} />
        </section>
      ))}
    </main>
  );
}
