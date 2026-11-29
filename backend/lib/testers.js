'use strict';
/**
 * v8.1 testers: every tester gets Pro while testing, and can switch their own plan (Free / Plus / Pro) to try real
 * Google Play test purchases (Play licence testers pay with Play's test cards; nothing is charged; the server checks
 * the purchase with Google as usual and records it as test: true, so it never counts as revenue).
 *
 * Who is a tester: the owner's list of emails — env TESTER_EMAILS (comma-separated) and/or the list managed in the
 * admin dashboard (testerEmails/{sha256(email)}, server-only). Use the same emails as the Play closed-test and
 * licence-tester lists. The email must be VERIFIED in Firebase (Google sign-in always is), so nobody can claim a
 * tester's address by signing up with it. Limits: never replaces a real paid plan; at most TEST_MAX testers (200);
 * every grant written to adminLog. Testers: testers/{uid} + users/{uid}/tester (server-only).
 */
const crypto = require('crypto');
const P = require('./plans');
const DAY = 86400000;
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const normEmail = (e) => String(e || '').trim().toLowerCase();
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

function createTesters({ db, config, now = () => Date.now(), envEmails = '', max = 200, audit = async () => {} }) {
  const val = async (p) => (await db.ref(p).get()).val();
  const fromEnv = new Set(String(envEmails || '').split(',').map(normEmail).filter((e) => EMAIL.test(e)));
  const rank = (pl) => (config.plans[pl] ? config.plans[pl].rank : 0);

  async function isTesterEmail(email) {
    const e = normEmail(email); if (!EMAIL.test(e)) return false;
    return fromEnv.has(e) || !!(await val(`testerEmails/${sha(e)}`));
  }

  /** Called by the app/website after sign-in. Non-testers just get { tester: false }. */
  async function claimPro(user) {
    const uid = user && user.uid; if (!uid) return { status: 401, error: 'Sign in required' };
    if (!user.email || user.email_verified !== true || !(await isTesterEmail(user.email))) return { tester: false };
    const t = now();
    const known = await val(`testers/${uid}`);
    if (!known && Object.keys((await val('testers')) || {}).length >= max) return { status: 429, error: 'The tester list is full. Ask the owner.' };
    const act = P.activePlan(config, await val(`users/${uid}/plan`), t);
    const paid = act && !['tester', 'grant', 'trial'].includes(act.term);
    const updates = { [`testers/${uid}`]: { at: (known && known.at) || t, last: t, emailHash: sha(normEmail(user.email)) }, [`users/${uid}/tester`]: { at: (known && known.at) || t } };
    // Grant (or renew) Pro unless the student already has something equal or better; a paid plan is never touched.
    const granted = !paid && (!act || (act.term === 'tester' ? act.planExpiresAt - t < 7 * DAY : rank(act.plan) < rank('pro')));
    if (granted) updates[`users/${uid}/plan`] = { plan: 'pro', term: 'tester', planActivatedAt: t, planExpiresAt: t + 30 * DAY, amountPaid: 0, grantedBy: 'tester-list' };
    await db.ref().update(updates);
    if (granted) await audit('tester-list', 'tester.pro', uid, { days: 30 });
    return { tester: true, granted, plan: granted ? 'pro' : (act ? act.plan : 'free') };
  }

  /** Test tools (testers only): set my own plan, to try a real Play test purchase from Free or Plus. */
  async function setPlan(uid, plan, clearAddons) {
    if (!(await val(`users/${uid}/tester`))) return { status: 403, error: 'Only for test accounts' };
    if (!['free', 'basic', 'pro'].includes(plan)) return { status: 400, error: 'plan must be free, basic or pro' };
    const t = now();
    const rec = plan === 'free' ? { plan: 'free', planExpiresAt: 0, revokedAt: t, grantedBy: 'test-tools' }
      : { plan, term: 'tester', planActivatedAt: t, planExpiresAt: t + 30 * DAY, amountPaid: 0, grantedBy: 'test-tools' };
    const u = { [`users/${uid}/plan`]: rec }; if (clearAddons) u[`users/${uid}/addons`] = null;
    await db.ref().update(u);
    await audit(uid, 'tester.plan', uid, { plan, clearAddons: !!clearAddons });
    return { ok: true, plan };
  }

  /** Admin: manage the tester email list. */
  async function addEmail(by, email) {
    const e = normEmail(email); if (!EMAIL.test(e)) return { status: 400, error: 'Enter a valid email' };
    await db.ref(`testerEmails/${sha(e)}`).set({ email: e, at: now(), by });
    await audit(by, 'tester.add', e, null);
    return { ok: true };
  }
  async function removeEmail(by, email) {
    const e = normEmail(email); if (!EMAIL.test(e)) return { status: 400, error: 'Enter a valid email' };
    await db.ref(`testerEmails/${sha(e)}`).set(null);
    await audit(by, 'tester.remove', e, null);
    return { ok: true };
  }
  async function list() {
    const emails = Object.values((await val('testerEmails')) || {}).map((x) => ({ email: x.email, at: x.at, source: 'dashboard' }))
      .concat([...fromEnv].map((e) => ({ email: e, at: null, source: 'TESTER_EMAILS' })));
    const active = Object.entries((await val('testers')) || {}).map(([uid, x]) => ({ uid, at: x.at, last: x.last })).sort((a, b) => b.last - a.last);
    return { emails, active, max };
  }

  return { claimPro, setPlan, addEmail, removeEmail, list, isTesterEmail };
}

module.exports = { createTesters };
