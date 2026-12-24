import RaceCalendar from '@/components/race-calendar';
import SiteFrame from '@/components/site-frame';

export const metadata = {
  title: 'Kalender | Cross Punt',
  description: 'UCI-veldritkalender met de winnaars bij de elitevrouwen en elitemannen.',
};

export default function CalendarPage() {
  return (
    <SiteFrame>
      <RaceCalendar />
    </SiteFrame>
  );
}
