/* v7.6 premium-gate client test. A fake gate answers like netlify/edge-functions/gate: gated files need
   "Authorization: Bearer <token>" from a Pro user (or the cookie it sets). Checks the app's side:
   free users never ask for gated files, Pro users send the token and get Advanced / JEE Phy-Chem packs.
   Run: NODE_PATH=$(npm root -g) node tools/e2e_gate.js */
const { chromium } = require('playwright'); const fs = require('fs');
const ROOT = require('path').join(__dirname, '..');
const GATED = /^\/data\/pyq\/(JEE_ADV\/|practice_ADV\.json|practice_JEE_PC\.json|practice_JEE\.json|img\/adv\/|img\/advold\/|fig\/)/;
let fails = 0;
const check = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info) : '')); if (!cond) fails++; };

async function session(b, { pro, exam, user }) {
  const st = { pro, hits: [], denied: [] };
  const ctx = await b.newContext({ viewport: { width: 412, height: 900 } });
  const errs = [];
  await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com/, r => r.abort());
  await ctx.route(/firebasedatabase\.app/, r => {
    const u = new URL(r.request().url()); const path = decodeURIComponent(u.pathname.replace(/^\//, '').replace(/\.json$/, ''));
    let body = null;
    if (/\/plan$/.test(path)) body = st.pro ? { plan: 'pro', term: 'monthly', planActivatedAt: Date.now() - 1e6, planExpiresAt: Date.now() + 30 * 86400000 } : null;
    else if (/\/exam$/.test(path) && r.request().method() === 'GET') body = { exam, changes: 0, setAt: 1 };
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(body) });
  });
  await ctx.route(/api\.jeeforge\.example/, r => { const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' };
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    const u = new URL(r.request().url());
    if (u.pathname === '/plans') return r.fulfill({ headers: H, contentType: 'application/json', body: fs.readFileSync(ROOT + '/backend/plans.config.json') });
    return r.fulfill({ headers: H, contentType: 'application/json', body: '{"allowed":true}' }); });
  await ctx.route(/^https:\/\/jeeforge\.test\//, r => { const u = new URL(r.request().url()); let f = u.pathname === '/' ? '/index.html' : u.pathname;
    if (/vendor\/firebase\/firebase-app-compat/.test(f)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(ROOT + '/tools/fbmock.js', 'utf8') });
    if (/vendor\/firebase\//.test(f)) return r.fulfill({ contentType: 'text/javascript', body: '' });
    const h = r.request().headers(); const auth = h['authorization'] || '', ck = h['cookie'] || '';
    let setCookie = null;
    if (GATED.test(f) || f === '/api/gate') {
      st.hits.push({ f, bearer: /^Bearer TOKEN_/.test(auth), cookie: /jf_gate=ok/.test(ck) });
      if (!(st.pro && (/^Bearer TOKEN_/.test(auth) || /jf_gate=ok/.test(ck)))) { st.denied.push(f); return r.fulfill({ status: st.pro ? 401 : 403, contentType: 'application/json', body: '{"error":"pro_required"}' }); }
      setCookie = 'jf_gate=ok; Path=/data/pyq; Max-Age=21600; Secure; SameSite=Strict';
      if (f === '/api/gate') return r.fulfill({ status: 204, headers: { 'set-cookie': setCookie } });
    }
    const fp = ROOT + f; if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' });
    const ct = f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.json') ? 'application/json' : f.endsWith('.webp') ? 'image/webp' : 'application/octet-stream';
    r.fulfill({ body: fs.readFileSync(fp), contentType: ct, headers: setCookie ? { 'set-cookie': setCookie } : {} }); });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  p.on('dialog', d => d.accept());
  await p.goto('https://jeeforge.test/'); await p.waitForTimeout(2500);
  await p.click('#auth-more-btn'); await p.click('#tab-signup'); await p.fill('#su-name', 'Gate'); await p.fill('#su-username', user); await p.fill('#su-password', 'goodpass123'); await p.fill('#su-confirm', 'goodpass123');
  await p.click('#signup-form .auth-btn'); await p.waitForTimeout(1500);
  await p.evaluate((ex) => { profile.exam = ex; profile.level = 'class12'; profile.name = 'Gate'; finishOnboarding(); document.querySelectorAll('.modal-overlay').forEach(o => o.remove()); }, exam);
  await p.waitForTimeout(9000);   // the 7-second setup animation loads the track's packs
  return { st, ctx, p, errs, R: (x, a) => p.evaluate(x, a) };
}
const advInQ = (R) => R(() => (typeof jfAllQuestions === 'function' ? jfAllQuestions() : Q).filter((q) => q.pyq && q.pyq.exam === 'JEE_ADV').length);

(async () => {
  const b = await chromium.launch();
  { // Free, JEE Main
    const s = await session(b, { pro: false, exam: 'JEE_MAIN', user: 'gatefree1' });
    check('free JEE: no gated requests at all', s.st.hits.length === 0, s.st.hits);
    check('free JEE: Main PYQs loaded', await s.R(() => (typeof jfAllQuestions === 'function' ? jfAllQuestions() : Q).filter((q) => q.pyq && q.pyq.exam === 'JEE_MAIN').length) === 8078);
    check('free JEE: no Advanced PYQs in memory', await advInQ(s.R) === 0);
    const msg = await s.R(async () => { try { await jfLoadPaper('JEE_ADV_2023_P1'); return 'loaded'; } catch (e) { return e.message; } });
    check('free JEE: Advanced paper refused by the server', msg === 'This paper is included in Pro', msg);
    check('free: no page errors', s.errs.length === 0, s.errs);
    await s.ctx.close();
  }
  { // Pro, JEE Main
    const s = await session(b, { pro: true, exam: 'JEE_MAIN', user: 'gatepro1' });
    const adv = s.st.hits.find((h) => h.f === '/data/pyq/practice_ADV.json');
    check('pro JEE: practice_ADV requested with the ID token', adv && adv.bearer, s.st.hits);
    check('pro JEE: 808 Advanced PYQs loaded', await advInQ(s.R) === 808);
    check('pro JEE: never asked for the NEET-only pack', !s.st.hits.some((h) => h.f === '/data/pyq/practice_JEE_PC.json'));
    const n = await s.R(async () => (await jfLoadPaper('JEE_ADV_2023_P1')).questions.length);
    check('pro JEE: Advanced paper loads', n > 0, n);
    const img = await s.R(async () => (await fetch('/data/pyq/img/adv/a2023_1_1.webp')).status);   // no header: needs the cookie
    check('pro JEE: Advanced image loads with the gate cookie', img === 200, { img, hit: s.st.hits[s.st.hits.length - 1] });
    check('pro: no denied gated requests', s.st.denied.length === 0, s.st.denied);
    // plan ends → cached premium files are dropped
    s.st.pro = false;
    await s.R(async () => { await refreshPlanFromServer(); await new Promise((r) => setTimeout(r, 300)); });
    check('downgrade: cache purge ran', await s.R(() => LS.get('jf_gated_cached', 0)) === 0);
    check('pro: no page errors', s.errs.length === 0, s.errs);
    await s.ctx.close();
  }
  { // Pro, NEET with JEE Phy/Chem switched on
    const s = await session(b, { pro: true, exam: 'NEET', user: 'gateneet1' });
    await s.R(() => jfSetMix('neetJee', true)); await s.p.waitForTimeout(2500);
    const pc = s.st.hits.find((h) => h.f === '/data/pyq/practice_JEE_PC.json');
    check('pro NEET: JEE Phy/Chem pack requested with the ID token', pc && pc.bearer, s.st.hits);
    check('pro NEET: no Advanced-paper / practice_ADV request', !s.st.hits.some((h) => /practice_ADV|JEE_ADV\//.test(h.f)));
    { const c = await s.R(() => { const a = (typeof jfAllQuestions === 'function' ? jfAllQuestions() : Q).filter((q) => q.pyq && q.pyq.exam === 'JEE_ADV'); return { phyChem: a.filter((q) => q.s === 'physics' || q.s === 'chemistry').length, maths: a.filter((q) => q.s === 'mathematics').length }; });
    check('pro NEET: JEE Advanced Phy/Chem PYQs loaded, no Advanced maths', c.phyChem === 549 && c.maths === 0, c); }
    check('neet: no page errors', s.errs.length === 0, s.errs);
    await s.ctx.close();
  }
  console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
  await b.close(); process.exit(fails ? 1 : 0);
})();
