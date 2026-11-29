'use strict';
/* v8.1 Android app Google sign-in fallback: one-time code (2 min, single use) + nonce → Firebase custom token. */
const test = require('node:test');
const assert = require('node:assert/strict');
const config = require('../plans.config.json');
const { createAppAuth, sha } = require('../lib/appauth');
const { createApp } = require('../app');
const { FakeDb, FakeRazorpay, FakeAuth } = require('./fakes');

const T0 = Date.parse('2026-12-01T10:00:00+05:30');
const NONCE = 'n'.repeat(10) + 'A1_-b2C3d4E5f6G7';
const quiet = { log() {}, error() {} };

test('code: needs a signed-in user and a nonce; stored only as hashes', async () => {
  const db = new FakeDb(); const a = createAppAuth({ db, auth: new FakeAuth(), now: () => T0 });
  assert.equal((await a.issueCode('', NONCE)).status, 401);
  assert.equal((await a.issueCode('u1', 'short')).status, 400);
  assert.equal((await a.issueCode('u1', '<script>' + 'x'.repeat(30))).status, 400);
  const r = await a.issueCode('u1', NONCE);
  assert.match(r.code, /^[A-Za-z0-9_-]{43}$/); assert.equal(r.expiresIn, 120);
  const all = db._get(['appAuthCodes']);
  assert.deepEqual(Object.keys(all), [sha(r.code)], 'the code itself is never stored');
  assert.equal(all[sha(r.code)].nonce, sha(NONCE)); assert.equal(all[sha(r.code)].uid, 'u1');
  assert.ok(!JSON.stringify(all).includes(r.code) && !JSON.stringify(all).includes(NONCE));
});

test('exchange: right code + nonce → custom token once; second use, wrong nonce, expiry all refused', async () => {
  let t = T0; const db = new FakeDb(); const a = createAppAuth({ db, auth: new FakeAuth(), now: () => t });
  const { code } = await a.issueCode('u1', NONCE);
  assert.deepEqual(await a.exchange(code, NONCE), { token: 'custom_u1' });
  assert.equal((await a.exchange(code, NONCE)).status, 410, 'single use');
  const c2 = (await a.issueCode('u1', NONCE)).code;
  assert.equal((await a.exchange(c2, 'z'.repeat(30))).status, 403, 'a leaked code is useless without the app nonce');
  assert.equal((await a.exchange(c2, NONCE)).status, 410, 'and it was burned by the wrong try');
  const c3 = (await a.issueCode('u1', NONCE)).code;
  t = T0 + 121000;
  assert.equal((await a.exchange(c3, NONCE)).status, 410, 'expires after 2 minutes');
  assert.equal((await a.exchange('bad', NONCE)).status, 400);
  assert.equal((await a.exchange(c3.slice(0, 42) + '$', NONCE)).status, 400);
  const c4 = (await a.issueCode('u2', NONCE)).code; void c4;
  t = T0 + 10 * 60000;
  assert.ok((await a.sweep()) >= 1); assert.equal(Object.keys(db._get(['appAuthCodes']) || {}).length, 0);
});

test('routes: /auth/app-code needs Firebase sign-in, /auth/app-exchange returns the token, no-store', async () => {
  const db = new FakeDb();
  const app = createApp({ db, auth: new FakeAuth(), rzp: new FakeRazorpay(), config, env: {}, now: () => T0, log: quiet });
  const srv = app.listen(0); const base = 'http://127.0.0.1:' + srv.address().port;
  try {
    const post = (p, b, tok) => fetch(base + p, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, tok ? { Authorization: 'Bearer ' + tok } : {}), body: JSON.stringify(b) });
    assert.equal((await post('/auth/app-code', { nonce: NONCE })).status, 401);
    const r1 = await post('/auth/app-code', { nonce: NONCE }, 'tok_u9');
    assert.equal(r1.status, 200); assert.equal(r1.headers.get('cache-control'), 'no-store');
    const { code } = await r1.json();
    const r2 = await post('/auth/app-exchange', { code, nonce: NONCE });
    assert.equal(r2.status, 200); assert.deepEqual(await r2.json(), { token: 'custom_u9' });
    assert.equal((await post('/auth/app-exchange', { code, nonce: NONCE })).status, 410);
    assert.equal((await post('/auth/app-exchange', { code: { $gt: '' }, nonce: NONCE })).status, 400, 'objects are not codes');
  } finally { srv.close(); }
});
