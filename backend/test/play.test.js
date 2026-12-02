'use strict';
/* v8.0 Google Play Billing: token checked with Google, account binding, grant like a website payment, consume,
   idempotent retries, refusals left unconsumed (Google refunds), upgrade credit as extra days, add-on, refunds (RTDN). */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const config = require('../plans.config.json');
const { createPlay, sha } = require('../lib/play');
const { createApp } = require('../app');
const { FakeDb, FakeRazorpay, FakeAuth } = require('./fakes');

const T0 = Date.parse('2026-12-01T10:00:00+05:30');
const DAY = 86400000;
const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
const SA = { client_email: 'play@example.iam.gserviceaccount.com', private_key: privateKey };
const tok = (n) => 'play-token-' + n + '-' + 'x'.repeat(30);

/** Fake Google: OAuth token endpoint + purchases.products get/consume. */
function fakeGoogle(purchases) {
  const calls = [];
  const fetchImpl = async (url, opt = {}) => {
    calls.push({ url, method: opt.method || 'GET' });
    const json = (status, body) => ({ ok: status < 300, status, json: async () => body });
    if (url === 'https://oauth2.googleapis.com/token') {
      assert.match(String(opt.body), /grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=ey/);
      return json(200, { access_token: 'g-access', expires_in: 3600 });
    }
    assert.equal(opt.headers.Authorization, 'Bearer g-access');
    const m = /applications\/com\.jeeforge\.app\/purchases\/products\/([^/]+)\/tokens\/([^/:]+)(:consume)?$/.exec(url);
    if (!m) return json(404, {});
    const p = purchases[decodeURIComponent(m[2])];
    if (!p || p.productId !== decodeURIComponent(m[1])) return json(404, {});
    if (m[3]) { p.consumptionState = 1; return json(200, {}); }
    return json(200, p);
  };
  return { fetchImpl, calls };
}
const bought = (uid, productId, extra) => Object.assign({ productId, purchaseState: 0, consumptionState: 0, orderId: 'GPA.1234', obfuscatedExternalAccountId: sha(uid), purchaseType: undefined }, extra || {});

test('verify: real purchase → plan granted like the website, consumed, retry is idempotent', async () => {
  const db = new FakeDb(); const G = fakeGoogle({ [tok(1)]: bought('u1', 'plus_pass') });
  const play = createPlay({ db, config, now: () => T0, fetchImpl: G.fetchImpl, serviceAccount: SA });
  const r = await play.verify('u1', { productId: 'plus_pass', purchaseToken: tok(1) });
  assert.deepEqual(r, { success: true, plan: 'basic', cls: '12' });
  const plan = db._get(['users', 'u1', 'plan']);
  assert.equal(plan.plan, 'basic'); assert.equal(plan.term, 'exam_pass'); assert.equal(plan.source, 'play');
  assert.equal(plan.planExpiresAt, Date.parse(config.examPassEndsAt)); assert.equal(plan.amountPaid, 69900);
  const rec = db._get(['playPurchases', sha(tok(1))]);
  assert.equal(rec.status, 'granted'); assert.equal(rec.consumed, true); assert.equal(rec.uid, 'u1');
  assert.ok(G.calls.some((c) => /:consume$/.test(c.url) && c.method === 'POST'), 'consumed so it can be bought again next season');
  assert.deepEqual(await play.verify('u1', { productId: 'plus_pass', purchaseToken: tok(1) }), { result: 'already' });
});

test('verify: refuses tokens for other accounts, unknown products, pending and cancelled purchases', async () => {
  const db = new FakeDb();
  const G = fakeGoogle({ [tok(2)]: bought('someone-else', 'pro_pass'), [tok(3)]: bought('u1', 'pro_pass', { purchaseState: 2 }), [tok(4)]: bought('u1', 'pro_pass', { purchaseState: 1 }), [tok(5)]: bought('u1', 'pro_pass') });
  const play = createPlay({ db, config, now: () => T0, fetchImpl: G.fetchImpl, serviceAccount: SA });
  await assert.rejects(play.verify('u1', { productId: 'pro_pass', purchaseToken: tok(2) }), (e) => e.status === 409 && e.code === 'other_account');
  await assert.rejects(play.verify('u1', { productId: 'gold_forever', purchaseToken: tok(5) }), (e) => e.status === 400 && e.code === 'bad_product');
  await assert.rejects(play.verify('u1', { productId: 'pro_pass', purchaseToken: 'short' }), (e) => e.code === 'bad_token');
  await assert.rejects(play.verify('u1', { productId: 'plus_pass', purchaseToken: tok(5) }), (e) => e.status === 400, 'token is for pro_month, not plus_month');
  assert.deepEqual(await play.verify('u1', { productId: 'pro_pass', purchaseToken: tok(3) }), { pending: true });
  await assert.rejects(play.verify('u1', { productId: 'pro_pass', purchaseToken: tok(4) }), (e) => e.code === 'cancelled');
  assert.equal(db._get(['users', 'u1', 'plan']), null, 'nothing granted');
  await play.verify('u1', { productId: 'pro_pass', purchaseToken: tok(5) });
  await assert.rejects(play.verify('u2', { productId: 'pro_pass', purchaseToken: tok(5) }), (e) => e.code === 'other_account', 'one purchase, one account');
});

test('verify: a lower plan than the active one is refused and NOT consumed (Google refunds it)', async () => {
  const db = new FakeDb({ users: { u1: { plan: { plan: 'pro', term: 'exam_pass', planActivatedAt: T0 - DAY, planExpiresAt: T0 + 100 * DAY, amountPaid: 119900 } } } });
  const G = fakeGoogle({ [tok(6)]: bought('u1', 'plus_pass') });
  const play = createPlay({ db, config, now: () => T0, fetchImpl: G.fetchImpl, serviceAccount: SA });
  await assert.rejects(play.verify('u1', { productId: 'plus_pass', purchaseToken: tok(6) }), (e) => e.status === 409 && /refunds this purchase within 3 days/.test(e.message));
  assert.equal(db._get(['users', 'u1', 'plan', 'plan']), 'pro', 'Pro untouched');
  assert.equal(db._get(['playPurchases', sha(tok(6)), 'status']), 'refused');
  assert.ok(!G.calls.some((c) => /:consume$/.test(c.url)), 'not consumed');
  await assert.rejects(play.verify('u1', { productId: 'plus_pass', purchaseToken: tok(6) }), (e) => e.code === 'refused', 'retry gives the same answer');
});

test('verify: Plus → Pro upgrade turns the unused Plus value into extra Pro days', async () => {
  const start = T0 - 10 * DAY;
  const db = new FakeDb({ users: { u1: { plan: { plan: 'basic', term: 'monthly', planActivatedAt: start, planExpiresAt: start + 30 * DAY, amountPaid: 9900 } } } });
  const G = fakeGoogle({ [tok(7)]: bought('u1', 'pro_pass') });
  const play = createPlay({ db, config, now: () => T0, fetchImpl: G.fetchImpl, serviceAccount: SA });
  await play.verify('u1', { productId: 'pro_pass', purchaseToken: tok(7) });
  const p = db._get(['users', 'u1', 'plan']);
  assert.equal(p.plan, 'pro');
  assert.ok(p.planExpiresAt > Date.parse(config.examPassEndsAt), 'unused Plus days added on top of the pass');
});

test('verify: other-class add-on needs a paid plan; granted on top of Plus', async () => {
  const db = new FakeDb();
  const G = fakeGoogle({ [tok(8)]: bought('u1', 'otherclass_pass'), [tok(9)]: bought('u2', 'otherclass_pass') });
  const play = createPlay({ db, config, now: () => T0, fetchImpl: G.fetchImpl, serviceAccount: SA });
  await assert.rejects(play.verify('u1', { productId: 'otherclass_pass', purchaseToken: tok(8) }), (e) => e.code === 'refused', 'free plan cannot add the add-on');
  db._set(['users', 'u2', 'plan'], { plan: 'basic', cls: '11', term: 'exam_pass', planActivatedAt: T0, planExpiresAt: T0 + 100 * DAY, amountPaid: 49900 });
  db._set(['users', 'u2', 'cls'], { cls: '11', changes: 0 });
  assert.deepEqual(await play.verify('u2', { productId: 'otherclass_pass', purchaseToken: tok(9) }), { success: true, addon: 'otherclass' });
  const a = db._get(['users', 'u2', 'addons', 'otherclass']);
  assert.equal(a.expiresAt, Date.parse(config.examPassEndsAt)); assert.equal(a.source, 'play');
});

test('rtdn: a refund revokes the plan from that purchase; other notifications are ignored', async () => {
  const db = new FakeDb(); const G = fakeGoogle({ [tok(10)]: bought('u1', 'pro_pass') });
  const play = createPlay({ db, config, now: () => T0, fetchImpl: G.fetchImpl, serviceAccount: SA });
  await play.verify('u1', { productId: 'pro_pass', purchaseToken: tok(10) });
  const push = (o) => ({ message: { data: Buffer.from(JSON.stringify(o)).toString('base64') } });
  assert.equal((await play.rtdn(push({ packageName: 'com.jeeforge.app', testNotification: {} }))).result, 'test');
  assert.equal((await play.rtdn(push({ packageName: 'com.other', voidedPurchaseNotification: { purchaseToken: tok(10) } }))).result, 'ignored');
  assert.equal((await play.rtdn({ message: { data: '%%%' } })).result, 'ignored');
  assert.equal((await play.rtdn(push({ packageName: 'com.jeeforge.app', voidedPurchaseNotification: { purchaseToken: tok(10), orderId: 'GPA.1234' } }))).result, 'revoked');
  assert.equal(db._get(['users', 'u1', 'plan', 'plan']), 'free');
  assert.equal(db._get(['playPurchases', sha(tok(10)), 'status']), 'revoked');
  await assert.rejects(play.verify('u1', { productId: 'pro_pass', purchaseToken: tok(10) }), (e) => e.code === 'revoked');
});

test('without a service account the server says Play is not set up (503)', async () => {
  const play = createPlay({ db: new FakeDb(), config, now: () => T0, fetchImpl: async () => { throw new Error('no network'); } });
  await assert.rejects(play.verify('u1', { productId: 'plus_pass', purchaseToken: tok(11) }), (e) => e.status === 503 && e.code === 'play_not_configured');
});

test('every Play product maps to a priced plan or add-on term', () => {
  const ids = Object.keys(config.play.products);
  assert.equal(ids.length, 21, '3 classes × Plus/Pro × 3 terms + other-class add-on × 3 terms (parent add-on removed)');
  const P = require('../lib/plans');
  for (const id of ids) {
    const p = config.play.products[id];
    if (!p.addon) assert.ok(['11', '12', 'drop'].includes(p.cls), id + ' names its class');
    const price = p.addon ? config.addons[p.addon].prices[p.term] : P.listPrice(config, p.plan, p.term, p.cls);
    assert.ok(Number.isInteger(price) && price > 0, id + ' has a website price');
    assert.match(id, /^[a-z0-9_]{1,40}$/, 'valid Play product id');
  }
});

test('HTTP: /play/verify needs sign-in; /play/rtdn needs the push token', async () => {
  const db = new FakeDb(); const G = fakeGoogle({ [tok(12)]: bought('u5', 'plus_pass') });
  const app = createApp({ db, auth: new FakeAuth(), rzp: new FakeRazorpay(), config, now: () => T0, log: { log() {}, error() {} },
    env: { PLAY_RTDN_TOKEN: 'secret-rtdn-token' }, serviceAccount: SA, fetchImpl: G.fetchImpl });
  const srv = app.listen(0); const base = `http://127.0.0.1:${srv.address().port}`;
  const H = { 'Content-Type': 'application/json', Authorization: 'Bearer tok_u5' };
  try {
    assert.equal((await fetch(base + '/play/verify', { method: 'POST' })).status, 401);
    const bad = await fetch(base + '/play/verify', { method: 'POST', headers: H, body: JSON.stringify({ productId: 'nope', purchaseToken: tok(12) }) });
    assert.equal(bad.status, 400); assert.equal((await bad.json()).code, 'bad_product');
    const ok = await (await fetch(base + '/play/verify', { method: 'POST', headers: H, body: JSON.stringify({ productId: 'plus_pass', purchaseToken: tok(12) }) })).json();
    assert.deepEqual(ok, { success: true, plan: 'basic', cls: '12' });
    assert.equal((await fetch(base + '/play/rtdn?token=wrong', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, 403);
    assert.equal((await fetch(base + '/play/rtdn?token=secret-rtdn-token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, 200);
    const pub = await (await fetch(base + '/plans')).json();
    assert.equal(pub.play.products.pro_pass.plan, 'pro', 'the app learns product ids from GET /plans');
  } finally { srv.close(); }
});

/* v8.3 monthly plans are auto-renewing subscriptions (purchases.subscriptionsv2): acknowledged, never consumed. */
function fakeSubs(subs) {
  const calls = [];
  const fetchImpl = async (url, opt = {}) => {
    calls.push({ url, method: opt.method || 'GET' });
    const json = (status, body) => ({ ok: status < 300, status, json: async () => body });
    if (url === 'https://oauth2.googleapis.com/token') return json(200, { access_token: 'g-access', expires_in: 3600 });
    let m = /purchases\/subscriptionsv2\/tokens\/([^/]+)$/.exec(url);
    if (m) { const s = subs[decodeURIComponent(m[1])]; return s ? json(200, s) : json(404, {}); }
    m = /purchases\/subscriptions\/([^/]+)\/tokens\/([^/:]+):acknowledge$/.exec(url);
    if (m) { const s = subs[decodeURIComponent(m[2])]; if (!s) return json(404, {}); s.acknowledgementState = 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED'; return json(200, {}); }
    return json(404, {});
  };
  return { fetchImpl, calls };
}
const subbed = (uid, productId, days, extra) => Object.assign({ subscriptionState: 'SUBSCRIPTION_STATE_ACTIVE', acknowledgementState: 'ACKNOWLEDGEMENT_STATE_PENDING', latestOrderId: 'GPA.9',
  externalAccountIdentifiers: { obfuscatedExternalAccountId: sha(uid) }, lineItems: [{ productId, expiryTime: new Date(T0 + days * DAY).toISOString(), autoRenewingPlan: { autoRenewEnabled: true } }] }, extra || {});
const rtdnBody = (n) => ({ message: { data: Buffer.from(JSON.stringify({ packageName: 'com.jeeforge.app', subscriptionNotification: n })).toString('base64') } });

test('subscription: monthly plan granted until Google expiry, acknowledged (not consumed), renewal and cancel via RTDN', async () => {
  const db = new FakeDb(); const S = { [tok(20)]: subbed('u1', 'plus11_month', 30) }; const G = fakeSubs(S);
  let t = T0; const play = createPlay({ db, config, now: () => t, fetchImpl: G.fetchImpl, serviceAccount: SA });
  const r = await play.verify('u1', { productId: 'plus11_month', purchaseToken: tok(20) });
  assert.equal(r.success, true); assert.equal(r.subscription, true); assert.equal(r.cls, '11');
  let p = db._get(['users', 'u1', 'plan']);
  assert.equal(p.plan, 'basic'); assert.equal(p.cls, '11'); assert.equal(p.term, 'monthly'); assert.equal(p.planExpiresAt, T0 + 30 * DAY); assert.equal(p.subscription, true);
  assert.ok(G.calls.some((c) => /:acknowledge$/.test(c.url) && c.method === 'POST'), 'acknowledged');
  assert.ok(!G.calls.some((c) => /:consume/.test(c.url)), 'subscriptions are never consumed');
  assert.equal((await play.verify('u1', { productId: 'plus11_month', purchaseToken: tok(20) })).success, true, 're-verify is fine (restore)');
  await assert.rejects(play.verify('u2', { productId: 'plus11_month', purchaseToken: tok(20) }), (e) => e.code === 'other_account');
  // renewal: Google moves the expiry
  t = T0 + 29 * DAY; S[tok(20)].lineItems[0].expiryTime = new Date(T0 + 60 * DAY).toISOString();
  assert.equal((await play.rtdn(rtdnBody({ notificationType: 2, purchaseToken: tok(20), subscriptionId: 'plus11_month' }))).result, 'renewed');
  assert.equal(db._get(['users', 'u1', 'plan']).planExpiresAt, T0 + 60 * DAY);
  // cancelled: stays until the paid month ends
  S[tok(20)].subscriptionState = 'SUBSCRIPTION_STATE_CANCELED'; S[tok(20)].lineItems[0].autoRenewingPlan.autoRenewEnabled = false;
  assert.equal((await play.rtdn(rtdnBody({ notificationType: 3, purchaseToken: tok(20) }))).result, 'cancelled_until_expiry');
  assert.equal(db._get(['users', 'u1', 'plan']).planExpiresAt, T0 + 60 * DAY);
  // expired
  t = T0 + 61 * DAY; S[tok(20)].subscriptionState = 'SUBSCRIPTION_STATE_EXPIRED';
  assert.equal((await play.rtdn(rtdnBody({ notificationType: 13, purchaseToken: tok(20) }))).result, 'ended');
  assert.ok(db._get(['users', 'u1', 'plan']).planExpiresAt <= t);
});

test('subscription: revoked (refund) ends the plan now; other-class add-on subscription needs a paid plan', async () => {
  const db = new FakeDb(); const S = { [tok(21)]: subbed('u1', 'pro_month', 30), [tok(22)]: subbed('u1', 'otherclass_month', 30), [tok(23)]: subbed('u3', 'otherclass_month', 30) }; const G = fakeSubs(S);
  const play = createPlay({ db, config, now: () => T0, fetchImpl: G.fetchImpl, serviceAccount: SA });
  await assert.rejects(play.verify('u3', { productId: 'otherclass_month', purchaseToken: tok(23) }), (e) => e.code === 'refused');
  assert.ok(!G.calls.some((c) => c.url.includes(encodeURIComponent(tok(23))) && /:acknowledge$/.test(c.url)), 'refused: not acknowledged, Google refunds');
  await play.verify('u1', { productId: 'pro_month', purchaseToken: tok(21) });
  const a = await play.verify('u1', { productId: 'otherclass_month', purchaseToken: tok(22) });
  assert.equal(a.addon, 'otherclass'); assert.equal(db._get(['users', 'u1', 'addons', 'otherclass']).expiresAt, T0 + 30 * DAY);
  S[tok(21)].subscriptionState = 'SUBSCRIPTION_STATE_EXPIRED';
  assert.equal((await play.rtdn(rtdnBody({ notificationType: 12, purchaseToken: tok(21) }))).result, 'ended');
  assert.equal(db._get(['users', 'u1', 'plan']).planExpiresAt, T0);
});
