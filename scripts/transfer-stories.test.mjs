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
