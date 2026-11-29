/* v8.1 testers + pretend Google Play (test APK): tester gets Pro at sign-in (server decides by email), "Test tools"
   card with Free/Plus/Pro, purchases through the normal Play flow with Google's test cards: approves → /play/verify,
   declines → failed message, slow card → pending then purchased. Non-testers: no card, plan untouched.
   Run: NODE_PATH=$(npm root -g) node tools/e2e_testbuild.js */
const { chromium } = require('playwright'); const fs = require('fs');
const ROOT = require('path').join(__dirname, '..');
let fails = 0;
const check = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 300) : '')); if (!cond) fails++; };
const KEY = 'k'.repeat(32);

async function run(b, testBuild, isTester, card) {
  const api = []; const db = { plan: 'null' }; const fut = Date.now() + 30 * 864e5;
  const ctx = await b.newContext({ viewport: { width: 412, height: 900 } });
  await ctx.addInitScript(([testBuild, KEY, card]) => {
    window.__nat = [];
    window.JFNativeBridge = { onmessage: null, postMessage(s) {
      const m = JSON.parse(s); __nat.push(m); const send = (o, ms) => setTimeout(() => this.onmessage && this.onmessage({ data: JSON.stringify(o) }), ms || 5);
      if (m.cmd === 'hello') return send({ id: m.id, ok: true, result: { versionCode: 7, versionName: '8.1.0', billing: true, browserSignIn: true, reminder: { on: false }, testBuild } });
      if (m.cmd === 'products') return send({ id: m.id, ok: true, result: m.args.ids.map((id) => ({ id, price: '₹699.00', micros: 699e6, currency: 'INR' })) });
      if (m.cmd === 'buy') {   // what FakeBilling.java does for each Google test card
        send({ id: m.id, ok: true, result: true });
        const tok = 'sandbox_' + (window.__card || 'a').repeat(32);
        if (window.__card === 'd') return send({ event: 'purchase', data: { error: 'failed' } }, 80);
        if (window.__card === 's') { send({ event: 'purchase', data: { id: m.args.id, token: tok, state: 'pending', test: true } }, 80); return send({ event: 'purchase', data: { id: m.args.id, token: tok, state: 'purchased', test: true } }, 1500); }
        return send({ event: 'purchase', data: { id: m.args.id, token: tok, state: 'purchased', test: true } }, 80);
      }
      if (m.cmd === 'restore') return send({ id: m.id, ok: true, result: [] });
      return send({ id: m.id, ok: true, result: true });
    } };
  }, [testBuild, KEY, card]);
  await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com|razorpay\.com/, (r) => r.abort());
  await ctx.route(/firebasedatabase\.app|firebaseio\.com/, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: /\/plan\.json/.test(r.request().url()) ? db.plan : 'null' }));
  await ctx.route(/api\.jeeforge\.example/, (r) => { const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' };
    const u = new URL(r.request().url()); if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    api.push(u.pathname + ' ' + (r.request().postData() || ''));
    const J = (o, st) => r.fulfill({ status: st || 200, headers: H, contentType: 'application/json', body: JSON.stringify(o) });
    if (u.pathname === '/plans') return J(JSON.parse(fs.readFileSync(ROOT + '/backend/plans.config.json')));
    if (u.pathname === '/test/pro') { if (!isTester) return J({ tester: false }); db.plan = JSON.stringify({ plan: 'pro', term: 'tester', planActivatedAt: Date.now(), planExpiresAt: fut }); return J({ tester: true, granted: true, plan: 'pro', message: { id: '77', title: 'Testing ends Friday', text: 'Please leave a review <b>x</b>', action: 'feedback', answered: false } }); }
    if (u.pathname === '/test/feedback') return J({ ok: true });
    if (u.pathname === '/test/plan') { const p = JSON.parse(r.request().postData()).plan; db.plan = p === 'free' ? JSON.stringify({ plan: 'free', planExpiresAt: 0 }) : JSON.stringify({ plan: p, term: 'tester', planActivatedAt: Date.now(), planExpiresAt: fut }); return J({ ok: true, plan: p }); }
    if (u.pathname === '/quote') return J({ amount: 69900, listAmount: 69900, credit: 0, kind: 'new' });
    if (u.pathname === '/play/verify') { if (!isTester) return J({ error: 'Test purchases are only for test accounts' }, 403); db.plan = JSON.stringify({ plan: 'basic', term: 'exam_pass', planActivatedAt: Date.now(), planExpiresAt: fut, source: 'play' }); return J({ success: true, plan: 'basic' }); }
    if (u.pathname === '/profile/details') return J({ complete: true, details: { name: 'A', mobile: '9999999999' } });
    if (u.pathname === '/consent/status') return J({ checked: true, dobSet: true, allowed: true, minor: false });
    J({ allowed: true, ok: true }); });
  await ctx.route(/^https:\/\/jeeforge\.test\//, (r) => { const u = new URL(r.request().url()); const f = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname);
    if (/vendor\/firebase\/firebase-app-compat/.test(f)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(ROOT + '/tools/fbmock.js', 'utf8') });
    if (/vendor\/firebase\//.test(f)) return r.fulfill({ contentType: 'text/javascript', body: '' });
    const fp = ROOT + f; if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ body: fs.readFileSync(fp), contentType: f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'application/json' }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
  await p.goto('https://jeeforge.test/?src=app'); await p.waitForTimeout(1500);
  await p.click('#auth-more-btn'); await p.click('#tab-signup'); await p.fill('#su-name', 'Tester'); await p.fill('#su-username', 'tb' + (testBuild ? 1 : 0)); await p.fill('#su-password', 'goodpass123'); await p.fill('#su-confirm', 'goodpass123');
  await p.click('#signup-form .auth-btn'); await p.waitForTimeout(1500);
  await p.evaluate(() => { profile.exam = 'JEE_MAIN'; selectLevel('class12'); }); if (await p.$('#ob-look-around')) await p.click('#ob-look-around'); await p.waitForTimeout(3500);
  return { ctx, p, api, errs, db };
}

async function buyPlus(p) {
  await p.evaluate(() => openPlans && openPlans()); await p.waitForTimeout(900);
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#jfx-plans .jfx-plan-cta')).find((x) => /Get Plus/.test(x.textContent)); b && b.click(); });
}
(async () => {
  const b = await chromium.launch();
  { const { ctx, p, api, errs } = await run(b, true, true);
    check('tester: asks the server at sign-in (no key in the app)', api.some((x) => x.startsWith('/test/pro {}')));
    check('owner message: popup for testers (text shown as text) with stars', await p.isVisible('#jf-tmsg') && /Testing ends Friday/.test(await p.textContent('#jf-tmsg')) && /<b>x<\/b>/.test(await p.textContent('#jf-tmsg')) && (await p.$$('#jf-tmsg .jf-tmsg-star')).length === 5);
    await p.click('#jf-tmsg .jf-tmsg-go'); await p.waitForTimeout(200);
    check('owner message: no stars → asks for stars, nothing sent', !api.some((x) => x.startsWith('/test/feedback')) && await p.isVisible('#jf-tmsg'));
    await p.click('#jf-tmsg .jf-tmsg-star:nth-child(4)'); await p.fill('#jf-tmsg textarea', 'Mock tests are great'); await p.click('#jf-tmsg .jf-tmsg-go'); await p.waitForTimeout(500);
    check('owner message: 4 stars + text sent to the server, popup closes', api.some((x) => /^\/test\/feedback .*"msgId":"77".*"stars":4.*Mock tests are great/.test(x)) && !(await p.$('#jf-tmsg')));
    check('tester: plan is Pro', await p.evaluate(() => getUserPlan() === 'pro'));
    await p.evaluate(() => { switchTab('profile'); renderProfile(); }); await p.waitForTimeout(500);
    const card = (await p.textContent('#jf-testbuild')).replace(/\s+/g, ' ');
    check('tester: Profile shows Test tools (pretend Google Play, test cards, Free/Plus/Pro)', /Test tools/.test(card) && /pretend Google Play/.test(card) && /test cards/.test(card) && /Free/.test(card) && /Plus/.test(card), card.slice(0, 200));
    await p.click('#jf-testbuild button:has-text("Free")'); await p.waitForTimeout(700);
    check('test tools: switch to Free → server /test/plan, plan now Free', api.some((x) => /^\/test\/plan .*"plan":"free"/.test(x)) && await p.evaluate(() => getUserPlan() === 'free'));
    // Test card, always declines
    await p.evaluate(() => { window.__card = 'd'; }); await buyPlus(p); await p.waitForTimeout(1500);
    check('test card "always declines": no server call, failed message, still Free', !api.some((x) => x.startsWith('/play/verify')) && /did not go through/i.test(await p.evaluate(() => document.body.innerText)) && await p.evaluate(() => getUserPlan() === 'free'));
    // Slow test card
    await p.evaluate(() => { window.__card = 's'; document.querySelectorAll('.toast').forEach((t) => t.remove()); }); await buyPlus(p); await p.waitForTimeout(600);
    check('slow test card: "pending" first, nothing unlocked yet', /pending/i.test(await p.evaluate(() => document.body.innerText)) && !api.some((x) => x.startsWith('/play/verify')));
    await p.waitForTimeout(2500);
    const v = api.find((x) => x.startsWith('/play/verify'));
    check('slow test card: then purchased → /play/verify with the test token → Plus', !!v && /"purchaseToken":"sandbox_s+"/.test(v) && /"productId":"plus_(month|pass)"/.test(v) && await p.evaluate(() => getUserPlan() === 'basic'), v);
    // Test card, always approves (upgrade to Pro)
    await p.evaluate(() => { window.__card = 'a'; }); await p.evaluate(() => openPlans && openPlans()); await p.waitForTimeout(900);
    await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#jfx-plans .jfx-plan-cta')).find((x) => /Pro/.test(x.textContent)); b && b.click(); }); await p.waitForTimeout(2500);
    check('test card "always approves": /play/verify called with a test token', api.filter((x) => x.startsWith('/play/verify')).some((x) => /sandbox_a+/.test(x)));
    check('tester: no page errors', errs.length === 0, errs);
    await ctx.close(); }
  { const { ctx, p, api, errs } = await run(b, true, false);
    await p.evaluate(() => { switchTab('profile'); renderProfile(); }); await p.waitForTimeout(500);
    check('not on the tester list: no Test tools, plan not changed', (await p.textContent('#jf-testbuild')).trim() === '' && await p.evaluate(() => getUserPlan() === 'free') && !api.some((x) => x.startsWith('/test/plan')));
    check('not a tester: no page errors', errs.length === 0, errs);
    await ctx.close(); }
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
