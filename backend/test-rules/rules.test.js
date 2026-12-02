/* Realtime Database rules tests (Firebase emulator).
   Run: cd backend && npm run test:rules   (needs Java + firebase-tools; starts the emulator itself) */
const test = require('node:test');
const assert = require('node:assert');

const HOST = 'http://' + (process.env.FIREBASE_DATABASE_EMULATOR_HOST || '127.0.0.1:9000');
const PROJECT = 'demo-jeeforge';
const NS = PROJECT + '-default-rtdb';   // emulators:exec loads database.rules.json for this namespace

// The emulator accepts unsigned JWTs, so tests can act as any uid.
function tok(uid, claims) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  return b64({ alg: 'none', typ: 'JWT' }) + '.' + b64(Object.assign({
    iss: 'https://securetoken.google.com/' + PROJECT, aud: PROJECT, iat: now, exp: now + 3600, auth_time: now,
    sub: uid, user_id: uid, firebase: { sign_in_provider: 'password', identities: {} }
  }, claims || {})) + '.';
}
async function req(method, path, body, uid) {
  const q = new URLSearchParams({ ns: NS });
  if (uid) q.set('auth', tok(uid));
  const opts = { method, headers: uid === 'owner' ? { Authorization: 'Bearer owner' } : {} };
  if (uid === 'owner') q.delete('auth');
  if (body !== undefined) opts.body = JSON.stringify(body);
  const r = await fetch(HOST + '/' + path + '.json?' + q, opts);
  return { status: r.status, body: await r.json().catch(() => null) };
}
const TS = { '.sv': 'timestamp' };
const ok = (r) => assert.strictEqual(r.status, 200, JSON.stringify(r.body));
const denied = (r) => assert.ok(r.status === 401 || r.status === 403, 'expected denied, got ' + r.status + ' ' + JSON.stringify(r.body));

test.beforeEach(async () => { ok(await req('PUT', '', null, 'owner')); });

test('exam: owner can create once with changes 0', async () => {
  ok(await req('PUT', 'users/u1/exam', { exam: 'JEE_MAIN', changes: 0, setAt: TS }, 'u1'));
  const r = await req('GET', 'users/u1/exam', undefined, 'u1');
  ok(r); assert.strictEqual(r.body.exam, 'JEE_MAIN'); assert.strictEqual(r.body.changes, 0);
});

test('exam: cannot write another user\'s record, or without auth', async () => {
  denied(await req('PUT', 'users/u2/exam', { exam: 'NEET', changes: 0, setAt: TS }, 'u1'));
  denied(await req('PUT', 'users/u1/exam', { exam: 'NEET', changes: 0, setAt: TS }));
});

test('exam: other users cannot read it', async () => {
  ok(await req('PUT', 'users/u1/exam', { exam: 'NEET', changes: 0, setAt: TS }, 'u1'));
  denied(await req('GET', 'users/u1/exam', undefined, 'u2'));
});

test('exam: bad values are rejected', async () => {
  denied(await req('PUT', 'users/u1/exam', { exam: 'GUJCET', changes: 0, setAt: TS }, 'u1'));
  denied(await req('PUT', 'users/u1/exam', { exam: 'JEE_MAIN', changes: 2, setAt: TS }, 'u1'));
  denied(await req('PUT', 'users/u1/exam', { exam: 'JEE_MAIN', changes: -1, setAt: TS }, 'u1'));
  denied(await req('PUT', 'users/u1/exam', { exam: 'JEE_MAIN', changes: '0', setAt: TS }, 'u1'));
  denied(await req('PUT', 'users/u1/exam', { exam: 'JEE_MAIN', changes: 0 }, 'u1'));
  denied(await req('PUT', 'users/u1/exam', { exam: 'JEE_MAIN', changes: 0, setAt: TS, plan: 'max' }, 'u1'));
  denied(await req('PUT', 'users/u1/exam', { exam: 'JEE_MAIN', changes: 0, setAt: Date.now() + 86400000 }, 'u1'));
});

test('exam: exactly one change, 0 -> 1', async () => {
  ok(await req('PUT', 'users/u1/exam', { exam: 'JEE_MAIN', changes: 0, setAt: TS }, 'u1'));
  denied(await req('PUT', 'users/u1/exam', { exam: 'JEE_ADV', changes: 0, setAt: TS }, 'u1'));   // must count the change
  ok(await req('PUT', 'users/u1/exam', { exam: 'JEE_ADV', changes: 1, setAt: TS }, 'u1'));
  denied(await req('PUT', 'users/u1/exam', { exam: 'NEET', changes: 1, setAt: TS }, 'u1'));      // no second change
  denied(await req('PUT', 'users/u1/exam', { exam: 'NEET', changes: 0, setAt: TS }, 'u1'));      // no reset
  denied(await req('PUT', 'users/u1/exam/exam', 'NEET', 'u1'));                                  // no child-path sneak
  denied(await req('PATCH', 'users/u1', { exam: { exam: 'NEET', changes: 1, setAt: TS } }, 'u1'));
  denied(await req('PATCH', 'users/u1', { 'exam/exam': 'NEET' }, 'u1'));
  const r = await req('GET', 'users/u1/exam', undefined, 'u1');
  assert.strictEqual(r.body.exam, 'JEE_ADV'); assert.strictEqual(r.body.changes, 1);
});

test('exam: child-path write cannot change the exam while changes stays 0', async () => {
  ok(await req('PUT', 'users/u1/exam', { exam: 'JEE_MAIN', changes: 0, setAt: TS }, 'u1'));
  denied(await req('PUT', 'users/u1/exam/exam', 'NEET', 'u1'));
  denied(await req('PATCH', 'users/u1/exam', { exam: 'NEET' }, 'u1'));
});

test('exam: cannot be deleted by the user', async () => {
  ok(await req('PUT', 'users/u1/exam', { exam: 'JEE_MAIN', changes: 0, setAt: TS }, 'u1'));
  denied(await req('DELETE', 'users/u1/exam', undefined, 'u1'));
  denied(await req('PUT', 'users/u1/exam', null, 'u1'));
});

test('exam: pre-v7.6 account with a used correction is created already locked', async () => {
  ok(await req('PUT', 'users/u1/exam', { exam: 'NEET', changes: 1, setAt: TS }, 'u1'));
  denied(await req('PUT', 'users/u1/exam', { exam: 'JEE_MAIN', changes: 1, setAt: TS }, 'u1'));
});

test('plan / details / usage stay server-only', async () => {
  denied(await req('PUT', 'users/u1/plan', { plan: 'max', planExpiresAt: 9e15 }, 'u1'));
  denied(await req('PATCH', 'users/u1', { plan: { plan: 'max' } }, 'u1'));
  denied(await req('PUT', 'users/u1/addons/parent', { expiresAt: 9e15 }, 'u1'));   // v7.9 parent add-on: server-only
  denied(await req('PATCH', 'users/u1', { addons: { parent: { expiresAt: 9e15 } } }, 'u1'));
  denied(await req('PUT', 'users/u1/cls', { cls: 'drop', changes: 0 }, 'u1'));   // v8.3 class: server-only (Dropper = both classes)
  denied(await req('PUT', 'users/u1/reminder', { on: true, time: '07:00', tokens: {} }, 'u1'));   // v7.9 reminders: server-only
  denied(await req('PUT', 'reminders/0700/u1', true, 'u1'));
  denied(await req('PUT', 'playPurchases/abc', { uid: 'u1', status: 'granted' }, 'u1'));   // v8.0 Google Play purchases: server-only
  denied(await req('GET', 'playPurchases', undefined, 'u1'));
  denied(await req('PUT', 'appAuthCodes/abc', { uid: 'u1', nonce: 'n', exp: 9e12 }, 'u1'));   // v8.1 app sign-in codes: server-only
  denied(await req('GET', 'appAuthCodes', undefined, 'u1'));
  denied(await req('PUT', 'users/u1/parent/waOptIn', { phoneHash: 'x' }, 'u1'));   // v8.1 WhatsApp opt-in: server-only (the parent opts in via the API)
  denied(await req('GET', 'wa_numbers', undefined, 'u1'));
  denied(await req('PUT', 'adminLog/x', { by: 'u1' }, 'u1'));   // v8.1 admin audit log: server-only writes
  denied(await req('GET', 'adminLog', undefined, 'u1'));
  denied(await req('PUT', 'users/u1/details', { x: 1 }, 'u1'));
  denied(await req('PUT', 'usage/u1', { q: 0 }, 'u1'));
  denied(await req('PUT', 'payments/p1', { ok: true }, 'u1'));
});

test('profile: owner can write valid profile, email must match token', async () => {
  ok(await req('PATCH', 'users/u1/profile', { name: 'A', lastLoginAt: Date.now() - 1000 }, 'u1'));
  denied(await req('PATCH', 'users/u1/profile', { name: 'A', lastLoginAt: Date.now() - 1000, email: 'x@y.z' }, 'u1'));
  denied(await req('PATCH', 'users/u1/profile', { name: 'A', lastLoginAt: Date.now() - 1000, isAdmin: true }, 'u1'));
});

test('v7.7 pyqSolutions: signed-in users read, nobody writes from a client', async () => {
  ok(await req('PUT', 'pyqSolutions/101', { sol: 'Step 1', ans: 3 }, 'owner'));
  const r = await req('GET', 'pyqSolutions/101', undefined, 'alice'); ok(r); assert.strictEqual(r.body.ans, 3);
  denied(await req('GET', 'pyqSolutions/101'));
  denied(await req('PUT', 'pyqSolutions/101', { sol: 'fake', ans: 1 }, 'alice'));
  denied(await req('PUT', 'pyqSolutions/202', { sol: 'new', ans: 2 }, 'alice'));
});

// v8.1 security pass: EVERY top-level path that the rules mark server-only is checked here automatically, so a new
// server-only path cannot be added without being tested; and every users/{uid} child that is server-written.
test('v8.1: every server-only top-level path refuses read and write by a signed-in user', async () => {
  const rules = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'database.rules.json'), 'utf8')).rules;
  const serverOnly = Object.keys(rules).filter((k) => !k.startsWith('.') && rules[k]['.write'] === false && (rules[k]['.read'] === false || /admin === true/.test(String(rules[k]['.read']))));
  assert.ok(serverOnly.length >= 15, 'found ' + serverOnly.length);
  for (const k of serverOnly) {
    denied(await req('GET', k, undefined, 'mallory'));
    denied(await req('PUT', k + '/x', { a: 1 }, 'mallory'));
    denied(await req('PUT', k + '/x', { a: 1 }));
  }
  for (const child of ['plan', 'addons', 'reminder', 'details', 'parent', 'cls']) denied(await req('PUT', `users/mallory/${child}`, { plan: 'pro', planExpiresAt: 9e12 }, 'mallory'));
  denied(await req('PUT', 'users/mallory/age', { dob: '2000-01-01', minor: false }, 'mallory'));   // no rule → root .write false
  denied(await req('GET', 'users/alice', undefined, 'mallory'));
});
