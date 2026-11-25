/* JEEForge v7.6 — Play Store build ("store mode"). Owner decision 2026-11-22, phase 1 = the Netflix model:
   the Android app shows NO prices, NO buy / upgrade / trial / parent-pay buttons, NO pricing window and NO links or
   text pointing to the website for payment (Google Play anti-steering rule for digital goods). Locked features say
   only "🔒 Included in <plan>". Plans bought on the website still unlock in the app (server plan record).
   Store mode is on when the app was opened by the Play wrapper (start_url /?src=twa, or an android-app:// referrer);
   see JF_IS_PLAY_BUILD in app.js. The website (no flag) keeps selling. Loaded last. */
(function () {
  'use strict';
  if (typeof JF_IS_PLAY_BUILD === 'undefined' || !JF_IS_PLAY_BUILD) return;
  document.documentElement.classList.add('jf-store');
  if (typeof JF_CONFIG !== 'undefined') JF_CONFIG.storeBuild = true;

  /* v8.0 Android app (not the old web wrapper): plans are sold with Google Play Billing (jf-native.js), which Play
     allows. Only website-payment things stay out of the app: Razorpay, "Ask a parent to pay" links and .jf-web-only.
     Prices shown come from Google Play; any other ₹ amount (website prices) is removed from the text. */
  if (typeof JF_NATIVE_APP !== 'undefined' && JF_NATIVE_APP) {
    document.documentElement.classList.add('jf-native');
    const st = document.createElement('style');
    st.textContent = '.jf-native [data-onclick*="jfAskParent"],.jf-native .jf-web-only{display:none!important}';
    document.head.appendChild(st);
    window.jfAskParent = function () { if (typeof showToast === 'function') showToast('Buy in the app with Google Play.', 'info'); };
    const rupees = /₹\s?[\d,]+(\.\d+)?(\s*\/\s*(month|mo|year|yr))?/g;
    const strip = (root) => {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (n.nodeValue.indexOf('₹') < 0 || !n.parentElement || n.parentElement.closest('script,style,textarea,input,#jfx-plans,.jf-play-price')) continue;
        n.nodeValue = n.nodeValue.replace(rupees, '');
      }
    };
    const go = () => {
      strip(document.body);
      new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) { if (n.nodeType === 1) strip(n); else if (n.nodeType === 3 && n.parentElement) strip(n.parentElement); } })
        .observe(document.body, { childList: true, subtree: true });
    };
    if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
    return;
  }

  function planName(arg) {
    try {
      const C = JF_PLAN_CONFIG; if (!C) return 'Pro';
      const named = (id) => (C.plans[id] || (C.addons || {})[id] || {}).name;   // v7.9: add-ons (Parent add-on) too
      if (arg && named(arg)) return named(arg);
      const key = (typeof JF_LEGACY_FEATURE !== 'undefined' && JF_LEGACY_FEATURE[arg]) || arg;
      const id = key && C.features[key];
      return (id && named(id)) || 'Pro';
    } catch (e) { return 'Pro'; }
  }
  function lockSheet(arg) {
    const name = planName(typeof arg === 'string' ? arg : null);
    ['upgrade-sheet-overlay', 'plan-sheet-overlay'].forEach((id) => { const o = document.getElementById(id); if (o) o.style.display = 'none'; });
    _jfSheet('jf-store-lock', '<div style="text-align:center;">' +
      '<div style="font-size:34px;line-height:1;">🔒</div>' +
      '<div style="font-size:17px;font-weight:800;color:var(--text);margin:10px 0 16px;">Included in ' + jfEsc(name) + '</div>' +
      '<button class="btn-primary" style="width:100%;" data-onclick="document.getElementById(\'jf-store-lock\').remove()">OK</button></div>');
    const el = document.getElementById('jf-store-lock');
    if (el) el.addEventListener('click', (e) => { if (e.target === el) el.remove(); });
  }
  window.jfStoreLockSheet = lockSheet;

  // Every way into buying, a trial, parent payment or restore-and-pay becomes the neutral lock sheet.
  ['showUpgradeSheet', 'openPlanSheet', 'openPlans', 'selectPlan', 'initiateRazorpayPayment', 'jfAskParent', 'showRestorePurchase', 'jfStartTrial']
    .forEach((fn) => { if (typeof window[fn] === 'function') window[fn] = function (arg) { lockSheet(arg); }; });
  window.jfPlansHTML = function () { return ''; };
  window.jfRupees = function () { return ''; };
  window.jfLockedCardHTML = function (feature, title) {
    return '<div class="card jf-store-lockcard" style="padding:16px;text-align:center;margin-bottom:12px;font-size:13px;color:var(--text3);">🔒 ' +
      (title ? jfEsc(title) + ' · ' : '') + 'Included in ' + jfEsc(planName(feature)) + '</div>';
  };

  // Buttons that start a purchase / trial are removed from view. Cards and lock rows stay; tapping them shows the lock sheet.
  const BUY = ['showUpgradeSheet', 'openPlanSheet', 'openPlans', 'selectPlan', 'initiateRazorpayPayment', 'jfAskParent', 'showRestorePurchase', 'jfStartTrial'];
  const css = document.createElement('style');
  css.textContent = BUY.map((f) => '.jf-store :is(button,a,.jfx-chip,.jfx-btn2,.btn-primary,.btn)[data-onclick*="' + f + '"]').join(',') +
    ',.jf-store .upgrade-nudge,.jf-store .jfx-up-hero,.jf-store #upgrade-sheet-overlay,.jf-store #plan-sheet-overlay,.jf-store .jf-web-only{display:none!important}';
  document.head.appendChild(css);

  // Text that would point at buying (prices, "upgrade", "see plans", trials) is rewritten wherever it appears.
  const RULES = [
    [/₹\s?[\d,]+(\.\d+)?(\s*\/\s*(month|mo|year|yr))?/gi, ''],
    [/\b(Upgrade( now)?|See plans|View plans|Compare plans|Buy now|Renew( now)?|Subscribe)\b[^.!\n]*[.!]?/gi, 'Included in Pro'],
    [/\b(Start )?(your )?7-day (free )?Pro trial( — free)?\b/gi, 'Free to start'],
    [/\bAsk (a|your) parent to pay\b/gi, ''],
  ];
  function clean(root) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const hits = [];
    for (let n = w.nextNode(); n; n = w.nextNode()) if (/₹|upgrade|see plans|view plans|compare plans|buy now|renew|subscribe|trial|parent to pay/i.test(n.nodeValue)) hits.push(n);
    hits.forEach((n) => {
      if (n.parentElement && n.parentElement.closest('script,style,textarea,input,#jf-store-lock')) return;
      let v = n.nodeValue; RULES.forEach(([re, to]) => { v = v.replace(re, to); }); if (v !== n.nodeValue) n.nodeValue = v;
    });
  }
  const mo = new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) { if (n.nodeType === 1) clean(n); else if (n.nodeType === 3 && n.parentElement) clean(n.parentElement); } });
  function start() { clean(document.body); mo.observe(document.body, { childList: true, subtree: true, characterData: false }); addAboutRow(); }

  // Owner request: one neutral row in Profile → About/Help. No prices, plans or buying — never on lock cards or upgrade prompts.
  function addAboutRow() {
    const tryAdd = () => {
      const prof = document.getElementById('profile-content') || document.querySelector('#tab-profile, #screen-profile, [data-tab="profile"]');
      if (!prof || prof.querySelector('#jf-about-row')) return;
      const row = document.createElement('a');
      row.id = 'jf-about-row'; row.className = 'card'; row.href = '/'; row.rel = 'noopener';
      row.style.cssText = 'display:block;padding:14px 16px;margin:12px 0;font-size:14px;font-weight:700;color:var(--text);text-decoration:none;';
      row.textContent = '🌐 JEEForge website — about us, FAQ, contact';
      prof.appendChild(row);
    };
    if (typeof window.renderProfile === 'function') {
      const orig = window.renderProfile;
      window.renderProfile = function () { const r = orig.apply(this, arguments); try { tryAdd(); } catch (e) {} return r; };
    }
    tryAdd();
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
