import { readFile } from 'node:fs/promises';

export async function dailyTarget(day) {
  const { events } = JSON.parse(await readFile('content/calendar.json', 'utf8'));
  const raceDay = events.some(event => [event.women, event.men].some(
    race => race?.date === day && !race.cancelled
  ));
  return raceDay ? 2 : 3;
}

export function dailyCount(files, day) {
  return [...files].filter(name => name.startsWith(`veldritfeit-${day}-`) && name.endsWith('.mdoc')).length;
}
