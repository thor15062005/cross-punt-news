import { readFile, writeFile } from 'node:fs/promises';

const path = 'content/calendar.json';

export async function pendingRaces(day) {
  const { events } = JSON.parse(await readFile(path, 'utf8'));
  const earliest = new Date(Date.parse(day) - 7 * 86400000).toISOString().slice(0, 10);
  return events.flatMap(event => ['women', 'men'].flatMap(category => {
    const race = event[category];
    if (!race || race.winner || race.cancelled || race.date < earliest || race.date > day) return [];
    return [{ name: event.name, date: race.date, category: category === 'women' ? 'vrouwen' : 'mannen' }];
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
