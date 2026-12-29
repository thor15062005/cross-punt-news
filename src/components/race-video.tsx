type Props = {
  id: string;
  channel: string;
  heading: string;
  title: string;
};

export default function RaceVideo({ id, channel, heading, title }: Props) {
  if (!/^[\w-]{11}$/.test(id)) return null;
  return (
    <section className="race-video">
      <h2>{heading}</h2>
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
