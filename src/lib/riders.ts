import calendar from '../../content/calendar.json';
import startlists from '../../content/startlists.json';
import { standings, type Category, type Ranking } from './standings';

export const categories = { women: 'Vrouwen', men: 'Mannen' } as const;

export function riderKey(name: string) {
  return name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function riders(category: Category) {
  const names = new Map<string, string>();
  for (const series of standings) {
    for (const { name } of series[category].results) names.set(riderKey(name), name);
  }
  for (const event of calendar.events) {
    const winner = event[category].winner;
    if (winner && !names.has(riderKey(winner))) names.set(riderKey(winner), winner);
  }
  return [...names.values()].sort((a, b) => a.localeCompare(b, 'nl'));
}

function seconds(value: string) {
  return value.split(':').reduce((total, part) => total * 60 + Number(part), 0);
}

export function compare(ranking: Ranking, timed: boolean, first: string, second: string) {
  const find = (name: string) => {
    const index = ranking.results.findIndex(row => riderKey(row.name) === riderKey(name));
    if (index < 0) return null;
    const value = ranking.results[index].value;
    return {
      label: `${index + 1}e · ${timed ? (index ? '+' : '') + value : value + ' pt'}`,
      score: timed ? (index ? -seconds(value) : 0) : Number(value),
    };
  };
  const a = find(first);
  const b = find(second);
  let difference = 'Geen vergelijking mogelijk';
  if (a && b) {
    const gap = Math.abs(a.score - b.score);
    const lead = timed ? `${Math.floor(gap / 60)}:${String(gap % 60).padStart(2, '0')}` :
      `${gap} ${gap === 1 ? 'punt' : 'punten'}`;
    difference = gap ? `${a.score > b.score ? first : second} leidt met ${lead}` : 'Gelijke stand';
  }
  return { first: a?.label ?? 'Geen plaats', second: b?.label ?? 'Geen plaats', difference };
}

const startTimes: Record<string, [string, string]> = {
  '2026-12-25': ['13:40', '15:10'],
  '2026-12-26': ['13:40', '15:10'],
  '2026-12-27': ['13:40', '15:10'],
  '2026-12-29': ['13:40', '15:10'],
  '2026-12-30': ['18:30', '20:00'],
  '2027-01-01': ['13:45', '15:00'],
  '2027-01-02': ['13:40', '15:10'],
  '2027-01-03': ['13:40', '15:10'],
  '2027-01-09': ['15:00', '00:00'],
  '2027-01-10': ['00:00', '15:15'],
  '2027-01-17': ['13:40', '15:10'],
  '2027-01-23': ['13:40', '15:10'],
  '2027-01-24': ['13:40', '15:10'],
  '2027-01-30': ['15:10', '00:00'],
  '2027-01-31': ['00:00', '15:10'],
  '2027-02-14': ['13:45', '15:00'],
};

const entries: Record<string, { source: string; riders: string[] }> = startlists;

export const races = calendar.events.filter(event =>
  !event.women.cancelled && !event.men.cancelled &&
  /^(UCI Wereldbeker|Superprestige|X2O Trofee|Belgisch Kampioenschap|UCI Wereldkampioenschap) /.test(event.name)
).map(event => {
  function entry(category: Category) {
    const race = event[category];
    const time = startTimes[race.date]?.[category === 'women' ? 0 : 1] ?? '00:00';
    const list = entries[race.id];
    const starters = list?.riders.slice().sort((a, b) => a.localeCompare(b, 'nl')) ?? [];
    return { ...race, time, deadline: race.date + 'T' + time, starters, source: list?.source };
  }
  return { name: event.name, women: entry('women'), men: entry('men') };
});

export type Race = typeof races[number];
const clock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export function belgianTime(date: Date) {
  return clock.format(date).replace(' ', 'T');
}

export function isOpen(entry: Race[Category], now: string) {
  return !entry.winner && now < entry.deadline;
}
