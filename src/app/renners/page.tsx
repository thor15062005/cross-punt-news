import { connection } from 'next/server';
import SiteFrame from '@/components/site-frame';
import RiderTools from '@/components/rider-tools';
import { belgianTime } from '@/lib/riders';
import { directory } from '@/lib/rider-profiles';

export const metadata = {
  title: 'Renners en rensters | Cross Punt',
  description: 'Zoek een veldrijder, bekijk de uitslagen en het palmares, vergelijk de klassementen en voorspel de winnaars.',
};

export default async function RidersPage() {
  await connection();
  return (
    <SiteFrame>
      <main className="container page-shell">
        <h1 className="page-title">Renners</h1>
        <RiderTools directory={directory} initialTime={belgianTime(new Date())} />
      </main>
    </SiteFrame>
  );
}
