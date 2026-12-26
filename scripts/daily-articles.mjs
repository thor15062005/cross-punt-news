import { readFile } from 'node:fs/promises';

export function belgianDay() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const { year, month, day } = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${year}-${month}-${day}`;
}

export async function isRaceDay(day) {
  const { events } = JSON.parse(await readFile('content/calendar.json', 'utf8'));
  return events.some(event => [event.women, event.men].some(
    race => race?.date === day && !race.cancelled
  ));
}

export async function dailyTarget(day) {
  return await isRaceDay(day) ? 2 : 3;
}

export function dailyCeiling(day, target, extra) {
  if (extra === 'noon' && day === '2026-12-26') return 4;
  return target + Number(extra === 'true');
}

export function dailyCount(files, day) {
  return [...files].filter(name => name.startsWith(`veldritfeit-${day}-`) && name.endsWith('.mdoc')).length;
}
