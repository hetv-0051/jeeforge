'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const config = require('../plans.config.json');
const { createApp } = require('../app');
const { FakeDb, FakeRazorpay } = require('./fakes');
const T = Date.UTC(2026, 10, 25, 6);
const quiet = { error() {}, warn() {}, info() {}, log() {} };
class Auth {
  async verifyIdToken(t) { const [uid, role] = t.split(':'); return role === 'admin' ? { uid, admin: true } : { uid }; }
  async getUserByEmail(e) { if (e === 'owner@x.com') return { uid: 'owner1' }; throw new Error('not found'); }
}

test('v7.7 /admin/grant-plan: admin only, writes a server plan the app honours', async () => {
  const db = new FakeDb({});
  const app = createApp({ db, auth: new Auth(), rzp: new FakeRazorpay(), config, now: () => T, log: quiet, env: {} });
  const srv = app.listen(0); const base = `http://127.0.0.1:${srv.address().port}`;
  const post = (tok, body) => fetch(base + '/admin/grant-plan', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify(body) });
  try {
    assert.equal((await post('stud1', { email: 'owner@x.com', plan: 'max', days: 365 })).status, 403);
    assert.equal((await post('boss:admin', { email: 'owner@x.com', plan: 'gold', days: 365 })).status, 400);
    assert.equal((await post('boss:admin', { email: 'owner@x.com', plan: 'max', days: 0 })).status, 400);
    assert.equal((await post('boss:admin', { email: 'nobody@x.com', plan: 'max', days: 30 })).status, 404);
    const r = await (await post('boss:admin', { email: 'owner@x.com', plan: 'max', days: 365 })).json();
    assert.equal(r.uid, 'owner1');
    const rec = (await db.ref('users/owner1/plan').get()).val();
    assert.equal(rec.plan, 'max'); assert.equal(rec.planExpiresAt, T + 365 * 86400000); assert.equal(rec.grantedBy, 'boss');
    await post('boss:admin', { uid: 'owner1', plan: 'free', days: 1 });
    assert.equal((await db.ref('users/owner1/plan').get()).val().plan, 'free');
  } finally { srv.close(); }
});
