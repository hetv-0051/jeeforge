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

const USER_DOMAIN = 'users.jeeforge.app';   // same as the app: username "riya_123" signs in as riya_123@users.jeeforge.app
const ABC = 'abcdefghjkmnpqrstuvwxyz', NUM = '23456789';   // no 0/o, 1/l/i: easy to read out and type
const pick = (set, n) => Array.from(crypto.randomBytes(n), (b) => set[b % set.length]).join('');
const newPassword = () => pick(ABC, 6) + pick(NUM, 4);      // e.g. "hkqmzt4829": a letter and a number, 10 chars

function createTesters({ db, config, now = () => Date.now(), envEmails = '', max = 200, audit = async () => {}, auth = null, push = null, open = false }) {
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
    const known = await val(`testers/${uid}`);
    const madeByOwner = !!(known && known.account);
    // v8.2 open testing (env OPEN_TESTING=on): every signed-in account is a tester, still capped by max. Off after the test.
    if (!madeByOwner && !open && (!user.email || user.email_verified !== true || !(await isTesterEmail(user.email)))) return { tester: false };
    const t = now();
    if (!known && Object.keys((await val('testers')) || {}).length >= max) return { status: 429, error: 'The tester list is full. Ask the owner.' };
    const act = P.activePlan(config, await val(`users/${uid}/plan`), t);
    const paid = act && !['tester', 'grant', 'trial'].includes(act.term);
    const updates = { [`testers/${uid}/at`]: (known && known.at) || t, [`testers/${uid}/last`]: t, [`users/${uid}/tester`]: { at: (known && known.at) || t } };
    if (user.email) updates[`testers/${uid}/emailHash`] = sha(normEmail(user.email));
    // Grant (or renew) Pro unless the student already has something equal or better; a paid plan is never touched.
    const granted = !paid && (!act || (act.term === 'tester' ? act.planExpiresAt - t < 7 * DAY : rank(act.plan) < rank('pro')));
    if (granted) updates[`users/${uid}/plan`] = { plan: 'pro', term: 'tester', planActivatedAt: t, planExpiresAt: t + 30 * DAY, amountPaid: 0, grantedBy: madeByOwner || !open ? 'tester-list' : 'open-testing' };
    await db.ref().update(updates);
    if (granted) await audit('tester-list', 'tester.pro', uid, { days: 30 });
    const out = { tester: true, granted, plan: granted ? 'pro' : (act ? act.plan : 'free') };
    const m = await val('testerMessage');
    if (m && m.id) { const fb = await val(`testerFeedback/${uid}`); out.message = { id: m.id, title: m.title, text: m.text, action: m.action, answered: !!(fb && fb.msgId === m.id) }; }
    return out;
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
  /** Admin: make ready-to-use tester accounts from names (no email needed). Username + password are returned ONCE
   *  (the password is never stored by us — only Firebase Auth keeps its hash). Each gets Pro for 30 days. */
  async function createAccounts(by, names) {
    if (!auth) return { status: 503, error: 'Server is not set up to create accounts' };
    const list = (Array.isArray(names) ? names : []).map((n) => String(n || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 60)).filter(Boolean);
    if (!list.length) return { status: 400, error: 'Write at least one name' };
    if (list.length > 50) return { status: 400, error: 'At most 50 names at a time' };
    const have = Object.keys((await val('testers')) || {}).length;
    if (have + list.length > max) return { status: 429, error: 'That would be more than ' + max + ' testers. Remove some first.' };
    const t = now(); const out = [];
    for (const name of list) {
      const base = (name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '').slice(0, 12)) || 'tester';
      let user = null, username = '', password = newPassword();
      for (let i = 0; i < 6 && !user; i++) {
        username = (base.length < 3 ? 'tester' + base : base) + '_' + pick(NUM, 3);
        try { user = await auth.createUser({ email: username + '@' + USER_DOMAIN, password, emailVerified: true, displayName: name }); }
        catch (e) { if (!/already-exists|email-already/.test(String(e.code || e.message))) throw e; }
      }
      if (!user) return { status: 500, error: 'Could not make a free username for ' + name };
      await db.ref().update({
        [`testers/${user.uid}`]: { at: t, last: t, account: true, name, username, by },
        [`users/${user.uid}/tester`]: { at: t },
        [`users/${user.uid}/plan`]: { plan: 'pro', term: 'tester', planActivatedAt: t, planExpiresAt: t + 30 * DAY, amountPaid: 0, grantedBy: 'tester-account' }
      });
      await audit(by, 'tester.account', user.uid, { username });
      out.push({ name, username, password, uid: user.uid });
    }
    return { ok: true, accounts: out };
  }
  /** Admin: a tester forgot the password → a new one, shown once. Only for accounts made here. */
  async function resetPassword(by, uid) {
    if (!auth) return { status: 503, error: 'Server is not set up to change passwords' };
    const k = await val(`testers/${uid}`);
    if (!k || !k.account) return { status: 404, error: 'Only for tester accounts made in this dashboard' };
    const password = newPassword();
    await auth.updateUser(uid, { password });
    await audit(by, 'tester.password', uid, { username: k.username });
    return { ok: true, username: k.username, password };
  }

  /** Admin: one message for all testers (e.g. "please leave a review"). Shown as a popup in the app at the next open;
   *  testers with notifications on also get a push. action: feedback (stars + text in the app) | playReview | none. */
  async function setMessage(by, b) {
    b = b || {};
    if (b.clear) { await db.ref('testerMessage').set(null); await audit(by, 'tester.message.clear', 'all', null); return { ok: true }; }
    const clean = (x, n) => String(x || '').replace(/[<>\u0000-\u0009\u000b-\u001f]/g, '').trim().slice(0, n);
    const title = clean(b.title, 80), text = clean(b.text, 600), action = ['feedback', 'playReview', 'none'].includes(b.action) ? b.action : 'feedback';
    if (!title || !text) return { status: 400, error: 'Write a title and a message' };
    const id = String(now());
    await db.ref('testerMessage').set({ id, title, text, action, at: now(), by });
    await audit(by, 'tester.message', 'all', { title, action });
    let pushed = 0;
    if (push) {
      const uids = Object.keys((await val('testers')) || {}); const tokens = [];
      for (const uid of uids) { const r = await val(`users/${uid}/reminder/tokens`); if (r) tokens.push(...Object.values(r)); }
      if (tokens.length) { try { const r = await push(tokens.slice(0, 500), { title, body: text.slice(0, 140), link: '/?src=app' }); pushed = r.successCount || 0; } catch (e) { /* the popup still shows */ } }
    }
    return { ok: true, id, pushed };
  }
  /** Tester answers the message: 1–5 stars + text (or "rated on Play"). One answer per tester (latest wins). */
  async function feedback(uid, b) {
    if (!(await val(`users/${uid}/tester`))) return { status: 403, error: 'Only for test accounts' };
    b = b || {};
    const stars = Number(b.stars); const text = String(b.text || '').replace(/[<>\u0000-\u0009\u000b-\u001f]/g, '').trim().slice(0, 2000);
    if (!(stars >= 1 && stars <= 5 && Number.isInteger(stars)) && !b.playRated) return { status: 400, error: 'Pick 1 to 5 stars' };
    const k = await val(`testers/${uid}`);
    await db.ref(`testerFeedback/${uid}`).set({ msgId: String(b.msgId || '').slice(0, 20), stars: stars || null, text, playRated: !!b.playRated, at: now(), name: (k && k.name) || '', username: (k && k.username) || '' });
    return { ok: true };
  }

  async function list() {
    const emails = Object.values((await val('testerEmails')) || {}).map((x) => ({ email: x.email, at: x.at, source: 'dashboard' }))
      .concat([...fromEnv].map((e) => ({ email: e, at: null, source: 'TESTER_EMAILS' })));
    const active = Object.entries((await val('testers')) || {}).map(([uid, x]) => ({ uid, at: x.at, last: x.last, account: !!x.account, name: x.name || '', username: x.username || '' })).sort((a, b) => (b.last || 0) - (a.last || 0));
    const fb = Object.entries((await val('testerFeedback')) || {}).map(([uid, x]) => ({ uid, ...x })).sort((a, b) => b.at - a.at);
    return { emails, active, max, message: (await val('testerMessage')) || null, feedback: fb };
  }

  return { claimPro, setPlan, addEmail, removeEmail, list, isTesterEmail, createAccounts, resetPassword, setMessage, feedback };
}

module.exports = { createTesters };
