/* v8.0 Android app ↔ page contract. A fake JFNativeBridge plays the Android side (MainActivity/Bridge.java) so the
   page's half is tested here: app detection, no service worker, Google sign-in with the phone's account, Play prices
   and buying (→ /play/verify), restore, phone reminder, "practised" + widget updates, Back button, shortcuts,
   share sheet, theme, website ₹ prices hidden outside the Play price window, bottom bar pinned.
   Run: NODE_PATH=$(npm root -g) node tools/e2e_native.js */
const { chromium } = require('playwright'); const fs = require('fs'); const crypto = require('crypto');
const ROOT = require('path').join(__dirname, '..');
let fails = 0;
const check = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 400) : '')); if (!cond) fails++; };
const PLAY = { plus_month: 99, plus_pass: 699, plus_pass_next: 1199, pro_month: 199, pro_pass: 1199, pro_pass_next: 1999,
  plus11_month: 79, plus11_pass: 499, plus11_pass_next: 899, pro11_month: 149, pro11_pass: 899, pro11_pass_next: 1499,
  plusdrop_month: 149, plusdrop_pass: 999, plusdrop_pass_next: 1699, prodrop_month: 249, prodrop_pass: 1599, prodrop_pass_next: 2599,
  otherclass_month: 49, otherclass_pass: 299, otherclass_pass_next: 499 };   // v8.3: one product per class (parent add-on removed)

(async () => {
  const b = await chromium.launch();
  const api = [];
  const ctx = await b.newContext({ viewport: { width: 412, height: 860 } });
  await ctx.addInitScript((PLAY) => {
    // The log survives page reloads (the app reloads after sign-out), like Android's bridge would.
    window.__nat = { log: JSON.parse(sessionStorage.getItem('__natlog') || '[]'), reminder: { on: false, time: '19:00' }, purchases: [] };
    window.JFNativeBridge = {
      onmessage: null,
      postMessage(s) {
        const m = JSON.parse(s); __nat.log.push(m); sessionStorage.setItem('__natlog', JSON.stringify(__nat.log));
        const send = (o, ms) => setTimeout(() => this.onmessage && this.onmessage({ data: JSON.stringify(o) }), ms || 5);
        const ok = (result) => send({ id: m.id, ok: true, result });
        const a = m.args || {};
        switch (m.cmd) {
          case 'hello': return ok({ versionCode: 6, versionName: '8.0.0', billing: true, reminder: __nat.reminder });
          case 'signInGoogle': return ok({ idToken: 'googleidtokenabc123' });
          case 'products': return ok(a.ids.filter((id) => PLAY[id]).map((id) => ({ id, price: '₹' + PLAY[id].toLocaleString('en-IN') + '.00', micros: PLAY[id] * 1e6, currency: 'INR' })));
          case 'buy': ok(true); return send({ event: 'purchase', data: { id: a.id, token: 'tok_' + a.id + '_' + 'x'.repeat(24), state: 'purchased' } }, 60);
          case 'restore': return ok(__nat.purchases);
          case 'reminderSet': __nat.reminder = { on: true, time: a.time }; return ok({ on: true, granted: true, time: a.time });
          case 'reminderOff': __nat.reminder.on = false; return ok(true);
          default: return ok(true);
        }
      }
    };
  }, PLAY);
  await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com|razorpay\.com/, (r) => r.abort());
  await ctx.route(/firebasedatabase\.app|firebaseio\.com/, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: 'null' }));
  await ctx.route(/api\.jeeforge\.example/, (r) => {
    const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' };
    const u = new URL(r.request().url());
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    api.push(u.pathname + ' ' + (r.request().postData() || ''));
    const J = (o, st) => r.fulfill({ status: st || 200, headers: H, contentType: 'application/json', body: JSON.stringify(o) });
    if (u.pathname === '/plans') return J(require(ROOT + '/backend/lib/plans').publicConfig(require(ROOT + '/backend/plans.config.json'), Date.now()));
    if (u.pathname === '/quote') return J({ amount: 69900, listAmount: 69900, credit: 0, kind: 'new' });
    if (u.pathname === '/play/verify') return J({ success: true, plan: 'basic' });
    if (u.pathname === '/consent/status') return J({ checked: true, dobSet: true, allowed: true, minor: false });
    if (u.pathname === '/profile/details') return J({ complete: true, details: { name: 'A', mobile: '9999999999' } });
    J({ allowed: true, ok: true });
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
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
  const cmds = (c) => p.evaluate((c) => __nat.log.filter((m) => m.cmd === c), c);

  await p.goto('https://jeeforge.test/?src=app'); await p.waitForTimeout(2200);
  check('app detected: JF_NATIVE_APP + store build + html.jf-native', await p.evaluate(() => JF_NATIVE_APP === true && JF_IS_PLAY_BUILD === true && document.documentElement.classList.contains('jf-native')));
  check('app: no service worker registered (files come from the APK)', await p.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length === 0));
  check('app: says hello to Android at start', (await cmds('hello')).length === 1);

  // ── Google sign-in with the phone's account ──
  await p.evaluate(() => { JF_CONFIG.googleWebClientId = ''; });   // v8.1: the real ID is set; test the empty case (old app: no browserSignIn)
  await p.click('#auth-google-main'); await p.waitForTimeout(400);
  check('google: without the Web client ID the app says use email (no broken web sign-in)', /not ready in the app yet/i.test(await p.evaluate(() => document.body.innerText)) && (await cmds('signInGoogle')).length === 0);
  await p.evaluate(() => { JF_CONFIG.googleWebClientId = '123456-abcdef.apps.googleusercontent.com'; });
  await p.click('#auth-google-main'); await p.waitForTimeout(2000);
  const g = await cmds('signInGoogle');
  check('google: asks Android for the account picker with the Web client ID', g.length === 1 && g[0].args.clientId === '123456-abcdef.apps.googleusercontent.com');
  check('google: the ID token signs in to Firebase', await p.evaluate(() => !!(firebase.auth().currentUser && /^uid_google_/.test(firebase.auth().currentUser.uid))));
  await p.evaluate(() => { profile.exam = 'JEE_MAIN'; selectLevel('class12'); }); await p.waitForTimeout(800);
  if (await p.$('#ob-look-around')) { await p.click('#ob-look-around'); }
  await p.waitForTimeout(2500);
  check('main app is open', await p.evaluate(() => getComputedStyle(document.getElementById('main-app')).display !== 'none'));

  // ── Bottom bar pinned to the screen bottom on every tab ──
  const navAt = async () => p.evaluate(() => { const r = document.querySelector('.bottom-nav').getBoundingClientRect(); return Math.round(r.bottom) === innerHeight; });
  let pinned = true;
  for (const t of ['home', 'practice', 'syllabus', 'notes', 'progress', 'profile']) { await p.evaluate((t) => switchTab(t), t); await p.waitForTimeout(250); pinned = pinned && await navAt(); }
  check('bottom bar: always at the foot of the screen, every tab', pinned);

  // ── Daily reminder on the phone ──
  await p.evaluate(() => { switchTab('profile'); renderProfile(); }); await p.waitForTimeout(400);
  check('reminder: row visible in the app (no Firebase keys needed), off', /Daily reminder/.test(await p.textContent('#jf-remind-row')) && /Off/.test(await p.textContent('#jf-remind-row')));
  await p.click('#jf-remind-open'); await p.waitForTimeout(300);
  await p.selectOption('#jf-remind-time', '07:30'); await p.click('#jf-remind-on'); await p.waitForTimeout(600);
  const rs = await cmds('reminderSet');
  check('reminder: Android schedules it at 07:30 (asks notification permission there)', rs.length === 1 && rs[0].args.time === '07:30');
  check('reminder: row says "On at 7:30 am"; no server call', /On at 7:30 am/.test(await p.textContent('#jf-remind-row')) && !api.some((a) => a.startsWith('/reminder')));
  await p.click('#jf-remind-open'); await p.waitForTimeout(300); await p.click('#jf-remind-off'); await p.waitForTimeout(500);
  check('reminder: turn off → Android cancels', (await cmds('reminderOff')).length === 1 && /Off/.test(await p.textContent('#jf-remind-row')));

  // ── Practising tells the phone (no reminder tonight) and updates the widget ──
  await p.evaluate(() => { updateStatsFor(true, Q.find((q) => q.s === 'physics')); renderHome(); }); await p.waitForTimeout(900);
  const pr = await cmds('practised');
  const localDay = await p.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
  check('practised: phone told once, with the phone\'s local date', pr.length === 1 && pr[0].args.day === localDay, pr);
  const w = (await cmds('widget')).pop();
  check('widget: streak + today\'s 10 sent to the home-screen widget', !!w && typeof w.args.streak === 'number' && w.args.total === 10 && w.args.signedIn === true, w && w.args);

  check('rating card: not asked on a short streak', (await cmds('review')).length === 0);
  await p.evaluate(() => { streakData.count = 6; const day = jfISTDate(); const st = jfDailyState(); const ids = (st[day] && st[day].ids) || Array.from({ length: 10 }, (_, i) => i); st[day] = Object.assign({}, st[day], { ids, done: ids.slice() }); LS.set('jf_daily_set', st); renderHome(); });
  await p.waitForTimeout(3300);
  check('rating card: asked once when today\'s 10 is done on a 6-day streak', (await cmds('review')).length === 1);
  await p.evaluate(() => renderHome()); await p.waitForTimeout(3300);
  check('rating card: not asked again (90-day gap)', (await cmds('review')).length === 1);

  // ── Plans with Google Play prices ──
  await p.evaluate(() => showUpgradeSheet(null)); await p.waitForTimeout(1200);
  const prod = await cmds('products');
  check('plans: asks Google Play for all 21 product prices (3 classes + other-class add-on)', prod.length >= 1 && prod[0].args.ids.length === 21 && prod[0].args.ids.includes('pro_pass_next') && prod[0].args.ids.includes('plus11_month'));
  const sheet = (await p.evaluate(() => document.getElementById('jfx-plans').innerText)).replace(/\s+/g, ' ');
  check('plans: shows Play prices (Plus ₹699.00, Pro ₹1,199.00 for the 2027 pass)', /Get Plus · ₹699\.00/.test(sheet) && /Get Pro · ₹1,199\.00/.test(sheet), sheet.slice(0, 300));
  check('plans: "Paid through Google Play", no Razorpay, no "Ask a parent to pay"', /Paid through Google Play/.test(sheet) && !/Razorpay/i.test(sheet) &&
    await p.evaluate(() => Array.from(document.querySelectorAll('[data-onclick*="jfAskParent"]')).every((e) => getComputedStyle(e).display === 'none')));
  await p.evaluate(() => jfSetPlanTerm('exam_pass_next')); await p.waitForTimeout(300);
  const next = (await p.evaluate(() => document.getElementById('jfx-plans').innerText)).replace(/\s+/g, ' ');
  check('plans: 2028 pass → Plus ₹1,199.00, Pro ₹1,999.00', /Get Plus · ₹1,199\.00/.test(next) && /Get Pro · ₹1,999\.00/.test(next), next.slice(0, 300));
  await p.evaluate(() => jfSetPlanTerm('exam_pass')); await p.waitForTimeout(300);
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#jfx-plans .jfx-plan-cta')).find((x) => /Get Plus/.test(x.textContent)); b.click(); });
  await p.waitForTimeout(2500);
  const buy = await cmds('buy');
  const uid = await p.evaluate(() => firebase.auth().currentUser.uid);
  check('buy: server quote first, then Google Play with product plus_pass', api.some((a) => a.startsWith('/quote ') && /"planId":"basic"/.test(a) && /"term":"exam_pass"/.test(a)) && buy.length === 1 && buy[0].args.id === 'plus_pass', buy);
  check('buy: purchase tied to this account (sha256 of uid)', buy.length === 1 && buy[0].args.account === crypto.createHash('sha256').update(uid).digest('hex'));
  const ver = api.filter((a) => a.startsWith('/play/verify '));
  check('buy: Google\'s purchase token goes to the server (/play/verify) — the app never unlocks by itself', ver.length === 1 && /"productId":"plus_pass"/.test(ver[0]) && /"purchaseToken":"tok_plus_pass_x+"/.test(ver[0]), ver);
  check('buy: success message, plan sheet closed', /Plus is active/.test(await p.evaluate(() => document.body.innerText)) && await p.evaluate(() => getComputedStyle(document.getElementById('upgrade-sheet-overlay')).display === 'none'));

  // ── Restore unfinished purchases ──
  await p.evaluate(() => { __nat.purchases = [{ id: 'pro_month', token: 'tok_restore_' + 'y'.repeat(24), state: 'purchased' }, { id: 'pro_pass', token: 'tok_pending_' + 'z'.repeat(24), state: 'pending' }]; showRestorePurchase(); });
  await p.waitForTimeout(1500);
  const ver2 = api.filter((a) => a.startsWith('/play/verify '));
  check('restore: re-sends only completed purchases to the server', ver2.length === 2 && /tok_restore_/.test(ver2[1]) && !ver2.some((a) => /tok_pending_/.test(a)));

  // ── Website prices are not shown outside the Play price window ──
  const stripped = await p.evaluate(async () => { const d = document.createElement('div'); d.id = 'x-price'; d.textContent = 'Plus from ₹99/month'; document.getElementById('tab-home').appendChild(d); await new Promise((r) => setTimeout(r, 100)); return d.textContent; });
  check('website ₹ amounts are removed elsewhere in the app', stripped.trim() === 'Plus from', stripped);

  // ── Back button ──
  await p.evaluate(() => _jfSheet('jf-test-sheet', 'hello'));
  check('back: closes the open sheet first', await p.evaluate(() => jfNativeBack() === true && !document.getElementById('jf-test-sheet')));
  await p.evaluate(() => switchTab('progress'));
  check('back: then goes to Home', await p.evaluate(() => jfNativeBack() === true && navTab === 'home'));
  check('back: on Home with nothing open → Android leaves the app', await p.evaluate(() => jfNativeBack() === false));

  // ── Shortcuts / widget / notification → ?go= ──
  await p.evaluate(() => jfNativeGo('mistakes')); await p.waitForTimeout(900);
  check('shortcut "Mistakes" opens Practice → mistake book', await p.evaluate(() => navTab === 'practice' && getComputedStyle(document.getElementById('mistake-book-screen')).display !== 'none'));
  check('back: closes the mistake book (full-screen page)', await p.evaluate(() => jfNativeBack() === true && getComputedStyle(document.getElementById('mistake-book-screen')).display === 'none'));
  await p.evaluate(() => { document.querySelectorAll('body > [role="dialog"], .modal-overlay').forEach((e) => { if (e.getAttribute('role') === 'dialog') e.remove(); else e.style.display = 'none'; }); });
  await p.evaluate(() => JFNativeBridge.onmessage({ data: JSON.stringify({ event: 'go', data: { to: 'home' } }) })); await p.waitForTimeout(900);
  check('Android "go" event (notification tap while open) → Home', await p.evaluate(() => navTab === 'home'));

  // ── Share sheet + theme ──
  await p.evaluate(() => navigator.share({ text: 'My JEEForge streak' })); await p.waitForTimeout(200);
  check('share: navigator.share opens Android\'s share sheet', (await cmds('share')).some((m) => /My JEEForge streak/.test(m.args.text)));
  await p.evaluate(() => document.body.classList.add('dark')); await p.waitForTimeout(200);
  check('theme: dark mode tells Android (status / nav bar colours)', (await cmds('theme')).some((m) => m.args.dark === true));

  // ── Sign out forgets the Google account choice ──
  await p.evaluate(() => firebase.auth().signOut()); await p.waitForTimeout(400);
  check('sign out → Android clears the remembered Google account', (await cmds('signOutGoogle')).length === 1);

  check('no page errors', errs.length === 0, errs);

  // ── Website (no bridge): unchanged ──
  const web = await b.newContext({ viewport: { width: 412, height: 860 } });
  await web.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com|razorpay\.com|api\.jeeforge\.example|firebasedatabase\.app/, (r) => r.abort());
  await web.route(/^https:\/\/jeeforge\.test\//, (r) => { const u = new URL(r.request().url()); const f = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname);
    if (/vendor\/firebase\/firebase-app-compat/.test(f)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(ROOT + '/tools/fbmock.js', 'utf8') });
    if (/vendor\/firebase\//.test(f)) return r.fulfill({ contentType: 'text/javascript', body: '' });
    const fp = ROOT + f; if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ body: fs.readFileSync(fp), contentType: f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'application/octet-stream' }); });
  const wp = await web.newPage(); const werr = []; wp.on('pageerror', (e) => werr.push(e.message));
  await wp.goto('https://jeeforge.test/'); await wp.waitForTimeout(1500);
  check('website: not the app (no JFNative, no jf-native class, buying stays on the website)', await wp.evaluate(() => JF_NATIVE_APP === false && typeof window.JFNative === 'undefined' && !document.documentElement.classList.contains('jf-native') && typeof window.jfPlayPrice === 'undefined'));
  check('website: no page errors', werr.length === 0, werr);

  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
