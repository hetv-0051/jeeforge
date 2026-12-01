/* v7.7 site test: /plans payment page (server prices, motion, no inline scripts), checkout hand-off (/?buy=…), sign-in
   through this site inside the app, admin plan grant, app motion. Run: NODE_PATH=$(npm root -g) node tools/e2e_site.js */
const { chromium } = require('playwright'); const fs = require('fs');
const ROOT = require('path').join(__dirname, '..');
const BAD = /₹|\bupgrade\b|see plans|view plans|\bbuy\b|\brenew\b|subscribe|\btrial\b|\bpay\b|payment|price|pricing|razorpay|checkout/i;
let fails = 0;
const check = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 600) : '')); if (!cond) fails++; };
(async () => {
  const b = await chromium.launch();
  let plan = 'null'; const granted = [];
  async function mkctx(ua) {
    const ctx = await b.newContext({ viewport: { width: 412, height: 900 }, userAgent: ua });
    await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com|razorpay\.com/, r => r.abort());
    await ctx.route(/firebasedatabase\.app/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' },
      body: /\/plan\.json/.test(r.request().url()) ? plan : 'null' }));
    await ctx.route(/api\.jeeforge\.example/, r => { const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' };
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
      if (new URL(r.request().url()).pathname === '/admin/grant-plan') { granted.push(JSON.parse(r.request().postData() || '{}')); return r.fulfill({ headers: H, contentType: 'application/json', body: '{"ok":true,"uid":"x"}' }); }
      if (new URL(r.request().url()).pathname === '/plans') return r.fulfill({ headers: H, contentType: 'application/json', body: fs.readFileSync(ROOT + '/backend/plans.config.json') });
      r.fulfill({ headers: H, contentType: 'application/json', body: '{"allowed":true}' }); });
    await ctx.route(/^https:\/\/jeeforge\.test\//, r => { const u = new URL(r.request().url()); const f = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname);
      if (/vendor\/firebase\/firebase-app-compat/.test(f)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(ROOT + '/tools/fbmock.js', 'utf8') });
      if (/vendor\/firebase\//.test(f)) return r.fulfill({ contentType: 'text/javascript', body: '' });
      if (f === '/plans') { return r.fulfill({ body: fs.readFileSync(ROOT + '/plans.html'), contentType: 'text/html' }); }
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
    await p.evaluate(() => { profile.exam = 'JEE_MAIN'; profile.level = 'dropper'; profile.name = 'Test'; finishOnboarding(); });
    await p.waitForTimeout(9000);
    await p.evaluate(() => document.querySelectorAll('.modal-overlay,[role=dialog]').forEach(o => o.remove()));
    return p;
  }
  const future = Date.now() + 30 * 86400000;


  const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36';
  const cfg = JSON.parse(fs.readFileSync(ROOT + '/backend/plans.config.json'));
  // 1. /plans page
  const sctx = await mkctx(UA); const sp = await sctx.newPage(); const cspErr = [];
  sp.on('console', (m) => { if (/Content Security Policy|Refused/.test(m.text()) && !/frame-ancestors/.test(m.text())) cspErr.push(m.text()); });
  sp.on('pageerror', (e) => errs.push('plans: ' + e.message));
  // the test host serves /v1/plans from the API mock (api.jeeforge.example is the app's API only) → page falls back to /plans.json
  await sp.goto('https://jeeforge.test/plans'); await sp.waitForTimeout(2500);
  const cards = await sp.$$eval('#cards .card', (cs) => cs.map((c) => ({ name: c.querySelector('h3').textContent, price: c.querySelector('.price').textContent, href: (c.querySelector('a') || {}).getAttribute && c.querySelector('a').getAttribute('href') })));
  const pj = JSON.parse(fs.readFileSync(ROOT + '/plans.json'));
  // v8.3: Class 12 tab by default: Free · Plus · Pro + other-class add-on; exam pass is the default option; Max is not sold.
  const want = '₹' + Math.round(pj.plans.pro.prices.exam_pass / 100).toLocaleString('en-IN');
  const nm = (c) => c.name.replace(/\s*Class.*$|\s*Dropper.*$/, '');
  check('plans: Free, Plus, Pro + other-class add-on with real prices from the server config', cards.length === 4 && cards.find((c) => nm(c) === 'Pro').price.startsWith(want) &&
    cards.find((c) => nm(c) === 'Plus') && cards.some((c) => /Other class add-on/.test(c.name) && c.price.startsWith('+₹299')) && !cards.some((c) => nm(c) === 'Max') && !cards.some((c) => /Parent/.test(c.name)), cards);
  check('plans: buttons hand off to the web app checkout', cards.filter((c) => c.name !== 'Free').every((c) => /^\/\?buy=(basic|pro|otherclass)&term=exam_pass(&class=12)?$/.test(c.href)), cards.map((c) => c.href));
  // class tabs: Class 11 is cheaper, Dropper dearer, Dropper has no add-on card
  const proPrice = async (cls) => { await sp.click('.terms.classes button[data-cls="' + cls + '"]'); await sp.waitForTimeout(300);
    return sp.$$eval('#cards .card', (cs) => cs.map((c) => ({ n: c.querySelector('h3').textContent, p: c.querySelector('.price').textContent }))); };
  const c11 = await proPrice('11'), cd = await proPrice('drop');
  const rup = (n) => '₹' + Math.round(n / 100).toLocaleString('en-IN');
  check('plans: Class 11 tab shows Class 11 prices', c11.some((c) => /^Pro/.test(c.n) && c.p.startsWith(rup(pj.plans.pro.classPrices['11'].exam_pass))), c11);
  check('plans: Dropper tab shows Dropper prices and no add-on', cd.some((c) => /^Pro/.test(c.n) && c.p.startsWith(rup(pj.plans.pro.classPrices.drop.exam_pass))) && !cd.some((c) => /add-on/.test(c.n)), cd);
  await sp.click('.terms.classes button[data-cls="12"]'); await sp.waitForTimeout(300);
  check('plans: counts come from the paper index', await sp.evaluate(async () => { await new Promise((r) => setTimeout(r, 1800)); const idx = await (await fetch('/data/pyq/index.json')).json(); const n = idx.papers.reduce((a, p) => a + p.count, 0);
    return document.querySelector('[data-count="pyq"]').textContent === n.toLocaleString('en-IN'); }));
  check('plans: no inline-script CSP errors, no page errors', cspErr.length === 0, cspErr);
  await sp.click('.terms button[data-term="monthly"]'); await sp.waitForTimeout(400);
  check('plans: term switch updates buttons', (await sp.$$eval('#cards a.btn:not(.ghost)', (as) => as.map((a) => a.getAttribute('href')))).every((h) => /term=monthly/.test(h)));
  check('plans: motion classes applied (reveals + kinetic headline)', await sp.evaluate(() => document.querySelectorAll('.reveal.in').length > 2 && getComputedStyle(document.querySelector('.kinetic span')).animationName === 'word'));

  // 2. Checkout hand-off on the website
  const w = await signedIn(await mkctx(UA), 'https://jeeforge.test/', 'Buyer');
  await w.evaluate(() => { window.__buy = null; window.initiateRazorpayPayment = (p, t) => { window.__buy = [p, t]; }; document.querySelectorAll('.screen.active').forEach((x) => x.classList.remove('active')); showMainApp(); });
  await w.goto('https://jeeforge.test/?buy=pro&term=exam_pass_next'); await w.waitForTimeout(5000);
  await w.evaluate(() => { window.initiateRazorpayPayment = (p, t) => { window.__buy = [p, t]; }; try { jfCloseTour(); } catch (e) {} document.querySelectorAll('.modal-overlay').forEach((o) => o.remove()); document.querySelectorAll('.screen.active').forEach((x) => x.classList.remove('active')); showMainApp(); });
  await w.waitForTimeout(2500);
  check('handoff: web app opens checkout for the chosen plan + term', JSON.stringify(await w.evaluate(() => window.__buy)) === '["pro","exam_pass_next"]', await w.evaluate(() => window.__buy));
  check('handoff: buy params removed from the address bar', await w.evaluate(() => !/buy=/.test(location.search)));
  check('web: Google sign-in uses firebaseapp.com in the browser', await w.evaluate(() => JF_CONFIG.firebaseAuthDomain === 'jeeforge-v-8bf02.firebaseapp.com'));

  // 3. Play app: never opens checkout; sign-in through this site
  const a = await signedIn(await mkctx(UA), 'https://jeeforge.test/?src=twa&buy=pro&term=yearly', 'Appy');
  await a.evaluate(() => { window.__buy = null; window.initiateRazorpayPayment = (p, t) => { window.__buy = [p, t]; }; document.querySelectorAll('.screen.active').forEach((x) => x.classList.remove('active')); showMainApp(); });
  await a.waitForTimeout(2500);
  check('app: no checkout hand-off in the Play build', await a.evaluate(() => window.__buy === null && !sessionStorage.getItem('jf_pending_buy')));
  check('app: Google sign-in goes through this site (/__/auth)', await a.evaluate(() => JF_CONFIG.firebaseAuthDomain === location.host), await a.evaluate(() => JF_CONFIG.firebaseAuthDomain));
  check('app (store): plans link hidden on the landing card', await a.evaluate(() => { const l = document.querySelector('a[href="/plans"]'); return !l || l.offsetParent === null; }));

  // 4. Admin plan grant card (admin only)
  await a.evaluate(() => { switchTab('profile'); }); await a.waitForTimeout(600);
  check('admin card hidden for students', await a.evaluate(() => !document.getElementById('jf-grant-card')));
  await a.evaluate(() => { _jfIsAdmin = true; renderProfile(); }); await a.waitForTimeout(400);
  await a.evaluate(() => { document.getElementById('jf-g-email').value = 'owner@example.com'; document.getElementById('jf-g-plan').value = 'max'; document.getElementById('jf-g-days').value = '365'; jfRunAction('jfAdminGrant()'); });
  await a.waitForTimeout(1200);
  check('admin: grant card sends plan + days to the server', JSON.stringify(granted[0]) === '{"email":"owner@example.com","plan":"max","days":365}', granted);

  // 5. App motion
  await a.evaluate(() => { switchTab('home'); }); await a.waitForTimeout(150);
  check('motion: cards animate in on tab change', await a.evaluate(() => document.querySelectorAll('#tab-home .jf-anim').length > 1));
  check('motion: level-up burst helper', await a.evaluate(() => { jfBurst(100, 100); return document.querySelectorAll('.jf-burst').length >= 20; }));
  check('no page errors', errs.length === 0, errs);
  console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
  await b.close(); process.exit(fails ? 1 : 0);
})();
