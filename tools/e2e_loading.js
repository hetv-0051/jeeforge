/* v8.1 loading screens: book art + a shuffled light-hearted line; ≥5 s on sign-up / sign-in, closes at once on an error;
   short ones for practice / mocks; the same line never twice in a row.
   Run: NODE_PATH=$(npm root -g) node tools/e2e_loading.js */
const { chromium } = require('playwright'); const fs = require('fs');
const ROOT = require('path').join(__dirname, '..');
let fails = 0;
const check = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 300) : '')); if (!cond) fails++; };
const DASH = { at: Date.now(), totalUsers: 1234, questionsToday: 560, byPlan: { free: 1200, basic: 20, pro: 14 }, dau: { '2026-11-28': 80, '2026-11-29': 95 }, reports: { open: 3 }, revenue: { razorpay: { amount: 1258200 } } };

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 400, height: 860 } });
  await ctx.addInitScript(() => { window.JF_LOADER_TEST = true; });
  await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com|razorpay\.com/, (r) => r.abort());
  await ctx.route(/firebasedatabase\.app|firebaseio\.com/, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: 'null' }));
  await ctx.route(/api\.jeeforge\.example/, (r) => { const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' };
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    const u = new URL(r.request().url());
    if (u.pathname === '/plans') return r.fulfill({ headers: H, contentType: 'application/json', body: fs.readFileSync(ROOT + '/backend/plans.config.json') });
    r.fulfill({ headers: H, contentType: 'application/json', body: '{"allowed":true}' }); });
  await ctx.route(/^https:\/\/jeeforge\.test\//, (r) => { const u = new URL(r.request().url()); const f = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname);
    if (/vendor\/firebase\/firebase-app-compat/.test(f)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(ROOT + '/tools/fbmock.js', 'utf8') });
    if (/vendor\/firebase\//.test(f)) return r.fulfill({ contentType: 'text/javascript', body: '' });
    const fp = ROOT + f; if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ body: fs.readFileSync(fp), contentType: f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'application/json' }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
  const vis = () => p.evaluate(() => { const e = document.getElementById('jf-loading'); return !!(e && e.classList.contains('on') && getComputedStyle(e).display !== 'none'); });
  const line = () => p.evaluate(() => (document.querySelector('#jf-loading .jf-loading-line') || {}).textContent || '');
  await p.goto('https://jeeforge.test/'); await p.waitForTimeout(1500);
  // error → closes at once, message visible
  await p.click('#auth-new-btn'); await p.fill('#su-name', 'Ria'); await p.fill('#su-username', 'ria@x.com'); await p.fill('#su-password', 'goodpass123'); await p.fill('#su-confirm', 'different1');
  await p.click('#su-btn'); await p.waitForTimeout(350);
  check('sign-up error: loader closed at once, message shown', !(await vis()) && /not the same/.test(await p.textContent('#signup-form .auth-msg')));
  // v8.3: the loader stays until the work is done and the next screen shows (not a fixed time)
  await p.fill('#su-confirm', 'goodpass123'); await p.click('#su-btn'); await p.waitForTimeout(120);
  const L = await p.evaluate(() => jfLoading.lines);
  const l1 = await line();
  check('sign-up: loader with book art and a sign-up line', (await vis()) && !!(await p.$('#jf-loading .jfl-book')) && L.signup.includes(l1), l1);
  let gone = 0; for (let i = 0; i < 60 && (await vis()); i++) { await p.waitForTimeout(100); gone += 100; }
  const ob = await p.evaluate(() => { const e = document.getElementById('onboarding'); return !!(e && e.classList.contains('active')); });
  check('sign-up: loader stays until the next screen (onboarding) is showing, then closes', !(await vis()) && ob, { gone, ob });
  await p.evaluate(() => { profile.exam = 'JEE_MAIN'; selectLevel('class12'); }); if (await p.$('#ob-look-around')) await p.click('#ob-look-around'); await p.waitForTimeout(2500);
  // practice: short loader, shuffled lines
  const seen = [];
  for (let i = 0; i < 4; i++) { await p.evaluate(() => startPractice()); await p.waitForTimeout(150); seen.push(await line()); check('practice #' + (i + 1) + ': loader shows a practice line', (await vis()) && L.practice.includes(seen[i]), seen[i]); await p.waitForTimeout(1700); }
  await p.waitForTimeout(800);
  check('practice: closes once the question screen is showing', !(await vis()) && await p.evaluate(() => { const e = document.getElementById('practice-quiz'); return !!(e && getComputedStyle(e).display !== 'none'); }));
  check('practice: never the same line twice in a row', seen.every((x, i) => i === 0 || x !== seen[i - 1]), seen);
  check('no page errors', errs.length === 0, errs);
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
