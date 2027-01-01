import { readFile, readdir, writeFile } from 'node:fs/promises';
import { reportInfo } from './calendar-results.mjs';
import { belgianDay } from './daily-articles.mjs';

const sources = [
  ['UCI Wereldbeker ', 'https://www.ucicyclocrossworldcup.com', 'UCI'],
  ['Superprestige ', 'https://www.superprestigecyclocross.be', 'Flanders Classics'],
];
const feeds = [
  ['X2O Trofee ', 'UC__vTt2h-Ep4iuKoxt10RxA', 'X²O Badkamers Trofee'],
  ['Belgisch Kampioenschap ', 'UCbE6hEUWo2gvjyMr7SIO7tw', 'Belgian Cycling'],
  ['UCI Wereldkampioenschap ', 'UCloqTh1nPpW13LCntQglS-Q', 'UCI'],
];
const file = 'content/race-videos.json';
const day = belgianDay();
const earliest = new Date(Date.parse(day) - 14 * 86400000).toISOString().slice(0, 10);
const { events, season } = JSON.parse(await readFile('content/calendar.json', 'utf8'));
const videos = JSON.parse(await readFile(file, 'utf8'));
const reports = new Set(await readdir('content/articles'));
const races = events.flatMap(event => ['women', 'men'].flatMap(key => {
  const entry = event[key];
  if (!entry?.winner || entry.cancelled || entry.date < earliest || entry.date > day) return [];
  const race = reportInfo(event, key);
  return reports.has(race.slug + '.mdoc') ? [race] : [];
}));

async function get(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000), redirect: 'error' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

function normalized(value) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function matches(title, race) {
  const words = normalized(title);
  const category = race.category === 'vrouwen' ? /\b(women|vrouwen|dames)\b/ : /\b(men|mannen|heren)\b/;
  const alternate = { Antwerpen: 'Antwerp', Namur: 'Namen', Oostende: 'Ostend', Brussels: 'Brussel' };
  const locations = [race.place, race.name.split(' - ')[1], alternate[race.place]].filter(Boolean);
  return category.test(words) && locations.some(place => words.includes(normalized(place))) &&
    !/\b(junior|junioren|u23|interview|preview|live|beloften)\b/.test(words);
}

async function verify(candidates, id, channel, fromOrganizer = false) {
  if (!/^[\w-]{11}$/.test(id)) return;
  const url = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json`;
  const data = JSON.parse(await get(url));
  if (data.author_name !== channel || !data.html?.includes('/embed/' + id)) return;
  const race = candidates.find(entry => matches(data.title, entry));
  if (!race) return;
  if (fromOrganizer) {
    // The organiser also keeps highlights from earlier editions on this page.
    if (!/\b(highlights|samenvatting)\b/i.test(data.title)) return;
    const year = data.title.match(/\b20\d{2}\b/)?.[0];
    if (year && year !== race.date.slice(0, 4)) return;
    const watch = await get('https://www.youtube.com/watch?v=' + id);
    const stamp = watch.match(/"publishDate"\s*:\s*"([^"]+)"/)?.[1];
    if (!stamp || !recentUpload(race, stamp.slice(0, 10))) return;
  }
  if (sources.some(([prefix]) => race.name.startsWith(prefix)) && !data.title.includes(season)) return;
  if (Object.entries(videos).some(([key, video]) => key !== String(race.id) && video.id === id)) return;
  videos[race.id] = { id, channel };
  console.log(`${race.slug} · ${channel} · ${id}`);
}

async function organizerVideos(origin, channel, pending) {
  const index = await get(origin + '/nl/kalender');
  const base = `${origin}/nl/kalender/${season}/`;
  const links = [...new Set([...index.matchAll(/href="([^"]+)"/g)].map(match => match[1]))];
  const pages = new Map();
  for (const race of pending) {
    const link = links.find(url => url.startsWith(base) &&
      normalized(url.slice(base.length)).replace(/ \d+$/, '') === normalized(race.place));
    if (!link) continue;
    try {
      if (!pages.has(link)) pages.set(link, await get(link));
      const html = pages.get(link);
      const date = new Intl.DateTimeFormat('nl-BE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
        .format(new Date(race.date));
      if (!html.includes(date) || normalized(html.match(/<h1>([^<]+)<\/h1>/)?.[1] ?? '') !== normalized(race.place)) continue;
      const label = `Elite ${race.category} ${race.date.slice(0, 4)}`;
      const video = html.match(new RegExp(label + '(?:\\s|&nbsp;|<[^>]+>)*?<iframe[^>]+src="https://www.youtube.com/embed/([\\w-]{11})', 'i'));
      if (video) await verify([race], video[1], channel);
    } catch (error) {
      console.log(`${race.slug}: ${error.message}`);
    }
  }
}

function recentUpload(race, date) {
  return race.date <= date && date <= day && Date.parse(date) - Date.parse(race.date) <= 14 * 86400000;
}

async function channelVideos(channelId, channel, pending) {
  const feed = await get('https://www.youtube.com/feeds/videos.xml?channel_id=' + channelId);
  for (const item of feed.split('<entry>').slice(1)) {
    const title = item.match(/<title>([^<]+)<\/title>/)?.[1] ?? '';
    const date = item.match(/<published>(\d{4}-\d{2}-\d{2})/)?.[1];
    const id = item.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/)?.[1];
    if (!id || !date || !item.includes(`<yt:channelId>${channelId}</yt:channelId>`) ||
        !/\b(highlights|samenvatting)\b/i.test(title)) continue;
    if (channel !== 'X²O Badkamers Trofee' && !/\belite\b/i.test(title)) continue;
    const race = pending.find(entry => recentUpload(entry, date) && matches(title, entry));
    if (race) await verify([race], id, channel).catch(error => console.log(race.slug, error.message));
  }
}

async function baalVideos(pending, channel) {
  const html = await get('https://gpsvennys.be/videos/');
  const links = html.matchAll(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([\w-]{11})/g);
  const ids = [...new Set(Array.from(links, match => match[1]))].slice(0, 6);
  await Promise.all(ids.map(id => verify(pending, id, channel, true)
    .catch(error => console.log('Baal', id, error.message))));
}

const check = process.argv.includes('--check');
const x2oOnly = process.argv.includes('--x2o');
const pending = races.filter(race => (!x2oOnly || race.name.startsWith('X2O Trofee ')) &&
  (check || !videos[race.id] || videos[race.id].clip));
for (const [prefix, origin, channel] of sources) {
  const group = pending.filter(race => race.name.startsWith(prefix));
  if (group.length) await organizerVideos(origin, channel, group).catch(error => console.log(prefix, error.message));
}
for (const [prefix, id, channel] of feeds) {
  const group = pending.filter(race => race.name.startsWith(prefix));
  if (group.length) await channelVideos(id, channel, group).catch(error => console.log(prefix, error.message));
  const baal = group.filter(race => race.place === 'Baal' && (!videos[race.id] || videos[race.id].clip));
  if (baal.length) await baalVideos(baal, channel).catch(error => console.log('Baal', error.message));
}
if (!check) await writeFile(file, JSON.stringify(videos, null, 2) + '\n');
