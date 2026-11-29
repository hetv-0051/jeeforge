'use strict';
/**
 * Read-only progress link for a parent. No parent login needed.
 *  parent_links/{uid}      = { tokenHash, createdAt }      (server only)
 *  parent_tokens/{hash}    = { uid, createdAt }            (server only)
 * The raw token is shown to the student once and never stored.
 * The report is built from the student's own synced progress (users/{uid}/progress).
 * That data is written by the student's device, so the report says so; it is a summary, not a certificate.
 */
const crypto = require('crypto');
const P = require('./plans');

const sha = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');
const IST = 330 * 60000;
const istDate = (t) => new Date(t + IST).toISOString().slice(0, 10);
const SUBJ = ['physics', 'chemistry', 'mathematics', 'biology'];
const REASONS = ['silly', 'concept', 'time', 'unknown'];

const parse = (data, k, def) => {
  try { const v = JSON.parse((data || {})[k]); return v == null ? def : v; } catch (e) { return def; }
};
const num = (v) => (Number.isFinite(+v) && +v >= 0 ? Math.min(+v, 1e7) : 0);
const pct = (c, t) => (t > 0 ? Math.round((c / t) * 100) : null);
const txt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').slice(0, n);

/** Pure: build the report object from synced progress data. */
function buildReport(data, details, profileName, nowMs) {
  const days = [];
  for (let i = 6; i >= 0; i--) days.push(istDate(nowMs - i * 86400000));
  const act = parse(data, 'jf_activity', {});
  const week = { questions: 0, correct: 0, minutes: 0, activeDays: 0, bySubject: {} };
  const daily = days.map((d) => {
    const a = (act && act[d]) || {};
    const q = num(a.q), c = Math.min(num(a.c), q), ms = num(a.ms);
    week.questions += q; week.correct += c; week.minutes += ms / 60000; if (q > 0) week.activeDays++;
    SUBJ.forEach((s) => {
      const x = a[s]; if (!x) return;
      const w = week.bySubject[s] || (week.bySubject[s] = { questions: 0, correct: 0 });
      w.questions += num(x.q); w.correct += Math.min(num(x.c), num(x.q));
    });
    return { date: d, questions: q };
  });
  week.minutes = Math.round(week.minutes);
  week.accuracy = pct(week.correct, week.questions);
  Object.values(week.bySubject).forEach((w) => { w.accuracy = pct(w.correct, w.questions); });

  const stats = parse(data, 'jf_stats', {});
  const streak = parse(data, 'jf_streak', {});
  const mocks = (parse(data, 'jf_mock_history', []) || []).slice(-5).reverse().map((m) => ({
    exam: txt(m.examLabel, 30), score: Number(m.score) || 0, maxScore: Number(m.maxScore) || 0,
    correct: num(m.correct), incorrect: num(m.incorrect), unattempted: num(m.unattempted), date: txt(m.date, 20)
  }));

  const ch = parse(data, 'jf_chapter_time', {}) || {};
  const chapters = Object.keys(ch).map((k) => {
    const [subject, ...rest] = k.split('|');
    const x = ch[k] || {};
    return { subject: txt(subject, 20), chapter: txt(rest.join('|'), 80), n: num(x.n), accuracy: pct(num(x.c), num(x.n)) };
  }).filter((x) => x.n >= 8);
  const weakChapters = chapters.slice().sort((a, b) => a.accuracy - b.accuracy).slice(0, 5).filter((x) => x.accuracy < 60);
  const strongChapters = chapters.slice().sort((a, b) => b.accuracy - a.accuracy).slice(0, 3).filter((x) => x.accuracy >= 75);

  const r = parse(data, 'jf_mistake_reasons', {}) || {};
  const mistakeReasons = {}; REASONS.forEach((k) => { mistakeReasons[k] = num(r[k]); });

  const name = txt((details && details.fullName) || profileName || 'Student', 60).split(' ')[0];
  return {
    studentFirstName: name,
    targetExam: details ? txt(details.targetExam, 10) : null,
    targetYear: details ? details.targetYear || null : null,
    generatedAt: nowMs,
    week, daily,
    overall: { questions: num(stats.total), accuracy: pct(num(stats.correct), num(stats.total)) },
    streak: { days: num(streak.count), lastActive: txt(streak.lastDate, 20) },
    mocks, weakChapters, strongChapters, mistakeReasons
  };
}

function createParentReport({ db, config, now = () => Date.now(), publicSiteUrl = '' }) {
  const val = async (p) => (await db.ref(p).get()).val();
  const FEATURE = 'parent_weekly_report';

  // v7.9: the parent report can come from an add-on (config.addons.parent) or a plan; P.featureAllowed decides.
  async function allowed(uid) {
    return P.featureAllowed(config, await val(`users/${uid}/plan`), await val(`users/${uid}/addons`), FEATURE, now());
  }
  function lockedMsg() {
    const min = config.features[FEATURE];
    const name = (P.addonDef(config, min) || config.plans[min] || {}).name || 'a paid plan';
    return 'Parent report is part of the ' + name;
  }

  async function createLink(uid) {
    if (!(await allowed(uid))) return { status: 402, error: lockedMsg() };
    const token = crypto.randomBytes(24).toString('hex');
    const h = sha(token);
    const old = await val(`parent_links/${uid}`);
    const u = {
      [`parent_links/${uid}`]: { tokenHash: h, createdAt: now() },
      [`parent_tokens/${h}`]: { uid, createdAt: now() }
    };
    if (old && old.tokenHash) u[`parent_tokens/${old.tokenHash}`] = null;     // one live link per student
    await db.ref().update(u);
    return { link: `${publicSiteUrl.replace(/\/$/, '')}/parent.html#t=${token}` };
  }

  async function revoke(uid) {
    const old = await val(`parent_links/${uid}`);
    const u = { [`parent_links/${uid}`]: null };
    if (old && old.tokenHash) u[`parent_tokens/${old.tokenHash}`] = null;
    await db.ref().update(u);
    return { success: true };
  }

  async function status(uid) {
    return { active: !!(await val(`parent_links/${uid}`)), allowed: await allowed(uid) };
  }

  async function view(token) {
    if (!/^[0-9a-f]{48}$/.test(String(token || ''))) return { status: 404, error: 'This link is not valid.' };
    const t = await val(`parent_tokens/${sha(token)}`);
    if (!t) return { status: 404, error: 'This link is not valid any more. Ask your child for a new one.' };
    if (!(await allowed(t.uid))) return { status: 402, error: 'This report is not available on the current plan.' };
    const [progress, details, profile] = await Promise.all([
      val(`users/${t.uid}/progress`), val(`users/${t.uid}/details`), val(`users/${t.uid}/profile`)
    ]);
    return buildReport((progress && progress.data) || {}, details, profile && profile.name, now());
  }

  return { createLink, revoke, status, view };
}

module.exports = { createParentReport, buildReport };
