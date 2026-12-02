'use strict';
/** v8.1 test accounts for every plan (owner/tester use). Emails use "+" addressing on the owner's own address, so
 *  mail reaches the owner: you@gmail.com → you+jf-free@gmail.com, you+jf-plus@…, you+jf-pro@…, you+jf-dropper@…,
 *  you+jf-trial@…. Passwords are random (never stored in git), printed once by scripts/make-test-accounts.js.
 *  Plans are written the same way as backend/scripts/grant-plan.js (term "grant", 1 year; trial: 2 days). */
const crypto = require('crypto');
const KINDS = ['free', 'plus', 'pro', 'dropper', 'trial'];
const DAY = 86400000;

function emailsFor(base) {
  const m = /^([^@+\s]+)@([^@\s]+\.[^@\s]+)$/.exec(String(base || '').trim().toLowerCase());
  if (!m) throw new Error('Give your own email address, e.g. you@gmail.com');
  return Object.fromEntries(KINDS.map((k) => [k, `${m[1]}+jf-${k}@${m[2]}`]));
}
const password = () => crypto.randomBytes(12).toString('base64url');   // 16 chars

function records(kind, t) {
  const grant = (plan) => ({ plan, term: 'grant', planActivatedAt: t, planExpiresAt: t + 365 * DAY, amountPaid: 0, grantedBy: 'test-accounts' });
  switch (kind) {
    case 'free': return { plan: null, addons: null };
    case 'plus': return { plan: grant('basic'), addons: null };
    case 'pro': return { plan: grant('pro'), addons: null };
    case 'dropper': return { plan: { ...grant('pro'), cls: 'drop' }, addons: null, cls: 'drop' };   // v8.3: Pro for Class 11 + 12
    case 'trial': return { plan: { plan: 'pro', term: 'trial', planActivatedAt: t, planExpiresAt: t + 2 * DAY, amountPaid: 0, grantedBy: 'test-accounts' }, addons: null };
    default: throw new Error('unknown kind ' + kind);
  }
}

/** Creates (or resets) the five accounts. Returns [{ kind, email, password, uid, created }]. */
async function makeTestAccounts({ auth, db, base, now = Date.now(), resetPasswords = false }) {
  const emails = emailsFor(base); const out = [];
  for (const kind of KINDS) {
    const email = emails[kind]; let user = null, created = false, pw = null;
    try { user = await auth.getUserByEmail(email); } catch (e) { if (e.code !== 'auth/user-not-found') throw e; }
    if (!user) { pw = password(); user = await auth.createUser({ email, password: pw, emailVerified: true, displayName: 'Test ' + kind }); created = true; }
    else if (resetPasswords) { pw = password(); await auth.updateUser(user.uid, { password: pw }); }
    const r = records(kind, now);
    await db.ref(`users/${user.uid}/plan`).set(r.plan);
    await db.ref(`users/${user.uid}/addons`).set(r.addons);
    if (r.cls) await db.ref(`users/${user.uid}/cls`).set({ cls: r.cls, setAt: now, changes: 0 });
    // Adult date of birth, so the AI doubt solver works without the parent-consent step (testers are adults).
    await db.ref(`users/${user.uid}/age`).set({ dob: '2000-01-01', minor: false, setAt: now });
    await db.ref(`users/${user.uid}/profile`).update({ name: 'Test ' + kind, lastLoginAt: now });
    out.push({ kind, email, password: pw, uid: user.uid, created });
  }
  return out;
}

async function deleteTestAccounts({ auth, db, base }) {
  const emails = emailsFor(base); const gone = [];
  for (const kind of KINDS) {
    try { const u = await auth.getUserByEmail(emails[kind]); await db.ref(`users/${u.uid}`).set(null); await auth.deleteUser(u.uid); gone.push(emails[kind]); }
    catch (e) { if (e.code !== 'auth/user-not-found') throw e; }
  }
  return gone;
}

module.exports = { makeTestAccounts, deleteTestAccounts, emailsFor, records, KINDS };
