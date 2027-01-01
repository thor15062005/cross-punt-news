import { readFile } from 'node:fs/promises';

// Only verified race reports can supply details about how the race was won.
const news = {
  'UCI Wereldbeker': 'https://www.ucicyclocrossworldcup.com/nl/nieuws',
  Superprestige: 'https://www.superprestigecyclocross.be/nl/nieuws',
  'X2O Trofee': 'https://x2otrofee.be/nieuws/',
  'Belgisch Kampioenschap': 'https://www.belgiancycling.be/nieuws/',
  'UCI Wereldkampioenschap': 'https://www.uci.org/discipline/cyclo-cross/27qDl3RfvZBNwx1GhqJTwj',
};

function plain(html) {
  return html.replace(/<[^>]+>/g, ' ').replace(/&(?:rsquo|lsquo|#8217|#039);/g, "'")
    .replace(/&([a-z])(?:uml|acute|grave|circ);/gi, '$1')
    .replace(/&(?:[a-z]+|#\d+);/gi, ' ').replace(/\s+/g, ' ').trim();
}

function key(text) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

async function page(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(8000), redirect: 'error' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

function moments(race, paragraphs) {
  const surname = key(race.winner).split(' ').at(-1);
  const winner = race.winner.replace(/ Van /g, ' van ');
  const rival = race.podium[1].name;
  const all = paragraphs.map(key);
  const lines = all.filter(line => line.split(' ').includes(surname));
  const events = [];
  const fall = lines.find(line => line.includes('eerste ronde') &&
    new RegExp(`\\b${surname}\\b.{0,65}\\b(valpartij|viel|ten val|onderuit)\\b`).test(line));
  if (fall && lines.some(line => /terug|opnieuw|aansluiting/.test(line))) {
    const chase = lines.find(line => line.includes('op en over') && line.includes('opnieuw richting'));
    const caught = chase && race.podium.slice(1).find(rider => chase.includes(key(rider.name).split(' ').at(-1)));
    events.push(caught && chase.includes('tweede ronde')
      ? `Na een val in de eerste ronde moest ${winner} in de achtervolging. In de tweede ronde kwam ${surnameName(winner)} weer dichter bij ${caught.name}.`
      : `Een val in de eerste ronde kostte ${winner} het contact met de kop van de wedstrijd. Toch slaagde ${surnameName(winner)} erin om weer aan te sluiten.`);
  }
  const rivalName = key(rival).split(' ').at(-1);
  const attack = lines.find(line => /openingsronde|eerste ronde/.test(line) &&
    /sloeg.*kloof|reed.*weg|nam.*afstand|vanaf de eerste ronde ten aanval/.test(line));
  const breakaway = lines.find(line => /nam .*voor het eerst de kop|nam .*de leiding/.test(line) &&
    /versnelling|trok.*door|versnelde/.test(line));
  if (breakaway && /derde ronde/.test(breakaway)) {
    const hills = breakaway.includes('regimentsberg') && breakaway.includes('costerstraat');
    events.push(`In de derde ronde nam ${winner} de kop. ${hills
      ? 'Op de Regimentsberg versnelde hij en op de Costerstraat trok hij opnieuw door.'
      : 'Met een versnelling reed de koploper weg van de achtervolgers.'}`);
    if (lines.some(line => /vierde ronde/.test(line) && /vijftien seconden voorsprong/.test(line))) {
      events.push(`Bij het begin van de vierde ronde had ${surnameName(winner)} al vijftien seconden voorsprong.`);
    }
  } else if (attack && lines.some(line => /voorsprong.*uit|kloof.*groter|hele wedstrijd.*leiding|solo|buiten schot/.test(line))) {
    events.push(`${winner} nam in de openingsronde al afstand van de concurrentie.`);
    if (all.some(line => line.includes(rivalName) && /tweede ronde/.test(line) && /aanval|reed.*weg/.test(line))) {
      events.push(`${rival} reed in de tweede ronde weg uit de achtervolgende groep en ging alleen op jacht naar ${surnameName(winner)}.`);
    }
  } else if (lines.some(line => line.includes('lekke band') && line.includes(rivalName) &&
      /opnieuw aansluiten|weer aansluiten/.test(line) && /op en over/.test(line))) {
    events.push(`${rival} leek op weg naar de zege, maar kreeg een lekke band. ${winner} kwam terug en ging meteen voorbij.`);
  } else if (lines.some(line => line.includes('schuine kant') && line.includes('derde ronde') &&
      line.includes(rivalName) && /in de fout|maakte een fout/.test(line) && /voorsprong|kloof/.test(line))) {
    events.push(`In de derde ronde maakte ${rival} een fout op de schuine kant. ${winner} greep die kans om afstand te nemen en gaf de voorsprong niet meer uit handen.`);
  } else if (lines.some(line => /lange beklimming|lange klim/.test(line) &&
      /versnelling|trok stevig door|aanval/.test(line) && /kloof|over boord|afstand|los/.test(line))) {
    const change = lines.find(line => /schoen moest wisselen/.test(line) && /opnieuw aansluiten/.test(line));
    if (change && /nog twee rond[en]+/.test(change)) {
      const loss = change.includes('verloor slechts tien seconden') ? 'tien seconden' : 'tijd';
      events.push(`Een schoenwissel kostte ${winner} ${loss}. Met nog twee rondes te gaan sloot ${surnameName(winner)} weer aan bij de kopgroep.`);
    }
    const finalClimb = lines.some(line => /voor de laatste lange beklimming/.test(line));
    events.push(finalClimb
      ? `${winner} versnelde vlak voor de laatste lange klim. Die aanval leverde de beslissende voorsprong op.`
      : lines.some(line => line.includes(rivalName) && /over boord/.test(line))
        ? `Op de lange klim versnelde ${winner}. ${rival} moest het wiel lossen.`
        : `${winner} versnelde op de lange klim en reed weg van de concurrentie.`);
  } else if (lines.some(line => line.includes('sprint') && line.includes(rivalName) &&
      /versloeg|klopt|af met|haalde het|won|snelste/.test(line)) && race.gaps[0] <= 1) {
    events.push(`De sprint gaf de doorslag. ${winner} hield ${rival} achter zich op de streep.`);
  } else if (lines.some(line => /solo|soleerde|alleen naar/.test(line) && /zege|finish|overwinning|los|kloof/.test(line))) {
    const early = lines.some(line => /tweede ronde/.test(line) && /kloof/.test(line));
    events.push(early ? `${winner} sloeg in de tweede ronde een gat en reed de rest van de wedstrijd alleen op kop.`
      : `${winner} reed alleen naar de zege. De achtervolgers konden het verschil in de slotfase niet meer goedmaken.`);
  }
  const third = key(race.podium[2].name).split(' ').at(-1);
  const gap = race.gaps[1] - race.gaps[0];
  if (gap > 0 && gap <= 10 && all.some(line => line.includes(rivalName) && line.includes(third) &&
      /duel.*podium|strijd.*podium/.test(line))) {
    events.push(`Achter de winnaar streden ${rival} en ${race.podium[2].name} om de tweede plaats. Aan de finish scheelde het ${gap} ${gap === 1 ? 'seconde' : 'seconden'}.`);
  }
  if (gap === 0 && all.some(line => line.includes(rivalName) && line.includes(third) && /duel|strijd/.test(line) &&
      /podium|tweede plaats/.test(line)) && all.some(line => /sprint/.test(line) && line.includes(third))) {
    events.push(`${rival} won de sprint om de tweede plaats van ${race.podium[2].name}.`);
  }
  if (lines.some(line => /voorlaatste ronde/.test(line) && line.includes(rivalName) && /meer dan vijftig seconden/.test(line))) {
    events.push(`Bij het ingaan van de voorlaatste ronde volgde ${rival} op meer dan vijftig seconden.`);
  }
  return events;
}

function surnameName(name) {
  const surname = name.split(' ').slice(1).join(' ');
  return surname[0].toUpperCase() + surname.slice(1);
}

export async function raceStory(race) {
  const entry = Object.entries(news).find(([series]) => race.name.startsWith(series + ' '));
  if (!entry || !race.podium) return null;
  const index = race.secondary ? race.source : entry[1];
  const host = new URL(index).origin;
  const place = key(race.place);
  const locations = [place, ...({ namur: ['namen'], brussels: ['brussel'], oostende: ['ostend'] }[place] ?? [])];
  const surname = key(race.winner).split(' ').at(-1);
  const html = race.secondary ? '' : await page(index);
  const links = [...new Set([...html.matchAll(/href="([^"]+)"/g)].map(match => match[1]))]
    .filter(link => link.startsWith(host + '/') && key(link).includes(surname) &&
      locations.some(location => key(link).includes(location)));
  for (const link of race.secondary ? [race.source] : links.slice(0, 3)) {
    const article = await page(link);
    const published = article.match(/(?:datePublished"\s*:\s*"|article:published_time" content=")(\d{4}-\d{2}-\d{2})/)?.[1];
    if (published !== race.date) continue;
    const paragraphs = [...article.matchAll(/<p(?:\s[^>]*)?>([^]*?)<\/p>/gi)].map(match => plain(match[1]));
    const body = key(paragraphs.join(' '));
    if (!race.podium.every(rider => body.split(' ').includes(key(rider.name).split(' ').at(-1)))) continue;
    if (!body.includes(key(race.winner))) continue;
    const details = moments(race, paragraphs);
    if (details.length) return { url: link, details };
  }
  return null;
}

export async function raceContext(race) {
  const series = race.name.startsWith('Superprestige ') ? 'superprestige'
    : race.name.startsWith('UCI Wereldbeker ') ? 'uci-world-cup' : null;
  if (!series) return null;
  const archive = JSON.parse(await readFile('content/race-standings.json', 'utf8'));
  const round = archive[race.id];
  if (!round || round.leaders.length < 2) return null;
  const [leader, second] = round.leaders;
  const gap = Number(leader.value) - Number(second.value);
  if (!Number.isInteger(gap) || gap < 0) return null;
  const name = series === 'superprestige' ? 'Superprestige' : 'Wereldbeker';
  const lead = `Na manche ${round.round} van de ${name} telt ${leader.name} ${leader.value} punten. ${gap === 0
    ? `${second.name} staat op gelijke hoogte.`
    : `De voorsprong op ${second.name} bedraagt ${gap} ${gap === 1 ? 'punt' : 'punten'}.`}`;
  if (series !== 'superprestige') return lead;
  const standings = JSON.parse(await readFile('content/standings.json', 'utf8'));
  const category = race.category === 'vrouwen' ? 'women' : 'men';
  const total = standings.rankings[series][category].total;
  const remaining = total - round.round;
  if (remaining > 0 && gap > remaining * 15) {
    return `${lead} Met nog maximaal ${remaining * 15} punten te verdienen is de eindzege binnen.`;
  }
  return lead;
}
