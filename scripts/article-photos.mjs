import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';

function photoKey(title) {
  return title.normalize('NFC').replaceAll('_', ' ').trim().toLowerCase();
}

function digest(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

export async function publishedPhotos() {
  const titles = new Set();
  const hashes = new Set();
  const archive = new Map();
  const reserved = new Set();
  const articles = await readdir('content/articles');
  for (const article of articles.filter(name => name.endsWith('.mdoc'))) {
    const text = await readFile(`content/articles/${article}`, 'utf8');
    const file = text.match(/^hero:\s*["']?(?:https:\/\/cross-punt-news\.vercel\.app)?\/images\/([^"'/\s?#]+)/m)?.[1];
    const hash = file && digest(await readFile(`public/images/${file}`));
    if (hash) hashes.add(hash);
    const credit = text.match(/^\*Archieffoto van .+$/m)?.[0];
    if (file && credit?.includes('https://commons.wikimedia.org/wiki/File') &&
        /https:\/\/creativecommons.org\/licenses\/(?:by|by-sa)\/[234]\.0\/?\)/.test(credit)) {
      const date = text.match(/^publishedAt: (.+)$/m)?.[1] ?? '';
      if (!archive.has(file) || archive.get(file).date < date) archive.set(file, { file, credit, hash, date });
    }
    for (const [, title] of text.matchAll(/commons\.wikimedia\.org\/wiki\/(File(?::|%3A)[^\s)#?]+)/gi)) {
      titles.add(photoKey(decodeURIComponent(title)));
    }
  }

  return {
    hasTitle: title => titles.has(photoKey(title)),
    reuse(subject, file, credit) {
      const prefix = `*Archieffoto van ${subject}`.toLowerCase();
      const match = [...archive.values()].filter(photo => {
        if (reserved.has(photo.hash) || (file && (photo.file !== file || photo.credit !== credit))) return false;
        const caption = photo.credit.toLowerCase();
        return ['.', ' in ', ' uit '].some(end => caption.startsWith(prefix + end));
      }).sort((a, b) => a.date.localeCompare(b.date))[0];
      if (match) reserved.add(match.hash);
      return match;
    },
    reserve(title, bytes) {
      const hash = digest(bytes);
      if (titles.has(photoKey(title)) || hashes.has(hash)) return false;
      titles.add(photoKey(title));
      hashes.add(hash);
      return true;
    },
  };
}
