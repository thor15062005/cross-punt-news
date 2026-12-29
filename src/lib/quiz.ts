import calendar from '../../content/calendar.json' with { type: 'json' };
import worldCups from '../../content/quiz-world-cups.json' with { type: 'json' };

type Race = { date: string; cancelled?: boolean; winner?: string };
type Event = { name: string; women: Race; men: Race };
export type Question = { text: string; choices: string[]; answer: string; explanation: string };

const series = ['UCI Wereldbeker', 'Superprestige', 'X2O Trofee', 'Belgisch Kampioenschap', 'UCI Wereldkampioenschap'];
const competitions = ['Wereldbeker', 'Superprestige', 'X2O Trofee'];
const start = '2026-12-25';
const dateFormat = new Intl.DateTimeFormat('nl-BE', { day: 'numeric', month: 'long', timeZone: 'UTC' });

export function formatDate(date: string) {
  return dateFormat.format(new Date(date));
}

function question(text: string, answer: string, alternatives: string[], explanation: string): Question {
  return { text, answer, choices: [answer, ...alternatives], explanation };
}

const previousWinners: Record<string, [number, string, string]> = {
  'Heusden-Zolder': [2025, 'Amandine Fouquenet', 'Tibor Del Grosso'],
  Gavere: [2025, 'Lucinda Brand', 'Mathieu van der Poel'],
  Namur: [2025, 'Lucinda Brand', 'Mathieu van der Poel'],
  Besançon: [2024, 'Fem van Empel', 'Mathieu van der Poel'],
  Diegem: [2025, 'Puck Pieterse', 'Tibor Del Grosso'],
  Baal: [2026, 'Lucinda Brand', 'Mathieu van der Poel'],
  Gullegem: [2026, 'Amandine Fouquenet', 'Niels Vandeputte'],
  Zonhoven: [2026, 'Ceylin del Carmen Alvarado', 'Mathieu van der Poel'],
  Benidorm: [2026, 'Lucinda Brand', 'Mathieu van der Poel'],
  Hoogerheide: [2026, 'Puck Pieterse', 'Mathieu van der Poel'],
  Lille: [2026, 'Ceylin del Carmen Alvarado', 'Niels Vandeputte'],
  Brussels: [2026, 'Ceylin del Carmen Alvarado', 'Michael Vanthourenhout'],
};

const scheduled = series.flatMap((name, index) => {
  const events: Event[] = calendar.events.filter(event => event.name.startsWith(name + ' '));
  return events.flatMap((event, round) => {
    const place = event.name.slice(name.length + 1).split(' - ')[0];
    const dates = [...new Set([event.women, event.men].filter(race => !race.cancelled).map(race => race.date))];
    return dates.filter(date => date >= start).map(date => ({
      date, place, title: event.name, series: name, index, round, events,
      women: date === event.women.date,
      split: event.women.date !== event.men.date,
    }));
  });
}).sort((a, b) => a.date.localeCompare(b.date));

type RaceQuiz = typeof scheduled[number];
type SeasonQuiz = {
  date: string;
  title: string;
  place: string;
  edition: number;
  split: false;
  women: false;
};
export type QuizDay = RaceQuiz | SeasonQuiz;

const raceDates = new Set(calendar.events.flatMap(event =>
  [event.women, event.men].filter(race => !race.cancelled).map(race => race.date)
));
const quizzes: QuizDay[] = [...scheduled];
let edition = 0;
const seasonEnd = Date.parse(`${calendar.season.slice(-4)}-07-31`);
for (let time = Date.parse('2026-12-28'); time <= seasonEnd; time += 86400000) {
  const date = new Date(time).toISOString().slice(0, 10);
  if (raceDates.has(date)) continue;
  quizzes.push({
    date, edition: edition++, split: false, women: false,
    title: 'Vijf seizoenen veldrijden', place: 'Seizoensquiz',
  });
}
quizzes.sort((a, b) => a.date.localeCompare(b.date));

export function quizSchedule(now: Date) {
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(now);
  const fields = Object.fromEntries(parts.map(part => [part.type, part.value]));
  const today = `${fields.year}-${fields.month}-${fields.day}`;
  const released = quizzes.filter(day => day.date < today || (day.date === today && Number(fields.hour) >= 8));
  const next = quizzes[released.length];
  return { released: released.reverse(), next };
}

function championships(day: RaceQuiz): Question[] {
  const belgian = day.index === 3;
  const previous = belgian ? 'Beringen' : 'Hulst';
  const winner = day.women
    ? (belgian ? 'Marion Norbert Riberolle' : 'Lucinda Brand')
    : (belgian ? 'Thibau Nys' : 'Mathieu van der Poel');
  const rivals = day.women
    ? (belgian ? ['Fleur Moors', 'Alicia Franck', 'Julie Brouwers'] : ['Puck Pieterse', 'Fem van Empel', 'Ceylin del Carmen Alvarado'])
    : (belgian ? ['Emiel Verstrynge', 'Michael Vanthourenhout', 'Joran Wyseure'] : ['Tibor Del Grosso', 'Thibau Nys', 'Wout van Aert']);
  const defending = question(`Wie won in 2026 in ${previous} de titel bij de ${day.women ? 'elitevrouwen' : 'elitemannen'}?`,
    winner, rivals, `${winner} won het ${belgian ? 'BK' : 'WK'} in ${previous}.`);
  const podium = belgian
    ? (day.women
      ? question('Wie pakte het zilver bij de elitevrouwen op het BK in Beringen in 2026?', 'Fleur Moors',
        ['Julie Brouwers', 'Alicia Franck', 'Jinse Peeters'], 'Fleur Moors eindigde als tweede achter Marion Norbert Riberolle.')
      : question('Wie duelleerde in de slotronde met Thibau Nys om de Belgische titel in 2026?', 'Emiel Verstrynge',
        ['Michael Vanthourenhout', 'Joran Wyseure', 'Laurens Sweeck'], 'Verstrynge won zilver. Vanthourenhout pakte brons.'))
    : (day.women
      ? question('Waar won Lucinda Brand haar eerste wereldtitel bij de elite?', 'Oostende',
        ['Hulst', 'Hoogerheide', 'Tábor'], 'Brand won in 2021 in Oostende en in 2026 in Hulst.')
      : question('Wie pakte op het WK van 2026 het brons bij de elitemannen?', 'Thibau Nys',
        ['Tibor Del Grosso', 'Wout van Aert', 'Emiel Verstrynge'], 'Nys eindigde achter Van der Poel en Del Grosso.'));
  if (belgian) {
    const programme = day.women
      ? question('Welke categorieën rijden in Bilzen samen met de elitevrouwen?', 'Beloften en elite 2',
        ['Junioren en beloften', 'Junioren en elite 2', 'Nieuwelingen en junioren'],
        'In de vrouwenwedstrijd worden drie Belgische titels verdeeld.')
      : question('Wie pakte in 2026 het brons bij de elitemannen op het BK in Beringen?', 'Michael Vanthourenhout',
        ['Emiel Verstrynge', 'Joran Wyseure', 'Laurens Sweeck'], 'Vanthourenhout eindigde achter Nys en Verstrynge.');
    const previousCross = day.women
      ? winnersQuestion('Wie wonnen de Belgische wereldbekercross in Namen in december 2026?',
        'Lucinda Brand', 'Wout van Aert', 'Brand en Van Aert wonnen op de Citadel van Namen.')
      : winnersQuestion('Wie wonnen de kerstcross in Heusden-Zolder in 2026?',
        'Aniek van Alphen', 'Joran Wyseure', 'Van Alphen en Wyseure wonnen de zesde manche van de Superprestige.');
    const form = day.women
      ? question('Welke renster won in december 2026 de wereldbekercrossen in Antwerpen, Koksijde en Gavere?',
        'Sara Casasola', ['Lucinda Brand', 'Puck Pieterse', 'Marie Schreiber'], 'Casasola won de drie manches vóór de cross in Namen.')
      : question('Welke Belg won in 2026 de wereldbekercross in Glasgow?', 'Michael Vanthourenhout',
        ['Thibau Nys', 'Joran Wyseure', 'Wout van Aert'], 'Vanthourenhout won de derde manche van het seizoen in Glasgow.');
    return [defending, podium, programme, previousCross, form];
  }
  const past = championshipsBySeason['2023-2024'][day.women ? 0 : 1];
  const final = championshipsBySeason['2024-2025'][day.women ? 0 : 1];
  const history = day.women
    ? question('In welke volgorde vonden de WK’s van 2023, 2024 en 2025 plaats?', 'Hoogerheide, Tábor, Liévin',
      ['Tábor, Hoogerheide, Liévin', 'Liévin, Tábor, Hoogerheide', 'Hoogerheide, Liévin, Tábor'],
      'Fem van Empel won in die drie steden drie wereldtitels op rij.')
    : question('In welke stad pakte Thibau Nys de wereldtitel bij de beloften, 25 jaar na zijn vader?', 'Hoogerheide',
      ['Tábor', 'Hulst', 'Liévin'], 'Thibau Nys won in 2023 in Hoogerheide, 25 jaar na Sven Nys.');
  return [defending, podium, past, final, history];
}

const championshipsBySeason: Record<string, Question[]> = {
  '2022-2023': [
    question('Wie pakte zilver bij de elitevrouwen op het WK van 2022–2023 in Hoogerheide?', 'Puck Pieterse',
      ['Lucinda Brand', 'Fem van Empel'], 'Pieterse eindigde tussen wereldkampioene Van Empel en Brand.'),
    question('Tegen wie won Mathieu van der Poel de sprint om de wereldtitel in 2022–2023?', 'Wout van Aert',
      ['Eli Iserbyt', 'Laurens Sweeck'], 'Van der Poel klopte Van Aert in Hoogerheide en pakte zijn vijfde wereldtitel.'),
  ],
  '2023-2024': [
    question('Wie won bij de junioren meisjes op het WK in Tábor in 2023–2024?', 'Célia Gery',
      ['Zoe Bäckstedt', 'Isabella Holmgren'], 'De Française Célia Gery veroverde de regenboogtrui bij de junioren.'),
    question('Welke Nederlander won in 2023–2024 de wereldtitel bij de beloften in Tábor?', 'Tibor Del Grosso',
      ['Pim Ronhaar', 'Joris Nieuwenhuis'], 'Del Grosso won in Tábor zijn eerste wereldtitel bij de beloften.'),
  ],
  '2024-2025': [
    question('Hoeveel wereldtitels op rij had Fem van Empel na het WK van 2024–2025 in Liévin?', 'Drie',
      ['Twee', 'Vier'], 'Van Empel won achtereenvolgens in Hoogerheide, Tábor en Liévin.'),
    question('Welk Belgisch record evenaarde Mathieu van der Poel op het WK van 2024–2025?', 'Zeven wereldtitels',
      ['Vijf wereldtitels', 'Acht wereldtitels'], 'In Liévin kwam Van der Poel op gelijke hoogte met Eric De Vlaeminck.'),
  ],
  '2025-2026': [
    question('Wie volgde Fem van Empel in 2025–2026 op als wereldkampioene bij de elite?', 'Lucinda Brand',
      ['Puck Pieterse', 'Ceylin del Carmen Alvarado'], 'Brand won in Hulst haar tweede wereldtitel bij de elite, na haar zege in Oostende in 2021.'),
    question('In welke ronde reed Mathieu van der Poel weg op het WK van 2025–2026 in Hulst?', 'De tweede ronde',
      ['De eerste ronde', 'De laatste ronde'], 'Van der Poel liet Tibor Del Grosso en Thibau Nys vroeg in de tweede ronde achter en won zijn achtste wereldtitel.'),
  ],
};

function countQuestion(text: string, count: number, explanation: string) {
  const first = Math.max(0, count - 2);
  const alternatives = [first, first + 1, first + 2, first + 3].filter(n => n !== count);
  return question(text, String(count), alternatives.map(String), explanation);
}

function seasonQuestions(day: SeasonQuiz): Question[] {
  const rounds = calendar.events
    .filter(event => event.name.startsWith('UCI Wereldbeker ') && event.women.date < day.date &&
      event.men.date < day.date && event.women.winner && event.men.winner &&
      !event.women.cancelled && !event.men.cancelled)
    .map(event => [
      event.name.slice('UCI Wereldbeker '.length).replace('Namur', 'Namen').replace('Tabor', 'Tábor'),
      event.women.winner!, event.men.winner!.replace('Wout Van Aert', 'Wout van Aert'),
    ]);
  const seasons = [...Object.entries(worldCups), [calendar.season, rounds] as const].slice(-5);
  const questions: Question[] = [];
  for (const [index, [season, results]] of seasons.entries()) {
    const label = season.replace('-', '–');
    const races = results.filter(row => row[0] !== 'Eindklassement');
    const offset = day.edition + index * 3;
    const category = offset % 2 + 1;
    const group = category === 1 ? 'vrouwen' : 'mannen';
    const winners = [...new Set(races.map(row => row[category]))];
    const rider = winners[offset % winners.length];
    const wins = races.filter(row => row[category] === rider);
    const period = season === calendar.season ? `in ${label} tot en met ${races.at(-1)![0]}` : `in ${label}`;
    questions.push(countQuestion(
      `Hoeveel wereldbekercrossen won ${rider} ${period}?`,
      wins.length, `${rider} won in ${wins.map(row => row[0]).join(', ')}.`));

    const special = championshipsBySeason[season]?.[category - 1];
    if (special && offset % 3 === 0) {
      questions.push(special);
      continue;
    }
    const row = races[(offset + 2) % races.length];
    const other = 3 - category;
    const answer = row[other];
    const alternatives = [...new Set(races.map(item => item[other]))].filter(name => name !== answer);
    const choices = alternatives.slice(0, 3);
    const otherGroup = other === 1 ? 'vrouwen' : 'mannen';
    questions.push(question(
      `In ${row[0]} won ${row[category]} bij de ${group} in ${label}. Wie won die dag bij de ${otherGroup}?`,
      answer, choices, `In ${row[0]} wonnen ${row[1]} en ${row[2]}.`));
  }
  return questions;
}

function scoring(day: RaceQuiz): Question {
  if (day.index === 2) {
    if (day.round === 6) {
      return question('Een renner finisht 12 seconden achter de winnaar. Hij wint de tussensprint, de winnaar pakt geen bonus. Wie wint tijd in het X²O-klassement?',
        'De tweede wint 3 seconden', ['De winnaar wint 3 seconden', 'De tweede wint 12 seconden', 'Ze staan gelijk'],
        'De bonus van 15 seconden maakt de achterstand van 12 seconden goed en levert 3 seconden winst op.');
    }
    if (day.round === 7) {
      return question('Een renner mist de laatste manche van de X²O Trofee. Welke tijd telt voor die cross?',
        'De winnende tijd plus 5 minuten', ['De winnende tijd plus 3 minuten', 'De tijd van de laatste finisher', 'De winnende tijd plus 10 minuten'],
        'Bij een gemiste manche telt de tijd van de winnaar met een toeslag van vijf minuten.');
    }
    return question('Een renner wint de tussensprint en rijdt de tweede snelste ronde. Hoeveel bonificatie krijgt hij in de X²O Trofee?',
      '25 seconden', ['15 seconden', '20 seconden', '30 seconden'],
      'De tussensprint levert 15 seconden op. De tweede snelste ronde is goed voor 10 seconden.');
  }
  if (day.index === 1) {
    if (day.round === 7) {
      return question('Twee renners eindigen met evenveel punten in de Superprestige. De ene startte acht keer, de andere zeven keer en won vaker. Wie staat hoger?',
        'De renner met acht starts', ['De renner met de meeste zeges', 'De winnaar van de finale', 'De renner met de meeste podiumplaatsen'],
        'Bij gelijke punten telt eerst het aantal starts. Pas daarna telt het aantal overwinningen.');
    }
    return question('Twee renners starten met evenveel punten in de Superprestige. De ene wordt tweede en vijfde, de andere eerste en zevende. Wie staat voor?',
      'De eerste met 1 punt', ['De tweede met 1 punt', 'De eerste met 2 punten', 'Ze staan gelijk'],
      'De eerste haalt 14 + 11 = 25 punten. De tweede haalt 15 + 9 = 24 punten.');
  }
  const place = day.round - 1;
  const points = 26 - place;
  const difference = points - 15;
  return question(`Een renner wordt tweede en derde in twee wereldbekercrossen. Een concurrent wint en wordt ${place}e. Hoeveel punten scheiden hen?`,
    difference === 1 ? '1 punt' : `${difference} punten`, [`${difference + 2} punten`, `${difference + 5} punten`, `${difference + 10} punten`],
    `De eerste haalt 30 + 25 = 55 punten. De concurrent haalt 40 + ${points} = ${40 + points} punten.`);
}

function winnersQuestion(text: string, women: string, men: string, explanation: string) {
  const otherWoman = women === 'Lucinda Brand' ? 'Sara Casasola' : 'Lucinda Brand';
  const otherMan = men === 'Thibau Nys' ? 'Joran Wyseure' : 'Thibau Nys';
  return question(text, `${women} en ${men}`, [
    `${women} en ${otherMan}`, `${otherWoman} en ${men}`, `${otherWoman} en ${otherMan}`,
  ], explanation);
}

export function questionsFor(day: QuizDay) {
  if ('edition' in day) return seasonQuestions(day);
  if (day.split) return championships(day);
  const { events, index, round, place } = day;
  const competition = competitions[index];
  const city = (event: Event) => event.name.slice(day.series.length + 1).split(' - ')[0].replace('Namur', 'Namen');
  const previous = previousWinners[place];
  const local = previous
    ? winnersQuestion(`Welk duo won de vorige editie van ${city(events[round])} in ${previous[0]}?`,
      previous[1], previous[2], `In ${previous[0]} wonnen ${previous[1]} en ${previous[2]}.`)
    : question('Welke twee wereldbekercrossen volgen elkaar in januari 2027 op binnen 24 uur?',
      'Hamme en Hoogerheide', ['Zonhoven en Benidorm', 'Benidorm en Hamme', 'Zonhoven en Hoogerheide'],
      'Hamme vindt plaats op 23 januari, de finale in Hoogerheide op 24 januari.');
  const completed = events.slice(0, round).filter(event => event.women.winner && event.men.winner);
  const last = completed.at(-1);
  const history = last
    ? winnersQuestion(`Wie wonnen dit seizoen de manche van de ${competition} in ${city(last)}?`,
      last.women.winner!, last.men.winner!, `In ${city(last)} wonnen ${last.women.winner} en ${last.men.winner}.`)
    : question('Welke plaats opende dit seizoen de reeks?', city(events[0]),
      [city(events[1]), city(events[2])], `De eerste manche vond plaats in ${city(events[0])}.`);
  const rider = index === 0 ? 'Sara Casasola' : index === 1 ? 'Aniek van Alphen' : 'Lucinda Brand';
  const wins = completed.filter(event => event.women.winner === rider);
  const count = countQuestion(`Hoeveel manches van de ${competition} won ${rider} dit seizoen tot en met ${city(last ?? events[0])}?`,
    wins.length, wins.length ? `${rider} won in ${wins.map(city).join(', ')}.` : `${rider} won geen van die manches.`);
  const schedule = question(`Hoeveel manches van de ${competition} blijven er na ${city(events[round])} nog over?`,
    String(events.length - round - 1), [String(events.length - round), String(events.length - round + 1)],
    `Dit is manche ${round + 1} van de ${events.length}.`);
  return [local, history, count, scoring(day), schedule];
}
