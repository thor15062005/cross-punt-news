import calendar from '../../content/calendar.json' with { type: 'json' };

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

const localFacts: Record<string, Question> = {
  'Heusden-Zolder': question('Op welk circuit rijden de veldrijders op kerstdag?', 'Circuit Zolder',
    ['Circuit de Spa-Francorchamps', 'Circuit Jules Tacheny'], 'Het parcours loopt op en rond Circuit Zolder.'),
  Gavere: question('Wie won de vrouwenwedstrijd in Gavere in 2025?', 'Lucinda Brand',
    ['Sara Casasola', 'Puck Pieterse'], 'Lucinda Brand en Mathieu van der Poel wonnen in 2025 in Gavere.'),
  Namur: question('Welk herkenningspunt staat centraal in de cross van Namen?', 'De Citadel',
    ['De Kuil', 'De Mirabrug'], 'Op de Citadel wachten de renners steile hellingen, kasseien en de schuine kant.'),
  Besançon: question('Wie won bij de vrouwen toen Besançon in 2024 de Wereldbeker ontving?', 'Fem van Empel',
    ['Lucinda Brand', 'Ceylin del Carmen Alvarado'], 'Fem van Empel won in 2024. Na een jaar afwezigheid keert Besançon terug.'),
  Diegem: question('Wat maakt de Superprestige in Diegem bijzonder?', 'De cross vindt plaats onder kunstlicht',
    ['De cross vindt plaats op het strand', 'De cross wordt op nieuwjaarsdag gereden'], 'Diegem is een avondcross. In 2026 rijden de renners er op 30 december.'),
  Baal: question('Naar welke oud-wereldkampioen is de cross van Baal genoemd?', 'Sven Nys',
    ['Bart Wellens', 'Niels Albert'], 'De GP Sven Nys opent het veldritjaar op 1 januari.'),
  Gullegem: question('Welke rol speelt Gullegem dit seizoen in de Superprestige?', 'Het is de finale',
    ['Het is de openingsmanche', 'Het is de eerste manche buiten België'], 'In Gullegem valt voor het eerst de beslissing in de Superprestige.'),
  Zonhoven: question('Hoe heet de beroemde zandpassage in Zonhoven?', 'De Kuil',
    ['De Muur', 'De Koppenberg'], 'De steile zandafdaling in De Kuil is een van de herkenningspunten van Zonhoven.'),
  Benidorm: question('Aan welke Spaanse kust ligt Benidorm?', 'Costa Blanca',
    ['Costa Brava', 'Costa del Sol'], 'De Wereldbeker trekt in januari naar de Costa Blanca.'),
  Hamme: question('Rond welke brug ligt het nieuwe wereldbekerparcours van Hamme?', 'De Mirabrug',
    ['De Scheldebrug', 'De Vroenhovenbrug'], 'Hamme maakt zijn debuut in de Wereldbeker met een parcours rond de Mirabrug.'),
  Hoogerheide: question('Wie won de vrouwenwedstrijd in Hoogerheide in 2026?', 'Puck Pieterse',
    ['Fem van Empel', 'Lucinda Brand'], 'Puck Pieterse won de vorige editie bij de vrouwen.'),
  Lille: question('Onder welke naam staat de veldrit in Lille bekend?', 'Krawatencross',
    ['Azencross', 'Bollekescross'], 'De Krawatencross is de voorlaatste manche van de X2O Trofee.'),
  Brussels: question('Waar verwijst de naam van de Brusselse cross naar?', 'Universiteiten',
    ['Een wielerclub', 'Een voormalige wereldkampioen'], 'De Brussels Universities Cyclocross sluit de X2O Trofee af.'),
};

const extraFacts: Record<string, Question> = {
  'Heusden-Zolder': question('Wie won de mannencross in Heusden-Zolder in 2025?', 'Tibor Del Grosso',
    ['Thibau Nys', 'Joran Wyseure'], 'Tibor Del Grosso en Amandine Fouquenet wonnen de kerstcross in 2025.'),
  Gavere: question('Welke Belgische provincie is gastheer voor de Wereldbeker in Gavere?', 'Oost-Vlaanderen',
    ['West-Vlaanderen', 'Limburg'], 'Gavere ligt in Oost-Vlaanderen, tussen Gent en Oudenaarde.'),
  Namur: question('Welke ondergrond krijgen de renners op de Citadel onder de banden?', 'Kasseien',
    ['IJsvloeren', 'Strandzand'], 'De kasseistroken liggen tussen steile hellingen en de schuine kant.'),
  Besançon: question('In welk land ligt Besançon?', 'Frankrijk',
    ['Zwitserland', 'Duitsland'], 'Besançon is de Franse manche van de Wereldbeker.'),
  Diegem: question('Wie won de avondcross in Diegem bij de vrouwen in 2025?', 'Puck Pieterse',
    ['Amandine Fouquenet', 'Sara Casasola'], 'Puck Pieterse won de vorige editie in Diegem.'),
  Baal: question('Wat bepaalt de rangschikking in de X2O Trofee?', 'De opgetelde tijden',
    ['Het aantal zeges', 'Het puntentotaal'], 'De X2O Trofee is een tijdsklassement.'),
  Gullegem: question('Wie won de mannencross in Gullegem in 2026?', 'Niels Vandeputte',
    ['Tibor Del Grosso', 'Joran Wyseure'], 'Niels Vandeputte won de vorige editie in Gullegem.'),
  Zonhoven: question('Wie won de vorige editie in Zonhoven bij de vrouwen?', 'Ceylin del Carmen Alvarado',
    ['Lucinda Brand', 'Puck Pieterse'], 'Ceylin del Carmen Alvarado won in januari 2026.'),
  Benidorm: question('Wie won in Benidorm bij de vrouwen in 2026?', 'Lucinda Brand',
    ['Fem van Empel', 'Sara Casasola'], 'Lucinda Brand en Mathieu van der Poel wonnen in 2026 in Benidorm.'),
  Hamme: question('Wat is er nieuw aan de wedstrijd in Hamme?', 'Hamme debuteert in de Wereldbeker',
    ['Hamme vervangt het BK', 'Hamme is de finale van de Superprestige'], 'In Hamme wordt voor het eerst een wereldbekermanche gereden.'),
  Hoogerheide: question('In welk land valt de beslissing in de Wereldbeker?', 'Nederland',
    ['België', 'Spanje'], 'Hoogerheide ligt in de Nederlandse provincie Noord-Brabant.'),
  Lille: question('Welke cross opende het nieuwe jaar in de X2O Trofee?', 'GP Sven Nys',
    ['Azencross', 'Plage Cross'], 'Op 1 januari reden de renners de GP Sven Nys in Baal.'),
  Brussels: question('Hoeveel manches van de X2O Trofee vallen in 2027?', 'Drie',
    ['Twee', 'Vier'], 'Baal, Lille en Brussel zijn de drie manches na de jaarwisseling.'),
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

export type QuizDay = typeof scheduled[number];

export function quizSchedule(now: Date) {
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(now);
  const fields = Object.fromEntries(parts.map(part => [part.type, part.value]));
  const today = `${fields.year}-${fields.month}-${fields.day}`;
  const released = scheduled.filter(day => day.date < today || (day.date === today && Number(fields.hour) >= 8));
  const next = scheduled[released.length];
  return { released: released.reverse(), next };
}

function championships(day: QuizDay): Question[] {
  const belgian = day.index === 3;
  const category = day.women ? 'Elitevrouwen' : 'Elitemannen';
  const other = day.women ? 'Elitemannen' : 'Elitevrouwen';
  const otherDate = day.women ? day.events[0].men.date : day.events[0].women.date;
  const title = belgian ? 'Belgisch kampioen' : 'Wereldkampioen';
  const jersey = belgian ? 'De Belgische driekleur' : 'De regenboogtrui';
  const location = belgian ? 'Bilzen' : 'Oostende';
  const placeQuestion = belgian
    ? question('In welke provincie ligt Bilzen?', 'Limburg', ['Antwerpen', 'Vlaams-Brabant'], 'Bilzen ligt in Belgisch Limburg.')
    : question('Aan welke zee ligt Oostende?', 'De Noordzee', ['De Oostzee', 'De Middellandse Zee'], 'Oostende ligt aan de Belgische Noordzeekust.');
  const programme = belgian
    ? question('Wanneer start de elitewedstrijd van vandaag volgens het programma?', day.women ? '15.00 uur' : '15.15 uur',
      ['13.30 uur', '14.00 uur'], `De start staat gepland om ${day.women ? '15.00' : '15.15'} uur.`)
    : question('Welke organisatie kent de wereldtitel in het veldrijden toe?', 'UCI', ['UEC', 'Belgian Cycling'], 'De UCI organiseert het wereldkampioenschap.');
  const result = [
    question('Welke elitecategorie rijdt vandaag voor de titel?', category, [other, 'Beide categorieën'], `${category} rijden op ${formatDate(day.date)}.`),
    question(`Wanneer rijden de ${other.toLowerCase()} voor de titel?`, formatDate(otherDate),
      [formatDate(day.date), belgian ? '17 januari' : '24 januari'], `De ${other.toLowerCase()} rijden op ${formatDate(otherDate)} in ${location}.`),
    question('Welke trui hoort bij de titel van vandaag?', jersey, [belgian ? 'De regenboogtrui' : 'De Belgische driekleur', 'De gele trui'], `De winnaar mag ${jersey.toLowerCase()} dragen.`),
    placeQuestion, programme,
  ];
  if (!day.women) {
    result[2] = question('Welke titel staat vandaag op het spel?', title,
      [belgian ? 'Wereldkampioen' : 'Belgisch kampioen', 'Eindwinnaar van de Wereldbeker'], `De winnaar mag ${jersey.toLowerCase()} dragen.`);
    if (!belgian) {
      result[4] = question('Welke kalenderwedstrijd sluit het wereldbekerklassement af vóór dit WK?', 'Hoogerheide',
        ['Zonhoven', 'Hamme'], 'De wereldbekerfinale vindt op 24 januari plaats in Hoogerheide.');
    }
    result[3] = question('In welke stad rijden de elitemannen vandaag?', location,
      [belgian ? 'Oostende' : 'Bilzen', 'Zonhoven'], `Het kampioenschap vindt plaats in ${location}.`);
  }
  return result;
}

export function questionsFor(day: QuizDay) {
  const { events, index, round, place } = day;
  if (day.split) return championships(day);
  const competition = competitions[index];
  const last = events[round - 1];
  const next = events[round + 1];
  const city = (event: Event) => event.name.slice(day.series.length + 1).split(' - ')[0];
  const roundQuestion = question(`De hoeveelste manche van de ${competition} is dit?`, String(round + 1),
    [String(round), String(round + 2)], `${place} is manche ${round + 1} van de ${events.length}.`);
  const sequence = next
    ? question(`Waar trekt de ${competition} na ${place} naartoe?`, city(next),
      [city(last), city(events[0])], `De volgende manche is op ${formatDate(next.women.date)} in ${city(next)}.`)
    : question(`Waar begon de ${competition} dit seizoen?`, city(events[0]),
      [city(last), city(events[1])], `De eerste manche vond plaats in ${city(events[0])} op ${formatDate(events[0].women.date)}.`);
  const previous = index === 1 ? 'women' : 'men';
  const winner = last[previous].winner;
  const otherNames = [...new Set(events.slice(0, round).map(event => event[previous].winner))]
    .filter((name): name is string => !!name && name !== winner);
  const history = winner && otherNames.length >= 2
    ? question(`Wie won bij de ${previous === 'women' ? 'vrouwen' : 'mannen'} in ${city(last)}?`, winner,
      otherNames.slice(-2), `${winner} won in ${city(last)} op ${formatDate(last[previous].date)}.`)
    : question(`Waar vond de vorige manche van de ${competition} plaats?`, city(last),
      [city(events[0]), city(events[1])], `De vorige manche was op ${formatDate(last.women.date)} in ${city(last)}.`);
  const first = localFacts[place] ?? question('Bij welk klassement hoort deze veldrit?', competition,
    competitions.filter(name => name !== competition), `${place} maakt deel uit van de ${competition}.`);
  const lastQuestion = extraFacts[place] ?? question('Hoeveel manches telt dit klassement?', String(events.length),
    [String(events.length - 1), String(events.length + 1)], `De kalender telt ${events.length} manches.`);
  return [first, roundQuestion, history, sequence, lastQuestion];
}
