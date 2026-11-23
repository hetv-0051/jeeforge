'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createConsent, ageOn } = require('../lib/consent');
const { FakeDb } = require('./fakes');
const T = Date.parse('2026-11-20T12:00:00+05:30');

test('age is computed in IST', () => {
  assert.equal(ageOn('2008-11-20', T), 18);
  assert.equal(ageOn('2008-11-21', T), 17);
});

test('adult: DOB once, allowed without consent; DOB cannot be changed', async () => {
  const c = createConsent({ db: new FakeDb(), now: () => T });
  assert.deepEqual(await c.setDob('a', '2000-05-05'), { minor: false });
  assert.equal((await c.status('a')).allowed, true);
  assert.equal((await c.setDob('a', '2012-01-01')).status, 409);
});

test('minor: blocked until a parent confirms through the link; token is single-use', async () => {
  const db = new FakeDb(); const c = createConsent({ db, now: () => T, publicSiteUrl: 'https://x.app' });
  await c.setDob('k', '2010-03-03');
  assert.equal((await c.status('k')).allowed, false);
  assert.equal((await c.request('k', 'not-a-contact')).status, 400);
  const { link } = await c.request('k', 'parent@example.com');
  assert.match(link, /^https:\/\/x\.app\/consent\.html#t=[0-9a-f]{48}$/);
  const token = link.split('#t=')[1];
  assert.equal(JSON.stringify(db.data).includes(token), false, 'raw token never stored');
  assert.equal((await c.confirm(token, 'A', 'Mother')).status, 400);
  assert.deepEqual(await c.confirm(token, 'Asha Rao', 'Mother'), { success: true });
  const s = await c.status('k');
  assert.equal(s.consent, 'granted'); assert.equal(s.allowed, true);
  assert.equal((await c.confirm(token, 'Asha Rao', 'Mother')).status, 410);
});

test('expired consent link is refused', async () => {
  let t = T; const c = createConsent({ db: new FakeDb(), now: () => t });
  await c.setDob('k', '2010-03-03');
  const { link } = await c.request('k', '+91 98765 43210');
  t += 15 * 86400000;
  assert.equal((await c.confirm(link.split('#t=')[1], 'Ravi', 'Father')).status, 410);
});
