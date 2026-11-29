'use strict';
/* v8.1 WhatsApp weekly parent report: parent opt-in (token), encrypted storage, weekly send rules (add-on, under-18
   consent, 6-day gap, link turned off), template payload, STOP via signed webhook, routes off without keys. */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const config = require('../plans.config.json');
const { createWhatsApp, normPhone } = require('../lib/whatsapp');
const { createParentReport } = require('../lib/parentreport');
const { createApp } = require('../app');
const { FakeDb, FakeRazorpay, FakeAuth } = require('./fakes');

const T0 = Date.parse('2026-12-06T19:00:00+05:30'); const DAY = 86400000;
const ENV = { WA_TOKEN: 'wa-token', WA_PHONE_ID: '12345', WA_TEMPLATE: 'jf_weekly_report', WA_APP_SECRET: 'app-secret', WA_VERIFY_TOKEN: 'verify-me', WA_LINK_KEY: 'k'.repeat(40) };
const quiet = { log() {}, error() {} };
function setup(extra = {}) {
  let t = T0; const db = new FakeDb(); const sent = [];
  const fetchImpl = async (url, opt) => { sent.push({ url, body: JSON.parse(opt.body), auth: opt.headers.Authorization }); return { ok: true, status: 200, json: async () => ({}) }; };
  db._set(['users', 'u1', 'plan'], { plan: 'basic', term: 'exam_pass', planActivatedAt: T0 - DAY, planExpiresAt: T0 + 90 * DAY });
  db._set(['users', 'u1', 'addons'], { parent: { term: 'exam_pass', activatedAt: T0 - DAY, expiresAt: T0 + 90 * DAY } });
  db._set(['users', 'u1', 'age'], { dob: '2000-01-01', minor: false });
  db._set(['users', 'u1', 'profile'], { name: 'Riya Sharma' });
  db._set(['users', 'u1', 'progress'], { data: { jf_activity: JSON.stringify({ [new Date(T0 + 330 * 60000).toISOString().slice(0, 10)]: { q: 40, c: 30, ms: 600000 } }) } });
  const pr = createParentReport({ db, config, now: () => t, publicSiteUrl: 'https://jf.test' });
  const wa = createWhatsApp({ db, config, now: () => t, env: { ...ENV, ...extra }, fetchImpl, publicSiteUrl: 'https://jf.test', log: quiet });
  return { db, wa, pr, sent, setT: (x) => { t = x; } };
}
const tokenOf = (link) => /#t=([0-9a-f]{48})/.exec(link)[1];

test('phone numbers: Indian mobiles only', () => {
  assert.equal(normPhone('98765 43210'), '919876543210'); assert.equal(normPhone('+91-98765-43210'), '919876543210'); assert.equal(normPhone('09876543210'), '919876543210');
  assert.equal(normPhone('12345'), null); assert.equal(normPhone('5876543210'), null);
});

test('opt-in: only by the parent link, needs agreement and a valid number; stored encrypted', async () => {
  const { db, wa, pr } = setup(); const tok = tokenOf((await pr.createLink('u1')).link);
  assert.equal((await wa.optIn('0'.repeat(48), '9876543210', true)).status, 404);
  assert.equal((await wa.optIn(tok, '9876543210', false)).status, 400);
  assert.equal((await wa.optIn(tok, '12345', true)).status, 400);
  assert.deepEqual(await wa.optIn(tok, '98765 43210', true), { optedIn: true });
  const o = db._get(['users', 'u1', 'parent', 'waOptIn']);
  const dump = JSON.stringify(db.data);
  assert.ok(!dump.includes('9876543210') && !dump.includes(tok), 'neither the number nor the link token is stored in clear');
  assert.equal(db._get(['wa_numbers', o.phoneHash]).uid, 'u1');
  assert.deepEqual(await wa.status(tok), { enabled: true, optedIn: true, sendsAt: 'Sunday 7 pm' });
});

test('weekly: sends the template once (name, questions, accuracy, link), not again within 6 days', async () => {
  const { wa, pr, sent, setT } = setup(); const tok = tokenOf((await pr.createLink('u1')).link); await wa.optIn(tok, '9876543210', true);
  assert.deepEqual(await wa.weekly(), { sent: 1, skipped: 0, failed: 0, removed: 0 });
  assert.equal(sent[0].url, 'https://graph.facebook.com/v21.0/12345/messages'); assert.equal(sent[0].auth, 'Bearer wa-token');
  const b = sent[0].body;
  assert.equal(b.to, '919876543210'); assert.equal(b.type, 'template'); assert.equal(b.template.name, 'jf_weekly_report');
  assert.deepEqual(b.template.components[0].parameters.map((p) => p.text), ['Riya', '40', '75%', 'https://jf.test/parent.html#t=' + tok]);
  assert.equal((await wa.weekly()).skipped, 1, 'same week: not sent again');
  setT(T0 + 7 * DAY); assert.equal((await wa.weekly()).sent, 1, 'next Sunday: sent');
});

test('weekly: under 18 only with parent consent; add-on ended pauses; link turned off removes opt-in', async () => {
  const { db, wa, pr, sent } = setup(); const tok = tokenOf((await pr.createLink('u1')).link); await wa.optIn(tok, '9876543210', true);
  db._set(['users', 'u1', 'age'], { dob: '2011-01-01', minor: true });
  assert.equal((await wa.weekly()).skipped, 1); assert.equal(sent.length, 0);
  db._set(['consents', 'u1'], { status: 'granted' });
  assert.equal((await wa.weekly()).sent, 1);
  db._set(['users', 'u1', 'parent', 'waOptIn', 'lastSentAt'], 0); db._set(['users', 'u1', 'addons'], null);
  assert.equal((await wa.weekly()).skipped, 1, 'no add-on: paused');
  db._set(['users', 'u1', 'addons'], { parent: { term: 'exam_pass', activatedAt: T0 - DAY, expiresAt: T0 + 90 * DAY } });
  await pr.revoke('u1');
  assert.equal((await wa.weekly()).removed, 1, 'student turned the link off: opt-in removed');
  assert.equal(db._get(['users', 'u1', 'parent', 'waOptIn']), null);
});

test('STOP: signed webhook removes the opt-in; bad signature refused; verification handshake', async () => {
  const db = new FakeDb(); const sent = [];
  const fetchImpl = async () => { sent.push(1); return { ok: true, status: 200, json: async () => ({}) }; };
  db._set(['users', 'u1', 'plan'], { plan: 'basic', planActivatedAt: T0 - DAY, planExpiresAt: T0 + 90 * DAY });
  db._set(['users', 'u1', 'addons'], { parent: { activatedAt: T0 - DAY, expiresAt: T0 + 90 * DAY } });
  const app = createApp({ db, auth: new FakeAuth(), rzp: new FakeRazorpay(), config, env: { ...ENV, PUBLIC_SITE_URL: 'https://jf.test' }, now: () => T0, log: quiet, fetchImpl });
  const srv = app.listen(0); const base = 'http://127.0.0.1:' + srv.address().port;
  try {
    const pr = createParentReport({ db, config, now: () => T0, publicSiteUrl: 'https://jf.test' }); const tok = tokenOf((await pr.createLink('u1')).link);
    const post = (p, b, h) => fetch(base + p, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, h || {}), body: typeof b === 'string' ? b : JSON.stringify(b) });
    assert.equal((await post('/parent-report/wa-optin', { token: tok, phone: '9876543210', agree: true })).status, 200);
    const v = await fetch(base + '/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=4242');
    assert.equal(v.status, 200); assert.equal(await v.text(), '4242');
    assert.equal((await fetch(base + '/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=1')).status, 403);
    const msg = JSON.stringify({ entry: [{ changes: [{ value: { messages: [{ from: '919876543210', type: 'text', text: { body: 'STOP' } }] } }] }] });
    assert.equal((await post('/whatsapp/webhook', msg, { 'X-Hub-Signature-256': 'sha256=' + '0'.repeat(64) })).status, 403);
    const sig = 'sha256=' + crypto.createHmac('sha256', 'app-secret').update(msg).digest('hex');
    const r = await post('/whatsapp/webhook', msg, { 'X-Hub-Signature-256': sig });
    assert.equal(r.status, 200); assert.equal((await r.json()).stopped, 1);
    assert.equal(db._get(['users', 'u1', 'parent', 'waOptIn']), null);
  } finally { srv.close(); }
});

test('off without keys: status says disabled, opt-in 503, weekly does nothing, webhook 403', async () => {
  const db = new FakeDb();
  const wa = createWhatsApp({ db, config, env: {}, log: quiet });
  assert.equal(wa.enabled, false); assert.deepEqual(await wa.status('x'), { enabled: false });
  assert.equal((await wa.optIn('a'.repeat(48), '9876543210', true)).status, 503);
  assert.deepEqual(await wa.weekly(), { enabled: false });
  assert.equal(wa.verify({ 'hub.mode': 'subscribe', 'hub.verify_token': '' }).status, 403);
  assert.equal(wa.signatureOk(Buffer.from('{}'), 'sha256=x'), false);
});
