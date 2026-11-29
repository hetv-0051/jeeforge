/* v7.6.1: the API as a Netlify Function (netlify-handler.js) — routing under /v1, raw-body webhook signature, unconfigured → 503. */
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const { FakeDb, FakeRazorpay, FakeAuth } = require('./fakes');
const config = require('../plans.config.json');
const { makeHandler, handler, envWithDefaults } = require('../netlify-handler');
const quiet = { error() {}, info() {}, warn() {} };
const ev = (method, path, body, headers) => ({ httpMethod: method, path, headers: Object.assign({ host: 'jeeforge.netlify.app' }, headers || {}), multiValueHeaders: {}, queryStringParameters: null, body: body || null, isBase64Encoded: false, requestContext: { identity: { sourceIp: '1.2.3.4' } } });
test('netlify function: /v1 routes, webhook signature on the raw body', async () => {
  const env = envWithDefaults({ URL: 'https://jeeforge.netlify.app', RAZORPAY_WEBHOOK_SECRET: 'whsec' });
  assert.strictEqual(env.ALLOWED_ORIGINS, 'https://jeeforge.netlify.app');
  assert.strictEqual(env.PUBLIC_SITE_URL, 'https://jeeforge.netlify.app');
  const h = makeHandler({ db: new FakeDb({}), auth: new FakeAuth(), rzp: new FakeRazorpay(), config, env, log: quiet });
  const r1 = await h(ev('GET', '/v1/health'), {});
  assert.strictEqual(r1.statusCode, 200); assert.deepStrictEqual(JSON.parse(r1.body), { ok: true });
  assert.strictEqual((await h(ev('GET', '/.netlify/functions/api/health'), {})).statusCode, 200);
  const plans = await h(ev('GET', '/v1/plans', null, { origin: 'https://jeeforge.netlify.app' }), {});
  assert.strictEqual(plans.statusCode, 200); assert.ok(JSON.parse(plans.body).plans.pro);
  const body = JSON.stringify({ event: 'payment.failed', payload: { payment: { entity: { id: 'pay_x', order_id: 'order_x', status: 'failed', amount: 100, currency: 'INR' } } } });
  const sig = crypto.createHmac('sha256', 'whsec').update(body).digest('hex');
  assert.strictEqual((await h(ev('POST', '/v1/razorpay-webhook', body, { 'content-type': 'application/json', 'x-razorpay-signature': 'bad' }), {})).statusCode, 400);
  const ok = await h(ev('POST', '/v1/razorpay-webhook', body, { 'content-type': 'application/json', 'x-razorpay-signature': sig }), {});
  assert.strictEqual(ok.statusCode, 200, ok.body);
  assert.strictEqual((await h(ev('POST', '/v1/create-order', '{}', { 'content-type': 'application/json' }), {})).statusCode, 401);
});
test('netlify function: missing keys → 503, names logged, no values', async () => {
  const saved = { ...process.env }; const logs = []; const orig = console.error; console.error = (...a) => logs.push(a.join(' '));
  for (const k of ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'FIREBASE_SERVICE_ACCOUNT_JSON', 'FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY']) delete process.env[k];
  try {
    const r = await handler(ev('GET', '/v1/health'), {});
    assert.strictEqual(r.statusCode, 503);
    assert.match(logs.join("\n"), /not configured: FIREBASE_SERVICE_ACCOUNT_JSON/); assert.doesNotMatch(logs.join("\n"), /RAZORPAY/, "Razorpay keys are optional");
  } finally { console.error = orig; Object.assign(process.env, saved); }
});
