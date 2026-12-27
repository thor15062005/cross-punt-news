import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const ordinal = ['eerste', 'tweede', 'derde', 'vierde', 'vijfde', 'zesde', 'zevende', 'achtste', 'negende', 'tiende'];
const points = number => number === 1 ? 'één punt' : `${number} punten`;
const sum = scores => scores.reduce((total, score) => total + score, 0);
const city = place => place === 'Namur' ? 'Namen' : place;
const dateFormat = new Intl.DateTimeFormat('nl-BE', { day: 'numeric', month: 'long', timeZone: 'UTC' });

function stories(table, day) {
  const { series, category, riders, source, pdf } = table;
  const places = table.places.map(city);
  const round = places.length;
  const last = places.at(-1);
  const nextRace = table.next && table.next.date > day
    ? `De volgende manche is op ${dateFormat.format(new Date(table.next.date))} in ${city(table.next.place)}.`
    : '';
  const previous = riders.map(rider => sum(rider.scores.slice(0, -1)));
  const sources = [
    { title: `Klassement ${series}`, url: source },
    { title: `Punten per manche bij de ${category}`, url: pdf },
  ];
  const proposals = [];
  for (const [index, rider] of riders.slice(0, 10).entries()) {
    const { name, scores } = rider;
    const position = ordinal[index];
    const total = Number(rider.value);
    const next = riders[index + 1];
    const gap = total - Number(next?.value);
    const context = `Na ${round} van de ${table.total} manches staat ${name} ${position} bij de ${category} in de ${series}.`;
    const key = `${series}-${category}-${name}-${round}`;
    const common = { key, photoSubject: name, sources };
    const previousRank = 1 + previous.filter(value => value > previous[index]).length;
    const gained = previousRank - index - 1;
    const leader = riders[0];
    const deficit = Number(leader.value) - total;
    const gain = scores.at(-1) - leader.scores.at(-1);
    if (gained > 0 && scores.at(-1) > 0 && Number(riders[index - 1]?.value) !== total) {
      proposals.push({
        ...common,
        title: `${name} klimt in ${last} naar de ${position} plaats in de ${series}`,
        summary: `Met ${points(scores.at(-1))} in ${last} komt ${name} op ${total} punten in de ${series}.`,
        paragraphs: [
          `Voor de cross in ${last} stond ${name} op ${previous[index]} punten. Met ${points(scores.at(-1))} erbij komt het totaal op ${total}. ${context}`,
          index ? `De volgende plaats is in handen van ${riders[index - 1].name}. Het verschil bedraagt ${points(Number(riders[index - 1].value) - total)}.` : `De nieuwe leider heeft ${points(gap)} voorsprong op ${next.name}.`,
          nextRace,
        ],
      });
    } else if (index && gain >= 3 && deficit > 0) {
      proposals.push({
        ...common,
        title: `${name} loopt in ${last} ${points(gain)} in op ${leader.name}`,
        summary: `De achterstand in de ${series} slinkt van ${deficit + gain} naar ${points(deficit)}.`,
        paragraphs: [
          `In ${last} haalde ${name} ${points(scores.at(-1))}. Klassementsleider ${leader.name} pakte er ${leader.scores.at(-1)}. Voor de cross bedroeg het verschil ${points(deficit + gain)}.`,
          `${context} Met ${total} punten volgt ${name} op ${points(deficit)} van ${leader.name}, die er ${leader.value} heeft.`,
          nextRace,
        ],
      });
    } else if (gap > 0 && gap <= 12 && scores.at(-1) !== next.scores.at(-1)) {
      const before = previous[index] - previous[index + 1];
      const change = before === 0 ? 'Voor de wedstrijd stonden ze gelijk.'
        : before < 0 ? `Voor de wedstrijd lag ${next.name} nog ${points(-before)} voor.`
        : `Voor de wedstrijd bedroeg het verschil ${points(before)}.`;
      proposals.push({
        ...common,
        title: `${name} ${before < 0 ? 'passeert' : 'houdt'} ${next.name}${before < 0 ? '' : ' achter zich'} in de ${series}`,
        summary: `Na ${last} scheiden ${points(gap)} de twee in het klassement.`,
        paragraphs: [
          `${change} In ${last} kreeg ${name} ${points(scores.at(-1))} en ${next.name} ${points(next.scores.at(-1))}.`,
          `${context} Met ${total} punten heeft ${name} nu ${points(gap)} meer dan ${next.name}.`,
          nextRace,
        ],
      });
    } else if (round >= 4 && sum(scores.slice(-2)) > sum(scores.slice(-4, -2))) {
      const recent = sum(scores.slice(-2));
      const earlier = sum(scores.slice(-4, -2));
      proposals.push({
        ...common,
        title: `${name} verzamelt ${points(recent)} in twee manches`,
        summary: `In ${places.at(-2)} en ${last} haalde ${name} samen ${points(recent - earlier)} meer dan in de twee voorgaande crossen.`,
        paragraphs: [
          `De laatste twee manches leverden ${name} ${points(recent)} op. In ${places.at(-2)} kwamen er ${scores.at(-2)} bij, in ${last} nog eens ${scores.at(-1)}.`,
          `In ${places.at(-4)} en ${places.at(-3)} bleef het bij ${points(earlier)}. ${context}`,
          nextRace,
        ],
      });
    }
  }
  return proposals.map(story => ({ ...story, paragraphs: story.paragraphs.filter(Boolean) }));
}

export async function dailyStories(day) {
  const { stdout } = await run('python3', ['scripts/update-standings.py', '--news'], { timeout: 180_000 });
  const tables = JSON.parse(stdout).sort((a, b) => b.date.localeCompare(a.date));
  const groups = tables.map(table => stories(table, day));
  const ordered = [];
  for (let i = 0; i < 10; i++) {
    for (const group of groups) {
      if (group[i]) ordered.push(group[i]);
    }
  }
  return ordered;
}
