/* Premium-content gate (netlify/edge-functions/gate/core.mjs). Real RS256 tokens signed with a test key; JWKS + RTDB are mocked. */
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');

const PROJECT = 'jeeforge-v-8bf02';
const DB = 'https://db.test';
const SECRET = 'x'.repeat(40);
let G, KEY, KID = 'kid1', NOW = Date.UTC(2026, 10, 22, 12);
const DAY = 86400000;
const b64u = (buf) => Buffer.from(buf).toString('base64url');

async function sign(payload, opts = {}) {
  const h = b64u(JSON.stringify({ alg: 'RS256', kid: opts.kid || KID, typ: 'JWT' }));
  const p = b64u(JSON.stringify(payload));
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', (opts.key || KEY).privateKey, new TextEncoder().encode(h + '.' + p));
  return h + '.' + p + '.' + b64u(sig);
}
function claims(uid, over) {
  const t = Math.floor(NOW / 1000);
  return Object.assign({ iss: 'https://securetoken.google.com/' + PROJECT, aud: PROJECT, sub: uid, user_id: uid, iat: t - 60, auth_time: t - 60, exp: t + 3000 }, over || {});
}
// uid → { plan, exam }
const USERS = {
  // v8.3: the Advanced section is for JEE Advanced students on Plus or Pro (pro_main is a JEE Advanced student despite the old name)
  pro_main: { plan: { plan: 'pro', planExpiresAt: NOW + 30 * DAY }, exam: { exam: 'JEE_ADV', changes: 0, setAt: 1 } },
  basic_adv: { plan: { plan: 'basic', planExpiresAt: NOW + 30 * DAY }, exam: { exam: 'JEE_ADV', changes: 0, setAt: 1 } },
  pro_jeemain: { plan: { plan: 'pro', planExpiresAt: NOW + 30 * DAY }, exam: { exam: 'JEE_MAIN', changes: 0, setAt: 1 } },
  pro_adv:  { plan: { plan: 'max', planExpiresAt: NOW + 30 * DAY }, exam: { exam: 'JEE_ADV', changes: 1, setAt: 1 } },
  pro_neet: { plan: { plan: 'pro', planExpiresAt: NOW + 2 * 3600000 }, exam: { exam: 'NEET', changes: 0, setAt: 1 } },
  basic:    { plan: { plan: 'basic', planExpiresAt: NOW + 30 * DAY }, exam: { exam: 'JEE_MAIN', changes: 0, setAt: 1 } },
  free:     { plan: null, exam: { exam: 'JEE_ADV', changes: 0, setAt: 1 } },
  expired:  { plan: { plan: 'pro', planExpiresAt: NOW - 1 }, exam: { exam: 'JEE_MAIN', changes: 0, setAt: 1 } },
  noexam:   { plan: { plan: 'pro', planExpiresAt: NOW + DAY }, exam: null }
};
let dbDown = false, dbCalls = 0;
async function fakeFetch(url) {
  if (url.startsWith('https://www.googleapis.com/')) {
    const jwk = await crypto.subtle.exportKey('jwk', KEY.publicKey);
    return new Response(JSON.stringify({ keys: [Object.assign(jwk, { kid: KID, alg: 'RS256', use: 'sig' })] }), { headers: { 'cache-control': 'public, max-age=20000' } });
  }
  const m = /^https:\/\/db\.test\/users\/([^/]+)\/(plan|exam)\.json\?auth=(.+)$/.exec(url);
  if (!m) return new Response('no', { status: 404 });
  dbCalls++;
  if (dbDown) return new Response('{"error":"x"}', { status: 500 });
  const u = USERS[m[1]];
  return new Response(JSON.stringify(u ? u[m[2]] : null));
}
const env = { secret: SECRET, projectId: PROJECT, dbUrl: DB };
const deps = { fetch: fakeFetch, now: () => NOW };
const run = (p, auth, cookie, e) => G.decide({ path: p, authorization: auth, cookieHeader: cookie }, e || env, deps);
const bearer = async (uid, over) => 'Bearer ' + await sign(claims(uid, over));
const cookieOf = (d) => d.setCookie.split(';')[0];

test.before(async () => {
  G = await import(path.join(__dirname, '../../netlify/edge-functions/gate/core.mjs'));
  KEY = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
});
test.beforeEach(() => { dbDown = false; G._resetJwksCache(); });

test('gate: MIN_PLAN matches plans.config.json (pyq_jee_advanced)', () => {
  const cfg = require('../plans.config.json');
  assert.strictEqual(G.MIN_PLAN, cfg.features.pyq_jee_advanced);
  assert.deepStrictEqual(Object.keys(G.PLAN_RANK).sort(), Object.keys(cfg.plans).sort());
  for (const k in cfg.plans) assert.strictEqual(G.PLAN_RANK[k], cfg.plans[k].rank);
});

test('gate: classify — public, gated, and sneaky paths', () => {
  const c = G.classify;
  for (const p of ['/data/pyq/index.json', '/data/pyq/practice_MAIN.json', '/data/pyq/practice_NEET.json', '/data/pyq/JEE_MAIN/2024_x.json',
    '/data/pyq/NEET/2023.json', '/data/pyq/img/main/1.webp', '/data/pyq/img/neet/2.webp', '/index.html', '/app.js']) assert.strictEqual(c(p), 'public', p);
  for (const p of ['/data/pyq/JEE_ADV/2023_P1.json', '/data/pyq/practice_ADV.json', '/data/pyq/practice_JEE.json',
    '/data/pyq/jee_adv/2023_P1.json', '/data/pyq/JEE%5FADV/2023_P1.json', '/data//pyq/JEE_ADV/x.json', '/DATA/PYQ/JEE_ADV/x.json']) assert.strictEqual(c(p), 'adv', p);
  assert.strictEqual(c('/data/pyq/practice_JEE_PC.json'), 'pc');
  for (const p of ['/data/pyq/img/adv/a2023_1_1.webp', '/data/pyq/img/advold/x.webp', '/data/pyq/fig/a.webp', '/data/pyq/new_pack.json'])
    assert.strictEqual(c(p), 'img', p);
  for (const p of ['/data/pyq/img/main/../adv/a.webp', '/data/pyq/img/main/%2E%2E/adv/a.webp', '/data/pyq/img/main/..%2Fadv/a.webp', '/data/pyq/%E0%A4%A.json'])
    assert.strictEqual(c(p), 'bad', p);
  assert.strictEqual(c('/api/gate'), 'ping');
  // v8.1 security pass: more unusual spellings of gated paths must never come out "public" (they fail closed).
  for (const p of ['/data/pyq/./JEE_ADV/x.json', '/data/pyq\\JEE_ADV/x.json', '/data/pyq/JEE_ADV%2Fx.json', '/data/pyq/JEE_ADV./x.json', '/data/pyq/practice_ADV.json;x',
    '/data/pyq/practice_ADV.json%00', '/data/pyq/practice_adv.JSON', '/data/pyq/JEE_ADV', '/data/pyq/JEE_ADV/', '/data/pyq/%4AEE_ADV/x.json', '/data/pyq/img/ADV/a.webp',
    '/./data/pyq/JEE_ADV/x.json', '/data/pyq/practice_ADV.json/', '/data/pyq//practice_ADV.json'])
    assert.notStrictEqual(c(p), 'public', p);
});

test('gate: public files need nothing', async () => {
  assert.deepStrictEqual(await run('/data/pyq/practice_MAIN.json'), { allow: true });
  assert.deepStrictEqual(await run('/data/pyq/img/main/1.webp', null, null, {}), { allow: true });   // even unconfigured
});

test('gate: fails closed without a secret', async () => {
  const d = await run('/data/pyq/practice_ADV.json', await bearer('pro_main'), null, { projectId: PROJECT, dbUrl: DB });
  assert.strictEqual(d.allow, false); assert.strictEqual(d.status, 503);
  const d2 = await run('/data/pyq/practice_ADV.json', await bearer('pro_main'), null, Object.assign({}, env, { secret: 'short' }));
  assert.strictEqual(d2.status, 503);
});

test('gate: no token, bad tokens', async () => {
  assert.strictEqual((await run('/data/pyq/practice_ADV.json')).status, 401);
  assert.strictEqual((await run('/data/pyq/img/adv/a.webp')).status, 401);
  assert.strictEqual((await run('/data/pyq/practice_ADV.json', 'Bearer abc.def.ghi')).status, 401);
  assert.strictEqual((await run('/data/pyq/practice_ADV.json', await bearer('pro_main', { aud: 'other' }))).status, 401);
  assert.strictEqual((await run('/data/pyq/practice_ADV.json', await bearer('pro_main', { iss: 'https://evil' }))).status, 401);
  assert.strictEqual((await run('/data/pyq/practice_ADV.json', await bearer('pro_main', { exp: Math.floor(NOW / 1000) - 1 }))).status, 401);
  assert.strictEqual((await run('/data/pyq/practice_ADV.json', await bearer('../x'))).status, 401);
  const other = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  assert.strictEqual((await run('/data/pyq/practice_ADV.json', 'Bearer ' + await sign(claims('pro_main'), { key: other }))).status, 401);   // forged signature
  assert.strictEqual((await run('/data/pyq/practice_ADV.json', 'Bearer ' + await sign(claims('pro_main'), { kid: 'nope' }))).status, 401);
  const parts = (await sign(claims('free'))).split('.');   // swap in another user's payload under a valid signature
  const forged = parts[0] + '.' + b64u(JSON.stringify(claims('pro_main'))) + '.' + parts[2];
  assert.strictEqual((await run('/data/pyq/practice_ADV.json', 'Bearer ' + forged)).status, 401);
});

test('gate: plan rules (free, expired, no exam record → 403; JEE Main students → not for your exam)', async () => {
  for (const u of ['free', 'expired', 'noexam']) {
    const d = await run('/data/pyq/practice_ADV.json', await bearer(u));
    assert.strictEqual(d.allow, false, u); assert.strictEqual(d.status, 403, u);
  }
  for (const u of ['basic', 'pro_jeemain']) {
    const d = await run('/data/pyq/practice_ADV.json', await bearer(u));
    assert.strictEqual(d.allow, false, u + ': JEE Main students have no Advanced section'); assert.strictEqual(d.status, 403, u);
  }
});

test('gate: JEE Advanced student on Plus or Pro gets Advanced, not the NEET pack', async () => {
  for (const u of ['pro_main', 'pro_adv', 'basic_adv']) {
    for (const p of ['/data/pyq/practice_ADV.json', '/data/pyq/JEE_ADV/2023_P1.json', '/data/pyq/img/adv/a.webp', '/data/pyq/fig/x.webp', '/api/gate'])
      assert.strictEqual((await run(p, await bearer(u))).allow, true, u + ' ' + p);
    const d = await run('/data/pyq/practice_JEE_PC.json', await bearer(u));
    assert.strictEqual(d.status, 403); assert.strictEqual(d.body.error, 'not_for_your_exam');
  }
});

test('gate: Pro NEET student gets JEE Phy/Chem pack and images, not Advanced papers', async () => {
  assert.strictEqual((await run('/data/pyq/practice_JEE_PC.json', await bearer('pro_neet'))).allow, true);
  assert.strictEqual((await run('/data/pyq/img/advold/x.webp', await bearer('pro_neet'))).allow, true);
  assert.strictEqual((await run('/data/pyq/JEE_ADV/2023_P1.json', await bearer('pro_neet'))).status, 403);
  assert.strictEqual((await run('/data/pyq/practice_ADV.json', await bearer('pro_neet'))).status, 403);
});

test('gate: cookie lets images load, is scoped, signed and short-lived', async () => {
  const d = await run('/data/pyq/practice_ADV.json', await bearer('pro_main'));
  assert.match(d.setCookie, /^jf_gate=[^;]+; Path=\/data\/pyq; Max-Age=21600; HttpOnly; Secure; SameSite=Strict$/);
  const ck = cookieOf(d);
  dbCalls = 0;
  assert.strictEqual((await run('/data/pyq/img/adv/a.webp', null, 'x=1; ' + ck)).allow, true);
  assert.strictEqual((await run('/data/pyq/JEE_ADV/2023_P1.json', null, ck)).allow, true);
  assert.strictEqual(dbCalls, 0, 'cookie path makes no DB calls');
  assert.strictEqual((await run('/data/pyq/practice_JEE_PC.json', null, ck)).status, 403);
  // tampered body / signature
  const [name, val] = ck.split('='); const [body, sig] = val.split('.');
  const evil = Buffer.from(JSON.stringify({ u: 'x', s: 'pc', e: NOW + DAY })).toString('base64url');
  assert.strictEqual((await run('/data/pyq/practice_JEE_PC.json', null, name + '=' + evil + '.' + sig)).status, 401);
  assert.strictEqual((await run('/data/pyq/img/adv/a.webp', null, name + '=' + body + '.' + sig.slice(0, -2) + 'AA')).status, 401);
  // a cookie signed with another secret
  const other = await G.makeCookie('y'.repeat(40), 'pro_main', 'adv', NOW + DAY);
  assert.strictEqual((await run('/data/pyq/img/adv/a.webp', null, 'jf_gate=' + other)).status, 401);
  // expiry: never longer than the plan
  const dn = await run('/data/pyq/practice_JEE_PC.json', await bearer('pro_neet'));
  assert.match(dn.setCookie, /Max-Age=7200;/);
  const later = { fetch: fakeFetch, now: () => NOW + 7200001 };
  assert.strictEqual((await G.decide({ path: '/data/pyq/img/adv/a.webp', cookieHeader: cookieOf(dn) }, env, later)).status, 401);
});

test('gate: DB or Google keys down → 503, never open', async () => {
  dbDown = true;
  assert.strictEqual((await run('/data/pyq/practice_ADV.json', await bearer('pro_main'))).status, 503);
  dbDown = false; G._resetJwksCache();
  const deadJwks = { fetch: async (u) => u.includes('googleapis') ? new Response('x', { status: 500 }) : fakeFetch(u), now: () => NOW };
  assert.strictEqual((await G.decide({ path: '/data/pyq/practice_ADV.json', authorization: await bearer('pro_main') }, env, deadJwks)).status, 503);
});
