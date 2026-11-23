'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const config = require('../plans.config.json');
const { createParentReport, buildReport } = require('../lib/parentreport');
const { createApp } = require('../app');
const { FakeDb, FakeRazorpay, FakeAuth, GOOD_DETAILS_SAVED } = require('./fakes');

const T = Date.parse('2026-11-20T12:00:00+05:30');
const quiet = { log() {}, error() {} };
const maxPlan = { plan: 'max', term: 'monthly', planActivatedAt: T - 1, planExpiresAt: T + 86400000 };
const proPlan = { ...maxPlan, plan: 'pro' };
const progress = {
  v: 1, updatedAt: T, data: {
    jf_activity: JSON.stringify({
      '2026-11-20': { q: 40, c: 30, ms: 1800000, physics: { q: 20, c: 14 }, chemistry: { q: 20, c: 16 } },
      '2026-11-18': { q: 10, c: 5, ms: 600000 },
      '2026-11-01': { q: 99, c: 99, ms: 1 }                       // outside the week
    }),
    jf_stats: JSON.stringify({ correct: 300, total: 500 }),
    jf_streak: JSON.stringify({ count: 4, lastDate: 'Fri Nov 20 2026' }),
    jf_mock_history: JSON.stringify([{ examLabel: 'JEE Main', score: 120, maxScore: 300, correct: 40, incorrect: 20, unattempted: 15, date: 'x' }]),
    jf_chapter_time: JSON.stringify({ 'physics|Rotational Motion': { n: 20, c: 6, ms: 1 }, 'chemistry|Mole Concept': { n: 10, c: 9, ms: 1 }, 'physics|Optics': { n: 3, c: 0, ms: 1 } }),
    jf_mistake_reasons: JSON.stringify({ silly: 7, concept: 3, time: 2, unknown: 1 })
  }
};

test('report: last 7 IST days only; accuracy, weak chapters (min 8 attempts), reasons', () => {
  const r = buildReport(progress.data, GOOD_DETAILS_SAVED, 'ignored', T);
  assert.equal(r.studentFirstName, 'Riya');
  assert.equal(r.week.questions, 50); assert.equal(r.week.activeDays, 2); assert.equal(r.week.accuracy, 70);
  assert.equal(r.week.minutes, 40);
  assert.equal(r.week.bySubject.physics.accuracy, 70);
  assert.deepEqual(r.weakChapters.map((c) => c.chapter), ['Rotational Motion']);
  assert.deepEqual(r.strongChapters.map((c) => c.chapter), ['Mole Concept']);
  assert.equal(r.mistakeReasons.silly, 7);
  assert.equal(r.daily.length, 7); assert.equal(r.daily[6].date, '2026-11-20');
});

test('report: garbage synced data does not crash', () => {
  const r = buildReport({ jf_activity: '{bad', jf_stats: 'null', jf_chapter_time: '"str"' }, null, 'Kid Name', T);
  assert.equal(r.week.questions, 0); assert.equal(r.studentFirstName, 'Kid');
});

test('link: Max only; one live link; revoke kills it; raw token never stored', async () => {
  const db = new FakeDb({ users: { a: { plan: maxPlan, progress }, b: { plan: proPlan } } });
  const p = createParentReport({ db, config, now: () => T, publicSiteUrl: 'https://x.app/' });
  assert.equal((await p.createLink('b')).status, 402);
  const { link } = await p.createLink('a');
  assert.match(link, /^https:\/\/x\.app\/parent\.html#t=[0-9a-f]{48}$/);
  const t1 = link.split('#t=')[1];
  assert.equal(JSON.stringify(db.data).includes(t1), false);
  assert.equal((await p.view(t1)).week.questions, 50);
  const t2 = (await p.createLink('a')).link.split('#t=')[1];
  assert.equal((await p.view(t1)).status, 404, 'old link dies when a new one is made');
  assert.equal((await p.view(t2)).overall.questions, 500);
  await p.revoke('a');
  assert.equal((await p.view(t2)).status, 404);
  assert.equal((await p.view('../../x')).status, 404);
});

test('link: stops working when the plan lapses', async () => {
  let now = T;
  const db = new FakeDb({ users: { a: { plan: maxPlan, progress } } });
  const p = createParentReport({ db, config, now: () => now });
  const t = (await p.createLink('a')).link.split('#t=')[1];
  now = T + 2 * 86400000;
  assert.equal((await p.view(t)).status, 402);
});

test('HTTP: parent link create/view; account deletion revokes it', async () => {
  const db = new FakeDb({ users: { a: { plan: maxPlan, progress } } }); const auth = new FakeAuth();
  const app = createApp({ db, auth, rzp: new FakeRazorpay(), config, env: { PUBLIC_SITE_URL: 'https://x.app' }, now: () => T, log: quiet });
  const srv = app.listen(0); const base = `http://127.0.0.1:${srv.address().port}`;
  const H = { 'Content-Type': 'application/json', Authorization: 'Bearer tok_a' };
  try {
    const { link } = await (await fetch(base + '/parent-report/link', { method: 'POST', headers: H })).json();
    const token = link.split('#t=')[1];
    const view = await fetch(base + '/parent-report/view', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) });
    assert.equal(view.status, 200); assert.equal((await view.json()).week.questions, 50);
    await fetch(base + '/delete-account', { method: 'POST', headers: H });
    const gone = await fetch(base + '/parent-report/view', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) });
    assert.equal(gone.status, 404);
  } finally { srv.close(); }
});
