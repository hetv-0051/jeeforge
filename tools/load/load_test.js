/* v8.1 load test (no extra packages). Each virtual user does: GET /plans → POST /usage/question → POST /ai/chat,
   in a loop, for the given time. Reports p50 / p95 / p99 latency, errors and requests per second per route.
   Modes:
     local (default):  node tools/load/load_test.js --users 50,200,500 --seconds 20
        runs the real backend/app.js in this process with fake Firebase (DB_MS delay per read/write, default 25 ms)
        and a fake AI (AI_MS, default 900 ms). Measures OUR code: routing, auth check, rate limits, quotas.
     staging:          node tools/load/load_test.js --url https://deploy-preview-123--jeeforge.netlify.app/v1 --token <Firebase ID token> --users 50,200
        hits a STAGING deploy (Netlify deploy preview with a mock AI key). Never point it at production without the
        owner's OK: --url must not be the live site unless --i-know-this-is-production is given.
   --think <ms>: pause between rounds (default 350 = stress; 4000 ≈ a fast student). Output: tools/load/results-<mode>-think<ms>.json (and the summary printed). See audit/load_test.md. */
const http = require('http'), https = require('https'), path = require('path'), fs = require('fs');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const USERS = String(arg('users', '50,200,500')).split(',').map(Number), SECONDS = Number(arg('seconds', 20));
const THINK = Number(arg('think', 350)), URL_ = arg('url', ''), TOKEN = arg('token', ''), DB_MS = Number(process.env.DB_MS || 25), AI_MS = Number(process.env.AI_MS || 900);
if (URL_ && /jeeforge\.netlify\.app\/?/.test(URL_) && !/deploy-preview|--/.test(URL_) && !process.argv.includes('--i-know-this-is-production')) {
  console.error('Refusing to load-test the live site. Use a deploy preview URL.'); process.exit(2);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pct = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p / 100 * s.length))]; };

async function localServer() {
  const ROOT = path.join(__dirname, '..', '..');
  const { createApp } = require(ROOT + '/backend/app');
  const { FakeDb, FakeRazorpay } = require(ROOT + '/backend/test/fakes');
  const config = require(ROOT + '/backend/plans.config.json');
  const db = new FakeDb(); const realRef = db.ref.bind(db); let dbOps = 0;
  db.ref = (p) => { const r = realRef(p); const wrap = (f) => async (...a) => { dbOps++; await sleep(DB_MS); return f(...a); }; return { ...r, get: wrap(r.get), set: wrap(r.set), update: wrap(r.update), transaction: wrap(r.transaction), child: (c) => db.ref(p + '/' + c) }; };
  const auth = { verifyIdToken: async (t) => { await sleep(2); if (!/^tok_/.test(t)) throw new Error('bad'); return { uid: t.slice(4) }; }, createCustomToken: async (u) => 'c_' + u, deleteUser: async () => {} };
  const fetchImpl = async (u) => { if (/groq|openai|api\./.test(String(u))) { await sleep(AI_MS); return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'Chapter: Kinematics\nAnswer.' } }] }) }; } return { ok: false, status: 404, json: async () => ({}) }; };
  const app = createApp({ db, auth, rzp: new FakeRazorpay(), config, env: { GROQ_API_KEY: 'mock' }, log: { log() {}, error() {} }, fetchImpl });
  const srv = await new Promise((res) => { const s = app.listen(0, '127.0.0.1', () => res(s)); });
  return { base: 'http://127.0.0.1:' + srv.address().port, close: () => srv.close(), dbOps: () => dbOps,
    seedUser: (uid) => db._set(['users', uid, 'age'], { dob: '2000-01-01', minor: false, setAt: 1 }) };   // adult: AI allowed
}

function req(base, method, p, body, token, agent, ip) {
  return new Promise((resolve) => {
    const u = new URL(base.replace(/\/$/, '') + p); const lib = u.protocol === 'https:' ? https : http; const t0 = process.hrtime.bigint();
    const data = body ? JSON.stringify(body) : null;
    const r = lib.request(u, { method, agent, headers: Object.assign({ 'Content-Type': 'application/json', 'X-Forwarded-For': ip || '10.0.0.1' }, token ? { Authorization: 'Bearer ' + token } : {}, data ? { 'Content-Length': Buffer.byteLength(data) } : {}) }, (res) => {
      res.resume(); res.on('end', () => resolve({ ms: Number(process.hrtime.bigint() - t0) / 1e6, status: res.statusCode }));
    });
    r.on('error', () => resolve({ ms: Number(process.hrtime.bigint() - t0) / 1e6, status: 0 }));
    r.setTimeout(30000, () => { r.destroy(); });
    if (data) r.write(data); r.end();
  });
}

async function run(base, users, seconds, tokenFor, seed) {
  const lib = base.startsWith('https') ? https : http; const agent = new lib.Agent({ keepAlive: true, maxSockets: users });
  const stats = {}; const add = (k, x) => { const s = stats[k] = stats[k] || { lat: [], errors: 0, codes: {} }; s.lat.push(x.ms); s.codes[x.status] = (s.codes[x.status] || 0) + 1; if (x.status === 0 || x.status >= 500) s.errors++; };
  const end = Date.now() + seconds * 1000; const t0 = Date.now();
  await Promise.all(Array.from({ length: users }, async (_, i) => {
    const tok = tokenFor(i); if (seed) seed(tok.slice(4)); const ip = '10.' + ((i >> 16) & 255) + '.' + ((i >> 8) & 255) + '.' + (i & 255); let qn = 0;   // one IP per user (as on phones)
    while (Date.now() < end) {
      add('GET /plans', await req(base, 'GET', '/plans', null, '', agent, ip));
      add('POST /usage/question', await req(base, 'POST', '/usage/question', { mode: 'practice', questionId: 1000 + (qn++) }, tok, agent, ip));
      add('POST /ai/chat', await req(base, 'POST', '/ai/chat', { messages: [{ role: 'user', content: 'What is a projectile?' }] }, tok, agent, ip));
      await sleep(THINK * (0.6 + Math.random() * 0.8));   // think time between actions (--think ms, ±40 %)
    }
  }));
  agent.destroy();
  const secs = (Date.now() - t0) / 1000;
  return Object.fromEntries(Object.entries(stats).map(([k, s]) => [k, { requests: s.lat.length, rps: +(s.lat.length / secs).toFixed(1), p50: +pct(s.lat, 50).toFixed(1), p95: +pct(s.lat, 95).toFixed(1), p99: +pct(s.lat, 99).toFixed(1), errors5xx: s.errors, codes: s.codes }]));
}

(async () => {
  const local = !URL_; const srv = local ? await localServer() : null; const base = local ? srv.base : URL_;
  const out = { thinkMs: THINK, mode: local ? 'local' : 'staging', base: local ? 'in-process backend/app.js' : URL_, dbMs: local ? DB_MS : null, aiMs: local ? AI_MS : null, seconds: SECONDS, runs: {} };
  for (const u of USERS) {
    const before = local ? srv.dbOps() : 0;
    out.runs[u] = await run(base, u, SECONDS, (i) => (local ? 'tok_load' + u + '_' + i : TOKEN), local ? srv.seedUser : null);
    if (local) out.runs[u].dbOps = srv.dbOps() - before;
    console.log('users ' + u + ': ' + JSON.stringify(out.runs[u]));
  }
  if (srv) srv.close();
  fs.writeFileSync(path.join(__dirname, 'results-' + out.mode + '-think' + THINK + '.json'), JSON.stringify(out, null, 1));
})();
