import Link from 'next/link';
import { connection } from 'next/server';
import SiteFrame from '@/components/site-frame';
import RaceVideo from '@/components/race-video';
import { previousEditions } from '@/lib/preview-videos';
import { previewSchedule, type Preview } from '@/lib/previews';
import { racePage } from '@/lib/race-pages';

export const metadata = {
  title: 'Voorbeschouwing | Cross Punt',
  description: 'Voorbeschouwingen voor de elitevrouwen en elitemannen in de Wereldbeker, Superprestige, X2O Trofee, het BK en het WK.',
};

const dates = new Intl.DateTimeFormat('nl-BE', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const formatDate = (date: string) => dates.format(new Date(date));

function RaceInfo({ preview }: { preview: Preview }) {
  const { entry, category } = preview;
  return (
    <div className="meta">
      <span>{category === 'women' ? 'Elitevrouwen' : 'Elitemannen'}</span>
      <time dateTime={entry.date}>{formatDate(entry.date)}</time>
      {entry.time !== '00:00' && <span>Start om {entry.time} uur</span>}
    </div>
  );
}

function PreviewArticle({ preview }: { preview: Preview }) {
  const { entry, ranking, timed } = preview;
  const leader = ranking?.results[0];
  const second = ranking?.results[1];
  const event = racePage(String(entry.id));
  const previous = event && previousEditions[event.women.id];
  const videoId = previous?.[preview.category];
  const place = previous?.place ?? preview.name;
  return (
    <article className="article-content">
      <div className="article-header">
        <Link className="eyebrow" href="/voorbeschouwing">Alle voorbeschouwingen</Link>
        <div className="preview-event">{preview.name}</div>
        <h1>{preview.title}</h1>
        <RaceInfo preview={preview} />
      </div>
      <p>{preview.lead}</p>
      <p>{preview.angle}</p>
      {previous && videoId && (
        <RaceVideo id={videoId} channel={previous.channel}
          heading={`Vorige editie · ${previous.place ? previous.place + ' ' : ''}${previous.year}`}
          title={`Vorige editie van ${place} bij de ${preview.category === 'women' ? 'vrouwen' : 'mannen'} in ${previous.year}`} />
      )}
      {ranking && leader && second && (
        <>
          <h2>De stand na {formatDate(ranking.date)}</h2>
          <p>
            {timed
              ? `${leader.name} leidt met een totaaltijd van ${leader.value}. ${second.name} volgt op ${second.value}.`
              : `${leader.name} staat bovenaan met ${leader.value} punten. ${second.name} telt ${second.value} punten.`}
            {' '}<Link href="/klassementen">Bekijk het klassement</Link>
          </p>
        </>
      )}
      <p className="preview-links">
        <a href={preview.source}>Wedstrijdinfo</a>
        {entry.source && <a href={entry.source}>Deelnemerslijst</a>}
        {event && <Link href={`/kalender/${event.women.id}`}>Wedstrijdpagina</Link>}
      </p>
    </article>
  );
}

export default async function PreviewPage({ searchParams }: { searchParams: Promise<{ wedstrijd?: string }> }) {
  await connection();
  const { wedstrijd } = await searchParams;
  const { published, next } = previewSchedule(new Date());
  const selected = published.find(preview => String(preview.entry.id) === wedstrijd);
  return (
    <SiteFrame>
      <main className="container page-shell">
        {selected ? <PreviewArticle preview={selected} /> : (
          <>
            <h1 className="page-title">Voorbeschouwing</h1>
            {wedstrijd && <p className="calendar-info">Deze voorbeschouwing is nog niet beschikbaar.</p>}
            {next && <p className="calendar-info">Volgende voorbeschouwing · {next.name} op {formatDate(next.entry.date)} om 8 uur Belgische tijd</p>}
            <div className="preview-grid">
              {published.map(preview => (
                <Link key={preview.entry.id} href={`/voorbeschouwing?wedstrijd=${preview.entry.id}`} className="preview-card">
                  <p className="preview-event">{preview.name}</p>
                  <RaceInfo preview={preview} />
                  <h2>{preview.title}</h2>
                  <p>{preview.lead}</p>
                  <strong>Lees de voorbeschouwing <span aria-hidden="true">→</span></strong>
                </Link>
              ))}
            </div>
          </>
        )}
      </main>
    </SiteFrame>
  );
}
