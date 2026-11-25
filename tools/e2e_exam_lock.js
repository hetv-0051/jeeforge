/* v7.6 exam-lock client test. A fake RTDB applies the same lock rule as database.rules.json
   (create once; one rewrite from changes 0 -> 1), so this checks the app's side of the flow:
   sign-up writes the record, a change writes the server first, a 2nd change is refused,
   and on the next login the server exam overrides a tampered local profile.
   Run: NODE_PATH=$(npm root -g) node tools/e2e_exam_lock.js */
const { chromium } = require('playwright'); const fs = require('fs');
const ROOT = require('path').join(__dirname, '..');
const DB = {};   // path -> value
const EXAMS = ['JEE_MAIN', 'JEE_ADV', 'NEET'];
function fakeDb(method, path, body) {
  const m = path.match(/^users\/([^/]+)\/exam$/);
  if (m && method === 'GET') return [200, DB[path] === undefined ? null : DB[path]];
  if (m && method === 'PUT') {
    const cur = DB[path], v = body;
    if (!v || !EXAMS.includes(v.exam) || ![0, 1].includes(v.changes)) return [400, { error: 'invalid' }];
    if (cur && !(cur.changes === 0 && v.changes === 1)) return [401, { error: 'Permission denied' }];
    if (v.setAt && v.setAt['.sv'] === 'timestamp') v.setAt = Date.now();
    DB[path] = v; return [200, v];
  }
  if (method === 'GET') return [200, DB[path] === undefined ? null : DB[path]];
  if (body !== undefined) DB[path] = body;
  return [200, body === undefined ? null : body];
}
let fails = 0;
const check = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info) : '')); if (!cond) fails++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 412, height: 900 } });
  const errs = [];
  await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com/, r => r.abort());
  await ctx.route(/firebasedatabase\.app/, r => {
    const u = new URL(r.request().url()); const path = decodeURIComponent(u.pathname.replace(/^\//, '').replace(/\.json$/, ''));
    let body; try { body = r.request().postData() ? JSON.parse(r.request().postData()) : undefined; } catch (e) {}
    const [st, out] = fakeDb(r.request().method(), path, body);
    r.fulfill({ status: st, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(out) });
  });
  await ctx.route(/api\.jeeforge\.example/, r => { const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' };
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    const u = new URL(r.request().url());
    if (u.pathname === '/plans') return r.fulfill({ headers: H, contentType: 'application/json', body: fs.readFileSync(ROOT + '/backend/plans.config.json') });
    return r.fulfill({ headers: H, contentType: 'application/json', body: '{"allowed":true}' }); });
  await ctx.route(/^https:\/\/jeeforge\.test\//, r => { const u = new URL(r.request().url()); let f = u.pathname === '/' ? '/index.html' : u.pathname;
    if (/vendor\/firebase\/firebase-app-compat/.test(f)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(ROOT + '/tools/fbmock.js', 'utf8') });
    if (/vendor\/firebase\//.test(f)) return r.fulfill({ contentType: 'text/javascript', body: '' });
    const fp = ROOT + f; if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' });
    const ct = f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.json') ? 'application/json' : f.endsWith('.webp') ? 'image/webp' : 'application/octet-stream';
    r.fulfill({ body: fs.readFileSync(fp), contentType: ct }); });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  p.on('dialog', d => d.accept());
  const R = (x, a) => p.evaluate(x, a);
  await p.goto('https://jeeforge.test/'); await p.waitForTimeout(2500);
  await p.click('#auth-more-btn'); await p.click('#tab-signup'); await p.fill('#su-name', 'Lock'); await p.fill('#su-username', 'locktest1'); await p.fill('#su-password', 'goodpass123'); await p.fill('#su-confirm', 'goodpass123');
  await p.click('#signup-form .auth-btn'); await p.waitForTimeout(1500);
  await R(() => { profile.exam = 'JEE_MAIN'; profile.level = 'class12'; profile.name = 'Lock'; finishOnboarding(); document.querySelectorAll('.modal-overlay').forEach(o => o.remove()); });
  await p.waitForTimeout(1200);
  const uid = await R(() => _jfUser.uid); const key = 'users/' + uid + '/exam';
  check('sign-up creates the server record', DB[key] && DB[key].exam === 'JEE_MAIN' && DB[key].changes === 0 && typeof DB[key].setAt === 'number', DB[key]);

  await R(() => jfRequestExamChange('NEET')); await p.waitForTimeout(2000);
  check('first change is written to the server', DB[key].exam === 'NEET' && DB[key].changes === 1, DB[key]);
  check('app switched after the server accepted', await R(() => profile.exam) === 'NEET');

  await R(() => { profile.examChanges = 0; jfRequestExamChange('JEE_ADV'); }); await p.waitForTimeout(1500);   // tampered local counter
  check('second change refused by the server', DB[key].exam === 'NEET' && DB[key].changes === 1, DB[key]);
  check('app stays on the server exam', await R(() => profile.exam) === 'NEET');

  await R((u) => { const k = 'jf_profile_' + u; const pr = JSON.parse(localStorage.getItem(k)); pr.exam = 'JEE_ADV'; pr.examChanges = 0; localStorage.setItem(k, JSON.stringify(pr)); }, uid);
  await p.reload(); await p.waitForTimeout(3500);
  check('server exam overrides a tampered local profile on login', await R(() => profile.exam) === 'NEET', await R(() => [profile.exam, profile.examChanges]));
  check('used correction stays used', await R(() => jfExamChangesLeft()) === 0);

  // Pre-v7.6 account: local profile, no server record -> record created from the local exam on login.
  delete DB[key];
  await R((u) => { const k = 'jf_profile_' + u; const pr = JSON.parse(localStorage.getItem(k)); pr.exam = 'JEE_ADV'; pr.examChanges = 0; localStorage.setItem(k, JSON.stringify(pr)); }, uid);
  await p.reload(); await p.waitForTimeout(3500);
  check('legacy account gets locked to its current exam', DB[key] && DB[key].exam === 'JEE_ADV' && DB[key].changes === 0, DB[key]);

  check('no page errors', errs.length === 0, errs);
  console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
  await b.close(); process.exit(fails ? 1 : 0);
})();
