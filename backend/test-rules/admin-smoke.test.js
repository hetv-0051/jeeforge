/* firebase-admin (modular API, v14) against the Auth + Database emulators: the calls server.js and the scripts use. */
const test = require('node:test');
const assert = require('node:assert');
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getDatabase } = require('firebase-admin/database');
test('firebase-admin v14 smoke: auth claims, ID token, RTDB transaction/update', async () => {
  const app = initializeApp({ projectId: 'demo-jeeforge', databaseURL: 'http://127.0.0.1:9000?ns=demo-jeeforge-default-rtdb' }, 'smoke');
  const auth = getAuth(app), db = getDatabase(app);
  const u = await auth.createUser({ email: 'smoke@example.com', password: 'goodpass123' });
  await auth.setCustomUserClaims(u.uid, { admin: true });
  assert.strictEqual((await auth.getUserByEmail('smoke@example.com')).customClaims.admin, true);
  await auth.revokeRefreshTokens(u.uid);
  const r = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'smoke@example.com', password: 'goodpass123', returnSecureToken: true }) });
  const tok = (await r.json()).idToken;
  const dec = await auth.verifyIdToken(tok, true);
  assert.strictEqual(dec.uid, u.uid); assert.strictEqual(dec.admin, true);
  const tx = await db.ref('payments/p1').transaction((c) => (c ? undefined : { status: 'processing' }));
  assert.ok(tx.committed);
  assert.ok(!(await db.ref('payments/p1').transaction((c) => (c ? undefined : { x: 1 }))).committed);
  await db.ref().update({ ['users/' + u.uid + '/plan']: { plan: 'pro', planExpiresAt: Date.now() + 1e6 }, 'payments/p1': { done: true } });
  assert.strictEqual((await db.ref('users/' + u.uid + '/plan').get()).val().plan, 'pro');
  await app.delete();
});
