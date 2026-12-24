import SiteFrame from '@/components/site-frame';
import Standings from '@/components/standings';
import { season } from '@/lib/standings';

export const revalidate = 3600;

export const metadata = {
  title: 'Klassementen | Cross Punt',
  description: 'Tussenstanden van de Wereldbeker veldrijden, Superprestige en X2O Trofee bij de elitevrouwen en elitemannen.',
};

export default function StandingsPage() {
  return (
    <SiteFrame>
      <main className="container page-shell">
        <h1 className="page-title">Klassementen {season}</h1>
        <Standings />
      </main>
    </SiteFrame>
  );
}
