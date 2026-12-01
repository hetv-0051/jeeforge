/* v7.7 Access — three jobs, no prices and no payment links inside the Play app:
   1. Website purchase → app unlock. After a payment on the website, a sheet says the plan is active (until when, which
      account) and how to use it in the Android app: open the app, same account. The app re-reads the server plan when it
      comes back to the foreground, so a plan bought on the website unlocks without signing in again.
   2. Paid features need the internet. Free study (syllabus, notes, practice questions, XP and progress) works offline.
      Mock tests, the rank estimator and every feature that is part of a paid plan show "connect to the internet" offline.
   3. Offline warm-up: once signed in and online, the free study files for the user's exam are fetched once so the service
      worker keeps them (the syllabus and notes are inside app.js, which is always cached). */
(function () {
  'use strict';
  const PKG = 'com.jeeforge.app';
  const PLAY_URL = 'https://play.google.com/store/apps/details?id=' + PKG;
  const isOnline = () => navigator.onLine !== false;
  const esc = (s) => (typeof jfEsc === 'function' ? jfEsc(s) : String(s == null ? '' : s));
  const planName = (id) => { try { return jfPlanName(id); } catch (e) { return id; } };
  const fmtDate = (ms) => new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const curPlan = () => { try { return _jfEffectivePlan(); } catch (e) { return 'free'; } };
  const planRec = () => { try { return _jfPlan || {}; } catch (e) { return {}; } };
  const user = () => { try { return _jfUser; } catch (e) { return null; } };
  function minPlanOf(feature) {
    try {
      const key = (typeof JF_LEGACY_FEATURE !== 'undefined' && JF_LEGACY_FEATURE[feature]) || feature;
      const feats = (typeof JF_PLAN_CONFIG !== 'undefined' && JF_PLAN_CONFIG && JF_PLAN_CONFIG.features) || JF_FEATURE_FALLBACK;
      return feats[key] || 'free';
    } catch (e) { return 'free'; }
  }

  function sheet(id, html) {
    const old = document.getElementById(id); if (old) old.remove();
    const el = document.createElement('div');
    el.id = id; el.setAttribute('role', 'dialog');
    el.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:10000;display:flex;align-items:flex-end;justify-content:center;';
    el.innerHTML = '<div style="background:var(--card,#fff);width:100%;max-width:480px;border-radius:20px 20px 0 0;padding:24px 20px 28px;">' + html + '</div>';
    el.addEventListener('click', (e) => { if (e.target === el) el.remove(); });
    document.body.appendChild(el);
    return el;
  }
  window.jfCloseSheet = function (id) { const el = document.getElementById(id); if (el) el.remove(); };

  /* ── 1a. Website: plan-active sheet (never in the Play build) ── */
  window.jfShowPlanActive = function () {
    if (typeof JF_IS_PLAY_BUILD !== 'undefined' && JF_IS_PLAY_BUILD) return;
    const p = curPlan(); if (p === 'free') return;
    const u = user() || {};
    const who = u.email || ((typeof getSession === 'function' && getSession()) || {}).username || 'this account';
    const android = /Android/i.test(navigator.userAgent);
    const el = sheet('jf-plan-active', '<div style="text-align:center;">' +
      '<div style="font-size:44px;line-height:1;">✅</div>' +
      '<div style="font-size:20px;font-weight:900;color:var(--text);margin:10px 0 4px;">Your ' + esc(planName(p)) + ' plan is active</div>' +
      '<div style="font-size:13px;color:var(--text3);">Active until <b>' + esc(fmtDate(planRec().planExpiresAt)) + '</b> · ' + esc(who) + '</div></div>' +
      '<div class="card" style="margin:18px 0 16px;padding:14px 16px;text-align:left;font-size:13.5px;line-height:1.55;color:var(--text2);">' +
      '<div style="font-weight:800;color:var(--text);margin-bottom:6px;">📱 Using the JEEForge Android app?</div>' +
      '1. Open the JEEForge app.<br>2. Sign in with the same account (<b>' + esc(who) + '</b>).<br>' +
      '3. Your ' + esc(planName(p)) + ' features unlock by themselves. Already signed in? Just open the app.</div>' +
      '<a id="jf-open-app" class="btn-primary" style="display:block;width:100%;text-align:center;text-decoration:none;box-sizing:border-box;"></a>' +
      '<button class="jfx-btn2" style="margin-top:10px;" data-onclick="jfCloseSheet(\'jf-plan-active\')">Continue on the website</button>');
    const a = el.querySelector('#jf-open-app');
    if (android) {
      // Opens the installed app (the TWA handles https://<this site>); without the app it goes to the Play Store page.
      a.href = 'intent://' + location.host + '/?src=twa&plan=refresh#Intent;scheme=https;package=' + PKG +
        ';S.browser_fallback_url=' + encodeURIComponent(PLAY_URL) + ';end';
      a.textContent = 'Open the JEEForge app';
    } else {
      a.href = PLAY_URL; a.target = '_blank'; a.rel = 'noopener';
      a.textContent = 'Get the Android app on Google Play';
    }
  };

  /* ── 1b. App + website: re-read the server plan when the app comes back to the foreground ── */
  let lastCheck = 0, lastPlan = null;
  async function recheckPlan(force) {
    if (!user() || !isOnline() || typeof refreshPlanFromServer !== 'function') return;
    if (!force && Date.now() - lastCheck < 20000) return;
    lastCheck = Date.now();
    const before = lastPlan == null ? curPlan() : lastPlan;
    await refreshPlanFromServer();
    const after = curPlan(); lastPlan = after;
    if (after !== before && after !== 'free') {
      if (typeof showToast === 'function') showToast('✅ ' + planName(after) + ' is now active on this account.', 'success');
      try { if (typeof renderHome === 'function') renderHome(); } catch (e) {}
    }
  }
  window.jfRecheckPlan = recheckPlan;
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') recheckPlan(false); });
  window.addEventListener('focus', () => recheckPlan(false));
  window.addEventListener('online', () => { recheckPlan(true); updateNetBadge(); warmOffline(); });
  window.addEventListener('offline', updateNetBadge);
  if (/[?&]plan=refresh\b/.test(location.search)) setTimeout(() => recheckPlan(true), 3000);

  // Neutral status check (allowed in the Play app: no price, no purchase link).
  window.jfRefreshPlanStatus = async function () {
    if (!user()) { showToast('Sign in first.', 'warn'); return; }
    if (!isOnline()) { showToast('📶 Connect to the internet to check your plan.', 'warn'); return; }
    showToast('Checking your plan…', 'info');
    await recheckPlan(true);
    const p = curPlan();
    showToast(p === 'free' ? 'This account is on the Free plan.' : 'Your ' + planName(p) + ' plan is active until ' + fmtDate(planRec().planExpiresAt) + '.', p === 'free' ? 'info' : 'success');
  };

  /* ── 2. Paid features need the internet ── */
  function offlineSheet(what) {
    const cached = (typeof LS !== 'undefined' && LS.get('jf_plan_cache')) || {};
    const paid = cached.plan && cached.plan !== 'free' && cached.planExpiresAt > Date.now();
    sheet('jf-offline-lock', '<div style="text-align:center;">' +
      '<div style="font-size:38px;line-height:1;">📶</div>' +
      '<div style="font-size:18px;font-weight:900;color:var(--text);margin:10px 0 6px;">' + esc(what || 'This feature') + ' · needs the internet</div>' +
      '<div style="font-size:13.5px;color:var(--text3);line-height:1.5;margin-bottom:16px;">' +
      (paid ? 'Your plan is active. Connect to the internet to use it. ' : '') +
      'Syllabus, notes, practice questions and your progress keep working offline.</div>' +
      '<button class="btn-primary" style="width:100%;" data-onclick="jfCloseSheet(\'jf-offline-lock\')">OK</button></div>');
    return false;
  }
  window.jfOfflineSheet = offlineSheet;
  const label = (f) => { try { return (JF_FEATURE_LABEL && JF_FEATURE_LABEL[f]) || 'This feature'; } catch (e) { return 'This feature'; } };

  function guard(fn, what, test) {
    const orig = window[fn]; if (typeof orig !== 'function') return;
    window[fn] = function () { if (!isOnline() && (!test || test.apply(this, arguments))) return offlineSheet(what); return orig.apply(this, arguments); };
  }
  function install() {
    // Any paid feature behind jfRequire(...)
    const origRequire = window.jfRequire;
    if (typeof origRequire === 'function') window.jfRequire = function (feature) {
      if (!isOnline() && minPlanOf(feature) !== 'free') return offlineSheet(label(feature));
      return origRequire.apply(this, arguments);
    };
    // Offline practice: leave out picture-only PYQs (their images may not be on the phone); text questions remain.
    const origPool = window.buildPool;
    if (typeof origPool === 'function') window.buildPool = function () {
      const pool = origPool.apply(this, arguments);
      if (isOnline() || !Array.isArray(pool)) return pool;
      const text = pool.filter((q) => !(q && q.img && !String(q.q || '').trim()));
      return text.length ? text : pool;
    };
    guard('openMockSetup', 'Mock tests');
    guard('startMockTest', 'Mock tests');
    guard('jfConfirmTest', 'Timed tests');
    guard('openPYQScreen', 'Previous-year papers', () => minPlanOf('pyq_jee_main_neet') !== 'free');
    // Rank estimator card: an offline card instead of an estimate
    const origRank = window.renderRankEstimator;
    if (typeof origRank === 'function') window.renderRankEstimator = function () {
      const box = document.getElementById('rank-estimator-section');
      if (!isOnline() && box) {
        box.innerHTML = '<div class="card" style="padding:16px;text-align:center;margin-bottom:12px;font-size:13px;color:var(--text3);">📶 Rank estimator needs the internet. Connect to see your estimated percentile.</div>';
        return;
      }
      return origRank.apply(this, arguments);
    };
    // Store mode: neutral "check my plan" row in Profile
    if (typeof JF_IS_PLAY_BUILD !== 'undefined' && JF_IS_PLAY_BUILD) {
      const origProfile = window.renderProfile;
      const addRow = () => {
        const prof = document.getElementById('profile-content') || document.querySelector('#tab-profile');
        if (!prof || prof.querySelector('#jf-plan-row')) return;
        const row = document.createElement('button');
        row.id = 'jf-plan-row'; row.className = 'card'; row.type = 'button';
        row.setAttribute('data-onclick', 'jfRefreshPlanStatus()');
        row.style.cssText = 'display:block;width:100%;text-align:left;padding:14px 16px;margin:12px 0;font-size:14px;font-weight:700;color:var(--text);border:0;font-family:inherit;';
        row.textContent = '↻ Check my plan status';
        const about = prof.querySelector('#jf-about-row');
        if (about) prof.insertBefore(row, about); else prof.appendChild(row);
      };
      if (typeof origProfile === 'function') window.renderProfile = function () { const r = origProfile.apply(this, arguments); try { addRow(); } catch (e) {} return r; };
      try { addRow(); } catch (e) {}
    }
  }

  /* Small "Offline" pill so the user knows why paid features are paused. */
  function updateNetBadge() {
    let b = document.getElementById('jf-net-badge');
    if (isOnline()) { if (b) b.remove(); return; }
    if (!b) {
      b = document.createElement('div'); b.id = 'jf-net-badge';
      b.style.cssText = 'position:fixed;left:50%;bottom:76px;transform:translateX(-50%);z-index:9000;background:#0B1220;color:#fff;font-size:12.5px;font-weight:700;padding:8px 14px;border-radius:999px;box-shadow:0 6px 20px rgba(0,0,0,.25);pointer-events:none;';
      b.textContent = '📶 Offline · practice, notes & syllabus still work';
      document.body.appendChild(b);
    }
  }

  /* ── 3. Offline warm-up of free study content ── */
  let warmed = false;
  function warmOffline() {
    if (warmed || !isOnline() || !user() || !('serviceWorker' in navigator) || !navigator.serviceWorker.controller) return;
    warmed = true;
    let track = 'JEE'; try { track = jfTrack(); } catch (e) {}
    const urls = ['/questions.js', '/data/pyq/index.json', track === 'NEET' ? '/questions-neet.js' : '/questions-jee.js'];
    if (minPlanOf('pyq_jee_main_neet') === 'free' || curPlan() !== 'free') urls.push(track === 'NEET' ? '/data/pyq/practice_NEET.json' : '/data/pyq/practice_MAIN.json');
    Promise.all(urls.map((u) => fetch(u, { credentials: 'same-origin' }).then((r) => r.ok).catch(() => false)))
      .then((ok) => { if (ok.every(Boolean)) { try { LS.set('jf_offline_ready', Date.now()); } catch (e) {} } else warmed = false; });
  }
  window.jfWarmOffline = warmOffline;

  /* ── Website checkout hand-off from /plans: /?buy=<plan>&term=<term> (never in the Play build) ── */
  function pendingBuy() {
    const play = typeof JF_IS_PLAY_BUILD !== 'undefined' && JF_IS_PLAY_BUILD;
    const p = new URLSearchParams(location.search);
    if (!play && /^(basic|pro|otherclass)$/.test(p.get('buy') || '') && /^(monthly|exam_pass|exam_pass_next)$/.test(p.get('term') || '')) {
      const wc = /^(11|12|drop)$/.test(p.get('class') || '') ? p.get('class') : null;
      try { sessionStorage.setItem('jf_pending_buy', JSON.stringify({ plan: p.get('buy'), term: p.get('term'), cls: wc, at: Date.now() })); } catch (e) {}
      history.replaceState(null, '', location.pathname);
    }
    if (play) { try { sessionStorage.removeItem('jf_pending_buy'); } catch (e) {} return; }
    let want = null; try { want = JSON.parse(sessionStorage.getItem('jf_pending_buy') || 'null'); } catch (e) {}
    if (!want || Date.now() - want.at > 3600000) return;
    let told = false;
    const timer = setInterval(() => {
      const main = document.getElementById('main-app');
      const ready = user() && main && main.offsetParent !== null && !document.querySelector('.screen.active:not(#main-app)');
      if (!user()) { if (!told && typeof showToast === 'function') { told = true; showToast('Sign in or create an account to continue to payment.', 'info'); } return; }
      if (!ready) return;
      clearInterval(timer);
      try { sessionStorage.removeItem('jf_pending_buy'); } catch (e) {}
      // v8.3: the price is the account's class price. If the website tab was another class, ask first.
      const mine = typeof jfMyClass === 'function' ? jfMyClass() : null;
      if (want.cls && mine && want.cls !== mine && want.plan !== 'otherclass') {
        const nm = (c) => (typeof jfClassName === 'function' ? jfClassName(c) : c);
        if (!confirm('Your account is set to ' + nm(mine) + ', so you will get ' + nm(mine) + ' chapters at the ' + nm(mine) + ' price. To buy for ' + nm(want.cls) + ', tap Cancel and change your class in Profile first.')) return;
      }
      if (curPlan() === want.plan && want.plan !== 'otherclass') { showToast('Your ' + planName(want.plan) + ' plan is already active.', 'success'); return; }
      if (typeof initiateRazorpayPayment === 'function') initiateRazorpayPayment(want.plan, want.term);
    }, 1000);
    setTimeout(() => clearInterval(timer), 30 * 60000);
  }

  function start() {
    install(); updateNetBadge(); pendingBuy();
    setTimeout(warmOffline, 8000);
    setInterval(warmOffline, 60000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
