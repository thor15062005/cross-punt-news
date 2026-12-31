import { readFile, writeFile } from 'node:fs/promises';
import { raceContext } from './race-story.mjs';

const path = 'content/calendar.json';

export function reportInfo(event, key) {
  const race = event[key];
  const category = key === 'women' ? 'vrouwen' : 'mannen';
  const place = event.name.split(' - ')[0].replace(/^(Superprestige|UCI Wereldbeker|X2O Trofee|Belgisch Kampioenschap|UCI Wereldkampioenschap) /, '');
  const slug = place.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return { name: event.name, place, id: race.id, date: race.date, category, winner: race.winner,
    slug: `${race.date}-${slug}-elite-${category}` };
}

export async function pendingRaces(day, existing) {
  const { events } = JSON.parse(await readFile(path, 'utf8'));
  const earliest = new Date(Date.parse(day) - 7 * 86400000).toISOString().slice(0, 10);
  const pending = events.flatMap(event => ['women', 'men'].flatMap(category => {
    const race = event[category];
    if (!race || race.cancelled || race.date < earliest || race.date > day || race.date < '2026-12-23') return [];
    const info = reportInfo(event, category);
    return [{ ...info, report: existing.includes(info.slug + '.mdoc') }];
  }));
  const races = [];
  for (const race of pending) {
    if (race.report && race.winner) {
      const text = await readFile(`content/articles/${race.slug}.mdoc`, 'utf8');
      if (!text.includes('[Officiële uitslag](')) continue;
      const needsStory = !text.includes('[Wedstrijdverslag van de organisator](') &&
        text.includes('De winnende tijd bedroeg ');
      const context = await raceContext(race);
      const needsContext = context && text.includes('[Wedstrijdinformatie](') && !text.includes(context);
      if (!needsStory && !needsContext) continue;
    }
    races.push(race);
  }
  return races;
}

export async function installResults(results) {
  if (!Array.isArray(results) || results.length > 4) throw new Error('Ongeldige kalenderuitslagen.');
  const calendar = JSON.parse(await readFile(path, 'utf8'));
  let count = 0;
  for (const { name, date, category, winner } of results) {
    if (!['vrouwen', 'mannen'].includes(category) || typeof winner !== 'string' ||
        !/^[\p{L}\p{M} .’'-]{2,90}$/u.test(winner)) continue;
    const key = category === 'vrouwen' ? 'women' : 'men';
    const matches = calendar.events.filter(event => event.name === name && event[key]?.date === date);
    if (matches.length !== 1) continue;
    const race = matches[0][key];
    if (race.cancelled || race.winner) continue;
    race.winner = winner;
    count++;
  }
  if (count) await writeFile(path, JSON.stringify(calendar, null, 2) + '\n');
  console.log(`${count} nieuwe winnaars in de kalender.`);
}
