/* v8.2.3 checks: show-password eye (sign in + create account), version text instead of the old "made by" tag,
   tidy + safe AI answers (no stray stars, no HTML from the AI), Pro shows unlimited AI doubts, and a "too many
   requests" 429 no longer shows the free-limit wall (only the real daily limit does).
   Run: NODE_PATH=$(npm root -g) node tools/e2e_v823.js */
const { chromium } = require('playwright'); const fs = require('fs');
const ROOT = require('path').join(__dirname, '..');
let fails = 0;
const check = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 300) : '')); if (!cond) fails++; };
(async () => {
  const b = await chromium.launch();
  let usageMode = 'ok';   // ok | ratelimit | daily
  const ctx = await b.newContext({ viewport: { width: 412, height: 900 } });
  await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com|razorpay\.com/, (r) => r.abort());
  await ctx.route(/firebasedatabase\.app|firebaseio\.com/, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: 'null' }));
  await ctx.route(/api\.jeeforge\.example/, (r) => {
    const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' };
    const u = new URL(r.request().url());
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    if (u.pathname === '/plans') return r.fulfill({ headers: H, contentType: 'application/json', body: fs.readFileSync(ROOT + '/backend/plans.config.json') });
    if (u.pathname === '/usage/question') {
      if (usageMode === 'ratelimit') return r.fulfill({ status: 429, headers: H, contentType: 'application/json', body: '{"error":"Too many requests. Wait a minute.","code":"rate_limited"}' });
      if (usageMode === 'daily') return r.fulfill({ status: 429, headers: H, contentType: 'application/json', body: '{"allowed":false,"remaining":0,"plan":"free","limit":"questionsPerDay"}' });
      return r.fulfill({ headers: H, contentType: 'application/json', body: '{"allowed":true,"remaining":20}' });
    }
    r.fulfill({ headers: H, contentType: 'application/json', body: '{"allowed":true}' });
  });
  await ctx.route(/^https:\/\/jeeforge\.test\//, (r) => {
    const u = new URL(r.request().url()); const f = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname);
    if (/vendor\/firebase\/firebase-app-compat/.test(f)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(ROOT + '/tools/fbmock.js', 'utf8') });
    if (/vendor\/firebase\//.test(f)) return r.fulfill({ contentType: 'text/javascript', body: '' });
    const fp = ROOT + f; if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' });
    const ct = f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.json') ? 'application/json' : 'application/octet-stream';
    r.fulfill({ body: fs.readFileSync(fp), contentType: ct });
  });
  const errs = [];
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => { errs.push('DIALOG ' + d.message()); d.dismiss(); });
  await p.goto('https://jeeforge.test/'); await p.waitForTimeout(2000);

  // ── 1. version text ──
  const html = fs.readFileSync(ROOT + '/index.html', 'utf8') + fs.readFileSync(ROOT + '/app.js', 'utf8');
  check('no "made by V.het with AI" tag anywhere', !/V\.het/.test(html));
  check('title and footer say JEEForge v8.2.3', /<title>JEEForge v8\.2\.3/.test(html) && (await p.evaluate(() => document.body.innerHTML.includes('JEEForge v8.2.3'))));
  check('JF_CONFIG.appVersion is 8.2.3', await p.evaluate(() => JF_CONFIG.appVersion) === '8.2.3');
  check('Android versionName 8.2.3', /versionName '8\.2\.3'/.test(fs.readFileSync(ROOT + '/android/project/app/build.gradle', 'utf8')));

  // ── 2. show password ──
  await p.click('#auth-more-btn'); await p.click('#tab-signup');
  for (const id of ['su-password', 'su-confirm']) {
    await p.fill('#' + id, 'abc12345');
    await p.click('#' + id + ' + .auth-pw-eye');
    check('create account: eye shows ' + id, await p.evaluate((i) => document.getElementById(i).type === 'text' && document.getElementById(i).nextElementSibling.getAttribute('aria-pressed') === 'true', id));
    await p.click('#' + id + ' + .auth-pw-eye');
    check('create account: eye hides ' + id + ' again', await p.evaluate((i) => document.getElementById(i).type === 'password', id));
  }
  await p.click('#su-password + .auth-pw-eye');
  await p.click('#tab-signin');
  check('switching page hides the password again', await p.evaluate(() => document.getElementById('su-password').type === 'password'));
  await p.fill('#si-password', 'abc12345'); await p.click('#si-password + .auth-pw-eye');
  check('sign in: eye shows the password', await p.evaluate(() => document.getElementById('si-password').type === 'text'));
  check('sign in: eye is a 44 px tap target with a label', await p.evaluate(() => { const e = document.querySelector('#si-password + .auth-pw-eye'); const r = e.getBoundingClientRect(); return r.width >= 44 && r.height >= 44 && /password/i.test(e.getAttribute('aria-label')); }));

  // ── 3. AI answers ──
  const ai = await p.evaluate(() => {
    const d = document.createElement('div'); document.body.appendChild(d);
    renderAIResponseSafe(d, '**Chapter: Kinematics**\n\n### Steps\n1. **Given:** $u = 0$\n2. Use \\(v = u + at\\)\n* bullet one\n- bullet two\n\n$$s = ut + \\tfrac12 at^2$$\n---\n**Answer:** 20 m\n**Exam tip:** check units ***\n<img src=x onerror="window.__xss=1">');
    const r = { text: d.innerText, ol: d.querySelectorAll('ol > li').length, ul: d.querySelectorAll('ul > li').length, strong: d.querySelectorAll('strong').length,
      math: d.querySelectorAll('.ai-math, .ai-math-block').length, answer: !!d.querySelector('.ai-answer'), tip: !!d.querySelector('.ai-tip'), chip: !!d.querySelector('.ai-chapter'),
      img: !!d.querySelector('img'), h: !!d.querySelector('.ai-h') };
    d.remove(); return r;
  });
  await p.waitForTimeout(300);
  check('AI answer: no stars or # marks left', !/\*|^#/m.test(ai.text), ai.text);
  check('AI answer: numbered steps and bullets are real lists', ai.ol === 2 && ai.ul === 2, ai);
  check('AI answer: bold, heading, maths rendered', ai.strong >= 2 && ai.h && ai.math >= 3, ai);
  check('AI answer: Chapter / Answer / Tip get their own boxes', ai.chip && ai.answer && ai.tip, ai);
  check('AI answer: HTML from the AI stays text (no XSS)', !ai.img && await p.evaluate(() => !window.__xss) && /<img/.test(ai.text));

  // sign up (mock Firebase) so the plan config and the usage API are used like on a phone
  await p.click('#tab-signup'); await p.fill('#su-name', 'Test Student'); await p.fill('#su-username', 'tstud823');
  await p.fill('#su-password', 'goodpass123'); await p.fill('#su-confirm', 'goodpass123');
  await p.click('#signup-form .auth-btn'); await p.waitForTimeout(2500);
  await p.evaluate(async () => { if (!JF_PLAN_CONFIG && typeof jfLoadPlans === 'function') await jfLoadPlans(); });
  if (!(await p.evaluate(() => !!JF_PLAN_CONFIG))) await p.evaluate((c) => { JF_PLAN_CONFIG = c; }, JSON.parse(fs.readFileSync(ROOT + '/plans.json', 'utf8')));

  // ── 4. Pro shows unlimited AI doubts ──
  const perks = await p.evaluate(() => [jfPlanPerks(JF_PLAN_CONFIG, 'pro').join('|'), jfPlanPerks(JF_PLAN_CONFIG, 'basic').join('|')]);
  check('plans: Pro has "Unlimited Lakshya AI chat"', /Unlimited Lakshya AI chat/.test(perks[0]) && /15 Lakshya AI questions a day/.test(perks[1]), perks);

  // ── 5. limit wall only for the real daily limit ──
  usageMode = 'ratelimit';
  const rl = await p.evaluate(async () => { _jfUsageBlocked = null; const r = await jfCountQuestion('practice', 'q-rl-1'); return [r.allowed, _jfServerBlockedToday(), !!document.getElementById('limit-wall')]; });
  check('a "too many requests" 429 does not block the day', rl[0] === true && rl[1] === false && rl[2] === false, rl);
  usageMode = 'daily';
  const dl = await p.evaluate(async () => { const r = await jfCountQuestion('practice', 'q-dl-1'); return [r.allowed, _jfServerBlockedToday()]; });
  check('the real daily limit still blocks (free plan)', dl[0] === false && dl[1] === true, dl);
  const proWall = await p.evaluate(() => { const g = window.getUserPlan; window.getUserPlan = () => 'pro'; showPracticeLimitWall(); const w = !!document.getElementById('limit-wall'); window.getUserPlan = g; return w; });
  check('Plus / Pro never see the free-limit wall', proWall === false);

  check('no page errors', errs.length === 0, errs);
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
