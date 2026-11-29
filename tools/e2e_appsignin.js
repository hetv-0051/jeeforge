/* v8.1 Google sign-in in the Android app: (1) phone account picker with the real Web client ID; (2) when the picker
   fails with config/error, the page opens Google sign-in in Chrome (Custom Tab) with a fresh nonce, logs the real
   Credential Manager error (scrubbed) to /log, and on the way back swaps the one-time code + nonce for a Firebase custom
   token; (3) cold start (#jfauth=); (4) /app-signin.html itself: nonce from the #fragment, Firebase redirect sign-in,
   /auth/app-code with the ID token, signed out of Chrome again, intent:// link to com.jeeforge.app only.
   Run: NODE_PATH=$(npm root -g) node tools/e2e_appsignin.js */
const { chromium } = require('playwright'); const fs = require('fs');
const ROOT = require('path').join(__dirname, '..');
let fails = 0;
const check = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 300) : '')); if (!cond) fails++; };
const CODE = 'C'.repeat(20) + 'abcdefghij_-0123456789z';   // 43 chars like a real code

function serve(ctx, apiHost, api) {
  const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' };
  const apiRoute = (r) => {
    const u = new URL(r.request().url());
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    api.push({ path: u.pathname.replace(/^\/v1/, ''), body: r.request().postData() || '', auth: r.request().headers().authorization || '' });
    const J = (o, st) => r.fulfill({ status: st || 200, headers: H, contentType: 'application/json', body: JSON.stringify(o) });
    const p = u.pathname.replace(/^\/v1/, '');
    if (p === '/plans') return J(require(ROOT + '/backend/lib/plans').publicConfig(require(ROOT + '/backend/plans.config.json'), Date.now()));
    if (p === '/auth/app-exchange') { const b = JSON.parse(r.request().postData()); return b.code === CODE ? J({ token: 'custom_uid_viachrome' }) : J({ error: 'This sign-in link has expired. Try again.' }, 410); }
    if (p === '/auth/app-code') return /^Bearer TOKEN_/.test(r.request().headers().authorization || '') ? J({ code: CODE, expiresIn: 120 }) : J({ error: 'Sign in required' }, 401);
    if (p === '/log') return r.fulfill({ status: 204, headers: H });
    if (p === '/consent/status') return J({ checked: true, dobSet: true, allowed: true, minor: false });
    J({ allowed: true, ok: true });
  };
  return Promise.all([
    ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com|razorpay\.com/, (r) => r.abort()),
    ctx.route(/firebasedatabase\.app|firebaseio\.com/, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: 'null' })),
    ctx.route(apiHost, apiRoute),
    ctx.route(/^https:\/\/jeeforge\.(test|netlify\.app)\//, (r) => {
      const u = new URL(r.request().url());
      if (u.pathname.startsWith('/v1/')) return apiRoute(r);
      const f = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname);
      if (/vendor\/firebase\/firebase-app-compat/.test(f)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(ROOT + '/tools/fbmock.js', 'utf8') });
      if (/vendor\/firebase\//.test(f)) return r.fulfill({ contentType: 'text/javascript', body: '' });
      const fp = ROOT + f; if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' });
      const ct = f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.json') ? 'application/json' : 'application/octet-stream';
      r.fulfill({ body: fs.readFileSync(fp), contentType: ct });
    })
  ]);
}

(async () => {
  const b = await chromium.launch();
  // ── Part A: the app page with a fake Android bridge whose account picker fails ──
  const api = [];
  const ctx = await b.newContext({ viewport: { width: 412, height: 860 } });
  await ctx.addInitScript(() => {
    window.__nat = { log: JSON.parse(sessionStorage.getItem('__natlog') || '[]') };
    window.JFNativeBridge = {
      onmessage: null,
      postMessage(s) {
        const m = JSON.parse(s); __nat.log.push(m); sessionStorage.setItem('__natlog', JSON.stringify(__nat.log));
        const send = (o, ms) => setTimeout(() => this.onmessage && this.onmessage({ data: JSON.stringify(o) }), ms || 5);
        const mode = sessionStorage.getItem('__pickermode') || 'config';
        switch (m.cmd) {
          case 'hello': return send({ id: m.id, ok: true, result: { versionCode: 7, versionName: '8.1.0', billing: true, browserSignIn: true, reminder: { on: false } } });
          case 'signInGoogle':
            if (mode === 'ok') return send({ id: m.id, ok: true, result: { idToken: 'googleidtokenabc123' } });
            if (mode === 'cancel') return send({ id: m.id, ok: false, code: 'cancelled', error: 'android.credentials.GetCredentialException.TYPE_USER_CANCELED' });
            return send({ id: m.id, ok: false, code: mode, error: 'androidx.credentials.TYPE_GET_CREDENTIAL_PROVIDER_CONFIGURATION_EXCEPTION' });
          default: return send({ id: m.id, ok: true, result: true });
        }
      }
    };
  });
  await serve(ctx, /api\.jeeforge\.example/, api);
  const errs = [];
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
  const cmds = (c) => p.evaluate((c) => __nat.log.filter((m) => m.cmd === c), c);
  await p.goto('https://jeeforge.test/?src=app'); await p.waitForTimeout(2000);

  check('config: the real Web client ID is set (public value)', await p.evaluate(() => /^886813888833-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(JF_CONFIG.googleWebClientId)));
  await p.evaluate(() => sessionStorage.setItem('__pickermode', 'cancel'));
  await p.click('#auth-google-main'); await p.waitForTimeout(500);
  check('cancel: picker closed by the student → no Chrome, no error', (await cmds('signInBrowser')).length === 0);

  check('cancel: the Google page says what to do next (Try again / Chrome / email)', await p.isVisible('#auth-g-retry') && await p.isVisible('#auth-g-chrome'));
  await p.evaluate(() => sessionStorage.setItem('__pickermode', 'config'));
  await p.click('#auth-g-retry'); await p.waitForTimeout(800);
  const sb = await cmds('signInBrowser');
  check('fallback: picker failed (config) → Google sign-in opens in Chrome with a fresh nonce', sb.length === 1 && /^[A-Za-z0-9_-]{43}$/.test(sb[0].args.nonce), sb);
  const nonce = sb[0] && sb[0].args.nonce;
  const logs = api.filter((a) => a.path === '/log').map((a) => JSON.parse(a.body).msg);
  check('fallback: the real Credential Manager error type is logged', logs.some((m) => /google picker failed: config TYPE\.GET\.CREDENTIAL\.PROVIDER\.CONFIGURATION\.EXCEPTION/.test(m)), logs);
  check('fallback: the nonce is never sent to the server before the exchange', !api.some((a) => a.body.includes(nonce)));

  // Android brings back the one-time code (intent jeeforge://auth?c=…) → event authCode
  await p.evaluate((c) => window.JFNativeBridge.onmessage({ data: JSON.stringify({ event: 'authCode', data: { c } }) }), CODE);
  await p.waitForTimeout(1200);
  const ex = api.filter((a) => a.path === '/auth/app-exchange');
  check('return: code + the same nonce are swapped at /auth/app-exchange', ex.length === 1 && JSON.parse(ex[0].body).code === CODE && JSON.parse(ex[0].body).nonce === nonce, ex);
  check('return: signed in to Firebase with the custom token', await p.evaluate(() => !!(firebase.auth().currentUser && firebase.auth().currentUser.uid === 'uid_viachrome')));
  check('return: nonce is forgotten after use', await p.evaluate(() => localStorage.getItem('jf_app_signin') === null));

  // A code arriving without a sign-in started from this app (someone else's intent) does nothing
  await p.evaluate(() => firebase.auth().signOut()); await p.waitForTimeout(300);
  const before = api.filter((a) => a.path === '/auth/app-exchange').length;
  await p.evaluate((c) => window.JFNativeBridge.onmessage({ data: JSON.stringify({ event: 'authCode', data: { c } }) }), CODE);
  await p.waitForTimeout(600);
  check('return: a code nobody asked for is ignored (no exchange, not signed in)', api.filter((a) => a.path === '/auth/app-exchange').length === before && await p.evaluate(() => !firebase.auth().currentUser));

  // Cold start: Android restarted the app while Chrome signed in → /?src=app#jfauth=<code>
  await p.evaluate(() => localStorage.setItem('jf_app_signin', JSON.stringify({ n: 'N'.repeat(43), at: Date.now() })));
  await p.goto('https://jeeforge.test/?src=app&cold=1#jfauth=' + CODE); await p.waitForTimeout(2500);
  const ex2 = api.filter((a) => a.path === '/auth/app-exchange').slice(-1)[0];
  check('cold start: #jfauth= finishes the sign-in, and the code leaves the address bar', ex2 && JSON.parse(ex2.body).nonce === 'N'.repeat(43) && await p.evaluate(() => !/jfauth/.test(location.href) && !!firebase.auth().currentUser));

  // Picker works → no Chrome at all
  await p.evaluate(() => { firebase.auth().signOut(); sessionStorage.setItem('__pickermode', 'ok'); }); await p.waitForTimeout(300);
  await p.goto('https://jeeforge.test/?src=app'); await p.waitForTimeout(1800);
  const nBefore = (await cmds('signInBrowser')).length;
  await p.click('#auth-google-main'); await p.waitForTimeout(1500);
  check('picker ok: signs in with the phone account, Chrome not opened', (await cmds('signInBrowser')).length === nBefore && await p.evaluate(() => /^uid_google_/.test((firebase.auth().currentUser || {}).uid || '')));
  check('app page: no page errors', errs.length === 0, errs);

  // ── Part B: /app-signin.html in "Chrome" ──
  const api2 = [];
  const c2 = await b.newContext({ viewport: { width: 412, height: 860 } });
  await serve(c2, /api\.jeeforge\.example/, api2);
  const q = await c2.newPage(); const errs2 = []; q.on('pageerror', (e) => errs2.push(e.message));
  const navs = []; q.on('framenavigated', (f) => { if (f === q.mainFrame()) navs.push(f.url()); });
  await q.goto('https://jeeforge.netlify.app/app-signin.html'); await q.waitForTimeout(400);
  check('signin page: opened without a nonce → tells to start from the app, no Google', /Open this from the app/.test(await q.textContent('#h')));
  const NONCE = 'abcDEF123_-'.repeat(4);
  let intentUrl = null;
  q.on('request', (r) => { if (/^intent:/.test(r.url())) intentUrl = r.url(); });
  await q.goto('https://jeeforge.netlify.app/app-signin.html?x=1#n=' + NONCE); await q.waitForTimeout(2500);
  const ac = api2.filter((a) => a.path === '/auth/app-code');
  check('signin page: redirect sign-in → /auth/app-code with the Firebase ID token and the nonce', ac.length === 1 && /^Bearer TOKEN_uid_chrome_riya$/.test(ac[0].auth) && JSON.parse(ac[0].body).nonce === NONCE, ac);
  const href = await q.getAttribute('#back', 'href');
  check('signin page: back link opens only com.jeeforge.app, carries the code, not the nonce',
    href === 'intent://auth?c=' + CODE + '#Intent;scheme=jeeforge;package=com.jeeforge.app;end' && !href.includes(NONCE), href);
  check('signin page: signed out of Chrome again', await q.evaluate(() => !firebase.auth().currentUser));
  check('signin page: nonce removed from the address bar and storage', await q.evaluate(() => !/n=/.test(location.hash) && sessionStorage.getItem('jf_app_nonce') === null));
  check('signin page: same Firebase project values as app.js', (() => {
    const a = fs.readFileSync(ROOT + '/app-signin.js', 'utf8'), m = fs.readFileSync(ROOT + '/app.js', 'utf8');
    const k = /apiKey: '([^']+)'/.exec(a)[1], pid = /projectId: '([^']+)'/.exec(a)[1];
    return m.includes("firebaseApiKey:   '" + k + "'") && m.includes("firebaseProjectId:  '" + pid + "'");
  })());
  check('signin page: no inline scripts', !/<script>(?!<\/script>)|<script(?![^>]*src=)[^>]*>/.test(fs.readFileSync(ROOT + '/app-signin.html', 'utf8')));
  // Failure at Google → message with the code, retry button
  const q2 = await c2.newPage();
  await q2.addInitScript(() => { if (!sessionStorage.getItem('__f')) { sessionStorage.setItem('__f', '1'); sessionStorage.setItem('__mock_redirect', 'fail'); } });
  await q2.goto('https://jeeforge.netlify.app/app-signin.html#n=' + NONCE); await q2.waitForTimeout(900);
  check('signin page: Google failure → clear message with the error code + retry', /auth\/network-request-failed|No internet/.test(await q2.textContent('#m')) && await q2.isVisible('#go'));
  const lg = api2.filter((a) => a.path === '/log').map((a) => JSON.parse(a.body).msg);
  check('signin page: failure logged, no token or nonce in it', lg.some((m) => /custom tab sign-in failed: auth\/network-request-failed/.test(m)) && !lg.some((m) => m.includes(NONCE)), lg);
  check('signin page: no page errors', errs2.length === 0, errs2);
  void navs; void intentUrl;

  // ── Part C: Android contract (static) ──
  const J = (f) => fs.readFileSync(ROOT + '/android/project/app/src/main/' + f, 'utf8');
  const man = J('AndroidManifest.xml'), act = J('java/com/jeeforge/app/MainActivity.java'), ga = J('java/com/jeeforge/app/GoogleAuth.java');
  check('android: jeeforge://auth intent filter; app links only for "/" and "/index.html"', /android:scheme="jeeforge" android:host="auth"/.test(man) && /android:host="jeeforge.netlify.app" android:path="\/"/.test(man) && !/android:host="jeeforge.netlify.app" \/>/.test(man));
  check('android: code checked (43 chars) before it reaches the page', /c\.matches\("\[A-Za-z0-9_-\]\{43\}"\)/.test(act));
  check('android: Custom Tab opens /app-signin.html#n=<nonce> (nonce checked)', /app-signin\.html#n=/.test(ga) && /nonce\.matches/.test(ga) && /CustomTabsIntent/.test(ga));
  check('android: real error type passed up; config errors → "config"', /GetCredentialProviderConfigurationException/.test(ga) && /e\.getType\(\)/.test(ga));
  check('android: cleartext off', /usesCleartextTraffic="false"/.test(man));

  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
