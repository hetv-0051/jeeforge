/* v7.6 store-mode test (HANDOFF §6). Play build (/?src=twa): no prices, no buy / upgrade / trial / parent-pay
   buttons, no pricing window, Razorpay never loaded, locked features say "Included in <plan>". The website
   (same browser, new tab, no flag) must still sell. Run: NODE_PATH=$(npm root -g) node tools/e2e_store.js */
const { chromium } = require('playwright'); const fs = require('fs');
const ROOT = require('path').join(__dirname, '..');
const BAD = /₹|\bupgrade\b|see plans|view plans|compare plans|\bbuy\b|\brenew\b|subscribe|\btrial\b|\bpay\b|payment|price|pricing|razorpay|checkout|per month|\/mo\b|exam pass/i;
let fails = 0;
const check = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 900) : '')); if (!cond) fails++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 412, height: 900 } });
  const reqs = []; const errs = [];
  await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com/, r => r.abort());
  await ctx.route(/razorpay\.com/, r => { reqs.push(r.request().url()); r.abort(); });
  await ctx.route(/firebasedatabase\.app/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: 'null' }));
  await ctx.route(/api\.jeeforge\.example/, r => { const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' };
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    const u = new URL(r.request().url());
    if (u.pathname === '/plans') { const c = JSON.parse(fs.readFileSync(ROOT + '/backend/plans.config.json')); c.examPassOpen = true; return r.fulfill({ headers: H, contentType: 'application/json', body: JSON.stringify(c) }); }
    return r.fulfill({ headers: H, contentType: 'application/json', body: '{"allowed":true}' }); });
  await ctx.route(/^https:\/\/jeeforge\.test\//, r => { const u = new URL(r.request().url()); let f = u.pathname === '/' ? '/index.html' : u.pathname;
    if (/vendor\/firebase\/firebase-app-compat/.test(f)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(ROOT + '/tools/fbmock.js', 'utf8') });
    if (/vendor\/firebase\//.test(f)) return r.fulfill({ contentType: 'text/javascript', body: '' });
    const fp = ROOT + f; if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' });
    const ct = f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.json') ? 'application/json' : 'application/octet-stream';
    r.fulfill({ body: fs.readFileSync(fp), contentType: ct }); });

  async function open(url, user) {
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('dialog', d => d.dismiss());
    await p.goto(url); await p.waitForTimeout(2500);
    return p;
  }
  const visibleText = (p) => p.evaluate(() => {
    const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) { const el = n.parentElement; if (!el || !n.nodeValue.trim()) continue;
      if (el.closest('script,style,noscript')) continue; const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      if (r.width && r.height && cs.visibility !== 'hidden' && el.offsetParent !== null) out.push(n.nodeValue.trim()); }
    return out; });
  const buyButtons = (p) => p.evaluate(() => [...document.querySelectorAll('[data-onclick]')].filter((e) => e.offsetParent !== null &&
    /showUpgradeSheet|openPlanSheet|openPlans|selectPlan|initiateRazorpayPayment|jfAskParent|showRestorePurchase|jfStartTrial/.test(e.getAttribute('data-onclick')) &&
    e.matches('button,a,.jfx-chip,.jfx-btn2,.btn-primary,.btn')).map((e) => e.getAttribute('data-onclick').slice(0, 60)));

  // ── Play build ──
  const s = await open('https://jeeforge.test/?src=twa');
  const landing = (await visibleText(s)).filter((t) => BAD.test(t));
  check('store: landing / sign-in has no price or buy text', landing.length === 0, landing);
  await s.click('#auth-more-btn'); await s.click('#tab-signup'); await s.fill('#su-name', 'Store'); await s.fill('#su-username', 'storetest1'); await s.fill('#su-password', 'goodpass123'); await s.fill('#su-confirm', 'goodpass123');
  await s.click('#signup-form .auth-btn'); await s.waitForTimeout(1500);
  await s.evaluate(() => { profile.exam = 'JEE_MAIN'; profile.level = 'class12'; profile.name = 'Store'; finishOnboarding(); });
  await s.waitForTimeout(9000);
  check('store: JF_CONFIG.storeBuild set', await s.evaluate(() => JF_CONFIG.storeBuild === true && document.documentElement.classList.contains('jf-store')));
  const seen = new Set(); const btns = new Set();
  for (const tab of ['home', 'practice', 'progress', 'syllabus', 'notes', 'profile']) {
    await s.evaluate((t) => { document.querySelectorAll('.modal-overlay').forEach(o => o.remove()); try { jfCloseTour(); } catch (e) {} switchTab(t); }, tab); await s.waitForTimeout(700);
    (await visibleText(s)).filter((t) => BAD.test(t)).forEach((t) => seen.add(tab + ': ' + t.slice(0, 80)));
    (await buyButtons(s)).forEach((t) => btns.add(tab + ': ' + t));
  }
  check('store: no price / buy / trial text in any tab', seen.size === 0, [...seen]);
  check('store: no buy / trial / parent-pay buttons visible', btns.size === 0, [...btns]);
  for (const call of ["showUpgradeSheet('pyq_jee_advanced')", "openPlanSheet('basic')", 'openPlans()', "jfRequire('percentile_estimate')", 'jfStartTrial()', "jfAskParent('pro','monthly')", 'showRestorePurchase()', "openMockSetup(null,'JEE_ADV')", 'openPYQScreen()']) {
    await s.evaluate((c) => { document.querySelectorAll('#jf-store-lock,.modal-overlay').forEach(o => o.remove()); try { jfRunAction(c); } catch (e) { console.log(e.message); } }, call); await s.waitForTimeout(700);
    const bad = (await visibleText(s)).filter((t) => BAD.test(t));
    const lock = await s.evaluate(() => (document.getElementById('jf-store-lock') || {}).innerText || '');
    check('store: ' + call + ' → neutral', bad.length === 0 && (!/Sheet|Plans|Trial|AskParent|Restore|Require/.test(call) || /Included in (Pro|Plus|Basic|Max|Parent add-on)/.test(lock)), { bad, lock: lock.replace(/\n/g, ' ') });
    await s.evaluate(() => { try { closePYQScreen(); } catch (e) {} document.querySelectorAll('#jf-store-lock,.modal-overlay,#mock-setup-overlay').forEach(o => o.remove()); });
  }
  await s.evaluate(() => { document.querySelectorAll('.screen.active').forEach((x) => x.classList.remove('active')); showMainApp(); switchTab('profile'); }); await s.waitForTimeout(800);
  const about = await s.evaluate(() => { const a = document.getElementById('jf-about-row'); return a && a.offsetParent !== null ? (a.querySelector('svg.jf-ico') ? '[icon] ' : '') + a.textContent.trim() : null; });   // v8.2: emoji → line icon
  check('store: neutral About row in Profile', about === '[icon] JEEForge website — about us, FAQ, contact', { about, dbg: await s.evaluate(() => { const a = document.getElementById('jf-about-row'); return a ? { parent: a.parentElement.id, op: !!a.offsetParent, disp: getComputedStyle(a).display, tabDisp: getComputedStyle(document.getElementById('tab-profile')).display, hidden: (() => { let e = a; const o = []; while (e) { if (getComputedStyle(e).display === 'none') o.push(e.id || e.className); e = e.parentElement; } return o; })() } : 'missing'; }) });
  check('store: Razorpay never requested', reqs.length === 0, reqs);

  // ── Website, same browser (shared storage), new tab without the flag ──
  const w = await open('https://jeeforge.test/');
  await w.waitForTimeout(1500);
  check('web: not in store mode after the app was used', await w.evaluate(() => !JF_IS_PLAY_BUILD && !document.documentElement.classList.contains('jf-store')));
  await w.evaluate(() => { document.querySelectorAll('.modal-overlay').forEach(o => o.remove()); showUpgradeSheet('pyq_jee_advanced'); }); await w.waitForTimeout(1500);
  const webText = (await visibleText(w)).join(' ');
  check('web: pricing window still sells (₹ prices shown)', /₹\s?\d/.test(webText), webText.slice(0, 200));
  check('no page errors', errs.length === 0, errs);
  console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
  await b.close(); process.exit(fails ? 1 : 0);
})();
