'use strict';
/* v8.1 security pass: webhook replay window + event-id dedupe, malformed bodies, body size limit, every protected
   route refuses missing/forged tokens, error responses never leak internals, helmet headers, CORS origin lock,
   /log scrubbing of tokens/emails/numbers. */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const config = require('../plans.config.json');
const { createApp, scrubLog } = require('../app');
const { FakeDb, FakeRazorpay, FakeAuth } = require('./fakes');

const T = Date.parse('2026-12-02T12:00:00+05:30');
const quiet = { log() {}, error() {}, info() {} };
async function server(env = {}, db = new FakeDb()) {
  const logs = [];
  const app = createApp({ db, auth: new FakeAuth(), rzp: new FakeRazorpay(), config, env: { RAZORPAY_WEBHOOK_SECRET: 'whsec', ALLOWED_ORIGINS: 'https://jeeforge.netlify.app', ...env }, now: () => T, log: { log() {}, info() {}, error: (...a) => logs.push(a.join(' ')) } });
  const srv = app.listen(0); return { base: 'http://127.0.0.1:' + srv.address().port, close: () => srv.close(), db, logs };
}

test('razorpay webhook: old signed events ignored, same event id processed once, bad JSON 400', async () => {
  const s = await server();
  try {
    const send = (obj, id) => { const body = typeof obj === 'string' ? obj : JSON.stringify(obj); return fetch(s.base + '/razorpay-webhook', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json', 'x-razorpay-signature': crypto.createHmac('sha256', 'whsec').update(body).digest('hex') }, id ? { 'x-razorpay-event-id': id } : {}), body }); };
    const old = await (await send({ event: 'payment.captured', created_at: T / 1000 - 4 * 86400, payload: {} }, 'evt_old')).json();
    assert.equal(old.result, 'too_old');
    const ev = { event: 'payment.captured', created_at: T / 1000 - 60, payload: { payment: { entity: { id: 'pay_x', order_id: 'order_unknown' } } } };
    assert.equal((await (await send(ev, 'evt_1')).json()).result, 'ignored');
    assert.equal((await (await send(ev, 'evt_1')).json()).result, 'duplicate', 'a replayed event id is not processed again');
    assert.equal((await send('{not json', 'evt_2')).status, 400);
    assert.equal((await fetch(s.base + '/razorpay-webhook', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, 400, 'no signature');
  } finally { s.close(); }
});

test('every signed-in route refuses no token and a forged token; errors never leak internals', async () => {
  const s = await server();
  const routes = [['POST', '/quote'], ['POST', '/create-order'], ['POST', '/verify-payment'], ['POST', '/play/verify'], ['POST', '/trial'], ['POST', '/parent-link'],
    ['GET', '/profile/details'], ['POST', '/profile/details'], ['GET', '/parent-report/status'], ['POST', '/parent-report/link'], ['POST', '/parent-report/revoke'],
    ['GET', '/admin/users'], ['GET', '/admin/users.csv'], ['GET', '/admin/summary'], ['POST', '/admin/grant-plan'], ['GET', '/admin/dashboard'], ['GET', '/admin/reports'],
    ['POST', '/admin/reports/resolve'], ['GET', '/admin/search'], ['GET', '/admin/log'], ['POST', '/delete-account'], ['GET', '/consent/status'], ['POST', '/profile/dob'],
    ['POST', '/consent/request'], ['GET', '/profile/class'], ['POST', '/profile/class'], ['GET', '/reminder'], ['POST', '/reminder'], ['POST', '/reminder/off'], ['POST', '/reminder/active'], ['GET', '/usage/today'],
    ['POST', '/usage/question'], ['POST', '/usage/mock'], ['POST', '/ai/chat'], ['POST', '/ai/pyq-solution'], ['POST', '/auth/app-code']];
  try {
    for (const [m, p] of routes) {
      const r1 = await fetch(s.base + p, { method: m, headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.1.' + p.length + '.1' }, body: m === 'POST' ? '{}' : undefined });
      assert.equal(r1.status, 401, m + ' ' + p + ' without token');
      const r2 = await fetch(s.base + p, { method: m, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer forged.jwt.value', 'X-Forwarded-For': '10.2.' + p.length + '.1' }, body: m === 'POST' ? '{}' : undefined });
      assert.equal(r2.status, 401, m + ' ' + p + ' forged token');
      const j = await r2.json(); assert.ok(!/stack|Error:|at \w+ \(/.test(JSON.stringify(j)), 'no internals in ' + p);
    }
  } finally { s.close(); }
});

test('body limit 32 kB, helmet headers, CORS only for our origin', async () => {
  const s = await server();
  try {
    const big = JSON.stringify({ x: 'a'.repeat(40000) });
    assert.equal((await fetch(s.base + '/log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: big })).status, 413);
    assert.equal((await fetch(s.base + '/log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad' })).status, 400);
    assert.equal(s.logs.length, 0, 'client mistakes are not logged as server errors');
    const r = await fetch(s.base + '/health');
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff'); assert.ok(r.headers.get('strict-transport-security')); assert.equal(r.headers.get('x-powered-by'), null);
    const ok = await fetch(s.base + '/plans', { headers: { Origin: 'https://jeeforge.netlify.app' } });
    assert.equal(ok.headers.get('access-control-allow-origin'), 'https://jeeforge.netlify.app');
    const evil = await fetch(s.base + '/plans', { headers: { Origin: 'https://evil.example' } });
    assert.equal(evil.headers.get('access-control-allow-origin'), null, 'other sites cannot read API responses');
  } finally { s.close(); }
});

test('/log scrubs tokens, emails, phone numbers, long ids; general limiter answers 429', async () => {
  const dirty = 'auth failed eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.sig for riya@gmail.com +91 98765 43210 ?token=abc id ' + 'A'.repeat(40);
  const clean = scrubLog(dirty);
  assert.ok(!/eyJ|riya@|98765|abc|AAAAAAAAAA/.test(clean), clean);
  const s = await server();
  try {
    let last = 0;
    // v8.2.3: 300 a minute per client IP (many students share one IP); Netlify's own client-IP header is used when present.
    for (let i = 0; i < 305; i++) last = (await fetch(s.base + '/plans', { headers: { 'X-Forwarded-For': '10.9.9.9' } })).status;
    assert.equal(last, 429);
    assert.equal((await fetch(s.base + '/plans', { headers: { 'X-Forwarded-For': '10.9.9.10' } })).status, 200, 'other users unaffected');
    let lastNf = 0;
    for (let i = 0; i < 305; i++) lastNf = (await fetch(s.base + '/plans', { headers: { 'x-nf-client-connection-ip': '10.7.7.7', 'X-Forwarded-For': '10.8.' + (i % 250) + '.1' } })).status;
    assert.equal(lastNf, 429, 'a made-up X-Forwarded-For does not get around the Netlify client IP');
  } finally { s.close(); }
});
