import classifications from '../../content/rider-results.json';
import archive from '../../content/rider-history.json';
import { calendarRaces, riderSlug, riders } from './riders';
import type { Category } from './standings';

type Result = { name: string; position: string; external?: string };
type History = { date: string; title: string; position: number; source: string };
const tables: Record<string, { source: string; rows: Result[] }> = classifications;

// Existing archive photographs and their original credits in the corresponding article.
const photos: Record<string, { src: string; credit: string; focus?: string }> = {
  'sven-nys': { src: 'veldritfeit-2026-12-25-sven-nys-maakte-van-de-koppenbergcross-zijn-priveterrein', credit: 'veldritfeit-2026-12-25-sven-nys-maakte-van-de-koppenbergcross-zijn-priveterrein' },
  'lucinda-brand': { src: 'lucinda-brand-troyes-2023', credit: '2026-12-23-loenhout-elite-vrouwen', focus: '50% 20%' },
  'manon-bakker': { src: 'veldritfeit-2026-12-28-uci-wereldbeker-vrouwen-manon-bakker-7', credit: 'veldritfeit-2026-12-28-uci-wereldbeker-vrouwen-manon-bakker-7', focus: '50% 12%' },
  'sara-casasola': { src: 'sara-casasola-troyes-2023', credit: '2026-12-20-koksijde-elite-vrouwen' },
  'wout-van-aert': { src: '2026-12-27-namur-elite-mannen', credit: '2026-12-27-namur-elite-mannen', focus: '50% 20%' },
  'joris-nieuwenhuis': { src: '2026-12-23-loenhout-elite-mannen', credit: '2026-12-23-loenhout-elite-mannen' },
  'gerben-kuypers': { src: 'gerben-kuypers-troyes-2023', credit: '2026-12-22-hofstade-elite-mannen' },
  'aniek-van-alphen': { src: 'aniek-van-alphen-bensheim-2022', credit: 'veldritfeit-2026-12-26-aniek-van-alphen-keert-de-stand-in-de-superprestige', focus: '65% 35%' },
  'cameron-mason': { src: 'cameron-mason-pont-chateau-2023', credit: 'veldritfeit-2026-12-26-cameron-mason-houdt-de-belgen-onder-druk', focus: '50% 20%' },
  'michael-vanthourenhout': { src: 'veldritfeit-2026-12-29-uci-wereldbeker-mannen-michael-vanthourenhout-7', credit: 'veldritfeit-2026-12-29-uci-wereldbeker-mannen-michael-vanthourenhout-7', focus: '50% 30%' },
  'joran-wyseure': { src: 'veldritfeit-2026-12-26-superprestige-mannen-joran-wyseure-6', credit: 'veldritfeit-2026-12-26-superprestige-mannen-joran-wyseure-6', focus: '62% 30%' },
  'felipe-orts': { src: 'veldritfeit-2026-12-27-superprestige-mannen-felipe-orts-6', credit: 'veldritfeit-2026-12-27-superprestige-mannen-felipe-orts-6' },
  'inge-van-der-heijden': { src: 'veldritfeit-2026-12-27-superprestige-vrouwen-inge-van-der-heijden-6', credit: 'veldritfeit-2026-12-27-superprestige-vrouwen-inge-van-der-heijden-6' },
  'tibor-del-grosso': { src: 'veldritfeit-2026-12-28-uci-wereldbeker-mannen-tibor-del-grosso-7', credit: 'veldritfeit-2026-12-28-uci-wereldbeker-mannen-tibor-del-grosso-7', focus: '50% 12%' },
};

type Profile = {
  name: string;
  slug: string;
  category: Category;
  photo?: typeof photos[string];
  results: { id: number; date: string; title: string; position: string; source: string }[];
  history: History[];
  external?: string;
};

const profiles = new Map<string, Profile>();

function register(name: string, category: Category) {
  const slug = riderSlug(name);
  const profile: Profile = profiles.get(slug) ?? { name, slug, category, photo: photos[slug], results: [], history: [] };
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

export function seasonStats(results: Profile['results']) {
  return {
    wins: results.filter(row => row.position === '1').length,
    podiums: results.filter(row => Number(row.position) <= 3).length,
  };
}

export const directory = [...profiles.values()]
  .map(({ name, category, slug, photo, results }) => ({
    name, category, slug, photo, ...seasonStats(results), count: results.length,
  }))
  .sort((a, b) => a.name.localeCompare(b.name, 'nl'));
