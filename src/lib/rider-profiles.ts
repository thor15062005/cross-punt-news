import classifications from '../../content/rider-results.json';
import archive from '../../content/rider-history.json';
import { calendarRaces, riderSlug, riders } from './riders';
import type { Category } from './standings';

type Result = { name: string; position: string; external?: string };
type History = { date: string; title: string; position: number; source: string };
const tables: Record<string, { source: string; rows: Result[] }> = classifications;

type Profile = {
  name: string;
  slug: string;
  category: Category;
  results: { id: number; date: string; title: string; position: string; source: string }[];
  history: History[];
  external?: string;
};

const profiles = new Map<string, Profile>();

function register(name: string, category: Category) {
  const slug = riderSlug(name);
  const profile: Profile = profiles.get(slug) ?? { name, slug, category, results: [], history: [] };
  profiles.set(slug, profile);
  return profile;
}

for (const category of ['women', 'men'] as const) {
  for (const name of riders(category)) register(name, category);
  for (const event of calendarRaces) {
    const race = event[category];
    for (const name of race.starters) register(name, category);
    if (race.cancelled || !race.winner) continue;
    const table = tables[race.id];
    const source = table?.source ?? `https://cyclocross24.com/nl/race/${race.id}/`;
    const rows: Result[] = table?.rows ?? [{ name: race.winner, position: '1' }];
    for (const { name, position, external } of rows) {
      const profile = register(name, category);
      if (external) profile.external = `https://cyclocross24.com/nl/rider/${external}/`;
      profile.results.push({ id: event.women.id, title: event.name, date: race.date, position, source });
    }
  }
}

for (const [name, { category, entries }] of Object.entries(archive)) {
  if (category === 'women' || category === 'men') register(name, category).history.push(...entries);
}

export function riderProfile(slug: string) {
  return profiles.get(riderSlug(slug));
}

export const directory = [...profiles.values()]
  .map(({ name, category, slug }) => ({ name, category, slug }))
  .sort((a, b) => a.name.localeCompare(b.name, 'nl'));
