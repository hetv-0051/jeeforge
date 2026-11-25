'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const config = require('../plans.config.json');
const { createApp } = require('../app');
const { officialAnswer, parseFinal, matches } = require('../lib/pyqsol');
const { FakeDb, FakeRazorpay, FakeAuth } = require('./fakes');
const T = Date.UTC(2026, 10, 25, 6);
const quiet = { error() {}, warn() {}, info() {}, log() {} };

test('pyq answers: official key parsing and FINAL matching', () => {
  assert.deepEqual(officialAnswer({ type: 'mcq', a: 2, img: 1 }), { kind: 'mcq', value: 3 }, 'stored keys are 0-based');
  assert.deepEqual(officialAnswer({ type: 'mcq', a: 0 }), { kind: 'mcq', value: 1 });
  assert.deepEqual(officialAnswer({ type: 'mcq', a: 'B' }), { kind: 'mcq', value: 2 });
  assert.deepEqual(officialAnswer({ type: 'num', a: 11 }), { kind: 'num', ranges: [[11, 11]] });
  assert.deepEqual(officialAnswer({ type: 'num', a: { min: 2.4, max: 2.6 } }), { kind: 'num', ranges: [[2.4, 2.6]] });
  assert.deepEqual(officialAnswer({ type: 'num', a: { any: [[1, 1], [3, 3]] } }), { kind: 'num', ranges: [[1, 1], [3, 3]] });
  assert.equal(officialAnswer({ type: 'multi', a: [0, 1, 3] }), null);
  assert.equal(officialAnswer({ type: 'match', a: 2 }), null);
  assert.equal(parseFinal('steps\nFINAL: (3)', 'mcq'), 3);
  assert.equal(parseFinal('FINAL: option C', 'mcq'), 3);
  assert.equal(parseFinal('FINAL: 12.49', 'num'), 12.49);
  assert.equal(parseFinal('no final line', 'mcq'), null);
  assert.ok(matches({ kind: 'num', ranges: [[12.5, 12.5]] }, 12.49));
  assert.ok(matches({ kind: 'num', ranges: [[2.4, 2.6]] }, 2.55));
  assert.ok(!matches({ kind: 'num', ranges: [[11, 11]] }, 12));
  assert.ok(!matches({ kind: 'mcq', value: 3 }, 2));
});

function site(answerFromAi) {
  const sent = [];
  const files = {
    '/data/pyq/index.json': { papers: [{ id: 'JEE_MAIN_2024_Jan27_S1', file: 'JEE_MAIN/2024_Jan27_S1.json', label: 'JEE Main 2024 · 27 Jan · Shift 1' }] },
    '/data/pyq/JEE_MAIN/2024_Jan27_S1.json': { questions: [
      { id: 101, qno: 5, type: 'mcq', a: 2, img: 1, q: '', fig: ['/data/pyq/img/main/x_5.webp'] },
      { id: 102, qno: 6, type: 'multi', a: [0, 2], q: 'Pick all' }] }
  };
  const fetchImpl = async (url, opts) => {
    if (url.startsWith('https://api.groq.com')) {
      sent.push(JSON.parse(opts.body));
      return { ok: true, json: async () => ({ choices: [{ message: { content: 'Step 1: use energy.\nStep 2: solve.\nFINAL: ' + answerFromAi() } }] }) };
    }
    const path = url.replace('https://site.test', '');
    if (path.endsWith('.webp')) return { ok: true, headers: { get: () => 'image/webp' }, arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer };
    if (files[path]) return { ok: true, json: async () => files[path] };
    return { ok: false, status: 404, json: async () => ({}) };
  };
  return { fetchImpl, sent };
}

test('HTTP: /ai/pyq-solution keeps only answers that match the key, caches them, refunds the rest', async () => {
  let ans = '(2)';
  const { fetchImpl, sent } = site(() => ans);
  const db = new FakeDb({ users: { s1: { age: { dob: '2000-01-01', minor: false } }, s2: { age: { dob: '2000-01-01', minor: false } } } });
  const app = createApp({ db, auth: new FakeAuth(), rzp: new FakeRazorpay(), config, now: () => T, log: quiet, env: { GROQ_API_KEY: 'k', PUBLIC_SITE_URL: 'https://site.test' }, fetchImpl });
  const srv = app.listen(0); const base = `http://127.0.0.1:${srv.address().port}`;
  const ask = (uid, body) => fetch(base + '/ai/pyq-solution', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok_' + uid }, body: JSON.stringify(body) });
  const left = async (uid) => (await (await fetch(base + '/usage/today', { headers: { Authorization: 'Bearer tok_' + uid } })).json()).aiLeft;
  const Q = { pid: 'JEE_MAIN_2024_Jan27_S1', qid: '101' };
  try {
    // wrong final answer → not kept, doubt refunded
    let r = await (await ask('s1', Q)).json();
    assert.equal(r.verified, false); assert.equal(await left('s1'), 3);
    assert.equal((await db.ref('pyqSolutions/101').get()).val(), null);
    // the AI was not told the answer, and got the question image
    const user = sent[0].messages[1].content;
    assert.ok(!JSON.stringify(sent[0]).includes('official answer'));
    assert.ok(user.some((p) => p.type === 'image_url' && p.image_url.url.startsWith('data:image/webp;base64,')));
    // right answer → kept and returned
    ans = '(3)';
    r = await (await ask('s1', Q)).json();
    assert.match(r.sol, /Step 1/); assert.ok(!/FINAL/.test(r.sol)); assert.equal(await left('s1'), 2);
    const saved = (await db.ref('pyqSolutions/101').get()).val();
    assert.equal(saved.ans, 3); assert.equal(saved.pid, Q.pid);
    // another student gets the cached copy: no AI call, no doubt used
    const calls = sent.length;
    r = await (await ask('s2', Q)).json();
    assert.equal(r.cached, true); assert.equal(sent.length, calls); assert.equal(await left('s2'), 3);
    // unsupported type and bad ids
    assert.equal((await ask('s2', { pid: Q.pid, qid: '102' })).status, 422);
    assert.equal(await left('s2'), 3, '422 refunded');
    assert.equal((await ask('s2', { pid: '../x', qid: '1' })).status, 400);
    assert.equal((await ask('s2', { pid: Q.pid, qid: '999' })).status, 404);
  } finally { srv.close(); }
});
