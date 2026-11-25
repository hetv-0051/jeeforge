'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const config = require('./fixtures/plans-v7.7.json');   // v7.9: mechanics tests keep the old prices; new prices are in pricing.test.js
const P = require('../lib/plans');
const { createBilling } = require('../lib/billing');
const { createApp } = require('../app');
const { migrate } = require('../scripts/migrate-plus-to-basic');
const { FakeDb, FakeRazorpay, FakeAuth, GOOD_DETAILS_SAVED } = require('./fakes');

const DAY = P.DAY;
const T0 = Date.parse('2026-11-20T10:00:00+05:30');
const quiet = { log() {}, error() {} };

function setup(data = {}, t = T0) {
  const db = new FakeDb(data); const rzp = new FakeRazorpay();
  const clock = { t };
  const billing = createBilling({ db, rzp, config, now: () => clock.t, log: quiet });
  return { db, rzp, clock, billing };
}
const plan = (db, uid) => db._get(['users', uid, 'plan']);
const captured = (rzp, id, order_id, amount) => rzp.addPayment({ id, order_id, amount, status: 'captured' });

// ── Pure pricing ────────────────────────────────────────────
test('prices come only from config (paise)', () => {
  assert.equal(P.listPrice(config, 'basic', 'monthly'), 7900);
  assert.equal(P.listPrice(config, 'pro', 'exam_pass'), 69900);
  assert.equal(P.listPrice(config, 'max', 'yearly'), 219900);
  assert.equal(P.listPrice(config, 'plus', 'monthly'), null, 'plus no longer exists');
  assert.equal(P.listPrice(config, 'free', 'monthly'), null);
  assert.equal(P.listPrice(config, 'pro', 'weekly'), null);
});

test('exam pass rejected when fewer than 14 days remain', () => {
  const late = Date.parse(config.examPassEndsAt) - 10 * DAY;
  const q = P.quote(config, null, 'pro', 'exam_pass', late);
  assert.equal(q.ok, false); assert.equal(q.status, 400);
  assert.equal(P.quote(config, null, 'pro', 'exam_pass', T0).ok, true);
});

// ── create-order + fulfil ───────────────────────────────────
test('new purchase: order stores server price; captured payment activates plan', async () => {
  const { db, rzp, billing } = setup();
  const o = await billing.createOrder('u1', 'basic', 'monthly');
  assert.equal(o.amount, 7900);
  captured(rzp, 'pay_1', o.orderId, 7900);
  const r = await billing.verifyAndFulfill('u1', o.orderId, 'pay_1');
  assert.deepEqual(r, { success: true });
  const p = plan(db, 'u1');
  assert.equal(p.plan, 'basic'); assert.equal(p.planExpiresAt, T0 + 30 * DAY);
  assert.equal(db._get(['orders', o.orderId, 'status']), 'paid');
});

test('only captured payments grant a plan (authorized → pending)', async () => {
  const { db, rzp, billing } = setup();
  const o = await billing.createOrder('u1', 'pro', 'monthly');
  rzp.addPayment({ id: 'pay_a', order_id: o.orderId, amount: 14900, status: 'authorized' });
  const r = await billing.verifyAndFulfill('u1', o.orderId, 'pay_a');
  assert.deepEqual(r, { pending: true });
  assert.equal(plan(db, 'u1'), null);
  const direct = await billing.fulfill(o.orderId, { id: 'pay_a', amount: 14900, currency: 'INR', status: 'authorized' });
  assert.equal(direct.result, 'not_captured');
});

test('fulfil is idempotent on paymentId and written in one multi-path update', async () => {
  const { db, rzp, billing } = setup();
  const o = await billing.createOrder('u1', 'pro', 'monthly');
  const pay = captured(rzp, 'pay_1', o.orderId, 14900);
  db.writes.length = 0;
  assert.equal((await billing.fulfill(o.orderId, pay)).result, 'activated');
  const updates = db.writes.filter((w) => w.op === 'update');
  assert.equal(updates.length, 1, 'exactly one write');
  const keys = Object.keys(updates[0].v);
  assert.ok(keys.includes('users/u1/plan') && keys.includes(`orders/${o.orderId}/status`) && keys.includes('payments/pay_1'));
  const exp = plan(db, 'u1').planExpiresAt;
  assert.equal((await billing.fulfill(o.orderId, pay)).result, 'already');
  assert.equal(plan(db, 'u1').planExpiresAt, exp, 'not extended twice');
});

test('wrong amount is rejected and no plan is granted', async () => {
  const { db, billing } = setup();
  const o = await billing.createOrder('u1', 'max', 'monthly');
  await assert.rejects(billing.fulfill(o.orderId, { id: 'pay_x', amount: 100, currency: 'INR', status: 'captured' }), /Amount mismatch/);
  assert.equal(plan(db, 'u1'), null);
});

test('verify rejects another user\'s order', async () => {
  const { rzp, billing } = setup();
  const o = await billing.createOrder('u1', 'basic', 'monthly');
  captured(rzp, 'pay_1', o.orderId, 7900);
  await assert.rejects(billing.verifyAndFulfill('u2', o.orderId, 'pay_1'), (e) => e.status === 403);
});

// ── Upgrades, extensions, downgrades ────────────────────────
test('same plan again extends from current expiry', async () => {
  const { db, rzp, clock, billing } = setup();
  const o1 = await billing.createOrder('u1', 'basic', 'monthly');
  await billing.fulfill(o1.orderId, captured(rzp, 'p1', o1.orderId, 7900));
  clock.t = T0 + 10 * DAY;
  const o2 = await billing.createOrder('u1', 'basic', 'monthly');
  assert.equal(o2.amount, 7900); assert.equal(o2.credit, 0);
  await billing.fulfill(o2.orderId, captured(rzp, 'p2', o2.orderId, 7900));
  assert.equal(plan(db, 'u1').planExpiresAt, T0 + 60 * DAY);
});

test('upgrade is prorated: unused days of the old plan become credit', async () => {
  const { db, rzp, clock, billing } = setup();
  const o1 = await billing.createOrder('u1', 'basic', 'monthly');      // ₹79 for 30 days
  await billing.fulfill(o1.orderId, captured(rzp, 'p1', o1.orderId, 7900));
  clock.t = T0 + 15 * DAY;                                              // half used
  const o2 = await billing.createOrder('u1', 'pro', 'monthly');        // ₹149
  assert.equal(o2.credit, 3950);
  assert.equal(o2.amount, 14900 - 3950);
  await billing.fulfill(o2.orderId, captured(rzp, 'p2', o2.orderId, 14900 - 3950));
  const p = plan(db, 'u1');
  assert.equal(p.plan, 'pro'); assert.equal(p.planExpiresAt, clock.t + 30 * DAY);
  assert.equal(p.amountPaid, 14900, 'stores list value for future proration');
});

test('buying a lower plan while a higher one is active returns 409', async () => {
  const { rzp, billing } = setup();
  const o = await billing.createOrder('u1', 'pro', 'monthly');
  await billing.fulfill(o.orderId, captured(rzp, 'p1', o.orderId, 14900));
  await assert.rejects(billing.createOrder('u1', 'basic', 'yearly'), (e) => e.status === 409 && /lower plan/.test(e.message));
});

test('race: lower-plan order paid after a higher plan landed is flagged for refund, Pro kept', async () => {
  const { db, rzp, billing } = setup();
  const low = await billing.createOrder('u1', 'basic', 'monthly');   // opened first
  const high = await billing.createOrder('u1', 'pro', 'monthly');
  await billing.fulfill(high.orderId, captured(rzp, 'p_hi', high.orderId, 14900));
  const r = await billing.fulfill(low.orderId, captured(rzp, 'p_lo', low.orderId, 7900));
  assert.equal(r.result, 'needs_refund');
  assert.equal(plan(db, 'u1').plan, 'pro');
  assert.equal(db._get(['orders', low.orderId, 'status']), 'needs_refund');
});

test('exam pass ends on examPassEndsAt', async () => {
  const { db, rzp, billing } = setup();
  const o = await billing.createOrder('u1', 'max', 'exam_pass');
  assert.equal(o.amount, 129900);
  await billing.fulfill(o.orderId, captured(rzp, 'p1', o.orderId, 129900));
  assert.equal(plan(db, 'u1').planExpiresAt, Date.parse(config.examPassEndsAt));
});

// ── Webhook: refund, failure, payment link ──────────────────
test('refund.processed revokes the plan and keeps the order record', async () => {
  const { db, rzp, billing } = setup();
  const o = await billing.createOrder('u1', 'pro', 'monthly');
  await billing.fulfill(o.orderId, captured(rzp, 'p1', o.orderId, 14900));
  const r = await billing.handleWebhook({ event: 'refund.processed', payload: { refund: { entity: { id: 'rfnd_1', payment_id: 'p1' } } } });
  assert.equal(r.result, 'revoked');
  assert.equal(plan(db, 'u1').plan, 'free');
  assert.equal(db._get(['orders', o.orderId, 'status']), 'refunded');
  assert.equal(db._get(['orders', o.orderId, 'planId']), 'pro', 'order kept');
});

test('payment.failed marks a created order failed (never a paid one)', async () => {
  const { db, rzp, billing } = setup();
  const o = await billing.createOrder('u1', 'basic', 'monthly');
  await billing.handleWebhook({ event: 'payment.failed', payload: { payment: { entity: { id: 'pf', order_id: o.orderId } } } });
  assert.equal(db._get(['orders', o.orderId, 'status']), 'failed');
  const o2 = await billing.createOrder('u1', 'basic', 'monthly');
  await billing.fulfill(o2.orderId, captured(rzp, 'p2', o2.orderId, 7900));
  await billing.handleWebhook({ event: 'payment.failed', payload: { payment: { entity: { id: 'pf2', order_id: o2.orderId } } } });
  assert.equal(db._get(['orders', o2.orderId, 'status']), 'paid');
});

test('webhook payment.captured activates when the browser never called verify', async () => {
  const { db, billing } = setup();
  const o = await billing.createOrder('u1', 'pro', 'yearly');
  await billing.handleWebhook({ event: 'payment.captured', payload: { payment: { entity: { id: 'pw', order_id: o.orderId, amount: 119900, currency: 'INR', status: 'captured' } } } });
  assert.equal(plan(db, 'u1').planExpiresAt, T0 + 365 * DAY);
});

test('parent payment link is fulfilled through payment_link.paid', async () => {
  const { db, billing } = setup();
  const link = await billing.createParentLink('kid', 'pro', 'exam_pass');
  assert.match(link.url, /^https:\/\/rzp\.io\//);
  const plinkId = Object.keys(db._get(['orders'])).find((k) => k.startsWith('plink_'));
  await billing.handleWebhook({ event: 'payment_link.paid', payload: {
    payment_link: { entity: { id: plinkId } },
    payment: { entity: { id: 'pp', amount: 69900, currency: 'INR', status: 'captured', order_id: 'order_from_link' } }
  } });
  assert.equal(plan(db, 'kid').plan, 'pro');
  assert.equal(plan(db, 'kid').source, 'parent_link');
});

// ── Trial ───────────────────────────────────────────────────
test('one 7-day Pro trial per account; trial does not block buying Basic', async () => {
  const { db, rzp, billing } = setup();
  const t = await billing.startTrial('u1');
  assert.equal(t.plan.plan, 'pro'); assert.equal(t.plan.planExpiresAt, T0 + 7 * DAY);
  await assert.rejects(billing.startTrial('u1'), (e) => e.status === 409);
  const o = await billing.createOrder('u1', 'basic', 'monthly');
  assert.equal(o.credit, 0, 'trial is worth nothing');
  await billing.fulfill(o.orderId, captured(rzp, 'p1', o.orderId, 7900));
  assert.equal(plan(db, 'u1').plan, 'basic');
});

test('trial refused when a paid plan is active', async () => {
  const { rzp, billing } = setup();
  const o = await billing.createOrder('u1', 'basic', 'monthly');
  await billing.fulfill(o.orderId, captured(rzp, 'p1', o.orderId, 7900));
  await assert.rejects(billing.startTrial('u1'), /paid plan/);
});

// ── Migration ───────────────────────────────────────────────
test('migration renames plus → basic in plans and orders', async () => {
  const db = new FakeDb({ users: { a: { plan: { plan: 'plus' } }, b: { plan: { plan: 'pro' } } }, orders: { o1: { planId: 'plus' } } });
  await migrate(db, { log: quiet });
  assert.equal(db._get(['users', 'a', 'plan', 'plan']), 'basic');
  assert.equal(db._get(['users', 'b', 'plan', 'plan']), 'pro');
  assert.equal(db._get(['orders', 'o1', 'planId']), 'basic');
});

// ── HTTP layer ──────────────────────────────────────────────
test('HTTP: /plans, auth, create-order, signed verify, signed webhook', async () => {
  const db = new FakeDb({ users: { u9: { details: GOOD_DETAILS_SAVED } } }); const rzp = new FakeRazorpay(); const auth = new FakeAuth();
  const env = { RAZORPAY_KEY_ID: 'rzp_test_x', RAZORPAY_KEY_SECRET: 'sec', RAZORPAY_WEBHOOK_SECRET: 'whsec' };
  const app = createApp({ db, auth, rzp, config, env, now: () => T0, log: quiet });
  const srv = app.listen(0); const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const plans = await (await fetch(base + '/plans')).json();
    assert.equal(plans.plans.pro.prices.monthly, 14900); assert.equal(plans.examPassOpen, true);

    assert.equal((await fetch(base + '/create-order', { method: 'POST' })).status, 401);
    const H = { 'Content-Type': 'application/json', Authorization: 'Bearer tok_u9' };
    const bad = await fetch(base + '/create-order', { method: 'POST', headers: H, body: JSON.stringify({ planId: 'plus', term: 'monthly' }) });
    assert.equal(bad.status, 400);
    const o = await (await fetch(base + '/create-order', { method: 'POST', headers: H, body: JSON.stringify({ planId: 'pro', term: 'monthly', amount: 1 }) })).json();
    assert.equal(o.amount, 14900, 'client amount ignored'); assert.equal(o.keyId, 'rzp_test_x');

    rzp.addPayment({ id: 'pay_h', order_id: o.orderId, amount: 14900, status: 'captured' });
    const sig = crypto.createHmac('sha256', 'sec').update(`${o.orderId}|pay_h`).digest('hex');
    const forged = await fetch(base + '/verify-payment', { method: 'POST', headers: H, body: JSON.stringify({ razorpay_order_id: o.orderId, razorpay_payment_id: 'pay_h', razorpay_signature: 'f'.repeat(64) }) });
    assert.equal(forged.status, 400);
    const ok = await fetch(base + '/verify-payment', { method: 'POST', headers: H, body: JSON.stringify({ razorpay_order_id: o.orderId, razorpay_payment_id: 'pay_h', razorpay_signature: sig }) });
    assert.equal(ok.status, 200);
    assert.equal(plan(db, 'u9').plan, 'pro');

    const evt = JSON.stringify({ event: 'refund.processed', payload: { refund: { entity: { id: 'r1', payment_id: 'pay_h' } } } });
    assert.equal((await fetch(base + '/razorpay-webhook', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': 'nope' }, body: evt })).status, 400);
    const wsig = crypto.createHmac('sha256', 'whsec').update(evt).digest('hex');
    assert.equal((await fetch(base + '/razorpay-webhook', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': wsig }, body: evt })).status, 200);
    assert.equal(plan(db, 'u9').plan, 'free');
  } finally { srv.close(); }
});

test('v7.6: browser verify + webhook at the same time extend the plan only once', async () => {
  const { billing, db, rzp } = setup();
  const o = await billing.createOrder('u1', 'pro', 'monthly');
  const pay = captured(rzp, 'pay_race', o.orderId, 14900);
  const rs = await Promise.all([billing.fulfill(o.orderId, pay), billing.fulfill(o.orderId, pay), billing.fulfill(o.orderId, pay)]);
  assert.deepEqual(rs.map((r) => r.result).sort(), ['activated', 'already', 'already']);
  const plan = db._get(['users', 'u1', 'plan']);
  assert.equal(plan.plan, 'pro');
  assert.equal(plan.planExpiresAt - plan.planActivatedAt, 30 * 86400000);
  assert.equal(db._get(['payments', 'pay_race']).status, undefined);   // final record replaces the claim
});
