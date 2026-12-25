import { belgianTime, races } from './riders';
import { previewNotes } from './preview-notes';
import { standings, type Category } from './standings';

const categories: Category[] = ['women', 'men'];

export function previewSchedule(now: Date) {
  const localTime = belgianTime(now);
  const items = races.flatMap(race => {
    const notes = previewNotes[race.women.id];
    if (!notes) return [];
    return categories.map(category => {
      const entry = race[category];
      const series = standings.find(item => race.name.includes(item.title));
      const ranking = series?.[category];
      const current = ranking && ranking.date < entry.date ? ranking : undefined;
      return {
        ...notes[category],
        category, entry, name: race.name, source: notes.source,
        released: localTime >= entry.date + 'T08:00',
        ranking: current,
        timed: series?.timed,
      };
    });
  });
  const published = items.filter(item => item.released).sort((a, b) => b.entry.date.localeCompare(a.entry.date));
  const next = items.find(item => !item.released);
  return { published, next };
}

export type Preview = ReturnType<typeof previewSchedule>['published'][number];
