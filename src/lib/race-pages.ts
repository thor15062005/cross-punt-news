import { calendarRaces, type Race } from './riders';
import type { Category } from './standings';

export function racePage(id: string) {
  return calendarRaces.find(event => String(event.women.id) === id || String(event.men.id) === id);
}

export function reportSlug(event: Race, category: Category) {
  const place = event.name.split(' - ')[0]
    .replace(/^(Superprestige|UCI Wereldbeker|X2O Trofee|Belgisch Kampioenschap|UCI Wereldkampioenschap) /, '')
    .normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return `${event[category].date}-${place}-elite-${category === 'women' ? 'vrouwen' : 'mannen'}`;
}
