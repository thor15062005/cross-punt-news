import assert from 'node:assert/strict';
import test from 'node:test';
import { afterFinish } from './verified-races.mjs';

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
