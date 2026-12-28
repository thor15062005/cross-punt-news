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
export type Ranking = { round: number; total: number; date: string; results: Standing[]; source?: string };

export function source(id: Competition['id'], category: Category, ranking: Ranking) {
  if (ranking.source === 'Cyclocross24' || (!ranking.source && ranking.round <= 5)) {
    return `https://cyclocross24.com/nl/standings/${id}/${season}/${category === 'women' ? 'WE' : 'ME'}/`;
  }
  if (id === 'uci-world-cup') return 'https://www.ucicyclocrossworldcup.com/nl/klassement';
  if (id === 'superprestige') return 'https://www.superprestigecyclocross.be/nl/klassement';
  return `https://x2otrofee.be/klassement-elite-${category === 'women' ? 'vrouwen' : 'mannen'}/`;
}

export const standings = competitions.map(competition => ({
  ...competition,
  ...snapshot.rankings[competition.id],
}));
