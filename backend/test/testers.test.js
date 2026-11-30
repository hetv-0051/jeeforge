'use strict';
/* v8.1 testers + "dummy" Google Play: Pro for the owner's tester emails (verified email only, capped, never over a
   paid plan, audited), admin-managed tester list, test tools (own plan), sandbox purchases from the test APK only for
   testers and only with PLAY_SANDBOX=on, handled exactly like real ones, and never counted as revenue. */
const test = require('node:test');
const assert = require('node:assert/strict');
const config = require('../plans.config.json');
const { createApp } = require('../app');
const { FakeDb, FakeRazorpay } = require('./fakes');
const T = Date.parse('2026-12-02T12:00:00+05:30'); const DAY = 86400000;
const quiet = { log() {}, error() {}, info() {} };
// tokens: "tok_<uid>|<email>|<verified 1/0>"; "tok_boss" = admin
class Auth {
  async verifyIdToken(t) {
    if (t === 'tok_boss') return { uid: 'boss', admin: true, email: 'boss@x.in', email_verified: true };
    const m = /^tok_([^|]+)(?:\|([^|]*)\|([01]))?$/.exec(t); if (!m) throw new Error('bad');
    return { uid: m[1], email: m[2] || undefined, email_verified: m[3] === '1' };
  }
  async deleteUser() {}
  constructor() { this.users = {}; this.claims = {}; this.byEmail = {}; this.n = 0; }
  async createUser(u) { if (this.byEmail[u.email]) throw Object.assign(new Error('exists'), { code: 'auth/email-already-exists' }); const uid = 'made' + (++this.n); this.users[uid] = { ...u, uid }; this.byEmail[u.email] = uid; return this.users[uid]; }
  async updateUser(uid, u) { Object.assign(this.users[uid], u); return this.users[uid]; }
  async getUser(uid) { return { uid, customClaims: this.claims[uid] || null }; }
  async setCustomUserClaims(uid, c) { this.claims[uid] = c; }
}
async function server(env, db = new FakeDb(), auth = new Auth(), push = null) {
  let t = T;
  const app = createApp({ db, auth, push, rzp: new FakeRazorpay(), config, env: { TESTER_EMAILS: 'tester1@gmail.com, Tester2@Gmail.com', TESTER_EMAILS_ONLY_ENV: '1', OWNER_EMAILS_ONLY_ENV: '1', PLAY_SANDBOX: 'on', ...env }, now: () => t, log: quiet, fetchImpl: async () => { throw new Error('Google must not be called for sandbox tokens'); } });
  const srv = app.listen(0); const base = 'http://127.0.0.1:' + srv.address().port;
  const post = (p, tok, b) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok, 'X-Forwarded-For': '10.0.' + (tok.length % 250) + '.' + (p.length % 250) }, body: JSON.stringify(b || {}) });
  const get = (p, tok) => fetch(base + p, { headers: { Authorization: 'Bearer ' + tok } });
  return { db, auth, post, get, close: () => srv.close(), setT: (x) => { t = x; } };
}
const sbx = (n) => 'sandbox_' + String(n).padStart(24, 'x');

test('tester list: verified listed email → tester + Pro 30 days (audited); unlisted or unverified → nothing', async () => {
  const s = await server({});
  try {
    assert.deepEqual(await (await s.post('/test/pro', 'tok_u0|someone@gmail.com|1')).json(), { tester: false });
    assert.deepEqual(await (await s.post('/test/pro', 'tok_u9|tester1@gmail.com|0')).json(), { tester: false }, 'unverified email cannot claim');
    assert.equal(s.db._get(['users', 'u9', 'plan']), null);
    const r = await (await s.post('/test/pro', 'tok_u1|TESTER2@gmail.com|1')).json();
    assert.deepEqual(r, { tester: true, granted: true, plan: 'pro' });
    const plan = s.db._get(['users', 'u1', 'plan']);
    assert.equal(plan.term, 'tester'); assert.equal(plan.planExpiresAt, T + 30 * DAY);
    assert.ok(s.db._get(['users', 'u1', 'tester'])); assert.ok(Object.values(s.db._get(['adminLog'])).some((x) => x.action === 'tester.pro'));
    assert.equal((await (await s.post('/test/pro', 'tok_u1|tester2@gmail.com|1')).json()).granted, false, 'not renewed with > 7 days left');
    s.setT(T + 25 * DAY);
    assert.equal((await (await s.post('/test/pro', 'tok_u1|tester2@gmail.com|1')).json()).granted, true, 'renewed near the end');
  } finally { s.close(); }
});

test('tester list from the admin dashboard; paid plans untouched; cap', async () => {
  const db = new FakeDb({ users: { paid: { plan: { plan: 'basic', term: 'exam_pass', planActivatedAt: T - DAY, planExpiresAt: T + 90 * DAY, amountPaid: 69900 } } } });
  const s = await server({ TESTER_EMAILS: '', TEST_MAX: '2' }, db);
  try {
    assert.equal((await s.post('/admin/testers/add', 'tok_u1|a@x.in|1', { email: 'new@x.in' })).status, 403, 'admins only');
    for (const e of ['new@x.in', 'paid@x.in', 'third@x.in', 'fourth@x.in']) assert.equal((await s.post('/admin/testers/add', 'tok_boss', { email: e })).status, 200);
    assert.equal((await s.post('/admin/testers/add', 'tok_boss', { email: 'nope' })).status, 400);
    assert.equal((await (await s.post('/test/pro', 'tok_paid|paid@x.in|1')).json()).granted, false); assert.equal(db._get(['users', 'paid', 'plan']).term, 'exam_pass', 'paid Plus kept');
    assert.equal((await (await s.post('/test/pro', 'tok_n1|new@x.in|1')).json()).granted, true);
    assert.equal((await s.post('/test/pro', 'tok_n3|third@x.in|1')).status, 429, 'cap of 2 testers');
    assert.equal((await s.post('/admin/testers/remove', 'tok_boss', { email: 'fourth@x.in' })).status, 200);
    const l = await (await s.get('/admin/testers', 'tok_boss')).json();
    assert.deepEqual(l.emails.map((x) => x.email).sort(), ['new@x.in', 'paid@x.in', 'third@x.in']); assert.equal(l.active.length, 2); assert.equal(l.sandbox, true);
  } finally { s.close(); }
});

test('test tools: testers set their own plan; others refused', async () => {
  const s = await server({});
  try {
    assert.equal((await s.post('/test/plan', 'tok_u2|x@y.in|1', { plan: 'free' })).status, 403);
    await s.post('/test/pro', 'tok_u2|tester1@gmail.com|1');
    assert.equal((await s.post('/test/plan', 'tok_u2|tester1@gmail.com|1', { plan: 'max' })).status, 400);
    assert.equal((await s.post('/test/plan', 'tok_u2|tester1@gmail.com|1', { plan: 'free', clearAddons: true })).status, 200);
    assert.equal(s.db._get(['users', 'u2', 'plan']).plan, 'free');
  } finally { s.close(); }
});

test('dummy Google Play: tester buys plus_pass from Free → granted exactly like a real purchase, no Google call, not revenue', async () => {
  const s = await server({});
  const tok = 'tok_u3|tester1@gmail.com|1';
  try {
    await s.post('/test/pro', tok); await s.post('/test/plan', tok, { plan: 'free' });
    const r = await s.post('/play/verify', tok, { productId: 'plus_pass', purchaseToken: sbx(1) });
    assert.equal(r.status, 200); assert.deepEqual(await r.json(), { success: true, plan: 'basic' });
    const plan = s.db._get(['users', 'u3', 'plan']); assert.equal(plan.plan, 'basic'); assert.equal(plan.source, 'play');
    const rec = Object.values(s.db._get(['playPurchases']))[0]; assert.equal(rec.sandbox, true); assert.equal(rec.test, true); assert.equal(rec.consumed, true);
    assert.deepEqual(await (await s.post('/play/verify', tok, { productId: 'plus_pass', purchaseToken: sbx(1) })).json(), { result: 'already' }, 'same token twice = already');
    const up = await s.post('/play/verify', tok, { productId: 'pro_pass', purchaseToken: sbx(2) });
    assert.deepEqual(await up.json(), { success: true, plan: 'pro' }, 'upgrade Plus → Pro like a real purchase');
    assert.equal((await s.post('/play/verify', tok, { productId: 'plus_month', purchaseToken: sbx(3) })).status, 409, 'lower plan while Pro is active: refused like real');
    const d = await (await s.get('/admin/dashboard', 'tok_boss')).json();
    assert.equal(d.revenue.play.granted, 0); assert.ok(d.revenue.play.test >= 2, 'test purchases are not revenue');
  } finally { s.close(); }
});

test('dummy Google Play refused for non-testers and when PLAY_SANDBOX is off', async () => {
  const s = await server({});
  try {
    const r = await s.post('/play/verify', 'tok_x|x@y.in|1', { productId: 'pro_pass', purchaseToken: sbx(4) });
    assert.equal(r.status, 403); assert.equal((await r.json()).error, 'Test purchases are only for test accounts');
  } finally { s.close(); }
  const off = await server({ PLAY_SANDBOX: '' });
  try {
    await off.post('/test/pro', 'tok_y|tester1@gmail.com|1');
    const r = await off.post('/play/verify', 'tok_y|tester1@gmail.com|1', { productId: 'pro_pass', purchaseToken: sbx(5) });
    assert.equal(r.status, 403); assert.equal((await r.json()).error, 'Test purchases are switched off on this server');
  } finally { off.close(); }
});

test('tester emails from backend/testers.config.json count too (no password stored)', async () => {
  const cfg = require('../testers.config.json');
  assert.ok(Array.isArray(cfg.emails) && cfg.emails.length >= 1 && !JSON.stringify(cfg).match(/pass(word)?"?\s*:/i));
  const s = await server({ TESTER_EMAILS: '', TESTER_EMAILS_ONLY_ENV: '' });
  try { assert.equal((await (await s.post('/test/pro', 'tok_cf|' + cfg.emails[0] + '|1')).json()).tester, true); } finally { s.close(); }
});

test('tester accounts from names (no email): username + password once, verified, Pro, admin only, password reset', async () => {
  const s = await server({ TESTER_EMAILS: '', TESTER_EMAILS_ONLY_ENV: '1' });
  try {
    assert.equal((await s.post('/admin/testers/accounts', 'tok_u1|a@x.in|1', { names: ['Riya'] })).status, 403, 'admins only');
    assert.equal((await s.post('/admin/testers/accounts', 'tok_boss', { names: [] })).status, 400);
    const r = await (await s.post('/admin/testers/accounts', 'tok_boss', { names: ['Riya Shah', 'Aman', '  '] })).json();
    assert.equal(r.accounts.length, 2);
    const a = r.accounts[0];
    assert.match(a.username, /^riyashah_[2-9]{3}$/); assert.match(a.password, /^[a-z]{6}[2-9]{4}$/);
    const fb = s.auth.users[a.uid]; assert.equal(fb.email, a.username + '@users.jeeforge.app'); assert.equal(fb.emailVerified, true); assert.equal(fb.displayName, 'Riya Shah');
    const plan = s.db._get(['users', a.uid, 'plan']); assert.equal(plan.plan, 'pro'); assert.equal(plan.term, 'tester');
    assert.ok(!JSON.stringify(s.db._get([])).includes(a.password), 'password never stored in the database');
    // the account renews like any tester at sign-in, without being on an email list
    s.setT(T + 25 * DAY);
    assert.deepEqual(await (await s.post('/test/pro', 'tok_' + a.uid + '|' + fb.email + '|1')).json(), { tester: true, granted: true, plan: 'pro' });
    const l = await (await s.get('/admin/testers', 'tok_boss')).json();
    assert.ok(l.active.some((x) => x.account && x.username === a.username && x.name === 'Riya Shah'));
    const pw = await (await s.post('/admin/testers/password', 'tok_boss', { uid: a.uid })).json();
    assert.equal(pw.username, a.username); assert.notEqual(pw.password, a.password); assert.equal(s.auth.users[a.uid].password, pw.password);
    assert.equal((await s.post('/admin/testers/password', 'tok_boss', { uid: 'someone' })).status, 404, 'only accounts made here');
    assert.ok(Object.values(s.db._get(['adminLog'])).some((x) => x.action === 'tester.account'));
  } finally { s.close(); }
});

test('first admin: verified owner email in OWNER_EMAILS gets the admin claim; others refused', async () => {
  const s = await server({ OWNER_EMAILS: 'Owner@Gmail.com' });
  try {
    assert.equal((await s.post('/admin/claim-owner', 'tok_o1|owner@gmail.com|0')).status, 403, 'unverified');
    assert.equal((await s.post('/admin/claim-owner', 'tok_x1|other@gmail.com|1')).status, 403, 'not the owner');
    assert.deepEqual(await (await s.post('/admin/claim-owner', 'tok_o1|owner@gmail.com|1')).json(), { ok: true, signInAgain: true });
    assert.equal(s.auth.claims.o1.admin, true);
  } finally { s.close(); }
  const off = await server({});
  try { assert.equal((await off.post('/admin/claim-owner', 'tok_o1|owner@gmail.com|1')).status, 403, 'no OWNER_EMAILS → nobody'); } finally { off.close(); }
});

test('owner.config.json: the owner email can claim admin', async () => {
  const em = require('../owner.config.json').ownerEmails[0];
  const s = await server({ OWNER_EMAILS_ONLY_ENV: '' });
  try { assert.equal((await s.post('/admin/claim-owner', 'tok_ow|' + em + '|1')).status, 200); assert.equal(s.auth.claims.ow.admin, true); } finally { s.close(); }
});

test('message to testers: popup data at sign-in, push to testers with notifications, feedback back to admin', async () => {
  const sent = [];
  const push = async (tokens, msg) => { sent.push({ tokens, msg }); return { successCount: tokens.length, failed: [] }; };
  const s = await server({}, new FakeDb(), new Auth(), push);
  const tok = 'tok_u7|tester1@gmail.com|1';
  try {
    await s.post('/test/pro', tok);
    s.db._set(['users', 'u7', 'reminder', 'tokens'], { h1: 'fcm_token_for_u7_xxxxxxxxxxxx' });
    assert.equal((await s.post('/admin/testers/message', 'tok_u7|tester1@gmail.com|1', { title: 'x', text: 'y' })).status, 403, 'admins only');
    assert.equal((await s.post('/admin/testers/message', 'tok_boss', { title: '', text: 'y' })).status, 400);
    const m = await (await s.post('/admin/testers/message', 'tok_boss', { title: 'Testing ends Friday', text: 'Please leave a review <b>today</b>', action: 'feedback' })).json();
    assert.equal(m.pushed, 1); assert.deepEqual(sent[0].tokens, ['fcm_token_for_u7_xxxxxxxxxxxx']); assert.equal(sent[0].msg.title, 'Testing ends Friday');
    const r = await (await s.post('/test/pro', tok)).json();
    assert.deepEqual(r.message, { id: m.id, title: 'Testing ends Friday', text: 'Please leave a review btoday/b', action: 'feedback', answered: false });
    assert.equal((await (await s.post('/test/pro', 'tok_z|z@x.in|1')).json()).message, undefined, 'non-testers never see it');
    assert.equal((await s.post('/test/feedback', 'tok_z|z@x.in|1', { stars: 5 })).status, 403);
    assert.equal((await s.post('/test/feedback', tok, { stars: 9 })).status, 400);
    assert.equal((await s.post('/test/feedback', tok, { msgId: m.id, stars: 4, text: 'Good app, mock tests are slow' })).status, 200);
    assert.equal((await (await s.post('/test/pro', tok)).json()).message.answered, true);
    const l = await (await s.get('/admin/testers', 'tok_boss')).json();
    assert.equal(l.message.title, 'Testing ends Friday'); assert.equal(l.feedback[0].stars, 4); assert.match(l.feedback[0].text, /mock tests/);
    assert.equal((await s.post('/admin/testers/message', 'tok_boss', { clear: true })).status, 200);
    assert.equal((await (await s.post('/test/pro', tok)).json()).message, undefined, 'stopped');
  } finally { s.close(); }
});

test('open testing (OPEN_TESTING=on): any signed-in account, even a username one, gets tester Pro; off → nothing', async () => {
  const on = await server({ OPEN_TESTING: 'on' });
  try {
    const r = await (await on.post('/test/pro', 'tok_u20|riya_12@users.jeeforge.app|0')).json();
    assert.equal(r.tester, true); assert.equal(r.granted, true); assert.equal(r.plan, 'pro');
    const plan = on.db._get(['users', 'u20', 'plan']);
    assert.equal(plan.term, 'tester'); assert.equal(plan.grantedBy, 'open-testing'); assert.equal(plan.planExpiresAt, T + 30 * DAY);
  } finally { on.close(); }
  const off = await server({});
  try {
    assert.deepEqual(await (await off.post('/test/pro', 'tok_u21|riya_13@users.jeeforge.app|0')).json(), { tester: false });
    assert.equal(off.db._get(['users', 'u21', 'plan']), null);
  } finally { off.close(); }
});
