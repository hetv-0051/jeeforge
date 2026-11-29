'use strict';
/* v7.9 daily study reminder: save token + time, move/turn off, the 15-minute job, dead tokens, HTTP routes. */
const test = require('node:test');
const assert = require('node:assert/strict');
const config = require('../plans.config.json');
const { createReminders, istSlot, fcmSender } = require('../lib/remind');
const { createApp } = require('../app');
const { FakeDb, FakeRazorpay, FakeAuth } = require('./fakes');

const TOK = 'fcm_token_' + 'x'.repeat(40);
const at = (ist) => Date.parse(ist + '+05:30');

test('istSlot rounds down to 15 minutes in IST', () => {
  assert.equal(istSlot(at('2026-12-01T19:44:59')), '19:30');
  assert.equal(istSlot(at('2026-12-01T00:00:00')), '00:00');
});

test('set / move / off keep the slot index in step', async () => {
  const db = new FakeDb(); const r = createReminders({ db, now: () => at('2026-12-01T10:00:00') });
  assert.equal((await r.set('u', { time: '19:10', token: TOK })).status, 400, 'only 15-minute steps');
  assert.equal((await r.set('u', { time: '19:30', token: 'bad' })).status, 400);
  await r.set('u', { time: '19:30', token: TOK });
  assert.equal(db._get(['reminders', '1930', 'u']), true);
  assert.deepEqual(await r.status('u'), { on: true, time: '19:30', devices: 1 });
  await r.set('u', { time: '07:00', token: TOK });
  assert.equal(db._get(['reminders', '1930', 'u']), null); assert.equal(db._get(['reminders', '0700', 'u']), true);
  assert.equal((await r.status('u')).devices, 1, 'same device is stored once');
  await r.off('u');
  assert.equal(db._get(['reminders', '0700', 'u']), null); assert.equal((await r.status('u')).on, false);
});

test('job: sends at the slot, skips students who practised, once a day, drops dead tokens', async () => {
  const db = new FakeDb(); let t = at('2026-12-01T10:00:00');
  const sent = [];
  const send = async (tokens, msg) => { sent.push({ tokens, msg }); return { failed: tokens.filter((x) => x.startsWith('dead')) }; };
  const r = createReminders({ db, now: () => t, send, siteUrl: 'https://jeeforge.netlify.app/' });
  await r.set('a', { time: '19:30', token: TOK });
  await r.set('a', { time: '19:30', token: 'dead_' + 'y'.repeat(30) });
  await r.set('b', { time: '19:30', token: TOK + 'b', app: true });   // from the Play app
  await r.set('c', { time: '08:00', token: TOK + 'c' });
  await r.active('b');                                   // b practised today
  t = at('2026-12-01T19:31:00');
  const out = await r.run();
  assert.deepEqual([out.slot, out.sent, out.skipped, out.removed], ['19:30', 1, 1, 1]);
  assert.equal(sent.length, 1); assert.equal(sent[0].tokens.length, 2);
  assert.equal(sent[0].msg.link, 'https://jeeforge.netlify.app/?from=reminder', 'website link');
  assert.match(sent[0].msg.body, /Today's 10/);
  assert.equal(Object.keys(db._get(['users', 'a', 'reminder', 'tokens'])).length, 1, 'dead token removed');
  assert.equal((await r.run()).sent, 0, 'not twice the same day');
  t = at('2026-12-02T19:40:00');
  sent.length = 0;
  assert.equal((await r.run()).sent, 2, 'next day: a and b (b has not practised on the 2nd)');
  const appMsg = sent.find((x) => x.tokens.includes(TOK + 'b'));
  assert.equal(appMsg.msg.link, 'https://jeeforge.netlify.app/?src=twa&from=reminder', 'Play app link keeps store mode');
});

test('job without FCM configured does nothing', async () => {
  const r = createReminders({ db: new FakeDb(), now: () => Date.now() });
  assert.equal((await r.run()).sent, 0);
});

test('fcmSender maps dead-token errors only', async () => {
  const messaging = { sendEachForMulticast: async (m) => ({ successCount: 1, responses: [{ success: true }, { success: false, error: { code: 'messaging/registration-token-not-registered' } }, { success: false, error: { code: 'messaging/internal-error' } }], m }) };
  const r = await fcmSender(messaging)(['t1', 't2', 't3'], { title: 'a', body: 'b', link: 'https://x/' });
  assert.deepEqual(r.failed, ['t2']);
});

test('HTTP: /reminder routes need sign-in and validate input', async () => {
  const db = new FakeDb(); const T = at('2026-12-01T10:00:00');
  const app = createApp({ db, auth: new FakeAuth(), rzp: new FakeRazorpay(), config, now: () => T, log: { log() {}, error() {} }, env: {} });
  const srv = app.listen(0); const base = `http://127.0.0.1:${srv.address().port}`;
  const H = { 'Content-Type': 'application/json', Authorization: 'Bearer tok_u5' };
  try {
    assert.equal((await fetch(base + '/reminder', { method: 'POST' })).status, 401);
    assert.equal((await fetch(base + '/reminder', { method: 'POST', headers: H, body: JSON.stringify({ time: '25:00', token: TOK }) })).status, 400);
    const ok = await (await fetch(base + '/reminder', { method: 'POST', headers: H, body: JSON.stringify({ time: '18:45', token: TOK }) })).json();
    assert.deepEqual(ok, { on: true, time: '18:45' });
    assert.equal((await (await fetch(base + '/reminder', { headers: H })).json()).time, '18:45');
    await fetch(base + '/reminder/active', { method: 'POST', headers: H });
    assert.equal(db._get(['users', 'u5', 'reminder', 'lastActiveDay']), '2026-12-01');
    assert.equal((await (await fetch(base + '/reminder/off', { method: 'POST', headers: H })).json()).on, false);
  } finally { srv.close(); }
});
