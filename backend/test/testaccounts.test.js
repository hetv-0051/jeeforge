'use strict';
/* v8.1 test accounts: 5 accounts on the owner's own address (+ addressing), random passwords, plans like a grant. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeTestAccounts, deleteTestAccounts, emailsFor } = require('../lib/testaccounts');
const { FakeDb } = require('./fakes');

class Auth {
  constructor() { this.users = {}; this.n = 0; }
  async getUserByEmail(e) { const u = Object.values(this.users).find((x) => x.email === e); if (!u) throw Object.assign(new Error('no'), { code: 'auth/user-not-found' }); return u; }
  async createUser(o) { const u = { uid: 'u' + (++this.n), ...o }; this.users[u.uid] = u; return u; }
  async updateUser(uid, o) { Object.assign(this.users[uid], o); }
  async deleteUser(uid) { delete this.users[uid]; }
}
const T = Date.parse('2026-12-01T10:00:00+05:30');

test('emails: + addressing on the owner address; bad input refused', () => {
  assert.deepEqual(emailsFor('Owner@Gmail.com'), { free: 'owner+jf-free@gmail.com', plus: 'owner+jf-plus@gmail.com', pro: 'owner+jf-pro@gmail.com', parent: 'owner+jf-parent@gmail.com', trial: 'owner+jf-trial@gmail.com' });
  assert.throws(() => emailsFor('not-an-email')); assert.throws(() => emailsFor('a+b@x.com'));
});

test('create: 5 accounts, random passwords, right plans; rerun keeps passwords; reset changes them; delete removes', async () => {
  const auth = new Auth(), db = new FakeDb();
  const a = await makeTestAccounts({ auth, db, base: 'owner@gmail.com', now: T });
  assert.equal(a.length, 5); assert.ok(a.every((x) => x.created && /^[A-Za-z0-9_-]{16}$/.test(x.password)));
  assert.equal(new Set(a.map((x) => x.password)).size, 5, 'all passwords differ');
  const plan = (k) => db._get(['users', a.find((x) => x.kind === k).uid, 'plan']);
  assert.equal(plan('free'), null); assert.equal(plan('plus').plan, 'basic'); assert.equal(plan('pro').plan, 'pro'); assert.equal(plan('trial').term, 'trial');
  assert.equal(plan('trial').planExpiresAt, T + 2 * 86400000); assert.equal(plan('pro').planExpiresAt, T + 365 * 86400000);
  assert.equal(db._get(['users', a.find((x) => x.kind === 'parent').uid, 'addons', 'parent', 'expiresAt']), T + 365 * 86400000);
  assert.equal(db._get(['users', a[0].uid, 'age', 'minor']), false);
  const again = await makeTestAccounts({ auth, db, base: 'owner@gmail.com', now: T });
  assert.ok(again.every((x) => !x.created && x.password === null), 'existing accounts: password not changed or shown');
  const reset = await makeTestAccounts({ auth, db, base: 'owner@gmail.com', now: T, resetPasswords: true });
  assert.ok(reset.every((x) => x.password && x.password !== a.find((y) => y.kind === x.kind).password));
  const gone = await deleteTestAccounts({ auth, db, base: 'owner@gmail.com' });
  assert.equal(gone.length, 5); assert.equal(Object.keys(auth.users).length, 0);
});
