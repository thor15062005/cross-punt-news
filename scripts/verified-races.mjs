import { readFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';
import { pendingRaces } from './calendar-results.mjs';

const organisers = {
  Superprestige: 'https://www.superprestigecyclocross.be',
  'UCI Wereldbeker': 'https://www.ucicyclocrossworldcup.com',
};
const run = promisify(execFile);
const additional = /^(X2O Trofee|Belgisch Kampioenschap|UCI Wereldkampioenschap) /;
const clock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

function seconds(time) {
  return time.split(':').reduce((value, part) => value * 60 + Number(part), 0);
}

function sameWinner(calendarName, officialName) {
  const normalize = name => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  return !calendarName || normalize(calendarName) === normalize(officialName);
}

export function afterFinish(date, start, duration, timestamp, now = Date.now()) {
  if (!start || start === '00:00' || !Number.isFinite(timestamp) || timestamp > now) return false;
  const [day, time] = clock.format(timestamp).split(' ');
  return day === date && seconds(time) > seconds(start + ':00') + seconds(duration);
}

function resultFromPage(page, race, organiser, origin) {
  const place = race.name.slice(organiser.length + 1).split(' - ')[0];
  const stamp = race.date.slice(2).split('-').reverse().join('/');
  const sections = page.split('class="accordion--uitslagen-location">').slice(1).filter(section =>
    section.split('<')[0].trim() === place && section.includes(`class="accordion--uitslagen-date">${stamp}<`)
  );
  if (sections.length !== 1) return null;
  const label = race.category === 'mannen' ? 'Mannen' : 'Vrouwen';
  const block = sections[0].split(new RegExp(`<h3>Elite ${label}\\s*:</h3>`))[1]?.split('<h3>')[0];
  if (!block) return null;
  const podium = [...block.matchAll(/<p>([123])\. ([^<>]+?) \([A-Z]{3}\)<\/p>\s*<p class="rankings-top-3-time">([^<]+)<\/p>/g)]
    .map(([, rank, name, time]) => ({ rank, name: name.replaceAll('&#039;', "'").trim(), time }));
  if (podium.length !== 3 || podium.some((rider, index) => Number(rider.rank) !== index + 1)) return null;
  const [first, second, third] = podium;
  if (!/^0[01]:[0-5]\d:[0-5]\d$/.test(first.time) || seconds(first.time) < 1200) return null;
  const gaps = [second, third].map(rider => rider.time.match(/^\+(\d{2}:[0-5]\d)&quot;$/)?.[1]);
  if (gaps.some(gap => !gap) || seconds(gaps[1]) < seconds(gaps[0])) return null;
  const link = block.match(/<a href="([^"]+)" target="_blank">Bekijk<\/a>/)?.[1];
  if (!link) return null;
  const pdf = new URL(link);
  if (pdf.origin !== origin || !/^\/(?:nl\/files\/|storage\/rankings\/file_results\/)/.test(pdf.pathname)) return null;
  const version = pdf.searchParams.get('t') ?? pdf.pathname.split('/').at(-1);
  if (!/^\d{10}$/.test(version)) return null;
  return { place, first, second, third, gaps, pdf: pdf.href, timestamp: Number(version) * 1000 };
}

async function download(url) {
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response;
}

async function raceSources(day, existing) {
  const pending = await pendingRaces(day, existing);
  const { season } = JSON.parse(await readFile('content/calendar.json', 'utf8'));
  const starts = JSON.parse(await readFile('content/race-starts.json', 'utf8'));
  const times = JSON.parse(await readFile('content/race-times.json', 'utf8'));
  const races = pending.flatMap(race => {
    const start = times[race.id] ?? starts[race.date]?.[race.category === 'vrouwen' ? 0 : 1];
    if (!start || start === '00:00') return [];
    if (!additional.test(race.name) && !Object.keys(organisers).some(name => race.name.startsWith(name + ' '))) return [];
    return [{ ...race, start }];
  });
  return { season, races };
}

export async function watchRaces(day, existing, wait = delay) {
  const sources = await raceSources(day, existing);
  if (!sources.races.length) {
    console.log('Geen openstaande wedstrijdverslagen.');
    return [];
  }
  // A missed half-hourly run leaves a one-hour gap. Keep polling across that gap.
  const interval = 180_000;
  const deadline = Date.now() + 66 * 60_000;
  for (;;) {
    const results = await checkResults(sources);
    if (results.length || Date.now() + interval > deadline) return results;
    const [today, time] = clock.format(deadline).split(' ');
    const waiting = sources.races.some(race => !race.report && race.date === day &&
      (today > day || seconds(race.start + ':00') + 1200 <= seconds(time)));
    if (!waiting) return [];
    console.log('Nog geen officiële uitslag na de finish. Nieuwe controle over drie minuten.');
    await wait(interval);
  }
}

export async function verifiedRaces(day, existing) {
  return checkResults(await raceSources(day, existing));
}

async function checkResults({ season, races: pending }) {
  const verified = [];
  for (const race of pending.filter(item => additional.test(item.name))) {
    try {
      const { stdout } = await run('python3', ['scripts/official-results.py', JSON.stringify(race)], { timeout: 90_000 });
      const result = JSON.parse(stdout);
      if (!result) continue;
      const [first, second, third] = result.podium;
      const secondary = result.pdf.startsWith('https://cyclocross24.com/');
      if (secondary) {
        if (!afterFinish(race.date, race.start, first.time, result.timestamp)) continue;
      } else {
        const [date, time] = clock.format(result.timestamp).split(' ');
        if (result.timestamp > Date.now() || date < race.date ||
            (date === race.date && seconds(time) <= seconds(race.start + ':00') + seconds(first.time))) continue;
      }
      if (!sameWinner(race.winner, first.name)) continue;
      const gap = rider => seconds(rider.time) - seconds(first.time);
      const difference = rider => gap(rider) === 0 ? 'in dezelfde tijd' : `op ${gap(rider)} seconden`;
      const championship = race.name.startsWith('Belgisch') ? 'het BK' : 'het WK';
      const competition = race.name.startsWith('X2O') ? 'de X²O Trofee' : championship;
      verified.push({ ...race, winner: first.name, pdf: result.pdf, source: result.source,
        secondary,
        podium: result.podium, gaps: [gap(second), gap(third)],
        title: `${first.name} wint ${competition} in ${race.place} bij de ${race.category}`,
        summary: `${first.name} wint in ${race.place} voor ${second.name} en ${third.name}.`,
        paragraphs: [
          `${first.name} won de elitewedstrijd bij de ${race.category} in ${race.place}. De winnende tijd bedroeg ${first.time.replace(/^0:/, '')}.`,
          `${second.name} eindigde als tweede ${difference(second)}. ${third.name} werd derde ${difference(third)}.`,
        ],
      });
      console.log(`Bevestigd na de finish: ${race.name} ${race.category}, ${new Date(result.timestamp).toISOString()}`);
    } catch (error) {
      console.log(`Geen bevestigde uitslag van ${race.name} ${race.category}: ${error.message}`);
    }
  }
  for (const [organiser, origin] of Object.entries(organisers)) {
    const races = pending.filter(race => race.name.startsWith(organiser + ' '));
    if (!races.length) continue;
    try {
      const source = origin + '/nl/uitslagen';
      const html = await (await download(source)).text();
      const page = html.split(`data-year="${season}"`)[1]?.split('data-year=')[0];
      if (!page) continue;
      for (const race of races) {
        const result = resultFromPage(page, race, organiser, origin);
        const { start } = race;
        if (!result || !afterFinish(race.date, start, result.first.time, result.timestamp)) continue;
        const response = await download(result.pdf);
        const modified = Date.parse(response.headers.get('last-modified'));
        const bytes = Buffer.from(await response.arrayBuffer());
        // The organiser can timestamp the link one second before the file is saved.
        if (!bytes.subarray(0, 5).equals(Buffer.from('%PDF-')) ||
            Math.abs(modified - result.timestamp) > 1000 ||
            !afterFinish(race.date, start, result.first.time, modified)) continue;
        const { first, second, third, gaps, place } = result;
        if (!sameWinner(race.winner, first.name)) continue;
        verified.push({ ...race, winner: first.name, pdf: result.pdf, source,
          podium: [first, second, third], gaps: gaps.map(seconds),
          title: `${first.name} wint in ${place} bij de ${race.category}`,
          summary: `${first.name} wint de veldrit in ${place} voor ${second.name} en ${third.name}.`,
          paragraphs: [
            `${first.name} won de veldrit bij de elite ${race.category} in ${place}. De winnende tijd bedroeg ${first.time.replace(/^00:/, '')}.`,
            `${second.name} eindigde als tweede op ${seconds(gaps[0])} seconden. ${third.name} werd derde op ${seconds(gaps[1])} seconden.`,
          ],
        });
        console.log(`Bevestigd na de finish: ${race.name} ${race.category}, ${new Date(modified).toISOString()}`);
      }
    } catch (error) {
      console.log(`Geen bevestigde uitslag van ${organiser}: ${error.message}`);
    }
  }
  return verified;
}
