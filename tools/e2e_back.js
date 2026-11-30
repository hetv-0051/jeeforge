/* v8.2 Back everywhere: browser / phone Back (and Safari swipe-back) closes one layer at a time: pages, tools,
   the question screen, other tabs → Home; at Home it lets you leave. Question screen has a Back button.
   The testing note on sign-in is one line that opens on tap.
   Run: NODE_PATH=$(npm root -g) node tools/e2e_back.js */
const { chromium } = require('playwright'); const fs = require('fs');
const ROOT = require('path').join(__dirname, '..');
let fails = 0;
const check = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 300) : '')); if (!cond) fails++; };
const DASH = { at: Date.now(), totalUsers: 1234, questionsToday: 560, byPlan: { free: 1200, basic: 20, pro: 14 }, dau: { '2026-11-28': 80, '2026-11-29': 95 }, reports: { open: 3 }, revenue: { razorpay: { amount: 1258200 } } };

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 400, height: 860 } });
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
  const vis = (sel) => p.evaluate((s) => { const e = document.querySelector(s); return !!(e && getComputedStyle(e).display !== 'none' && e.getClientRects().length); }, sel);
  await p.goto('https://jeeforge.test/'); await p.waitForTimeout(1500);
  await p.evaluate(() => jfAuthPage('signin')); await p.waitForTimeout(200);
  check('testing note: one closed line on sign-in', await p.evaluate(() => { const d = document.querySelector('#signin-form details.jf-testnote'); return !!d && !d.open && /Testing version/.test(d.querySelector('summary').textContent); }));
  await p.click('#signin-form details.jf-testnote > summary');
  check('testing note: tap opens it (testers sign in, errors, Instagram)', await p.evaluate(() => { const d = document.querySelector('#signin-form details.jf-testnote'); return d.open && /username and password you were given/.test(d.textContent) && !!d.querySelector('a[href*="instagram.com/jeeforge.app"]'); }));
  await p.evaluate(() => jfAuthPage('signup')); await p.waitForTimeout(200);
  await p.goBack(); await p.waitForTimeout(400);
  check('Back on sign-up → sign-in page', await vis('#signin-form') && !(await vis('#signup-form')));
  await p.evaluate(() => jfAuthPage('signup'));
  await p.fill('#su-name', 'Ria'); await p.fill('#su-username', 'ria@x.com'); await p.fill('#su-password', 'goodpass123'); await p.fill('#su-confirm', 'goodpass123');
  await p.click('#su-btn'); await p.waitForTimeout(1500);
  await p.evaluate(() => { profile.exam = 'JEE_MAIN'; selectLevel('class12'); }); if (await p.$('#ob-look-around')) await p.click('#ob-look-around'); await p.waitForTimeout(2500);
  await p.evaluate(() => { switchTab('practice'); jfOpenTestPicker(); }); await p.waitForTimeout(500);
  check('Take a test is a full page', await vis('#jfx-testpick.jf-page'));
  await p.goBack(); await p.waitForTimeout(500);
  check('Back closes Take a test, app still open', !(await p.$('#jfx-testpick')) && await vis('#main-app') && p.url().startsWith('https://jeeforge.test/'));
  await p.evaluate(() => startPractice()); await p.waitForTimeout(800);
  check('question screen has a Back button', await vis('#practice-quiz .jf-quiz-back'));
  await p.goBack(); await p.waitForTimeout(600);
  check('Back leaves the question screen', !(await vis('#practice-quiz')) && await vis('#main-app'));
  await p.evaluate(() => { document.querySelectorAll('.modal-overlay').forEach((o) => o.remove()); openFlashcards('physics', null); }); await p.waitForTimeout(600);
  const fcOpen = await vis('#fc-screen');
  await p.goBack(); await p.waitForTimeout(500);
  check('Back closes flashcards', fcOpen && !(await vis('#fc-screen')));
  await p.evaluate(() => switchTab('notes')); await p.waitForTimeout(300);
  await p.goBack(); await p.waitForTimeout(500);
  check('Back on another tab → Home', await p.evaluate(() => navTab === 'home'));
  check('at Home nothing left to close (Back may leave)', await p.evaluate(() => jfGoBack() === false));
  check('no page errors', errs.length === 0, errs);
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
