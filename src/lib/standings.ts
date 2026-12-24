import snapshot from '../../content/standings.json' with { type: 'json' };

export const competitions = [
  { id: 'uci-world-cup', title: 'Wereldbeker', timed: false },
  { id: 'superprestige', title: 'Superprestige', timed: false },
  { id: 'x2o-trofee', title: 'X2O Trofee', timed: true },
] as const;

export const season = snapshot.season;
export type Competition = typeof competitions[number];
export type Category = 'women' | 'men';
export type Standing = { name: string; value: string };
export type Ranking = { round: number; total: number; date: string; results: Standing[] };

export function source(id: string, category: Category) {
  return `https://cyclocross24.com/nl/standings/${id}/${season}/${category === 'women' ? 'WE' : 'ME'}/`;
}

function riderName(raw: string) {
  const parts = raw.trim().split(/\s+/);
  const first = parts.findIndex(part => part.toUpperCase() !== part);
  if (first < 1) throw new Error('Onbekende naamvolgorde');
  const surname = parts.slice(0, first).map(part =>
    ['VAN', 'DER', 'DEN', 'DE', 'VON'].includes(part) ? part.toLowerCase() :
      part.toLowerCase().replace(/(^|[-’'])(\p{L})/gu, match => match.toUpperCase())
  );
  return [...parts.slice(first), ...surname].join(' ');
}

export function parseRanking(html: string, timed: boolean): Ranking {
  const races = html.split("class='cx-cal-row cx-cal-row-standings ").slice(1);
  const completed = races.filter(row => row.split('</li>')[0].includes('cx-cal-results'));
  const date = completed.at(-1)?.match(/datetime='(\d{4}-\d{2}-\d{2})'/)?.[1];
  const rows = html.split(timed ? "<tr class='r1_row'>" : "<div class='cx-stnd-row' role='row'>").slice(1);
  if (!date || !rows.length || !html.includes(season)) throw new Error('Onvolledig klassement');
  const results = rows.map((row, index) => {
    const position = row.match(/(?:stand_position'|cx-stnd-pos' role='cell')>(\d+)</)?.[1];
    const rider = row.match(/class='rurl'>([^<]+)</)?.[1];
    const value = row.match(/(?:stand_time cx24_points'|cx-stnd-pts' role='cell')>([\d:]+)</)?.[1];
    if (Number(position) !== index + 1 || !rider || !value || timed !== value.includes(':')) {
      throw new Error('Ongeldige rij in klassement');
    }
    return { name: riderName(rider), value };
  });
  return { round: completed.length, total: races.length, date, results };
}

export async function getStandings() {
  return Promise.all(competitions.map(async competition => {
    const saved = snapshot.rankings[competition.id];
    try {
      const [women, men] = await Promise.all((['women', 'men'] as const).map(async category => {
        const response = await fetch(source(competition.id, category), {
          signal: AbortSignal.timeout(6000),
          next: { revalidate: 3600 },
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const ranking = parseRanking(await response.text(), competition.timed);
        if (ranking.round < saved[category].round) throw new Error('Oudere tussenstand');
        return ranking;
      }));
      if (women.date !== men.date || women.round !== men.round) throw new Error('Verschillende wedstrijddagen');
      return { ...competition, women, men, fetched: true };
    } catch (error) {
      console.warn(competition.id, 'Opgeslagen tussenstand gebruikt', String(error));
      return { ...competition, ...saved, fetched: false };
    }
  }));
}
