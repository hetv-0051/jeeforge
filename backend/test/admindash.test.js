'use strict';
/* v8.1 admin dashboard routes: admin claim checked on the server for every route (partner/student 403),
   aggregates (DAU, Today's 10, plans, revenue, AI, weak chapters, reminders, reports), report resolve + audit log,
   search, grant/revoke audited. */
const test = require('node:test');
const assert = require('node:assert/strict');
const config = require('../plans.config.json');
const { createApp } = require('../app');
const { FakeDb, FakeRazorpay } = require('./fakes');
const T = Date.parse('2026-12-02T12:00:00+05:30'); const DAY = 86400000;
const today = new Date(T + 330 * 60000).toISOString().slice(0, 10), yday = new Date(T - DAY + 330 * 60000).toISOString().slice(0, 10);
class RoleAuth { async verifyIdToken(t) { const [uid, role] = t.split(':'); return role === 'admin' ? { uid, admin: true } : role === 'partner' ? { uid, role: 'partner' } : { uid }; } async getUserByEmail(e) { if (e === 'a@x.in') return { uid: 's1aaaa' }; throw new Error('no'); } async deleteUser() {} }
const prog = (q, done, ids, chap) => ({ data: { jf_activity: JSON.stringify({ [today]: { q, c: Math.floor(q / 2) }, [yday]: { q: 3, c: 1 } }), jf_daily_set: JSON.stringify({ [today]: { ids, done } }), jf_chapter_time: JSON.stringify(chap) } });
const chap = { 'physics|Optics': { n: 40, c: 10 }, 'chemistry|Equilibrium': { n: 30, c: 27 } };

test('admin dashboard: server-checked claim, aggregates, reports queue + audit, search, grant audited', async () => {
  const db = new FakeDb({
    users: {
      s1aaaa: { profile: { name: 'Riya', email: 'a@x.in', createdAt: T - DAY, lastLoginAt: T }, plan: { plan: 'pro', term: 'exam_pass', planExpiresAt: T + 90 * DAY }, progress: prog(12, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], chap) },
      s2bbbb: { profile: { name: 'Aman', email: 'b@x.in', createdAt: T - 2 * DAY, lastLoginAt: T }, progress: prog(5, [1, 2], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], chap) },
      s3cccc: { profile: { name: 'Zoya', email: 'c@x.in', createdAt: T - 3 * DAY, lastLoginAt: T - 5 * DAY }, progress: prog(0, [], [1], chap) }
    },
    payments: { pay_1: { amount: 69900, at: T - DAY, uid: 's1aaaa' }, pay_2: { amount: 9900, at: T - DAY, uid: 's2bbbb', refunded: true } },
    playPurchases: { h1: { productId: 'pro_pass', status: 'granted' }, h2: { productId: 'plus_month', status: 'revoked' } },
    usage: { s1aaaa: { ai: { [today]: 3, [yday]: 2 } }, s2bbbb: { ai: { [today]: 1 } } },
    reminders: { '0730': { s1aaaa: true, s2bbbb: true }, '1900': { s3cccc: true } },
    question_reports: { r1: { qid: '101', note: 'answer looks wrong', uid: 's2bbbb', at: T - 100 }, r2: { qid: '102', note: 'typo', uid: 's1aaaa', at: T - 50, status: 'fixed' } }
  });
  const app = createApp({ db, auth: new RoleAuth(), rzp: new FakeRazorpay(), config, env: {}, now: () => T, log: { log() {}, error() {}, info() {} } });
  const srv = app.listen(0); const base = 'http://127.0.0.1:' + srv.address().port;
  const get = (p, who) => fetch(base + p, { headers: { Authorization: 'Bearer ' + who } });
  const post = (p, who, b) => fetch(base + p, { method: 'POST', headers: { Authorization: 'Bearer ' + who, 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  try {
    for (const p of ['/admin/dashboard', '/admin/reports', '/admin/search?q=riya', '/admin/log']) {
      assert.equal((await get(p, 'kid')).status, 403, p + ' student'); assert.equal((await get(p, 'p1:partner')).status, 403, p + ' partner');
      assert.equal((await fetch(base + p)).status, 401, p + ' no token');
    }
    assert.equal((await post('/admin/reports/resolve', 'kid', { id: 'r1', status: 'fixed' })).status, 403);
    const d = await (await get('/admin/dashboard', 'me:admin')).json();
    assert.equal(d.totalUsers, 3); assert.equal(d.dau[today], 2); assert.equal(d.dau[yday], 3);
    assert.deepEqual(d.todays10, { started: 2, completed: 1, completionRate: 50 });
    assert.equal(d.byPlan.pro, 1); assert.equal(d.byPlan.free, 2);
    assert.equal(d.revenue.razorpay.amount, 69900); assert.equal(d.revenue.razorpay.refunded, 1); assert.equal(d.revenue.razorpay.refundedAmount, 9900);
    assert.equal(d.revenue.play.granted, 1); assert.equal(d.revenue.play.revoked, 1); assert.equal(d.revenue.play.estAmount, config.plans.pro.prices.exam_pass);
    assert.equal(d.ai.total14d, 6); assert.equal(d.ai.estCostInr, null, 'no cost without AI_COST_PER_1K_INR');
    assert.equal(d.weakChapters[0].chapter, 'Optics'); assert.equal(d.weakChapters[0].accuracy, 25);
    assert.equal(d.reminders.on, 3); assert.deepEqual(d.reminders.topSlots[0], { time: '07:30', n: 2 });
    assert.deepEqual(d.reports, { open: 1, total: 2 });
    const rq = await (await get('/admin/reports', 'me:admin')).json();
    assert.deepEqual(rq.reports.map((r) => r.id), ['r1']);
    assert.equal((await post('/admin/reports/resolve', 'me:admin', { id: 'r1', status: 'bogus' })).status, 400);
    assert.equal((await post('/admin/reports/resolve', 'me:admin', { id: '../x', status: 'fixed' })).status, 400);
    assert.equal((await post('/admin/reports/resolve', 'me:admin', { id: 'r1', status: 'fixed', note: 'key corrected to B' })).status, 200);
    assert.equal(db._get(['question_reports', 'r1', 'status']), 'fixed'); assert.equal(db._get(['question_reports', 'r1', 'resolvedBy']), 'me');
    const s = await (await get('/admin/search?q=riya', 'me:admin')).json();
    assert.equal(s.users.length, 1); assert.equal(s.users[0].uid, 's1aaaa'); assert.ok(!('details' in s.users[0]));
    assert.equal((await post('/admin/grant-plan', 'me:admin', { email: 'a@x.in', plan: 'free', days: 1 })).status, 200);
    const log = (await (await get('/admin/log', 'me:admin')).json()).log;
    assert.deepEqual(log.map((x) => x.action).sort(), ['plan.revoke', 'report.fixed']);
    assert.ok(log.every((x) => x.by === 'me' && x.at === T));
  } finally { srv.close(); }
});
