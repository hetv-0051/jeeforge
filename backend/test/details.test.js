'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const config = require('../plans.config.json');
const { createDetails, validate } = require('../lib/details');
const { createApp } = require('../app');
const { FakeDb, FakeRazorpay, FakeAuth, GOOD_DETAILS } = require('./fakes');

const T = Date.parse('2026-11-20T12:00:00+05:30');
const quiet = { log() {}, error() {} };

test('details: valid form saves; +91 / leading 0 stripped from mobiles', async () => {
  const db = new FakeDb(); const d = createDetails({ db, now: () => T });
  const r = await d.save('s', { ...GOOD_DETAILS, mobile: '+91 98765 43210', parentMobile: '09123456780' });
  assert.equal(r.success, true);
  assert.equal(db._get(['users', 's', 'details', 'mobile']), '9876543210');
  assert.equal(db._get(['users', 's', 'details', 'parentMobile']), '9123456780');
  assert.equal(db._get(['users', 's', 'details', 'confirm']), null, 'confirm flag not stored');
  assert.equal(await d.isComplete('s'), true);
});

test('details: bad fields are reported per field; extra keys dropped', async () => {
  const r = validate({ ...GOOD_DETAILS, mobile: '12345', state: 'Narnia', targetYear: 2020, gender: 'x', confirm: false, isAdmin: true }, T);
  assert.deepEqual(Object.keys(r.errors).sort(), ['gender', 'mobile', 'state', 'targetYear']);
  const ok = validate({ ...GOOD_DETAILS, isAdmin: true, plan: 'max' }, T);
  assert.equal(ok.value.isAdmin, undefined); assert.equal(ok.value.plan, undefined);
});

test('details: optional fields may be empty; bad optional email is rejected', () => {
  assert.ok(validate({ ...GOOD_DETAILS, school: '', coaching: '', parentEmail: '', category: '' }, T).value);
  assert.ok(validate({ ...GOOD_DETAILS, parentEmail: 'nope' }, T).errors.parentEmail);
  assert.ok(validate({ ...GOOD_DETAILS, state: 'Outside India', pincode: '' }, T).value, 'no PIN outside India');
});

test('v8.2.3: only name + state are required; parent name + mobile only for "Ask a parent to pay"', async () => {
  assert.ok(validate({ fullName: 'Riya Sharma', state: 'Gujarat' }, T).value, 'name + state is enough');
  assert.deepEqual(Object.keys(validate({}, T).errors).sort(), ['fullName', 'state']);
  assert.deepEqual(Object.keys(validate({ fullName: 'Riya Sharma', state: 'Gujarat', needParent: true }, T).errors).sort(), ['parentMobile', 'parentName']);
  const db = new FakeDb(); const d = createDetails({ db, now: () => T });
  assert.equal((await d.save('m', { fullName: 'Riya Sharma', state: 'Gujarat' })).success, true);
  assert.equal(await d.isComplete('m'), true);
  assert.equal(await d.parentReady('m'), false);
  assert.equal(db._get(['users', 'm', 'details', 'needParent']), null, 'flag not stored');
});

test('HTTP: checkout and parent pay-link need details first (428); parent gets SMS', async () => {
  const db = new FakeDb(); const rzp = new FakeRazorpay(); const auth = new FakeAuth();
  let lastLink = null; const orig = rzp.paymentLink.create; rzp.paymentLink.create = async (o) => { lastLink = o; return orig(o); };
  const app = createApp({ db, auth, rzp, config, env: { RAZORPAY_KEY_ID: 'k', RAZORPAY_KEY_SECRET: 's' }, now: () => T, log: quiet });
  const srv = app.listen(0); const base = `http://127.0.0.1:${srv.address().port}`;
  const H = { 'Content-Type': 'application/json', Authorization: 'Bearer tok_s1' };
  const post = (p, b) => fetch(base + p, { method: 'POST', headers: H, body: JSON.stringify(b || {}) });
  try {
    const blocked = await post('/create-order', { planId: 'pro', term: 'monthly' });
    assert.equal(blocked.status, 428);
    assert.equal((await blocked.json()).code, 'details_required');
    assert.equal((await post('/parent-link', { planId: 'pro', term: 'monthly' })).status, 428);
    assert.equal((await post('/profile/details', { fullName: 'Riya Sharma', state: 'Rajasthan' })).status, 200);
    assert.equal((await post('/create-order', { planId: 'pro', term: 'monthly' })).status, 200, 'name + state is enough to pay');
    const np = await post('/parent-link', { planId: 'pro', term: 'monthly' });
    assert.equal(np.status, 428); assert.equal((await np.json()).code, 'parent_required');
    const bad = await post('/profile/details', { ...GOOD_DETAILS, mobile: '1' });
    assert.equal(bad.status, 400); assert.ok((await bad.json()).fields.mobile);
    assert.equal((await post('/profile/details', GOOD_DETAILS)).status, 200);
    const got = await (await fetch(base + '/profile/details', { headers: H })).json();
    assert.equal(got.complete, true); assert.equal(got.details.city, 'Kota');
    assert.equal((await post('/create-order', { planId: 'pro', term: 'monthly' })).status, 200);
    assert.equal((await post('/parent-link', { planId: 'pro', term: 'monthly' })).status, 200);
    assert.equal(lastLink.customer.contact, '+919123456780');
    assert.equal(lastLink.notify.sms, true);
  } finally { srv.close(); }
});
