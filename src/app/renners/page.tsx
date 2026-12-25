import { connection } from 'next/server';
import SiteFrame from '@/components/site-frame';
import RiderTools from '@/components/rider-tools';
import { belgianTime } from '@/lib/riders';

export const metadata = {
  title: 'Renners vergelijken en voorspellen | Cross Punt',
  description: 'Vergelijk veldrijders in drie klassementen en voorspel de winnaars bij de vrouwen en mannen.',
};

export default async function RidersPage() {
  await connection();
  return (
    <SiteFrame>
      <main className="container page-shell">
        <h1 className="page-title">Renners vergelijken</h1>
        <RiderTools initialTime={belgianTime(new Date())} />
      </main>
    </SiteFrame>
  );
}
