'use strict';
/**
 * v8.1 Google sign-in fallback for the Android app (used only when the phone's account picker cannot sign in).
 * Google blocks its web sign-in inside WebViews, so the app opens /app-signin.html in a Chrome Custom Tab (real
 * Chrome). That page signs in with Firebase, then asks here for a one-time CODE (POST /auth/app-code, Firebase ID
 * token required). The app gets the code back through an Android intent and swaps it for a Firebase custom token
 * (POST /auth/app-exchange). Rules:
 *  - the code is random (32 bytes), stored only as sha256, single use (deleted in a transaction), valid 2 minutes;
 *  - the exchange also needs the NONCE the app created before opening Chrome (stored as sha256 with the code), so a
 *    code that leaks (another app, a screenshot, a log) is useless without the app's own secret: no login CSRF;
 *  - the custom token is minted only at exchange time and is never put in a URL.
 */
const crypto = require('crypto');

const CODE_TTL_MS = 2 * 60 * 1000;
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const NONCE_RE = /^[A-Za-z0-9_-]{22,128}$/;
const CODE_RE = /^[A-Za-z0-9_-]{43}$/;

function createAppAuth({ db, auth, now = () => Date.now() }) {
  async function issueCode(uid, nonce) {
    if (!uid) return { status: 401, error: 'Sign in required' };
    if (!NONCE_RE.test(String(nonce || ''))) return { status: 400, error: 'Bad request' };
    const code = crypto.randomBytes(32).toString('base64url');
    const t = now();
    await db.ref(`appAuthCodes/${sha(code)}`).set({ uid, nonce: sha(nonce), exp: t + CODE_TTL_MS, at: t });
    return { code, expiresIn: CODE_TTL_MS / 1000 };
  }

  async function exchange(code, nonce) {
    if (!CODE_RE.test(String(code || '')) || !NONCE_RE.test(String(nonce || ''))) return { status: 400, error: 'Bad request' };
    const ref = db.ref(`appAuthCodes/${sha(code)}`);
    let rec = null;
    // Single use: whoever deletes it first gets it.
    const tx = await ref.transaction((cur) => { if (cur == null) return undefined; rec = cur; return null; });
    if (!tx.committed || !rec) return { status: 410, error: 'This sign-in link has expired. Try again.' };
    if (!(rec.exp > now())) return { status: 410, error: 'This sign-in link has expired. Try again.' };
    const a = Buffer.from(String(rec.nonce)), b = Buffer.from(sha(nonce));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { status: 403, error: 'Sign-in did not match this app. Try again.' };
    const token = await auth.createCustomToken(rec.uid);
    return { token };
  }

  /** Old codes nobody used (the scheduled cleanup or tests). */
  async function sweep() {
    const all = (await db.ref('appAuthCodes').get()).val() || {};
    const t = now(); let n = 0;
    for (const [k, v] of Object.entries(all)) if (!v || !(v.exp > t)) { await db.ref(`appAuthCodes/${k}`).set(null); n++; }
    return n;
  }

  return { issueCode, exchange, sweep, CODE_TTL_MS };
}

module.exports = { createAppAuth, sha };
