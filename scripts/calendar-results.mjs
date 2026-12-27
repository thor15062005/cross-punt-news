import { readFile, writeFile } from 'node:fs/promises';

const path = 'content/calendar.json';

export async function pendingRaces(day, existing) {
  const { events } = JSON.parse(await readFile(path, 'utf8'));
  const earliest = new Date(Date.parse(day) - 7 * 86400000).toISOString().slice(0, 10);
  return events.flatMap(event => ['women', 'men'].flatMap(category => {
    const race = event[category];
    if (!race || race.cancelled || race.date < earliest || race.date > day || race.date < '2026-12-23') return [];
    const label = category === 'women' ? 'vrouwen' : 'mannen';
    const place = event.name.split(' - ')[0].replace(/^(Superprestige|UCI Wereldbeker|X2O Trofee|Belgisch Kampioenschap|UCI Wereldkampioenschap) /, '');
    const slug = place.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const reportSlug = `${race.date}-${slug}-elite-${label}`;
    const report = existing.includes(reportSlug + '.mdoc');
    if (report && race.winner) return [];
    return [{ name: event.name, place, date: race.date, category: label, winner: race.winner, report, slug: reportSlug }];
  }));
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
