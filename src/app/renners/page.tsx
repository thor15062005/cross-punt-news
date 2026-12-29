import { connection } from 'next/server';
import SiteFrame from '@/components/site-frame';
import RiderTools from '@/components/rider-tools';
import { belgianTime } from '@/lib/riders';
import { directory } from '@/lib/rider-profiles';

export const metadata = {
  title: 'Renners en rensters | Cross Punt',
  description: 'Zoek een veldrijder, bekijk de uitslagen en het palmares, vergelijk de klassementen en voorspel de winnaars.',
};

export default async function RidersPage({ searchParams }: { searchParams: Promise<{ vergelijk?: string }> }) {
  await connection();
  const { vergelijk } = await searchParams;
  const selected = directory.find(rider => rider.slug === vergelijk);
  return (
    <SiteFrame>
      <main className="container page-shell">
        <RiderTools directory={directory} selected={selected} initialTime={belgianTime(new Date())} />
      </main>
    </SiteFrame>
  );
}
