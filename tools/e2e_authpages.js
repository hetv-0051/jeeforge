/* v8.1 sign-in pages (phone test feedback): one page at a time (welcome → sign in / create account / forgot password /
   Google), every message right under the button that was pressed and inside the screen (no scrolling up), the wrong
   field marked, Google shows "Signing you in…" after an account is picked and, when Android reports "cancelled", says
   what to do (Try again / Continue in Chrome / email). Moving background on the sign-in screen.
   Run: NODE_PATH=$(npm root -g) node tools/e2e_authpages.js */
const { chromium } = require('playwright'); const fs = require('fs');
const ROOT = require('path').join(__dirname, '..');
let fails = 0;
const check = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 300) : '')); if (!cond) fails++; };

async function open(b, app, h) {
  const ctx = await b.newContext({ viewport: { width: 390, height: h || 700 } });
  if (app) await ctx.addInitScript(() => {
    window.__nat = [];
    window.JFNativeBridge = { onmessage: null, postMessage(s) {
      const m = JSON.parse(s); __nat.push(m); const send = (o, ms) => setTimeout(() => this.onmessage && this.onmessage({ data: JSON.stringify(o) }), ms || 5);
      if (m.cmd === 'hello') return send({ id: m.id, ok: true, result: { versionCode: 7, versionName: '8.1.0', billing: true, browserSignIn: true, reminder: { on: false } } });
      if (m.cmd === 'signInGoogle') {
        if (window.__picker === 'ok') return send({ id: m.id, ok: true, result: { idToken: 'googleidtokenabc123' } }, 600);
        return send({ id: m.id, ok: false, code: 'cancelled', error: 'android.credentials.GetCredentialException.TYPE_USER_CANCELED' }, 300);
      }
      return send({ id: m.id, ok: true, result: true });
    } };
  });
  await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com|razorpay\.com/, (r) => r.abort());
  await ctx.route(/firebasedatabase\.app|firebaseio\.com/, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: 'null' }));
  await ctx.route(/api\.jeeforge\.example/, (r) => { const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' };
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    const u = new URL(r.request().url());
    if (u.pathname === '/plans') return r.fulfill({ headers: H, contentType: 'application/json', body: fs.readFileSync(ROOT + '/backend/plans.config.json') });
    r.fulfill({ headers: H, contentType: 'application/json', body: '{"allowed":true,"tester":false}' }); });
  await ctx.route(/^https:\/\/jeeforge\.test\//, (r) => { const u = new URL(r.request().url()); const f = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname);
    if (/vendor\/firebase\/firebase-app-compat/.test(f)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(ROOT + '/tools/fbmock.js', 'utf8') });
    if (/vendor\/firebase\//.test(f)) return r.fulfill({ contentType: 'text/javascript', body: '' });
    const fp = ROOT + f; if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ body: fs.readFileSync(fp), contentType: f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'application/json' }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
  await p.goto('https://jeeforge.test/' + (app ? '?src=app' : '')); await p.waitForTimeout(1500);
  return { ctx, p, errs };
}
const vis = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); return !!(e && e.offsetParent !== null); }, sel);
// the message box of the visible page: shown, below the button, and fully inside the screen
const msgOk = (p, btn, re) => p.evaluate(([btn, re]) => {
  const page = [...document.querySelectorAll('#auth-screen .auth-page')].find((x) => x.offsetParent !== null);
  const m = page && page.querySelector('.auth-msg'); if (!m || m.offsetParent === null) return { ok: false, why: 'no message' };
  const r = m.getBoundingClientRect(); const b = document.querySelector(btn).getBoundingClientRect();
  return { ok: new RegExp(re, 'i').test(m.textContent) && r.top >= b.bottom - 1 && r.top >= 0 && r.bottom <= innerHeight, text: m.textContent, top: r.top, btn: b.bottom, h: innerHeight };
}, [btn, re]);

(async () => {
  const b = await chromium.launch();
  { const { ctx, p, errs } = await open(b, false, 640);
    check('welcome page: Google first, then email/username and create account; forms hidden', await vis(p, '#auth-google-main') && await vis(p, '#auth-more-btn') && await vis(p, '#auth-new-btn') && !(await vis(p, '#si-username')) && !(await vis(p, '#su-name')));
    check('moving background: blobs and waves animate on the sign-in screen', await p.evaluate(() => ['.auth-wave-1', '.auth-wave-2', '.auth-blob-1'].every((s) => { const e = document.querySelector(s); return e && getComputedStyle(e).animationName !== 'none' && /infinite/.test(getComputedStyle(e).animationIterationCount); })));
    await p.click('#auth-more-btn'); await p.waitForTimeout(300);
    check('sign-in page: its own page (welcome hidden, title "Sign in", back button)', await vis(p, '#si-username') && !(await vis(p, '#auth-google-main')) && /Sign in/.test(await p.textContent('#auth-page-title')) && await vis(p, '.auth-back-ico'));
    await p.click('#si-btn'); await p.waitForTimeout(300);
    check('sign-in: empty → message under the button, email field marked', (await msgOk(p, '#si-btn', 'email or username')).ok && await p.evaluate(() => document.getElementById('si-username').classList.contains('auth-inp-bad')));
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.fill('#si-username', 'nobody'); await p.fill('#si-password', 'wrongpass1'); await p.click('#si-btn'); await p.waitForTimeout(600);
    const w = await msgOk(p, '#si-btn', 'Wrong email/username or password');
    check('sign-in: wrong password → message right under "Sign in", inside the screen (no scrolling up)', w.ok, w);
    check('sign-in: password field marked; typing clears the mark', await p.evaluate(() => document.getElementById('si-password').classList.contains('auth-inp-bad')) && (await p.type('#si-password', 'x'), await p.evaluate(() => !document.getElementById('si-password').classList.contains('auth-inp-bad'))));
    check('sign-in: no message at the top of the card', !(await p.$('#auth-error')));
    await p.click('button:has-text("Forgot password?")'); await p.waitForTimeout(300);
    check('forgot page: own page with email field', await vis(p, '#fp-email') && !(await vis(p, '#si-username')) && /Reset/.test(await p.textContent('#auth-page-title')));
    await p.click('#fp-btn'); await p.waitForTimeout(200);
    check('forgot: no email → message under "Send reset link"', (await msgOk(p, '#fp-btn', 'email of your account')).ok);
    await p.fill('#fp-email', 'me@example.com'); await p.click('#fp-btn'); await p.waitForTimeout(400);
    check('forgot: sent → success under the button (does not say if the account exists)', (await msgOk(p, '#fp-btn', 'If an account uses me@example.com')).ok);
    await p.click('.auth-back-ico'); await p.waitForTimeout(200);
    check('back arrow → welcome page again', await vis(p, '#auth-google-main') && !(await vis(p, '#fp-email')));
    await p.click('#auth-new-btn'); await p.waitForTimeout(200);
    check('create account: own page from the welcome page', await vis(p, '#su-name') && /Create your free account/.test(await p.textContent('#auth-page-title')));
    await p.fill('#su-name', 'Asha'); await p.fill('#su-username', 'asha@'); await p.click('#su-btn'); await p.waitForTimeout(200);
    check('create account: bad email → message under "Create account", field marked', (await msgOk(p, '#su-btn', 'email does not look right')).ok && await p.evaluate(() => document.getElementById('su-username').classList.contains('auth-inp-bad')));
    await p.fill('#su-username', 'asha_1'); await p.fill('#su-password', 'goodpass1'); await p.fill('#su-confirm', 'goodpass2'); await p.click('#su-btn'); await p.waitForTimeout(200);
    check('create account: passwords differ → message under the button, confirm field marked', (await msgOk(p, '#su-btn', 'not the same')).ok && await p.evaluate(() => document.getElementById('su-confirm').classList.contains('auth-inp-bad')));
    await p.fill('#su-username', 'asha@example.com'); await p.fill('#su-confirm', 'goodpass1'); await p.click('#su-btn'); await p.waitForTimeout(1500);
    check('create account with an email works (email accounts can reset passwords)', await p.evaluate(() => (firebase.auth().currentUser || {}).email === 'asha@example.com'));
    check('web pages: no page errors', errs.length === 0, errs);
    await ctx.close(); }
  { const { ctx, p, errs } = await open(b, true, 700);
    await p.click('#auth-google-main'); await p.waitForTimeout(100);
    check('app Google: page "Opening Google…" while the picker is up', await vis(p, '#auth-p-google') && /Opening Google/.test(await p.textContent('#auth-g-title')) && !(await vis(p, '#auth-google-main')));
    await p.waitForTimeout(600);
    const t = (await p.textContent('#auth-p-google')).replace(/\s+/g, ' ');
    check('app Google "cancelled" (also what Android says when the app is not registered) → explains, offers Try again / Chrome / email', /was closed/.test(t) && /Continue in Chrome/.test(t) && await vis(p, '#auth-g-retry') && await vis(p, '#auth-g-chrome'), t.slice(0, 220));
    check('app Google cancelled: not sent to Chrome by itself', !(await p.evaluate(() => __nat.some((m) => m.cmd === 'signInBrowser'))));
    await p.click('#auth-g-chrome'); await p.waitForTimeout(300);
    check('"Continue in Chrome" → Chrome sign-in starts, page says to finish in Chrome', await p.evaluate(() => __nat.some((m) => m.cmd === 'signInBrowser')) && /Finish in Chrome/.test(await p.textContent('#auth-g-title')));
    await p.evaluate(() => { window.__picker = 'ok'; jfAuthPage('welcome'); }); await p.click('#auth-google-main'); await p.waitForTimeout(700);
    check('app Google: account picked → "Signing you in…" at once (no more "nothing happens")', /Signing you in|Signed in/.test(await p.evaluate(() => document.body.innerText)) || await p.evaluate(() => !!firebase.auth().currentUser));
    await p.waitForTimeout(1200);
    check('app Google: then signed in', await p.evaluate(() => /^uid_google_/.test((firebase.auth().currentUser || {}).uid || '')));
    check('app pages: no page errors', errs.length === 0, errs);
    await ctx.close(); }
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
