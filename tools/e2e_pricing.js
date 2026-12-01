/* v7.9 pricing window: Free · Plus · Pro, monthly / exam pass this season / exam pass next season, + other-class add-on (v8.3).
   Max is legacy (not sold, still honoured). Play app (store mode) shows none of it.
   Run: NODE_PATH=$(npm root -g) node tools/e2e_pricing.js */
const { chromium } = require('playwright'); const fs = require('fs');
const ROOT = require('path').join(__dirname, '..');
const CFG = JSON.parse(fs.readFileSync(ROOT + '/backend/plans.config.json'));
let fails = 0;
const check = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 500) : '')); if (!cond) fails++; };
(async () => {
  const b = await chromium.launch();
  const db = { plan: 'null', addons: 'null' };
  async function page(url) {
    const ctx = await b.newContext({ viewport: { width: 412, height: 900 } });
    await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com|razorpay\.com/, r => r.abort());
    await ctx.route(/firebasedatabase\.app|firebaseio\.com/, r => { const u = r.request().url();
      r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: /\/plan\.json/.test(u) ? db.plan : /\/addons\.json/.test(u) ? db.addons : 'null' }); });
    await ctx.route(/api\.jeeforge\.example/, r => { const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' };
      const u = new URL(r.request().url());
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
      if (u.pathname === '/plans') { const c = JSON.parse(JSON.stringify(CFG)); c.examPassOpen = true; c.examPassNextOpen = true; return r.fulfill({ headers: H, contentType: 'application/json', body: JSON.stringify(c) }); }
      r.fulfill({ headers: H, contentType: 'application/json', body: '{"allowed":true}' }); });
    await ctx.route(/^https:\/\/jeeforge\.test\//, r => { const u = new URL(r.request().url()); const f = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname);
      if (/vendor\/firebase\/firebase-app-compat/.test(f)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(ROOT + '/tools/fbmock.js', 'utf8') });
      if (/vendor\/firebase\//.test(f)) return r.fulfill({ contentType: 'text/javascript', body: '' });
      const fp = ROOT + f; if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' });
      const ct = f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.json') ? 'application/json' : 'application/octet-stream';
      r.fulfill({ body: fs.readFileSync(fp), contentType: ct }); });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.dismiss());
    await p.goto(url); await p.waitForTimeout(2000);
    await p.click('#auth-more-btn'); await p.click('#tab-signup'); await p.fill('#su-name', 'Price'); await p.fill('#su-username', 'price' + Math.floor(Math.random() * 1e6)); await p.fill('#su-password', 'goodpass123'); await p.fill('#su-confirm', 'goodpass123');
    await p.click('#signup-form .auth-btn'); await p.waitForTimeout(1500);
    await p.evaluate(() => { profile.exam = 'JEE_MAIN'; selectLevel('class12'); jfWelcomeLater(); }); await p.waitForTimeout(1500);
    return p;
  }
  const errs = [];
  const sheet = (p) => p.evaluate(async () => { await refreshPlanFromServer(); showUpgradeSheet(null); await new Promise((r) => setTimeout(r, 300)); return document.getElementById('upgrade-plan-cards').innerText.replace(/\s+/g, ' '); });
  const setTerm = (p, t) => p.evaluate((t) => { jfSetPlanTerm(t); return document.getElementById('upgrade-plan-cards').innerText.replace(/\s+/g, ' '); }, t);
  const future = Date.now() + 100 * 86400000;

  // ── Free user on the website ──
  const p = await page('https://jeeforge.test/');
  let txt = await sheet(p);
  const tabs = await p.$$eval('.jfx-term-seg button', (bs) => bs.map((x) => x.textContent));
  check('terms: Monthly · Exam pass 2027 · Exam pass 2028 (no yearly)', JSON.stringify(tabs) === '["Monthly","Exam pass 2027","Exam pass 2028"]', tabs);
  check('default term is the exam pass', await p.evaluate(() => document.querySelector('.jfx-term-seg .on').textContent) === 'Exam pass 2027');
  check('exam pass 2027: Plus ₹699, Pro ₹1,199, no Max card', /Plus/.test(txt) && /₹699/.test(txt) && /₹1,199/.test(txt) && !/👑 Max/.test(txt), txt.slice(0, 400));
  check('Pro card tag is factual ("Most complete")', /Most complete/i.test(txt) && !/Most popular/i.test(txt));
  check('add-on card: Other class add-on +₹299, needs Plus or Pro first', /Other class add-on/.test(txt) && /\+₹299/.test(txt) && /Needs Plus or Pro first/.test(txt) && await p.evaluate(() => !document.getElementById('jfx-addon-buy')));
  check('add-on opens Class 11 for a Class 12 student; no Parent add-on any more', /Open Class 11 chapters too/.test(txt) && !/Parent add-on|Parent progress link/.test(txt));
  txt = await setTerm(p, 'monthly');
  check('monthly: Plus ₹99, Pro ₹199, add-on +₹49', /₹99 \/ month/.test(txt) && /₹199 \/ month/.test(txt) && /\+₹49/.test(txt), txt.slice(0, 500));
  txt = await setTerm(p, 'exam_pass_next');
  check('exam pass 2028: Plus ₹1,199, Pro ₹1,999, add-on +₹499, till 31 May 2028', /₹1,999/.test(txt) && /\+₹499/.test(txt) && /31 May 2028/.test(txt));
  check('compare table marks the other-class feature as add-on', /add-on/.test(await p.evaluate(() => document.querySelector('.jfx-compare').textContent)));
  check('free: formulas + chapter accuracy free; drills, concept notes, solutions, other class locked',
    JSON.stringify(await p.evaluate(() => ['formula_all', 'chapter_analytics', 'weak_chapter_drills', 'concept_notes', 'all_solutions', 'other_class'].map(can))) === '[true,true,false,false,false,false]');
  check('header badge says FREE', (await p.textContent('#plan-tier-badge')).trim() === 'FREE');

  // ── Plus user: add-on can be bought ──
  db.plan = JSON.stringify({ plan: 'basic', cls: '12', term: 'exam_pass', planActivatedAt: Date.now(), planExpiresAt: future, amountPaid: 69900 });
  await p.evaluate(() => { window.__buy = null; window.initiateRazorpayPayment = (a, b) => { window.__buy = [a, b]; }; });
  txt = await sheet(p);
  await p.evaluate(() => jfSetPlanTerm('exam_pass'));
  check('Plus: badge PLUS, drills + Advanced section unlocked (v8.3), concept notes still Pro', (await p.textContent('#plan-tier-badge')).includes('PLUS') && JSON.stringify(await p.evaluate(() => [can('weak_chapter_drills'), can('concept_notes'), can('pyq_jee_advanced')])) === '[true,false,true]');
  check('Plus: add-on card offers "Add for ₹299"', await p.evaluate(() => /Add for ₹299/.test((document.getElementById('jfx-addon-buy') || {}).textContent || '')));
  await p.evaluate(() => jfRunAction(document.getElementById('jfx-addon-buy').getAttribute('data-onclick')));
  check('Plus: add-on button starts checkout for otherclass + exam_pass', JSON.stringify(await p.evaluate(() => window.__buy)) === '["otherclass","exam_pass"]');
  db.addons = JSON.stringify({ otherclass: { term: 'exam_pass', expiresAt: future, activatedAt: Date.now(), amountPaid: 29900 } });
  txt = await sheet(p);
  check('Plus + add-on: both classes open, card says active', JSON.stringify(await p.evaluate(() => [can('other_class'), jfClassAccess().join()])) === '[true,"11,12"]' && /Active until/.test(txt));
  check('Plus: Pro card is an upgrade, Plus card is current', /Your current plan/.test(txt) && /Get Pro/.test(txt));

  // ── Add-on without a plan does nothing; legacy Max keeps everything ──
  db.plan = 'null';
  await p.evaluate(() => refreshPlanFromServer());
  check('add-on alone (plan ended): other class locked again', await p.evaluate(() => !can('other_class') && jfClassAccess().join() === '12'));
  db.plan = JSON.stringify({ plan: 'max', term: 'yearly', planActivatedAt: Date.now(), planExpiresAt: future, amountPaid: 219900 }); db.addons = 'null';
  txt = await sheet(p);
  check('legacy Max: everything incl. college list + solutions', JSON.stringify(await p.evaluate(() => ['concept_notes', 'all_solutions', 'college_list', 'pyq_jee_advanced'].map(can))) === '[true,true,true,true]');
  check('legacy Max: badge says MAX; Plus and Pro cards say included', (await p.textContent('#plan-tier-badge')).includes('MAX') && /Included in your plan/.test(txt), txt.slice(0, 300));
  await p.evaluate(() => closeUpgradeSheet());

  // ── Play app: no pricing at all ──
  db.plan = 'null'; db.addons = 'null';
  const a = await page('https://jeeforge.test/?src=twa');
  await a.evaluate(() => showUpgradeSheet('concept_notes')); await a.waitForTimeout(300);
  const lock = await a.evaluate(() => (document.getElementById('jf-store-lock') || {}).innerText || '');
  check('app (old TWA store mode): Pro feature → neutral lock "Included in Pro"', /Included in Pro/.test(lock) && !/₹/.test(lock), lock);
  check('app: pricing window renders nothing', await a.evaluate(() => jfPlansHTML('free') === ''));

  check('no page errors', errs.length === 0, errs);
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
