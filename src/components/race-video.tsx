import { previousEditions } from '@/lib/preview-videos';
import { categories, type Race } from '@/lib/riders';
import type { Category } from '@/lib/standings';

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

export function PreviousEdition({ event, category }: { event: Race; category?: Category }) {
  const previous = previousEditions[event.women.id];
  if (!previous) return null;
  const heading = `Vorige editie · ${previous.place ? previous.place + ' ' : ''}${previous.year}`;
  const place = previous.place ?? event.name;
  const groups = category ? [category] : (['women', 'men'] as const);
  const players = groups.map(key => {
    const id = previous[key];
    if (!id) return null;
    return (
      <div key={key}>
        {!category && <h3>{categories[key]}</h3>}
        <RaceVideo id={id} channel={previous.channel}
          title={`Vorige editie van ${place} bij de ${categories[key].toLowerCase()} in ${previous.year}`} />
      </div>
    );
  });
  if (!players.some(Boolean)) return null;
  return (
    <section className={category ? undefined : 'reports previous-edition'}>
      <h2>{heading}</h2>
      <div className={category ? undefined : 'race-stories'}>{players}</div>
    </section>
  );
}
