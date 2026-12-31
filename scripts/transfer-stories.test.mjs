import assert from 'node:assert/strict';
import test from 'node:test';
import { parseTransfer } from './transfer-stories.mjs';

const path = '/nieuws/2026-12-31/testbericht';
function parse(title, body) {
  return parseTransfer(`<link rel="canonical" href="https://www.veldritkrant.be${path}">
    <time>31-12-2026</time><h1>${title}</h1>
    <img id="detailimage"><p>${body}</p><div class="vk-delen"></div>`, path);
}

test('Alleen een bevestigde ploegwissel met twee verschillende ploegen telt', () => {
  const title = 'Jente Michels stapt over naar Crelan-Corendon';
  const body = 'Jente Michels maakt vanaf 1 januari de overstap van Alpecin-Premier Tech naar Crelan-Corendon. Hij tekent tot eind 2029.';
  const move = parse(title, body);
  assert.equal(move.previous, 'Alpecin-Premier Tech');
  assert.equal(move.team, 'Crelan-Corendon');
  assert.equal(move.year, '2029');
  assert.equal(move.start, '1 januari');
  assert.equal(parse(title, 'Gerucht: ' + body), null);
  assert.equal(parse(title, body.replace('Alpecin-Premier Tech', 'Crelan-Corendon')), null);
  assert.equal(parse(title, body.replace('naar Crelan-Corendon', 'naar een andere ploeg')), null);
  assert.equal(parse('Jente Michels verlengt bij Crelan-Corendon', body), null);
  assert.equal(parse('Nieuwe naam voor de ploeg van Jente Michels', body), null);
});

test('Een bevestigde verlenging krijgt een eigen einddatum en ploeg', () => {
  const title = 'Gerben Kuypers verlengt bij Ploeg A';
  const body = 'Gerben Kuypers verlengt bij Ploeg A tot eind 2030. Er is nog progressie mogelijk.';
  const item = parse(title, body);
  assert.equal(item.type, 'renewal');
  assert.equal(item.team, 'Ploeg A');
  assert.equal(item.end, 'eind 2030');
  assert.equal(parse(title, body.replace('tot eind 2030', 'voor langere tijd')), null);
  assert.equal(parse(title, 'Gerucht: ' + body), null);
});

test('Een nieuwe naamsponsor telt alleen bij een echte naamswijziging', () => {
  const title = 'Nieuwe naam voor de ploeg';
  const body = 'Ploeg A wordt vanaf 1 januari 2027 Ploeg B. De naamsponsor verandert.';
  const item = parse(title, body);
  assert.equal(item.type, 'rename');
  assert.equal(item.previous, 'Ploeg A');
  assert.equal(item.team, 'Ploeg B');
  assert.equal(item.start, '1 januari 2027');
  assert.equal(parse(title, body.replace('Ploeg B', 'Ploeg A')), null);
  assert.equal(parse(title, body.replace('naamsponsor', 'tenue')), null);
  assert.equal(parse(title, 'Ploeg A toont de nieuwe shirtsponsor.'), null);
});
