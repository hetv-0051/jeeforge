'use strict';
/**
 * Owner admin (custom claim admin:true): full student list incl. personal details.
 * Partners (custom claim role:'partner', e.g. tech expert): aggregate numbers only — no names,
 * emails, phones, addresses or per-student rows.
 */
const P = require('./plans');
const parse = (s, d) => { try { const v = JSON.parse(s); return v == null ? d : v; } catch (e) { return d; } };

function createAdmin({ db, config, now = () => Date.now() }) {
  const val = async (p) => (await db.ref(p).get()).val();

  async function rows() {
    const users = (await val('users')) || {};
    const consents = (await val('consents')) || {};
    return Object.entries(users).map(([uid, u]) => {
      const pr = u.profile || {}, d = u.details || null, age = u.age || null;
      const act = P.activePlan(config, u.plan, now());
      const st = parse(u.progress && u.progress.data && u.progress.data.jf_stats, {});
      return {
        uid, name: (d && d.fullName) || pr.name || '', email: pr.email || '',
        signedUpAt: pr.createdAt || null, lastLoginAt: pr.lastLoginAt || null,
        plan: act ? act.plan : 'free', planTerm: act ? act.term || '' : '', planExpiresAt: act ? act.planExpiresAt : null,
        dob: age ? age.dob : '', minor: !!(age && age.minor), parentConsent: consents[uid] ? consents[uid].status : 'none',
        detailsFilled: !!d, details: d,
        questions: Number(st.total) || 0, accuracy: st.total ? Math.round(st.correct / st.total * 100) : null,
        progressUpdatedAt: (u.progress && u.progress.updatedAt) || null
      };
    });
  }

  async function users() {
    return { users: (await rows()).sort((a, b) => (b.signedUpAt || 0) - (a.signedUpAt || 0)), at: now() };
  }

  async function csv() {
    const cols = ['uid', 'name', 'email', 'signedUpAt', 'lastLoginAt', 'plan', 'planTerm', 'planExpiresAt', 'dob', 'minor', 'parentConsent', 'questions', 'accuracy',
      'mobile', 'whatsapp', 'gender', 'studentClass', 'targetExam', 'targetYear', 'board', 'medium', 'school', 'coaching', 'category', 'pwd', 'state', 'city', 'pincode', 'parentName', 'relation', 'parentMobile', 'parentEmail'];
    const iso = (t) => (t ? new Date(t).toISOString() : '');
    const cell = (v) => { let s = String(v == null ? '' : v); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const lines = (await rows()).map((r) => cols.map((c) => {
      if (['signedUpAt', 'lastLoginAt', 'planExpiresAt'].includes(c)) return cell(iso(r[c]));
      return cell(c in r ? r[c] : (r.details || {})[c]);
    }).join(','));
    return [cols.join(',')].concat(lines).join('\n');
  }

  /** Partner view: counts only. */
  async function summary() {
    const rs = await rows();
    const day = 86400000, t = now();
    const count = (f) => rs.reduce((m, r) => { const k = f(r); if (k) m[k] = (m[k] || 0) + 1; return m; }, {});
    const signups = {}; for (let i = 29; i >= 0; i--) signups[new Date(t - i * day + 330 * 60000).toISOString().slice(0, 10)] = 0;
    rs.forEach((r) => { if (r.signedUpAt) { const k = new Date(r.signedUpAt + 330 * 60000).toISOString().slice(0, 10); if (k in signups) signups[k]++; } });
    const reports = (await val('question_reports')) || {};
    return {
      at: t, totalUsers: rs.length,
      active7d: rs.filter((r) => r.lastLoginAt > t - 7 * day).length,
      active30d: rs.filter((r) => r.lastLoginAt > t - 30 * day).length,
      byPlan: count((r) => r.plan), detailsFilled: rs.filter((r) => r.detailsFilled).length,
      minors: rs.filter((r) => r.minor).length,
      byExam: count((r) => r.details && r.details.targetExam), byClass: count((r) => r.details && r.details.studentClass),
      byState: count((r) => r.details && r.details.state),
      totalQuestionsAnswered: rs.reduce((a, r) => a + r.questions, 0),
      signupsLast30d: signups,
      openQuestionReports: Object.keys(reports).length
    };
  }
  /* ── v8.1 admin dashboard (/admin.html): read-only aggregates. Reads the users tree once (like /admin/users);
     fine for the first few thousand students — move to a nightly aggregate job before that grows large. ── */
  const istDay = (t) => new Date(t + 330 * 60000).toISOString().slice(0, 10);
  async function dashboard({ aiCostPer1k = null } = {}) {
    const t = now(), day = 86400000;
    const users = (await val('users')) || {};
    const days14 = []; for (let i = 13; i >= 0; i--) days14.push(istDay(t - i * day));
    const today = istDay(t);
    const dau = Object.fromEntries(days14.map((d) => [d, 0]));
    const daily = { started: 0, completed: 0 };
    const chap = {}; const byPlan = { free: 0 }; const examOf = {};
    let questionsToday = 0;
    for (const [uid, u] of Object.entries(users)) {
      const act = P.activePlan(config, u.plan, t); const plan = act ? act.plan : 'free'; byPlan[plan] = (byPlan[plan] || 0) + 1;
      const data = (u.progress && u.progress.data) || {};
      const a = parse(data.jf_activity, {}) || {};
      for (const d of days14) if (a[d] && a[d].q > 0) dau[d]++;
      if (a[today]) questionsToday += Number(a[today].q) || 0;
      const ds = (parse(data.jf_daily_set, {}) || {})[today];
      if (ds && Array.isArray(ds.done) && ds.done.length) { daily.started++; if (Array.isArray(ds.ids) && ds.done.length >= ds.ids.length) daily.completed++; }
      const ch = parse(data.jf_chapter_time, {}) || {};
      for (const [k, x] of Object.entries(ch)) { if (!x) continue; const c = chap[k] || (chap[k] = { n: 0, c: 0, students: 0 }); c.n += Number(x.n) || 0; c.c += Number(x.c) || 0; c.students++; }
      if (u.details && u.details.targetExam) examOf[u.details.targetExam] = (examOf[u.details.targetExam] || 0) + 1;
      void uid;
    }
    const weakChapters = Object.entries(chap).filter(([, x]) => x.n >= 50 && x.students >= 3)
      .map(([k, x]) => ({ subject: k.split('|')[0], chapter: k.split('|').slice(1).join('|'), attempts: x.n, accuracy: Math.round(x.c / x.n * 100), students: x.students }))
      .sort((a, b) => a.accuracy - b.accuracy).slice(0, 10);
    // revenue: Razorpay payments (exact, paise) and Google Play purchases (count; value at the website price, an estimate)
    const pays = (await val('payments')) || {}; const rev = { razorpay: { paid: 0, amount: 0, refunded: 0, refundedAmount: 0, byMonth: {} }, play: { granted: 0, revoked: 0, refused: 0, estAmount: 0, byProduct: {} } };
    for (const p of Object.values(pays)) {
      if (!p || !p.amount || p.status === 'processing') continue;
      const m = istDay(p.at || 0).slice(0, 7);
      if (p.refunded) { rev.razorpay.refunded++; rev.razorpay.refundedAmount += p.amount; continue; }
      rev.razorpay.paid++; rev.razorpay.amount += p.amount; rev.razorpay.byMonth[m] = (rev.razorpay.byMonth[m] || 0) + p.amount;
    }
    const play = (await val('playPurchases')) || {}; const prods = (config.play && config.play.products) || {};
    for (const p of Object.values(play)) {
      if (!p) continue;
      if (p.test) { rev.play.test = (rev.play.test || 0) + 1; continue; }   // Play licence-tester purchases (test cards): no money
      if (p.status === 'granted') { rev.play.granted++; rev.play.byProduct[p.productId] = (rev.play.byProduct[p.productId] || 0) + 1;
        const pr = prods[p.productId]; const def = pr && (pr.addon ? (config.addons || {})[pr.addon] : config.plans[pr.plan]); const price = def && def.prices && def.prices[pr.term];
        if (price) rev.play.estAmount += price; }
      else if (p.status === 'revoked') rev.play.revoked++; else if (p.status === 'refused') rev.play.refused++;
    }
    // AI doubts (server counters): last 14 days
    const usage = (await val('usage')) || {}; const ai = Object.fromEntries(days14.map((d) => [d, 0]));
    for (const u of Object.values(usage)) { const x = (u && u.ai) || {}; for (const d of days14) ai[d] += Number(x[d]) || 0; }
    const ai14 = Object.values(ai).reduce((a, b) => a + b, 0);
    // reminders + reports
    const rem = (await val('reminders')) || {}; const remindersOn = Object.values(rem).reduce((a, x) => a + Object.keys(x || {}).length, 0);
    const topSlots = Object.entries(rem).map(([k, x]) => ({ time: k.slice(0, 2) + ':' + k.slice(2), n: Object.keys(x || {}).length })).sort((a, b) => b.n - a.n).slice(0, 5);
    const reports = (await val('question_reports')) || {};
    return {
      at: t, totalUsers: Object.keys(users).length, signupsLast30d: (await summary()).signupsLast30d,
      dau, questionsToday, todays10: { ...daily, completionRate: daily.started ? Math.round(daily.completed / daily.started * 100) : null },
      byPlan, byExam: examOf, revenue: rev,
      ai: { last14d: ai, total14d: ai14, estCostInr: aiCostPer1k ? Math.round(ai14 / 1000 * aiCostPer1k) : null },
      weakChapters, reminders: { on: remindersOn, topSlots },
      reports: { open: Object.values(reports).filter((r) => !r.status || r.status === 'open').length, total: Object.keys(reports).length }
    };
  }

  async function reportsList({ status = 'open', limit = 100 } = {}) {
    const all = (await val('question_reports')) || {};
    return Object.entries(all).map(([id, r]) => ({ id, qid: String(r.qid || '').slice(0, 40), note: String(r.note || '').slice(0, 300), at: r.at || 0, status: r.status || 'open', resolvedAt: r.resolvedAt || null, resolution: r.resolution || '' }))
      .filter((r) => status === 'all' || r.status === status).sort((a, b) => b.at - a.at).slice(0, Math.min(500, limit));
  }

  async function audit(by, action, target, detail) {
    await db.ref('adminLog/' + now() + '_' + Math.random().toString(36).slice(2, 8)).set({ at: now(), by, action, target: String(target || '').slice(0, 128), detail: detail == null ? null : JSON.parse(JSON.stringify(detail)) });
  }

  async function resolveReport(by, id, status, note) {
    if (!/^[-A-Za-z0-9_]{1,64}$/.test(String(id || ''))) return { status: 400, error: 'Bad report id' };
    if (!['fixed', 'rejected', 'open'].includes(status)) return { status: 400, error: 'status must be fixed, rejected or open' };
    if (!(await val(`question_reports/${id}`))) return { status: 404, error: 'No such report' };
    const res = String(note || '').replace(/[\u0000-\u001f]/g, ' ').slice(0, 300);
    await db.ref(`question_reports/${id}`).update({ status, resolvedAt: status === 'open' ? null : now(), resolvedBy: status === 'open' ? null : by, resolution: res });
    await audit(by, 'report.' + status, id, { note: res });
    return { ok: true };
  }

  async function search(q) {
    const s = String(q || '').trim().toLowerCase().slice(0, 80);
    if (s.length < 2) return { users: [] };
    const rs = await rows();
    return { users: rs.filter((r) => r.uid.toLowerCase() === s || (r.email || '').toLowerCase().includes(s) || (r.name || '').toLowerCase().includes(s)).slice(0, 25)
      .map((r) => ({ uid: r.uid, name: r.name, email: r.email, plan: r.plan, planTerm: r.planTerm, planExpiresAt: r.planExpiresAt, signedUpAt: r.signedUpAt, lastLoginAt: r.lastLoginAt, questions: r.questions, minor: r.minor })) };
  }

  async function logList(limit = 100) {
    const all = (await val('adminLog')) || {};
    return Object.entries(all).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, Math.min(500, limit)).map(([id, x]) => ({ id, ...x }));
  }

  return { users, csv, summary, dashboard, reportsList, resolveReport, search, audit, logList };
}
module.exports = { createAdmin };
