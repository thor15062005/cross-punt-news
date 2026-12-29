import Image from 'next/image';
import type { directory } from '@/lib/rider-profiles';

type Rider = { name: string; photo?: typeof directory[number]['photo'] };

export default function RiderPhoto({ rider, large = false }: { rider: Rider; large?: boolean }) {
  const { name, photo } = rider;
  if (!photo) {
    const words = name.split(' ');
    return <span aria-hidden="true" className="rider-initials">{words[0][0]}{words.at(-1)?.[0]}</span>;
  }
  return (
    <Image
      src={`/images/${photo.src}.jpg`}
      alt=""
      fill
      sizes={large ? '(max-width: 700px) 90vw, 560px' : '80px'}
      style={{ objectPosition: photo.focus }}
    />
  );
}
