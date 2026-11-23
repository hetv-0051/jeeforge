'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const config = require('../plans.config.json');
const { createApp } = require('../app');
const { FakeDb, FakeRazorpay, GOOD_DETAILS_SAVED } = require('./fakes');
const { validate } = require('../lib/details');
const T = Date.parse('2026-11-20T12:00:00+05:30');
class RoleAuth { async verifyIdToken(t) { const [uid, role] = t.split(':'); return role === 'admin' ? { uid, admin: true } : role === 'partner' ? { uid, role: 'partner' } : { uid }; } async deleteUser() {} }

test('student mobile must differ from parent; WhatsApp optional', () => {
  const g = { ...GOOD_DETAILS_SAVED, confirm: true };
  assert.ok(validate({ ...g, mobile: g.parentMobile }, T).errors.mobile);
  assert.ok(validate({ ...g, whatsapp: '123' }, T).errors.whatsapp);
  assert.ok(validate({ ...g, whatsapp: '9988776655' }, T).value);
});

test('HTTP admin: owner gets full rows + CSV; partner gets counts only; student gets 403', async () => {
  const db = new FakeDb({ users: {
    s1: { profile: { name: 'R', email: 'r@x.in', createdAt: T - 1000, lastLoginAt: T - 1000 }, details: GOOD_DETAILS_SAVED, age: { dob: '2009-01-01', minor: true }, plan: { plan: 'pro', term: 'monthly', planExpiresAt: T + 1e9 } },
    s2: { profile: { name: '=cmd', email: 'b@x.in', createdAt: T - 5000, lastLoginAt: T - 40 * 86400000 } } } });
  const app = createApp({ db, auth: new RoleAuth(), rzp: new FakeRazorpay(), config, env: {}, now: () => T, log: { log() {}, error() {} } });
  const srv = app.listen(0); const base = `http://127.0.0.1:${srv.address().port}`;
  const get = (p, who) => fetch(base + p, { headers: { Authorization: 'Bearer ' + who } });
  try {
    for (const p of ['/admin/users', '/admin/users.csv', '/admin/summary']) assert.equal((await get(p, 'kid')).status, 403);
    const u = await (await get('/admin/users', 'me:admin')).json();
    assert.equal(u.users.length, 2); assert.equal(u.users[0].details.parentMobile, '9123456780'); assert.equal(u.users[0].plan, 'pro');
    const csv = await (await get('/admin/users.csv', 'me:admin')).text();
    assert.match(csv, /Kota/); assert.match(csv, /"'=cmd"/, 'formula injection neutralised');
    assert.equal((await get('/admin/users', 'p:partner')).status, 403);
    const sRes = await get('/admin/summary', 'p:partner'); const s = await sRes.json();
    assert.equal(s.totalUsers, 2); assert.equal(s.byPlan.pro, 1); assert.equal(s.active7d, 1); assert.equal(s.byState.Rajasthan, 1);
    const raw = JSON.stringify(s);
    for (const pii of ['Riya', '9876543210', 'r@x.in', 'Asha', '324005']) assert.equal(raw.includes(pii), false, 'no PII for partners: ' + pii);
  } finally { srv.close(); }
});
