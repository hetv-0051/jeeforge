/* JEEForge v8.0 — the Android app's side of the page. Loaded last; does nothing on the website.
   The app (android/project) is a native Android app: this site's FREE files are packed inside the APK and open offline
   (paid files — past papers, their images, concept notes, JEE Advanced — still come from the server behind the plan
   gate). The page talks to Android through JFNativeBridge, a WebMessageListener Android gives only to
   https://jeeforge.netlify.app pages (MainActivity.java).
     • Google sign-in: the phone's account picker → Google ID token → Firebase signInWithCredential
       (Google does not allow its web sign-in page inside apps). v8.1 fallback: Google sign-in in a Chrome Custom Tab.
     • Plans: prices come from Google Play; buying uses Google Play Billing; the server checks every purchase with
       Google (/play/verify) before the plan unlocks. Unfinished purchases are retried at start ("restore").
     • Daily reminder (jf-remind.js): scheduled on the phone, works offline.
     • Home-screen widget (streak + today's 10), app shortcuts (?go=today10|mini|mistakes), Back button, share sheet,
       status-bar colour, Google Play rating card after a 5-day streak. (Answer vibration already uses navigator.vibrate; the app has the VIBRATE permission.) */
(function () {
  'use strict';
  const B = window.JFNativeBridge;
  if (!B || typeof B.postMessage !== 'function') return;
  const esc = (s) => (typeof jfEsc === 'function' ? jfEsc(s) : String(s == null ? '' : s));
  const toast = (m, k) => { try { showToast(m, k || 'info'); } catch (e) {} };
  const user = () => { try { return _jfUser; } catch (e) { return null; } };

  /* ── messages ── */
  let seq = 0;
  const wait = new Map(), handlers = {};
  B.onmessage = (ev) => {
    let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
    if (m && m.id && wait.has(m.id)) {
      const w = wait.get(m.id); wait.delete(m.id);
      if (m.ok) w.res(m.result); else w.rej(Object.assign(new Error(m.error || 'failed'), { code: m.code || 'error' }));
    } else if (m && m.event) (handlers[m.event] || []).forEach((f) => { try { f(m.data || {}); } catch (e) {} });
  };
  function call(cmd, args, timeoutMs) {
    return new Promise((res, rej) => {
      const id = 'c' + (++seq);
      wait.set(id, { res, rej });
      try { B.postMessage(JSON.stringify({ id, cmd, args: args || {} })); } catch (e) { wait.delete(id); rej(e); return; }
      if (timeoutMs) setTimeout(() => { if (wait.has(id)) { wait.delete(id); rej(Object.assign(new Error('timeout'), { code: 'timeout' })); } }, timeoutMs);
    });
  }
  const on = (ev, f) => { (handlers[ev] = handlers[ev] || []).push(f); };
  window.JFNative = { call, on, info: null };

  call('hello', {}, 10000).then((info) => {
    JFNative.info = info || {};
    // The phone is the source of truth for the reminder (it may have been changed while the app was closed).
    if (info && info.reminder) { try { LS.set('jf_remind', { on: !!info.reminder.on, time: info.reminder.time || null }); } catch (e) {} }
    try { if (typeof jfRenderRemindRow === 'function') jfRenderRemindRow(); } catch (e) {}
    if (info && info.go) goWhenReady(info.go);
  }).catch(() => {});

  /* ── Google sign-in with the phone's account ── */
  // v8.1: the real Credential Manager error type is shown (short) and logged (scrubbed), and when the phone's picker
  // cannot sign in (code config/error: e.g. SHA-1 not in Firebase, old Play services) the app falls back to Google
  // sign-in in real Chrome (Custom Tab → /app-signin.html → one-time code → Firebase custom token). See backend/lib/appauth.js.
  const API = () => { try { return JF_CONFIG.backendUrl.replace(/\/$/, ''); } catch (e) { return '/v1'; } };
  function logErr(msg) {
    try {
      const clean = typeof jfScrubLog === 'function' ? jfScrubLog(msg) : String(msg);
      fetch(API() + '/log', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ msg: clean.slice(0, 300), src: 'jf-native.js', line: 0, v: (JF_CONFIG && JF_CONFIG.appVersion) || '', ua: navigator.userAgent.slice(0, 60) }) }).catch(() => {});
    } catch (e) {}
  }
  // "android.credentials.GetCredentialException.TYPE_NO_CREDENTIAL" → "TYPE_NO_CREDENTIAL"
  const shortType = (t) => String(t || '').split(/[.\s]/).filter(Boolean).pop() || '';
  const NONCE_KEY = 'jf_app_signin';
  function newNonce() {
    const b = new Uint8Array(32); crypto.getRandomValues(b);
    return btoa(String.fromCharCode.apply(null, b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  async function browserSignIn() {
    if (!(JFNative.info && JFNative.info.browserSignIn)) return false;   // an older app without Custom Tabs
    const nonce = newNonce();
    try { localStorage.setItem(NONCE_KEY, JSON.stringify({ n: nonce, at: Date.now() })); } catch (e) { return false; }
    await call('signInBrowser', { nonce }, 10000);
    if (typeof jfAuthGoogleState === 'function') jfAuthGoogleState('chrome'); else toast('Finishing sign-in in Chrome…');
    return true;
  }
  // Back from Chrome with a one-time code (event while open, or #jfauth= when Android restarted the app).
  async function finishBrowserSignIn(code) {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(NONCE_KEY) || 'null'); localStorage.removeItem(NONCE_KEY); } catch (e) {}
    if (!saved || !saved.n || Date.now() - saved.at > 10 * 60000) { showAuthError('That sign-in was started too long ago. Tap "Continue with Google" again.'); return; }
    if (!/^[A-Za-z0-9_-]{43}$/.test(String(code || ''))) return;
    if (typeof jfAuthGoogleState === 'function') jfAuthGoogleState('working');
    try {
      const r = await fetch(API() + '/auth/app-exchange', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, nonce: saved.n }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.token) throw Object.assign(new Error(j.error || 'exchange failed'), { code: 'server/' + r.status, msg: j.error });
      await firebase.auth().signInWithCustomToken(j.token);
      showAuthSuccess('Signed in with Google!');
    } catch (e) {
      logErr('app-exchange failed: ' + (e.code || '') + ' ' + (e.message || ''));
      showAuthError(e.msg || 'Google sign-in did not finish. Try again, or use email.');
    }
  }
  on('authCode', (d) => whenFirebase(() => finishBrowserSignIn(d.c)));
  (function fromHash() {
    const m = /[#&]jfauth=([A-Za-z0-9_-]{43})/.exec(location.hash);
    if (!m) return;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    whenFirebase(() => finishBrowserSignIn(m[1]));
  })();
  function whenFirebase(f, n) {
    n = n || 0;
    try { if (typeof _jfFbReady !== 'undefined' && _jfFbReady && window.firebase && firebase.auth) return f(); } catch (e) {}
    if (n < 120) setTimeout(() => whenFirebase(f, n + 1), 250);
  }
  window._jfGoogleBrowser = browserSignIn;

  window._jfGoogle = async function () {
    if (typeof _jfRequireFb === 'function' && !_jfRequireFb()) return;
    const cid = (typeof JF_CONFIG !== 'undefined' && JF_CONFIG.googleWebClientId) || '';
    if (!cid) {
      if (await browserSignIn().catch(() => false)) return;
      showAuthError('Google sign-in is not ready in the app yet. Use email or username for now.'); return;
    }
    const G = (st, t) => { if (typeof jfAuthGoogleState === 'function') jfAuthGoogleState(st, t); };
    const t0 = Date.now();
    G('opening');
    try {
      const r = await call('signInGoogle', { clientId: cid }, 120000);
      G('working');                          // an account was picked: say so at once (it used to look like nothing happened)
      await firebase.auth().signInWithCredential(firebase.auth.GoogleAuthProvider.credential(r.idToken));
      showAuthSuccess('Signed in with Google!');
    } catch (e) {
      if (e.code === 'cancelled') {
        // Android reports "cancelled" both when the student closes the sheet AND when the app is not yet registered with
        // Google (SHA-1 missing) right after an account is picked. Log it, and offer Chrome sign-in, which always works.
        logErr('google picker cancelled after ' + Math.round((Date.now() - t0) / 1000) + 's ' + shortType(e.message).replace(/_/g, '.'));
        if (typeof jfAuthGoogleCancelled === 'function') return jfAuthGoogleCancelled();
        return;
      }
      if (e.code === 'no_account') return showAuthError('No Google account on this phone. Add one in phone Settings, or use email.');
      if (/^auth\//.test(e.code || '') && typeof _jfAuthMsg === 'function') { logErr('google credential → firebase: ' + e.code); return showAuthError(_jfAuthMsg(e)); }
      const t = shortType(e.message);
      logErr('google picker failed: ' + (e.code || 'error') + ' ' + t.replace(/_/g, '.'));   // dots: the log scrubber hides long ids
      if ((e.code === 'config' || e.code === 'error' || e.code === 'timeout') && await browserSignIn().catch(() => false)) return;
      showAuthError('Google sign-in did not work' + (t ? ' (' + t + ')' : '') + '. Check your internet and try again, or use email.');
    }
  };
  // Signed out → forget the chosen Google account, so the next sign-in shows the account picker again.
  (function watchAuth(n) {
    try {
      if (typeof _jfFbReady !== 'undefined' && _jfFbReady && window.firebase && firebase.auth) {
        let was = null;
        firebase.auth().onAuthStateChanged((u) => { if (was && !u) call('signOutGoogle', {}).catch(() => {}); was = u; if (u) { setTimeout(restore, 4000); setTimeout(testBuildPro, 1500); } });
        return;
      }
    } catch (e) {}
    if (n < 240) setTimeout(() => watchAuth(n + 1), 500);
  })(0);

  /* ── v8.1 TESTERS: everyone on the owner's tester email list gets Pro while testing (server decides,
       backend/lib/testers.js) and sees "Test tools" in Profile to switch plan and try purchases.
       In the test APK, purchases use a pretend Google Play sheet with Google's test cards (no money). ── */
  const isTestBuild = () => !!(JFNative.info && JFNative.info.testBuild);
  let tester = false;
  async function testBuildPro() {
    if (!user()) return;
    try {
      const r = await jfApi('/test/pro', {});
      tester = !!(r && r.tester);
      if (r && r.granted) { await refreshPlanFromServer(); toast('Tester: Pro is on for 30 days.', 'success'); }
      testerMsg = (r && r.message) || null;
      if (testerMsg && !testerMsg.answered) {
        const later = LS.get('jf_tmsg_later', null);   // "Later" = ask again tomorrow, not every open
        if (!(later && later.id === testerMsg.id && Date.now() - later.at < 20 * 3600000)) setTimeout(() => showTesterMsg(testerMsg), 1200);
      }
    } catch (e) { tester = false; }
    renderTestCard();
  }
  /* v8.1 message from the owner to all testers (Admin → Testers → Message): popup with stars + text, a Play rating
     button, or just OK. Built with textContent only (the text comes from the server). */
  let testerMsg = null;
  function showTesterMsg(m) {
    if (!m || document.getElementById('jf-tmsg')) return;
    const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
    const wrap = el('div', 'jf-tmsg-wrap'); wrap.id = 'jf-tmsg'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true');
    const box = el('div', 'jf-tmsg'); wrap.appendChild(box);
    box.appendChild(el('div', 'jf-tmsg-tag', '🧪 Message for testers'));
    box.appendChild(el('h3', 'jf-tmsg-title', m.title));
    box.appendChild(el('p', 'jf-tmsg-text', m.text));
    const close = () => wrap.remove();
    const later = el('button', 'jf-tmsg-later', 'Later');
    later.onclick = () => { LS.set('jf_tmsg_later', { id: m.id, at: Date.now() }); close(); };
    const send = async (body, okText) => {
      try { await jfApi('/test/feedback', Object.assign({ msgId: m.id }, body)); m.answered = true; close(); toast(okText || 'Thank you! 🙏', 'success'); renderTestCard(); }
      catch (e) { toast(e.message || 'Could not send. Check your internet.', 'warn'); }
    };
    function form() {
      let stars = 0;
      const row = el('div', 'jf-tmsg-stars'); row.setAttribute('aria-label', 'Your rating');
      const btns = [1, 2, 3, 4, 5].map((n) => { const b = el('button', 'jf-tmsg-star', '★'); b.type = 'button'; b.setAttribute('aria-label', n + ' star' + (n > 1 ? 's' : '')); b.onclick = () => { stars = n; btns.forEach((x, i) => x.classList.toggle('on', i < n)); }; row.appendChild(b); return b; });
      const ta = el('textarea', 'jf-tmsg-ta'); ta.rows = 4; ta.maxLength = 2000; ta.placeholder = 'What did you like? What was confusing or broken?';
      const go = el('button', 'jf-tmsg-go', 'Send review');
      go.onclick = () => { if (!stars) { toast('Tap the stars first (1–5).', 'warn'); return; } send({ stars, text: ta.value }); };
      return [row, ta, go];
    }
    const acts = el('div', 'jf-tmsg-acts');
    if (m.action === 'feedback') form().forEach((x) => box.appendChild(x));
    else if (m.action === 'playReview') {
      const play = el('button', 'jf-tmsg-go', '⭐ Rate on Google Play');
      play.onclick = async () => {
        let ok = false;
        try { await call('review', {}, 60000); ok = true; } catch (e) {}
        if (!ok) { try { window.open('https://play.google.com/store/apps/details?id=com.jeeforge.app', '_blank'); } catch (e) {} }
        send({ playRated: true }, 'Thank you for rating! 🙏');
      };
      box.appendChild(play);
      const here = el('button', 'jf-tmsg-alt', 'Write it here instead');
      here.onclick = () => { here.remove(); play.remove(); form().forEach((x) => box.insertBefore(x, acts)); };
      box.appendChild(here);
    } else {
      const ok = el('button', 'jf-tmsg-go', 'OK'); ok.onclick = () => { LS.set('jf_tmsg_later', { id: m.id, at: Date.now() + 3650 * 86400000 }); close(); }; box.appendChild(ok);
    }
    if (m.action !== 'none') acts.appendChild(later);
    box.appendChild(acts);
    document.body.appendChild(wrap);
  }
  window.jfShowTesterMsg = () => testerMsg && showTesterMsg(testerMsg);
  window.jfTestSetPlan = async function (plan) {
    try { await jfApi('/test/plan', { plan, clearAddons: plan === 'free' }); await refreshPlanFromServer(); toast('Test plan: ' + (plan === 'basic' ? 'Plus' : plan[0].toUpperCase() + plan.slice(1)), 'success'); renderTestCard(); if (typeof renderProfile === 'function') renderProfile(); }
    catch (e) { toast(e.message || 'Could not change the test plan.', 'warn'); }
  };
  function renderTestCard() {
    const box = document.getElementById('jf-testbuild'); if (!box) return;
    if (!tester) { box.innerHTML = ''; return; }
    const cur = typeof getUserPlan === 'function' ? getUserPlan() : 'free';
    const name = cur === 'basic' ? 'Plus' : cur[0].toUpperCase() + cur.slice(1);
    const b = (p, l) => '<button class="jfx-chip' + (cur === p ? ' on' : '') + '" data-onclick="jfTestSetPlan(\'' + p + '\')">' + l + '</button>';
    box.innerHTML = '<div class="sec-head">🧪 Test tools</div><div class="card" style="padding:14px 16px;margin-bottom:12px;">' +
      '<div style="font-size:13px;color:var(--text2);margin-bottom:10px;">You are a tester. Plan now: <b>' + esc(name) + '</b>. Switch to Free or Plus, then buy a plan to test payments: ' +
      (isTestBuild() ? 'this test app shows a <b>pretend Google Play</b> sheet with test cards (no money).' : 'Google Play shows its <b>test cards</b> for licence testers (no money).') + '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' + b('free', 'Free') + b('basic', 'Plus') + b('pro', 'Pro') + '</div>' +
      (testerMsg && testerMsg.action !== 'none' && !testerMsg.answered ? '<button class="jfx-chip" style="margin-top:12px;" data-onclick="jfShowTesterMsg()">📝 Message from the owner: ' + esc(testerMsg.title) + '</button>' : '') + '</div>';
  }
  (function hookProfile(n) {
    if (typeof window.renderProfile === 'function') { const o = window.renderProfile; window.renderProfile = function () { const r = o.apply(this, arguments); try { renderTestCard(); } catch (e) {} return r; }; return; }
    if (n < 40) setTimeout(() => hookProfile(n + 1), 250);
  })(0);

  /* ── Plans with Google Play Billing ── */
  const prices = {};          // productId → { text, value, currency } from Google Play
  let pricesState = 'idle';   // idle | loading | ready | failed
  const products = () => { try { return (JF_PLAN_CONFIG && JF_PLAN_CONFIG.play && JF_PLAN_CONFIG.play.products) || {}; } catch (e) { return {}; } };
  function productFor(pid, term) {
    const P = products();
    // v8.3: a plan product is for one class (plus11_* = 11, plus_* = 12, plusdrop_* = Dropper); add-ons have no class.
    const cls = (typeof jfMyClass === 'function' && jfMyClass()) || '12';
    return Object.keys(P).find((id) => P[id].addon === pid && P[id].term === term) ||
      Object.keys(P).find((id) => P[id].plan === pid && P[id].term === term && (P[id].cls || '12') === cls) || null;
  }
  const fmtFor = (cur) => (v) => { try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: cur || 'INR', maximumFractionDigits: 0 }).format(v); } catch (e) { return String(Math.round(v)); } };
  async function loadPrices() {
    const ids = Object.keys(products());
    if (!ids.length || pricesState === 'loading' || pricesState === 'ready') return;
    pricesState = 'loading';
    try {
      const list = await call('products', { ids }, 20000);
      (list || []).forEach((p) => { if (p && p.id && p.price) prices[p.id] = { text: p.price, value: p.micros / 1e6, currency: p.currency }; });
      pricesState = 'ready';
    } catch (e) { pricesState = 'failed'; }
    rerenderPlans();
  }
  function rerenderPlans() {
    const el = document.getElementById('jfx-plans');
    if (el && typeof jfPlansHTML === 'function') el.outerHTML = (window._jfPlansCore || jfPlansHTML)(typeof _jfPlanCur !== 'undefined' ? _jfPlanCur : 'free');
  }
  window.jfPlayPrice = function (pid, term) {
    const id = productFor(pid, term);
    if (!id) return null;
    if (pricesState !== 'ready') { if (pricesState !== 'failed') { setTimeout(loadPrices, 0); return { loading: true }; } return null; }
    const p = prices[id];
    return p ? { text: '<span class="jf-play-price">' + esc(p.text) + '</span>', value: p.value, fmt: fmtFor(p.currency) } : null;
  };
  // Tapping "Retry" after a failed price load (no internet / Play not ready)
  window.jfPlayRetryPrices = function () { pricesState = 'idle'; loadPrices(); };

  const sha256 = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))).map((b) => b.toString(16).padStart(2, '0')).join('');
  let buying = false;
  window.initiateRazorpayPayment = async function (pid, term) {   // every "Get Plus / Get Pro / Add" button lands here
    term = term || 'monthly';
    const u = user();
    if (!u) { toast('Sign in first.', 'warn'); return; }
    if (navigator.onLine === false) { if (typeof jfOfflineSheet === 'function') jfOfflineSheet('Buying a plan'); return; }
    const id = productFor(pid, term);
    if (!id || !prices[id]) { toast('This option is not available in the app yet.', 'warn'); return; }
    if (buying) return;
    buying = true;
    try {
      // v8.2.3: Google Play takes the payment and gives the receipt, so the app asks no student details before buying.
      // Same rules as the website (a lower plan while a higher one is active, a pass that would not add time, …)
      try { await jfApi('/quote', { planId: pid, term }); }
      catch (e) { if (e.status === 409 || e.status === 400) { toast(e.message, 'warn'); return; } }
      // v8.3 monthly = Google Play subscription. Changing plan replaces the running subscription (Google credits unused time).
      let oldToken = '';
      const P = products();
      if (P[id] && P[id].sub) {
        const owned = ((await call('restore', {}, 20000).catch(() => [])) || []).filter((x) => x && x.state === 'purchased' && P[x.id] && P[x.id].sub && x.autoRenew !== false);
        if (owned.some((x) => x.id === id)) { toast('You already have this subscription. Manage it in Google Play → Payments & subscriptions.', 'info'); restore(false); return; }
        const old = owned.find((x) => !!P[x.id].plan === !!P[id].plan);
        if (old) oldToken = old.token;
      }
      await call('buy', { id, account: await sha256(u.uid), oldToken }, 15000);
      // The result arrives as a 'purchase' event.
    } catch (e) {
      toast(e.code === 'unavailable' ? 'Google Play is not available on this phone.' : 'Could not open Google Play. Try again.', 'warn');
    } finally { buying = false; }
  };
  window.selectPlan = function (pid) { window.initiateRazorpayPayment(pid, 'monthly'); };
  window.showRestorePurchase = function () { restore(true); };

  async function verify(p, quiet) {
    try {
      const r = await jfApi('/play/verify', { productId: p.id, purchaseToken: p.token });
      if (r.pending) { if (!quiet) toast('Payment pending. Your plan unlocks when Google Play confirms it.', 'info'); return; }
      if (typeof refreshPlanFromServer === 'function') await refreshPlanFromServer();
      if (r.result === 'already' && quiet) return;
      const ov = document.getElementById('upgrade-sheet-overlay'); if (ov) ov.style.display = 'none';
      const name = (typeof jfPlanName === 'function' && jfPlanName(r.addon || r.plan)) || 'Your plan';
      toast('✅ ' + name + ' is active. Thank you!', 'success');
      try { if (typeof renderHome === 'function') renderHome(); } catch (e) {}
    } catch (e) {
      if (!quiet || e.status === 409) toast(e.message || 'Could not confirm the purchase. We will try again when you reopen the app.', 'warn');
    }
  }
  on('purchase', (d) => {
    if (d.error) { if (d.error !== 'cancelled') toast(d.error === 'already_owned' ? 'You already bought this. Restoring it…' : 'The payment did not go through.', 'warn'); if (d.error === 'already_owned') restore(false); return; }
    if (d.state === 'pending') { toast('Payment pending. Your plan unlocks when Google Play confirms it.', 'info'); return; }
    verify(d, false);
  });
  let restoring = false;
  async function restore(loud) {
    if (restoring || !user() || navigator.onLine === false) { if (loud) toast(user() ? 'Connect to the internet first.' : 'Sign in first.', 'warn'); return; }
    restoring = true;
    try {
      const list = await call('restore', {}, 20000);
      const todo = (list || []).filter((p) => p && p.state === 'purchased' && (loud || !p.ack));   // start-up: only unfinished ones; acknowledged subscriptions are kept up to date by Google's notifications
      for (const p of todo) await verify(p, !loud);
      if (loud) {
        if (typeof refreshPlanFromServer === 'function') await refreshPlanFromServer();
        const p = typeof _jfEffectivePlan === 'function' ? _jfEffectivePlan() : 'free';
        toast(p !== 'free' ? 'Your ' + jfPlanName(p) + ' plan is active.' : 'No purchase found for this account.', p !== 'free' ? 'success' : 'info');
      }
    } catch (e) { if (loud) toast('Could not reach Google Play. Try again.', 'warn'); }
    finally { restoring = false; }
  }
  window.addEventListener('online', () => { if (pricesState === 'failed') { pricesState = 'idle'; } });

  /* ── Back button (Android calls this; true = handled here) ── */
  const shown = (el) => !!el && getComputedStyle(el).display !== 'none' && el.getClientRects().length > 0;
  window.jfNativeBack = function () {
    if (typeof window.jfGoBack === 'function') return window.jfGoBack();   // v8.2 one shared Back (jf-motion.js)
    try {
      const dialogs = Array.from(document.querySelectorAll('body > [role="dialog"]')).filter(shown);
      if (dialogs.length) {
        const d = dialogs[dialogs.length - 1];
        if (d.id === 'jf-dob-sheet' && typeof _jfDobFinish === 'function') _jfDobFinish(false); else d.remove();
        return true;
      }
      const up = document.getElementById('upgrade-sheet-overlay');
      if (shown(up)) { up.style.display = 'none'; return true; }
      const modals = Array.from(document.querySelectorAll('.modal-overlay, .plan-modal-overlay')).filter(shown);
      if (modals.length) { modals[modals.length - 1].style.display = 'none'; return true; }
      if (shown(document.getElementById('mock-result-screen')) && typeof closeMockResult === 'function') { closeMockResult(); return true; }
      const mock = document.getElementById('mock-screen');
      if (mock && mock.classList.contains('active')) { toast('Tap "Submit Test" to finish the test.', 'info'); return true; }
      // Full-screen pages, each with its own close function
      const pages = [['admin-screen', 'closeAdminPanel'], ['pyq-screen', 'closePYQScreen'], ['fc-screen', 'closeFlashcards'], ['mistake-book-screen', 'closeMistakeBook'],
        ['booster-screen', 'closeBooster'], ['doubt-screen', 'closeDoubtSolver']];
      for (const [id, fn] of pages) if (shown(document.getElementById(id)) && typeof window[fn] === 'function') { window[fn](); return true; }
      if (shown(document.getElementById('practice-quiz')) && typeof jfFinishSet === 'function') { try { stopTimer(); } catch (e) {} jfFinishSet(); return true; }
      const main = document.getElementById('main-app');
      if (!shown(main)) return false;
      if (typeof navTab !== 'undefined' && navTab && navTab !== 'home' && typeof switchTab === 'function') { switchTab('home'); window.scrollTo(0, 0); return true; }
    } catch (e) {}
    return false;
  };

  /* ── App shortcuts, widget and notification taps: ?go=today10 | mini | mistakes ── */
  const GO = {
    today10: () => { switchTab('home'); if (typeof jfStartDaily === 'function') jfStartDaily(); },
    mini: () => { if (typeof jfStartMini === 'function') jfStartMini(); },
    mistakes: () => { switchTab('practice'); if (typeof openMistakeBook === 'function') openMistakeBook(); },
    home: () => { switchTab('home'); }
  };
  let goTimer = null;
  function goWhenReady(what) {
    if (!GO[what]) return;
    clearInterval(goTimer);
    const t0 = Date.now();
    goTimer = setInterval(() => {
      const main = document.getElementById('main-app');
      const ready = user() && shown(main) && !Array.from(document.querySelectorAll('.screen')).some(shown) && typeof switchTab === 'function';
      if (ready) { clearInterval(goTimer); try { GO[what](); } catch (e) {} }
      else if (Date.now() - t0 > 60000) clearInterval(goTimer);
    }, 400);
  }
  window.jfNativeGo = goWhenReady;
  on('go', (d) => goWhenReady(d.to));
  { const g = new URLSearchParams(location.search).get('go') || (/[?&]from=reminder\b/.test(location.search) ? 'home' : ''); if (g) goWhenReady(g); }

  /* ── Home-screen widget: streak + today's 10 ── */
  let lastWidget = '';
  function widgetData() {
    let streak = 0, done = 0, total = 10;
    try { streak = (streakData && streakData.count) || 0; } catch (e) {}
    try { const day = (jfDailyState() || {})[jfISTDate()]; if (day) { total = (day.ids || []).length || 10; done = Math.min((day.done || []).length, total); } } catch (e) {}
    return { streak, done, total, signedIn: !!user() };
  }
  function pushWidget() {
    const d = widgetData(), k = JSON.stringify(d);
    if (k === lastWidget) return;
    lastWidget = k; call('widget', d).catch(() => { lastWidget = ''; });
  }
  ['updateStatsFor', 'renderHome'].forEach((fn) => {
    const orig = window[fn];
    if (typeof orig === 'function') window[fn] = function () { const out = orig.apply(this, arguments); setTimeout(() => { pushWidget(); maybeAskRating(); }, 300); return out; };
  });

  /* ── Play rating card: only at a happy moment (today's 10 finished on a 5+ day streak), at most every 90 days.
     Google shows its own card and limits it further; we never ask "do you like us?" first (Play policy). ── */
  function maybeAskRating() {
    try {
      const d = widgetData();
      if (d.streak < 5 || d.done < d.total) return;
      const last = LS.get('jf_rate_asked', 0);
      if (Date.now() - last < 90 * 86400000) return;
      LS.set('jf_rate_asked', Date.now());
      setTimeout(() => call('review', {}, 60000).catch(() => {}), 2500);
    } catch (e) {}
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') pushWidget(); });

  /* ── Share sheet (the WebView has no navigator.share) ── */
  if (!navigator.share) {
    try {
      navigator.share = (d) => call('share', { text: [d && d.title, d && d.text, d && d.url].filter(Boolean).join('\n') });
      navigator.canShare = (d) => !(d && d.files);
    } catch (e) {}
  }

  /* ── Status bar follows the app's light / dark theme ── */
  const theme = () => { try { call('theme', { dark: document.body.classList.contains('dark') }).catch(() => {}); } catch (e) {} };
  const startTheme = () => { theme(); new MutationObserver(theme).observe(document.body, { attributes: true, attributeFilter: ['class'] }); };
  if (document.body) startTheme(); else document.addEventListener('DOMContentLoaded', startTheme);
})();
