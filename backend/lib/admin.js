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
  return { users, csv, summary };
}
module.exports = { createAdmin };
