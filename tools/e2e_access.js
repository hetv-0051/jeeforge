/* v7.7 access test: website purchase → app unlock, paid features online-only, XP levels.
   Run: NODE_PATH=$(npm root -g) node tools/e2e_access.js */
const { chromium } = require('playwright'); const fs = require('fs');
const ROOT = require('path').join(__dirname, '..');
const BAD = /₹|\bupgrade\b|see plans|view plans|\bbuy\b|\brenew\b|subscribe|\btrial\b|\bpay\b|payment|price|pricing|razorpay|checkout/i;
let fails = 0;
const check = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 600) : '')); if (!cond) fails++; };
(async () => {
  const b = await chromium.launch();
  let plan = 'null';
  async function mkctx(ua) {
    const ctx = await b.newContext({ viewport: { width: 412, height: 900 }, userAgent: ua });
    await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com|razorpay\.com/, r => r.abort());
    await ctx.route(/firebasedatabase\.app/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' },
      body: /\/plan\.json/.test(r.request().url()) ? plan : 'null' }));
    await ctx.route(/api\.jeeforge\.example/, r => { const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' };
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
      if (new URL(r.request().url()).pathname === '/plans') return r.fulfill({ headers: H, contentType: 'application/json', body: fs.readFileSync(ROOT + '/backend/plans.config.json') });
      r.fulfill({ headers: H, contentType: 'application/json', body: '{"allowed":true}' }); });
    await ctx.route(/^https:\/\/jeeforge\.test\//, r => { const u = new URL(r.request().url()); const f = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname);
      if (/vendor\/firebase\/firebase-app-compat/.test(f)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(ROOT + '/tools/fbmock.js', 'utf8') });
      if (/vendor\/firebase\//.test(f)) return r.fulfill({ contentType: 'text/javascript', body: '' });
      const fp = ROOT + f; if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' });
      const ct = f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.json') ? 'application/json' : 'application/octet-stream';
      r.fulfill({ body: fs.readFileSync(fp), contentType: ct }); });
    return ctx;
  }
  const errs = [];
  async function signedIn(ctx, url, name) {
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.dismiss());
    await p.goto(url); await p.waitForTimeout(2000);
    await p.click('#auth-more-btn'); await p.click('#tab-signup'); await p.fill('#su-name', name); await p.fill('#su-username', name.toLowerCase() + 'x1'); await p.fill('#su-password', 'goodpass123'); await p.fill('#su-confirm', 'goodpass123');
    await p.click('#signup-form .auth-btn'); await p.waitForTimeout(1500);
    await p.evaluate(() => { profile.exam = 'JEE_MAIN'; profile.level = 'class12'; profile.name = 'Test'; finishOnboarding(); });
    await p.waitForTimeout(9000);
    await p.evaluate(() => document.querySelectorAll('.modal-overlay,[role=dialog]').forEach(o => o.remove()));
    return p;
  }
  const future = Date.now() + 30 * 86400000;

  // 1. Website on Android: payment success → plan-active sheet with "Open the app" intent link
  const wctx = await mkctx('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36');
  const w = await signedIn(wctx, 'https://jeeforge.test/', 'Web');
  plan = JSON.stringify({ plan: 'pro', planExpiresAt: future });
  await w.evaluate(async () => { await activatePlan(); showPaymentSuccess({ name: 'Pro' }); }); await w.waitForTimeout(800);
  const sheetTxt = await w.evaluate(() => (document.getElementById('jf-plan-active') || {}).innerText || '');
  const href = await w.evaluate(() => (document.getElementById('jf-open-app') || {}).href || '');
  check('web: plan-active sheet says active + until + same account', /Pro plan is active/.test(sheetTxt) && /Active until/.test(sheetTxt) && /same account/.test(sheetTxt), sheetTxt.replace(/\n/g, ' '));
  check('web (Android): Open-the-app intent link to the TWA', /^intent:\/\/jeeforge\.test\/\?src=twa&plan=refresh#Intent;scheme=https;package=com\.jeeforge\.app;S\.browser_fallback_url=https%3A%2F%2Fplay\.google\.com/.test(href), href);
  await w.evaluate(() => jfRunAction("jfCloseSheet('jf-plan-active')"));
  check('web: sheet closes', await w.evaluate(() => !document.getElementById('jf-plan-active')));

  // 2. Desktop website: Play Store link instead of an intent
  const dctx = await mkctx('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36');
  plan = 'null';
  const d = await signedIn(dctx, 'https://jeeforge.test/', 'Desk');
  plan = JSON.stringify({ plan: 'basic', planExpiresAt: future });
  await d.evaluate(async () => { await activatePlan(); showPaymentSuccess({ name: 'Basic' }); }); await d.waitForTimeout(600);
  check('web (desktop): Play Store link', (await d.evaluate(() => document.getElementById('jf-open-app').href)) === 'https://play.google.com/store/apps/details?id=com.jeeforge.app');

  // 3. Play app: free → plan bought on the website → app comes back to the foreground → unlocked, no price text anywhere
  const actx = await mkctx('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36');
  plan = 'null';
  const a = await signedIn(actx, 'https://jeeforge.test/?src=twa', 'App');
  check('app: starts on Free', await a.evaluate(() => getUserPlan() === 'free'));
  plan = JSON.stringify({ plan: 'pro', planExpiresAt: future });
  await a.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });
  await a.waitForTimeout(1500);
  check('app: unlocks on resume without signing in again', await a.evaluate(() => getUserPlan() === 'pro'));
  check('app: no plan-active (payment) sheet in the Play build', await a.evaluate(() => !document.getElementById('jf-plan-active')));
  await a.evaluate(() => { document.querySelectorAll('.screen.active').forEach((x) => x.classList.remove('active')); showMainApp(); switchTab('profile'); }); await a.waitForTimeout(800);
  const row = await a.evaluate(() => { const r = document.getElementById('jf-plan-row'); return r && r.offsetParent !== null ? r.textContent : null; });
  check('app: neutral "Check my plan status" row in Profile', row === '↻ Check my plan status', row || await a.evaluate(() => { const r = document.getElementById('jf-plan-row'), ab = document.getElementById('jf-about-row'); return { row: !!r, par: r && r.parentElement.id, ab: !!ab, abPar: ab && ab.parentElement.id, disp: r && getComputedStyle(r).display, rp: String(window.renderProfile).slice(0, 60) }; }));
  await a.evaluate(() => jfRunAction('jfRefreshPlanStatus()')); await a.waitForTimeout(1500);
  const toasts = await a.evaluate(() => [...document.querySelectorAll('#jf-toast')].map(t => t.innerText).join(' | '));
  check('app: status check has no price / buy text', !BAD.test(toasts), toasts);

  // 4. Offline: paid features show the internet sheet; free practice + XP keep working
  await actx.setOffline(true); await a.waitForTimeout(300);
  check('offline: badge shown', await a.evaluate(() => !!document.getElementById('jf-net-badge')));
  for (const [call, what] of [["openMockSetup(null,'JEE_MAIN')", 'Mock tests'], ["jfRequire('percentile_estimate')", 'Rank'], ["jfConfirmTest('PYQ#JEE_MAIN_2024_Jan27_S1')", 'Timed tests']]) {
    await a.evaluate((c) => { document.querySelectorAll('#jf-offline-lock').forEach(o => o.remove()); try { jfRunAction(c); } catch (e) {} }, call); await a.waitForTimeout(400);
    const t = await a.evaluate(() => (document.getElementById('jf-offline-lock') || {}).innerText || '');
    check('offline: ' + call + ' → needs the internet', /needs the internet/.test(t) && t.includes(what.split(' ')[0]), t.replace(/\n/g, ' '));
  }
  await a.evaluate(() => { document.querySelectorAll('#jf-offline-lock').forEach(o => o.remove()); switchTab('progress'); renderRankEstimator(); }); await a.waitForTimeout(500);
  check('offline: rank estimator card says it needs the internet', /needs the internet/.test(await a.evaluate(() => document.getElementById('rank-estimator-section').innerText)));
  const xp0 = await a.evaluate(() => (LS.get('jf_streak', {}).xp || 0));
  await a.evaluate(() => { updateStatsFor(true, { d: 'hard', s: 'physics', c: 'Kinematics', id: 'x1' }); updateStatsFor(true, { d: 'medium', s: 'physics', c: 'Kinematics', id: 'x2' }); });
  const xp = await a.evaluate(() => ({ xp: LS.get('jf_streak', {}).xp, today: (LS.get('jf_xp_days', {}) || {})[new Date().toDateString()], card: (document.getElementById('jf-xp-progress') || {}).innerText || '' }));
  check('offline: XP still earned (+30) and counted for today', xp.xp - xp0 === 30 && xp.today === 30, xp);
  check('XP card shows level + daily goal', /Level \d+/.test(xp.card) && /today/.test(xp.card), xp.card.replace(/\n/g, ' '));
  check('XP: level math', await a.evaluate(() => [jfXpLevel(0), jfXpLevel(99), jfXpLevel(100), jfXpLevel(300), jfXpLevel(1000)].join(',')) === '1,1,2,3,5');
  check('XP synced key', await a.evaluate(() => USER_DATA_KEYS.includes('jf_xp_days')));
  await actx.setOffline(false); await a.evaluate(() => window.dispatchEvent(new Event('online'))); await a.waitForTimeout(400);
  check('online again: badge gone', await a.evaluate(() => !document.getElementById('jf-net-badge')));
  check('no page errors', errs.length === 0, errs);
  console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
  await b.close(); process.exit(fails ? 1 : 0);
})();
