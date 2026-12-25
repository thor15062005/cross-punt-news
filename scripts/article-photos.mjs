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
  const articles = await readdir('content/articles');
  for (const article of articles.filter(name => name.endsWith('.mdoc'))) {
    const text = await readFile(`content/articles/${article}`, 'utf8');
    const file = text.match(/^hero:\s*["']?(?:https:\/\/cross-punt-news\.vercel\.app)?\/images\/([^"'/\s?#]+)/m)?.[1];
    if (file) hashes.add(digest(await readFile(`public/images/${file}`)));
    for (const [, title] of text.matchAll(/commons\.wikimedia\.org\/wiki\/(File(?::|%3A)[^\s)#?]+)/gi)) {
      titles.add(photoKey(decodeURIComponent(title)));
    }
  }

  return {
    hasTitle: title => titles.has(photoKey(title)),
    reserve(title, bytes) {
      const hash = digest(bytes);
      if (titles.has(photoKey(title)) || hashes.has(hash)) return false;
      titles.add(photoKey(title));
      hashes.add(hash);
      return true;
    },
  };
}
