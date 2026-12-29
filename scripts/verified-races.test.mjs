import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import test from 'node:test';
import { afterFinish, watchRaces } from './verified-races.mjs';

test('Heusden-Zolder: blokkeren tot na de finish van de elite mannen', () => {
  const date = '2026-12-25';
  const now = Date.parse('2026-12-25T17:00:00+01:00');
  const check = time => afterFinish(date, '15:10', '00:58:23', Date.parse(time), now);
  assert.equal(check('2026-12-25T15:49:09+01:00'), false);
  assert.equal(check('2026-12-25T16:08:23+01:00'), false);
  assert.equal(check('2026-12-25T15:36:06Z'), true);
  assert.equal(check('2026-12-24T16:36:06+01:00'), false);
  assert.equal(check('2026-12-25T17:01:00+01:00'), false);
  assert.equal(check(''), false);
  assert.equal(afterFinish(date, undefined, '00:58:23', now, now), false);
});

test('Namen: wacht op de officiële uitslag en publiceer de vrouwen zonder op de mannen te wachten', async t => {
  const timestamp = Date.parse('2026-12-27T14:49:13+01:00');
  t.mock.method(Date, 'now', () => timestamp + 60_000);
  let checks = 0;
  const waits = [];
  t.mock.method(globalThis, 'fetch', async url => {
    if (url.endsWith('/nl/uitslagen')) {
      checks++;
      const podium = ['Lucinda Brand', 'Sara Casasola', 'Puck Pieterse'].map((name, i) =>
        `<p>${i + 1}. ${name} (NED)</p><p class="rankings-top-3-time">${['00:50:13', '+00:26&quot;', '+01:18&quot;'][i]}</p>`
      ).join('');
      const result = checks === 1 ? '' : `<h3>Elite Vrouwen :</h3>${podium}
        <a href="https://www.ucicyclocrossworldcup.com/storage/rankings/file_results/520/520.pdf?t=${timestamp / 1000}" target="_blank">Bekijk</a>`;
      return new Response(`<div data-year="2026-2027"><p class="accordion--uitslagen-location">Namur</p>
        <p class="accordion--uitslagen-date">27/12/26</p>${result}</div>`);
    }
    return new Response('%PDF-test', { headers: { 'last-modified': new Date(timestamp).toUTCString() } });
  });
  const results = await watchRaces('2026-12-27', [
    '2026-12-23-loenhout-elite-vrouwen.mdoc', '2026-12-23-loenhout-elite-mannen.mdoc',
    '2026-12-25-heusden-zolder-elite-vrouwen.mdoc', '2026-12-25-heusden-zolder-elite-mannen.mdoc',
    '2026-12-26-gavere-elite-vrouwen.mdoc', '2026-12-26-gavere-elite-mannen.mdoc',
  ], async ms => waits.push(ms));
  assert.deepEqual(waits, [180_000]);
  assert.equal(results.length, 1);
  assert.equal(results[0].winner, 'Lucinda Brand');
  assert.equal(results[0].category, 'vrouwen');
});

test('Besançon: gemiste controle, late uitslag en inhalen op een dag zonder wedstrijd', async t => {
  const timestamp = Date.parse('2026-12-29T14:55:42+01:00');
  let now = Date.parse('2026-12-29T14:00:00+01:00');
  t.mock.method(Date, 'now', () => now);
  const files = (await readdir('content/articles')).filter(file => !file.includes('2026-12-29-besancon'));
  const podium = ['Zoe Bäckstedt', 'Lucinda Brand', 'Lison Desprez'].map((name, i) =>
    `<p>${i + 1}. ${name} (${['GBR', 'NED', 'FRA'][i]})</p><p class="rankings-top-3-time">${i ? '+00:34&quot;' : '00:47:47'}</p>`
  ).join('');
  t.mock.method(globalThis, 'fetch', async url => {
    if (url.endsWith('/nl/uitslagen')) {
      return new Response(`<div data-year="2026-2027"><p class="accordion--uitslagen-location">Besançon</p>
        <p class="accordion--uitslagen-date">29/12/26</p><h3>Elite Vrouwen :</h3>${podium}
        <a href="https://www.ucicyclocrossworldcup.com/storage/rankings/file_results/526/526.pdf?t=${timestamp / 1000}" target="_blank">Bekijk</a></div>`);
    }
    return new Response('%PDF-test', { headers: { 'last-modified': new Date(timestamp).toUTCString() } });
  });
  const wait = async ms => { now += ms; };
  const results = await watchRaces('2026-12-29', files, wait);
  assert.equal(results.length, 1);
  assert.equal(results[0].winner, 'Zoe Bäckstedt');
  assert.equal(now, Date.parse('2026-12-29T14:57:00+01:00'));
  now = Date.parse('2026-12-31T10:00:00+01:00');
  const missed = await watchRaces('2026-12-31', files, () => assert.fail('Geen wachttijd voor een oudere uitslag'));
  assert.equal(missed[0].slug, results[0].slug);
  const published = [...files, results[0].slug + '.mdoc'];
  assert.deepEqual(await watchRaces('2026-12-31', published, () => assert.fail('Geen wachttijd')), []);
});
