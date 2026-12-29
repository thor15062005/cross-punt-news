import { Tag, type RenderableTreeNode } from '@markdoc/markdoc';
import { directory } from './rider-profiles';
import { riderAliases, riderSlug } from './riders';

type Rider = typeof directory[number];
type Name = { rider: Rider; words: string[] };
type Index = Map<string, Name[]>;
const fullNames: Index = new Map();
const shortNames = new Map<string, string[]>();

function register(index: Index, name: Name) {
  const first = name.words[0];
  const matches = index.get(first) ?? [];
  if (matches.some(match => match.words.join(' ') === name.words.join(' '))) return;
  matches.push(name);
  matches.sort((a, b) => b.words.length - a.words.length);
  index.set(first, matches);
}

for (const rider of directory) register(fullNames, { rider, words: rider.name.split(' ').map(riderSlug) });
for (const name of new Set([...Object.keys(riderAliases), ...Object.values(riderAliases)])) {
  const rider = directory.find(item => item.slug === riderSlug(name));
  if (!rider) continue;
  const words = name.split('-');
  register(fullNames, { rider, words });
  const surname = words.slice(1);
  const previous = shortNames.get(rider.slug);
  if (!previous || surname.length < previous.length) shortNames.set(rider.slug, surname);
}

function findNames(text: string, surnames?: Index) {
  const words = [...text.matchAll(/[\p{L}\p{M}]+(?:[-'’][\p{L}\p{M}]+)*/gu)];
  const matches: { start: number; end: number; name: Name }[] = [];
  for (let i = 0; i < words.length; i++) {
    const first = words[i];
    if (!/^\p{Lu}/u.test(first[0])) continue;
    const key = riderSlug(first[0]);
    const candidates = [...(fullNames.get(key) ?? []), ...(surnames?.get(key) ?? [])];
    for (const name of candidates) {
      const last = words[i + name.words.length - 1];
      if (!last) continue;
      const start = first.index;
      const end = last.index + last[0].length;
      const phrase = text.slice(start, end);
      if (/\d/.test(text[start - 1]) || /\d/.test(text[end])) continue;
      if (phrase.split(/\s+/).map(riderSlug).join(' ') !== name.words.join(' ')) continue;
      matches.push({ start, end, name });
      i += name.words.length - 1;
      break;
    }
  }
  return matches;
}

function visit(node: RenderableTreeNode, transform: (text: string) => RenderableTreeNode[]): RenderableTreeNode[] {
  if (typeof node === 'string') return transform(node);
  if (!Tag.isTag(node) || ['a', 'code', 'pre'].includes(node.name)) return [node];
  return [new Tag(node.name, node.attributes, node.children.flatMap(child => visit(child, transform)))];
}

export function linkArticleRiders(title: string, body: RenderableTreeNode) {
  // Only link a surname when this article identifies a single rider by that name.
  const mentions = new Map<string, Name | null>();
  const collect = (text: string) => {
    for (const { name: { rider, words } } of findNames(text)) {
      if (words.length < 2) continue;
      const surname = shortNames.get(rider.slug) ?? words.slice(1);
      const key = surname.join(' ');
      const current = mentions.get(key);
      if (current === undefined) mentions.set(key, { rider, words: surname });
      else if (current?.rider.slug !== rider.slug) mentions.set(key, null);
    }
    return [text];
  };
  collect(title);
  visit(body, collect);
  const surnames: Index = new Map();
  for (const name of mentions.values()) {
    if (name) register(surnames, name);
  }

  const link = (text: string) => {
    const children: RenderableTreeNode[] = [];
    let offset = 0;
    for (const { start, end, name: { rider } } of findNames(text, surnames)) {
      children.push(text.slice(offset, start), new Tag('a', {
        href: `/renners/${rider.slug}`,
        class: 'article-rider',
        title: `Uitslagen en palmares van ${rider.name}`,
      }, [text.slice(start, end)]));
      offset = end;
    }
    children.push(text.slice(offset));
    return children;
  };
  return { title: link(title), body: visit(body, link) };
}
