'use strict';
/* v7.9 pricing: Free · Plus · Pro, each monthly or as an exam pass (this season / next season). Max is legacy: not sold,
   still honoured. v8.3: the Parent add-on was removed; add-on mechanics are tested with the other-class add-on. */
const test = require('node:test');
const assert = require('node:assert/strict');
const config = require('../plans.config.json');
const P = require('../lib/plans');
const { createBilling } = require('../lib/billing');
const { FakeDb, FakeRazorpay } = require('./fakes');

const DAY = P.DAY;
const T0 = Date.parse('2026-12-01T10:00:00+05:30');
const quiet = { log() {}, error() {} };
const setup = (data = {}) => {
  const db = new FakeDb(data); const rzp = new FakeRazorpay(); const clock = { t: T0 };
  return { db, rzp, clock, billing: createBilling({ db, rzp, config, now: () => clock.t, log: quiet }) };
};
const pay = (rzp, id, order_id, amount) => rzp.addPayment({ id, order_id, amount, status: 'captured' });
const paid = (plan, term, days, amount) => ({ plan, term, planActivatedAt: T0 - DAY, planExpiresAt: T0 + days * DAY, amountPaid: amount });

test('prices (Class 12): Plus ₹99 / ₹699 / ₹1,199 · Pro ₹199 / ₹1,199 / ₹1,999 · other class +₹49 / +₹299 / +₹499', () => {
  assert.deepEqual(config.plans.basic.prices, { monthly: 9900, exam_pass: 69900, exam_pass_next: 119900 });
  assert.deepEqual(config.plans.pro.prices, { monthly: 19900, exam_pass: 119900, exam_pass_next: 199900 });
  assert.deepEqual(config.addons.otherclass.prices, { monthly: 4900, exam_pass: 29900, exam_pass_next: 49900 });
  assert.equal(config.addons.parent, undefined, 'Parent add-on removed in v8.3');
  assert.equal(config.plans.basic.name, 'Plus');
  assert.deepEqual(config.plans.max.prices, {}, 'Max is not sold any more');
  assert.equal(P.listPrice(config, 'max', 'monthly'), null);
  assert.equal(P.listPrice(config, 'basic', 'yearly'), null, 'no yearly term in v7.9');
});

test('exam passes end on their own dates; next season stays open after this one closes', () => {
  assert.equal(P.periodEnd(config, 'exam_pass', T0), Date.parse(config.examPassEndsAt));
  assert.equal(P.periodEnd(config, 'exam_pass_next', T0), Date.parse(config.examPassNextEndsAt));
  const late = Date.parse(config.examPassEndsAt) - 5 * DAY;
  assert.equal(P.quote(config, null, 'basic', 'exam_pass', late).ok, false);
  assert.equal(P.quote(config, null, 'basic', 'exam_pass_next', late).ok, true);
  const pub = P.publicConfig(config, late);
  assert.equal(pub.examPassOpen, false); assert.equal(pub.examPassNextOpen, true);
});

test('Plus exam pass → Pro exam pass: unused part credited', () => {
  const half = Date.parse(config.examPassEndsAt) - T0;
  const rec = { plan: 'basic', term: 'exam_pass', planActivatedAt: T0 - half, planExpiresAt: T0 + half, amountPaid: 69900 };
  const q = P.quote(config, rec, 'pro', 'exam_pass', T0);
  assert.equal(q.kind, 'upgrade'); assert.equal(q.credit, 34950); assert.equal(q.amount, 119900 - 34950);
});

test('features: formulas + chapter accuracy free; drills/analytics/Advanced/solutions Plus; concept notes, mock review Pro', () => {
  const f = (plan, feat) => P.featureAllowed(config, plan ? paid(plan, 'monthly', 10, 1) : null, null, feat, T0);
  assert.equal(f(null, 'formula_all'), true); assert.equal(f(null, 'chapter_analytics'), true);
  assert.equal(f(null, 'weak_chapter_drills'), false); assert.equal(f('basic', 'weak_chapter_drills'), true);
  assert.equal(f('basic', 'full_analytics'), true); assert.equal(f('basic', 'pyq_jee_advanced'), true, 'v8.3: Advanced section on Plus too');
  assert.equal(f('basic', 'concept_notes'), false); assert.equal(f('pro', 'concept_notes'), true);
  assert.equal(f('pro', 'mock_review_report'), true); assert.equal(f('pro', 'replan_after_mock'), true);
  assert.equal(f('basic', 'college_list'), false); assert.equal(f('pro', 'college_list'), true, 'v8.3: college list is part of Pro');
  assert.equal(f('max', 'college_list'), true); assert.equal(config.features.parent_weekly_report, undefined, 'parent report removed');
  assert.equal(config.features.pyq_jee_advanced, 'basic', 'edge gate MIN_PLAN = basic (v8.3)');
  assert.equal(config.features.concept_notes, 'pro', 'concepts.json is gated at pro by the edge gate');
});

test('other-class add-on: needs a paid Plus/Pro plan, not a trial; not for Dropper', async () => {
  const { billing } = setup({ users: { f: {}, t: { plan: { ...paid('pro', 'trial', 5, 0), term: 'trial' } }, d: { plan: { ...paid('pro', 'monthly', 20, 24900), cls: 'drop' } } } });
  await assert.rejects(billing.createOrder('f', 'otherclass', 'monthly'), (e) => e.status === 409 && /needs an active Plus/.test(e.message));
  await assert.rejects(billing.createOrder('t', 'otherclass', 'monthly'), (e) => e.status === 409);
  await assert.rejects(billing.createOrder('d', 'otherclass', 'monthly'), (e) => e.status === 409 && /Class 11 and 12/.test(e.message));
  await assert.rejects(billing.createOrder('f', 'otherclass', 'yearly'), (e) => e.status === 400);
});

test('other-class add-on: buy, opens the other class, extend, refund', async () => {
  const { db, rzp, clock, billing } = setup({ users: { u: { plan: { ...paid('basic', 'exam_pass', 150, 69900), cls: '12' }, cls: { cls: '12', changes: 0 } } } });
  const open = () => P.classAccess(config, db._get(['users', 'u', 'plan']), db._get(['users', 'u', 'addons']) || {}, '12', clock.t);
  assert.deepEqual(open(), ['12']);

  const o = await billing.createOrder('u', 'otherclass', 'exam_pass');
  assert.equal(o.amount, 29900);
  assert.equal(db._get(['orders', o.orderId, 'addon']), true);
  const r = await billing.fulfill(o.orderId, pay(rzp, 'pay_p1', o.orderId, 29900));
  assert.equal(r.result, 'activated');
  const rec = db._get(['users', 'u', 'addons', 'otherclass']);
  assert.equal(rec.expiresAt, Date.parse(config.examPassEndsAt)); assert.equal(rec.amountPaid, 29900);
  assert.equal(db._get(['users', 'u', 'plan', 'plan']), 'basic', 'the plan itself is untouched');
  assert.deepEqual(open(), ['11', '12'], 'Class 11 opened');

  await assert.rejects(billing.createOrder('u', 'otherclass', 'exam_pass'), (e) => e.status === 409 && /already lasts/.test(e.message));
  const o2 = await billing.createOrder('u', 'otherclass', 'exam_pass_next');
  await billing.fulfill(o2.orderId, pay(rzp, 'pay_p2', o2.orderId, 49900));
  assert.equal(db._get(['users', 'u', 'addons', 'otherclass', 'expiresAt']), Date.parse(config.examPassNextEndsAt));

  await billing.handleWebhook({ event: 'refund.processed', payload: { refund: { entity: { id: 'rf1', payment_id: 'pay_p2' } } } });
  assert.equal(db._get(['users', 'u', 'addons', 'otherclass', 'expiresAt']), 0);
  assert.equal(db._get(['users', 'u', 'plan', 'plan']), 'basic', 'refunding the add-on keeps the plan');
});

test('other-class add-on: monthly periods stack; Razorpay link names the add-on', async () => {
  const { db, rzp, billing } = setup({ users: { u: { plan: paid('pro', 'monthly', 25, 19900) } } });
  for (const id of ['a', 'b']) {
    const o = await billing.createOrder('u', 'otherclass', 'monthly');
    await billing.fulfill(o.orderId, pay(rzp, 'pay_' + id, o.orderId, 4900));
  }
  assert.equal(db._get(['users', 'u', 'addons', 'otherclass', 'expiresAt']), T0 + 60 * DAY);
  const link = await billing.createParentLink('u', 'otherclass', 'monthly', null);
  assert.equal(link.amount, 4900);
  const ord = db._get(['orders', Object.keys(db._get(['orders'])).filter((k) => k.startsWith('plink_')).pop()]);
  assert.equal(ord.planId, 'otherclass'); assert.equal(ord.addon, true); assert.equal(ord.kind, 'link');
});
