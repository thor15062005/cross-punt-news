import { previousEditions } from '@/lib/preview-videos';
import { categories, type Race } from '@/lib/riders';
import type { Category } from '@/lib/standings';
import videos from '../../content/race-videos.json';

type Video = {
  id: string;
  channel: string;
  clip?: boolean;
};

const raceVideos: Record<string, Video> = videos;

type Props = {
  id: string;
  channel: string;
  heading?: string;
  title: string;
};

export default function RaceVideo({ id, channel, heading, title }: Props) {
  if (!/^[\w-]{11}$/.test(id)) return null;
  return (
    <section className="race-video">
      {heading && <h2>{heading}</h2>}
      <iframe
        title={title}
        src={`https://www.youtube-nocookie.com/embed/${id}`}
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        allow="encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
      />
      <p>{channel} · <a href={`https://www.youtube.com/watch?v=${id}`}>Bekijk op YouTube</a></p>
    </section>
  );
}

export function ReportVideo({ event, category }: { event: Race; category: Category }) {
  const video = raceVideos[event[category].id];
  if (!video) return null;
  const heading = video.clip ? 'Fragment uit de wedstrijd' : 'Wedstrijdbeelden';
  return <RaceVideo {...video} heading={heading}
    title={`${heading} van ${event.name} bij de ${categories[category].toLowerCase()}`} />;
}

function EditionVideos({ heading, category, getVideo }: {
  heading: string;
  category?: Category;
  getVideo: (key: Category) => (Props & { label?: string }) | undefined;
}) {
  const groups = category ? [category] : (['women', 'men'] as const);
  const players = groups.map(key => {
    const video = getVideo(key);
    if (!video) return null;
    return (
      <div key={key}>
        {!category && <h3>{categories[key]}{video.label && ` · ${video.label}`}</h3>}
        <RaceVideo {...video} />
      </div>
    );
  });
  if (!players.some(Boolean)) return null;
  return (
    <section className={category ? undefined : 'reports edition-videos'}>
      <h2>{heading}</h2>
      <div className={category ? undefined : 'race-stories'}>{players}</div>
    </section>
  );
}

export function CurrentEdition({ event }: { event: Race }) {
  const year = event.women.date.slice(0, 4);
  return <EditionVideos heading={`Wedstrijdbeelden · ${year}`} getVideo={key => {
    const video = raceVideos[event[key].id];
    if (!video || event[key].cancelled) return;
    const label = video.clip ? 'fragment' : 'samenvatting';
    return { ...video, label, title: `${label} van ${event.name} bij de ${categories[key].toLowerCase()}` };
  }} />;
}

export function PreviousEdition({ event, category }: { event: Race; category?: Category }) {
  const previous = previousEditions[event.women.id];
  if (!previous) return null;
  const heading = `Vorige editie · ${previous.place ? previous.place + ' ' : ''}${previous.year}`;
  const place = previous.place ?? event.name;
  return <EditionVideos heading={heading} category={category} getVideo={key => {
    const id = previous[key];
    if (!id) return;
    return { id, channel: previous.channel,
      title: `Vorige editie van ${place} bij de ${categories[key].toLowerCase()} in ${previous.year}` };
  }} />;
}
