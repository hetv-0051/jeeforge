'use strict';
/* v8.3 class access + class prices: Class 11 < Class 12 < Dropper; other-class add-on; student class record. */
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../lib/plans');
const { createStudentClass } = require('../lib/studentclass');
const { FakeDb } = require('./fakes');
const config = require('../plans.config.json');
const T = Date.parse('2026-12-02T12:00:00+05:30');
const DAY = 86400000;
const plan = (o) => ({ plan: 'basic', term: 'monthly', planActivatedAt: T - DAY, planExpiresAt: T + 29 * DAY, amountPaid: 9900, ...o });

test('prices: Class 11 < Class 12 < Dropper for every plan and term', () => {
  for (const pid of ['basic', 'pro']) for (const term of ['monthly', 'exam_pass', 'exam_pass_next']) {
    const a = P.listPrice(config, pid, term, '11'), b = P.listPrice(config, pid, term, '12'), c = P.listPrice(config, pid, term, 'drop');
    assert.ok(a < b && b < c, `${pid} ${term}: ${a} < ${b} < ${c}`);
  }
  assert.equal(P.listPrice(config, 'basic', 'monthly'), config.plans.basic.prices.monthly, 'no class → Class 12 prices (old callers)');
});

test('quote uses the class price; new purchases record the class', () => {
  const q = P.quote(config, null, 'pro', 'monthly', T, '11');
  assert.equal(q.ok, true); assert.equal(q.amount, config.plans.pro.classPrices['11'].monthly); assert.equal(q.cls, '11');
  const d = P.planAfterPayment(config, null, { planId: 'pro', term: 'monthly', listAmount: q.amount, cls: '11' }, 'pay1', 'o1', T);
  assert.equal(d.record.cls, '11');
});

test('same plan, other class: 11/12 → Dropper is an upgrade with credit; Dropper → one class is refused', () => {
  const up = P.quote(config, plan({ cls: '11', amountPaid: 7900 }), 'basic', 'monthly', T, 'drop');
  assert.equal(up.kind, 'upgrade'); assert.ok(up.credit > 0 && up.amount < up.listAmount);
  const down = P.quote(config, plan({ cls: 'drop' }), 'basic', 'monthly', T, '12');
  assert.equal(down.ok, false); assert.equal(down.status, 409);
  const ext = P.quote(config, plan({ cls: '12' }), 'basic', 'monthly', T, '12');
  assert.equal(ext.kind, 'extend');
  const d = P.planAfterPayment(config, plan({ cls: '11' }), { planId: 'basic', term: 'monthly', listAmount: 14900, cls: 'drop' }, 'p', 'o', T);
  assert.equal(d.record.cls, 'drop'); assert.equal(d.record.planExpiresAt, T + 30 * DAY, 'new class starts now');
});

test('class access: own class on Free; Dropper = both; plan class; other-class add-on', () => {
  assert.deepEqual(P.classAccess(config, null, {}, '11', T), ['11']);
  assert.deepEqual(P.classAccess(config, null, {}, '12', T), ['12']);
  assert.deepEqual(P.classAccess(config, null, {}, 'drop', T), ['11', '12']);
  assert.deepEqual(P.classAccess(config, plan({ cls: '11' }), {}, '11', T), ['11'], 'old plan / 11th plan: own class only');
  assert.deepEqual(P.classAccess(config, plan({}), {}, '11', T), ['11'], 'record without cls = the student\'s class');
  assert.deepEqual(P.classAccess(config, plan({ cls: 'drop' }), {}, '11', T), ['11', '12']);
  const add = { otherclass: { expiresAt: T + 10 * DAY } };
  assert.deepEqual(P.classAccess(config, plan({ cls: '11' }), add, '11', T), ['11', '12'], 'add-on opens the other class');
  assert.deepEqual(P.classAccess(config, null, add, '11', T), ['11'], 'add-on needs an active plan');
  assert.deepEqual(P.classAccess(config, plan({ cls: '12', planExpiresAt: T - 1 }), add, '12', T), ['12'], 'expired plan');
});

test('other-class add-on: needs Plus/Pro, refused for Dropper, priced 49 / 299', () => {
  assert.equal(P.addonPrice(config, 'otherclass', 'monthly'), 4900);
  assert.equal(P.addonPrice(config, 'otherclass', 'exam_pass'), 29900);
  assert.equal(P.quoteAddon(config, null, null, 'otherclass', 'monthly', T, '11').status, 409);
  assert.equal(P.quoteAddon(config, plan({ cls: '11' }), null, 'otherclass', 'monthly', T, '11').ok, true);
  assert.equal(P.quoteAddon(config, plan({ cls: 'drop' }), null, 'otherclass', 'monthly', T, 'drop').status, 409);
});

test('student class record: first choice, 11 → 12 always, one other change, then support', async () => {
  const db = new FakeDb(); const sc = createStudentClass({ db, config, now: () => T });
  assert.equal((await sc.set('u', 'x')).status, 400);
  assert.deepEqual((await sc.set('u', '11')).access, ['11']);
  assert.equal((await sc.set('u', '12')).cls, '12', '11 → 12 next school year');
  const r = await sc.set('u', 'drop'); assert.equal(r.success, true); assert.equal(r.changes, 1);
  assert.equal((await sc.set('u', '11')).status, 409, 'second correction refused');
  assert.deepEqual((await sc.status('u')).access, ['11', '12']);
});
