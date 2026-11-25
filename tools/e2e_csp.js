/* v7.6 CSP test: the app runs with script-src WITHOUT 'unsafe-inline' (header + meta), every data-on* action that
   appears in the DOM during a tour of all tabs must parse and name a real function, and real clicks must not
   produce CSP violations or action errors. Run: NODE_PATH=$(npm root -g) node tools/e2e_csp.js */
const { chromium } = require('playwright'); const fs = require('fs');
const ROOT = require('path').join(__dirname, '..');
const toml = fs.readFileSync(ROOT + '/netlify.toml', 'utf8');
const CSP = (/Content-Security-Policy\s*=\s*"([^"]+)"/.exec(toml) || [])[1] || '';
let fails = 0;
const check = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 1500) : '')); if (!cond) fails++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 412, height: 900 } });
  const errs = [];
  await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com/, r => r.abort());
  await ctx.route(/firebasedatabase\.app/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: 'null' }));
  await ctx.route(/api\.jeeforge\.example/, r => { const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' };
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    const u = new URL(r.request().url());
    if (u.pathname === '/plans') return r.fulfill({ headers: H, contentType: 'application/json', body: fs.readFileSync(ROOT + '/backend/plans.config.json') });
    return r.fulfill({ headers: H, contentType: 'application/json', body: '{"allowed":true}' }); });
  await ctx.route(/^https:\/\/jeeforge\.test\//, r => { const u = new URL(r.request().url()); let f = u.pathname === '/' ? '/index.html' : u.pathname;
    if (/vendor\/firebase\/firebase-app-compat/.test(f)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(ROOT + '/tools/fbmock.js', 'utf8') });
    if (/vendor\/firebase\//.test(f)) return r.fulfill({ contentType: 'text/javascript', body: '' });
    const fp = ROOT + f; if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' });
    const ct = f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.json') ? 'application/json' : f.endsWith('.webp') ? 'image/webp' : f.endsWith('.png') ? 'image/png' : 'application/octet-stream';
    r.fulfill({ body: fs.readFileSync(fp), contentType: ct, headers: CSP && ct === 'text/html' ? { 'Content-Security-Policy': CSP } : {} }); });
  await ctx.addInitScript(() => {
    window.__csp = []; window.__acts = new Set();
    document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(e.violatedDirective + ' ' + (e.blockedURI || '') + ' ' + (e.sample || '')));
    const grab = (root) => { if (!root.querySelectorAll) return; const all = [root, ...root.querySelectorAll('*')];
      all.forEach((el) => { if (!el.attributes) return; for (const a of el.attributes) if (a.name.startsWith('data-on')) window.__acts.add(a.value); }); };
    new MutationObserver((ms) => ms.forEach((m) => { m.addedNodes.forEach(grab); if (m.type === 'attributes' && m.attributeName.startsWith('data-on')) window.__acts.add(m.target.getAttribute(m.attributeName)); }))
      .observe(document, { subtree: true, childList: true, attributes: true });
    document.addEventListener('DOMContentLoaded', () => grab(document));
  });
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|status of 404/.test(m.text())) errs.push('CONSOLE ' + m.text().slice(0, 200)); });
  p.on('dialog', d => d.dismiss());
  await p.goto('https://jeeforge.test/'); await p.waitForTimeout(2500);
  check('CSP header used by the test', /script-src 'self'/.test(CSP) && !/script-src[^;]*'unsafe-inline'/.test(CSP), CSP.slice(0, 120));
  const meta = await p.evaluate(() => (document.querySelector('meta[http-equiv="Content-Security-Policy"]') || {}).content || '');
  check('meta CSP has no unsafe-inline in script-src', !/script-src[^;]*'unsafe-inline'/.test(meta));
  // real clicks through sign-up
  await p.click('#auth-more-btn'); await p.click('#tab-signup'); await p.fill('#su-name', 'Csp'); await p.fill('#su-username', 'csptest1'); await p.fill('#su-password', 'goodpass123'); await p.fill('#su-confirm', 'goodpass123');
  await p.click('#signup-form .auth-btn'); await p.waitForTimeout(1500);
  check('sign-up worked through clicks', await p.evaluate(() => !!(window._jfUser || (typeof _jfUser !== 'undefined' && _jfUser))));
  await p.evaluate(() => { profile.exam = 'JEE_MAIN'; profile.level = 'class12'; profile.name = 'Csp'; finishOnboarding(); });
  await p.waitForTimeout(9000);
  await p.evaluate(() => { document.querySelectorAll('.modal-overlay').forEach(o => o.remove()); try { jfCloseTour(); } catch (e) {} });
  const SKIP = /doSignOut|DeleteAccount|signOut|reload|location|Razorpay|selectPlan|startCheckout|buy|pay\(|window\.open|share|Share|print|download|Download|export|Import|adminHandle|click\(\)|jfLogout|submitEmailAuth|exitMock|submitMock|finishMock|startMockTest|openPlans|showUpgradeSheet|openPlanSheet|jfStartTrial/;
  let clicked = 0;
  for (const tab of ['home', 'practice', 'progress', 'syllabus', 'notes', 'profile']) {
    const nav = await p.$('[data-onclick="switchTab(\'' + tab + '\')"]');
    if (nav && await nav.isVisible()) await nav.click(); else await p.evaluate((t) => switchTab(t), tab);
    await p.waitForTimeout(600);
    const n = await p.evaluate(() => document.querySelectorAll('[data-onclick]').length);
    for (let i = 0; i < Math.min(n, 60); i++) {
      const done = await p.evaluate(({ i, skip }) => {
        const els = [...document.querySelectorAll('[data-onclick]')].filter((e) => e.offsetParent !== null && !new RegExp(skip).test(e.getAttribute('data-onclick')));
        const el = els[i]; if (!el) return null;
        el.scrollIntoView({ block: 'center' }); return el.getAttribute('data-onclick');
      }, { i, skip: SKIP.source });
      if (!done) break;
      try {
        const handle = await p.evaluateHandle(({ i, skip }) => [...document.querySelectorAll('[data-onclick]')].filter((e) => e.offsetParent !== null && !new RegExp(skip).test(e.getAttribute('data-onclick')))[i], { i, skip: SKIP.source });
        await handle.asElement().click({ timeout: 1500, force: true }); clicked++;
      } catch (e) {}
      await p.waitForTimeout(150);
      await p.evaluate((t) => { try { if (typeof _mock !== 'undefined' && _mock && typeof jfAbandonMock === 'function') jfAbandonMock(); } catch (e) {}
        document.querySelectorAll('.modal-overlay,[role="dialog"],.jfx-overlay,.jfx-sheet-ov,#mock-screen,#mock-confirm,#mock-review').forEach((o) => { try { o.remove(); } catch (e) {} });
        try { showScreen('main-app'); } catch (e) {} try { switchTabSilent(t); } catch (e) {} }, tab);
    }
  }
  check('clicked through the app', clicked > 40, clicked);
  const res = await p.evaluate(() => {
    const ok = new Set(['LS', '_jfIstDay', 'document', 'JSON', 'Date', 'Math', 'String', 'Number', 'encodeURIComponent', 'decodeURIComponent', 'parseInt', 'parseFloat', 'console', 'alert', 'confirm']);
    const bad = [], unknown = [];
    const ids = (n, out) => { if (!n || typeof n !== 'object') return out; if (n.t === 'id') out.push(n.v); for (const k in n) if (k !== 'v' || n.t !== 'lit') { const v = n[k]; if (Array.isArray(v)) v.forEach((x) => Array.isArray(x) ? x.forEach((y) => ids(y, out)) : ids(x, out)); else if (v && typeof v === 'object') ids(v, out); } return out; };
    for (const code of window.__acts) {
      let ast; try { ast = jfParseAction(code); } catch (e) { bad.push(e.message + ' :: ' + code.slice(0, 100)); continue; }
      ids(ast, []).forEach((id) => { if (!ok.has(id) && typeof window[id] === 'undefined') unknown.push(id + ' :: ' + code.slice(0, 80)); });
    }
    return { total: window.__acts.size, bad, unknown: [...new Set(unknown)], csp: window.__csp };
  });
  check('actions seen in the DOM', res.total >= 120, res.total);
  // Every handler written literally in the source (incl. screens the tour does not open) must parse too.
  const lit = [];
  const re = /data-on(?:click|change|input|keydown|mouseover|mouseout|dragover|dragleave|drop)=(\\?["'])(.*?)(?<!\\)\1/g;
  for (const f of ['index.html', 'app.js', 'jf-ui.js', 'jf-exam.js']) {
    const src = fs.readFileSync(ROOT + '/' + f, 'utf8'); let m;
    while ((m = re.exec(src))) { let body = m[2]; if (/\$\{|' \+|\+ '|" \+/.test(body)) continue;   // built at runtime: covered by the tour
      if (f !== 'index.html') body = body.replace(/\\'/g, "'"); lit.push(f + ' :: ' + body.replace(/&quot;/g, '"').replace(/&amp;/g, '&')); }
  }
  const litBad = await p.evaluate((list) => list.filter((x) => { try { jfParseAction(x.split(' :: ')[1]); return false; } catch (e) { return true; } }), lit);
  check('every literal handler in the source parses (' + lit.length + ')', lit.length > 150 && litBad.length === 0, litBad);
  check('every action parses', res.bad.length === 0, res.bad);
  check('every action names a real function', res.unknown.length === 0, res.unknown);
  check('no CSP violations', res.csp.length === 0, res.csp);
  check('no page / action errors', errs.length === 0, errs);
  console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
  await b.close(); process.exit(fails ? 1 : 0);
})();
