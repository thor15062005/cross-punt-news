import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const ordinal = ['eerste', 'tweede', 'derde', 'vierde', 'vijfde', 'zesde', 'zevende', 'achtste', 'negende', 'tiende'];
const points = number => number === 1 ? 'één punt' : `${number} punten`;

function stories(table) {
  const { series, category, riders, places, source, pdf } = table;
  const round = places.length;
  const last = places.at(-1);
  const sources = [
    { title: `Klassement ${series}`, url: source },
    { title: `Punten per manche bij de ${category}`, url: pdf },
  ];
  const proposals = [];
  for (const [index, rider] of riders.slice(0, 10).entries()) {
    const { name, scores } = rider;
    const position = ordinal[index];
    const total = Number(rider.value);
    const best = Math.max(...scores);
    const bestRounds = places.filter((_, i) => scores[i] === best);
    const gains = scores.filter(score => score > 0).length;
    const next = riders[index + 1];
    const gap = total - Number(next?.value);
    const context = `Na de ${ordinal[round - 1] ?? round + 'e'} manche in ${last} staat ${name} ${position} bij de ${category} in de ${series}.`;
    const key = `${series}-${category}-${name}-${round}`;
    const common = { key, photoSubject: name, sources };
    if (gap > 0 && gap <= 10) {
      proposals.push({
        ...common,
        title: `${name} houdt ${next.name} met ${points(gap)} achter zich`,
        summary: `In de ${series} telt ${name} nu ${total} punten. ${next.name} volgt met ${next.value} punten.`,
        paragraphs: [
          context,
          `In ${last} kreeg ${name} ${points(scores.at(-1))} en ${next.name} ${points(next.scores.at(-1))}. Voor die manche stonden ze op ${total - scores.at(-1)} en ${Number(next.value) - next.scores.at(-1)} punten.`,
          `Op de ${ordinal[index + 1] ?? 'elfde'} plaats volgt ${next.name} met ${next.value} punten. Het verschil bedraagt nu ${points(gap)}.`,
        ],
      });
    } else if (gains >= 2 && bestRounds.length < round) {
      const venues = new Intl.ListFormat('nl-BE').format(bestRounds);
      proposals.push({
        ...common,
        title: `${venues} ${bestRounds.length === 1 ? 'levert' : 'leveren'} ${name} de meeste punten op`,
        summary: `${name} haalde in ${venues} ${points(best)} per manche. Dat is de beste persoonlijke score in de ${series} dit seizoen.`,
        paragraphs: [
          context,
          `In ${venues} behaalde ${name} ${points(best)} per manche. ${bestRounds.length > 1 ? 'Samen zijn die crossen' : 'Die cross is'} goed voor ${points(best * bestRounds.length)} van het totaal van ${total}.`,
          `De andere manches leverden samen ${points(total - best * bestRounds.length)} op. ${index ? `De achterstand op leider ${riders[0].name} bedraagt ${points(Number(riders[0].value) - total)}.` : `De voorsprong op ${next.name} bedraagt ${points(gap)}.`}`,
        ],
      });
    }
  }
  return proposals;
}

export async function dailyStories() {
  const { stdout } = await run('python3', ['scripts/update-standings.py', '--news'], { timeout: 180_000 });
  const tables = JSON.parse(stdout).sort((a, b) => b.date.localeCompare(a.date));
  const groups = tables.map(stories);
  const ordered = [];
  for (let i = 0; i < 10; i++) {
    for (const group of groups) {
      if (group[i]) ordered.push(group[i]);
    }
  }
  return ordered;
}
