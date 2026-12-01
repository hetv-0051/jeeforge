/* JEEForge v8.2.3 (file history: v6.4 question quality) */

/* ═══════════════════════════════════════════════════
   BACKEND REQUIRED — DO NOT SKIP
   ═══════════════════════════════════════════════════
   You need a Node.js/Express backend with these 3 endpoints.
   Recommended free hosting: Render.com (free tier, ~30s cold start).
   Security: NEVER put RAZORPAY_KEY_SECRET in frontend code.

   --- ENVIRONMENT VARIABLES (.env) ---
   RAZORPAY_KEY_ID=rzp_live_XXXX
   RAZORPAY_KEY_SECRET=XXXXXXXXXXXX
   FIREBASE_DB_URL=https://your-project.firebaseio.com
   PORT=3000

   --- ENDPOINT 1: POST /create-order ---
   const Razorpay = require('razorpay');
   const rzp = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
   app.post('/create-order', async (req, res) => {
     try {
       const { amount, currency, planId, userId, receipt } = req.body;
       const order = await rzp.orders.create({ amount, currency: currency||'INR', receipt });
       res.json(order);
     } catch(e) { res.status(500).json({ error: e.message }); }
   });

   --- ENDPOINT 2: POST /verify-payment ---
   const crypto = require('crypto');
   app.post('/verify-payment', async (req, res) => {
     const { razorpay_order_id, razorpay_payment_id, razorpay_signature, planId, userId } = req.body;
     const expected = crypto
       .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
       .update(razorpay_order_id + '|' + razorpay_payment_id)
       .digest('hex');
     if (expected !== razorpay_signature) {
       return res.status(400).json({ success: false, error: 'Signature mismatch' });
     }
     // Optionally: write plan activation to Firebase here
     // await firebaseAdmin.database().ref('users/' + userId + '/plan').set({ plan: planId, activatedAt: Date.now() });
     res.json({ success: true, planId, paymentId: razorpay_payment_id });
   });

   --- ENDPOINT 3: GET /health ---
   app.get('/health', (req, res) => res.json({ ok: true }));
   ═══════════════════════════════════════════════════ */

/* ═══════════════════════════════
   CONFIGURATION — EDIT BEFORE DEPLOY
   ═══════════════════════════════ */
const JF_CONFIG = {
  firebaseDbUrl:    'https://jeeforge-v-8bf02-default-rtdb.asia-southeast1.firebasedatabase.app',
  // Firebase web API key is an identifier, not a secret — security comes from
  // database.rules.json + Auth. Still restrict it to your domains in Google Cloud Console.
  firebaseApiKey:   'AIzaSyDuUJ8r1yG5TO92JTJVR9ssbRHW-2bZSzU',
  // On your live site, auth runs through your own domain (Netlify proxies /__/auth/* to Firebase).
  // Required for Google sign-in inside the Android app (third-party cookies are blocked there).
  // Google sign-in uses Firebase's own handler (already registered with Google). To use this site's own
  // /__/auth/handler instead, register https://<site>/__/auth/handler on OAuth client 886813888833-3mq3ir7q… and
  // set JF_SAME_ORIGIN_AUTH = true.
  // v7.7: inside the Android app (TWA) Google sign-in MUST use this site's own handler — Chrome blocks the
  // cross-site storage the firebaseapp.com redirect needs, so the user came back signed out. Browsers keep the
  // popup + firebaseapp.com handler. Needs https://<site>/__/auth/handler on the Google OAuth web client.
  firebaseAuthDomain: (location.protocol === 'https:' && ((typeof JF_SAME_ORIGIN_AUTH !== 'undefined' && JF_SAME_ORIGIN_AUTH) ||
                        /[?&]src=twa\b/.test(location.search) || (function () { try { return sessionStorage.getItem('jf_store_build') === '1'; } catch (e) { return false; } })() ||
                        (window.matchMedia && matchMedia('(display-mode: standalone)').matches)))
                        ? location.host : 'jeeforge-v-8bf02.firebaseapp.com',
  firebaseProjectId:  'jeeforge-v-8bf02',
  // v7.9 daily reminders (Firebase Cloud Messaging). All three are public values from the Firebase console; the reminder
  // row stays hidden until they are filled. Project settings → General → Your apps (web app): appId; Project number =
  // firebaseSenderId. Project settings → Cloud Messaging → Web Push certificates → Generate key pair: fcmVapidKey.
  // v8.0 Android app: Google sign-in uses the phone's account picker and needs the Web client ID (Firebase console →
  // Authentication → Sign-in method → Google → Web SDK configuration → "Web client ID"; it ends in .apps.googleusercontent.com).
  // Public value. Until it is set, the app offers email sign-in only.
  googleWebClientId:  '886813888833-3mq3ir7q3lc8rsg28geb6rhkulshu2qr.apps.googleusercontent.com',
  firebaseAppId:      '',
  firebaseSenderId:   '',
  fcmVapidKey:        '',
  // Razorpay key id is now returned by the backend with each order.
  // v7.6.1: the API runs on this same site as a Netlify Function at /v1 (tools' local test host keeps its mock API).
  backendUrl:       (location.hostname === 'jeeforge.test' ? 'https://api.jeeforge.example' : location.origin + '/v1'),
  // Admins are granted via Firebase custom claim (backend/scripts/set-admin.js), not by username.
  appVersion:       '8.2.3',
  buildDate:        '2026-12-01'
};
/* ══════════════════════════════ */

/* ═══════════════════════════════════════════════════
   PLAN ARCHITECTURE
   ═══════════════════════════════════════════════════ */
/* ═══════════════════════════════════════════════════
   PLANS — single source of truth is the backend GET /plans
   (backend/plans.config.json). No prices live in this file.
   ═══════════════════════════════════════════════════ */
let JF_PLAN_CONFIG = null;
const JF_PLAN_IDS = ['free', 'basic', 'pro', 'max'];          // ordering fallback only
const JF_PLAN_STYLE = {                                        // presentation only
  free:  { icon: '🌱', color: '#64748B', bg: 'linear-gradient(135deg,#F1F5F9,#E2E8F0)' },
  basic: { icon: '⚡', color: '#2563EB', bg: 'linear-gradient(135deg,#DBEAFE,#BFDBFE)' },
  pro:   { icon: '🔥', color: '#7C3AED', bg: 'linear-gradient(135deg,#EDE9FE,#DDD6FE)' },
  max:   { icon: '👑', color: '#D97706', bg: 'linear-gradient(135deg,#FEF3C7,#FDE68A)' }
};
const JF_TERM_LABEL = { monthly: 'Monthly', yearly: 'Yearly', exam_pass: 'Exam pass', exam_pass_next: 'Exam pass (next year)' };
/* v7.9: "Exam pass 2027" / "Exam pass 2028" from the pass end dates in the plan config. */
function jfPassEnd(term, cfg) { cfg = cfg || JF_PLAN_CONFIG || {}; return Date.parse(term === 'exam_pass_next' ? cfg.examPassNextEndsAt : cfg.examPassEndsAt); }
function jfTermLabel(term, cfg) {
  if (term === 'exam_pass' || term === 'exam_pass_next') { const e = jfPassEnd(term, cfg); return e ? 'Exam pass ' + new Date(e).getFullYear() : JF_TERM_LABEL[term]; }
  return JF_TERM_LABEL[term] || term;
}
function jfTermOpen(term, cfg) { cfg = cfg || JF_PLAN_CONFIG || {}; return term === 'exam_pass' ? !!cfg.examPassOpen : term === 'exam_pass_next' ? !!cfg.examPassNextOpen : true; }
const JF_FEATURE_LABEL = {
  full_syllabus: 'Full Class 11 + 12 syllabus', all_solutions: 'Solutions for every question',
  daily_practice: 'Daily practice set', topic_tests: 'Topic tests', sectional_tests: 'Sectional tests',
  formula_physics: 'Physics formula library', formula_all: 'Formula library, all subjects',
  pyq_jee_main_neet: 'All PYQs for your exam (JEE Main or NEET)', chapter_analytics: 'Chapter accuracy',
  pyq_jee_advanced: 'JEE Advanced PYQs', spaced_revision: 'Spaced revision',
  weak_chapter_drills: 'Weak-chapter drills', exam_booster: 'Exam Booster',
  full_analytics: 'Time, difficulty and weak-chapter analytics', weekly_adaptive_plan: 'Countdown study plan to exam day',
  concept_notes: 'Concept notes', mock_review_report: 'Mock skip-and-attempt review',
  percentile_estimate: 'Rank & percentile estimate after mocks', college_list: 'College list',
  replan_after_mock: 'Study plan rebuilt after every mock', parent_weekly_report: 'Parent progress link'
};
// Not built yet → never shown as a paid benefit until it ships.
const JF_FEATURE_NOT_BUILT = new Set([]);   // v6.7: all listed features are built
// Old feature keys still used by existing screens → config feature ids (Phase 3 replaces these call sites with can()).
const JF_LEGACY_FEATURE = { pyq_mode: 'pyq_jee_main_neet', exam_booster: 'exam_booster', analytics_full: 'full_analytics' };

async function loadPlanConfig() {
  if (_jfBackendConfigured()) {
    try {
      const r = await fetch(JF_CONFIG.backendUrl.replace(/\/$/, '') + '/plans');
      if (r.ok) { JF_PLAN_CONFIG = await r.json(); return JF_PLAN_CONFIG; }
    } catch (e) { console.warn('[JEEForge] plans unavailable:', e.message); }
  }
  // Display-only fallback (prices shown; the server still decides every charge).
  try {
    const r = await fetch('/plans.json');
    if (r.ok) {
      const c = await r.json();
      c.examPassOpen = (Date.parse(c.examPassEndsAt) - Date.now()) / 86400000 >= (c.minExamPassDays || 14);
      c.examPassNextOpen = !!c.examPassNextEndsAt && (Date.parse(c.examPassNextEndsAt) - Date.now()) / 86400000 >= (c.minExamPassDays || 14);
      c._static = true;
      JF_PLAN_CONFIG = JF_PLAN_CONFIG || c;
    }
  } catch (e) {}
  return JF_PLAN_CONFIG;
}
function jfRupees(paise) { return '₹' + Math.round(paise / 100).toLocaleString('en-IN'); }
function jfPlanName(id) {
  const p = JF_PLAN_CONFIG && (JF_PLAN_CONFIG.plans[id] || (JF_PLAN_CONFIG.addons || {})[id]);
  if (p) return p.name;
  if (id === 'basic') return 'Plus';
  if (id === 'parent') return 'Parent add-on';
  return id.charAt(0).toUpperCase() + id.slice(1);
}
/* v7.9 add-ons (users/{uid}/addons, written by the server after payment). */
let _jfAddons = {};
function jfIsAddon(id) { return !!(JF_PLAN_CONFIG ? (JF_PLAN_CONFIG.addons || {})[id] : id === 'parent'); }
function jfAddonActive(id) { const r = _jfAddons && _jfAddons[id]; return !!(r && r.expiresAt > Date.now()); }
function jfPlanRank(id) {
  const p = JF_PLAN_CONFIG && JF_PLAN_CONFIG.plans[id];
  return p ? p.rank : Math.max(0, JF_PLAN_IDS.indexOf(id));
}
function jfLimit(planId, key) {
  const l = JF_PLAN_CONFIG && JF_PLAN_CONFIG.limits[planId];
  return l ? l[key] : undefined;
}
function jfCheapestPrice(planId) {
  const p = JF_PLAN_CONFIG && JF_PLAN_CONFIG.plans[planId];
  const vals = p ? Object.values(p.prices) : [];
  return vals.length ? Math.min.apply(null, vals) : null;
}


const JF_FEATURE_FALLBACK = {"full_syllabus": "free", "all_solutions": "free", "formula_physics": "free", "daily_practice": "free", "topic_tests": "free", "sectional_tests": "free", "formula_all": "free", "chapter_analytics": "free", "pyq_jee_main_neet": "basic", "spaced_revision": "basic", "weak_chapter_drills": "basic", "exam_booster": "basic", "full_analytics": "basic", "weekly_adaptive_plan": "basic", "pyq_jee_advanced": "pro", "concept_notes": "pro", "percentile_estimate": "pro", "mock_review_report": "pro", "replan_after_mock": "pro", "parent_weekly_report": "parent", "college_list": "parent"}   // copy of backend/plans.config.json features
function isPlanAllowed(feature) {
  const key = JF_LEGACY_FEATURE[feature] || feature;
  const feats = (JF_PLAN_CONFIG && JF_PLAN_CONFIG.features) || JF_FEATURE_FALLBACK;   // never 'everything unlocked' when /plans is unreachable
  const minPlan = feats[key];
  if (!minPlan) return true;                      // ungated
  if (jfIsAddon(minPlan)) {                       // v7.9: add-on feature (e.g. parent report)
    const a = (JF_PLAN_CONFIG && (JF_PLAN_CONFIG.addons || {})[minPlan]) || { requires: 'basic', includedWith: ['max'] };
    if ((a.includedWith || []).includes(getUserPlan())) return true;
    return jfAddonActive(minPlan) && isPlanAtLeast(a.requires || 'basic');
  }
  return isPlanAtLeast(minPlan);
}
/** can(feature): true if the user's server-loaded plan unlocks it (config-driven). */
function can(feature) { return isPlanAllowed(feature); }
/** Gate an entry point: shows the paywall sheet and returns false when locked. */
function jfRequire(feature) {
  if (can(feature)) return true;
  showUpgradeSheet(feature);
  return false;
}
function jfLockedCardHTML(feature, title) {
  const min = JF_PLAN_CONFIG && JF_PLAN_CONFIG.features[feature];
  if (JF_IS_PLAY_BUILD) return '<div class="card" style="padding:16px;text-align:center;margin-bottom:12px;font-size:13px;color:var(--text3);">🔒 ' + (title || 'This feature') + ' is not available in this version of the app.</div>';
  return '<div class="card" style="padding:18px;text-align:center;margin-bottom:12px;">'
    + '<div style="font-size:24px;margin-bottom:6px;">🔒</div>'
    + '<div style="font-size:14px;font-weight:800;color:var(--text);margin-bottom:4px;">' + (title || JF_FEATURE_LABEL[feature] || 'Premium feature') + '</div>'
    + '<div style="font-size:12px;color:var(--text3);margin-bottom:12px;">' + (min && jfIsAddon(min) ? 'Part of the ' + jfPlanName(min) + ' (with Plus or Pro).' : 'Included in ' + (min ? jfPlanName(min) : 'a paid plan') + ' and above.') + '</div>'
    + '<button data-onclick="showUpgradeSheet(\'' + feature + '\')" style="padding:10px 18px;border:none;border-radius:10px;background:var(--accent);color:#fff;font-weight:800;cursor:pointer;">See plans</button></div>';
}
async function jfStartTrial() {
  try {
    await jfApi('/trial', {});
    await refreshPlanFromServer();
    closeUpgradeSheet();
    showToast('Your 7-day Pro trial has started.', 'success');
    if (typeof renderProfile === 'function') renderProfile();
  } catch (e) { showToast(e.message || 'Could not start the trial.', 'warn'); }
}
async function jfAskParent(planId, term) {
  if (!_jfUser) { showToast('Sign in first.', 'warn'); return; }
  if (!(await jfEnsureDetails(true))) return;
  try {
    const r = await jfApi('/parent-link', { planId, term });
    const pd = _jfDetails && _jfDetails.details;
    const text = 'Please help me buy JEEForge ' + jfPlanName(planId) + ' (' + (JF_TERM_LABEL[term] || term) + ', ' + jfRupees(r.amount) + ') for my exam prep. Secure Razorpay link: ' + r.url;
    const wa = 'https://wa.me/' + (pd && pd.parentMobile ? '91' + pd.parentMobile : '') + '?text=' + encodeURIComponent(text);
    if (pd && pd.parentMobile) showToast('Razorpay has also sent the link by SMS to your parent.', 'success');
    if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { /* fall back to WhatsApp */ } }
    window.open(wa, '_blank', 'noopener');
  } catch (e) { showToast(e.message || 'Could not create the payment link.', 'warn'); }
}


// Free daily question limit comes from config (fallback only until /plans loads; server enforces in Phase 2).
Object.defineProperty(window, 'FREE_DAILY_LIMIT', {
  configurable: true,
  get() { const v = jfLimit('free', 'questionsPerDay'); return typeof v === 'number' ? v : 30; }
});

function _jfPlanCardsHTML(currentPlan) {
  const cfg = JF_PLAN_CONFIG;
  if (!cfg) return '<div style="padding:16px;text-align:center;color:var(--text3);font-size:13px;">Plans are unavailable right now. Check your connection and try again.</div>';
  const curRank = jfPlanRank(currentPlan);
  const paid = Object.keys(cfg.plans).filter(id => cfg.plans[id].rank > 0 && Object.keys(cfg.plans[id].prices || {}).length).sort((a, b) => cfg.plans[a].rank - cfg.plans[b].rank);
  return paid.map(pid => {
    const p = cfg.plans[pid], st = JF_PLAN_STYLE[pid] || JF_PLAN_STYLE.free, lim = cfg.limits[pid] || {};
    const isCurrent = pid === currentPlan;
    const lower = p.rank < curRank;
    const perks = [];
    perks.push(lim.questionsPerDay == null ? 'Unlimited questions' : lim.questionsPerDay + ' questions a day');
    perks.push(lim.mocksPerMonth == null ? 'All full mock tests' : lim.mocksPerMonth + ' full mock tests a month');
    perks.push(lim.aiDoubtsPerDay == null ? 'Unlimited AI doubts' : lim.aiDoubtsPerDay + ' AI doubts a day');
    Object.keys(cfg.features).forEach(f => {
      if (cfg.features[f] === pid && !JF_FEATURE_NOT_BUILT.has(f) && JF_FEATURE_LABEL[f]) perks.push(JF_FEATURE_LABEL[f]);
    });
    const terms = ['monthly', 'exam_pass', 'exam_pass_next', 'yearly'].filter(t => p.prices[t] && jfTermOpen(t, cfg));
    const buttons = lower
      ? `<div style="font-size:12px;color:var(--text3);text-align:center;padding:6px 0;">Included in your current plan</div>`
      : terms.map(t => `<button data-onclick="initiateRazorpayPayment('${pid}','${t}')" style="flex:1;min-width:0;padding:10px 6px;border-radius:10px;border:1.5px solid ${st.color};background:${t === 'exam_pass' ? st.color : 'transparent'};color:${t === 'exam_pass' ? '#fff' : st.color};font-size:12px;font-weight:800;cursor:pointer;line-height:1.3;">${jfTermLabel(t, cfg)}<br>${jfRupees(p.prices[t])}</button>`).join('');
    return `
      <div class="upgrade-plan-card${isCurrent ? ' highlight' : ''}" style="border-color:${st.color}20;">
        <div style="padding:14px 16px;background:${st.bg};">
          ${isCurrent ? `<div style="font-size:10px;font-weight:800;color:${st.color};letter-spacing:0.5px;text-transform:uppercase;margin-bottom:4px;">✓ Current</div>` : ''}
          <div style="font-size:18px;font-weight:900;color:${st.color};">${p.name}</div>
          <div style="font-size:13px;font-weight:700;color:${st.color}90;">From ${jfRupees(Math.min.apply(null, Object.values(p.prices)))}</div>
        </div>
        <div style="padding:12px 16px;">
          ${perks.map(f => `<div style="display:flex;gap:8px;font-size:12px;color:var(--text2);margin-bottom:7px;"><span style="color:${st.color};font-weight:800;flex-shrink:0;">✓</span>${f}</div>`).join('')}
        </div>
        <div style="padding:0 12px 6px;display:flex;gap:8px;">${buttons}</div>
        ${lower ? '' : `<button data-onclick="jfAskParent('${pid}','${cfg.examPassOpen && p.prices.exam_pass ? 'exam_pass' : 'monthly'}')" style="display:block;margin:0 auto 12px;background:none;border:none;color:var(--text3);font-size:12px;font-weight:700;cursor:pointer;text-decoration:underline;">Ask a parent to pay</button>`}
      </div>`;
  }).join('') + `<p style="font-size:11px;color:var(--text3);text-align:center;padding:4px 12px 0;line-height:1.6;">One-time payment, no auto-renewal. Exam pass lasts until ${cfg.examPassEndsAt.slice(0, 10)}. Upgrading credits your unused days.</p>`;
}






/* [v6] removed: getUserPlanV5 — see JEEForge v6 auth layer */

/* [v6] removed: checkPlanExpiry — see JEEForge v6 auth layer */

function updatePlanBadge() {
  const plan = getUserPlanV5();
  const badgeEl = document.getElementById('plan-tier-badge');
  if (!badgeEl) return;
  const labels = { free:'FREE', basic:'PLUS', pro:'PRO', max:'MAX' };
  const icons  = { free:'', basic:'⚡', pro:'🔥', max:'👑' };
  badgeEl.className = 'plan-tier-badge plan-badge-' + plan;
  badgeEl.textContent = (icons[plan] ? icons[plan] + ' ' : '') + labels[plan];
}

/* [v6] removed: activatePlan — see JEEForge v6 auth layer */

/* ═══════════════════════════════════════════════════
   RAZORPAY PAYMENT FLOW
   ═══════════════════════════════════════════════════ */
function showPaymentLoading(show) {
  const el = document.getElementById('pay-loading');
  if (el) el.style.display = show ? 'flex' : 'none';
}

function showPaymentSuccess(plan) {
  // Close upgrade sheet, show congrats
  closeUpgradeSheet();
  showToast('🎉 ' + plan.name + (/add-on/i.test(plan.name) ? ' is active!' : ' plan activated! Welcome aboard.'), 'success');
  updatePlanBadge();
  renderHome();
  // v7.7: tell website buyers their plan is active and how to use it in the Android app (same account).
  if (typeof jfShowPlanActive === 'function') jfShowPlanActive();
}

/* [v6] removed: initiateRazorpayPayment — see JEEForge v6 auth layer */

/* ═══════════════════════════════════════════════════
   UPGRADE SHEET
   ═══════════════════════════════════════════════════ */
function showUpgradeSheet(featureName) {
  if (JF_IS_PLAY_BUILD && !JF_NATIVE_APP) { showToast('This feature isn\'t available in the app yet.', 'info'); return; }
  const overlay = document.getElementById('upgrade-sheet-overlay');
  const banner  = document.getElementById('upgrade-feature-banner');
  const cards   = document.getElementById('upgrade-plan-cards');
  if (!overlay) return;

  if (!JF_PLAN_CONFIG && !showUpgradeSheet._loading) {
    showUpgradeSheet._loading = true;
    loadPlanConfig().finally(() => { showUpgradeSheet._loading = false; showUpgradeSheet(featureName); });
    return;
  }
  const key = JF_LEGACY_FEATURE[featureName] || featureName;
  const minPlan = JF_PLAN_CONFIG && JF_PLAN_CONFIG.features[key];
  if (banner) {
    banner.textContent = !minPlan ? '' : (JF_FEATURE_LABEL[key] || 'This feature') + (jfIsAddon(minPlan) ? ' is part of the ' + jfPlanName(minPlan) + ' (with Plus or Pro).' : ' is included in ' + jfPlanName(minPlan) + ' and above.');
    banner.style.display = minPlan ? 'block' : 'none';
  }
  if (cards) {
    const cur = getUserPlanV5();
    const trialBtn = (cur === 'free' && _jfUser && JF_PLAN_CONFIG)
      ? '<button data-onclick="jfStartTrial()" style="width:100%;margin:0 0 12px;padding:12px;border-radius:12px;border:1.5px dashed #7C3AED;background:#F5F3FF;color:#7C3AED;font-weight:800;cursor:pointer;">Start 7-day Pro trial · free, no card</button>'
      : '';
    cards.innerHTML = trialBtn + (typeof jfPlansHTML === 'function' ? jfPlansHTML(cur) : _jfPlanCardsHTML(cur));
    if (typeof jfPlansHTML === 'function') { cards.style.display = 'block'; cards.style.overflowX = 'visible'; }
  }

  overlay.style.display = 'flex';
  initDragDismiss('upgrade-sheet', 'upgrade-drag-handle', closeUpgradeSheet);
}

function closeUpgradeSheet(e) {
  if (e && e.target !== document.getElementById('upgrade-sheet-overlay')) return;
  const overlay = document.getElementById('upgrade-sheet-overlay');
  if (overlay) overlay.style.display = 'none';
}

/* [v6] removed: showRestorePurchase — see JEEForge v6 auth layer */

/* ═══════════════════════════════════════════════════
   DRAG-TO-DISMISS BOTTOM SHEETS
   ═══════════════════════════════════════════════════ */
function initDragDismiss(sheetId, handleId, dismissFn) {
  const sheet  = document.getElementById(sheetId);
  const handle = document.getElementById(handleId);
  if (!sheet || !handle) return;
  let startY = 0, currentY = 0, isDragging = false;
  handle.addEventListener('touchstart', e => {
    startY = e.touches[0].clientY;
    isDragging = true;
    sheet.classList.add('sheet-dragging');
  }, { passive: true });
  handle.addEventListener('touchmove', e => {
    if (!isDragging) return;
    currentY = e.touches[0].clientY - startY;
    if (currentY > 0) sheet.style.transform = 'translateY(' + currentY + 'px)';
  }, { passive: true });
  handle.addEventListener('touchend', () => {
    isDragging = false;
    sheet.classList.remove('sheet-dragging');
    if (currentY > sheet.offsetHeight * 0.4) {
      sheet.style.transition = 'transform 0.25s ease';
      sheet.style.transform = 'translateY(100%)';
      setTimeout(() => {
        sheet.style.transform = '';
        sheet.style.transition = '';
        dismissFn();
      }, 260);
    } else {
      sheet.style.transform = '';
    }
    currentY = 0;
  });
}

/* ═══════════════════════════════════════════════════
   SECURITY — SHA-256 PASSWORD HASHING
   ═══════════════════════════════════════════════════ */
/* [v6] removed: hashPassword — see JEEForge v6 auth layer */

/* [v6] removed: isLegacyHash — see JEEForge v6 auth layer */

/* ═══════════════════════════════════════════════════
   SECURITY — INPUT SANITIZATION
   ═══════════════════════════════════════════════════ */
function sanitizeInput(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/<[^>]*>/g, '')          // strip HTML tags
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .slice(0, 200);
}

/* ═══════════════════════════════════════════════════
   SECURITY — RATE LIMITER
   ═══════════════════════════════════════════════════ */
class RateLimiter {
  constructor(key, limit, windowMs) {
    this.key = 'jf_rl_' + key;
    this.limit = limit;
    this.window = windowMs;
  }
  check() {
    const now = Date.now();
    const data = LS.get(this.key, { count: 0, reset: 0 });
    if (now > data.reset) { data.count = 0; data.reset = now + this.window; }
    if (data.count >= this.limit) return false;
    data.count++;
    LS.set(this.key, data);
    return true;
  }
  minutesUntilReset() {
    const data = LS.get(this.key, { count: 0, reset: 0 });
    return Math.max(0, Math.ceil((data.reset - Date.now()) / 60000));
  }
}
const loginLimiter  = new RateLimiter('login',  5, 15 * 60 * 1000);
const signupLimiter = new RateLimiter('signup',  3, 60 * 60 * 1000);
const doubtLimiter  = new RateLimiter('doubt',  30, 60 * 60 * 1000);
const doubtLimiterFree = new RateLimiter('doubt_free', 10, 60 * 60 * 1000);

/* ═══════════════════════════════════════════════════
   SESSION TOKEN — SECURE SESSION MANAGEMENT
   ═══════════════════════════════════════════════════ */
/* [v6] removed: generateSessionToken — see JEEForge v6 auth layer */

/* [v6] removed: getSession — see JEEForge v6 auth layer */

/* [v6] removed: getCurrentUser — see JEEForge v6 auth layer */

/* ═══════════════════════════════════════════════════
   ADMIN QUESTION MANAGER
   ═══════════════════════════════════════════════════ */
let _adminEditId = null;
let _adminSubjFilter = null;
let _adminLastSync = null;
let _adminLogoTapCount = 0;
let _adminLogoTapTimer = null;

/* [v6] removed: checkAdminAccess — see JEEForge v6 auth layer */

function openAdminPanel() {
  if (!checkAdminAccess()) {
    showToast('Admin access required.', 'danger');
    return;
  }
  const screen = document.getElementById('admin-screen');
  if (screen) screen.classList.add('active');
  jfOwnerHome();
  // Heavy parts load only when opened (the question list has 15k+ rows).
  const qb = document.getElementById('adm-qbank');
  if (qb && !qb._jfWired) { qb._jfWired = true; qb.addEventListener('toggle', () => { if (qb.open && !qb._jfLoaded) { qb._jfLoaded = true; adminRenderStats(); adminRenderList(); adminFetchFirebase(); } }); }
  const st = document.getElementById('jf-owner-students');
  if (st && !st._jfWired) { st._jfWired = true; st.addEventListener('toggle', () => { if (st.open) { try { jfAdminStudents(); } catch (e) { console.warn(e); } } }); }
}

/* v8.1 owner home inside the app: the numbers that matter + shortcuts into the full dashboard tabs. */
async function jfOwnerHome() {
  const box = document.getElementById('jf-owner'); if (!box) return;
  const who = (_jfUser && _jfUser.email) || '';
  const link = (tab, ico, title, sub) => `<a class="jf-owner-link" href="/admin.html#${tab}" data-onclick="jfOpenAdminTab('${tab}')"><span class="ico">${ico}</span><span><b>${title}</b><small>${sub}</small></span><span class="go">›</span></a>`;
  const tiles = (d) => {
    const t = (label, v) => `<div class="jf-owner-tile"><b>${_e(String(v))}</b><span>${_e(label)}</span></div>`;
    if (!d) return '<div class="jf-owner-tiles">' + ['Students', 'Active today', 'Paid', 'Open reports'].map((l) => t(l, '…')).join('') + '</div>';
    const today = d.dau ? (d.dau[Object.keys(d.dau).pop()] || 0) : 0;
    const paid = Object.keys(d.byPlan || {}).filter((k) => k !== 'free').reduce((a, k) => a + d.byPlan[k], 0);
    const inr = '₹' + Math.round(((d.revenue && d.revenue.razorpay && d.revenue.razorpay.amount) || 0) / 100).toLocaleString('en-IN');
    return '<div class="jf-owner-tiles">' + t('Students', d.totalUsers) + t('Active today', today) + t('Paid', paid) + t('Revenue (web)', inr) + t('Questions today', d.questionsToday) + t('Open reports', d.reports ? d.reports.open : 0) + '</div>';
  };
  const render = (d, err) => {
    box.innerHTML = `<div class="jf-owner-hi">Hi 👋 <span>${_e(who)}</span></div>` + tiles(d) +
      (err ? `<div class="jf-owner-err">${_e(err)}</div>` : '') +
      '<div class="jf-owner-links">' +
      link('overview', '📊', 'Full dashboard', 'Charts, revenue, AI use, weak chapters') +
      link('testers', '🧪', 'Testers', 'Make accounts · message · reviews') +
      link('reports', '🚩', 'Question reports', d && d.reports && d.reports.open ? d.reports.open + ' open' : 'Fix wrong questions') +
      link('students', '🎓', 'Find a student', 'Search · change plan') +
      '</div>';
  };
  render(null);
  try { render(await jfApiGet('/admin/dashboard')); }
  catch (e) { render(null, /503/.test(e.message || '') ? 'Server not set up yet (Netlify env).' : (e.message || 'Could not load numbers.')); }
}
function jfOpenAdminTab(tab) {
  try { localStorage.setItem('jf_admin_tab', tab); } catch (e) {}
  // App: open in this window (Android Back returns here). Website: a new tab.
  if (window.JFNative && JFNative.info) location.href = '/admin.html#' + tab;
  else window.open('/admin.html#' + tab, '_blank', 'noopener');
}

function closeAdminPanel() {
  const screen = document.getElementById('admin-screen');
  if (screen) screen.classList.remove('active');
}

function handleAdminLogoTap() {
  _adminLogoTapCount++;
  clearTimeout(_adminLogoTapTimer);
  _adminLogoTapTimer = setTimeout(() => { _adminLogoTapCount = 0; }, 3000);
  if (_adminLogoTapCount >= 7) {
    _adminLogoTapCount = 0;
    if (checkAdminAccess()) openAdminPanel();
    else showToast('Admin access required.', 'warn');
  }
}

function getCustomQuestions() {
  return LS.get('jf_custom_questions', []);
}

function saveCustomQuestions(qs) {
  LS.set('jf_custom_questions', qs);
}

function getAllQuestionsForAdmin() {
  const builtin = typeof Q !== 'undefined' ? Q : [];
  const custom = getCustomQuestions();
  return [...builtin, ...custom];
}

function adminRenderStats() {
  const all = getAllQuestionsForAdmin();
  const custom = getCustomQuestions();
  const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const thisWeek = custom.filter(q => q._addedAt && q._addedAt > oneWeekAgo).length;

  const totalEl = document.getElementById('adm-total');
  const customEl = document.getElementById('adm-custom');
  const weekEl = document.getElementById('adm-week');
  if (totalEl) totalEl.textContent = all.length.toLocaleString();
  if (customEl) customEl.textContent = custom.length;
  if (weekEl) weekEl.textContent = thisWeek;

  // Subject bar chart
  const chart = document.getElementById('admin-subj-chart');
  if (!chart) return;
  const subjs = { physics: 0, chemistry: 0, mathematics: 0, biology: 0 };
  all.forEach(q => { if (subjs[q.s] !== undefined) subjs[q.s]++; });
  const max = Math.max(...Object.values(subjs), 1);
  const colors = { physics:'#3B82F6', chemistry:'#10B981', mathematics:'#8B5CF6', biology:'#EF4444' };
  chart.innerHTML = Object.entries(subjs).map(([subj, count]) => `
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
      <div style="width:80px;font-size:11px;font-weight:700;color:var(--text3);text-transform:capitalize;">${subj}</div>
      <div style="flex:1;background:var(--border);border-radius:4px;height:8px;overflow:hidden;">
        <div style="width:${(count/max*100).toFixed(1)}%;height:100%;background:${colors[subj]||'var(--accent)'};border-radius:4px;transition:width 0.6s ease;"></div>
      </div>
      <div style="width:40px;font-size:11px;font-weight:700;color:var(--text2);text-align:right;">${count}</div>
    </div>`).join('');
}

function adminRenderList() {
  const all = getAllQuestionsForAdmin();
  const search = (document.getElementById('adm-search')?.value || '').toLowerCase();
  const filtered = all.filter(q => {
    const matchSubj = !_adminSubjFilter || q.s === _adminSubjFilter;
    const matchSearch = !search ||
      (q.q && q.q.toLowerCase().includes(search)) ||
      (q.ch && q.ch.toLowerCase().includes(search)) ||
      (q.tags && q.tags.toLowerCase && q.tags.toLowerCase().includes(search)) ||
      (Array.isArray(q.tags) && q.tags.join(' ').toLowerCase().includes(search));
    return matchSubj && matchSearch;
  });

  const countEl = document.getElementById('adm-q-count');
  if (countEl) countEl.textContent = 'Showing ' + filtered.length + ' of ' + all.length.toLocaleString();

  const list = document.getElementById('adm-q-list');
  if (!list) return;

  if (filtered.length === 0) {
    list.innerHTML = '<div style="text-align:center;color:var(--text3);padding:24px;font-size:14px;">No questions found.</div>';
    return;
  }

  list.innerHTML = filtered.slice(0, 100).map(q => {
    const isCustom = !!(q._addedAt);
    const subjColor = { physics:'#3B82F6', chemistry:'#10B981', mathematics:'#8B5CF6', biology:'#EF4444' }[q.s] || '#64748B';
    const preview = (q.q || '').slice(0, 70) + (q.q?.length > 70 ? '…' : '');
    return `<div class="admin-q-row">
      <div style="flex:1;min-width:0;">
        <div style="display:flex;align-items:center;gap:6px;margin-bottom:5px;flex-wrap:wrap;">
          <span style="font-size:10px;font-weight:700;color:var(--text3);">#${q.id||'?'}</span>
          <span style="font-size:10px;font-weight:800;color:${subjColor};background:${subjColor}18;padding:2px 7px;border-radius:6px;text-transform:capitalize;">${q.s||'?'}</span>
          ${isCustom ? '<span style="font-size:10px;font-weight:700;color:var(--success);background:var(--successBg);padding:2px 7px;border-radius:6px;">Custom</span>' : ''}
        </div>
        <div style="font-size:13px;color:var(--text);line-height:1.4;">${sanitizeInput(preview)}</div>
        ${q.ch ? '<div style="font-size:11px;color:var(--text3);margin-top:3px;">' + sanitizeInput(q.ch) + '</div>' : ''}
      </div>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button aria-label="Preview" data-onclick="adminPreviewQ(${JSON.stringify(q.id||0)})" style="padding:6px 8px;background:var(--accentLight);border:none;border-radius:8px;cursor:pointer;color:var(--accent);" title="Preview"><svg class="btn-svg-icon"><use href="#icon-analysis"/></svg></button>
        ${isCustom ? `<button aria-label="Edit" data-onclick="adminEditQ('${q.id}')" style="padding:6px 8px;background:var(--card2);border:none;border-radius:8px;cursor:pointer;color:var(--text3);" title="Edit"><svg class="btn-svg-icon"><use href="#icon-edit"/></svg></button>
        <button aria-label="Delete" data-onclick="adminDeleteQ('${q.id}')" style="padding:6px 8px;background:var(--dangerBg);border:none;border-radius:8px;cursor:pointer;color:var(--danger);" title="Delete"><svg class="btn-svg-icon"><use href="#icon-trash"/></svg></button>` : ''}
      </div>
    </div>`;
  }).join('');
  if (filtered.length > 100) {
    list.innerHTML += `<div style="text-align:center;padding:12px;color:var(--text3);font-size:13px;">Showing first 100 of ${filtered.length}. Use search to narrow.</div>`;
  }
}

function adminFilterSubj(subj, btn) {
  _adminSubjFilter = subj;
  document.querySelectorAll('.mb-filter-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  adminRenderList();
}

async function adminSaveQuestion() {
  const subj = document.getElementById('adm-subj')?.value;
  const ch   = sanitizeInput(document.getElementById('adm-ch')?.value || '');
  const qText= sanitizeInput(document.getElementById('adm-q')?.value || '');
  const oA   = sanitizeInput(document.getElementById('adm-oA')?.value || '');
  const oB   = sanitizeInput(document.getElementById('adm-oB')?.value || '');
  const oC   = sanitizeInput(document.getElementById('adm-oC')?.value || '');
  const oD   = sanitizeInput(document.getElementById('adm-oD')?.value || '');
  const sol  = sanitizeInput(document.getElementById('adm-sol')?.value || '');
  const tags = sanitizeInput(document.getElementById('adm-tags')?.value || '');
  const year = document.getElementById('adm-year')?.value || '';
  const img  = document.getElementById('adm-img')?.value || '';

  const diffEl = document.querySelector('.adm-pill.selected-pill[data-val]');
  const ansEl  = document.querySelector('.adm-apill.selected-pill[data-val]');
  const examEls= document.querySelectorAll('.adm-epill.selected-pill');

  const diff = diffEl?.dataset?.val;
  const ans  = ansEl ? parseInt(ansEl.dataset.val) : null;
  const exams= Array.from(examEls).map(e => e.dataset.val);

  // Validation
  const errors = [];
  if (!subj) errors.push('Subject is required');
  if (!ch || ch.length < 2) errors.push('Chapter is required');
  if (!diff) errors.push('Difficulty is required');
  if (exams.length === 0) errors.push('At least one exam type is required');
  if (!qText || qText.length < 20) errors.push('Question text must be at least 20 characters');
  if (!oA || !oB || !oC || !oD) errors.push('All 4 options are required');
  if (ans === null) errors.push('Correct answer is required');
  if (!sol) errors.push('Explanation is required');

  const msgEl = document.getElementById('adm-form-msg');
  if (errors.length > 0) {
    if (msgEl) {
      msgEl.textContent = errors[0];
      msgEl.style.cssText = 'display:block;background:var(--dangerBg);border:1px solid var(--dangerBdr);color:var(--danger);font-size:13px;font-weight:600;padding:10px 14px;border-radius:10px;margin-bottom:12px;';
    }
    return;
  }

  const id = _adminEditId || ('q_' + subj.slice(0,2) + '_' + Date.now());
  const qObj = {
    id, s: subj, ch, d: diff, q: qText,
    o: [oA, oB, oC, oD], a: ans, sol, con: '',
    tags, src: exams.join('/'),
    _addedAt: Date.now(),
    _addedBy: getSession()?.username || 'admin'
  };
  if (year) qObj.year = parseInt(year);
  if (img) qObj.img = img;

  // Save locally
  const custom = getCustomQuestions();
  const existIdx = custom.findIndex(q => q.id === id);
  if (existIdx >= 0) custom[existIdx] = qObj;
  else custom.push(qObj);
  saveCustomQuestions(custom);

  // Push to Firebase
  safeAsync(() => _jfFbSet('jeeforge/questions/' + id, qObj), null, 'admin-save-q');
  _adminLastSync = Date.now();
  adminUpdateSyncStatus();

  // Inject into live Q array
  injectCustomQuestionsToPool();

  if (msgEl) {
    msgEl.textContent = '✅ Question saved! ID: ' + id;
    msgEl.style.cssText = 'display:block;background:var(--successBg);border:1px solid var(--successBdr);color:var(--success);font-size:13px;font-weight:600;padding:10px 14px;border-radius:10px;margin-bottom:12px;';
  }

  _adminEditId = null;
  adminResetForm();
  adminRenderStats();
  adminRenderList();
}

function adminResetForm() {
  ['adm-subj','adm-ch','adm-q','adm-oA','adm-oB','adm-oC','adm-oD','adm-sol','adm-tags','adm-year','adm-img'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  document.querySelectorAll('.adm-pill,.adm-apill,.adm-epill').forEach(b => {
    b.classList.remove('selected-pill');
    b.style.background = 'var(--card)';
    b.style.color = 'var(--text2)';
    b.style.borderColor = 'var(--border)';
  });
  const msgEl = document.getElementById('adm-form-msg');
  if (msgEl) msgEl.style.display = 'none';
  _adminEditId = null;
  document.getElementById('adm-save-btn').textContent = 'Save Question';
}

function adminSelectPill(type, btn) {
  const cls = type === 'diff' ? '.adm-pill' : '.adm-apill';
  document.querySelectorAll(cls).forEach(b => {
    b.classList.remove('selected-pill');
    b.style.background = 'var(--card)';
    b.style.color = 'var(--text2)';
    b.style.borderColor = 'var(--border)';
  });
  btn.classList.add('selected-pill');
  btn.style.background = 'var(--accent)';
  btn.style.color = '#fff';
  btn.style.borderColor = 'var(--accent)';
}

function adminToggleExam(btn) {
  const active = btn.classList.toggle('selected-pill');
  btn.style.background = active ? 'var(--accent)' : 'var(--card)';
  btn.style.color = active ? '#fff' : 'var(--text2)';
  btn.style.borderColor = active ? 'var(--accent)' : 'var(--border)';
}

function adminEditQ(id) {
  const custom = getCustomQuestions();
  const q = custom.find(q => String(q.id) === String(id));
  if (!q) return;
  _adminEditId = id;
  document.getElementById('adm-subj').value = q.s || '';
  document.getElementById('adm-ch').value = q.ch || '';
  document.getElementById('adm-q').value = q.q || '';
  if (q.o) {
    document.getElementById('adm-oA').value = q.o[0] || '';
    document.getElementById('adm-oB').value = q.o[1] || '';
    document.getElementById('adm-oC').value = q.o[2] || '';
    document.getElementById('adm-oD').value = q.o[3] || '';
  }
  document.getElementById('adm-sol').value = q.sol || '';
  document.getElementById('adm-tags').value = q.tags || '';
  document.getElementById('adm-year').value = q.year || '';
  document.getElementById('adm-img').value = q.img || '';
  // Select difficulty pill
  document.querySelectorAll('.adm-pill').forEach(b => {
    if (b.dataset.val === q.d) adminSelectPill('diff', b);
  });
  // Select answer pill
  document.querySelectorAll('.adm-apill').forEach(b => {
    if (parseInt(b.dataset.val) === q.a) adminSelectPill('ans', b);
  });
  document.getElementById('adm-save-btn').textContent = 'Update Question';
  document.getElementById('adm-add-form').scrollIntoView({ behavior: 'smooth' });
}

/* [v6] removed: adminDeleteQ — see JEEForge v6 auth layer */

function adminPreviewQ(id) {
  const all = getAllQuestionsForAdmin();
  const q = all.find(q => String(q.id) === String(id));
  if (!q) return;
  const modal = document.getElementById('adm-preview-modal');
  const content = document.getElementById('adm-preview-content');
  if (!modal || !content) return;

  const optLabels = ['A', 'B', 'C', 'D'];
  content.innerHTML = `
    <div style="font-size:13px;font-weight:700;color:var(--text3);margin-bottom:8px;text-transform:capitalize;">${q.s||''} · ${q.ch||''} · ${q.d||''}</div>
    <div style="font-size:15px;color:var(--text);line-height:1.6;margin-bottom:14px;font-weight:500;">${sanitizeInput(q.q||'')}</div>
    ${(q.o||[]).map((opt,i) => `
      <div style="display:flex;align-items:center;gap:10px;padding:11px 14px;border-radius:10px;margin-bottom:8px;border:1.5px solid ${i===q.a?'var(--success)':'var(--border)'};background:${i===q.a?'var(--successBg)':'var(--card)'};">
        <div style="width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;background:${i===q.a?'var(--success)':'var(--card2)'};color:${i===q.a?'#fff':'var(--text2)'};">${optLabels[i]}</div>
        <div style="font-size:14px;color:${i===q.a?'var(--success)':'var(--text)'};">${sanitizeInput(opt)}</div>
        ${i===q.a?'<svg class="btn-svg-icon" style="margin-left:auto;color:var(--success);"><use href="#icon-check"/></svg>':''}
      </div>`).join('')}
    <div style="background:var(--successBg);border:1px solid var(--successBdr);border-radius:10px;padding:12px;margin-top:4px;">
      <div style="font-size:11px;font-weight:800;color:var(--success);margin-bottom:4px;">SOLUTION</div>
      <div style="font-size:13px;color:var(--text);line-height:1.6;">${sanitizeInput(q.sol||'')}</div>
    </div>`;

  modal.style.display = 'flex';
  modal._currentQ = q;
}

function closeAdmPreview() {
  const modal = document.getElementById('adm-preview-modal');
  if (modal) modal.style.display = 'none';
}

function adminSendToPractice() {
  const modal = document.getElementById('adm-preview-modal');
  const q = modal?._currentQ;
  if (!q) return;
  closeAdmPreview();
  closeAdminPanel();
  // Queue this specific question for immediate practice
  quizPool = [q];
  qIdx = 0;
  startPractice(q.d || null);
}

function adminHandleDrop(event) {
  event.preventDefault();
  const zone = document.getElementById('adm-drop-zone');
  if (zone) zone.classList.remove('drag-over');
  const file = event.dataTransfer?.files?.[0];
  if (file) adminHandleFile(file);
}

function adminHandleFile(file) {
  if (!file) return;
  const resultEl = document.getElementById('adm-import-result');
  if (resultEl) resultEl.innerHTML = '<div style="color:var(--text3);">Reading file…</div>';

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      let questions = [];
      if (file.name.endsWith('.json')) {
        const parsed = JSON.parse(e.target.result);
        questions = Array.isArray(parsed) ? parsed : [];
      } else if (file.name.endsWith('.csv')) {
        questions = adminParseCSV(e.target.result);
      }

      let imported = 0, skipped = 0;
      const custom = getCustomQuestions();
      questions.forEach(q => {
        if (!q.q && !q.questionText) { skipped++; return; }
        // Normalize CSV format
        if (q.questionText) {
          q.q = q.questionText;
          q.s = q.subject?.toLowerCase() || 'physics';
          q.ch = q.chapter || '';
          q.d = q.difficulty?.toLowerCase() || 'medium';
          q.o = [q.optionA, q.optionB, q.optionC, q.optionD].filter(Boolean);
          q.a = ['A','B','C','D'].indexOf((q.correctAnswer||'A').toUpperCase());
          q.sol = q.explanation || '';
        }
        // Basic validation
        if (!q.q || q.q.length < 5 || !q.o || q.o.length < 2) { skipped++; return; }
        q.id = q.id || ('q_import_' + Date.now() + '_' + imported);
        q._addedAt = Date.now();
        q._addedBy = 'bulk_import';
        custom.push(q);
        imported++;
      });

      saveCustomQuestions(custom);
      injectCustomQuestionsToPool();
      adminRenderStats();
      adminRenderList();

      if (resultEl) {
        resultEl.innerHTML = `<div style="padding:10px;background:var(--successBg);border:1px solid var(--successBdr);border-radius:10px;font-size:13px;color:var(--success);font-weight:700;">✅ Imported ${imported} questions. ${skipped} skipped.</div>`;
      }

      // Push to Firebase
      const toSync = getCustomQuestions().slice(-imported);
      toSync.forEach(q => {
        safeAsync(() => _jfFbSet('jeeforge/questions/' + q.id, q), null, 'bulk-import-sync');
      });

    } catch(err) {
      if (resultEl) resultEl.innerHTML = `<div style="color:var(--danger);font-size:13px;">Error parsing file: ${sanitizeInput(err.message)}</div>`;
    }
  };
  reader.readAsText(file);
}

function adminParseCSV(text) {
  const lines = text.trim().split('\n');
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
  return lines.slice(1).map(line => {
    const values = line.split(',').map(v => v.trim().replace(/^"|"$/g, ''));
    const obj = {};
    headers.forEach((h, i) => { obj[h] = values[i] || ''; });
    return obj;
  });
}

function adminExportJSON() {
  const all = getAllQuestionsForAdmin();
  const json = JSON.stringify(all, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'jeeforge_questions_' + new Date().toISOString().slice(0,10) + '.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function adminForceSync() {
  const custom = getCustomQuestions();
  if (custom.length === 0) { showToast('No custom questions to sync.', 'info'); return; }
  showToast('Syncing ' + custom.length + ' questions to Firebase…', 'info');
  let done = 0;
  custom.forEach(q => {
    safeAsync(async () => {
      await _jfFbSet('jeeforge/questions/' + q.id, q);
      done++;
      if (done === custom.length) {
        _adminLastSync = Date.now();
        adminUpdateSyncStatus();
        showToast('Synced ' + done + ' questions to Firebase ✅', 'success');
      }
    }, null, 'force-sync');
  });
}

function adminUpdateSyncStatus() {
  const dot = document.getElementById('adm-sync-dot');
  const txt = document.getElementById('adm-sync-status');
  if (!dot || !txt) return;
  if (!_adminLastSync) {
    dot.className = 'admin-sync-dot admin-sync-red';
    txt.textContent = 'Never synced';
  } else {
    const minAgo = Math.floor((Date.now() - _adminLastSync) / 60000);
    if (minAgo < 5) {
      dot.className = 'admin-sync-dot admin-sync-green';
      txt.textContent = 'Synced ' + (minAgo < 1 ? 'just now' : minAgo + 'm ago');
    } else {
      dot.className = 'admin-sync-dot admin-sync-orange';
      txt.textContent = 'Synced ' + minAgo + 'm ago';
    }
  }
}

/* [v6] removed: adminFetchFirebase — see JEEForge v6 auth layer */

/* ═══════════════════════════════════════════════════
   QUESTION BANK INTEGRATION — Inject custom questions
   ═══════════════════════════════════════════════════ */
/* v7.6: admin-imported questions (files, cloud) are untrusted text. tex:1 sends them through jfRich/jfT, which escape
   everything outside $…$ and render math with KaTeX — so no HTML from an import can run, and "x < 2" still shows. */
function _jfPlainQ(q) {
  const own = (u) => typeof u === 'string' && /^\/(data|img)\/[\w./-]+$/.test(u) && !u.includes('..');
  const out = Object.assign({}, q, { tex: 1 });
  if (out.img && !own(out.img)) delete out.img;
  if (Array.isArray(out.fig)) out.fig = out.fig.filter(own); else delete out.fig;
  delete out.lists;
  return out;
}
function injectCustomQuestionsToPool() {
  const custom = getCustomQuestions();
  if (!custom.length) return;
  // Merge into global Q array if it exists (deduplicate by id)
  if (typeof Q !== 'undefined' && Array.isArray(Q)) {
    const existingIds = new Set(Q.map(q => String(q.id)));
    custom.forEach(q => {
      if (!existingIds.has(String(q.id))) {
        Q.push(_jfPlainQ(q));   // v7.6: imported / cloud questions are untrusted text — no HTML
        existingIds.add(String(q.id));
      }
    });
  }
}

/* ═══════════════════════════════════════════════════
   AI RESPONSE RENDERING — XSS-safe (no innerHTML with raw AI text)
   ═══════════════════════════════════════════════════ */
function renderAIResponseSafe(container, text) {
  /* v8.2.3: tidy, XSS-safe formatting of AI answers. The model writes a little Markdown (**bold**, "1." steps,
     "-" bullets, # headings, `code`) and LaTeX ($…$, $$…$$, \(…\), \[…\]). Everything is built with DOM nodes and
     textContent — never innerHTML with AI text — so stray stars and hashes no longer show and nothing can inject HTML. */
  container.innerHTML = '';
  container.classList.add('ai-md');
  if (!text) return;
  const el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
  const math = (tex, display) => {
    const span = el('span', display ? 'ai-math-block' : 'ai-math');
    try {
      if (typeof katex !== 'undefined') katex.render(tex, span, { throwOnError: false, displayMode: !!display });
      else span.textContent = tex;
    } catch (e) { span.textContent = tex; }
    return span;
  };
  const RE = /(`[^`\n]+`)|(\$\$[^$]+\$\$)|(\$[^$\n]+?\$)|(\*\*[^*\n]+?\*\*)|(__[^_\n]+?__)|(\*[^*\s\n][^*\n]*?\*)|(\b_[^_\s\n][^_\n]*?_\b)/g;
  const plain = (parent, str) => {
    // leftovers that are not formatting: lone ** / * pairs that did not match, trailing # marks
    const t = str.replace(/\*\*/g, '').replace(/(^|\s)\*(?=\s|$)/g, '$1');
    if (t) parent.appendChild(document.createTextNode(t));
  };
  function inline(parent, str) {
    let last = 0, m;
    RE.lastIndex = 0;
    const s = String(str);
    const parts = [];
    while ((m = RE.exec(s))) { parts.push([m.index, m[0], m]); if (m[0] === '') RE.lastIndex++; }
    parts.forEach(([i, tok, mm]) => {
      if (i < last) return;
      plain(parent, s.slice(last, i));
      if (mm[1]) { const c = el('code'); c.textContent = tok.slice(1, -1); parent.appendChild(c); }
      else if (mm[2]) parent.appendChild(math(tok.slice(2, -2), true));
      else if (mm[3]) parent.appendChild(math(tok.slice(1, -1), false));
      else if (mm[4] || mm[5]) { const b = el('strong'); inline(b, tok.slice(2, -2)); parent.appendChild(b); }
      else if (mm[6] || mm[7]) { const em = el('em'); inline(em, tok.slice(1, -1)); parent.appendChild(em); }
      last = i + tok.length;
    });
    plain(parent, s.slice(last));
  }

  let t = String(text).replace(/\r\n?/g, '\n')
    .replace(/\\\[([\s\S]+?)\\\]/g, (x, m) => '$$' + m.trim() + '$$')
    .replace(/\\\(([\s\S]+?)\\\)/g, (x, m) => '$' + m.trim() + '$');
  const lines = t.split('\n');
  let list = null, para = null;
  const close = () => { list = null; para = null; };
  // "Answer:", "Exam tip:", "Chapter:" lines get their own look
  const KIND = [
    [/^(?:\*\*|__)?\s*(?:final\s+)?answer\s*[:：]/i, 'ai-answer'],
    [/^(?:\*\*|__)?\s*(?:exam\s+)?tip\s*[:：]/i, 'ai-tip'],
    [/^(?:\*\*|__)?\s*chapter\s*[:：]/i, 'ai-chapter']
  ];
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i], line = raw.trim();
    if (!line) { close(); continue; }
    if (/^```/.test(line)) {                                   // code block
      close();
      const pre = el('pre', 'ai-code'), code = el('code'), buf = [];
      while (++i < lines.length && !/^```/.test(lines[i].trim())) buf.push(lines[i]);
      code.textContent = buf.join('\n'); pre.appendChild(code); container.appendChild(pre); continue;
    }
    if (/^\$\$/.test(line) && !/^\$\$[\s\S]+\$\$$/.test(line)) { // display math over several lines
      close();
      const buf = [line.replace(/^\$\$/, '')];
      while (++i < lines.length && !/\$\$\s*$/.test(lines[i])) buf.push(lines[i]);
      if (i < lines.length) buf.push(lines[i].replace(/\$\$\s*$/, ''));
      container.appendChild(math(buf.join('\n').trim(), true)); continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,}|={3,})$/.test(line)) { close(); continue; }    // horizontal rules: just spacing
    if (/^\|.*\|$/.test(line)) {                                // simple table
      close();
      const rows = [];
      for (; i < lines.length && /^\|.*\|$/.test(lines[i].trim()); i++) rows.push(lines[i].trim());
      i--;
      const wrap = el('div', 'ai-table'), table = el('table');
      rows.filter((r) => !/^\|[\s:|-]+\|$/.test(r)).forEach((r, ri) => {
        const tr = el('tr');
        r.slice(1, -1).split('|').forEach((c) => { const td = el(ri === 0 ? 'th' : 'td'); inline(td, c.trim()); tr.appendChild(td); });
        table.appendChild(tr);
      });
      wrap.appendChild(table); container.appendChild(wrap); continue;
    }
    let m = /^#{1,6}\s+(.+?)\s*#*$/.exec(line);
    if (m) { close(); const h = el('div', 'ai-h'); inline(h, m[1].replace(/^\*\*(.*)\*\*$/, '$1')); container.appendChild(h); continue; }
    m = /^(?:[-*•+])\s+(.+)$/.exec(line);
    if (m) {
      if (!list || list.tagName !== 'UL') { list = el('ul'); container.appendChild(list); para = null; }
      const li = el('li'); inline(li, m[1]); list.appendChild(li); continue;
    }
    m = /^(\d{1,3})[.)]\s+(.+)$/.exec(line);
    if (m) {
      if (!list || list.tagName !== 'OL') { list = el('ol'); list.start = parseInt(m[1], 10) || 1; container.appendChild(list); para = null; }
      const li = el('li'); inline(li, m[2]); list.appendChild(li); continue;
    }
    if (list && /^\s{2,}\S/.test(raw) && list.lastChild) {     // continuation of a list item
      list.lastChild.appendChild(document.createTextNode(' ')); inline(list.lastChild, line); continue;
    }
    const kind = (KIND.find((k) => k[0].test(line)) || [])[1];
    if (kind) { close(); const d = el('div', 'ai-box ' + kind); inline(d, line); container.appendChild(d); continue; }
    list = null;
    if (!para) { para = el('p'); container.appendChild(para); }
    else para.appendChild(el('br'));
    inline(para, line);
  }
}

window.addEventListener('error', function(e){
  var d=document.getElementById('fatal-error-banner');
  if(d){d.style.display='block';d.textContent='JS Error: '+e.message+' (line '+e.lineno+')';}
});

// ── Global error boundary ──────────────────────────────────────
window.addEventListener('error', e => {
  console.warn('[JEEForge] Caught error:', e.message, 'at', e.filename, e.lineno);
  // Never show raw errors to students
  return true; // Prevents default browser error handling
});

window.addEventListener('unhandledrejection', e => {
  console.warn('[JEEForge] Unhandled promise rejection:', e.reason);
  e.preventDefault();
});

// ── Safe async wrapper (use for all new async functions) ────────
async function safeAsync(fn, fallback = null, label = 'operation') {
  try {
    return await fn();
  } catch(e) {
    console.warn(`[JEEForge] ${label} failed:`, e.message || e);
    return fallback;
  }
}

// ═══════════════════════════════════════════════════════════════
// AUTHENTICATION — LOCAL + FIREBASE CLOUD SYNC
// Local data stays on device; new signups sync to Firebase so
// admin gets notified instantly.
// ═══════════════════════════════════════════════════════════════

/* [v6] removed: AUTH_KEY — see JEEForge v6 auth layer */   // stores array of {username, passwordHash, name, createdAt}
/* ═══════════════════════════════════════════════════════════════
   JEEForge v6 — AUTH, CLOUD & PLAN LAYER
   Replaces the v5 device-only auth (localStorage user list, client-side
   password hashes, fake "Google" login, username === 'admin' check,
   plan stored in localStorage, unauthenticated Firebase REST writes).

   Source of truth now:
     • Identity  → Firebase Authentication (email/password + real Google OAuth)
     • Admin     → custom claim `admin: true` on the ID token (set server-side)
     • Plan      → /users/{uid}/plan in Realtime DB, writable ONLY by backend
     • DB access → every REST call carries ?auth=<ID token>; rules enforce it
   localStorage keeps only a UI cache (name/uid) so the app can render offline.
   ═══════════════════════════════════════════════════════════════ */

const SESSION_KEY = 'jf_auth_session';           // UI cache only — NOT trusted
const USERNAME_EMAIL_DOMAIN = 'users.jeeforge.app'; // username logins map to <name>@this
const PLAN_ORDER = ['free', 'basic', 'pro', 'max'];
const USER_DATA_KEYS = ['jf_stats','jf_streak','jf_subStats','jf_diffStats','jf_weak','jf_incorrect','jf_profile',
  'jf_mistake_book','jf_mistake_flags','jf_srs_queue','jf_pyq_attempted','jf_mock_history','jf_rank_history','jf_sessions',
  'jf_activity','jf_chapter_time','jf_mistake_reasons','jf_study_plan','jf_upcoming_exams','jf_series_done','jf_daily_set','jf_paper_progress'];

let _jfFbReady = false;

/* Running inside the Google Play (TWA) app? The Android wrapper opens /?src=twa */
/* Play Store build (store mode, see jf-store.js). v7.6: kept in sessionStorage, not localStorage — the Android app (TWA)
   shares Chrome's storage with the website, so a localStorage flag also hid prices on the website after one app launch. */
/* v8.0: the Android app (android/project) gives its pages JFNativeBridge (only on https://jeeforge.netlify.app). In the app,
   free files come from inside the APK and plans are bought with Google Play Billing (jf-native.js). */
const JF_NATIVE_APP = !!(window.JFNativeBridge && typeof window.JFNativeBridge.postMessage === 'function');
const JF_IS_PLAY_BUILD = (function () {
  try {
    localStorage.removeItem('jf_play_build');   // pre-v7.6 flag
    const p = new URLSearchParams(location.search);
    if (JF_NATIVE_APP || p.get('src') === 'twa' || p.get('src') === 'play' || p.get('src') === 'app' || document.referrer.indexOf('android-app://') === 0) sessionStorage.setItem('jf_store_build', '1');
    return sessionStorage.getItem('jf_store_build') === '1';
  } catch (e) { return false; }
})();
const JF_IS_STANDALONE = JF_IS_PLAY_BUILD || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
let _jfUser = null;          // firebase.User
let _jfIsAdmin = false;      // from ID-token custom claim
let _jfPlan = { plan: 'free', planExpiresAt: 0 }; // from server only

(function initFirebase() {
  try {
    if (!window.firebase || !firebase.initializeApp) throw new Error('Firebase SDK not loaded');
    firebase.initializeApp({
      apiKey:      JF_CONFIG.firebaseApiKey,
      authDomain:  JF_CONFIG.firebaseAuthDomain,
      projectId:   JF_CONFIG.firebaseProjectId,
      databaseURL: JF_CONFIG.firebaseDbUrl
    });
    firebase.auth().setPersistence(firebase.auth.Auth.Persistence.LOCAL);
    _jfFbReady = true;
  } catch (e) {
    console.warn('[JEEForge] Firebase unavailable — running offline/read-only:', e.message);
  }
})();

/* ── ID token + authenticated REST helpers ─────────────────────── */
async function _jfIdToken(force) {
  if (!_jfFbReady || !firebase.auth().currentUser) throw new Error('Not signed in');
  return firebase.auth().currentUser.getIdToken(!!force);
}

function _jfSafePath(path) {
  // Firebase keys cannot contain . # $ [ ] — also blocks path traversal tricks
  return String(path).split('/').map(seg => {
    if (!seg || /[.#$\[\]]/.test(seg)) throw new Error('Bad DB path segment: ' + seg);
    return encodeURIComponent(seg);
  }).join('/');
}

async function _jfFbUrl(path) {
  const token = await _jfIdToken();
  return JF_CONFIG.firebaseDbUrl + '/' + _jfSafePath(path) + '.json?auth=' + encodeURIComponent(token);
}

async function _jfFbReq(method, path, data) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (data !== undefined) opts.body = JSON.stringify(data);
  const r = await fetch(await _jfFbUrl(path), opts);
  if (!r.ok) throw new Error('FB ' + method + ' ' + r.status);
  return r.json();
}
const _jfFbGet    = (path)       => _jfFbReq('GET', path);
const _jfFbSet    = (path, data) => _jfFbReq('PUT', path, data);
const _jfFbPatch  = (path, data) => _jfFbReq('PATCH', path, data);
const _jfFbPush   = (path, data) => _jfFbReq('POST', path, data);
const _jfFbDelete = (path)       => _jfFbReq('DELETE', path);

/* ── Backend helper (sends Firebase ID token) ──────────────────── */
function _jfBackendConfigured() {
  return /^https:\/\//.test(JF_CONFIG.backendUrl || '');
}
async function jfApi(path, body) {
  if (!_jfBackendConfigured()) throw new Error('Backend URL not configured');
  const token = await _jfIdToken();
  const r = await fetch(JF_CONFIG.backendUrl.replace(/\/$/, '') + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
    body: JSON.stringify(body || {})
  });
  let json = {};
  try { json = await r.json(); } catch (e) {}
  if (!r.ok) { const err = new Error(json.error || ('HTTP ' + r.status)); err.status = r.status; err.data = json; throw err; }
  return json;
}

/* ── Session (UI cache) ────────────────────────────────────────── */
function getSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch (e) { return null; }
}
function saveSession(uid, name, email) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ username: uid, uid, name, email: email || '', loggedAt: Date.now() }));
}
function clearSession() { localStorage.removeItem(SESSION_KEY); }
function getCurrentUser() {
  const s = getSession();
  return s ? { username: s.username, name: s.name } : null;
}

/* ── Admin: custom claim only ──────────────────────────────────── */
function checkAdminAccess() { return !!(_jfUser && _jfIsAdmin); }

/* ── Plan: server-authoritative ────────────────────────────────── */
function _jfEffectivePlan() {
  let p = (_jfPlan && _jfPlan.plan) || 'free';
  if (p === 'plus') p = 'basic'; // pre-migration records
  if (!PLAN_ORDER.includes(p)) return 'free';
  if (p !== 'free' && !(_jfPlan.planExpiresAt > Date.now())) return 'free';
  return p;
}
function getUserPlanV5() { return _jfEffectivePlan(); }
function getUserPlan()   { return _jfEffectivePlan(); }
function setUserPlan()   { /* no-op: plan changes only via backend after verified payment */ }

async function refreshPlanFromServer() {
  if (!_jfUser) return;
  try {
    const data = await _jfFbGet('users/' + _jfUser.uid + '/plan');
    _jfPlan = (data && typeof data === 'object') ? data : { plan: 'free', planExpiresAt: 0 };
    const ad = await _jfFbGet('users/' + _jfUser.uid + '/addons').catch(() => null);
    _jfAddons = (ad && typeof ad === 'object') ? ad : {};
  } catch (e) {
    console.warn('[JEEForge] plan fetch failed:', e.message);
  }
  // Cache for offline display only — never read back as authority
  LS.set('jf_plan_cache', _jfPlan);
  try {
    const left = (_jfPlan.planExpiresAt || 0) - Date.now();
    const today = new Date().toDateString();
    if (_jfPlan.plan && _jfPlan.plan !== 'free' && left > 0 && left < 3 * 86400000 && LS.get('jf_expiry_nudge') !== today && !JF_IS_PLAY_BUILD) {
      LS.set('jf_expiry_nudge', today);
      setTimeout(() => showToast('Your ' + jfPlanName(_jfPlan.plan) + ' plan ends in ' + Math.ceil(left / 86400000) + ' day(s). Renew to keep access.', 'warn'), 2500);
    }
  } catch (e) {}
  if (typeof updatePlanBadge === 'function') updatePlanBadge();
  // v7.6: premium packs follow the server plan — load them after an upgrade, drop cached copies after a downgrade.
  try {
    if (typeof jfAdvUnlocked === 'function' && jfAdvUnlocked()) { jfGateRefresh(true); jfLoadGatedPacks(); }
    else if (typeof jfPurgeGatedCache === 'function') jfPurgeGatedCache();
  } catch (e) {}
}

function checkPlanExpiry() {
  // Expiry is enforced in _jfEffectivePlan(); this just refreshes UI.
  if (typeof updatePlanBadge === 'function') updatePlanBadge();
}

async function activatePlan() {
  // Backend already wrote the plan; just pull it.
  await refreshPlanFromServer();
  if (typeof closeUpgradeSheet === 'function') closeUpgradeSheet();
}

function showRestorePurchase() {
  if (!_jfUser) { showToast('Sign in first to restore purchase.', 'warn'); return; }
  showToast('Checking your plan…', 'info');
  refreshPlanFromServer().then(() => {
    const p = _jfEffectivePlan();
    showToast(p !== 'free' ? 'Plan restored: ' + p.toUpperCase() : 'No active purchase found for this account.', p !== 'free' ? 'success' : 'warn');
  });
}

function selectPlan(pid) {
  if (pid === getUserPlan()) { closePlanSheet(); return; }
  if (pid === 'free') { closePlanSheet(); showToast('Your plan stays active until it expires.', 'info'); return; }
  closePlanSheet();
  initiateRazorpayPayment(pid);
}
function openPlanSheet() { showUpgradeSheet(null); }

/* ── Razorpay: price decided by server, plan written by server ── */
async function initiateRazorpayPayment(planId, term) {
  if (JF_IS_PLAY_BUILD) return;
  term = term || 'monthly';
  if (!_jfUser) { showToast('Sign in to upgrade.', 'warn'); return; }
  if (!_jfBackendConfigured()) { showToast('Payments are not configured yet.', 'danger'); return; }
  if (!(await jfEnsureDetails())) return;
  try { await jfLoadRazorpay(); } catch (e) { showToast('Payment gateway not loaded. Check internet connection.', 'danger'); return; }
  const name = jfPlanName(planId);
  showPaymentLoading(true);
  try {
    const order = await jfApi('/create-order', { planId, term });   // server decides the amount
    const rzp = new Razorpay({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      name: 'JEEForge',
      description: name + ' — ' + (JF_TERM_LABEL[term] || term) + (order.credit ? ' (' + jfRupees(order.credit) + ' credit applied)' : ''),
      order_id: order.orderId,
      prefill: { name: (getSession() || {}).name || '', email: _jfUser.email || '' },
      theme: { color: '#2055E5' },
      modal: { ondismiss() { showPaymentLoading(false); showToast('Payment cancelled. Your plan is unchanged.', 'warn'); } },
      async handler(response) {
        try {
          const v = await jfApi('/verify-payment', {
            razorpay_order_id:   response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature:  response.razorpay_signature
          });
          if (v.pending) {
            showToast('Payment received. Your plan will be active in a minute.', 'info');
            setTimeout(async () => { await activatePlan(); if (_jfEffectivePlan() !== 'free' && typeof jfShowPlanActive === 'function') jfShowPlanActive(); }, 20000);
          } else {
            await activatePlan();
            showPaymentSuccess({ name });
          }
        } catch (e) {
          showToast(e.status === 409 ? e.message : 'Verification pending. If money was deducted, your plan activates automatically within minutes. Payment ID: ' + response.razorpay_payment_id, 'danger');
        } finally {
          showPaymentLoading(false);
        }
      }
    });
    rzp.on('payment.failed', () => { showPaymentLoading(false); showToast('Payment failed. No money was charged.', 'danger'); });
    rzp.open();
  } catch (e) {
    showPaymentLoading(false);
    showToast(e.message || 'Could not start payment.', 'danger');
  }
}

/* ── Auth error mapping ────────────────────────────────────────── */
function _jfAuthMsg(e) {
  const c = (e && e.code) || '';
  const map = {
    'auth/email-already-in-use': 'Account already exists. Sign in instead.',
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/weak-password': 'Password must be at least 8 characters.',
    'auth/user-not-found': 'Incorrect email/username or password.',
    'auth/wrong-password': 'Incorrect email/username or password.',
    'auth/invalid-credential': 'Incorrect email/username or password.',
    'auth/invalid-login-credentials': 'Incorrect email/username or password.',
    'auth/too-many-requests': 'Too many attempts. Try again later or reset your password.',
    'auth/popup-closed-by-user': 'Google sign-in cancelled.',
    'auth/popup-blocked': 'Popup blocked — allow popups and try again.',
    'auth/network-request-failed': 'No internet connection.',
    'auth/unauthorized-domain': 'This website (' + location.hostname + ') is not allowed to sign in. Add it in Firebase Console → Authentication → Settings → Authorized domains.',
    'auth/operation-not-allowed': 'This sign-in method is turned off. Enable it in Firebase Console → Authentication → Sign-in method.',
    'auth/operation-not-supported-in-this-environment': 'Sign-in does not work from a downloaded file. Open the app from its website (https://…).',
    'auth/internal-error': 'Sign-in service error. Check the browser console for details.',
    'auth/missing-initial-state': 'Google sign-in could not finish in this browser view. Try again, or sign in with email.',
    'auth/redirect-cancelled-by-user': 'Google sign-in cancelled.'
  };
  console.warn('[JEEForge] auth error:', c, e && e.message);
  return map[c] || ('Authentication failed (' + (c || 'unknown') + '). Please try again.');
}
function _jfRequireFb() {
  if (location.protocol === 'file:') {
    showAuthError('Sign-in does not work from a downloaded file. Upload the app to your website and open it from there.');
    return false;
  }
  if (_jfFbReady) return true;
  showAuthError('Cannot reach sign-in service. Check your internet connection.');
  return false;
}
function _jfValidPassword(p) {
  return typeof p === 'string' && p.length >= 8 && /[A-Za-z]/.test(p) && /[0-9]/.test(p);
}
function _jfCleanName(s) { return String(s || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 60); }
function _jfUsernameToEmail(u) { return u + '@' + USERNAME_EMAIL_DOMAIN; }
function _jfLoginIdToEmail(raw) {
  raw = raw.trim().toLowerCase();
  return raw.includes('@') ? raw : _jfUsernameToEmail(raw.replace(/[^a-z0-9_]/g, ''));
}

/* ── Sign up / sign in (username, email, Google) ───────────────── */
async function _jfCreateAccount(email, password, name, method) {
  const cred = await firebase.auth().createUserWithEmailAndPassword(email, password);
  await cred.user.updateProfile({ displayName: name });
  if (method === 'email') { try { await cred.user.sendEmailVerification(); } catch (e) {} }
  return cred.user;
}

async function authSignUp() {
  if (!_jfRequireFb()) return;
  const name     = _jfCleanName(document.getElementById('su-name').value);
  const username = document.getElementById('su-username').value.trim().toLowerCase();
  const password = document.getElementById('su-password').value;
  const confirmP = document.getElementById('su-confirm').value;
  const isEmail  = username.includes('@');
  if (!name) return showAuthError('Please enter your name.', 'su-name');
  if (isEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(username)) return showAuthError('That email does not look right. Check it, e.g. name@gmail.com.', 'su-username');
  if (!isEmail && !/^[a-z0-9_]{3,20}$/.test(username)) return showAuthError('Username: 3–20 letters, numbers or _ (no spaces). Or enter your email.', 'su-username');
  if (!_jfValidPassword(password)) return showAuthError('Password: at least 8 characters, with a letter and a number.', 'su-password');
  if (password !== confirmP) return showAuthError('The two passwords are not the same.', 'su-confirm');
  _jfAuthBusy('su-btn', true);
  try {
    await _jfCreateAccount(isEmail ? username : _jfUsernameToEmail(username), password, name, isEmail ? 'email' : 'username');
    showAuthSuccess(isEmail ? 'Account created! We sent you a link to verify your email.' : 'Account created! Welcome, ' + name + '!');
    // onAuthStateChanged → _jfOnSignedIn handles the rest
  } catch (e) {
    showAuthError(e.code === 'auth/email-already-in-use' ? (isEmail ? 'An account with this email already exists. Sign in instead.' : 'That username is taken. Try another one.') : _jfAuthMsg(e), e.code === 'auth/email-already-in-use' ? 'su-username' : null);
  } finally { _jfAuthBusy('su-btn', false); }
}

async function authSignIn() {
  if (!_jfRequireFb()) return;
  const raw      = document.getElementById('si-username').value;
  const password = document.getElementById('si-password').value;
  if (!raw.trim()) return showAuthError('Enter your email or username.', 'si-username');
  if (!password)   return showAuthError('Enter your password.', 'si-password');
  _jfAuthBusy('si-btn', true);
  try {
    await firebase.auth().signInWithEmailAndPassword(_jfLoginIdToEmail(raw), password);
    showAuthSuccess('Welcome back! 🎉');
  } catch (e) {
    const wrong = /user-not-found|wrong-password|invalid-credential|invalid-login-credentials/.test(e.code || '');
    showAuthError(wrong ? 'Wrong email/username or password. Check them and try again — or tap "Forgot password?".' : _jfAuthMsg(e), wrong ? 'si-password' : null);
  } finally { _jfAuthBusy('si-btn', false); }
}

async function _jfGoogle() {
  if (!_jfRequireFb()) return;
  jfAuthGoogleState('opening');
  try {
    const provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    if (JF_IS_STANDALONE) {
      // Popups don't return to an installed app / TWA — use full-page redirect.
      await firebase.auth().signInWithRedirect(provider);
      return;
    }
    await firebase.auth().signInWithPopup(provider);
    jfAuthGoogleState('working');
  } catch (e) {
    if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') {
      try { await firebase.auth().signInWithRedirect(new firebase.auth.GoogleAuthProvider()); return; } catch (e2) {}
    }
    if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') return jfAuthGoogleCancelled();
    showAuthError(_jfAuthMsg(e));
  }
}
function authGoogleSignUp() { _jfGoogle(); }
function authGoogleSignIn() { _jfGoogle(); }
function submitGoogleAuth() { _jfGoogle(); }

async function submitEmailAuth() {
  if (!document.getElementById('e-email')) return jfAuthPage(emailAuthMode === 'signin' ? 'signin' : 'signup');
  if (!_jfRequireFb()) return;
  const isSignup = emailAuthMode === 'signup';
  const name     = isSignup ? _jfCleanName(document.getElementById('e-name').value) : '';
  const email    = document.getElementById('e-email').value.trim().toLowerCase();
  const password = document.getElementById('e-password').value;
  if (isSignup && !name) return showAuthError('Please enter your name.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showAuthError('Please enter a valid email address.');
  try {
    if (isSignup) {
      if (!_jfValidPassword(password)) return showAuthError('Password: min 8 characters, include a letter and a number.');
      await _jfCreateAccount(email, password, name, 'email');
      showAuthSuccess('Account created! Check your inbox to verify your email.');
    } else {
      if (!password) return showAuthError('Please enter your password.');
      await firebase.auth().signInWithEmailAndPassword(email, password);
      showAuthSuccess('Welcome back!');
    }
    closeEmailPanel();
  } catch (e) { showAuthError(_jfAuthMsg(e)); }
}

function authForgotPassword() {
  const raw = ((document.getElementById('si-username') || {}).value || '').trim();
  jfAuthPage('forgot');
  const f = document.getElementById('fp-email'); if (f && raw.includes('@') && !f.value) f.value = raw;
}
async function jfSendReset() {
  if (!_jfRequireFb()) return;
  const email = ((document.getElementById('fp-email') || {}).value || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showAuthError('Enter the email of your account, e.g. name@gmail.com.', 'fp-email');
  _jfAuthBusy('fp-btn', true);
  try {
    await firebase.auth().sendPasswordResetEmail(email);
  } catch (e) { if (e && e.code === 'auth/network-request-failed') { _jfAuthBusy('fp-btn', false); return showAuthError(_jfAuthMsg(e)); } /* never reveal whether an account exists */ }
  _jfAuthBusy('fp-btn', false);
  showAuthSuccess('If an account uses ' + email + ', a reset link is on its way. Check your inbox (and spam), then sign in with the new password.');
}

/* ── Cloud profile record (owner-writable, never includes plan) ─ */
async function _jfUpsertCloudProfile(user, isNew) {
  const now = Date.now();
  const profileRec = {
    name: (user.displayName || '').slice(0, 60),
    email: user.email || '',
    method: (user.providerData[0] && user.providerData[0].providerId) || 'password',
    lastLoginAt: now
  };
  if (isNew) profileRec.createdAt = now;
  await _jfFbPatch('users/' + user.uid + '/profile', profileRec);
  if (isNew) {
    await _jfFbSet('new_users/' + user.uid, { name: profileRec.name, method: profileRec.method, createdAt: now });
  }
}
async function notifyAdminNewUser() { /* handled by _jfUpsertCloudProfile */ }

/* ── Local per-user data isolation ─────────────────────────────── */
function _jfLoadLocalUserData(uid) {
  // Wipe the shared working keys first so user B never sees user A's stats
  USER_DATA_KEYS.forEach(k => localStorage.removeItem(k));
  USER_DATA_KEYS.forEach(k => {
    const v = localStorage.getItem(k + '_' + uid);
    if (v) localStorage.setItem(k, v);
  });
  stats      = LS.get('jf_stats',  {correct:0,total:0,streak:0});
  streakData = LS.get('jf_streak', {count:0,lastDate:'',activeDays:[],xp:0});
  subStats   = LS.get('jf_subStats', {});
  diffStats  = LS.get('jf_diffStats', {});
  weakChapSel = LS.get('jf_weak', {});
}

function _jfEnterApp(uid, name) {
  window._currentUsername = uid;
  _jfLoadLocalUserData(uid);
  const existingProfile = JSON.parse(localStorage.getItem('jf_profile_' + uid) || 'null');
  const as = document.getElementById('auth-screen'); if (as) { as.style.display = 'none'; as.classList.remove('active'); }
  if (existingProfile && existingProfile.name) {
    profile = existingProfile;
    showMainApp();
  } else {
    startOnboardingWithName(name || 'Student', uid);
  }
}
function afterAuthSuccess(name, uid) { _jfEnterApp(uid, name); }

let _jfBooted = false;
async function _jfOnSignedIn(user) {
  _jfUser = user;
  const isNew = user.metadata && user.metadata.creationTime === user.metadata.lastSignInTime;
  const name = user.displayName || (user.email || '').split('@')[0] || 'Student';
  saveSession(user.uid, name, user.email);
  try {
    const tok = await user.getIdTokenResult();
    _jfIsAdmin = tok.claims.admin === true;
    window._jfIsPartner = tok.claims.role === 'partner';
  } catch (e) { _jfIsAdmin = false; window._jfIsPartner = false; }
  safeAsync(() => _jfUpsertCloudProfile(user, isNew), null, 'cloud-profile');
  await loadPlanConfig();
  await refreshPlanFromServer();
  await jfCheckConsent();
  if (_jfConsent.allowed || !_jfConsent.checked) await jfPullProgress();
  await jfSyncExamLock(user.uid);
  jfStartSync();
}

/* ── v7.6 Exam lock, enforced by the server ──────────────────────
   users/{uid}/exam = { exam, changes, setAt }. DB rules: create once; one rewrite, only from changes 0 → 1.
   The server record always wins over the local profile. Content gating (3B) reads the same record. */
const JF_EXAMS = ['JEE_MAIN', 'JEE_ADV', 'NEET'];
let _jfServerExam = null;   // null = not loaded (offline), false = no record yet, object = record
function _jfExamRecOk(r) { return !!r && typeof r === 'object' && JF_EXAMS.includes(r.exam) && (r.changes === 0 || r.changes === 1); }
async function jfFetchServerExam() {
  if (!_jfUser) return null;
  try { const r = await _jfFbGet('users/' + _jfUser.uid + '/exam'); _jfServerExam = _jfExamRecOk(r) ? r : false; }
  catch (e) { return null; }
  return _jfServerExam;
}
async function jfWriteServerExam(exam, changes) {
  if (!_jfUser) throw new Error('Not signed in');
  await _jfFbSet('users/' + _jfUser.uid + '/exam', { exam: exam, changes: changes, setAt: { '.sv': 'timestamp' } });
  _jfServerExam = { exam: exam, changes: changes, setAt: Date.now() };
}
function _jfApplyExamRec(p, rec) {
  if (!p || !rec) return p;
  p.exam = rec.exam; p.examChanges = rec.changes; if (!p.examSetAt) p.examSetAt = rec.setAt || Date.now();
  return p;
}
async function jfSyncExamLock(uid) {
  const rec = await jfFetchServerExam();
  if (rec === null) return;   // offline: keep the local copy; the server still gates premium content
  const key = 'jf_profile_' + uid;
  let p = null; try { p = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) {}
  if (rec) { if (p) localStorage.setItem(key, JSON.stringify(_jfApplyExamRec(p, rec))); return; }
  // No record yet: accounts made before v7.6 lock to their current exam (and keep a used correction used).
  if (p && JF_EXAMS.includes(p.exam)) {
    try { await jfWriteServerExam(p.exam, Math.min(1, p.examChanges || 0)); }
    catch (e) { const r2 = await jfFetchServerExam(); if (r2) localStorage.setItem(key, JSON.stringify(_jfApplyExamRec(p, r2))); }
  }
}
/* Called when onboarding picks the exam. If another device already locked it, the server's exam is used. */
async function jfLockExamAtSignup() {
  if (!_jfUser || typeof profile === 'undefined' || !JF_EXAMS.includes(profile.exam)) return;
  if (_jfServerExam) { _jfApplyExamRec(profile, _jfServerExam); return; }
  try { await jfWriteServerExam(profile.exam, 0); }
  catch (e) { const r = await jfFetchServerExam(); if (r) _jfApplyExamRec(profile, r); }
}



/* ── Age gate + parental consent (DPDP Act 2023) ─────────────────
   Studying is never blocked. Cloud sync and the AI doubt solver need:
   adults → date of birth on file; under 18 → a parent's consent via a link. */
let _jfConsent = { allowed: false, dobSet: false, minor: false, consent: 'none', checked: false };
async function jfCheckConsent() {
  if (!_jfBackendConfigured() || !_jfUser) return _jfConsent;
  try {
    const t = await _jfIdToken();
    const r = await fetch(JF_CONFIG.backendUrl.replace(/\/$/, '') + '/consent/status', { headers: { Authorization: 'Bearer ' + t } });
    if (r.ok) _jfConsent = Object.assign(await r.json(), { checked: true });
  } catch (e) {}
  // v7.8: no popup at sign-in. Date of birth is asked only when needed: an AI doubt (451), a payment
  // (jfEnsureDetails) or turning on cloud backup (Profile → jf-backup-row, jf-start.js).
  if (typeof jfRenderBackupRow === 'function') { try { jfRenderBackupRow(); } catch (e) {} }
  return _jfConsent;
}
function _jfSheet(id, inner) {
  let el = document.getElementById(id);
  if (el) el.remove();
  el = document.createElement('div');
  el.id = id;
  el.setAttribute('role', 'dialog');
  el.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:9999;display:flex;align-items:flex-end;justify-content:center;';
  el.innerHTML = '<div style="background:var(--card,#fff);width:100%;max-width:480px;border-radius:20px 20px 0 0;padding:22px 18px 26px;">' + inner + '</div>';
  document.body.appendChild(el);
  return el;
}
let _jfDobDone = null;   // v7.8: called once with true (saved) or false (Later)
function _jfDobFinish(ok) { const f = _jfDobDone; _jfDobDone = null; const el = document.getElementById('jf-dob-sheet'); if (el) el.remove(); if (f) f(ok); }
function jfShowDobSheet(onDone) {
  if (_jfDobDone && _jfDobDone !== onDone) { const f = _jfDobDone; _jfDobDone = null; f(false); }
  _jfDobDone = typeof onDone === 'function' ? onDone : null;
  const max = new Date(Date.now() - 10 * 365.25 * 86400000).toISOString().slice(0, 10);
  _jfSheet('jf-dob-sheet', `
    <div style="font-size:17px;font-weight:800;color:var(--text);margin-bottom:6px;">Your date of birth</div>
    <div style="font-size:13px;color:var(--text3);line-height:1.6;margin-bottom:14px;">Asked once, for cloud backup, the AI doubt solver and payments. If you are under 18, a parent will be asked to approve cloud backup and the AI doubt solver. You can keep practising either way.</div>
    <input type="date" id="jf-dob" max="${max}" aria-label="Date of birth" style="width:100%;padding:12px;border:1.5px solid var(--border);border-radius:10px;font-size:15px;background:var(--card2);color:var(--text);"/>
    <div id="jf-dob-err" style="color:var(--danger);font-size:12px;margin-top:6px;"></div>
    <button data-onclick="jfSubmitDob()" style="width:100%;margin-top:12px;padding:13px;border:none;border-radius:12px;background:var(--accent);color:#fff;font-weight:800;font-size:15px;cursor:pointer;">Continue</button>
    <button data-onclick="_jfDobFinish(false)" style="width:100%;margin-top:8px;padding:10px;border:none;background:none;color:var(--text3);font-weight:700;cursor:pointer;">Later</button>`);
}
async function jfSubmitDob() {
  const v = (document.getElementById('jf-dob') || {}).value;
  const err = document.getElementById('jf-dob-err');
  if (!v) { err.textContent = 'Pick your date of birth.'; return; }
  try {
    const r = await jfApi('/profile/dob', { dob: v });
    const forPayment = !!_jfDobDone;   // a payment waits for this sheet; it does not need a parent's approval
    await jfCheckConsent();
    if (_jfConsent.allowed) _jfSyncDirty = true;
    if (!r.minor) showToast('Thanks! Cloud backup and AI are on.', 'success');
    _jfDobFinish(true);
    // Under 18: the parent's approval is the next step for cloud backup and AI doubts (not for a payment).
    if (r.minor && !forPayment && _jfConsent.consent !== 'granted') jfShowParentConsentSheet();
  } catch (e) { err.textContent = e.message || 'Could not save. Try again.'; }
}
function jfShowParentConsentSheet() {
  _jfSheet('jf-consent-sheet', `
    <div style="font-size:17px;font-weight:800;color:var(--text);margin-bottom:6px;">Ask a parent to approve</div>
    <div style="font-size:13px;color:var(--text3);line-height:1.6;margin-bottom:14px;">Because you are under 18, Indian law (DPDP Act) needs a parent's OK before we back up your progress to the cloud or use the AI doubt solver. Practice works without it.</div>
    <input id="jf-parent-contact" type="email" inputmode="email" autocomplete="off" placeholder="Parent's email address" aria-label="Parent's email address" style="width:100%;padding:12px;border:1.5px solid var(--border);border-radius:10px;font-size:15px;background:var(--card2);color:var(--text);"/>
    <div id="jf-consent-err" style="color:var(--danger);font-size:12px;margin-top:6px;"></div>
    <button data-onclick="jfSendConsentLink()" style="width:100%;margin-top:12px;padding:13px;border:none;border-radius:12px;background:var(--accent);color:#fff;font-weight:800;font-size:15px;cursor:pointer;">Email my parent</button>
    <button data-onclick="document.getElementById('jf-consent-sheet').remove()" style="width:100%;margin-top:8px;padding:10px;border:none;background:none;color:var(--text3);font-weight:700;cursor:pointer;">Later</button>`);
}
async function jfSendConsentLink() {
  const c = (document.getElementById('jf-parent-contact') || {}).value || '';
  const err = document.getElementById('jf-consent-err');
  try {
    const r = await jfApi('/consent/request', { parentContact: c });
    if (r.sent) {   // v8.2.3: we emailed the parent; the link never passes through the student
      document.getElementById('jf-consent-sheet').remove();
      showToast('Approval email sent to your parent. Ask them to check their inbox (and spam).', 'success');
      return;
    }
    const text = 'Hi! I am using JEEForge for JEE/NEET practice. Please approve my account here (takes 1 minute): ' + r.link;
    document.getElementById('jf-consent-sheet').remove();
    if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) {} }
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
  } catch (e) { err.textContent = e.message || 'Could not create the link.'; }
}

/* ── Cloud progress sync (Phase 5) ─────────────────────────────
   users/{uid}/progress = { v, updatedAt, data: { <key>: "<json>" } }
   Merge on login: numbers → max, arrays → union (by id), objects → deep merge, other → local wins. */
let _jfSyncDirty = false, _jfSyncTimer = null, _jfSyncPatched = false;
function _jfMergeVal(a, b) {
  if (a == null) return b;
  if (b == null) return a;
  if (typeof a === 'number' && typeof b === 'number') return Math.max(a, b);
  if (Array.isArray(a) && Array.isArray(b)) {
    const m = new Map();
    const key = (x) => (x && typeof x === 'object' ? (x.id != null ? 'id:' + x.id : JSON.stringify(x)) : 'v:' + String(x));
    b.forEach((x) => m.set(key(x), x));
    a.forEach((x) => m.set(key(x), x));                 // local copy wins on conflict
    return Array.from(m.values()).slice(-3000);
  }
  if (typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    const o = Object.assign({}, b);
    Object.keys(a).forEach((k) => { o[k] = _jfMergeVal(a[k], b[k]); });
    return o;
  }
  return a;
}
async function jfPullProgress() {
  if (!_jfUser) return;
  const uid = _jfUser.uid;
  let cloud = null;
  try { cloud = await Promise.race([_jfFbGet('users/' + uid + '/progress'), new Promise((r) => setTimeout(() => r(null), 5000))]); } catch (e) { return; }
  const data = (cloud && cloud.data) || {};
  // v8.1 fast start: the app may already be open; keep what was done since then (flush, merge, reload, all in one go).
  if (_jfBooted) { try { saveUserData(uid); } catch (e) {} }
  USER_DATA_KEYS.forEach((k) => {
    if (!data[k]) return;
    let remote; try { remote = JSON.parse(data[k]); } catch (e) { return; }
    let local = null; try { local = JSON.parse(localStorage.getItem(k + '_' + uid) || 'null'); } catch (e) {}
    const merged = _jfMergeVal(local, remote);
    try { localStorage.setItem(k + '_' + uid, JSON.stringify(merged)); } catch (e) {}
  });
  if (_jfBooted) { try { _jfLoadLocalUserData(uid); } catch (e) {} }
}
async function jfPushProgress(useBeacon) {
  if (!_jfUser || !_jfSyncDirty) return;
  if (_jfConsent.checked && !_jfConsent.allowed) return;   // minors: no cloud copy until a parent approves
  const uid = _jfUser.uid;
  saveUserData(uid);
  const data = {};
  USER_DATA_KEYS.forEach((k) => {
    const v = localStorage.getItem(k + '_' + uid);
    if (v && v.length < 250000) data[k] = v;
  });
  const body = { v: 1, updatedAt: Date.now(), data };
  _jfSyncDirty = false;
  try {
    if (useBeacon) {
      fetch(await _jfFbUrl('users/' + uid + '/progress'), { method: 'PUT', body: JSON.stringify(body), keepalive: true, headers: { 'Content-Type': 'application/json' } });
    } else {
      await _jfFbSet('users/' + uid + '/progress', body);
    }
  } catch (e) { _jfSyncDirty = true; }
}
function jfStartSync() {
  if (!_jfSyncPatched && typeof LS !== 'undefined' && typeof LS.set === 'function') {
    const orig = LS.set.bind(LS);
    LS.set = function (k, v) { const r = orig(k, v); if (USER_DATA_KEYS.indexOf(k) !== -1) _jfSyncDirty = true; return r; };
    _jfSyncPatched = true;
  }
  clearInterval(_jfSyncTimer);
  _jfSyncTimer = setInterval(() => jfPushProgress(false), 30000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') jfPushProgress(true); });
  window.addEventListener('pagehide', () => jfPushProgress(true));
}

/* Razorpay checkout.js is loaded only when someone actually pays. */
let _jfRzpPromise = null;
function jfLoadRazorpay() {
  if (typeof Razorpay !== 'undefined') return Promise.resolve();
  if (_jfRzpPromise) return _jfRzpPromise;
  _jfRzpPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(); s.onerror = () => { _jfRzpPromise = null; reject(new Error('load failed')); };
    document.head.appendChild(s);
  });
  return _jfRzpPromise;
}

/* Lightweight error reporting: no personal data, max 5 reports per page load.
   v7.6: messages are scrubbed of tokens, emails, phone numbers and query strings before they leave the device. */
function jfScrubLog(v) {
  return String(v == null ? '' : v)
    .replace(/eyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]*/g, '[token]')
    .replace(/([?&](auth|token|key|code|t|access_token|id_token)=)[^&\s#]+/gi, '$1[x]')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]')
    .replace(/\+?\d[\d\s-]{8,}\d/g, '[number]')
    .replace(/\b[A-Za-z0-9_-]{32,}\b/g, '[id]');
}
(function () {
  let sent = 0;
  function report(msg, src, line) {
    if (sent >= 5 || !_jfBackendConfigured()) return;
    sent++;
    try {
      fetch(JF_CONFIG.backendUrl.replace(/\/$/, '') + '/log', {
        method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ msg: jfScrubLog(msg).slice(0, 300), src: String(src || '').replace(/[?#].*$/, '').slice(0, 120), line: line || 0, v: JF_CONFIG.appVersion, ua: navigator.userAgent.slice(0, 60) })
      }).catch(() => {});
    } catch (e) {}
  }
  window.addEventListener('error', (e) => report(e.message, e.filename, e.lineno));
  window.addEventListener('unhandledrejection', (e) => report('unhandled: ' + ((e.reason && e.reason.message) || e.reason), '', 0));
})();

/* ── Boot ──────────────────────────────────────────────────────── */
function checkAuthAndBoot() {
  if (!_jfFbReady) {
    // Offline + SDK not cached: allow local practice with cached identity, no cloud features.
    const s = getSession();
    if (s && s.username) { _jfEnterApp(s.username, s.name); } else { showAuthScreen(); }
    return;
  }
  // v7.7: show redirect sign-in errors instead of silently landing back on the sign-up page.
  firebase.auth().getRedirectResult().catch((e) => { if (e && e.code && e.code !== 'auth/no-auth-event') { console.warn('[auth] redirect', e.code); try { showAuthError(_jfAuthMsg(e)); } catch (x) {} } });
  firebase.auth().onAuthStateChanged(async (user) => {
    if (user) {
      // v8.1 fast start: a returning student on this phone opens at once with what the phone already has (profile,
      // progress, the last known plan for display); plan, consent, cloud progress and exam lock load right after and
      // the screen refreshes. The server still checks the plan for anything paid. Before: 5 network waits first.
      const ses = getSession();
      if (!_jfBooted && ses && ses.uid === user.uid && localStorage.getItem('jf_profile_' + user.uid)) {
        _jfUser = user; _jfBooted = true;
        const pc = LS.get('jf_plan_cache', null); if (pc && typeof pc === 'object' && pc.plan) _jfPlan = pc;
        _jfEnterApp(user.uid, user.displayName);
        window._jfFastStart = true;
        try { await _jfOnSignedIn(user); } catch (e) { console.warn('[boot] background sign-in steps', e && e.message); }
        try { if (typeof renderProfile === 'function' && navTab === 'profile') renderProfile(); switchTab(navTab || 'home'); } catch (e) {}
        return;
      }
      await _jfOnSignedIn(user);
      if (!_jfBooted) { _jfBooted = true; _jfEnterApp(user.uid, user.displayName); }
    } else {
      _jfUser = null; _jfIsAdmin = false; _jfPlan = { plan: 'free', planExpiresAt: 0 };
      clearSession();
      if (_jfBooted) { location.reload(); return; }
      showAuthScreen();
    }
  });
}


async function doDeleteAccount() {
  if (!_jfUser) { showToast('Sign in first.', 'warn'); return; }
  if (!confirm('Permanently delete your JEEForge account and cloud data? This cannot be undone.')) return;
  if (prompt('Type DELETE to confirm') !== 'DELETE') { showToast('Account not deleted.', 'info'); return; }
  const uid = _jfUser.uid;
  try {
    if (_jfBackendConfigured()) {
      await jfApi('/delete-account', {});          // server wipes all cloud data + auth user
      try { await firebase.auth().signOut(); } catch (e) {}
    } else {
      try { await _jfFbDelete('users/' + uid + '/profile'); } catch (e) {}
      await _jfUser.delete();
    }
  } catch (e) {
    if (e.code === 'auth/requires-recent-login') {
      showToast('For safety, sign in again and then delete your account.', 'warn');
      try { await firebase.auth().signOut(); } catch (e2) {}
      return;
    }
    showToast('Could not delete account: ' + _jfAuthMsg(e), 'danger');
    return;
  }
  Object.keys(localStorage).filter(k => k.endsWith('_' + uid)).forEach(k => localStorage.removeItem(k));
  USER_DATA_KEYS.forEach(k => localStorage.removeItem(k));
  clearSession();
  alert('Your account has been deleted.');
  location.reload();
}

async function doSignOut() {
  if (!confirm('Sign out of JEEForge?')) return;
  _jfSyncDirty = true; try { await jfPushProgress(false); } catch (e) {}
  try { const s = getSession(); if (s && s.username) saveUserData(s.username); } catch (e) {}
  USER_DATA_KEYS.forEach(k => localStorage.removeItem(k));
  clearSession();
  try { if (_jfFbReady) await firebase.auth().signOut(); } catch (e) {}
  location.reload();
}

/* ── Admin question sync (admin claim enforced by DB rules too) ── */
function adminDeleteQ(id) {
  if (!checkAdminAccess()) return showToast('Admin access required.', 'danger');
  if (!confirm('Delete this question? This cannot be undone.')) return;
  const custom = getCustomQuestions().filter(q => String(q.id) !== String(id));
  saveCustomQuestions(custom);
  safeAsync(() => _jfFbDelete('jeeforge/questions/' + id), null, 'admin-delete-q');
  injectCustomQuestionsToPool();
  adminRenderStats();
  adminRenderList();
  showToast('Question deleted.', 'success');
}

async function adminFetchFirebase() {
  if (!checkAdminAccess()) return;
  try {
    const data = await _jfFbGet('jeeforge/questions');
    if (!data) return;
    const custom = getCustomQuestions();
    const ids = new Set(custom.map(q => String(q.id)));
    let n = 0;
    Object.values(data).forEach(q => {
      if (q && !ids.has(String(q.id))) { custom.push({ ...q, _addedAt: q._addedAt || Date.now(), _fromFirebase: true }); n++; }
    });
    if (n > 0) {
      saveCustomQuestions(custom);
      injectCustomQuestionsToPool();
      adminRenderStats();
      adminRenderList();
      showToast('Fetched ' + n + ' questions from Firebase.', 'info');
    }
    _adminLastSync = Date.now();
    adminUpdateSyncStatus();
  } catch (e) {
    console.warn('[JEEForge] Admin Firebase fetch failed:', e.message);
  }
}

/* ── AI doubt solver: backend proxy (keys stay server-side) ───── */


async function sendDoubt() {
  const input = document.getElementById('doubt-input');
  const question = (input ? input.value : '').trim().slice(0, 2000);
  if (!question) return;
  if (!ConnectivityManager.isOnline()) { showToast('📡 No internet connection', 'warn'); return; }
  // Daily AI quota is enforced by the server (/ai/chat returns 429).
  if (input) input.value = '';
  _appendDoubtMsg(question, 'user');
  _doubtHistory.push({ role: 'user', content: question });
  if (_doubtHistory.length > 6) _doubtHistory = _doubtHistory.slice(-6);
  const typingId = 'typing-' + Date.now();
  _appendTypingIndicator(typingId);
  try {
    if (!_jfBackendConfigured() || !_jfUser) throw Object.assign(new Error('offline'), { status: 503 });
    const r = await jfApi('/ai/chat', { messages: _doubtHistory });
    const answer = (r.answer || '').trim() || 'Sorry, I could not generate a response.';
    _removeTypingIndicator(typingId);
    _appendDoubtMsg(answer, 'ai');
    _doubtHistory.push({ role: 'assistant', content: answer });
    if (_doubtHistory.length > 6) _doubtHistory = _doubtHistory.slice(-6);
    try {
      const hist = LS.get('jf_doubts_hist', []);
      hist.push({ q: question, a: answer, date: new Date().toDateString() });
      if (hist.length > 20) hist.splice(0, hist.length - 20);
      LS.set('jf_doubts_hist', hist);
    } catch (e) {}
  } catch (e) {
    _removeTypingIndicator(typingId);
    let t = '⚠️ Could not reach AI. Check your internet and try again.';
    if (e.status === 429) {
      // v8.2.3: two kinds of 429 — the per-minute burst limit (any plan) and the daily limit (Free / Plus; Pro is unlimited).
      if ((e.data && e.data.code === 'rate_limited') || /at once|minute/i.test(e.message || '')) t = 'Too many doubts at once. Wait a minute, then ask again.';
      else { t = 'You have used today\'s AI doubts. They reset at midnight. Pro has unlimited AI doubts.'; if (!isPlanAtLeast('pro')) showUpgradeSheet(); }
    }
    if (e.status === 503) t = 'The doubt solver is not available right now. Please try again later.';
    if (e.status === 451) { t = e.message; setTimeout(() => (_jfConsent.dobSet ? jfShowParentConsentSheet() : jfShowDobSheet()), 400); }
    _appendDoubtMsg(t, 'ai');
  }
}

/* [v6] removed: SESSION_KEY — see JEEForge v6 auth layer */ // stores {username, name, loggedAt}

// ── Firebase Config (from JF_CONFIG) ──────────────────
/* [v6] removed: JF_DB_URL — see JEEForge v6 auth layer */
/* [v6] removed: JF_API_KEY — see JEEForge v6 auth layer */

/* [v6] removed: _jfFbSet — see JEEForge v6 auth layer */

/* [v6] removed: _jfFbPush — see JEEForge v6 auth layer */

// ── Notify admin when a new user registers ───────────────────
/* [v6] removed: notifyAdminNewUser — see JEEForge v6 auth layer */

// Simple hash function (not cryptographic, but good enough for local-only app)
/* [v6] removed: simpleHash — see JEEForge v6 auth layer */

function authSwitchTab(tab) { jfAuthPage(tab === 'signup' ? 'signup' : 'signin'); }

/* v8.1 sign-in pages: welcome · google · signin · signup · forgot. Only one shows at a time. */
const _JF_AUTH_TITLES = { signin: 'Sign in', signup: 'Create your free account', forgot: 'Reset your password' };
/* v8.2.3: show / hide the typed password (sign in + create account). */
function jfTogglePw(btn) {
  const inp = btn && btn.parentNode && btn.parentNode.querySelector('input');
  if (!inp) return;
  const show = inp.type === 'password';
  inp.type = show ? 'text' : 'password';
  btn.setAttribute('aria-pressed', String(show));
  btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  btn.classList.toggle('on', show);
  try { inp.focus({ preventScroll: true }); const n = inp.value.length; inp.setSelectionRange(n, n); } catch (e) {}
}
function _jfHidePasswords() {
  document.querySelectorAll('#auth-screen .auth-pw-wrap').forEach((w) => {
    const i = w.querySelector('input'), b = w.querySelector('.auth-pw-eye');
    if (i) i.type = 'password';
    if (b) { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', 'Show password'); }
  });
}
function jfAuthPage(name) {
  _jfHidePasswords();
  const $ = (id) => document.getElementById(id);
  const inMore = name === 'signin' || name === 'signup' || name === 'forgot';
  const show = (el, on) => { if (el) el.style.display = on ? 'block' : 'none'; };
  show($('auth-p-welcome'), name === 'welcome');
  show($('auth-p-google'), name === 'google');
  show($('auth-more'), inMore);
  show($('signin-form'), name === 'signin');
  show($('signup-form'), name === 'signup');
  show($('forgot-form'), name === 'forgot');
  const t = $('auth-page-title'); if (t && _JF_AUTH_TITLES[name]) t.textContent = _JF_AUTH_TITLES[name];
  const btn = $('auth-more-btn'); if (btn) btn.setAttribute('aria-expanded', String(inMore));
  document.querySelectorAll('#auth-screen .auth-msg').forEach((m) => { m.className = 'auth-msg'; m.textContent = ''; });
  document.querySelectorAll('#auth-screen .auth-inp-bad').forEach((x) => x.classList.remove('auth-inp-bad'));
  const lp = $('jfx-landing'); if (lp) lp.style.display = name === 'welcome' ? '' : 'none';
  const card = document.querySelector('#auth-screen .auth-card');
  if (card && card.getBoundingClientRect().top < 0) try { card.scrollIntoView({ block: 'start' }); } catch (e) {}
  const first = { signin: 'si-username', signup: 'su-name', forgot: 'fp-email' }[name];
  if (first) { const f = $(first); if (f) try { f.focus({ preventScroll: true }); } catch (e) {} }
}
function _jfAuthActivePage() {
  const pages = document.querySelectorAll('#auth-screen .auth-page');
  for (const p of pages) if (p.offsetParent !== null) return p;
  return null;
}
function _jfAuthBusy(id, on) { const b = document.getElementById(id); if (b) { b.classList.toggle('is-busy', !!on); b.setAttribute('aria-busy', String(!!on)); } }
function _jfAuthSay(kind, msg, field) {
  const page = _jfAuthActivePage();
  const box = page && page.querySelector('.auth-msg');
  if (!box) { try { if (typeof showToast === 'function') showToast(msg); } catch (e) {} return; }
  box.className = 'auth-msg ' + (kind === 'err' ? 'is-err' : 'is-ok');
  box.textContent = (kind === 'err' ? '⚠️ ' : '✅ ') + msg;
  if (field) {
    const f = document.getElementById(field);
    if (f) { f.classList.add('auth-inp-bad'); f.addEventListener('input', () => f.classList.remove('auth-inp-bad'), { once: true }); if (field.endsWith('password') || field === 'su-confirm') f.select && f.select(); try { f.focus({ preventScroll: true }); } catch (e) {} }
  }
  // the message is under the button you pressed — bring it into view (no scrolling up to find it)
  try { box.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { try { box.scrollIntoView(); } catch (x) {} }
}

/* Google page: opening → working → (signed in) · or error / cancelled with what to do next. */
function jfAuthGoogleState(state, text) {
  const $ = (id) => document.getElementById(id);
  if (!$('auth-p-google')) return;
  if (state !== 'error' || !_jfAuthActivePage() || _jfAuthActivePage().id !== 'auth-p-google') jfAuthPage('google');
  const S = {
    opening: ['Opening Google…', 'Pick your Google account in the window that opens.'],
    working: ['Signing you in…', 'Google said yes. Setting up your account — this takes a few seconds.'],
    chrome:  ['Finish in Chrome', 'Chrome opened to sign you in with Google. Pick your account there — you come back here by yourself.'],
    error:   ['Google sign-in did not finish', ''],
    cancelled: ['Google sign-in was closed', '']
  }[state] || ['', ''];
  const busy = state === 'opening' || state === 'working' || state === 'chrome';
  $('auth-g-spin').style.display = busy ? '' : 'none';
  $('auth-g-icon').style.display = busy ? 'none' : 'flex';
  $('auth-g-title').textContent = S[0];
  $('auth-g-text').textContent = text || S[1];
  $('auth-g-text').style.display = (text || S[1]) ? '' : 'none';
  $('auth-g-actions').style.display = busy ? 'none' : 'block';
  const ch = $('auth-g-chrome'); if (ch) ch.style.display = (!busy && window._jfGoogleBrowser && window.JFNative && JFNative.info && JFNative.info.browserSignIn) ? 'block' : 'none';
}
function jfAuthGoogleCancelled() {
  const app = !!(window.JFNative && JFNative.info && JFNative.info.browserSignIn);
  jfAuthGoogleState('cancelled', app
    ? 'Closed the Google window? Tap "Try again". Picked an account but came back here? Tap "Continue in Chrome instead" — it works on every phone.'
    : 'Closed the Google window? Tap "Try again", or use email or username.');
}
async function jfAuthGoogleChrome() {
  try { if (window._jfGoogleBrowser && await window._jfGoogleBrowser()) return jfAuthGoogleState('chrome'); } catch (e) {}
  showAuthError('Chrome sign-in could not start. Use email or username for now.');
}

// ── GOOGLE AUTH ──
let googleAuthMode = 'signup'; // 'signup' or 'signin'
/* [v6] removed: authGoogleSignUp — see JEEForge v6 auth layer */
/* [v6] removed: authGoogleSignIn — see JEEForge v6 auth layer */
function closeGooglePanel() {
  const p = document.getElementById('google-auth-panel');
  if (p) p.style.display = 'none';
}
/* [v6] removed: submitGoogleAuth — see JEEForge v6 auth layer */

// ── EMAIL AUTH ──
let emailAuthMode = 'signup';
function authEmailSignUp() { jfAuthPage('signup'); }
function authEmailSignIn() { jfAuthPage('signin'); }
function closeEmailPanel() {}
/* [v6] removed: submitEmailAuth — see JEEForge v6 auth layer */

function showAuthError(msg, field) {
  const page = _jfAuthActivePage();
  if (page && page.id === 'auth-p-google') jfAuthGoogleState('error');
  _jfAuthSay('err', msg, field);
}

function showAuthSuccess(msg) { _jfAuthSay('ok', msg); }

/* [v6] removed: getUsers — see JEEForge v6 auth layer */

/* [v6] removed: saveUsers — see JEEForge v6 auth layer */

/* [v6] removed: getSession — see JEEForge v6 auth layer */

/* [v6] removed: saveSession — see JEEForge v6 auth layer */

/* [v6] removed: clearSession — see JEEForge v6 auth layer */

/* [v6] removed: doSignOut — see JEEForge v6 auth layer */

// ── PWA / Add-to-Home-Screen logic ──────────────────────────
let _pwaInstallPrompt = null;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  _pwaInstallPrompt = e;
  // Show the button if it was hidden
  const btn = document.getElementById('install-shortcut-btn');
  if (btn) btn.style.display = 'flex';
});

window.addEventListener('appinstalled', () => {
  _pwaInstallPrompt = null;
  const btn = document.getElementById('install-shortcut-btn');
  if (btn) {
    btn.innerHTML = '<span style="font-size:18px;">✅</span><div style="text-align:left;"><div style="font-size:13px;font-weight:800;">App Installed!</div><div style="font-size:10px;color:var(--text3);font-weight:500;">JEEForge is on your home screen</div></div>';
    btn.style.opacity = '0.6';
    btn.onclick = null; btn.removeAttribute('data-onclick');
  }
});

function handleInstallShortcut() {
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
  const isAndroid = /android/i.test(navigator.userAgent);
  const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);

  if (_pwaInstallPrompt) {
    // Chrome / Edge / Android — native install prompt
    _pwaInstallPrompt.prompt();
    _pwaInstallPrompt.userChoice.then((result) => {
      if (result.outcome === 'accepted') {
        console.log('[JEEForge] PWA install accepted');
      }
      _pwaInstallPrompt = null;
    });
  } else if (isIOS || isSafari) {
    // iOS Safari — show manual instructions
    const modal = document.getElementById('ios-install-modal');
    if (modal) modal.style.display = 'flex';
  } else {
    // Fallback — open web app in new tab
    const btn = document.getElementById('install-shortcut-btn');
    if (btn) {
      btn.innerHTML = '<span style="font-size:18px;">💡</span><div style="text-align:left;"><div style="font-size:13px;font-weight:800;">How to install</div><div style="font-size:10px;color:var(--text3);font-weight:500;">Open in Chrome → Menu (⋮) → "Add to Home screen"</div></div>';
    }
    setTimeout(() => {
      window.open(location.origin + '/', '_blank');
    }, 1200);
  }
}

/* [v6] removed: authSignUp — see JEEForge v6 auth layer */

/* [v6] removed: authSignIn — see JEEForge v6 auth layer */

/* [v6] removed: afterAuthSuccess — see JEEForge v6 auth layer */

// Override data save to also save user-specific copies
function saveUserData(username) {
  if (!username) return;
  USER_DATA_KEYS.forEach(k => {
    const val = localStorage.getItem(k);
    if (val) localStorage.setItem(k + '_' + username, val);
  });
}

// ── CHECK AUTH ON BOOT ──
/* [v6] removed: checkAuthAndBoot — see JEEForge v6 auth layer */

function showAuthScreen() {
  const _el14=document.getElementById('splash');if(_el14){_el14.style.display='none';}
  const _elAS=document.getElementById('auth-screen');if(_elAS)_elAS.style.display='flex';
  document.getElementById('auth-screen').classList.add('active');
  try { jfAuthPage('welcome'); } catch (e) {}
}

function startOnboardingWithName(name, username) {
  // Store username in context for saving
  window._currentUsername = username;
  const _el15=document.getElementById('splash');if(_el15){_el15.style.display='none';}
  document.getElementById('auth-screen').style.display = 'none';
  const ob = document.getElementById('onboarding');
  ob.style.display = 'block';
  ob.classList.add('active');
  // v7.8: there is no name step any more, so a new account always starts from a clean profile named after the
  // sign-in (never a previous account's profile still in memory on a shared phone).
  window._preFillName = name;
  profile = { exam: null, level: null, name: _jfCleanName(name) || 'Student', weakSubjects: [], weakChapters: {} };
  startOnboarding();
}



// ═══════════════════════════════════════════════════════════════
// ENHANCED NOTES DATA — Formulas, Equations, Reactions, Topics
// ═══════════════════════════════════════════════════════════════
const ENHANCED_NOTES = {
  physics: [
    {
      heading: "📐 Kinematics",
      subtags: "Motion in 1D & 2D · Projectile · Relative Velocity",
      importantTopics: [
        "Equations of uniformly accelerated motion (SUVAT)",
        "Projectile motion — horizontal & vertical components",
        "Relative velocity in 1D and 2D",
        "Circular motion — angular quantities & centripetal acceleration",
        "Velocity–time and displacement–time graphs"
      ],
      formulas: [
        {
          name: "First SUVAT equation",
          expr: "v = u + at",
          explain: "Final velocity equals initial velocity plus acceleration multiplied by time. Valid only for constant acceleration.",
          vars: ["v = final velocity (m/s)", "u = initial velocity (m/s)", "a = acceleration (m/s²)", "t = time (s)"]
        },
        {
          name: "Second SUVAT equation",
          expr: "s = ut + ½at²",
          explain: "Displacement is sum of distance due to initial velocity and distance due to acceleration. u=0 for objects starting from rest.",
          vars: ["s = displacement (m)", "u = initial velocity (m/s)", "a = acceleration (m/s²)", "t = time (s)"]
        },
        {
          name: "Third SUVAT equation",
          expr: "v² = u² + 2as",
          explain: "Relates velocity to displacement without needing time. Derived by eliminating t from the first two SUVAT equations.",
          vars: ["v = final velocity (m/s)", "u = initial velocity (m/s)", "a = acceleration (m/s²)", "s = displacement (m)"]
        },
        {
          name: "Projectile Range",
          expr: "R = u²sin(2θ) / g",
          explain: "Horizontal range of projectile. Maximum at θ=45°. Complementary angles (e.g. 30° and 60°) give equal range.",
          vars: ["R = range (m)", "u = launch speed (m/s)", "θ = angle of projection (°)", "g = 9.8 m/s² (acceleration due to gravity)"]
        },
        {
          name: "Maximum Height of Projectile",
          expr: "H = u²sin²θ / (2g)",
          explain: "Vertical height at peak where vertical velocity = 0. Dependent on vertical component of initial velocity.",
          vars: ["H = max height (m)", "u = launch speed (m/s)", "θ = angle of projection", "g = gravitational acceleration"]
        },
        {
          name: "Centripetal Acceleration",
          expr: "aₒ = v²/r = ω²r",
          explain: "Acceleration directed toward center of circular path. Responsible for changing direction, not speed, in uniform circular motion.",
          vars: ["aₒ = centripetal acceleration (m/s²)", "v = speed (m/s)", "r = radius (m)", "ω = angular velocity (rad/s)"]
        }
      ]
    },
    {
      heading: "⚖️ Laws of Motion",
      subtags: "Newton's Laws · Friction · Impulse · Momentum",
      importantTopics: [
        "Newton's three laws and their applications",
        "Free body diagrams (FBD) — essential technique",
        "Friction: static, kinetic, and rolling",
        "Atwood machine and pulley problems",
        "Impulse-momentum theorem",
        "Conservation of linear momentum",
        "Pseudo forces in accelerating frames"
      ],
      formulas: [
        {
          name: "Newton's Second Law",
          expr: "F = ma",
          explain: "Net external force equals mass times acceleration. The foundation of classical mechanics. Always use net force (vector sum).",
          vars: ["F = net force (N)", "m = mass (kg)", "a = acceleration (m/s²)"]
        },
        {
          name: "Friction Force",
          expr: "f = μN",
          explain: "Friction force equals coefficient of friction times normal force. μₛ for static (before sliding), μₖ for kinetic (during sliding). Always μₛ > μₖ.",
          vars: ["f = friction force (N)", "μ = coefficient of friction (dimensionless)", "N = normal force (N)"]
        },
        {
          name: "Impulse-Momentum Theorem",
          expr: "J = F·Δt = Δp = m(v-u)",
          explain: "Impulse equals change in momentum. Explains why airbags (increase time) reduce injury force.",
          vars: ["J = impulse (N·s)", "F = force (N)", "Δt = time interval (s)", "Δp = change in momentum (kg·m/s)"]
        },
        {
          name: "Banking Angle (frictionless)",
          expr: "tan θ = v²/(rg)",
          explain: "Ideal banking angle where no friction is needed for circular motion on a banked road.",
          vars: ["θ = banking angle (°)", "v = speed (m/s)", "r = radius of curve (m)", "g = 9.8 m/s²"]
        }
      ]
    },
    {
      heading: "⚡ Work, Energy & Power",
      subtags: "KE · PE · Conservation · Collisions",
      importantTopics: [
        "Work-Energy theorem: W_net = ΔKE",
        "Conservative vs non-conservative forces",
        "Elastic potential energy in springs",
        "Elastic and inelastic collisions",
        "Power in rotational and linear motion",
        "Escape velocity derivation"
      ],
      formulas: [
        {
          name: "Kinetic Energy",
          expr: "KE = ½mv²",
          explain: "Energy of motion. Depends on square of velocity — doubling speed quadruples KE. Always positive.",
          vars: ["KE = kinetic energy (J)", "m = mass (kg)", "v = speed (m/s)"]
        },
        {
          name: "Gravitational PE",
          expr: "PE = mgh",
          explain: "Energy stored by position in gravity field. Reference point (h=0) is arbitrary; only changes in PE matter.",
          vars: ["PE = potential energy (J)", "m = mass (kg)", "g = 9.8 m/s²", "h = height above reference (m)"]
        },
        {
          name: "Spring (Elastic) PE",
          expr: "PE = ½kx²",
          explain: "Energy stored in a compressed/stretched spring. Follows Hooke's Law (F = kx). Used in SHM problems.",
          vars: ["PE = elastic potential energy (J)", "k = spring constant (N/m)", "x = compression/extension (m)"]
        },
        {
          name: "Power",
          expr: "P = W/t = Fv cosθ",
          explain: "Rate of doing work. At constant velocity (engine driving against friction), P = Fv.",
          vars: ["P = power (W = J/s)", "W = work (J)", "t = time (s)", "F = force (N)", "v = velocity (m/s)", "θ = angle between F and v"]
        },
        {
          name: "Coefficient of Restitution",
          expr: "e = (v₂-v₁)/(u₁-u₂)",
          explain: "Ratio of relative velocity after to before collision. e=1: perfectly elastic; e=0: perfectly inelastic.",
          vars: ["e = coefficient of restitution (0 to 1)", "v₁,v₂ = velocities after collision", "u₁,u₂ = velocities before collision"]
        }
      ]
    },
    {
      heading: "🌀 Rotational Motion",
      subtags: "MOI · Torque · Angular Momentum · Rolling",
      importantTopics: [
        "Moment of Inertia (MOI) for standard bodies",
        "Parallel and perpendicular axis theorems",
        "Torque and angular acceleration (τ = Iα)",
        "Conservation of angular momentum",
        "Rolling without slipping: v = Rω",
        "Rotational KE = ½Iω²"
      ],
      formulas: [
        {
          name: "Torque",
          expr: "τ = r × F = rF sinθ = Iα",
          explain: "Rotational analogue of force. Maximum torque when force is perpendicular to lever arm. τ = Iα is rotational Newton's 2nd law.",
          vars: ["τ = torque (N·m)", "r = distance from pivot (m)", "F = force (N)", "I = moment of inertia (kg·m²)", "α = angular acceleration (rad/s²)"]
        },
        {
          name: "MOI — Key Values",
          expr: "I_ring=MR²; I_disc=MR²/2; I_sphere=2MR²/5; I_rod(center)=ML²/12",
          explain: "Standard moments of inertia about given axes. Memorize these for JEE. Use parallel axis theorem to shift axis: I = I_cm + Md².",
          vars: ["M = total mass (kg)", "R = radius (m)", "L = length (m)", "d = distance between axes (m)"]
        },
        {
          name: "Angular Momentum",
          expr: "L = Iω = mvr (for point mass)",
          explain: "Conserved when external torque = 0. Like a spinning skater pulling arms in: I decreases → ω increases.",
          vars: ["L = angular momentum (kg·m²/s)", "I = moment of inertia (kg·m²)", "ω = angular velocity (rad/s)"]
        },
        {
          name: "Rolling Without Slipping",
          expr: "v = Rω;  KE_total = ½mv²(1 + I/mR²)",
          explain: "For rolling: total KE = translational + rotational. Disc: KE = ¾mv². Solid sphere: KE = 7/10 mv².",
          vars: ["v = velocity of center of mass (m/s)", "R = radius (m)", "ω = angular velocity (rad/s)", "I = MOI (kg·m²)"]
        }
      ]
    },
    {
      heading: "🌡️ Thermodynamics",
      subtags: "Laws · Processes · Carnot · Entropy",
      importantTopics: [
        "Four thermodynamic processes: isothermal, adiabatic, isochoric, isobaric",
        "First and Second Laws of Thermodynamics",
        "Carnot cycle and maximum efficiency",
        "Specific heats Cp and Cv; γ = Cp/Cv",
        "Entropy: ΔS ≥ Q/T"
      ],
      formulas: [
        {
          name: "First Law of Thermodynamics",
          expr: "ΔU = Q - W",
          explain: "Change in internal energy = heat added to system minus work done BY system. Energy conservation law for thermodynamic systems.",
          vars: ["ΔU = change in internal energy (J)", "Q = heat added to system (J)", "W = work done BY system (J)"]
        },
        {
          name: "Carnot Efficiency",
          expr: "η = 1 - T_L/T_H = W/Q_H",
          explain: "Maximum theoretical efficiency of any heat engine. No real engine can exceed Carnot efficiency. Temperatures must be in Kelvin.",
          vars: ["η = efficiency (0 to 1)", "T_L = temperature of cold reservoir (K)", "T_H = temperature of hot reservoir (K)"]
        },
        {
          name: "Isothermal Work",
          expr: "W = nRT ln(V₂/V₁)",
          explain: "Work done by ideal gas in isothermal (constant temperature) expansion. ΔU = 0 for ideal gas isothermal, so Q = W.",
          vars: ["W = work done (J)", "n = moles of gas (mol)", "R = 8.314 J/(mol·K)", "T = temperature (K)", "V₁,V₂ = initial and final volumes (m³)"]
        },
        {
          name: "Adiabatic Process",
          expr: "PVᵞ = const; TVᵞ⁻¹ = const",
          explain: "No heat exchange (Q=0). Compression raises temperature; expansion cools gas. γ = Cp/Cv = 5/3 (monatomic), 7/5 (diatomic).",
          vars: ["P = pressure (Pa)", "V = volume (m³)", "γ = adiabatic index = Cp/Cv", "T = temperature (K)"]
        }
      ]
    },
    {
      heading: "🔌 Electrostatics & Capacitors",
      subtags: "Coulomb · Electric Field · Potential · Capacitance",
      importantTopics: [
        "Coulomb's law and superposition principle",
        "Electric field lines and their properties",
        "Gauss's Law for symmetric charge distributions",
        "Electric potential and potential energy",
        "Capacitors: series, parallel, energy storage",
        "Dielectric effect on capacitance"
      ],
      formulas: [
        {
          name: "Coulomb's Law",
          expr: "F = kq₁q₂/r² = q₁q₂/(4πε₀r²)",
          explain: "Force between two point charges. Attractive for opposite, repulsive for same. k = 9×10⁹ N·m²/C².",
          vars: ["F = electrostatic force (N)", "k = 9×10⁹ N·m²/C²", "q₁, q₂ = charges (C)", "r = separation (m)", "ε₀ = 8.85×10⁻¹² C²/N·m²"]
        },
        {
          name: "Electric Potential",
          expr: "V = kq/r;  W = qΔV",
          explain: "Potential at distance r from point charge. Potential energy stored = charge × potential. Work done moving charge q through ΔV.",
          vars: ["V = electric potential (V = J/C)", "k = 9×10⁹ N·m²/C²", "q = charge (C)", "r = distance (m)"]
        },
        {
          name: "Capacitance with Dielectric",
          expr: "C = κε₀A/d",
          explain: "Capacitance of parallel plate capacitor. Dielectric (κ > 1) increases capacitance. Energy stored: U = ½CV² = Q²/2C.",
          vars: ["C = capacitance (F = C/V)", "κ = dielectric constant (dimensionless)", "ε₀ = 8.85×10⁻¹² F/m", "A = plate area (m²)", "d = plate separation (m)"]
        }
      ]
    },
    {
      heading: "💡 Current Electricity",
      subtags: "Ohm's Law · Kirchhoff · Wheatstone · RC",
      importantTopics: [
        "Ohm's law: V = IR and its limitations",
        "Kirchhoff's Current Law (KCL) and Voltage Law (KVL)",
        "Wheatstone bridge balancing condition",
        "Potentiometer vs voltmeter",
        "Internal resistance and terminal voltage",
        "Electrical energy and power: P = I²R = V²/R"
      ],
      formulas: [
        {
          name: "Ohm's Law",
          expr: "V = IR;  R = ρL/A",
          explain: "Voltage = current × resistance. Resistivity ρ is material property (temperature dependent). R depends on shape.",
          vars: ["V = voltage (V)", "I = current (A)", "R = resistance (Ω)", "ρ = resistivity (Ω·m)", "L = length (m)", "A = cross-section area (m²)"]
        },
        {
          name: "Kirchhoff's Laws",
          expr: "KCL: ΣI = 0 at junction;  KVL: ΣV = 0 in loop",
          explain: "KCL: charge conservation (current in = current out). KVL: energy conservation (sum of EMFs = sum of voltage drops in any closed loop).",
          vars: ["I = current (A)", "V = voltage (V)", "EMF = electromotive force (V)"]
        },
        {
          name: "Terminal Voltage",
          expr: "V_terminal = E - Ir",
          explain: "Terminal voltage is less than EMF due to internal resistance. At maximum current (short circuit): V=0. At open circuit: V=E.",
          vars: ["V_terminal = terminal voltage (V)", "E = EMF (V)", "I = current (A)", "r = internal resistance (Ω)"]
        },
        {
          name: "Wheatstone Bridge Balance",
          expr: "P/Q = R/S  (no current through galvanometer)",
          explain: "Bridge balanced when ratio of resistances is equal. Used to find unknown resistance accurately.",
          vars: ["P, Q, R, S = four bridge resistances (Ω)"]
        }
      ]
    },
    {
      heading: "🔬 Optics & Waves",
      subtags: "Reflection · Refraction · YDSE · Diffraction · Doppler",
      importantTopics: [
        "Mirror formula and lens formula (sign convention)",
        "Total Internal Reflection and critical angle",
        "Young's Double Slit Experiment (YDSE)",
        "Diffraction grating and resolving power",
        "Doppler effect for sound and light",
        "Polarization by reflection (Brewster's angle)"
      ],
      formulas: [
        {
          name: "Mirror & Lens Formula",
          expr: "1/v + 1/u = 1/f (mirror);  1/v - 1/u = 1/f (lens)",
          explain: "Relates object distance, image distance, and focal length. Use New Cartesian sign convention: distances measured from pole/optical center; incident light direction is positive.",
          vars: ["v = image distance (m)", "u = object distance (m)", "f = focal length (m)"]
        },
        {
          name: "Snell's Law & Critical Angle",
          expr: "n₁ sinθ₁ = n₂ sinθ₂;  sin C = n₂/n₁",
          explain: "Snell's law for refraction. Critical angle C: when θ₂ = 90°, total internal reflection occurs for θ₁ > C. Only possible going denser → rarer medium.",
          vars: ["n₁, n₂ = refractive indices", "θ₁ = angle of incidence", "θ₂ = angle of refraction", "C = critical angle"]
        },
        {
          name: "YDSE Fringe Width",
          expr: "β = λD/d;  Δx_n = nλ (bright);  Δx_n = (n-½)λ (dark)",
          explain: "Fringe width β: spacing between consecutive bright (or dark) fringes. Increases with wavelength or screen distance; decreases with slit separation.",
          vars: ["β = fringe width (m)", "λ = wavelength (m)", "D = slit-to-screen distance (m)", "d = slit separation (m)"]
        },
        {
          name: "Doppler Effect (Sound)",
          expr: "f' = f₀(v ± v_o)/(v ∓ v_s)",
          explain: "Observed frequency shifts when source or observer moves. Upper signs for approach (f' > f₀); lower for recession (f' < f₀).",
          vars: ["f' = observed frequency (Hz)", "f₀ = source frequency (Hz)", "v = speed of sound (m/s)", "v_o = observer speed (m/s)", "v_s = source speed (m/s)"]
        }
      ]
    },
    {
      heading: "⚛️ Modern Physics",
      subtags: "Photoelectric · Bohr · Radioactivity · Dual Nature",
      importantTopics: [
        "Photoelectric effect and Einstein's equation",
        "Bohr model of hydrogen atom: energy levels and radii",
        "de Broglie wavelength of matter waves",
        "Radioactive decay: alpha, beta, gamma",
        "Half-life and activity (A = λN)",
        "Nuclear binding energy and mass defect",
        "Einstein's mass-energy equivalence: E = mc²"
      ],
      formulas: [
        {
          name: "Photoelectric Effect",
          expr: "KE_max = hν - φ = h(ν - ν₀)",
          explain: "Maximum KE of emitted photoelectron. φ = work function (minimum energy to eject electron). No emission if ν < ν₀ (threshold frequency).",
          vars: ["KE_max = maximum kinetic energy of photoelectron (J or eV)", "h = 6.626×10⁻³⁴ J·s (Planck's constant)", "ν = frequency of incident light (Hz)", "φ = work function (J or eV)", "ν₀ = threshold frequency (Hz)"]
        },
        {
          name: "Bohr Model — H Atom",
          expr: "Eₙ = -13.6/n² eV;  rₙ = 0.529n² Å",
          explain: "Energy levels (negative = bound state). r is Bohr radius. Energy difference = photon energy for spectral lines.",
          vars: ["Eₙ = energy of nth level (eV)", "n = principal quantum number (1, 2, 3, ...)", "rₙ = orbital radius (Å = 10⁻¹⁰ m)"]
        },
        {
          name: "de Broglie Wavelength",
          expr: "λ = h/p = h/mv;  λ = 12.3/√V Å (electron)",
          explain: "Every moving particle has an associated wavelength. For electron accelerated through V volts: λ ≈ 12.3/√V Ångströms.",
          vars: ["λ = de Broglie wavelength (m)", "h = Planck's constant (6.626×10⁻³⁴ J·s)", "p = momentum (kg·m/s)", "m = mass (kg)", "v = speed (m/s)", "V = accelerating voltage (V)"]
        },
        {
          name: "Radioactive Decay",
          expr: "N = N₀e^(-λt);  t₁/₂ = 0.693/λ;  A = λN",
          explain: "N decreases exponentially. After n half-lives: N/N₀ = (1/2)ⁿ. Activity A = number of decays per second (Becquerel, Bq).",
          vars: ["N = number of nuclei at time t", "N₀ = initial number of nuclei", "λ = decay constant (s⁻¹)", "t = time (s)", "t₁/₂ = half-life (s)", "A = activity (Bq)"]
        }
      ]
    }
  ],
  chemistry: {
    physical: [
      {
        heading: "⚗️ Basic Concepts & Mole Concept",
        subtags: "Mole · Molarity · Stoichiometry · Limiting Reagent · % Yield",
        importantTopics: [
          "1 mole = 6.022×10²³ particles (Avogadro's number) = molar mass in grams = 22.4 L at STP",
          "Empirical formula: simplest ratio; Molecular formula = n × empirical formula",
          "Limiting reagent: reagent completely consumed first; determines product amount",
          "% yield = (actual yield / theoretical yield) × 100",
          "Concentration terms: Molarity M = mol/L; Molality m = mol/kg solvent; Mole fraction χ = nₐ/(nₐ+n_b)",
          "Law of conservation of mass, definite proportions, multiple proportions, Gay-Lussac's law"
        ],
        formulas: [
          {name:"Number of Moles",expr:"n = mass/M = N/Nₐ = V(L)/22.4 (STP)",explain:"Three equivalent ways to find moles. STP = 0°C, 1 atm. SATP (25°C, 1 bar) = 24.8 L/mol.",vars:["n = moles (mol)","M = molar mass (g/mol)","Nₐ = 6.022×10²³ mol⁻¹","22.4 L = molar volume at STP"]},
          {name:"Molarity & Dilution",expr:"M = n/V(L) = (1000×W)/(M_r×V_mL);  M₁V₁ = M₂V₂",explain:"Moles before dilution = moles after. Used for preparing standard solutions and calculating concentrations after mixing.",vars:["M = molarity (mol/L)","W = mass of solute (g)","V_mL = volume of solution in mL","M₁V₁ = initial; M₂V₂ = final"]}
        ]
      },
      {
        heading: "🔬 Atomic Structure & Periodicity",
        subtags: "Bohr Model · Quantum Numbers · Orbitals · Periodic Trends",
        importantTopics: [
          "Quantum numbers: n (principal, shell), l (azimuthal, 0 to n−1), m_l (magnetic, −l to +l), m_s (spin, ±½)",
          "Orbitals: s (spherical), p (dumbbell), d (cloverleaf), f (complex)",
          "Aufbau principle, Pauli exclusion principle, Hund's rule",
          "Electronic exceptions: Cr=[Ar]3d⁵4s¹; Cu=[Ar]3d¹⁰4s¹ (half/full d is stable)",
          "Periodic trends: Atomic radius (↓ period, ↑ group); IE (↑ period, ↓ group); EA; EN (Pauling scale)",
          "Anomalies: IE₁(N)>IE₁(O) (half-filled p³ stable); EA(F)<EA(Cl) (small size, electron repulsion)"
        ],
        formulas: [
          {name:"Rydberg Formula",expr:"1/λ = R(1/n₁² − 1/n₂²);  E_n = −13.6/n² eV (hydrogen)",explain:"Spectral series: Lyman (n₁=1, UV), Balmer (n₁=2, visible: Hα 656nm red, Hβ 486nm blue), Paschen (n₁=3, IR). Energy levels for H-like atoms.",vars:["R = 1.097×10⁷ m⁻¹","n₁ = lower level","n₂ = upper level","E_n = energy of nth orbit in H"]},
          {name:"Heisenberg Uncertainty Principle",expr:"Δx·Δp ≥ h/4π;  ΔE·Δt ≥ h/4π",explain:"Fundamental quantum limit: simultaneous precise knowledge of position and momentum is impossible. Not experimental error — a property of quantum particles.",vars:["Δx = position uncertainty","Δp = momentum uncertainty","h = 6.626×10⁻³⁴ J·s"]},
          {name:"de Broglie Wavelength",expr:"λ = h/mv = h/p",explain:"Every moving particle has wave character. Significant only for subatomic particles (tiny mass → measurable λ). Basis for electron microscopy.",vars:["λ = de Broglie wavelength (m)","h = Planck's constant (6.626×10⁻³⁴ J·s)","m = mass (kg)","v = velocity (m/s)"]}
        ]
      },
      {
        heading: "🔗 Chemical Bonding & Molecular Structure",
        subtags: "VSEPR · Hybridization · MO Theory · Hydrogen Bond · Dipole",
        importantTopics: [
          "VSEPR theory: electron pairs repel → minimize repulsion → geometry",
          "Lone pair−lone pair > lone pair−bond pair > bond pair−bond pair repulsion",
          "Hybridization: sp (linear 180°), sp² (trigonal planar 120°), sp³ (tetrahedral 109.5°), sp³d (TBP), sp³d² (octahedral)",
          "MO Theory: σ < σ* < π < π* (order varies); Bond Order (BO) = (bonding − antibonding)/2",
          "O₂ is paramagnetic (2 unpaired electrons in π*); N₂ has BO=3 (triple bond)",
          "Fajan's rules: small cation + large anion → covalent character in ionic compound",
          "Hydrogen bonding: F-H, O-H, N-H (intramolecular in 2-nitrophenol, salicylaldehyde)"
        ],
        formulas: [
          {name:"Bond Order (MO Theory)",expr:"BO = (N_bonding − N_antibonding) / 2",explain:"BO=0: unstable (He₂). BO=1: H₂, F₂. BO=2: O₂ (paramagnetic). BO=3: N₂ (strongest). Higher BO → shorter bond, greater bond energy.",vars:["N₂: BO=3 (diamagnetic)","O₂: BO=2 (paramagnetic, 2 unpaired)","F₂: BO=1","NO: BO=2.5 (paramagnetic)"]},
          {name:"VSEPR Shapes Table",expr:"AX₂: linear | AX₃: trigonal planar | AX₄: tetrahedral | AX₃E: pyramidal | AX₂E₂: bent | AX₅: TBP | AX₆: octahedral",explain:"AX₂E₂ examples: H₂O (104.5°), H₂S. AX₃E: NH₃ (107°), PCl₃. SF₆: AX₆ (90°). ICl₅: AX₅E₁ (square pyramidal). XeF₄: AX₄E₂ (square planar).",vars:["A = central atom","X = bond pair","E = lone pair"]}
        ]
      },
      {
        heading: "🌡️ Chemical Thermodynamics",
        subtags: "ΔH · ΔS · ΔG · Hess's Law · Kirchhoff's Law",
        importantTopics: [
          "System, surroundings, boundary; open/closed/isolated systems",
          "First Law: ΔU = q + w; w = −PΔV (work done on system); Cp − Cv = R (ideal gas)",
          "Enthalpy: H = U + PV; ΔH = qₚ (constant pressure). ΔH negative = exothermic",
          "Hess's Law: ΔH is path-independent; can add/subtract thermochemical equations",
          "Entropy: ΔS > 0 for spontaneous (isolated); gases > liquids > solids; S = k ln W",
          "Spontaneity: ΔG = ΔH − TΔS < 0 → spontaneous; ΔG = 0 → equilibrium",
          "Standard enthalpy of formation: compound formed from standard state elements; ΔH°f of element = 0"
        ],
        formulas: [
          {name:"Gibbs Free Energy",expr:"ΔG = ΔH − TΔS = −RT ln K = −nFE°",explain:"Links thermodynamics, equilibrium, and electrochemistry. ΔG < 0: spontaneous; ΔG = 0: equilibrium; ΔG > 0: non-spontaneous (reverse is spontaneous).",vars:["R = 8.314 J/mol·K","T = temperature (K)","K = equilibrium constant","n = moles of electrons (electrochemistry)","F = 96500 C/mol"]},
          {name:"Bond Energy Method",expr:"ΔH_rxn = Σ(BE bonds broken) − Σ(BE bonds formed)",explain:"Breaking bonds: endothermic (+). Forming bonds: exothermic (−). Approximate only (average bond energies). More accurate to use Hess's law with standard enthalpies.",vars:["C−H: 413 kJ/mol","C=C: 614 kJ/mol","C≡C: 839 kJ/mol","O=O: 498 kJ/mol","H−H: 436 kJ/mol"]}
        ]
      },
      {
        heading: "⚖️ Chemical Equilibrium & Ionic Equilibrium",
        subtags: "Kc · Kp · Le Chatelier · pH · Buffer · Ksp",
        importantTopics: [
          "Law of Mass Action: K depends on T only; Kp = Kc(RT)^Δn",
          "Le Chatelier's principle: system shifts to oppose stress (conc., pressure, temperature)",
          "Reaction quotient Q: if Q < K → forward; Q > K → reverse; Q = K → equilibrium",
          "Strong acids/bases: fully dissociated; Weak: partial dissociation (use Ka/Kb)",
          "pH = −log[H⁺]; at 25°C: pH + pOH = 14; [H⁺][OH⁻] = 10⁻¹⁴ (Kw)",
          "Buffer: resists pH change; Henderson-Hasselbalch equation",
          "Solubility product Ksp; common ion effect reduces solubility"
        ],
        formulas: [
          {name:"Equilibrium & Kp/Kc",expr:"Kp = Kc(RT)^Δn;  ΔG° = −RT ln K;  K = [products]^m / [reactants]^n",explain:"Δn = moles gaseous products − moles gaseous reactants. K > 10⁴: products strongly favored; K < 10⁻⁴: reactants favored.",vars:["Δn = change in gas moles","R = 0.0821 L·atm/mol·K","T in Kelvin"]},
          {name:"pH Formulas",expr:"pH = −log[H⁺] | Strong acid: pH = −log C | Weak acid: [H⁺] = √(Ka·C) | Buffer: pH = pKa + log([A⁻]/[HA])",explain:"For weak acid approximation valid when Ka << C. Buffer range: pKa ± 1. Ksp = [Mⁿ⁺][Xⁿ⁻]; if Q > Ksp → precipitation.",vars:["Ka = acid dissociation constant","Kb = base dissociation constant","Ka × Kb = Kw = 10⁻¹⁴","pKa + pKb = 14"]}
        ]
      },
      {
        heading: "⚡ Electrochemistry",
        subtags: "EMF · Nernst Equation · Electrolysis · Faraday's Laws · Batteries",
        importantTopics: [
          "Galvanic cell: anode (oxidation, −ve) and cathode (reduction, +ve); salt bridge completes circuit",
          "Standard electrode potential: SHE = 0.00 V reference; higher E° = better oxidizing agent",
          "Electrochemical series: F₂/F⁻ highest (+2.87V); Li⁺/Li lowest (−3.04V)",
          "Nernst equation: cell EMF depends on concentration of ions at non-standard conditions",
          "Electrolysis: Faraday's laws; cathode: reduction (+ve ions deposited); anode: oxidation",
          "Kohlrausch's law: Λ°m = Σλ°(ions); used to find Λ°m of weak electrolytes",
          "Batteries: Lead-acid (2V/cell, rechargeable), Ni-Cd, Li-ion; Fuel cells (H₂-O₂)"
        ],
        formulas: [
          {name:"Cell EMF & Gibbs",expr:"E°_cell = E°_cathode − E°_anode;  ΔG° = −nFE°_cell",explain:"Positive E°_cell → spontaneous. F = 96500 C/mol = charge of 1 mole electrons. At equilibrium: E=0, log K = nE°/0.0592.",vars:["E°_cathode = reduction potential of cathode","E°_anode = reduction potential of anode","n = electrons transferred","F = 96500 C/mol"]},
          {name:"Nernst Equation",expr:"E = E° − (0.0592/n) log Q  (at 25°C)",explain:"Q = reaction quotient. At equilibrium E=0 → log K = nE°/0.0592. For concentration cells: E° = 0, E = (0.0592/n) log (C₁/C₂).",vars:["E = actual cell EMF (V)","E° = standard EMF (V)","n = moles electrons","Q = [products]/[reactants]"]},
          {name:"Faraday's Laws of Electrolysis",expr:"m = (Q×M)/(n×F) = (I×t×M)/(n×F)",explain:"Mass deposited ∝ charge passed ∝ time ∝ current. 96500 C deposits 1 equivalent weight. Valency factor n = charge on ion.",vars:["m = mass deposited (g)","I = current (A)","t = time (s)","M = molar mass (g/mol)","n = valency/charge of ion"]}
        ]
      },
      {
        heading: "⏱️ Chemical Kinetics",
        subtags: "Rate Laws · Integrated Rate · Arrhenius · Half-life",
        importantTopics: [
          "Rate = −d[A]/dt = k[A]ⁿ; order = exponent n (experimental, not from stoichiometry)",
          "Molecularity = number of species in elementary step (always integer 1, 2, or 3)",
          "Zero order: rate constant k has units mol/L/s; concentration decreases linearly with time",
          "First order: t₁/₂ = 0.693/k (constant, independent of concentration); radioactive decay",
          "Second order: t₁/₂ = 1/k[A]₀ (depends on initial concentration)",
          "Arrhenius: k increases exponentially with temperature; Ea = minimum energy for reaction",
          "Catalyst: provides alternate pathway with lower Ea; doesn't change ΔH or K"
        ],
        formulas: [
          {name:"Integrated Rate Laws",expr:"0th: [A]=[A]₀−kt | 1st: ln[A]=ln[A]₀−kt | 2nd: 1/[A]=1/[A]₀+kt",explain:"From integrated rate laws: 0th t₁/₂=[A]₀/2k; 1st t₁/₂=0.693/k (constant!); 2nd t₁/₂=1/k[A]₀. Units of k: 0th=mol/L/s, 1st=1/s, 2nd=L/mol/s.",vars:["[A] = concentration at time t","[A]₀ = initial concentration","k = rate constant","t₁/₂ = half-life"]},
          {name:"Arrhenius Equation",expr:"k = Ae^(−Ea/RT);  ln(k₂/k₁) = (Ea/R)(1/T₁ − 1/T₂)",explain:"Ea: activation energy (J/mol). A: frequency/pre-exponential factor. Rule of thumb: rate doubles for every 10°C rise (for Ea≈50 kJ/mol).",vars:["Ea = activation energy (J/mol)","A = frequency factor","R = 8.314 J/mol·K","T = temperature (K)"]}
        ]
      },
      {
        heading: "💊 Solutions & Colligative Properties",
        subtags: "Raoult's Law · ΔTb · ΔTf · Osmotic Pressure · van't Hoff",
        importantTopics: [
          "Ideal solution: obeys Raoult's law; ΔH_mix = 0; ΔV_mix = 0 (e.g., benzene-toluene)",
          "Non-ideal: positive deviation (A-B < A-A, B-B; e.g., ethanol-water, acetone-CS₂)",
          "Negative deviation (A-B > A-A, B-B; e.g., CHCl₃-acetone, phenol-aniline)",
          "Azeotropes: constant boiling mixtures; cannot be separated by fractional distillation",
          "Colligative properties: depend only on number of solute particles (not nature)",
          "van't Hoff factor i > 1 for electrolytes (dissociation); i < 1 for associated solutes",
          "Osmosis: solvent flows from dilute to concentrated through semipermeable membrane"
        ],
        formulas: [
          {name:"Colligative Properties",expr:"ΔTb = Kb·m·i  |  ΔTf = Kf·m·i  |  π = iMRT  |  Relative lowering VP = χ_solute",explain:"Kf (water) = 1.86 K·kg/mol; Kb (water) = 0.52 K·kg/mol. van't Hoff i: NaCl≈2, CaCl₂≈3, glucose=1. Osmotic pressure most sensitive colligative property.",vars:["ΔTb = boiling point elevation (K)","ΔTf = freezing point depression (K)","m = molality (mol/kg solvent)","i = van't Hoff factor","π = osmotic pressure (atm)","M = molarity, R = 0.0821 L·atm/mol·K"]},
          {name:"Raoult's Law",expr:"P_solution = P°_solvent × χ_solvent;  P_total = P°_A χ_A + P°_B χ_B (ideal)",explain:"Vapor pressure lowering: ΔP = P°_solvent × χ_solute. Used to determine molar mass by osmometry or VP lowering. Reverse osmosis (RO): apply pressure > π to purify water.",vars:["P° = vapor pressure of pure component","χ = mole fraction","Relative VP lowering = χ_solute"]}
        ],
        reactions: [
          {name:"van't Hoff factor examples",eq:"NaCl → Na⁺ + Cl⁻ (i=2) | BaCl₂ → Ba²⁺ + 2Cl⁻ (i=3) | Acetic acid (CH₃COOH) in benzene: dimerizes, i < 1",note:"Association (dimerization of acetic acid in benzene): i < 1. Dissociation (electrolytes in water): i > 1. At high dilution, i → theoretical maximum."}
        ]
      },
      {
        heading: "🧫 Solid State & Surface Chemistry",
        subtags: "Crystal Systems · Packing · Defects · Adsorption · Colloids",
        importantTopics: [
          "Unit cells: SCC (2r=a, PE=52.4%), BCC (4r=√3·a, PE=68%), FCC (4r=√2·a, PE=74%)",
          "Number of atoms/cell: SCC=1, BCC=2, FCC=4; HCP=6; NaCl=4(Na)+4(Cl)",
          "Radius ratio rules: 0.155-0.225: triangular; 0.225-0.414: tetrahedral; 0.414-0.732: octahedral; 0.732-1: cubic",
          "Point defects: Schottky (missing ions, maintains neutrality, common in NaCl); Frenkel (cation displaced to interstitial, common in AgCl)",
          "n-type semiconductor: Group 15 dopant (Si doped with P/As → extra electron); p-type: Group 13 (Si doped with B/Al → hole)",
          "Adsorption: physisorption (van der Waals, reversible, low Ea, low T favored); chemisorption (covalent, irreversible, specific, intermediate T)",
          "Hardy-Schulze rule: higher charge of coagulating ion → greater coagulating power (Fe³⁺ > Ca²⁺ > Na⁺)"
        ],
        formulas: [
          {name:"Crystal Structure Formulas",expr:"Density ρ = (Z×M)/(a³×Nₐ);  packing efficiency = (vol of atoms in cell / vol of cell)×100",explain:"Z = number of atoms per unit cell. a = edge length. M = molar mass. Nₐ = 6.022×10²³. Used to calculate density or edge length of crystals.",vars:["SCC: Z=1, r=a/2","BCC: Z=2, r=√3·a/4","FCC: Z=4, r=√2·a/4","Density of NaCl: ρ = (4×58.5)/(a³×6.022×10²³)"]},
          {name:"Freundlich Adsorption Isotherm",expr:"x/m = kP^(1/n);  log(x/m) = log k + (1/n)log P",explain:"x = mass adsorbed; m = mass adsorbent; P = pressure; 1/n = slope (0 to 1). Physisorption: decreases with temperature. Chemisorption: increases then decreases with temperature.",vars:["x/m = extent of adsorption","k, n = empirical constants","1/n = slope of log-log plot"]}
        ]
      }
    ],
    organic: [
      {
        heading: "🧬 General Organic Chemistry (GOC)",
        subtags: "Inductive · Resonance · Hyperconjugation · Carbocations · Intermediates",
        importantTopics: [
          "Inductive effect (I-effect): electron withdrawal (-I: −F, −Cl, −OH, −COOH) or donation (+I: alkyl groups) through σ bonds; decreases with distance",
          "Resonance: delocalization via π bonds/lone pairs; contributes to stability; actual structure = hybrid",
          "Hyperconjugation (+H): C-H bonds adjacent to sp² carbon donate electron density to empty/π* orbital; more α-H → more stable carbocation/alkene",
          "Carbocation stability: 3° > 2° > 1° > methyl (hyperconjugation + inductive); also stabilized by resonance (allylic, benzylic)",
          "Carbanion stability: 3° < 2° < 1° < methyl (opposite to carbocations)",
          "Free radical stability: 3° > 2° > 1° > methyl (hyperconjugation, similar to carbocations)",
          "Nucleophiles: electron-rich species (OH⁻, CN⁻, NH₃, halides); Electrophiles: electron-poor (H⁺, AlCl₃, carbocations)",
          "SN1: 1st order, racemization, favors 3° substrate, polar protic solvent; SN2: 2nd order, inversion (Walden inversion), favors 1° substrate, polar aprotic solvent"
        ],
        formulas: [
          {name:"Stability Order Summary",expr:"Carbocation: 3°>2°>1°>CH₃⁺ | Carbanion: 3°<2°<1°<CH₃⁻ | Radical: 3°>2°>1°>CH₃• | Alkene: more substituted = more stable (Saytzeff)",explain:"Benzyl and allyl positions: exceptional stability due to resonance delocalization. Vinyl and aryl carbocations: very unstable. These stability orders are critical for predicting reaction mechanisms and products.",vars:["Allylic carbocation: CH₂=CH-CH₂⁺ (stabilized by resonance)","Benzylic carbocation: Ph-CH₂⁺ (stabilized by resonance with ring)","Cyclopentadienyl anion: aromatic (6π electrons), very stable"]}
        ],
        reactions: [
          {name:"SN1 vs SN2 Summary",eq:"SN1: R-X →(step 1)→ R⁺ + X⁻ →(step 2)→ R-Nu | SN2: Nu⁻ + R-X → [Nu---R---X]‡ → Nu-R + X⁻",note:"SN1: unimolecular, 2 steps, racemization, prefers 3° + weak Nu + polar protic (H₂O, ROH). SN2: bimolecular, concerted backside attack, Walden inversion, prefers 1° + strong Nu + polar aprotic (DMSO, acetone)."},
          {name:"E1 vs E2 Elimination",eq:"E1: R-X → R⁺ → alkene (Zaitsev product) | E2: base + R-X → alkene (concerted, anti-periplanar H and X)",note:"E2: requires anti-periplanar arrangement; strong bulky base (t-BuO⁻) favors E2 over SN2. Zaitsev rule: more substituted alkene is major product. Hofmann rule: bulky base → less substituted (Hofmann) product."},
          {name:"Carbene Formation",eq:"CHCl₃ + KOH →(Δ)→ :CCl₂ (dichlorocarbene) | CH₂N₂ →(hν)→ :CH₂ (methylene)",note:"Carbenes have 6 electrons; singlet (paired) and triplet (unpaired) forms. Add across C=C to give cyclopropane derivatives. Dichlorocarbene: electrophilic. Used in Reimer-Tiemann reaction."}
        ]
      },
      {
        heading: "⛽ Hydrocarbons: Alkanes, Alkenes, Alkynes",
        subtags: "Free Radical · Markovnikov · Ozonolysis · Alkynes",
        importantTopics: [
          "Alkanes: free radical halogenation; reactivity F₂>Cl₂>Br₂>I₂; selectivity Br₂>Cl₂; tertiary H most reactive",
          "Alkenes: addition reactions; pi bond electrons are nucleophilic",
          "Markovnikov's rule: H adds to C with more H; X adds to C with less H (more substituted carbocation intermediate)",
          "Anti-Markovnikov (Kharash/peroxide effect): only with HBr, free radical mechanism; Br to less substituted C",
          "Alkynes: terminal C≡C has acidic H (pKa≈25); reacts with NaNH₂ or Na to form acetylide",
          "Ozonolysis: reductive gives aldehydes; oxidative gives carboxylic acids",
          "Catalytic hydrogenation: syn addition; H₂/Pt or H₂/Ni; determines stereochemistry"
        ],
        reactions: [
          {name:"Free Radical Halogenation (Alkanes)",eq:"CH₄ + Cl₂ →(hν)→ CH₃Cl + HCl (then CH₂Cl₂, CHCl₃, CCl₄)",note:"Chain reaction: Initiation (Cl₂→2Cl•), Propagation (Cl•+CH₄→HCl+CH₃•; CH₃•+Cl₂→CH₃Cl+Cl•), Termination. Selectivity: Br₂ is more selective (prefers 3°H); Cl₂ less selective."},
          {name:"Markovnikov Addition (HX to Alkene)",eq:"CH₃CH=CH₂ + HBr → CH₃CHBrCH₃ (Markovnikov, 2-bromopropane)",note:"H goes to less substituted C; X to more substituted. Intermediate: more stable carbocation. Ionic mechanism."},
          {name:"Anti-Markovnikov (Peroxide Effect)",eq:"CH₃CH=CH₂ + HBr →(ROOR, hν)→ CH₃CH₂CH₂Br (1-bromopropane)",note:"Free radical mechanism; only HBr (HCl too fast, HI Br radical too stable). Br• adds to less substituted C (more stable radical). Regioselectivity reversed."},
          {name:"Ozonolysis of Alkene",eq:"R-CH=CH-R' + O₃ →(1. O₃ 2. Zn/H₂O)→ RCHO + R'CHO (reductive) | →(1. O₃ 2. H₂O₂)→ RCOOH + R'COOH (oxidative)",note:"Cleavage of double bond. Reductive workup (Zn/H₂O or Me₂S): aldehydes/ketones. Oxidative (H₂O₂ or KMnO₄): carboxylic acids (aldehydes oxidized further). Key for structure determination."},
          {name:"Hydroboration-Oxidation",eq:"CH₃CH=CH₂ →(1. BH₃/THF 2. H₂O₂/NaOH)→ CH₃CH₂CH₂OH (anti-Markovnikov alcohol)",note:"Syn addition of B-H; B goes to less hindered C (anti-Markovnikov); then oxidation replaces B with OH. Syn addition → stereospecific. Overall: anti-Markovnikov, syn addition."},
          {name:"Alkyne Reactions",eq:"HC≡CH + NaNH₂ → HC≡C⁻Na⁺ + NH₃ (acetylide) | HC≡CH + H₂O →(H⁺/HgSO₄)→ CH₃CHO (tautomerization)",note:"Terminal alkynes are acidic (pKa≈25); acetylide ions are strong bases/nucleophiles. Markovnikov addition of water (Markovnikov product): terminal alkyne → methyl ketone via enol. Lindlar catalyst (H₂): syn addition → cis-alkene."},
          {name:"Wacker Oxidation",eq:"CH₂=CH₂ + O₂ →(PdCl₂/CuCl₂, H₂O)→ CH₃CHO",note:"Industrial process: ethylene → acetaldehyde. Pd²⁺ is catalyst oxidant; CuCl₂ reoxidizes Pd⁰ to Pd²⁺; O₂ reoxidizes Cu⁺ to Cu²⁺. Internal alkenes → ketones."},
          {name:"Baeyer's Test",eq:"Alkene/alkyne + KMnO₄ (cold, dilute) → 1,2-diol + MnO₂↓ (brown ppt)",note:"Cold, dilute KMnO₄: syn dihydroxylation (cis-diol). Hot, concentrated KMnO₄: oxidative cleavage. Purple KMnO₄ decolorized → test for unsaturation. Alkynes give carboxylic acids with hot KMnO₄."}
        ]
      },
      {
        heading: "🔵 Aromatic Chemistry & EAS",
        subtags: "Benzene · EAS · Directing Effects · Phenol · Diazonium",
        importantTopics: [
          "Benzene: aromatic (Hückel: 4n+2 π electrons, n=1 → 6π); planar, delocalized; extra stability (resonance energy ≈150 kJ/mol)",
          "Aromaticity: cyclic, planar, conjugated, 4n+2 π electrons. Antiaromatic: 4n π electrons (cyclobutadiene)",
          "EAS mechanism: electrophile attacks ring → arenium ion → deprotonation (not addition!)",
          "Activating groups (o/p directors): −OH, −OR, −NH₂, −NHR, alkyl; donate electrons by resonance/induction",
          "Deactivating groups (m directors): −NO₂, −CN, −COOH, −CHO, −SO₃H; withdraw electrons",
          "Halogens: deactivating (−I) but o/p directors (lone pairs via resonance; +M)",
          "Nucleophilic aromatic substitution (SNAr): requires strong e-withdrawing groups ortho/para to leaving group"
        ],
        reactions: [
          {name:"Benzene Nitration",eq:"C₆H₆ + HNO₃ →(H₂SO₄, 55°C)→ C₆H₅NO₂ + H₂O",note:"Electrophile: NO₂⁺ (nitronium ion) generated by H₂SO₄ protonating HNO₃. H₂SO₄ is catalyst and protonating agent. Rate-determining step: NO₂⁺ attack on ring."},
          {name:"Benzene Halogenation (EAS)",eq:"C₆H₆ + Br₂ →(FeBr₃)→ C₆H₅Br + HBr",note:"Lewis acid FeBr₃ (or AlCl₃) generates Br⁺ equivalent (Br-FeBr₃ complex). Dark conditions; UV/sunlight → free radical addition (hexabromocyclohexane, BHC)."},
          {name:"Friedel-Crafts Alkylation & Acylation",eq:"C₆H₆ + RCl →(AlCl₃)→ C₆H₅R + HCl | C₆H₆ + RCOCl →(AlCl₃)→ C₆H₅COR + HCl",note:"Alkylation: problems include polyalkylation and carbocation rearrangement. Acylation: acylium ion RC≡O⁺ (resonance-stabilized, no rearrangement) → ketone. Acylation followed by Clemmensen/W-K gives alkylbenzene without rearrangement."},
          {name:"Reimer-Tiemann Reaction",eq:"C₆H₅OH + CHCl₃ →(KOH, Δ)→ 2-HO-C₆H₄-CHO (salicylaldehyde) + H₂O",note:"Phenol + CHCl₃ + KOH → ortho-hydroxybenzaldehyde (major) + para (minor). Mechanism: CHCl₃ + OH⁻ → :CCl₂ (dichlorocarbene) → electrophilic addition to ring → hydrolysis."},
          {name:"Kolbe's Reaction",eq:"C₆H₅ONa + CO₂ →(125°C, high P)→ sodium salicylate →(H⁺)→ salicylic acid →(CH₃CO)₂O→ aspirin",note:"Sodium phenoxide carboxylation. Gives sodium salicylate; acidification gives salicylic acid. Industrially important (aspirin synthesis)."},
          {name:"Diazotization (Sandmeyer Reactions)",eq:"ArNH₂ + NaNO₂ + HCl →(0–5°C)→ ArN₂⁺Cl⁻ →(CuCl)→ ArCl; →(CuBr)→ ArBr; →(CuCN)→ ArCN; →(H₂O/Δ)→ ArOH; →(HBF₄)→ ArF",note:"Diazonium salts are versatile: Sandmeyer (Cu catalysis): Cl, Br, CN. Without Cu: ArF (Balz-Schiemann: BF₄⁻ then heat), ArH (H₃PO₂), ArOH (H₂O + heat), ArI (KI, no Cu). Prepared at 0-5°C to prevent decomposition."},
          {name:"Coupling Reaction (Diazonium)",eq:"ArN₂⁺ + C₆H₅OH (phenol, alkaline) → Ar-N=N-C₆H₄-OH (azo dye)",note:"Electrophilic attack of weakly electrophilic diazonium ion on activated aromatic (phenol or amine). Coupling occurs ortho/para to -OH or -NH₂. Azo dyes are intensely colored (extended conjugation). Requires alkaline/neutral pH for phenols."}
        ]
      },
      {
        heading: "🟤 Haloalkanes, Alcohols, Phenols & Ethers",
        subtags: "Nucleophilic Sub · Elimination · Lucas Test · Williamson Synthesis",
        importantTopics: [
          "Haloalkanes: C-X bond polarity; C⁺ electrophilic; reactivity: RI > RBr > RCl > RF (bond strength); but F most stable",
          "Alcohols: H-bonding gives high bp; primary (1°), secondary (2°), tertiary (3°)",
          "Lucas test: anhydrous ZnCl₂ + conc. HCl; turbidity (cloudiness) indicates alkyl halide formation; 3° instant, 2° slow, 1° no reaction at RT",
          "Phenols: more acidic than alcohols (pKa~10 vs 16); acidified by resonance of phenoxide ion",
          "Phenol cannot be alkylated with alkyl halide directly (Williamson works for ethers)",
          "Ethers: Williamson synthesis (alkoxide + alkyl halide → ether); cleavage by HI > HBr",
          "Victor Meyer test: distinguishes 1°, 2°, 3° alcohols using P/I₂ then HNO₂"
        ],
        reactions: [
          {name:"Alcohol Oxidation",eq:"1° R-CH₂OH →(PCC/K₂Cr₂O₇)→ RCHO (aldehyde) →(KMnO₄)→ RCOOH | 2° R₂CHOH → R₂C=O (ketone)",note:"PCC (pyridinium chlorochromate) or MnO₂: oxidizes 1° to aldehyde (stops there). K₂Cr₂O₇/H₂SO₄: oxidizes 1° fully to carboxylic acid. 3° alcohols: resistant to oxidation under mild conditions (no α-H available for ketone or carboxyl)."},
          {name:"Dehydration of Alcohols",eq:"R-OH →(H₂SO₄, 170°C)→ alkene (E2, Zaitsev) | →(H₂SO₄, 140°C)→ ether (SN2)",note:"High temperature → alkene (intramolecular dehydration); lower temperature → ether (intermolecular). Reactivity of dehydration: 3°>2°>1°. Follows Zaitsev (more substituted alkene major product)."},
          {name:"Williamson Ether Synthesis",eq:"R-OH + NaH → R-O⁻Na⁺ + H₂ | then: R-O⁻ + R'-X → R-O-R' + X⁻",note:"Strong base (NaH, Na metal) deprotonates alcohol to alkoxide. Alkoxide does SN2 on primary alkyl halide. For unsymmetrical ethers: use alkoxide from branched alcohol + primary halide (to avoid E2 side reaction with 2° or 3° halide)."},
          {name:"Phenol Reactions (Acidic)",eq:"C₆H₅OH + NaOH → C₆H₅ONa + H₂O | but C₆H₅OH does NOT react with NaHCO₃",note:"Phenol (pKa~10) is more acidic than alcohols (pKa~16-18) but weaker than carboxylic acids (pKa~5). Dissolves in NaOH but not NaHCO₃ (distinguishes from RCOOH which dissolves in NaHCO₃ releasing CO₂)."},
          {name:"Ether Cleavage (HI)",eq:"R-O-R' + HI (excess, hot) → RI + R'OH → RI + R'I (with more HI)",note:"HI > HBr > HCl for ether cleavage. Unsymmetrical ethers: I⁻ attacks less hindered side (SN2) or more substituted carbocation (SN1 at 3°). Phenyl ethers: PhOCH₃ + HI → PhOH + CH₃I (attack at CH₃ only; phenol C-O stronger due to resonance)."}
        ]
      },
      {
        heading: "🟡 Carbonyl Compounds: Aldehydes, Ketones & Carboxylic Acids",
        subtags: "Nucleophilic Addition · Named Reactions · Acidity · Derivatives",
        importantTopics: [
          "Carbonyl C is electrophilic (C⁺=O⁻); nucleophiles attack C of carbonyl (addition)",
          "Reactivity of carbonyl: HCHO > RCHO > R₂CO (steric + electronic; aldehydes more reactive than ketones)",
          "Tollens test (silver mirror): only aldehydes react; [Ag(NH₃)₂]⁺ → Ag metal",
          "Fehling's test: Cu²⁺ → Cu₂O (red ppt); aliphatic aldehydes only (not aromatic, not ketones)",
          "Iodoform test: CH₃COR (methyl ketones) and CH₃CHOH give CHI₃↓ (yellow) with I₂/NaOH",
          "Carboxylic acids: H-bonding dimer in gas phase; strong acid (Ka~10⁻⁵); RCOOH > ArCOOH > H₂CO₃ > phenol",
          "α-H of carboxylic acid derivatives: more acidic than alkanes; important in reactions"
        ],
        reactions: [
          {name:"Aldol Condensation",eq:"2CH₃CHO →(NaOH, Δ)→ CH₃CH(OH)CH₂CHO (β-hydroxy aldehyde) →(−H₂O)→ CH₃CH=CHCHO (crotonaldehyde)",note:"Requires α-H. Base generates enolate (α-C nucleophile) which attacks C=O of another molecule. Aldol addition: β-hydroxy carbonyl. Aldol condensation: dehydration follows. Cross-aldol: two different carbonyls; controlled conditions needed."},
          {name:"Cannizzaro Reaction",eq:"2HCHO →(conc. NaOH)→ HCOO⁻Na⁺ + CH₃OH | 2C₆H₅CHO → C₆H₅COO⁻Na⁺ + C₆H₅CH₂OH",note:"Disproportionation of aldehydes without α-H (HCHO, PhCHO, (CH₃)₃CCHO). One molecule oxidized → carboxylate; one reduced → alcohol. Intermolecular hydride transfer via OH⁻. Crossed Cannizzaro possible with HCHO (sacrificial reductant)."},
          {name:"Haloform Reaction (Iodoform Test)",eq:"CH₃COCH₃ + 3I₂ →(NaOH)→ CHI₃↓ (yellow) + CH₃COO⁻Na⁺",note:"Methyl ketones (RCOCH₃), acetaldehyde (CH₃CHO), and secondary alcohols CH₃CHOH-R give positive iodoform test. CHI₃: yellow crystals, characteristic smell. Other haloforms: CHCl₃ (chloroform), CHBr₃ (bromoform) from Cl₂/Br₂."},
          {name:"Wolff-Kishner Reduction",eq:"R₂C=O + H₂NNH₂ →(KOH, ethylene glycol, Δ)→ R₂CH₂ + N₂",note:"Carbonyl → methylene (complete deoxygenation). Alkaline conditions (base + heat). Clemmensen (Zn-Hg, conc. HCl): same result, acidic. Use W-K for acid-sensitive; Clemmensen for base-sensitive substrates."},
          {name:"Acyloin Condensation",eq:"2RCOOC₂H₅ →(Na/ether, dry)→ RCO-CHOHR (α-hydroxy ketone/acyloin)",note:"Two ester molecules reduced by Na metal → acyloin (α-hydroxyketone). Useful for forming medium-sized rings (ring-closing acyloin condensation)."},
          {name:"Hell-Volhard-Zelinsky (HVZ)",eq:"RCH₂COOH + Br₂ →(P, cat.)→ RCH(Br)COOH (α-bromo acid)",note:"α-halogenation of carboxylic acids; requires red P catalyst. Only at α-carbon. Key step in synthesis of α-amino acids via Gabriel synthesis (then substitute Br with NH₂)."},
          {name:"Fischer Esterification & Saponification",eq:"RCOOH + R'OH ⇌ RCOOR' + H₂O (acid cat., Δ) | RCOOR' + NaOH →(Δ)→ RCOONa + R'OH (irreversible)",note:"Esterification: reversible equilibrium; shift right by excess ROH or removing water. Saponification (base hydrolysis): irreversible (carboxylate formed, not free acid). Basis of soap manufacture (vegetable oils/fats + NaOH)."},
          {name:"Decarboxylation",eq:"RCOONa + NaOH →(CaO, Δ, 'soda lime')→ R-H + Na₂CO₃",note:"Soda lime: 3 parts NaOH + 1 part CaO. Used to prepare alkane with one fewer carbon (Dumas method). β-keto acids and malonic acid esters readily decarboxylate on heating (used in malonic ester synthesis)."}
        ]
      },
      {
        heading: "🟢 Amines, Nitrogen Compounds & Biomolecules",
        subtags: "Basicity · Gabriel · Carbylamine · Proteins · Carbohydrates",
        importantTopics: [
          "Amines: basic due to lone pair on N; basicity: aliphatic 3° > 2° > 1° > NH₃ (in gas phase); in water: 2° ≈ 1° > 3° > NH₃ (steric + solvation)",
          "Aniline much less basic (pKb~9) than aliphatic amines (pKb~3-4); lone pair delocalised into ring",
          "Electron-donating groups (−OCH₃, −CH₃) in aniline ring → more basic; withdrawing (−NO₂) → less basic",
          "Gabriel synthesis: phthalimide + K₂CO₃ + RX → N-alkylphthalimide → hydrolysis → 1° amine (no 2°/3° contamination)",
          "Carbylamine reaction: RNH₂ (1° amine) + CHCl₃ + KOH → R-NC (isocyanide, offensive smell) — test for 1° amines only",
          "Carbohydrates: reducing sugars (free aldehyde/ketone or hemiacetal); Tollens/Fehling positive",
          "Mutarotation: α↔β interconversion through open-chain form; optical rotation changes with time",
          "Proteins: peptide bond (−CO−NH−); primary to quaternary structure; denaturation",
          "Nucleic acids: DNA (deoxyribose, ATGC, double helix); RNA (ribose, AUGC, single stranded)"
        ],
        reactions: [
          {name:"Nitration of Aniline (Protection)",eq:"C₆H₅NH₂ + CH₃CO)₂O → C₆H₅NHCOCH₃ (acetanilide) →(HNO₃/H₂SO₄)→ p-NO₂-C₆H₄-NHCOCH₃ →(H₂O/H⁺)→ p-nitroanilne",note:"Direct nitration of aniline not done (oxidized by HNO₃; o/m/p mixture). First protect -NH₂ as acetamide (-NHCOCH₃); then nitrate (mainly p-); then hydrolyze to remove protecting group."},
          {name:"Gabriel Phthalimide Synthesis",eq:"Phthalimide + KOH → K⁺ phthalimide anion + RX (SN2) → N-alkylphthalimide →(hydrazine/H₂O)→ RNH₂ + phthalhydrazide",note:"Selective synthesis of primary amines only. Phthalimide (pKa 8.3) is deprotonated by KOH; N-anion acts as nucleophile. Hydrazinolysis cleaves the imide. Cannot make 2° or 3° amines."},
          {name:"Carbylamine Reaction (Isocyanide Test)",eq:"RNH₂ + CHCl₃ + 3KOH → R-NC (isocyanide/carbylamine) + 3KCl + 3H₂O",note:"Test for primary amines (1° only); foul-smelling isocyanide formed. Secondary and tertiary amines do not give this test. Aryl primary amines (aniline) also give positive test."},
          {name:"Amide Hydrolysis",eq:"RCONH₂ + H₂O →(H⁺ or OH⁻, Δ)→ RCOOH + NH₃ (acid) or RCOONa + NH₃ (base)",note:"Acid hydrolysis: carboxylic acid + ammonium salt. Base hydrolysis: carboxylate + ammonia. Hofmann degradation: RCONH₂ + Br₂ + KOH → RNH₂ (amine with one less C) + CO₂ + KBr + H₂O"},
          {name:"Reducing Sugars",eq:"Glucose + [Ag(NH₃)₂]⁺ → silver mirror (Tollens) | Glucose + Cu²⁺ (Fehling) → Cu₂O↓ (red)",note:"Reducing sugars: have free anomeric OH (hemiacetal form available): glucose, fructose, maltose, lactose. Non-reducing: sucrose, starch, cellulose (no free anomeric OH). Fructose is reducing sugar (though ketose) due to enolization in alkaline medium."},
          {name:"Biuret Test (Proteins)",eq:"Protein + CuSO₄ →(alkali)→ violet/purple color (biuret reaction)",note:"Biuret test: ≥2 peptide bonds needed; violet with CuSO₄/NaOH. Ninhydrin test: free amino acids (purple/blue color; Pro gives yellow). Xanthoproteic test: aromatic amino acids (yellow with HNO₃)."}
        ]
      },
      {
        heading: "🧪 Polymers, Environmental & Practical Organic",
        subtags: "Addition · Condensation · Named Reactions Summary",
        importantTopics: [
          "Addition polymers: chain growth; monomers with C=C double bond; e.g., PE, PVC, Teflon, Polystyrene, Neoprene",
          "Condensation polymers: step growth; monomers with two different functional groups; e.g., Nylon-6,6 (diamine + diacid), Dacron (diol + diacid), Bakelite (phenol + formaldehyde)",
          "Natural polymers: starch/cellulose (glucose monomer), rubber (isoprene), proteins (amino acids), DNA/RNA (nucleotides)",
          "Vulcanization: natural rubber + S → disulfide cross-links → harder, less sticky rubber",
          "Biodegradable polymers: PHBV, nylon-2-nylon-6; non-biodegradable: PVC, polythene",
          "Environmental chemistry: BOD (biochemical oxygen demand); photochemical smog (NO₂+hydrocarbons+UV→O₃+PAN); acid rain (SO₂+NO_x+H₂O)"
        ],
        reactions: [
          {name:"Nylon-6,6 Synthesis",eq:"n H₂N(CH₂)₆NH₂ + n HOOC(CH₂)₄COOH → [-NH-(CH₂)₆-NH-CO-(CH₂)₄-CO-]_n + n H₂O",note:"Condensation polymerization; elimination of H₂O per repeat unit. Hexamethylenediamine + adipic acid. Nylon-6: caprolactam → ring-opening polymerization (no small molecule eliminated). Used in ropes, fibers."},
          {name:"Bakelite (Phenol-Formaldehyde Resin)",eq:"C₆H₅OH + HCHO →(H⁺ or OH⁻, Δ)→ Bakelite (cross-linked 3D network polymer)",note:"First synthetic thermosetting plastic. Phenol reacts with formaldehyde at ortho and para positions → novolac (linear, acid catalyst) or resol (cross-linked, base catalyst). Used in electrical switches, handles."},
          {name:"Addition Polymer Examples",eq:"nCH₂=CH₂ →(Ziegler-Natta)→ (-CH₂-CH₂-)_n (HDPE) | nCF₂=CF₂ → (-CF₂-CF₂-)_n (Teflon/PTFE)",note:"Ziegler-Natta catalyst (TiCl₄/Al(C₂H₅)₃): produces stereoregular polymers (HDPE, isotactic PP). LDPE: free radical; branched. Teflon: extremely chemically inert; non-stick. PVC: nCH₂=CHCl → plasticized with phthalate esters."}
        ]
      }
    ],
    inorganic: [
      {
        heading: "🔴 s-Block: Hydrogen, Alkali & Alkaline Earth Metals",
        subtags: "Li/Na/K · Mg/Ca · Anomalous Behaviour · Water Reactions",
        importantTopics: [
          "Hydrogen: lightest element; H₂ from reaction of metals with acid or water",
          "Anomalous behavior of Li (resembles Mg): small size, high charge density; Li₂CO₃ unstable; LiNO₃ → Li₂O on heating",
          "Na₂O (normal oxide), Na₂O₂ (peroxide, Na+excess O₂), KO₂ (superoxide)",
          "Flame colors: Li=crimson red, Na=yellow, K=lilac/violet, Ca=brick red, Sr=scarlet, Ba=green",
          "Hard water: Ca²⁺, Mg²⁺ ions; temporary (HCO₃⁻, removed by boiling); permanent (SO₄²⁻/Cl⁻, removed by washing soda or ion exchange)",
          "Diagonal relationship: Li-Mg, Be-Al, B-Si (similar charge/radius → similar chemical properties)",
          "Anomalous behavior of Be: resembles Al; BeO is amphoteric; Be(OH)₂ is amphoteric"
        ],
        reactions: [
          {name:"Alkali Metals with Water",eq:"2Na + 2H₂O → 2NaOH + H₂↑ (vigorous) | 2Li + 2H₂O → 2LiOH + H₂↑ (less vigorous) | 2K + 2H₂O → 2KOH + H₂↑ (with fire)",note:"Reactivity: Li<Na<K<Rb<Cs. K: ignites H₂; Cs: explosive. Na: melts and skims on surface. All give MOH + H₂. Stored in kerosene (Na) or liquid paraffin."},
          {name:"Oxides on Heating in O₂",eq:"4Li + O₂ → 2Li₂O (normal oxide) | 2Na + O₂ → Na₂O₂ (peroxide) | K + O₂ → KO₂ (superoxide)",note:"Li: limited supply O₂ → Li₂O; excess → Li₂O₂. Na: primarily peroxide. K, Rb, Cs: superoxide. Li₂O + H₂O → LiOH; Na₂O₂ + H₂O → NaOH + H₂O₂; KO₂ + H₂O → KOH + H₂O₂ + O₂."},
          {name:"Solvay Process (Na₂CO₃)",eq:"NaCl + H₂O + NH₃ + CO₂ → NaHCO₃↓ + NH₄Cl | 2NaHCO₃ →(Δ)→ Na₂CO₃ + H₂O + CO₂",note:"NaHCO₃ precipitates (less soluble than NH₄Cl in cold saturated solution). Calcination gives washing soda (Na₂CO₃·10H₂O). NH₃ recovered: NH₄Cl + Ca(OH)₂ → CaCl₂ + 2NH₃ + 2H₂O. Cannot make K₂CO₃ (KHCO₃ is soluble)."},
          {name:"Lime (Ca) Reactions",eq:"CaCO₃ →(900°C)→ CaO + CO₂ | CaO + H₂O → Ca(OH)₂ + heat | Ca(OH)₂ + CO₂ → CaCO₃↓ + H₂O (milky) →(excess CO₂)→ Ca(HCO₃)₂ (clear)",note:"Limewater test for CO₂: turns milky → clear with excess. CaO (quicklime) + water is highly exothermic. Ca(OH)₂ (slaked lime) used in cement, mortar, water treatment."},
          {name:"Plaster of Paris",eq:"2CaSO₄·2H₂O →(120°C)→ (CaSO₄)₂·H₂O + 3H₂O | (CaSO₄)₂·H₂O + 3H₂O → 2CaSO₄·2H₂O (sets hard)",note:"Heated at 120°C (not 200°C which gives dead burnt/anhydrite, CaSO₄, which doesn't set). On adding water: expands slightly on setting → captures fine detail. Used in orthopaedics, dentistry, moulds."}
        ]
      },
      {
        heading: "🟠 p-Block Elements (Groups 13–18)",
        subtags: "Boron · Carbon · Nitrogen · Oxygen · Halogens · Noble Gases",
        importantTopics: [
          "Group 13: B, Al — B is non-metal (metalloid); Al is metal. B forms covalent compounds; Al forms ionic",
          "Diborane (B₂H₆): banana bonds (3-center 2-electron bonds); Lewis acid; hydroboration reagent",
          "Allotropes of carbon: diamond (sp³, hardest natural), graphite (sp², conductor, lubricant), fullerene C₆₀ (soccer ball)",
          "Group 15 (N, P): nitrogen: N₂ (triple bond, very stable, industrial uses); oxoacids of P and N",
          "Group 16 (O, S): O₃ (ozone): V-shaped (angle 117°), paramagnetic allotrope; SO₃ for H₂SO₄ production",
          "Group 17 (Halogens): X₂ reactivity: F₂ > Cl₂ > Br₂ > I₂; F₂ most electronegative; anomalous F₂",
          "Noble gases: Group 18; xenon forms XeF₂ (linear), XeF₄ (square planar), XeF₆; XeO₃ (trigonal pyramidal)"
        ],
        reactions: [
          {name:"Haber Process (N₂ + H₂)",eq:"N₂ + 3H₂ ⇌ 2NH₃;  ΔH = −92 kJ/mol;  Fe catalyst, 400–500°C, 200 atm",note:"High P favors NH₃ (Δn_gas = −2); lower T thermodynamically favorable but slow; compromise at 400-500°C. Fe (promoted with K₂O and Al₂O₃) is catalyst. NH₃ liquefied and removed to shift equilibrium."},
          {name:"Ostwald Process (HNO₃)",eq:"4NH₃ + 5O₂ →(Pt/Rh gauze, 900°C)→ 4NO + 6H₂O | 2NO + O₂ → 2NO₂ | 3NO₂ + H₂O → 2HNO₃ + NO↑",note:"Step 1: Catalytic oxidation of NH₃. Step 2: Oxidation of NO (at room temperature). Step 3: Absorption of NO₂ in water. Conc. HNO₃ (68%); fuming HNO₃ (98%)."},
          {name:"Contact Process (H₂SO₄)",eq:"S + O₂ → SO₂ | 2SO₂ + O₂ ⇌ 2SO₃ →(V₂O₅, 450°C, 2 atm)→ | SO₃ + H₂SO₄ → H₂S₂O₇ →(H₂O)→ 2H₂SO₄",note:"SO₃ absorbed in H₂SO₄ (not water—forms corrosive mist). Gives oleum (H₂S₂O₇, fuming sulfuric acid). V₂O₅ catalyst; regenerated in process. Final: dilute oleum with water."},
          {name:"Chlorine Reactions",eq:"Cl₂ + H₂O ⇌ HCl + HOCl (hypochlorous acid) | Cl₂ + 2NaOH →(cold, dil.)→ NaCl + NaOCl + H₂O (bleach) | Cl₂ + 2NaOH →(hot, conc.)→ NaCl + NaClO₃ + H₂O",note:"Chlorine water: Cl₂ disproportionates to HCl + HOCl. HOCl → HCl + [O] (nascent oxygen bleaches). Cold NaOH: hypochlorite (NaOCl, bleach). Hot NaOH: chlorate (NaClO₃). Bleaching powder: Ca(OCl)₂.CaCl₂."},
          {name:"Fluorine Anomalous Behaviour",eq:"2F₂ + 2H₂O → O₂ + 4HF | F₂ + 2NaOH → 2NaF + O₂ + H₂O (F₂ oxidizes OH⁻!)",note:"F₂ is unique: only halogen to oxidize water. No positive oxidation states (most electronegative, no d-orbitals). HF: weak acid despite small bond length (strong H-bonding, pKa=3.2). F₂ forms IF₇ (highest fluoride of I)."},
          {name:"Noble Gas Compounds",eq:"Xe + F₂ →(Ni vessel, dark, 400°C)→ XeF₂ (linear) | Xe + 2F₂ → XeF₄ (square planar) | Xe + 3F₂ → XeF₆ (distorted octahedral)",note:"XeF₂: 3 lone pairs on Xe, linear shape. XeF₄: 2 lone pairs, square planar. XeF₆: 1 lone pair, distorted octahedral. Hydrolysis: XeF₂ + H₂O → Xe + 2HF + ½O₂; XeF₄ → XeO₃ + Xe; XeO₃ is explosive."}
        ]
      },
      {
        heading: "🔵 d & f Block Elements",
        subtags: "Transition Metals · Variable Oxidation State · KMnO₄ · K₂Cr₂O₇",
        importantTopics: [
          "Transition metals: d-block; partially filled d-orbitals in atom or common ion",
          "Properties due to d-orbitals: variable OS, colored ions, paramagnetic, catalytic activity, complex formation",
          "Colored ions: due to d-d transitions (absorption of visible light); color = complementary color",
          "Magnetic properties: n unpaired electrons → μ = √(n(n+2)) BM (spin-only formula)",
          "Common oxidation states: Mn: +2,+4,+7; Cr: +2,+3,+6; Fe: +2,+3; Cu: +1,+2; Co: +2,+3",
          "Lanthanoid contraction: similar size of 4d and 5d metals in same group (Zr≈Hf); due to poor d/f shielding",
          "KMnO₄: acidic (Mn⁷⁺→Mn²⁺, pink→colorless); neutral (→MnO₂, brown); alkaline (→MnO₄²⁻, green)"
        ],
        reactions: [
          {name:"KMnO₄ in Different Media",eq:"MnO₄⁻ + 8H⁺ + 5e⁻ → Mn²⁺ + 4H₂O (acidic, E°=+1.51V) | MnO₄⁻ + 2H₂O + 3e⁻ → MnO₂ + 4OH⁻ (neutral/alkaline)",note:"Acidic: pink→colorless (Mn²⁺). Neutral: brown MnO₂ precipitate. Alkaline: green manganate (MnO₄²⁻). Oxidizes: Fe²⁺→Fe³⁺, C₂O₄²⁻→CO₂, I⁻→I₂, SO₃²⁻→SO₄²⁻, Cl⁻ (in acidic). Self-indicator in titrations."},
          {name:"K₂Cr₂O₇ Reactions",eq:"Cr₂O₇²⁻ + 14H⁺ + 6e⁻ → 2Cr³⁺ + 7H₂O | Cr₂O₇²⁻ (orange) + 2OH⁻ ⇌ 2CrO₄²⁻ (yellow) + H₂O",note:"Orange dichromate ⇌ yellow chromate (pH-dependent equilibrium). Oxidizes: Fe²⁺→Fe³⁺, I⁻→I₂, alcohols→aldehydes/acids. K₂Cr₂O₇ prepared from chrome iron ore: FeCr₂O₄ → Na₂CrO₄ → K₂Cr₂O₇."},
          {name:"Thermite Reaction",eq:"Fe₂O₃ + 2Al → Al₂O₃ + 2Fe;  ΔH ≈ −850 kJ/mol",note:"Aluminothermy: Al reduces metal oxide; produces >2500°C. Used for welding railway tracks (thermite welding). Also: Mn₃O₄ + 8Al → 4Al₂O₃ + 3Mn; Cr₂O₃ + 2Al → Al₂O₃ + 2Cr (for pure Cr)."},
          {name:"Copper Chemistry",eq:"Cu + 4HNO₃(conc.) → Cu(NO₃)₂ + 2NO₂ + 2H₂O | 3Cu + 8HNO₃(dil.) → 3Cu(NO₃)₂ + 2NO + 4H₂O | Cu + 2H₂SO₄(conc., hot) → CuSO₄ + SO₂ + 2H₂O",note:"Cu is below H in electrochemical series: doesn't react with HCl/dilute H₂SO₄. Conc. HNO₃: NO₂ (brown). Dilute HNO₃: NO (colorless). Hot conc. H₂SO₄: SO₂. CuSO₄ + KI → Cu₂I₂ + I₂ + K₂SO₄ (titration basis)."}
        ]
      },
      {
        heading: "🟣 Coordination Chemistry",
        subtags: "Ligands · IUPAC · CFSE · Isomerism · Applications",
        importantTopics: [
          "Coordination compound: central metal ion + ligands (Lewis bases donating e⁻ pair)",
          "Coordination number: number of ligand donor atoms around metal",
          "Monodentate: one donor atom (Cl⁻, NH₃, H₂O, CN⁻). Bidentate: two (en, ox²⁻). Polydentate: EDTA (hexadentate)",
          "IUPAC naming: anionic ligands end in -o; cationic complex: cation before anion; ligands in alphabetical order; Roman numeral for OS",
          "EAN rule: 18-electron rule for transition metal complexes (stability)",
          "Crystal Field Theory: Δo (octahedral) > Δt (tetrahedral, ~4/9 Δo); t₂g and eg splitting",
          "High-spin (weak field ligands: H₂O, F⁻, Cl⁻): maximum unpaired e⁻; Low-spin (strong: CN⁻, CO, en): minimum unpaired",
          "Spectrochemical series: I⁻ < Br⁻ < Cl⁻ < F⁻ < OH⁻ < H₂O < NH₃ < en < NO₂⁻ < CN⁻ < CO"
        ],
        reactions: [
          {name:"Important Coordination Compounds",eq:"[Cu(NH₃)₄]²⁺ (tetraamminecopper(II), deep blue) | [Fe(CN)₆]⁴⁻ (hexacyanoferrate(II)) | cis-[Pt(NH₃)₂Cl₂] (cisplatin, anticancer) | [Co(NH₃)₆]Cl₃ (hexaamminecobalt(III) chloride)",note:"Cisplatin: square planar Pt(II) complex; cross-links DNA strands → cell death. Cis (square planar): same groups adjacent; trans: opposite. EDTA: forms 5 chelate rings with metal; very stable; used in heavy metal poisoning treatment."},
          {name:"Stability of Complexes",eq:"Chelate effect: [Ni(en)₃]²⁺ >> [Ni(NH₃)₆]²⁺ (stability); K_f increases with chelation",note:"Chelate rings (5- or 6-membered) greatly increase stability (entropy effect: polydentate releases more water → ΔS positive → favourable ΔG). Strong field ligands → large Δo → low spin → extra CFSE → more stable."},
          {name:"Organometallic & Industrial Applications",eq:"Ferrocene: Fe(C₅H₅)₂ (sandwich compound) | Zeise's salt: K[Pt(C₂H₄)Cl₃] (first organometallic alkene complex) | Wilkinson's catalyst: RhCl(PPh₃)₃ (for homogeneous hydrogenation)",note:"Hemoglobin: Fe²⁺ in porphyrin ring; O₂ carrier. Chlorophyll: Mg²⁺ in porphyrin; photosynthesis. Vitamin B₁₂: Co³⁺. Carboplatin: Pt-based anticancer. EDTA: antidote for Pb²⁺, Hg²⁺ poisoning."}
        ]
      },
      {
        heading: "🔍 Qualitative Analysis & Practical Chemistry",
        subtags: "Salt Analysis · Confirmatory Tests · Flame Tests · Titrations",
        importantTopics: [
          "Flame test: Li=crimson, Na=yellow, K=lilac, Ca=brick red, Sr=scarlet, Ba=green, Cu=blue-green",
          "Carbonate test: HCl + CO₃²⁻ → CO₂ (turns limewater milky). Sulphide: H₂S (smell of rotten egg)",
          "Nitrate test (ring test): FeSO₄ + HNO₃ + conc. H₂SO₄ → brown ring (FeSO₄·NO complex)",
          "Ferric ion: Fe³⁺ + SCN⁻ → blood red [Fe(SCN)]²⁺. Fe²⁺ + K₃[Fe(CN)₆] → blue (Turnbull's blue)",
          "Halide tests: AgNO₃; AgCl (white, soluble in NH₃), AgBr (pale yellow, partially soluble), AgI (yellow, insoluble in NH₃)",
          "Borax bead test: NaBO₂ + metal oxide → colored bead; Co=blue, Cu=green, Ni=brown, Mn=violet",
          "Lassaigne test (organic N/S/halogen): fuse with Na → NaCN (N), Na₂S (S), NaCl/NaBr/NaI (halogens)"
        ],
        reactions: [
          {name:"Brown Ring Test (NO₃⁻)",eq:"FeSO₄ + NO (from HNO₃) → [Fe(NO)]SO₄ (brown ring at interface with conc. H₂SO₄)",note:"Procedure: add FeSO₄ solution + HNO₃; carefully add conc. H₂SO₄ along wall. Brown ring at junction = NO₃⁻ confirmed. NO₃⁻ oxidizes Fe²⁺ → Fe³⁺; NO formed → complex with excess Fe²⁺."},
          {name:"Silver Halide Tests",eq:"Cl⁻: AgCl (white, soluble in dil. NH₃ and conc. NH₃) | Br⁻: AgBr (pale yellow, soluble only in conc. NH₃) | I⁻: AgI (yellow, insoluble in NH₃)",note:"Add AgNO₃ → precipitate → add NH₃ to distinguish. HNO₃ acidified AgNO₃: prevents false +ve. Chlorowater + CCl₄ + KBr → brown/orange (Br₂) layer; with KI → violet (I₂) layer."},
          {name:"Iodometric Titrations",eq:"K₂Cr₂O₇ + KI + H₂SO₄ → Cr³⁺ + I₂ | I₂ + Na₂S₂O₃ → NaI + Na₂S₄O₆ (sodium tetrathionate)",note:"Cr₂O₇²⁻ oxidizes I⁻ → I₂; I₂ then titrated with Na₂S₂O₃ (hypo) with starch indicator (blue → colourless = endpoint). 1 mol Cr₂O₇²⁻ ≡ 3 mol I₂ ≡ 6 mol Na₂S₂O₃. Used for Cu²⁺, H₂O₂, etc."},
          {name:"EDTA Complexometric Titration",eq:"M²⁺ + H₂Y²⁻ (EDTA) → [MY]²⁻ + 2H⁺ | at endpoint: Eriochrome black T changes wine red → blue",note:"Titrate Ca²⁺/Mg²⁺ (water hardness) at pH 10 with EDTA; Eriochrome Black T indicator. Metal-indicator complex (red) → free indicator (blue) at endpoint. EDTA: 1:1 with all metals regardless of charge."}
        ]
      }
    ]
  },
  mathematics: [
    {
      heading: "∑ Calculus — Limits & Differentiation",
      subtags: "Standard Limits · Derivatives · Applications",
      importantTopics: [
        "Standard limits: lim(x→0) sinx/x = 1; lim(x→0) (1+x)^(1/x) = e",
        "Continuity and differentiability (not all continuous functions are differentiable)",
        "Chain rule, product rule, quotient rule",
        "Logarithmic differentiation for x^x type",
        "Application: maxima, minima, tangents, normals",
        "L'Hôpital's rule for 0/0 and ∞/∞ forms",
        "Rolle's theorem and Mean Value Theorem"
      ],
      formulas: [
        {
          name: "Key Derivatives",
          expr: "d/dx(xⁿ)=nxⁿ⁻¹; d/dx(eˣ)=eˣ; d/dx(ln x)=1/x; d/dx(sinx)=cosx; d/dx(tan⁻¹x)=1/(1+x²)",
          explain: "Memorize these standard derivatives. For composite functions, apply chain rule: d/dx[f(g(x))] = f'(g(x))·g'(x).",
          vars: ["d/dx = derivative operator", "eˣ = exponential function", "ln x = natural logarithm"]
        },
        {
          name: "L'Hôpital's Rule",
          expr: "lim f(x)/g(x) = lim f'(x)/g'(x)  [when 0/0 or ∞/∞]",
          explain: "Differentiate numerator and denominator separately when limit gives indeterminate form. Apply repeatedly if needed.",
          vars: ["f(x), g(x) = functions where g(x)→0 as x→a", "f'(x), g'(x) = their derivatives"]
        }
      ]
    },
    {
      heading: "∫ Integral Calculus",
      subtags: "Indefinite · Definite · Area · Volume",
      importantTopics: [
        "Standard integrals: ∫xⁿ, ∫eˣ, ∫1/x, ∫sinx, ∫cosx",
        "Integration by substitution and by parts (ILATE rule)",
        "Definite integral as area under curve",
        "Area between two curves",
        "Definite integral properties (odd/even functions, symmetry)",
        "Fundamental Theorem of Calculus"
      ],
      formulas: [
        {
          name: "Key Integrals",
          expr: "∫xⁿdx=xⁿ⁺¹/(n+1)+C; ∫eˣdx=eˣ+C; ∫1/x dx=ln|x|+C; ∫sinx dx=-cosx+C",
          explain: "Standard indefinite integrals. Always add constant C for indefinite. For ∫1/x: remember absolute value in log.",
          vars: ["C = constant of integration", "n ≠ -1 for the power rule"]
        },
        {
          name: "Integration by Parts (ILATE)",
          expr: "∫u·dv = uv - ∫v·du",
          explain: "Choose u by ILATE order: Inverse trig > Log > Algebraic > Trig > Exponential. Repeated application for ∫eˣsin(x)dx etc.",
          vars: ["u = function chosen as first (higher in ILATE)", "dv = remaining part including dx"]
        }
      ]
    },
    {
      heading: "📐 Coordinate Geometry",
      subtags: "Lines · Circles · Conics · Parabola · Ellipse",
      importantTopics: [
        "Straight line: slope-intercept, point-slope, intercept forms",
        "Circle: standard and general forms, tangent conditions",
        "Parabola: y²=4ax (standard); focus, directrix, tangent, normal",
        "Ellipse: x²/a²+y²/b²=1; eccentricity e = c/a < 1",
        "Hyperbola: x²/a²-y²/b²=1; eccentricity e = c/a > 1",
        "Pair of tangents, chord of contact, pole and polar"
      ],
      formulas: [
        {
          name: "Circle",
          expr: "(x-h)²+(y-k)²=r²;  general: x²+y²+Dx+Ey+F=0; centre(-D/2,-E/2)",
          explain: "Equation of circle with center (h,k) and radius r. In general form, identify center by completing the square.",
          vars: ["(h,k) = center", "r = radius", "D, E, F = coefficients in general form"]
        },
        {
          name: "Parabola Standard Forms",
          expr: "y²=4ax: focus(a,0), dir x=-a;  x²=4ay: focus(0,a), dir y=-a",
          explain: "Parabola: equidistant from focus and directrix. Latus rectum = 4a (chord through focus perpendicular to axis).",
          vars: ["a = distance from vertex to focus (m)", "Latus rectum = 4a"]
        },
        {
          name: "Ellipse & Hyperbola",
          expr: "Ellipse: c²=a²-b²; e=c/a<1;  Hyperbola: c²=a²+b²; e=c/a>1",
          explain: "Ellipse: sum of distances from foci = 2a. Hyperbola: difference = 2a. Parabola: e=1 (one focus, one directrix).",
          vars: ["a = semi-major axis", "b = semi-minor axis", "c = distance from center to focus", "e = eccentricity"]
        }
      ]
    },
    {
      heading: "🎲 Algebra — Matrices, Complex Numbers, Sequences",
      subtags: "Matrices · Determinants · Complex · AP/GP · Binomial",
      importantTopics: [
        "Matrix operations: addition, multiplication, transpose, inverse",
        "Determinant properties and applications (Cramer's rule)",
        "Complex numbers: modulus, argument, polar form, De Moivre's theorem",
        "Cube roots of unity: 1 + ω + ω² = 0",
        "AP: nth term = a+(n-1)d; GP: nth term = arⁿ⁻¹",
        "Binomial theorem and Pascal's triangle",
        "AM ≥ GM ≥ HM (with equality iff all terms equal)"
      ],
      formulas: [
        {
          name: "Determinant & Cramer's Rule",
          expr: "det(A) = ad-bc (2×2);  AX=B: X = A⁻¹B if det(A)≠0",
          explain: "Unique solution exists when det(A) ≠ 0 (non-singular matrix). Use Cramer's rule for 2×2 and 3×3 systems.",
          vars: ["det(A) = determinant", "A⁻¹ = inverse matrix", "X = column of unknowns", "B = column of constants"]
        },
        {
          name: "AP & GP Formulas",
          expr: "AP: Sₙ=n/2·[2a+(n-1)d];  GP: Sₙ=a(rⁿ-1)/(r-1);  S∞=a/(1-r) for |r|<1",
          explain: "AP: constant difference d. GP: constant ratio r. Infinite GP sum converges only when |r| < 1.",
          vars: ["a = first term", "d = common difference (AP)", "r = common ratio (GP)", "n = number of terms"]
        },
        {
          name: "Binomial Theorem",
          expr: "(a+b)ⁿ = Σ ⁿCᵣ·aⁿ⁻ʳ·bʳ;  (r+1)th term = ⁿCᵣ·aⁿ⁻ʳ·bʳ",
          explain: "ⁿCᵣ = n!/(r!(n-r)!) = coefficient. For |x|<1: (1+x)ⁿ = 1 + nx + n(n-1)x²/2! + ... (infinite expansion).",
          vars: ["a, b = terms", "n = power (positive integer)", "ⁿCᵣ = binomial coefficient", "r = term index (0 to n)"]
        }
      ]
    },
    {
      heading: "📊 Probability & Statistics",
      subtags: "Bayes · Distributions · Mean · Variance",
      importantTopics: [
        "Classical, empirical, and axiomatic probability",
        "Conditional probability: P(A|B) = P(A∩B)/P(B)",
        "Bayes' theorem: posterior probability",
        "Binomial distribution: B(n, p)",
        "Mean, variance, standard deviation",
        "Random variable: discrete and continuous"
      ],
      formulas: [
        {
          name: "Bayes' Theorem",
          expr: "P(A|B) = P(B|A)·P(A) / P(B)",
          explain: "Updates probability of A given new evidence B. P(A) = prior; P(A|B) = posterior. Sum of P(Aᵢ)P(B|Aᵢ) = P(B).",
          vars: ["P(A|B) = probability of A given B (posterior)", "P(B|A) = likelihood", "P(A) = prior probability of A", "P(B) = total probability of evidence"]
        },
        {
          name: "Binomial Distribution",
          expr: "P(X=r) = ⁿCᵣ·pʳ·qⁿ⁻ʳ;  Mean=np;  Variance=npq",
          explain: "X = number of successes in n independent trials, each with probability p of success. q = 1-p.",
          vars: ["n = number of trials", "p = probability of success", "q = 1-p", "r = number of successes"]
        }
      ]
    },
    {
      heading: "📐 Trigonometry & 3D Geometry",
      subtags: "Identities · Inverse Trig · Vectors · 3D",
      importantTopics: [
        "Compound angle and double angle formulas",
        "General solutions of trigonometric equations",
        "Inverse trigonometric functions and their ranges",
        "Sine rule, Cosine rule for triangles",
        "Dot product, cross product of vectors",
        "3D: direction cosines, equation of line & plane"
      ],
      formulas: [
        {
          name: "Compound Angle Formulas",
          expr: "sin(A±B)=sinAcosB±cosAsinB;  cos(A±B)=cosAcosB∓sinAsinB;  tan(A±B)=(tanA±tanB)/(1∓tanAtanB)",
          explain: "Fundamental formulas for angle addition/subtraction. Derive double angle by setting B=A: sin2A=2sinAcosA; cos2A=cos²A-sin²A.",
          vars: ["A, B = angles"]
        },
        {
          name: "Dot & Cross Product",
          expr: "a⃗·b⃗=|a||b|cosθ=aₓbₓ+aᵧbᵧ+a_zb_z;  |a⃗×b⃗|=|a||b|sinθ",
          explain: "Dot product: scalar; zero if perpendicular. Cross product: vector (normal to both); zero if parallel; magnitude = area of parallelogram.",
          vars: ["a⃗, b⃗ = vectors", "θ = angle between them", "aₓ, aᵧ, a_z = components of a⃗"]
        }
      ]
    },
    // ── DIFFERENTIAL EQUATIONS ──
    {
      heading: "📈 Differential Equations",
      subtags: "Variable Separable · Linear · Homogeneous · Formation · Applications",
      importantTopics: [
        "Order = highest derivative present; Degree = power of highest derivative (when rationalized)",
        "Variable separable: f(x)dx = g(y)dy → integrate both sides",
        "Homogeneous DE: f(x,y) = xⁿ·F(y/x); substitute y = vx → separable",
        "Linear first order: dy/dx + P(x)y = Q(x); Integrating Factor μ = e^∫P dx",
        "Exact DE: M dx + N dy = 0; exact if ∂M/∂y = ∂N/∂x",
        "Applications: exponential growth/decay (dP/dt = kP → P = P₀eᵏᵗ), Newton's law of cooling, orthogonal trajectories",
        "Bernoulli equation: dy/dx + P(x)y = Q(x)yⁿ; substitute v = y¹⁻ⁿ → linear"
      ],
      formulas: [
        {
          name: "Linear First Order DE Solution",
          expr: "dy/dx + Py = Q  →  y·(IF) = ∫Q·(IF) dx + C;  IF = e^(∫P dx)",
          explain: "Multiply both sides by IF. LHS becomes d/dx[y·IF]. Integrate RHS. Most common DE type in JEE. IF must be computed first from P(x).",
          vars: ["P(x), Q(x) = functions of x only", "IF = Integrating Factor = e^(∫P dx)", "Solution: y·e^(∫P dx) = ∫Q·e^(∫P dx) dx + C"]
        },
        {
          name: "Key DE Types Summary",
          expr: "Variable sep: ∫f(y)dy = ∫g(x)dx | Homogeneous: v=y/x, y=vx | Linear: IF method | Exact: ∂M/∂y = ∂N/∂x",
          explain: "Identify type first. Variable separable: all y terms one side, all x terms other. Exact: potential function F exists s.t. dF = M dx + N dy. Applications: always set up as dP/dt = kP or similar.",
          vars: ["Growth/Decay: P = P₀eᵏᵗ (k>0: growth; k<0: decay)", "Newton cooling: dT/dt = k(T−T₀) → T = T₀ + (Tᵢ−T₀)eᵏᵗ", "Half-life: t₁/₂ = ln2/k"]
        }
      ]
    },
    // ── PERMUTATIONS & COMBINATIONS ──
    {
      heading: "🎯 Permutations, Combinations & Counting",
      subtags: "nPr · nCr · Binomial · Derangement · Multinomial",
      importantTopics: [
        "Fundamental Principle of Counting: m × n (AND); m + n (OR)",
        "Permutation ⁿPᵣ: arrangement of r items from n distinct items (order matters)",
        "Combination ⁿCᵣ: selection of r items from n (order doesn't matter); ⁿCᵣ = ⁿPᵣ/r!",
        "Circular permutation: (n−1)! ways (necklace: (n−1)!/2 if flipping allowed)",
        "Permutations with identical objects: n!/(p!q!r!) where p,q,r are repetition counts",
        "Number of subsets of n-element set: 2ⁿ (including empty set)",
        "Division into groups: dividing 2n into two equal groups: (2n)!/(n!·n!·2!) if groups are identical",
        "Inclusion-Exclusion: |A∪B∪C| = |A|+|B|+|C| − |A∩B| − |B∩C| − |A∩C| + |A∩B∩C|"
      ],
      formulas: [
        {
          name: "Permutation & Combination Formulas",
          expr: "ⁿPᵣ = n!/(n−r)! | ⁿCᵣ = n!/[r!(n−r)!] | ⁿCᵣ = ⁿCₙ₋ᵣ | ⁿCᵣ + ⁿCᵣ₋₁ = ⁿ⁺¹Cᵣ (Pascal)",
          explain: "ⁿCᵣ = nCn−r (symmetry property). Pascal's rule: used to build Pascal's triangle. ⁿC₀ = ⁿCₙ = 1. ⁿC₁ = n. Sum of all ⁿCᵣ = 2ⁿ.",
          vars: ["n = total items", "r = items chosen/arranged", "0! = 1 (by definition)", "n! = n×(n-1)×...×1"]
        },
        {
          name: "Key Counting Results",
          expr: "Circular: (n−1)! | Identical objects: n!/(p!q!r!) | Zero digits: (n−1)×n^(r−1) | At least one: Total − None",
          explain: "Circular permutation: fix one person, arrange rest. Necklace: divide by 2 (flip symmetry). 'At least one' problems: complement method is fastest. Distribute n identical to r groups: ⁿ⁺ʳ⁻¹Cᵣ₋₁ (stars and bars).",
          vars: ["Derangement D(n) = n![1−1/1!+1/2!−...+(−1)ⁿ/n!]", "D(3) = 2, D(4) = 9, D(5) = 44", "Stars & bars: n identical into r bins: ⁿ⁺ʳ⁻¹Cᵣ₋₁"]
        }
      ]
    },
    // ── VECTORS (DEDICATED) ──
    {
      heading: "🔷 Vectors & 3D Geometry",
      subtags: "Dot · Cross · Triple Product · Lines · Planes",
      importantTopics: [
        "Vector: magnitude + direction; position vector OP⃗ = r⃗; unit vector â = a⃗/|a⃗|",
        "Section formula: P divides AB in m:n internally: P = (mb⃗ + na⃗)/(m+n)",
        "Dot product: a⃗·b⃗ = |a||b|cosθ = aₓbₓ+aᵧbᵧ+a_zb_z; projection = (a⃗·b⃗)/|b⃗|",
        "Cross product: a⃗×b⃗ = |a||b|sinθ n̂; magnitude = area of parallelogram; a⃗×b⃗ ⊥ both",
        "Scalar triple product [a b c] = a⃗·(b⃗×c⃗) = volume of parallelepiped; [a b c] = 0 iff coplanar",
        "Direction cosines: l = cosα, m = cosβ, n = cosγ; l²+m²+n² = 1",
        "Line: (r⃗−a⃗) = λb⃗; Cartesian: (x−x₁)/l = (y−y₁)/m = (z−z₁)/n",
        "Plane: r⃗·n̂ = d (normal form); ax+by+cz+d = 0; distance from point = |ax₁+by₁+cz₁+d|/√(a²+b²+c²)"
      ],
      formulas: [
        {
          name: "Dot & Cross Product",
          expr: "a⃗·b⃗ = |a||b|cosθ | a⃗×b⃗ = |a||b|sinθ n̂ | |a⃗×b⃗|² = |a⃗|²|b⃗|² − (a⃗·b⃗)²",
          explain: "Perpendicular vectors: dot product = 0. Parallel vectors: cross product = 0⃗. |a⃗×b⃗| = area of parallelogram with sides a⃗, b⃗. Triangle area = ½|a⃗×b⃗|.",
          vars: ["î×ĵ = k̂; ĵ×k̂ = î; k̂×î = ĵ (cyclic)", "î×î = 0, ĵ×ĵ = 0, k̂×k̂ = 0", "Cross product: determinant of 3×3 matrix"]
        },
        {
          name: "Lines & Planes in 3D",
          expr: "Angle between lines: cosθ = |l₁l₂+m₁m₂+n₁n₂| | Perpendicular lines: l₁l₂+m₁m₂+n₁n₂=0 | Distance point to plane: |ax₀+by₀+cz₀+d|/√(a²+b²+c²)",
          explain: "Skew lines: neither parallel nor intersecting; shortest distance = |[(b₁⃗−a₁⃗)·(d₁⃗×d₂⃗)]|/|d₁⃗×d₂⃗|. Two planes: angle = angle between normals. Line ∥ to plane: direction⊥normal.",
          vars: ["Shortest dist (skew lines): |(a₂−a₁)·(b₁×b₂)| / |b₁×b₂|", "Coplanarity of two lines: [(a₂−a₁) b₁ b₂] = 0", "Foot of perpendicular: use parametric + dot product = 0"]
        }
      ]
    },
    // ── QUADRATIC EQUATIONS & POLYNOMIALS ──
    {
      heading: "🔢 Quadratic Equations & Theory of Equations",
      subtags: "Discriminant · Vieta's · Nature of Roots · Graph · Inequalities",
      importantTopics: [
        "Quadratic: ax² + bx + c = 0; roots α,β from quadratic formula x = (−b ± √D)/2a",
        "Discriminant D = b²−4ac: D>0 (real distinct), D=0 (real equal), D<0 (complex conjugate pair)",
        "Vieta's formulas: α+β = −b/a; αβ = c/a",
        "For integer/rational roots: D must be perfect square",
        "Sum of roots α+β = −b/a; product αβ = c/a (use to build quadratic: x²−(sum)x+(product)=0)",
        "Graph of y=ax²+bx+c: parabola; vertex at x=−b/2a; opens up if a>0, down if a<0",
        "Conditions: both roots positive (α+β>0 and αβ>0 and D≥0)",
        "Location of roots: if f(k) = 0 and f(−k) have same/opposite sign (between/both sides)"
      ],
      formulas: [
        {
          name: "Quadratic Formula & Discriminant",
          expr: "x = (−b ± √(b²−4ac)) / 2a | D = b²−4ac | vertex: (−b/2a, −D/4a)",
          explain: "Vertex form: a(x−h)²+k where h=−b/2a, k=c−b²/4a. Maximum/minimum value at vertex. Range of y: [−D/4a, ∞) if a>0 or (−∞, −D/4a] if a<0.",
          vars: ["D > 0: two real distinct roots", "D = 0: one repeated real root (−b/2a)", "D < 0: complex conjugate roots (no real roots)", "Sum=−b/a; Product=c/a"]
        },
        {
          name: "Common Polynomial Identities",
          expr: "α³+β³ = (α+β)³ − 3αβ(α+β) | α²+β² = (α+β)² − 2αβ | α−β = √((α+β)²−4αβ) = √D/|a|",
          explain: "These allow expressing symmetric functions of roots in terms of sum (S) and product (P). Cubic: sum of roots = −b/a; sum of products = c/a; product = −d/a. Always compute S=α+β and P=αβ first.",
          vars: ["Cubic ax³+bx²+cx+d=0: α+β+γ=−b/a; αβ+βγ+γα=c/a; αβγ=−d/a", "Condition for common root: eliminate x using resultant", "Conjugate root theorem: complex roots come in conjugate pairs for real coefficients"]
        }
      ]
    },
    // ── SETS, RELATIONS & FUNCTIONS ──
    {
      heading: "🗂️ Sets, Relations, Functions & Inverse",
      subtags: "Domain · Range · Composition · Inverse · Odd/Even · Periodic",
      importantTopics: [
        "Set operations: A∪B, A∩B, A−B (difference), A' (complement); De Morgan: (A∪B)'=A'∩B'",
        "Cartesian product: A×B = {(a,b): a∈A, b∈B}; |A×B| = |A|×|B|",
        "Relation: subset of A×B; Equivalence relation: reflexive + symmetric + transitive",
        "Function types: injective/one-one (f(a)=f(b)→a=b); surjective/onto (range=codomain); bijective (both)",
        "Composite function: (f∘g)(x) = f(g(x)); domain = domain of g where g(x) is in domain of f",
        "Inverse function exists only if f is bijective; f⁻¹ has domain = range of f",
        "Even function: f(−x)=f(x); graph symmetric about y-axis; Odd: f(−x)=−f(x); symmetric about origin",
        "Periodic: f(x+T)=f(x); sinx, cosx: 2π; tanx: π; |sinx|: π; {x}: 1"
      ],
      formulas: [
        {
          name: "Domain & Range Quick Reference",
          expr: "√f(x): f(x)≥0 | log f(x): f(x)>0 | 1/f(x): f(x)≠0 | sin⁻¹(x): x∈[−1,1], range [−π/2,π/2]",
          explain: "Domain: find all x where expression is defined. For composite domain: both conditions must hold. cos⁻¹: domain [−1,1], range [0,π]. tan⁻¹: domain ℝ, range (−π/2,π/2).",
          vars: ["sin⁻¹ + cos⁻¹ = π/2 (for x∈[−1,1])", "tan⁻¹x + cot⁻¹x = π/2", "sin⁻¹(−x) = −sin⁻¹x (odd function)", "cos⁻¹(−x) = π − cos⁻¹x"]
        },
        {
          name: "Modulus & Greatest Integer Function",
          expr: "|x| = x if x≥0, −x if x<0 | [x] = greatest integer ≤ x | {x} = x−[x] (fractional part)",
          explain: "Graph of |x−a|: V-shape with vertex at (a,0). [x] is staircase function (left-continuous). {x} is sawtooth, period 1. Key: [x]+[−x] = 0 if x∈Z, else = −1.",
          vars: ["|x| ≤ a ↔ −a ≤ x ≤ a", "|x| ≥ a ↔ x ≤ −a or x ≥ a", "[x+n] = [x]+n for integer n", "{x}+{−x} = 0 if integer, else = 1"]
        }
      ]
    }

  ],
  biology: [
    // ── UNIT 1: DIVERSITY IN LIVING WORLD ──
    {
      heading: "🌍 Unit 1 — Diversity in Living World",
      subtags: "The Living World · Biological Classification · Plant Kingdom · Animal Kingdom",
      importantTopics: [
        "Taxonomic hierarchy: Kingdom → Phylum → Class → Order → Family → Genus → Species (KPCOFGS)",
        "Binomial nomenclature (Carolus Linnaeus): genus capitalized, species lowercase, italicized",
        "Five kingdom classification (R.H. Whittaker): Monera, Protista, Fungi, Plantae, Animalia",
        "Monera: prokaryotes; cell wall of peptidoglycan; includes Bacteria & Cyanobacteria",
        "Viruses: non-cellular, obligate intracellular parasites; TMV (first virus discovered)",
        "Plant Kingdom: Algae → Bryophytes → Pteridophytes → Gymnosperms → Angiosperms",
        "Animal Kingdom: 9 key phyla — Porifera, Coelenterata, Platyhelminthes, Nematoda, Annelida, Arthropoda, Mollusca, Echinodermata, Chordata",
        "Coelom types: Acoelomate (Platyhelminthes), Pseudocoelomate (Nematoda), Coelomate (Annelida onwards)",
        "Alternation of generations in plants: sporophyte (2n) ↔ gametophyte (n)"
      ],
      formulas: [
        {
          name: "Taxonomic Hierarchy Mnemonic",
          expr: "King Phillip Came Over For Good Soup → K-P-C-O-F-G-S",
          explain: "Kingdom, Phylum, Class, Order, Family, Genus, Species. Each lower level is more specific. Species is the basic unit of classification.",
          vars: ["Species = basic unit of taxonomy", "Genus = group of closely related species", "Binomial name = Genus + species (e.g. Homo sapiens)"]
        },
        {
          name: "Five Kingdoms Summary",
          expr: "Monera (prokaryote) | Protista (unicellular eukaryote) | Fungi (heterotroph, chitin wall) | Plantae (autotroph) | Animalia (heterotroph, no wall)",
          explain: "Whittaker (1969) classified all life into 5 kingdoms based on cell type, body organization, mode of nutrition, and reproduction.",
          vars: ["Monera: no nuclear membrane", "Fungi: saprophytic/parasitic; cell wall of chitin", "Lichens: symbiosis of algae + fungi"]
        }
      ]
    },
    // ── UNIT 2: STRUCTURAL ORGANISATION ──
    {
      heading: "🌸 Unit 2 — Structural Organisation in Plants & Animals",
      subtags: "Morphology · Anatomy of Flowering Plants · Animal Tissues",
      importantTopics: [
        "Root modifications: storage (carrot, radish), support (prop roots), respiration (pneumatophores)",
        "Stem modifications: tendrils (Cucumber), thorns (Citrus), bulbs (Onion), rhizomes (Ginger)",
        "Leaf modifications: tendrils (Pea), spines (Cactus), pitcher (Nepenthes), phyllode (Acacia)",
        "Inflorescence types: Racemose (terminal bud persists), Cymose (terminal bud becomes flower)",
        "Plant tissues: Meristematic (apical, lateral, intercalary) vs Permanent (simple, complex)",
        "Complex tissues: Xylem (tracheids, vessels, xylem fibres, xylem parenchyma) and Phloem",
        "Animal tissues: Epithelial, Connective, Muscular, Neural",
        "Epithelium types: squamous, cuboidal, columnar, ciliated, glandular",
        "Connective tissue: bone, cartilage, blood, lymph, areolar, adipose"
      ],
      formulas: [
        {
          name: "Phloem vs Xylem Transport",
          expr: "Xylem: H₂O + minerals upward (dead cells, cohesion-tension). Phloem: organic solutes bidirectional (living cells, pressure flow)",
          explain: "Xylem transport: transpiration pull (negative pressure). Phloem transport: source → sink via pressure flow (Munch hypothesis). Sieve tubes + companion cells.",
          vars: ["Xylem: tracheids + vessels (angiosperms)", "Phloem: sieve tubes + companion cells", "Transpiration pull = primary force for water ascent"]
        }
      ]
    },
    // ── UNIT 3: CELL STRUCTURE & FUNCTION ──
    {
      heading: "🔬 Unit 3 — Cell Structure & Function",
      subtags: "Cell Organelles · Biomolecules · Cell Cycle · Mitosis · Meiosis",
      importantTopics: [
        "Prokaryotic vs Eukaryotic: no membrane-bound organelles in prokaryotes; 70S ribosomes (prokaryote) vs 80S (eukaryote)",
        "Fluid mosaic model (Singer & Nicolson, 1972): phospholipid bilayer with floating proteins",
        "Mitochondria: double membrane; powerhouse of cell; own DNA; 70S ribosomes (endosymbiont theory)",
        "Chloroplast: double membrane; thylakoid (light rxn) + stroma (Calvin cycle); own DNA",
        "Ribosomes: 80S (eukaryote: 60S+40S); 70S (prokaryote: 50S+30S); protein synthesis",
        "Cell cycle: G1 (growth) → S (DNA synthesis) → G2 (prep) → M (division)",
        "Mitosis: PMAT; equational division; 2n → 2n; growth & repair",
        "Meiosis: two divisions; Prophase I (leptotene→zygotene→pachytene→diplotene→diakinesis); crossing over at pachytene",
        "Biomolecules: nucleotide = base + sugar + phosphate; DNA (deoxyribose, ATGC); RNA (ribose, AUGC)",
        "Enzyme kinetics: substrate-specific; Michaelis-Menten; competitive vs non-competitive inhibition"
      ],
      formulas: [
        {
          name: "Osmosis & Water Potential",
          expr: "ψ = ψs + ψp;  ψs = -iCRT",
          explain: "Water moves from high to low water potential. Solute potential ψs always negative. Pressure potential ψp positive in turgid cells. DPD = osmotic pressure − turgor pressure.",
          vars: ["ψ = water potential (MPa)", "ψs = solute/osmotic potential (always -ve)", "ψp = pressure/turgor potential", "i = van't Hoff factor", "C = molar concentration", "R = 0.0083 L·MPa/mol·K", "T = temperature in Kelvin"]
        },
        {
          name: "Chargaff's Rules",
          expr: "%A = %T;  %G = %C;  (A+G) = (T+C) = 50%",
          explain: "In double-stranded DNA, purines equal pyrimidines. A pairs with T (2 H-bonds), G pairs with C (3 H-bonds). Used to find unknown base percentages.",
          vars: ["A = Adenine (purine)", "T = Thymine (pyrimidine)", "G = Guanine (purine)", "C = Cytosine (pyrimidine)", "If %A given → %T = %A; %G = %C = (100 − 2×%A)/2"]
        },
        {
          name: "Meiosis vs Mitosis",
          expr: "Mitosis: 2n → 2n (equational); Meiosis: 2n → n (reductional, 4 haploid cells)",
          explain: "Mitosis: growth, repair, asexual reproduction. Meiosis: gamete/spore formation; genetic variation via crossing over and independent assortment.",
          vars: ["Crossing over: at pachytene of Prophase I", "Chiasmata: visible crossing over points (diplotene)", "Independent assortment: metaphase I"]
        }
      ]
    },
    // ── UNIT 4: PLANT PHYSIOLOGY ──
    {
      heading: "🌿 Unit 4 — Plant Physiology",
      subtags: "Photosynthesis · Respiration · Transport · Mineral Nutrition · Growth",
      importantTopics: [
        "Z-scheme: PS II (P680) → plastoquinone → cytochrome b6f → PC → PS I (P700) → ferredoxin → NADP⁺ reductase → NADPH",
        "Calvin cycle (C3): CO₂ + RuBP (5C) → 2×3-PGA (3C) → G3P → RuBP regenerated; enzyme = RuBisCO",
        "C4 plants (maize, sugarcane): CO₂ first fixed as OAA (4C) in mesophyll; Kranz anatomy; no photorespiration",
        "CAM plants (Cactus): stomata open at night; CO₂ stored as organic acids",
        "Aerobic respiration: Glycolysis (cytoplasm, 2 ATP net) → Pyruvate oxidation → Krebs cycle (mitochondrial matrix) → ETC (inner membrane) → ~38 ATP total",
        "Fermentation: anaerobic; yeast produces ethanol+CO₂; muscle produces lactate",
        "Plant hormones: Auxin (apical dominance, root initiation), Gibberellin (stem elongation, seed germination), Cytokinin (cell division, anti-ageing), ABA (dormancy, stress), Ethylene (fruit ripening, senescence)",
        "Essential elements: 17 essential; Macronutrients (N, P, K, Ca, Mg, S) + Micronutrients (Fe, Mn, Cu, Zn, Mo, B, Cl, Ni)",
        "Nitrogen fixation: Rhizobium (symbiotic), Azotobacter/Cyanobacteria (free-living); nif genes"
      ],
      formulas: [
        {
          name: "Photosynthesis Overall Equation",
          expr: "6CO₂ + 6H₂O + light → C₆H₁₂O₆ + 6O₂",
          explain: "O₂ released comes from photolysis of H₂O (proven by ¹⁸O labeling by Ruben & Kamen). CO₂ is fixed in Calvin cycle. Chlorophyll a/b absorbs red (680/700nm) and blue (430nm) light.",
          vars: ["PS II: water splitting, O₂ evolution, P680", "PS I: NADPH production, P700", "Calvin cycle: 3CO₂ + 3RuBP → 6G3P → 1G3P net output"]
        },
        {
          name: "Respiration ATP Yield",
          expr: "Glycolysis: 2 ATP (net) + 2 NADH | Pyruvate oxidation: 2 NADH | Krebs: 2 ATP + 6 NADH + 2 FADH₂ | ETC: ~34 ATP → Total ≈ 38 ATP",
          explain: "NADH → ~2.5 ATP; FADH₂ → ~1.5 ATP via chemiosmosis (ATP synthase). RQ for carbohydrates = 1.0; fats = 0.7; proteins ≈ 0.9.",
          vars: ["RQ = CO₂ produced / O₂ consumed", "Fermentation (yeast): glucose → 2 ethanol + 2CO₂ (only 2 ATP)", "Glycolysis location: cytoplasm; Krebs: mitochondrial matrix"]
        }
      ]
    },
    // ── UNIT 5: HUMAN PHYSIOLOGY ──
    {
      heading: "🫀 Unit 5 — Human Physiology",
      subtags: "Digestion · Breathing · Circulation · Excretion · Neural · Hormones",
      importantTopics: [
        "Digestive enzymes: Salivary amylase (starch→maltose), Pepsin (proteins, pH 2), Trypsin (proteins, pH 8), Lipase (fats), Lactase (lactose)",
        "Enterokinase (duodenum): activates trypsinogen → trypsin; trypsin activates other zymogens",
        "Cardiac cycle: Systole (0.3s) + Diastole (0.5s) = 0.8s; SA node = pacemaker (72 bpm)",
        "ABO blood groups: A (IA IA or IA i), B (IB IB or IB i), AB (IA IB, universal recipient), O (ii, universal donor)",
        "Rh factor: Rh+ (D antigen present); erythroblastosis foetalis when Rh- mother carries Rh+ foetus",
        "Lung volumes: Tidal (500mL), IRV (3000mL), ERV (1100mL), RV (1200mL); Vital capacity = IRV+TV+ERV = 4600mL",
        "O₂ transport: 97% by Hb (oxyhaemoglobin); Bohr effect — low pH/high CO₂ reduces O₂ affinity",
        "Nephron: Bowman's capsule → PCT → Loop of Henle → DCT → Collecting duct; GFR ≈ 125mL/min = 180L/day; urine = 1.5L/day",
        "ADH (vasopressin): increases water reabsorption; Aldosterone: Na⁺ reabsorption; ANF: decreases BP",
        "Resting potential: -70mV (K⁺ outside, Na⁺ inside); Action potential: depolarization to +35mV (Na⁺ rush in)",
        "Endocrine glands: Pituitary (master gland), Thyroid (T3/T4, calcitonin), Adrenal (cortisol, adrenaline), Pancreas (insulin/glucagon)"
      ],
      formulas: [
        {
          name: "Cardiac Output",
          expr: "CO = Heart Rate × Stroke Volume  (Normal: 72 × 70mL ≈ 5 L/min)",
          explain: "Increases to 20-25 L/min during vigorous exercise. Stroke volume governed by Starling's law (preload). Cardiac output = primary determinant of blood pressure.",
          vars: ["CO = cardiac output (L/min)", "HR = heart rate (bpm); normal 60–100", "SV = stroke volume (mL/beat); normal ~70mL", "BP = CO × peripheral resistance"]
        },
        {
          name: "Renal Function Values",
          expr: "GFR = 125 mL/min = 180 L/day | Tubular reabsorption: ~99% | Urine output: ~1.5 L/day",
          explain: "Filtration at glomerulus; reabsorption mainly at PCT (glucose, amino acids, Na⁺, 70% water); concentration at loop and collecting duct. Clearance concept used clinically.",
          vars: ["GFR = glomerular filtration rate", "PCT: reabsorbs glucose (Tm = 375mg/min), amino acids, 70% water", "ADH: collecting duct water permeability", "Aldosterone: DCT Na⁺ reabsorption"]
        },
        {
          name: "Hormone — Gland — Function Table",
          expr: "Insulin (β cells, pancreas): ↓ blood glucose | Glucagon (α cells): ↑ blood glucose | ADH (post. pituitary): ↑ water reabsorption | Oxytocin: uterine contraction | TSH: stimulates thyroid | ACTH: stimulates adrenal cortex",
          explain: "Insulin: promotes glucose uptake; deficiency → diabetes mellitus. Glucagon: glycogenolysis + gluconeogenesis. Feedback loops regulate hormone levels (negative feedback).",
          vars: ["Hyposecretion of GH in childhood → dwarfism", "Hypersecretion of GH in childhood → gigantism", "Hyperthyroidism: exophthalmic goitre; Hypothyroidism: cretinism (child), myxoedema (adult)", "Addison's disease: adrenal cortex hyposecretion (hypocortisolism)"]
        }
      ]
    },
    // ── UNIT 6: REPRODUCTION ──
    {
      heading: "🌺 Unit 6 — Reproduction",
      subtags: "Reproduction in Organisms · Flowering Plants · Human Reproduction · Reproductive Health",
      importantTopics: [
        "Asexual reproduction: binary fission (Amoeba), budding (Hydra, yeast), fragmentation, sporulation",
        "Sexual reproduction: gamete formation (gametogenesis) + fertilization; introduces genetic variation",
        "Microsporogenesis: pollen mother cell (2n) → 4 microspores (n) → pollen grains",
        "Megasporogenesis: megaspore mother cell → 4 megaspores; 1 functional → embryo sac (8-nucleate, 7-celled)",
        "Double fertilization (Angiosperms): sperms fuse with egg (→ zygote 2n) and polar nuclei (→ PEN 3n = endosperm)",
        "Spermatogenesis: spermatogonia (2n) → primary spermatocyte → 4 spermatids → spermatozoa (meiosis I + II)",
        "Oogenesis: oogonia → primary oocyte → completes meiosis I at ovulation → secondary oocyte; meiosis II at fertilization",
        "Menstrual cycle: ~28 days; Menstruation (1-5d) → Follicular/Proliferative (6-13d) → Ovulation (14th day, LH surge) → Luteal (15-28d)",
        "hCG (human chorionic gonadotropin): secreted by trophoblast; pregnancy test hormone; maintains corpus luteum",
        "Contraception types: barrier (condom, diaphragm), hormonal (pills), IUD (copper-T), surgical (vasectomy, tubectomy)"
      ],
      formulas: [
        {
          name: "Embryonic Development Timeline",
          expr: "Zygote → cleavage → morula (16 cells) → blastocyst → implantation (7th day) → gastrulation → organogenesis",
          explain: "Cleavage: rapid mitosis without growth; cell number increases but size decreases. Blastocyst implants in uterine endometrium. Inner cell mass → embryo; trophoblast → placenta.",
          vars: ["Morula: solid ball of 16 cells", "Blastocyst: hollow sphere; ICM + trophoblast", "Gastrulation: 3 germ layers (ectoderm, mesoderm, endoderm)", "Placenta: exchange of nutrients/gases; endocrine organ (hCG, progesterone, estrogen)"]
        }
      ]
    },
    // ── UNIT 7: GENETICS & EVOLUTION ──
    {
      heading: "🧬 Unit 7 — Genetics & Evolution",
      subtags: "Mendel's Laws · Inheritance · DNA · Transcription · Translation · Evolution",
      importantTopics: [
        "Mendel's Laws: (1) Segregation — alleles separate during gamete formation; (2) Independent Assortment — genes on different chromosomes assort independently",
        "Monohybrid cross Tt×Tt: phenotypic 3:1; genotypic 1:2:1. Dihybrid TtRr×TtRr: 9:3:3:1",
        "Incomplete dominance (Antirrhinum): Rr = pink (intermediate). Codominance (ABO): both alleles expressed equally",
        "Sex determination: XX (female), XY (male). X-linked diseases: haemophilia, colour blindness (recessive)",
        "Chromosomal disorders: Down syndrome (trisomy 21), Turner's (45,X0), Klinefelter's (47,XXY)",
        "DNA structure: Watson-Crick double helix (1953); antiparallel; A-T (2H bonds); G-C (3H bonds); B-form",
        "DNA replication: semi-conservative (Meselson-Stahl, 1958); DNA pol III (elongation); primase (primer); ligase (joins fragments)",
        "Transcription: template strand 3'→5'; mRNA synthesized 5'→3' by RNA polymerase; occurs in nucleus",
        "Translation: ribosome reads mRNA 5'→3'; AUG = start codon; UAA, UAG, UGA = stop codons",
        "Lac operon (Jacob-Monod): inducible operon; lactose (inducer) binds repressor → operon ON; glucose present → catabolite repression",
        "Evolution: Natural selection (Darwin-Wallace, 1858); Hardy-Weinberg equilibrium; genetic drift (founder effect, bottleneck)"
      ],
      formulas: [
        {
          name: "Hardy-Weinberg Equilibrium",
          expr: "p + q = 1  →  p² + 2pq + q² = 1",
          explain: "p = freq. of dominant allele A; q = freq. of recessive allele a. p² = AA; 2pq = Aa (carriers); q² = aa (affected). Equilibrium maintained under: large population, random mating, no mutation/selection/migration/genetic drift.",
          vars: ["q² = frequency of affected individuals (aa)", "q = √(frequency of affected)", "p = 1 − q", "2pq = carrier frequency", "Carriers often >> affected individuals"]
        },
        {
          name: "Chargaff's Rules (DNA Composition)",
          expr: "%A = %T;  %G = %C;  A+G = T+C = 50% (in dsDNA)",
          explain: "If %A = 30%, then %T = 30%, %G = %C = 20%. In RNA (single-stranded), Chargaff's rules do NOT apply. Used frequently in NEET numerical questions.",
          vars: ["dsDNA: purines = pyrimidines = 50%", "ssDNA or RNA: no such constraint", "Tm (melting temp): ↑ with G-C content (3 H-bonds)"]
        },
        {
          name: "Central Dogma of Molecular Biology",
          expr: "DNA → (Transcription) → mRNA → (Translation) → Protein",
          explain: "Reverse transcription: RNA → DNA (retroviruses, e.g. HIV; enzyme = reverse transcriptase). RNA self-replication in RNA viruses. Prions: protein → protein (no nucleic acid).",
          vars: ["Transcription: nucleus (eukaryote)", "Translation: ribosome (cytoplasm)", "Post-translational modification: Golgi apparatus", "Okazaki fragments: lagging strand; joined by DNA ligase"]
        }
      ]
    },
    // ── UNIT 8: BIOLOGY & HUMAN WELFARE ──
    {
      heading: "💊 Unit 8 — Biology & Human Welfare",
      subtags: "Human Health & Disease · Microbes in Human Welfare",
      importantTopics: [
        "Innate immunity: non-specific; barriers (skin, mucus), phagocytes, NK cells, complement system",
        "Acquired immunity: specific; humoral (B cells → antibodies/immunoglobulins) + cell-mediated (T cells)",
        "Antibody structure: Y-shaped; 2 heavy + 2 light chains; 5 classes: IgG, IgM, IgA, IgE, IgD",
        "AIDS (HIV): retrovirus; attacks helper T cells (CD4⁺); spread by blood, sexual contact, breast milk; no cure",
        "Malaria: Plasmodium (protozoan parasite); vector = female Anopheles mosquito; P. falciparum = most fatal",
        "Cancer: uncontrolled cell division; proto-oncogenes → oncogenes; carcinogens (chemical, radiation, viral); metastasis",
        "Drug/alcohol abuse: opioids (morphine, heroin), cannabinoids, cocaine, amphetamines; long-term health effects",
        "Microbes in industry: Lactobacillus (curd), Saccharomyces (bread/wine), Aspergillus niger (citric acid), Clostridium butylicum (butanol)",
        "Microbes in biogas: Methanobacterium; biogas (methane-rich) from dung/waste",
        "Antibiotics from microbes: Penicillin (Penicillium notatum), Streptomycin (Streptomyces griseus), Tetracycline, Erythromycin"
      ],
      formulas: [
        {
          name: "Immunity Key Distinctions",
          expr: "Innate (non-specific, present at birth) vs Acquired (specific, develops after exposure; active vs passive)",
          explain: "Active immunity: produced by own immune system after infection or vaccination; long-lasting. Passive immunity: antibodies transferred (mother → foetus via placenta; anti-tetanus serum); temporary.",
          vars: ["Primary response: slow, less IgM initially", "Secondary (anamnestic) response: rapid, high IgG (memory cells)", "Vaccination: introduces antigens to build immunological memory", "MHC/HLA: determines self vs non-self recognition"]
        }
      ]
    },
    // ── UNIT 9: BIOTECHNOLOGY ──
    {
      heading: "🔬 Unit 9 — Biotechnology: Principles & Applications",
      subtags: "rDNA Technology · PCR · GMOs · Insulin · Bt Crops · Bioremediation",
      importantTopics: [
        "rDNA technology steps: Gene isolation → Restriction digestion → Ligation into vector → Transformation into host → Selection → Expression",
        "Restriction enzymes (endonucleases): cut at palindromic sequences; EcoRI (↓GAATTC), BamHI (↓GGATCC), HindIII (↓AAGCTT); produce sticky or blunt ends",
        "Vectors: plasmids (pBR322, pUC19), bacteriophage (λ phage), BAC, YAC; must have origin of replication, selectable marker, MCS",
        "PCR (Polymerase Chain Reaction): denaturation (94°C) → annealing (55°C) → extension (72°C, Taq polymerase); exponential amplification (2ⁿ copies after n cycles)",
        "Gel electrophoresis: DNA fragments separated by size; smaller fragments migrate further; visualized by ethidium bromide (UV)",
        "Human insulin (Humulin): first GMO product; A and B chains produced separately in E. coli; joined by disulfide bonds",
        "Bt crops (Bacillus thuringiensis): Cry proteins (insecticidal toxins); Bt cotton (bollworm resistance); Bt brinjal",
        "Golden Rice: β-carotene (Vitamin A precursor) in endosperm; genes from daffodil and bacterium",
        "ELISA (Enzyme-Linked Immunosorbent Assay): detects HIV antibodies, pregnancy (hCG); antigen-antibody binding + enzyme reaction",
        "RNAi (RNA interference): siRNA silences specific mRNA → prevents translation; used in pest resistance"
      ],
      formulas: [
        {
          name: "PCR Amplification",
          expr: "Number of copies = 2ⁿ  (n = number of cycles)",
          explain: "PCR doubles DNA each cycle. After 30 cycles: 2³⁰ ≈ 10⁹ copies. Requires: DNA template, primers (flanking target), dNTPs, Taq polymerase (thermostable, from Thermus aquaticus), buffer.",
          vars: ["Denaturation: 94°C — breaks H-bonds, separates strands", "Annealing: 55–65°C — primers bind to complementary strand", "Extension: 72°C — Taq polymerase extends from primer 5'→3'", "Each cycle takes ~2 min; 30 cycles ≈ 1 billion copies"]
        },
        {
          name: "Key Biotechnology Enzymes",
          expr: "Restriction endonuclease (cut) + DNA ligase (join) + DNA polymerase (copy) + Reverse transcriptase (RNA→DNA)",
          explain: "Restriction enzymes = 'molecular scissors'; named from source organism (Eco RI = E. coli, strain R, enzyme I). Ligase = 'molecular glue'. Reverse transcriptase used to make cDNA from mRNA (no introns).",
          vars: ["Sticky ends: staggered cuts → easier ligation", "Blunt ends: straight cuts → less efficient ligation", "cDNA: complementary DNA made from mRNA (no introns); used in eukaryotic gene cloning"]
        }
      ]
    },
    // ── UNIT 10: ECOLOGY & ENVIRONMENT ──
    {
      heading: "🌍 Unit 10 — Ecology & Environment",
      subtags: "Organisms & Populations · Ecosystem · Biodiversity · Environmental Issues",
      importantTopics: [
        "Levels: Organism → Population → Community → Ecosystem → Biome → Biosphere",
        "Population attributes: birth rate, death rate, sex ratio, age structure (pyramid); natality − mortality = natural growth rate",
        "Population growth: Exponential (J-curve, unlimited resources: dN/dt = rN) vs Logistic (S-curve, limited: dN/dt = rN[(K−N)/K])",
        "Interspecific interactions: Mutualism (+/+), Commensalism (+/0), Amensalism (−/0), Predation (+/−), Competition (−/−), Parasitism (+/−)",
        "Ecosystem: producers (autotrophs) → primary consumers → secondary → tertiary; decomposers break detritus",
        "Energy flow: unidirectional; 10% law (Lindemann 1942) — only 10% energy transferred to next trophic level",
        "Ecological pyramids: Energy (always upright); Biomass (inverted in aquatic); Numbers (can be inverted)",
        "Biogeochemical cycles: Carbon (CO₂ ↔ organic carbon), Nitrogen (fixation→nitrification→denitrification), Phosphorus (no gaseous phase)",
        "Biodiversity types: genetic, species, ecosystem; India — 8th mega-biodiversity country; Western Ghats + Eastern Himalayas = hotspots",
        "IUCN categories: Extinct, Extinct in Wild, Critically Endangered, Endangered, Vulnerable, Near Threatened, Least Concern",
        "In-situ conservation: national parks, wildlife sanctuaries, biosphere reserves, sacred groves",
        "Ex-situ conservation: zoos, botanical gardens, seed banks, cryopreservation",
        "Environmental issues: Ozone depletion (CFCs → Cl· radicals → O₃ destruction); Global warming (CO₂, CH₄, N₂O); Biomagnification (DDT); Eutrophication"
      ],
      formulas: [
        {
          name: "Population Growth Models",
          expr: "Exponential: dN/dt = rN  |  Logistic: dN/dt = rN[(K−N)/K]",
          explain: "Exponential: J-shaped curve; no resource limitation; r = biotic potential. Logistic: S-shaped; K = carrying capacity; inflection point at N = K/2 (maximum growth rate). Most natural populations show logistic growth.",
          vars: ["N = current population size", "r = intrinsic rate of natural increase (birth rate − death rate)", "K = carrying capacity", "(K−N)/K = environmental resistance factor", "At N=K: dN/dt = 0 (population stable)"]
        },
        {
          name: "Energy Flow & Productivity",
          expr: "GPP − R = NPP  |  10% law: E(n+1) = 10% × E(n)",
          explain: "GPP = gross primary productivity (total photosynthesis). NPP = net primary productivity (available for consumers). 10% law: only 10% of energy at each trophic level is stored in the next. Hence food chains rarely exceed 4-5 levels.",
          vars: ["GPP = Gross Primary Productivity", "NPP = Net Primary Productivity = GPP − Respiration", "Secondary productivity = rate of energy storage by consumers", "Decomposers break detritus → mineralization → nutrient cycling"]
        }
      ]
    }
  ]
};

// ═══════════════════════════════════════════════════════════════
// DATA — SYLLABUS
// ═══════════════════════════════════════════════════════════════
const SYLLABUS = {
  physics:{
    name:"Physics",icon:"⚡",color:"#1D6AE5",
    chapters:["Physics & Measurement","Kinematics","Laws of Motion","Work, Energy & Power","Rotational Motion","Gravitation","Properties of Solids & Liquids","Thermodynamics","Kinetic Theory of Gases","Oscillation & Waves","Electrostatics","Current Electricity","Magnetic Effects of Current & Magnetism","Electromagnetic Induction & AC","Electromagnetic Waves","Optics","Dual Nature of Matter & Radiation","Atoms & Nuclei","Electronic Devices","Experimental Skills"],
    units:[
      {unit:"CLASS 11 PHYSICS",color:"#1D4ED8",chapters:[
        {name:"Physics & Measurement",cls:"11",mainW:"Medium",advW:"Low",type:"Formula Based",pyq:"30+",icon:"📏"},
        {name:"Kinematics",cls:"11",mainW:"High",advW:"High",type:"🧠 Concept Heavy",pyq:"55+",icon:"🏃"},
        {name:"Laws of Motion",cls:"11",mainW:"High",advW:"High",type:"🧠 Concept Heavy",pyq:"60+",icon:"⚖️"},
        {name:"Work, Energy & Power",cls:"11",mainW:"🔥 Very High",advW:"🔥 Very High",type:"⚠️ Calculation Intensive",pyq:"70+",icon:"💡"},
        {name:"Rotational Motion",cls:"11",mainW:"Medium",advW:"🔥 Very High",type:"⚠️ Calculation Intensive",pyq:"65+",icon:"🌀"},
        {name:"Gravitation",cls:"11",mainW:"Medium",advW:"Medium",type:"Formula Based",pyq:"40+",icon:"🪐"},
        {name:"Properties of Solids & Liquids",cls:"11",mainW:"Low–Medium",advW:"Low",type:"Memory Based",pyq:"25+",icon:"💧"},
        {name:"Thermodynamics",cls:"11",mainW:"High",advW:"High",type:"⚠️ Calculation Intensive",pyq:"60+",icon:"🔥"},
        {name:"Kinetic Theory of Gases",cls:"11",mainW:"Medium",advW:"Medium",type:"Formula Based",pyq:"30+",icon:"💨"},
        {name:"Oscillation & Waves",cls:"11",mainW:"Medium–High",advW:"Medium",type:"🧠 Concept Heavy",pyq:"50+",icon:"〜"},
      ]},
      {unit:"CLASS 12 PHYSICS",color:"#0369A1",chapters:[
        {name:"Electrostatics",cls:"12",mainW:"High",advW:"High",type:"⚠️ Calculation Intensive",pyq:"75+",icon:"⚡"},
        {name:"Current Electricity",cls:"12",mainW:"🔥 Very High",advW:"Medium",type:"📈 Frequently Asked",pyq:"80+",icon:"🔌"},
        {name:"Magnetic Effects of Current & Magnetism",cls:"12",mainW:"Medium",advW:"High",type:"🧠 Concept Heavy",pyq:"55+",icon:"🧲"},
        {name:"Electromagnetic Induction & AC",cls:"12",mainW:"High",advW:"Medium",type:"⚠️ Calculation Intensive",pyq:"60+",icon:"⚙️"},
        {name:"Electromagnetic Waves",cls:"12",mainW:"Low–Medium",advW:"Low",type:"Memory Based",pyq:"20+",icon:"📡"},
        {name:"Optics",cls:"12",mainW:"🔥 Very High",advW:"High",type:"⚠️ Calculation Intensive",pyq:"85+",icon:"🔬"},
        {name:"Dual Nature of Matter & Radiation",cls:"12",mainW:"Medium",advW:"Medium",type:"Formula Based",pyq:"35+",icon:"🌊"},
        {name:"Atoms & Nuclei",cls:"12",mainW:"Medium",advW:"Medium",type:"Formula Based",pyq:"40+",icon:"⚛️"},
        {name:"Electronic Devices",cls:"12",mainW:"High",advW:"Low — 🧩 Advanced Only",type:"Memory Based",pyq:"45+",icon:"💻"},
        {name:"Experimental Skills",cls:"12",mainW:"Medium",advW:"Low",type:"Memory Based",pyq:"20+",icon:"🔭"},
      ]}
    ]
  },
  chemistry:{
    name:"Chemistry",icon:"🧪",color:"#059669",
    chapters:["Some Basic Concepts in Chemistry","Atomic Structure","Chemical Bonding & Molecular Structure","Chemical Thermodynamics","Solutions","Equilibrium","Redox Reactions & Electrochemistry","Chemical Kinetics","Solid State","Surface Chemistry","Environmental Chemistry","Classification of Elements & Periodicity","P-Block Elements","D & F Block Elements","Co-ordination Compounds","Some Basic Principles of Organic Chemistry","Hydrocarbons","Purification and Characterisation of Organic Compounds","Organic Compounds (Halogens)","Organic Compounds (Oxygen)","Organic Compounds (Nitrogen)","Biomolecules","Practical Chemistry"],
    units:[
      {unit:"🧮 PHYSICAL CHEMISTRY",color:"#0891B2",chapters:[
        {name:"Some Basic Concepts in Chemistry",cls:"11",mainW:"Medium",advW:"Low",type:"Formula Based",pyq:"25+",icon:"🧮"},
        {name:"Atomic Structure",cls:"11",mainW:"Medium",advW:"High",type:"🧠 Concept Heavy",pyq:"50+",icon:"⚛️"},
        {name:"Chemical Thermodynamics",cls:"11",mainW:"🔥 High",advW:"High",type:"⚠️ Calculation Intensive",pyq:"60+",icon:"🔥"},
        {name:"Equilibrium",cls:"11",mainW:"🔥 High",advW:"High",type:"⚠️ Calculation Intensive",pyq:"65+",icon:"⚖️"},
        {name:"Redox Reactions & Electrochemistry",cls:"12",mainW:"🔥 High",advW:"High",type:"⚠️ Calculation Intensive",pyq:"55+",icon:"🔋"},
        {name:"Solutions",cls:"12",mainW:"Medium",advW:"Medium",type:"Formula Based",pyq:"40+",icon:"💧"},
        {name:"Chemical Kinetics",cls:"12",mainW:"High",advW:"Medium",type:"🧠 Concept Heavy",pyq:"55+",icon:"⏱️"},
        {name:"Solid State",cls:"12",mainW:"Medium",advW:"Low",type:"Memory Based",pyq:"30+",icon:"🧊"},
      ]},
      {unit:"🧬 ORGANIC CHEMISTRY",color:"#059669",chapters:[
        {name:"Some Basic Principles of Organic Chemistry",cls:"11",mainW:"🔥 Very High",advW:"🔥 Very High",type:"🧠 Concept Heavy — GOC",pyq:"70+",icon:"🔗"},
        {name:"Hydrocarbons",cls:"11",mainW:"High",advW:"High",type:"🧠 Concept Heavy",pyq:"50+",icon:"⛽"},
        {name:"Purification and Characterisation of Organic Compounds",cls:"11",mainW:"Medium",advW:"Medium",type:"Memory Based",pyq:"20+",icon:"🧪"},
        {name:"Organic Compounds (Halogens)",cls:"12",mainW:"High",advW:"High",type:"🧠 Mechanism Depth",pyq:"45+",icon:"🌡️"},
        {name:"Organic Compounds (Oxygen)",cls:"12",mainW:"High",advW:"High",type:"🧠 Mechanism Depth",pyq:"55+",icon:"🫧"},
        {name:"Organic Compounds (Nitrogen)",cls:"12",mainW:"Medium",advW:"Medium",type:"Memory Based",pyq:"35+",icon:"🟦"},
        {name:"Biomolecules",cls:"12",mainW:"Medium",advW:"Low",type:"Memory Based",pyq:"25+",icon:"🧬"},
      ]},
      {unit:"🧱 INORGANIC CHEMISTRY",color:"#7C3AED",chapters:[
        {name:"Classification of Elements & Periodicity",cls:"11",mainW:"Medium",advW:"Medium",type:"Memory Based",pyq:"35+",icon:"📊"},
        {name:"Chemical Bonding & Molecular Structure",cls:"11",mainW:"High",advW:"High",type:"🧠 Concept Heavy",pyq:"65+",icon:"🔗"},
        {name:"P-Block Elements",cls:"12",mainW:"🔥 High",advW:"High",type:"Memory Based",pyq:"60+",icon:"📦"},
        {name:"D & F Block Elements",cls:"12",mainW:"Medium",advW:"Medium",type:"Memory Based",pyq:"30+",icon:"🥈"},
        {name:"Co-ordination Compounds",cls:"12",mainW:"High",advW:"High",type:"🧠 Concept Heavy",pyq:"50+",icon:"🔵"},
        {name:"Surface Chemistry",cls:"12",mainW:"Low–Medium",advW:"Low",type:"Memory Based",pyq:"20+",icon:"🪞"},
        {name:"Environmental Chemistry",cls:"11",mainW:"Low",advW:"Low",type:"Memory Based",pyq:"10+",icon:"🌱"},
        {name:"Practical Chemistry",cls:"12",mainW:"Medium",advW:"Low",type:"Memory Based",pyq:"15+",icon:"🧫"},
      ]},
      // v8.1: in the JEE Advanced syllabus only (removed from JEE Main 2027 and NEET UG)
      {unit:"🎯 JEE ADVANCED ONLY",color:"#B45309",badge:"Not in JEE Main / NEET",chapters:[
        {name:"States of Matter: Gases and Liquids",cls:"11",advW:"Medium",type:"Formula Based",icon:"💨"},
        {name:"Hydrogen",cls:"11",advW:"Low",type:"Memory Based",icon:"💧"},
        {name:"s-Block Elements",cls:"11",advW:"Medium",type:"Memory Based",icon:"🧂"},
        {name:"Isolation of Metals (Metallurgy)",cls:"12",advW:"Low",type:"Memory Based",icon:"⛏️"},
        {name:"Polymers",cls:"12",advW:"Low",type:"Memory Based",icon:"🧵"},
        {name:"Chemistry in Everyday Life",cls:"12",advW:"Low",type:"Memory Based",icon:"💊"},
      ]}
    ]
  },
  mathematics:{
    name:"Mathematics",icon:"∑",color:"#C2410C",
    chapters:["Sets, Relations & Functions","Complex Numbers & Quadratic Equations","Matrices & Determinants","Permutations & Combinations","Binomial Theorem","Sequence & Series","Limit, Continuity & Differentiability","Integral Calculus","Differential Equations","Coordinate Geometry","Three Dimensional Geometry","Vector Algebra","Statistics & Probability","Trigonometry"],
    units:[
      {unit:"CLASS 11 MATHEMATICS",color:"#B45309",chapters:[
        {name:"Sets, Relations & Functions",cls:"11",mainW:"Medium",advW:"Medium",type:"🧠 Concept Heavy",pyq:"30+",icon:"🔣"},
        {name:"Complex Numbers & Quadratic Equations",cls:"11",mainW:"High",advW:"🔥 Very High",type:"⚠️ Calculation Intensive",pyq:"60+",icon:"🔢"},
        {name:"Permutations & Combinations",cls:"11",mainW:"Medium",advW:"High",type:"🧠 Concept Heavy",pyq:"45+",icon:"🔀"},
        {name:"Binomial Theorem",cls:"11",mainW:"Medium",advW:"Medium",type:"Formula Based",pyq:"35+",icon:"🔼"},
        {name:"Sequence & Series",cls:"11",mainW:"🔥 High",advW:"High",type:"⚠️ Calculation Intensive",pyq:"65+",icon:"📈"},
        {name:"Coordinate Geometry",cls:"11",mainW:"🔥 High",advW:"High",type:"⚠️ Calculation Intensive",pyq:"80+",icon:"📐"},
        {name:"Trigonometry",cls:"11",mainW:"High",advW:"🔥 Very High",type:"⚠️ Calculation Intensive",pyq:"70+",icon:"📐"},
        {name:"Statistics & Probability",cls:"11",mainW:"Medium",advW:"Medium",type:"Formula Based",pyq:"40+",icon:"📊"},
      ]},
      {unit:"CLASS 12 MATHEMATICS",color:"#C2410C",chapters:[
        {name:"Matrices & Determinants",cls:"12",mainW:"High",advW:"High",type:"⚠️ Calculation Intensive",pyq:"65+",icon:"⬛"},
        {name:"Limit, Continuity & Differentiability",cls:"12",mainW:"🔥 Very High",advW:"🔥 Very High",type:"🧠 Concept Heavy",pyq:"90+",icon:"〽️"},
        {name:"Integral Calculus",cls:"12",mainW:"🔥 Very High",advW:"🔥 Very High",type:"⚠️ Calculation Intensive",pyq:"100+",icon:"∫"},
        {name:"Differential Equations",cls:"12",mainW:"High",advW:"High",type:"⚠️ Calculation Intensive",pyq:"55+",icon:"⬆️"},
        {name:"Vector Algebra",cls:"12",mainW:"High",advW:"High",type:"Formula Based",pyq:"60+",icon:"➡️"},
        {name:"Three Dimensional Geometry",cls:"12",mainW:"High",advW:"🔥 Very High",type:"⚠️ Calculation Intensive",pyq:"65+",icon:"🧊"},
        {name:"Statistics & Probability",cls:"12",mainW:"High",advW:"High",type:"🧠 Concept Heavy",pyq:"70+",icon:"📊"},
      ]}
    ]
  },
  biology:{
    name:"Biology",icon:"🌿",color:"#16A34A",
    chapters:["The Living World","Biological Classification","Plant Kingdom","Animal Kingdom","Morphology of Flowering Plants","Anatomy of Flowering Plants","Structural Organisation in Animals","Cell: The Unit of Life","Biomolecules","Cell Cycle & Cell Division","Transport in Plants","Mineral Nutrition","Photosynthesis in Higher Plants","Respiration in Plants","Plant Growth & Development","Digestion & Absorption","Breathing & Exchange of Gases","Body Fluids & Circulation","Excretory Products & Elimination","Locomotion & Movement","Neural Control & Coordination","Chemical Coordination & Integration","Reproduction in Organisms","Sexual Reproduction in Flowering Plants","Human Reproduction","Reproductive Health","Principles of Inheritance & Variation","Molecular Basis of Inheritance","Evolution","Human Health & Disease","Microbes in Human Welfare","Biotechnology: Principles & Processes","Biotechnology & its Applications","Organisms & Populations","Ecosystem","Biodiversity & Conservation","Environmental Issues"],
    units:[
      {unit:"UNIT 1: DIVERSITY IN LIVING WORLD",badge:"Medium Weightage",color:"#15803D",type:"Concept + Classification",style:"Tables & Examples",chapters:[
        {name:"The Living World",cls:"11",mainW:"Medium",type:"Memory Based",pyq:"15+",icon:"🌍"},
        {name:"Biological Classification",cls:"11",mainW:"Medium",type:"Memory Based",pyq:"20+",icon:"🗂️"},
        {name:"Plant Kingdom",cls:"11",mainW:"Medium",type:"Memory + Diagrams",pyq:"25+",icon:"🌿"},
        {name:"Animal Kingdom",cls:"11",mainW:"Medium",type:"Memory + Classification",pyq:"25+",icon:"🦎"},
      ]},
      {unit:"UNIT 2: STRUCTURAL ORGANISATION",badge:"Medium Weightage",color:"#16A34A",type:"Diagrams + Terminology",style:"High Diagram Questions",chapters:[
        {name:"Morphology of Flowering Plants",cls:"11",mainW:"Medium",type:"📊 Diagram Based",pyq:"20+",icon:"🌸"},
        {name:"Anatomy of Flowering Plants",cls:"11",mainW:"Medium",type:"📊 Diagram Based",pyq:"15+",icon:"🔬"},
        {name:"Structural Organisation in Animals",cls:"11",mainW:"Medium",type:"Memory Based",pyq:"15+",icon:"🦴"},
      ]},
      {unit:"UNIT 3: CELL STRUCTURE & FUNCTION",badge:"🔥 High Weightage",color:"#0EA5E9",type:"Concept Heavy",style:"Very High PYQ Density",chapters:[
        {name:"Cell: The Unit of Life",cls:"11",mainW:"🔥 High",type:"🧠 Concept Heavy",pyq:"40+",icon:"🔬"},
        {name:"Biomolecules",cls:"11",mainW:"High",type:"🧠 Concept Heavy",pyq:"35+",icon:"🧬"},
        {name:"Cell Cycle & Cell Division",cls:"11",mainW:"🔥 High",type:"🧠 Concept Heavy",pyq:"40+",icon:"🔄"},
      ]},
      {unit:"UNIT 4: PLANT PHYSIOLOGY",badge:"Medium–High Weightage",color:"#65A30D",type:"Process-Based + Conceptual",style:"",chapters:[
        {name:"Transport in Plants",cls:"11",mainW:"Medium",type:"🧠 Concept Heavy",pyq:"20+",icon:"💧"},
        {name:"Mineral Nutrition",cls:"11",mainW:"Medium",type:"Memory Based",pyq:"15+",icon:"🌱"},
        {name:"Photosynthesis in Higher Plants",cls:"11",mainW:"High",type:"🧠 Concept Heavy",pyq:"35+",icon:"☀️"},
        {name:"Respiration in Plants",cls:"11",mainW:"High",type:"🧠 Concept Heavy",pyq:"30+",icon:"💨"},
        {name:"Plant Growth & Development",cls:"11",mainW:"Medium",type:"Memory Based",pyq:"20+",icon:"🌾"},
      ]},
      {unit:"UNIT 5: HUMAN PHYSIOLOGY",badge:"🔥 Very High Weightage (18–22 Questions)",color:"#DC2626",type:"Mechanism + Diagrams",style:"Highest scoring unit",chapters:[
        {name:"Digestion & Absorption",cls:"11",mainW:"🔥 High",type:"🧠 Concept + Diagram",pyq:"35+",icon:"🍽️"},
        {name:"Breathing & Exchange of Gases",cls:"11",mainW:"🔥 High",type:"🧠 Concept Heavy",pyq:"30+",icon:"🫁"},
        {name:"Body Fluids & Circulation",cls:"11",mainW:"🔥 High",type:"📊 Diagram Heavy",pyq:"40+",icon:"❤️"},
        {name:"Excretory Products & Elimination",cls:"11",mainW:"🔥 High",type:"🧠 Concept Heavy",pyq:"35+",icon:"🫘"},
        {name:"Locomotion & Movement",cls:"11",mainW:"Medium",type:"Memory Based",pyq:"20+",icon:"🦵"},
        {name:"Neural Control & Coordination",cls:"11",mainW:"🔥 High",type:"🧠 Concept Heavy",pyq:"40+",icon:"🧠"},
        {name:"Chemical Coordination & Integration",cls:"11",mainW:"🔥 High",type:"Memory + Concept",pyq:"35+",icon:"⚗️"},
      ]},
      {unit:"UNIT 6: REPRODUCTION",badge:"High Weightage",color:"#D946EF",type:"NCERT Lines Direct",style:"Read NCERT word by word",chapters:[
        {name:"Reproduction in Organisms",cls:"12",mainW:"Medium",type:"Memory Based",pyq:"15+",icon:"🔁"},
        {name:"Sexual Reproduction in Flowering Plants",cls:"12",mainW:"High",type:"📊 Diagram Based",pyq:"30+",icon:"🌺"},
        {name:"Human Reproduction",cls:"12",mainW:"🔥 High",type:"🧠 Concept + Diagram",pyq:"40+",icon:"🧬"},
        {name:"Reproductive Health",cls:"12",mainW:"Medium",type:"Memory Based",pyq:"15+",icon:"🏥"},
      ]},
      {unit:"UNIT 7: GENETICS & EVOLUTION",badge:"🔥 Very High Weightage — Highest PYQs",color:"#7C3AED",type:"Concept Heavy",style:"Most PYQs section",chapters:[
        {name:"Principles of Inheritance & Variation",cls:"12",mainW:"🔥 Very High",type:"🧠 Concept Heavy",pyq:"85+",icon:"🧬"},
        {name:"Molecular Basis of Inheritance",cls:"12",mainW:"🔥 Very High",type:"🧠 Concept Heavy",pyq:"70+",icon:"🔬"},
        {name:"Evolution",cls:"12",mainW:"High",type:"Memory + Concept",pyq:"40+",icon:"🦕"},
      ]},
      {unit:"UNIT 8: BIOLOGY & HUMAN WELFARE",badge:"Medium Weightage",color:"#EA580C",type:"Memory + Application",style:"",chapters:[
        {name:"Human Health & Disease",cls:"12",mainW:"High",type:"Memory Based",pyq:"40+",icon:"💊"},
        {name:"Microbes in Human Welfare",cls:"12",mainW:"Medium",type:"Memory Based",pyq:"25+",icon:"🦠"},
      ]},
      {unit:"UNIT 9: BIOTECHNOLOGY & ITS APPLICATIONS",badge:"Medium Weightage",color:"#0891B2",type:"Direct NCERT Based",style:"",chapters:[
        {name:"Biotechnology: Principles & Processes",cls:"12",mainW:"Medium",type:"Memory + Concept",pyq:"25+",icon:"🔬"},
        {name:"Biotechnology & its Applications",cls:"12",mainW:"Medium",type:"Direct NCERT",pyq:"20+",icon:"🧫"},
      ]},
      {unit:"UNIT 10: ECOLOGY & ENVIRONMENT",badge:"🔥 High Weightage (12–15 Questions)",color:"#15803D",type:"Pure NCERT Lines",style:"Highly Scoring",chapters:[
        {name:"Organisms & Populations",cls:"12",mainW:"🔥 High",type:"Memory Based",pyq:"30+",icon:"🦁"},
        {name:"Ecosystem",cls:"12",mainW:"🔥 High",type:"Memory Based",pyq:"35+",icon:"🌳"},
        {name:"Biodiversity & Conservation",cls:"12",mainW:"High",type:"Memory Based",pyq:"25+",icon:"🌏"},
        {name:"Environmental Issues",cls:"12",mainW:"Medium",type:"Memory Based",pyq:"20+",icon:"🌡️"},
      ]}
    ]
  }
};

// ═══════════════════════════════════════════════════════════════
// SOURCE DOCUMENTS — EMBEDDED CONTENT
// These represent condensed knowledge from the uploaded NCERT documents
// ═══════════════════════════════════════════════════════════════
const SOURCE_DOCS = {
  physics: {
    name: "NCERT Physics Part 1 & 2 (Class 11 & 12)",
    chapters: {
      "Kinematics": ["uniform acceleration","projectile motion","relative velocity","circular motion"],
      "Laws of Motion": ["Newton's laws","friction","Atwood machine","pulley systems"],
      "Work, Energy & Power": ["kinetic energy","potential energy","conservation","power"],
      "Rotational Motion": ["moment of inertia","angular momentum","rolling","torque"],
      "Gravitation": ["universal gravitation","escape velocity","orbital motion","Kepler laws"],
      "Thermodynamics": ["Carnot engine","entropy","first law","second law","heat engines"],
      "Oscillation & Waves": ["SHM","pendulum","superposition","Doppler effect"],
      "Electrostatics": ["Coulomb law","electric field","potential","Gauss law","capacitors"],
      "Current Electricity": ["Ohm law","Kirchhoff","Wheatstone","potentiometer"],
      "Optics": ["refraction","lens formula","YDSE","diffraction","polarization"],
      "Atoms & Nuclei": ["Bohr model","radioactivity","binding energy","nuclear reactions"],
      "Electromagnetic Induction & AC": ["Faraday","Lenz","AC circuits","LCR resonance"],
      "Dual Nature of Matter & Radiation": ["photoelectric effect","de Broglie","Compton"]
    }
  },
  chemistry: {
    name: "NCERT Chemistry Part 1 & 2 (Class 11 & 12)",
    chapters: {
      "Chemical Kinetics": ["rate laws","order of reaction","Arrhenius equation","half-life"],
      "Equilibrium": ["Le Chatelier","Kc","Kp","pH","buffer solutions"],
      "Atomic Structure": ["Bohr model","quantum numbers","orbitals","periodic trends"],
      "Chemical Bonding & Molecular Structure": ["VSEPR","hybridization","MO theory","resonance"],
      "Chemical Thermodynamics": ["enthalpy","entropy","Gibbs free energy","Hess law"],
      "Redox Reactions & Electrochemistry": ["EMF","Nernst","electrolysis","Faraday"],
      "Hydrocarbons": ["IUPAC","Markovnikov","ozonolysis","organic mechanisms"],
      "Solutions": ["molarity","colligative properties","van't Hoff factor"],
      "P-Block Elements": ["halogens","noble gases","group 15-18 properties"],
      "Biomolecules": ["carbohydrates","proteins","nucleic acids","enzymes"]
    }
  },
  mathematics: {
    name: "NCERT Mathematics Part 2 (Class 12)",
    chapters: {
      "Integral Calculus": ["definite integral","area between curves","methods of integration"],
      "Limit, Continuity & Differentiability": ["limits","L'Hopital","differentiability","chain rule"],
      "Complex Numbers & Quadratic Equations": ["Argand plane","roots of unity","Vieta's formulas"],
      "Matrices & Determinants": ["matrix operations","inverse","Cramer's rule","eigenvalues"],
      "Coordinate Geometry": ["circles","parabola","ellipse","hyperbola","conics"],
      "Trigonometry": ["identities","general solutions","sine rule","cosine rule"],
      "Sequence & Series": ["AP","GP","infinite series","binomial expansion"],
      "Statistics & Probability": ["Bayes theorem","distributions","mean","variance"],
      "Vector Algebra": ["dot product","cross product","triple product","direction cosines"],
      "Differential Equations": ["separable","linear","homogeneous ODE"]
    }
  },
  biology: {
    name: "NCERT Biology Part 1 & 2 (Class 11 & 12)",
    chapters: {
      "The Living World": ["taxonomy","nomenclature","binomial nomenclature","taxonomic hierarchy"],
      "Biological Classification": ["five kingdoms","Monera","Protista","Fungi","viruses"],
      "Cell: The Unit of Life": ["cell organelles","mitosis","meiosis","membrane transport","prokaryote vs eukaryote"],
      "Cell Cycle & Cell Division": ["mitosis stages","meiosis stages","cell cycle phases","checkpoints"],
      "Biomolecules": ["carbohydrates","proteins","nucleic acids","enzymes","lipids"],
      "Photosynthesis in Higher Plants": ["light reactions","Calvin cycle","C3 C4 CAM","photophosphorylation"],
      "Respiration in Plants": ["glycolysis","Krebs cycle","ETC","fermentation","ATP yield"],
      "Digestion & Absorption": ["digestive enzymes","absorption villi","gastric juice","bile"],
      "Body Fluids & Circulation": ["cardiac cycle","blood groups","lymph","ECG","SA node"],
      "Breathing & Exchange of Gases": ["lung volumes","gas exchange","oxygen transport","CO2 transport"],
      "Excretory Products & Elimination": ["nephron","urine formation","ADH","Aldosterone","dialysis"],
      "Neural Control & Coordination": ["neuron structure","action potential","synapse","CNS PNS"],
      "Chemical Coordination & Integration": ["hormones","endocrine glands","feedback","insulin glucagon"],
      "Human Reproduction": ["gametogenesis","menstrual cycle","fertilization","embryology"],
      "Principles of Inheritance & Variation": ["Mendel laws","ABO blood groups","sex determination","chromosomal disorders"],
      "Molecular Basis of Inheritance": ["DNA replication","transcription","translation","lac operon"],
      "Evolution": ["natural selection","Hardy-Weinberg","origin of life","speciation"],
      "Human Health & Disease": ["immunity","vaccines","HIV AIDS","malaria","cancer"],
      "Biotechnology: Principles & Processes": ["restriction enzymes","PCR","gel electrophoresis","cloning vectors"],
      "Biotechnology & its Applications": ["Bt cotton","GM crops","bioremediation","insulin production"],
      "Organisms & Populations": ["population attributes","logistic growth","interactions","adaptations"],
      "Ecosystem": ["food chain","energy flow","nutrient cycles","decomposition"],
      "Biodiversity & Conservation": ["hotspots","IUCN categories","in-situ ex-situ conservation"],
      "Environmental Issues": ["pollution","ozone depletion","global warming","biomagnification"]
    }
  }
};

// ═══════════════════════════════════════════════════════════════
// QUESTION TYPE SYSTEM
// ═══════════════════════════════════════════════════════════════
const Q_TYPE = { MCQ:'mcq', NUM:'num', AR:'ar' };
// mcq = 4-option MCQ (default, existing behavior)
// num = numerical answer (integer/decimal), o:null, a:<number>, tolerance:<number>
// ar  = assertion-reason, standard 4 options
function getQType(q) { return q.type || Q_TYPE.MCQ; }
/* v8.1: questions written by JEEForge carry src "jf" */
function jfSrcLabel(src) { return src === 'jf' ? 'JEEForge original' : src; }

// ═══════════════════════════════════════════════════════════════
// QUESTION BANK — 500+ Questions from Source Documents
// ═══════════════════════════════════════════════════════════════
/* Q is loaded from /questions.js */

/* [v7.0] PYQ index moved to jf-exam.js (verified papers in /data/pyq) */

// Generates fresh questions by randomly selecting from document topics
// ═══════════════════════════════════════════════════════════════


// Smart question generation from source docs
/* [v6.4] removed generateDocQuestion (produced invalid questions) */

// ═══════════════════════════════════════════════════════════════
// NOTES DATA
// ═══════════════════════════════════════════════════════════════
const NOTES = {
  physics:[
    {t:"Kinematics",tag:"Class 11",formulas:[
      {section:"Linear Motion (SUVAT)"},
      {key:true, f:"v = u + at"},
      {key:true, f:"s = ut + ½at²"},
      {key:true, f:"v² = u² + 2as"},
      {f:"s = (u+v)/2 · t"},
      {section:"Projectile Motion"},
      {f:"Range  R = u²sin2θ / g"},
      {f:"Max Height  H = u²sin²θ / 2g"},
      {f:"Time of flight  T = 2u sinθ / g"},
      {f:"At max range: θ = 45°, R_max = u²/g"},
      {section:"Circular & Relative Motion"},
      {f:"Centripetal acc  aₓ = v²/r = ω²r"},
      {f:"Period  T = 2π/ω = 2πr/v"},
      {f:"Relative velocity  v_AB = v_A − v_B"},
    ]},
    {t:"Laws of Motion",tag:"Class 11",formulas:[
      {section:"Newton's Laws"},
      {key:true, f:"F_net = ma  (2nd Law)"},
      {f:"Action = −Reaction  (3rd Law)"},
      {f:"Impulse  J = FΔt = Δp"},
      {section:"Friction"},
      {f:"Limiting/Kinetic friction  f = μN"},
      {f:"Inclined plane: a = g(sinθ − μcosθ)"},
      {section:"Momentum"},
      {key:true, f:"Σ mv = constant  (no external force)"},
      {f:"Elastic collision: KE conserved"},
      {f:"Perfectly inelastic: KE lost, momentum conserved"},
    ]},
    {t:"Work, Energy & Power",tag:"Class 11",formulas:[
      {section:"Core Formulas"},
      {key:true, f:"W = F·d·cosθ"},
      {key:true, f:"KE = ½mv²"},
      {f:"GPE = mgh   |   Elastic PE = ½kx²"},
      {f:"Power P = W/t = F·v"},
      {section:"Conservation & Collisions"},
      {key:true, f:"KE + PE = constant  (conservative forces)"},
      {f:"Work–Energy theorem: W_net = ΔKE"},
      {f:"Coeff. of restitution  e = v_sep / v_approach"},
    ]},
    {t:"Rotational Motion",tag:"Class 11",formulas:[
      {section:"Moments of Inertia (about central axis)"},
      {f:"Solid sphere   I = 2MR²/5"},
      {f:"Hollow sphere  I = 2MR²/3"},
      {f:"Disc (axis⊥plane) I = MR²/2"},
      {f:"Ring (axis⊥plane) I = MR²"},
      {f:"Rod (about end)   I = ML²/3"},
      {section:"Rotational Dynamics"},
      {key:true, f:"τ = Iα   |   L = Iω   |   dL/dt = τ_net"},
      {f:"Rolling KE = ½mv²(1 + k²/R²)"},
      {f:"Parallel axis:  I = I_cm + Md²"},
    ]},
    {t:"Gravitation",tag:"Class 11",formulas:[
      {key:true, f:"F = Gm₁m₂/r²   |   g = GM/R²"},
      {f:"Orbital speed  v = √(GM/r)"},
      {f:"Orbital period  T = 2π√(r³/GM)"},
      {key:true, f:"Escape velocity  v_e = √(2gR) = √(2GM/R)"},
      {f:"g at height h:  g' = g(R/(R+h))²"},
      {f:"Geostationary orbit: T = 24 h, h ≈ 36,000 km"},
      {f:"Kepler's 3rd law:  T² ∝ r³"},
    ]},
    {t:"Thermodynamics",tag:"Class 11",formulas:[
      {section:"First Law"},
      {key:true, f:"ΔU = Q − W   |   W = PΔV (isobaric)"},
      {section:"Processes"},
      {f:"Isothermal:  W = nRT ln(V₂/V₁);  ΔU = 0"},
      {f:"Adiabatic:   PVᵞ = const;  W = (P₁V₁−P₂V₂)/(γ−1)"},
      {f:"Isochoric:   W = 0;  Q = ΔU"},
      {section:"Gas Constants"},
      {f:"γ (monoatomic) = 5/3   |   γ (diatomic) = 7/5"},
      {key:true, f:"Carnot efficiency  η = 1 − T_L/T_H"},
    ]},
    {t:"Electrostatics",tag:"Class 12",formulas:[
      {section:"Coulomb, Field & Potential"},
      {key:true, f:"F = kq₁q₂/r²   (k = 9×10⁹ N·m²/C²)"},
      {key:true, f:"E = kq/r²   |   V = kq/r"},
      {section:"Dipole (moment p)"},
      {f:"E_axial = 2kp/r³   |   E_equatorial = kp/r³"},
      {f:"V = kp cosθ / r²"},
      {section:"Gauss's Law & Capacitors"},
      {key:true, f:"Flux  φ = Q_enc/ε₀"},
      {f:"Capacitor: C = Q/V;  Energy E = ½CV²"},
      {f:"Series: 1/C = Σ(1/Cᵢ)   |   Parallel: C = ΣCᵢ"},
    ]},
    {t:"Current Electricity",tag:"Class 12",formulas:[
      {key:true, f:"V = IR   |   P = I²R = V²/R = VI"},
      {f:"Series:     R = ΣRᵢ"},
      {f:"Parallel:  1/R = Σ(1/Rᵢ)"},
      {section:"Kirchhoff's Laws"},
      {key:true, f:"ΣV = 0  (loop)   |   ΣI = 0  (node/junction)"},
      {f:"Wheatstone bridge:  P/Q = R/S (balanced)"},
      {f:"Terminal voltage:  V = E − Ir"},
    ]},
    {t:"Optics",tag:"Class 12",formulas:[
      {section:"Mirrors & Lenses"},
      {key:true, f:"Mirror eq:  1/v + 1/u = 1/f   |   m = −v/u"},
      {key:true, f:"Lens eq:    1/v − 1/u = 1/f   |   m = v/u"},
      {section:"Refraction"},
      {f:"Snell's law:  n₁sinθ₁ = n₂sinθ₂"},
      {f:"Critical angle:  sinC = 1/n"},
      {section:"Wave Optics (YDSE)"},
      {f:"Fringe width:  β = λD/d"},
      {f:"Bright (constructive):  path diff = nλ"},
      {f:"Dark (destructive):     path diff = (2n−1)λ/2"},
    ]},
    {t:"Modern Physics",tag:"Class 12",formulas:[
      {section:"Bohr's Model (Hydrogen)"},
      {key:true, f:"Eₙ = −13.6/n²  eV   |   rₙ = 0.529n²  Å"},
      {section:"Photoelectric & de Broglie"},
      {f:"Photon energy:  E = hν = hc/λ"},
      {key:true, f:"Photoelectric:  KE_max = hν − φ  (work function)"},
      {f:"de Broglie:  λ = h/mv = 12.3/√V  Å (electron)"},
      {section:"Radioactivity"},
      {key:true, f:"N = N₀e^(−λt)   |   t½ = 0.693/λ"},
      {f:"α-decay: A−4, Z−2   |   β⁻: A, Z+1   |   γ: no change"},
    ]},
  ],
  chemistry:[
    {t:"Mole Concept & Stoichiometry",tag:"Class 11",formulas:[
      {section:"Mole Conversions"},
      {key:true, f:"1 mol = 6.022×10²³ particles  (Avogadro's number Nₐ)"},
      {f:"Moles = mass/M  =  V_STP/22.4  =  N/Nₐ"},
      {section:"Concentration Units"},
      {f:"Molarity  M = n / V(L)"},
      {f:"Molality  m = n / W_solvent(kg)"},
      {section:"pH Scale"},
      {key:true, f:"pH = −log[H⁺]   |   pOH = −log[OH⁻]"},
      {key:true, f:"pH + pOH = 14  (at 25°C)"},
    ]},
    {t:"Atomic Structure",tag:"Class 11",formulas:[
      {section:"Bohr's Hydrogen Atom"},
      {key:true, f:"Eₙ = −13.6/n²  eV   |   rₙ = 0.529n²  Å"},
      {f:"Rydberg:  1/λ = R(1/n₁² − 1/n₂²);  R = 1.097×10⁷ m⁻¹"},
      {section:"Quantum Numbers"},
      {f:"Principal n → shell;  Azimuthal l (0 to n−1) → subshell"},
      {f:"Magnetic m (−l to +l);  Spin s = ±½"},
      {f:"Max electrons: in shell = 2n²;  in subshell = 4l+2"},
      {section:"Filling Rules"},
      {f:"Aufbau principle + Hund's rule + Pauli exclusion"},
    ]},
    {t:"Chemical Bonding",tag:"Class 11",formulas:[
      {section:"VSEPR Geometries"},
      {f:"2 bond pairs → Linear (180°)"},
      {f:"3 BP, 0 LP → Trigonal planar (120°)"},
      {f:"4 BP, 0 LP → Tetrahedral (109.5°)   e.g. CH₄"},
      {f:"4 BP, 1 LP → Pyramidal (107°)        e.g. NH₃"},
      {f:"4 BP, 2 LP → Bent/V-shape (104.5°)  e.g. H₂O"},
      {f:"5 BP → Trigonal bipyramidal;  6 BP → Octahedral"},
      {section:"Hybridisation & MO Theory"},
      {f:"sp (180°) · sp² (120°) · sp³ (109.5°) · sp³d · sp³d²"},
      {f:"LP repulsion > BP repulsion → compressed angles"},
      {key:true, f:"MO Bond Order = (bonding − antibonding e⁻) / 2"},
      {f:"N₂: BO=3;  O₂: BO=2 (paramagnetic);  F₂: BO=1"},
    ]},
    {t:"Thermodynamics",tag:"Class 11",formulas:[
      {key:true, f:"ΔG = ΔH − TΔS"},
      {f:"Spontaneous: ΔG < 0   |   Equilibrium: ΔG = 0"},
      {key:true, f:"ΔG° = −RT lnK = −nFE°"},
      {f:"Hess's law: ΔH is path-independent"},
      {f:"Bond enthalpy: ΔH = Σ(bonds broken) − Σ(bonds formed)"},
      {f:"Endothermic: ΔH > 0   |   Exothermic: ΔH < 0"},
    ]},
    {t:"Equilibrium, pH & Buffers",tag:"Class 11",formulas:[
      {key:true, f:"Kc = [products] / [reactants]  at equilibrium"},
      {f:"Kp = Kc(RT)^Δn   (Δn = mol gas products − reactants)"},
      {section:"Acids, Bases & Buffers"},
      {f:"Weak acid:  [H⁺] = √(Kₐ·C);  pH = ½(pKₐ − logC)"},
      {key:true, f:"Henderson–Hasselbalch:  pH = pKₐ + log([A⁻]/[HA])"},
      {section:"Solubility Product"},
      {f:"AB type:     Ksp = s²"},
      {f:"AB₂ type:    Ksp = 4s³   e.g. PbCl₂"},
    ]},
    {t:"Electrochemistry",tag:"Class 12",formulas:[
      {key:true, f:"E°_cell = E°_cathode − E°_anode"},
      {key:true, f:"Nernst (25°C):  E = E° − (0.0592/n) log Q"},
      {f:"ΔG° = −nFE° = −RT lnK   |   F = 96,500 C/mol"},
      {f:"Faraday's law:  m = ItM / (nF)"},
    ]},
    {t:"Chemical Kinetics",tag:"Class 12",formulas:[
      {key:true, f:"Rate = k[A]ᵐ[B]ⁿ"},
      {f:"Units of k (nth order):  (mol/L)^(1−n) · s⁻¹"},
      {section:"Half-lives"},
      {f:"Zero order:  t½ = [A]₀ / 2k"},
      {key:true, f:"First order:  t½ = 0.693 / k  (independent of [A])"},
      {f:"Second order: t½ = 1 / k[A]₀"},
      {section:"Arrhenius Equation"},
      {key:true, f:"k = A·e^(−Eₐ/RT)"},
      {f:"ln(k₂/k₁) = (Eₐ/R)(1/T₁ − 1/T₂)"},
    ]},
    {t:"Organic Reactions",tag:"Class 12",formulas:[
      {section:"Substitution"},
      {f:"SN1:  3° substrate → carbocation intermediate  (racemization)"},
      {f:"SN2:  1° substrate → backside attack (Walden inversion)"},
      {section:"Addition"},
      {key:true, f:"Markovnikov:  H adds to C with more H  (+ ve intermediate)"},
      {f:"Anti-Markovnikov:  HBr + peroxide → radical mechanism"},
      {f:"Ozonolysis:  C=C → two carbonyl compounds"},
      {section:"Condensation"},
      {f:"Aldol condensation:  base + aldehyde/ketone with α-H"},
      {f:"Cannizzaro reaction:  no α-H aldehyde + strong base → acid + alcohol"},
    ]},
    {t:"Periodic Trends",tag:"Class 11",formulas:[
      {section:"Direction of Trends"},
      {key:true, f:"Atomic radius:  ↑ down group  |  ↓ across period"},
      {key:true, f:"Ionisation Energy (IE):  ↓ down  |  ↑ across  (exceptions: B<Be; O<N; Al<Mg)"},
      {f:"Electronegativity: F highest;  ↑ across, ↓ down"},
      {f:"Electron Affinity (EA): Cl highest  (F has small size → high repulsion)"},
      {f:"Oxidising power (halogens):  F₂ > Cl₂ > Br₂ > I₂"},
    ]},
  ],
  mathematics:[
    {t:"Differentiation",tag:"Class 12",formulas:[
      {section:"Standard Derivatives"},
      {f:"d/dx(xⁿ) = nxⁿ⁻¹   |   d/dx(eˣ) = eˣ   |   d/dx(ln x) = 1/x"},
      {f:"d/dx(sin x) = cos x   |   d/dx(cos x) = −sin x   |   d/dx(tan x) = sec²x"},
      {f:"d/dx(sin⁻¹x) = 1/√(1−x²)   |   d/dx(tan⁻¹x) = 1/(1+x²)"},
      {section:"Rules"},
      {key:true, f:"Product rule:  (uv)' = u'v + uv'"},
      {key:true, f:"Chain rule:    d/dx f(g(x)) = f'(g(x)) · g'(x)"},
      {f:"Quotient rule: (u/v)' = (u'v − uv') / v²"},
      {f:"Logarithmic diff (for xˣ):  y = xˣ → ln y = x ln x → y'/y = ln x + 1"},
    ]},
    {t:"Integration",tag:"Class 12",formulas:[
      {section:"Standard Integrals"},
      {f:"∫xⁿ dx = xⁿ⁺¹/(n+1) + C   |   ∫eˣ dx = eˣ + C   |   ∫(1/x) dx = ln|x| + C"},
      {f:"∫sin x dx = −cos x + C   |   ∫cos x dx = sin x + C   |   ∫sec²x dx = tan x + C"},
      {f:"∫dx/(1+x²) = tan⁻¹x + C   |   ∫dx/√(1−x²) = sin⁻¹x + C"},
      {section:"Techniques"},
      {key:true, f:"Integration by parts (ILATE):  ∫u dv = uv − ∫v du"},
      {f:"Area between curves: ∫[f(x) − g(x)] dx  (between intersections)"},
    ]},
    {t:"Coordinate Geometry",tag:"Class 12",formulas:[
      {section:"Line & Distance"},
      {key:true, f:"Distance: d = √[(x₂−x₁)² + (y₂−y₁)²]"},
      {f:"Slope form:  y − y₁ = m(x − x₁);  m = (y₂−y₁)/(x₂−x₁)"},
      {f:"Circle:  (x−h)² + (y−k)² = r²"},
      {section:"Conics"},
      {f:"Parabola y² = 4ax:  focus = (a,0);  directrix x = −a"},
      {f:"Ellipse x²/a²+y²/b²=1:  c² = a²−b²;  eccentricity e = c/a  (<1)"},
      {f:"Hyperbola x²/a²−y²/b²=1:  c² = a²+b²;  e = c/a  (>1)"},
    ]},
    {t:"Trigonometry",tag:"Class 11",formulas:[
      {section:"Double & Compound Angles"},
      {key:true, f:"sin 2A = 2 sin A cos A"},
      {key:true, f:"cos 2A = cos²A − sin²A = 1 − 2sin²A = 2cos²A − 1"},
      {f:"sin(A±B) = sin A cos B ± cos A sin B"},
      {f:"cos(A±B) = cos A cos B ∓ sin A sin B"},
      {f:"tan(A+B) = (tan A + tan B) / (1 − tan A tan B)"},
      {section:"Triangle Formulas"},
      {f:"Sine rule:  a/sin A = 2R"},
      {f:"Cosine rule: a² = b² + c² − 2bc cos A"},
      {section:"General Solutions"},
      {f:"sin θ = sin α  →  θ = nπ + (−1)ⁿα"},
      {f:"cos θ = cos α  →  θ = 2nπ ± α"},
    ]},
    {t:"Sequences & Series",tag:"Class 11",formulas:[
      {section:"Arithmetic Progression (AP)"},
      {key:true, f:"aₙ = a + (n−1)d"},
      {key:true, f:"Sₙ = n/2 · [2a + (n−1)d]"},
      {section:"Geometric Progression (GP)"},
      {f:"aₙ = ar^(n−1)   |   Sₙ = a(rⁿ−1)/(r−1)"},
      {f:"S∞ = a / (1−r)   (valid for |r| < 1)"},
      {section:"Standard Summations"},
      {f:"Σk   = n(n+1)/2"},
      {f:"Σk²  = n(n+1)(2n+1)/6"},
      {f:"Σk³  = [n(n+1)/2]²"},
      {key:true, f:"Binomial:  (a+b)ⁿ = Σ ⁿCᵣ · aⁿ⁻ʳ · bʳ"},
    ]},
    {t:"Probability & Statistics",tag:"Class 12",formulas:[
      {key:true, f:"P(A∪B) = P(A) + P(B) − P(A∩B)"},
      {f:"Conditional:  P(A|B) = P(A∩B) / P(B)"},
      {key:true, f:"Bayes' theorem:  P(A|B) = P(B|A)·P(A) / P(B)"},
      {section:"Distributions"},
      {f:"Binomial B(n,p):  P(X=r) = ⁿCᵣ pʳ qⁿ⁻ʳ;  mean = np;  σ² = npq"},
      {f:"Normal distribution:  ±σ → 68%;  ±2σ → 95%;  ±3σ → 99.7%"},
    ]},
    {t:"Vectors & 3D Geometry",tag:"Class 12",formulas:[
      {section:"Vector Products"},
      {key:true, f:"Dot product:  a⃗·b⃗ = |a||b|cosθ = Σ aᵢbᵢ  (scalar)"},
      {key:true, f:"Cross product: |a⃗×b⃗| = |a||b|sinθ  (direction: right-hand rule)"},
      {f:"a⃗·b⃗ = 0 ↔ perpendicular   |   a⃗×b⃗ = 0⃗ ↔ parallel"},
      {section:"3D Line & Plane"},
      {f:"Symmetric line: (x−x₁)/l = (y−y₁)/m = (z−z₁)/n"},
      {f:"Dist from point to plane:  |ax₁+by₁+cz₁+d| / √(a²+b²+c²)"},
    ]},
    {t:"Matrices & Determinants",tag:"Class 12",formulas:[
      {f:"2×2 det: ad − bc"},
      {f:"3×3 det: expand along any row or column"},
      {key:true, f:"det(AB) = det(A)·det(B)   |   det(A⁻¹) = 1/det(A)"},
      {key:true, f:"A⁻¹ = adj(A) / det(A)"},
      {f:"AX = B has unique solution iff det(A) ≠ 0"},
      {f:"Cramer's rule:  x = Dₓ/D,  y = Dy/D,  z = Dz/D"},
    ]},
  ],
  biology:[
    {t:"Cell Biology",tag:"Class 11",formulas:[
      {section:"Prokaryote vs Eukaryote"},
      {f:"Prokaryote:  no nucleus;  70S ribosomes;  no membrane organelles"},
      {f:"Eukaryote:   nucleus + membrane organelles;  80S ribosomes"},
      {f:"Exception:  Mitochondria & Chloroplasts use 70S ribosomes"},
      {section:"Key Theories"},
      {f:"Cell theory:  Schleiden + Schwann + Virchow"},
      {f:"Fluid mosaic model:  Singer & Nicolson (1972)"},
      {key:true, f:"Endosymbiosis (Margulis):  Mitochondria & Chloroplasts from ancient prokaryotes"},
    ]},
    {t:"Photosynthesis",tag:"Class 11",formulas:[
      {key:true, f:"Overall:  6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂  (light energy)"},
      {section:"Light Reactions  (Thylakoid membrane)"},
      {f:"PS II → PS I  |  H₂O is oxidised → O₂ released"},
      {f:"Products:  ATP + NADPH  (used in Calvin cycle)"},
      {section:"Calvin Cycle  (Stroma)"},
      {key:true, f:"CO₂ + RuBP → 2 × 3-PGA  (enzyme: RuBisCO)"},
      {section:"C4 & CAM"},
      {f:"C3:  first product = 3-PGA  (e.g. wheat, rice)"},
      {f:"C4:  OAA → bundle sheath  (Kranz anatomy; e.g. maize, sugarcane)"},
      {f:"CAM:  nocturnal CO₂ fixation  (stomata open at night; e.g. cacti)"},
    ]},
    {t:"Cellular Respiration",tag:"Class 11",formulas:[
      {section:"Pathway & Yield"},
      {f:"Glycolysis (cytoplasm):   glucose → 2 pyruvate;  net 2 ATP + 2 NADH"},
      {f:"Link reaction (matrix):   pyruvate → acetyl-CoA;  2 NADH + 2 CO₂"},
      {f:"Krebs cycle (matrix):     6 NADH + 2 FADH₂ + 2 ATP + 4 CO₂  per glucose"},
      {f:"ETC (inner mitoch. membrane): NADH → 2.5 ATP;  FADH₂ → 1.5 ATP"},
      {key:true, f:"Total ATP ≈ 30–32 per glucose  (aerobic)"},
      {section:"Fermentation  (anaerobic)"},
      {f:"Yeast:    glucose → ethanol + CO₂  (2 ATP)"},
      {f:"Muscle:  glucose → lactic acid  (2 ATP)"},
    ]},
    {t:"Genetics",tag:"Class 12",formulas:[
      {section:"Mendel's Laws"},
      {f:"Law of Segregation  +  Law of Independent Assortment"},
      {key:true, f:"Monohybrid (Tt × Tt):  phenotypic 3:1  |  genotypic 1:2:1"},
      {key:true, f:"Dihybrid (TtYy × TtYy):  phenotypic 9:3:3:1"},
      {section:"Sex Determination & Linkage"},
      {f:"XY (male) + XX (female) in mammals"},
      {f:"X-linked recessive:  haemophilia, colour blindness (carried by females)"},
      {section:"Hardy–Weinberg"},
      {key:true, f:"p² + 2pq + q² = 1   (equilibrium = no evolution)"},
    ]},
    {t:"Human Physiology",tag:"Class 12",formulas:[
      {section:"Cardiovascular"},
      {f:"SA node (pacemaker, 72 bpm) → AV node → Bundle of His → Purkinje fibres"},
      {f:"Blood components:  RBC (O₂);  WBC (immunity);  Platelets (clotting);  Plasma"},
      {section:"Digestion"},
      {f:"Mouth (amylase) → Stomach (pepsin + HCl) → Small intestine (all enzymes) → Absorption"},
      {f:"Parietal cells → HCl;  Chief cells → pepsinogen;  pH optimum for pepsin = 1.5–2"},
      {section:"Kidney & Neurons"},
      {f:"Kidney: filtration → reabsorption → secretion"},
      {key:true, f:"ADH ↑ water reabsorption;  Aldosterone ↑ Na⁺ reabsorption"},
      {f:"Neuron: resting potential = −70 mV;  action potential peak = +35 mV"},
    ]},
    {t:"Plant Physiology",tag:"Class 11",formulas:[
      {section:"Transport"},
      {f:"Transpiration pull (cohesion–tension):  leaves → xylem → roots"},
      {f:"Phloem:  pressure–flow hypothesis for organic solutes"},
      {section:"Phytohormones"},
      {key:true, f:"Auxin → cell elongation;  Gibberellin → internode elongation;  Cytokinin → cell division"},
      {f:"ABA → stomatal closure, dormancy;  Ethylene → fruit ripening, senescence"},
      {section:"Photoperiodism"},
      {f:"Short-day plants (SDP): flower in short days  |  Long-day plants (LDP): flower in long days"},
      {f:"Day-neutral plants: flowering independent of photoperiod"},
    ]},
    {t:"Ecology",tag:"Class 12",formulas:[
      {key:true, f:"10% law  (Lindemann):  only 10% energy transfers between trophic levels"},
      {f:"Energy pyramid:  always upright  |  Biomass pyramid: can be inverted (aquatic)"},
      {key:true, f:"Logistic growth:  dN/dt = rN[(K−N)/K]  (S-shaped / sigmoidal curve)"},
      {f:"Biodiversity hotspot criteria:  >1500 endemic plants  +  >70% habitat loss"},
      {section:"GWP (100-year)"},
      {f:"CO₂ = 1  |  CH₄ ≈ 25  |  N₂O ≈ 298  |  CFCs ≈ 1000s"},
      {f:"Primary succession:  lichens → moss → grass → shrubs → climax forest"},
    ]},
    {t:"Biotechnology",tag:"Class 12",formulas:[
      {section:"Tools & Techniques"},
      {key:true, f:"Restriction enzymes cut at palindromic sites  (e.g. EcoRI cuts GAATTC)"},
      {f:"Vectors:  plasmid (ori + selectable marker + MCS);  bacteriophage"},
      {section:"PCR Cycle Temperatures"},
      {f:"Denaturation 94°C → Annealing 55°C → Extension (Taq polymerase) 72°C"},
      {f:"Gel electrophoresis:  DNA separated by size;  small fragments travel farthest"},
      {section:"GM Organisms"},
      {f:"Bt cotton:  cry1Ac gene from Bacillus thuringiensis → kills bollworm"},
      {f:"Golden Rice:  β-carotene (pro-vitamin A) in endosperm"},
      {f:"Human insulin:  recombinant E. coli carrying pro-insulin gene"},
    ]},
  ]
};

// ═══════════════════════════════════════════════════════════════
// RANKS, HELPERS
// ═══════════════════════════════════════════════════════════════
const RANKS=[
  {min:0,name:"Bronze Starter",emoji:"🥉",color:"#B45309",next:250},
  {min:250,name:"Silver Learner",emoji:"🥈",color:"#64748B",next:800},
  {min:800,name:"Gold Student",emoji:"🥇",color:"#D97706",next:2000},
  {min:2000,name:"Platinum Scholar",emoji:"🏅",color:"#0891B2",next:5000},
  {min:5000,name:"Diamond Master",emoji:"💎",color:"#7C3AED",next:null},
];
const getRank=xp=>{let r=RANKS[0];for(const x of RANKS)if(xp>=x.min)r=x;return r;};
const LS={
  get:(k,d)=>{try{const v=localStorage.getItem(k);return v?JSON.parse(v):d;}catch{return d;}},
  set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch{}},
  remove:(k)=>{try{localStorage.removeItem(k);}catch{}}
};

/*
  JEEForge v4.2 — New localStorage Keys (additive only)
  ─────────────────────────────────────────────────────
  jf_v29_migrated   boolean           One-time migration flag
  jf_mistake_book   MistakeEntry[]    Enhanced wrong-answer tracking
  jf_mock_history   MockResult[]      Completed mock test results
  jf_mock_draft     MockDraft|null    In-progress mock test state
  jf_booster_draft  BoosterDraft|null In-progress exam booster session
  jf_booster_hist   BoosterResult[]   Completed booster sessions
  jf_rank_history   RankSnapshot[]    Weekly rank estimate snapshots
  jf_doubts_hist    DoubtEntry[]      AI doubt solver conversation history
  jf_pyq_attempted  number[]          IDs of practiced PYQ questions
*/
const todayStr=()=>new Date().toDateString();
const XP_TABLE={easy:5,medium:10,hard:20,extreme:35};
const TIMER_TABLE={easy:45,medium:35,hard:25,extreme:20};
const subjectsForExam=ex=>ex==="NEET"?["physics","chemistry","biology"]:["physics","chemistry","mathematics"];
const shuffle=arr=>[...arr].sort(()=>Math.random()-0.5);
function getWeekDays(){
  const n=new Date();const dow=n.getDay();const labels=["Su","Mo","Tu","We","Th","Fr","Sa"];
  return Array.from({length:7},(_,i)=>{
    const d=new Date(n);d.setDate(n.getDate()-dow+i);
    return{label:labels[i],dateStr:d.toDateString(),isToday:d.toDateString()===n.toDateString()};
  });
}
function getDiffColors(d){
  const dark=document.body.classList.contains('dark');
  const m={
    easy:dark?{bg:"#064E3B",col:"#6EE7B7",bdr:"#065F46"}:{bg:"#DCFCE7",col:"#166534",bdr:"#BBF7D0"},
    medium:dark?{bg:"#451A03",col:"#FCD34D",bdr:"#78350F"}:{bg:"#FEF9C3",col:"#854D0E",bdr:"#FDE047"},
    hard:dark?{bg:"#450A0A",col:"#FCA5A5",bdr:"#7F1D1D"}:{bg:"#FEE2E2",col:"#991B1B",bdr:"#FECACA"},
    extreme:dark?{bg:"#2E1065",col:"#C4B5FD",bdr:"#4C1D95"}:{bg:"#EDE9FE",col:"#5B21B6",bdr:"#C4B5FD"}
  };
  return m[d]||m.medium;
}

// ═══════════════════════════════════════════════════════════════
// APP STATE
// ═══════════════════════════════════════════════════════════════
let dark=LS.get("jf_dark",(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches));
let step="splash";
let profile=LS.get("jf_profile",{exam:null,level:null,name:"",weakSubjects:[],weakChapters:{}});
let navTab="home";
let quizQ=null,quizPool=[],qIdx=0,chosen=null,showSol=false;
let weakChapSel=LS.get("jf_weak",{});
let expandedSubj=null,expandedNote=null;
let postExamFeel="";
let diffModalOpen=false;
let currentDiff=null;
let stats=LS.get("jf_stats",{correct:0,total:0,streak:0});
let streakData=LS.get("jf_streak",{count:0,lastDate:"",activeDays:[],xp:0});
let subStats=LS.get("jf_subStats",{});
let diffStats=LS.get("jf_diffStats",{});
let sesStats={correct:0,total:0};

// ═══════════════════════════════════════════════════════════════
// MONETISATION — PLAN TIERS
// ═══════════════════════════════════════════════════════════════



// Daily question limit for free users


/* [v6] removed: getUserPlan — see JEEForge v6 auth layer */
/* [v6] removed: setUserPlan — see JEEForge v6 auth layer */
/* ISO week id like "2026-48" (the streak freeze resets every Monday). */
function jfIsoWeek(t){const d=new Date(t||Date.now());d.setHours(0,0,0,0);d.setDate(d.getDate()+3-(d.getDay()+6)%7);const w1=new Date(d.getFullYear(),0,4);return d.getFullYear()+'-'+(1+Math.round(((d-w1)/86400000-3+(w1.getDay()+6)%7)/7));}
function isPlanAtLeast(required) { return jfPlanRank(getUserPlan()) >= jfPlanRank(required); }
function getFreeQuestionsToday(){
  const today = new Date().toDateString();
  const stored = LS.get('jf_fq_' + today, 0);
  return stored;
}
function incrementFreeQuestions(){
  const today = new Date().toDateString();
  const stored = LS.get('jf_fq_' + today, 0);
  LS.set('jf_fq_' + today, stored + 1);
  // v5.0 spec keys (jf_daily_q_count + jf_daily_q_date)
  const specDate = LS.get('jf_daily_q_date', '');
  if (specDate !== today) {
    LS.set('jf_daily_q_count', 1);
    LS.set('jf_daily_q_date', today);
  } else {
    LS.set('jf_daily_q_count', (LS.get('jf_daily_q_count', 0) + 1));
  }
  // Gentle nudge at 80% of limit (first dismiss allowed)
  const totalToday = LS.get('jf_daily_q_count', 0);
  const NUDGE_THRESHOLD = Math.floor(FREE_DAILY_LIMIT * 0.8);
  if (!isPlanAtLeast('basic') && totalToday === NUDGE_THRESHOLD) {
    const dismissed = LS.get('jf_nudge_dismissed_' + today, false);
    if (!dismissed) {
      setTimeout(() => {
        showToast('📊 ' + (FREE_DAILY_LIMIT - totalToday) + ' free questions left today. Upgrade for unlimited!', 'info');
      }, 800);
    }
  }
}
function canPractice(){
  if(_jfServerBlockedToday() && !isPlanAtLeast('basic')) return false;
  if(_jfBackendConfigured() && _jfUser) return true; // server decides in renderQuiz
  if(isPlanAtLeast('basic')) return true;
  return getFreeQuestionsToday() < FREE_DAILY_LIMIT;
}
function freeQuestionsLeft(){
  if(isPlanAtLeast('basic')) return Infinity;
  return Math.max(0, FREE_DAILY_LIMIT - getFreeQuestionsToday());
}

// ── Show upgrade sheet ────────────────────────────────────────
/* [v6] removed: openPlanSheet — see JEEForge v6 auth layer */
function closePlanSheet(){
  const el = document.getElementById('plan-sheet-root');
  if(el) el.remove();
}
// v5.0: Bridge — existing openPlanSheet() calls now go through showUpgradeSheet()
// This ensures Razorpay integration is used everywhere the old sheet was called.
/* [v6] removed: _originalOpenPlanSheet — see JEEForge v6 auth layer */
// Redefine to use the new upgrade sheet
/* [v6] removed: openPlanSheet — see JEEForge v6 auth layer */
/* [v6] removed: selectPlan — see JEEForge v6 auth layer */

// ── Daily upgrade nudge for free users ───────────────────────
function shouldShowNudge(){
  if(isPlanAtLeast('basic')) return false;
  const lastShown = LS.get('jf_nudge_date','');
  const today = new Date().toDateString();
  return lastShown !== today;
}
function markNudgeShown(){
  LS.set('jf_nudge_date', new Date().toDateString());
}
function injectUpgradeNudge(){
  if (JF_IS_PLAY_BUILD) return;
  // New users first see their goal and practice. Upgrade banner only after day 3, or once the free limit is hit.
  let _first = LS.get('jf_first_seen', 0); if (!_first) { _first = Date.now(); LS.set('jf_first_seen', _first); }
  if (Date.now() - _first < 3 * 86400000 && canPractice()) { document.querySelectorAll('.upgrade-nudge').forEach(n=>n.remove()); return; }
  // Remove any existing nudge
  document.querySelectorAll('.upgrade-nudge').forEach(n=>n.remove());
  if(!shouldShowNudge() && !isPlanAtLeast('basic')){ /* still show in home */ }
  if(!isPlanAtLeast('basic')){
    const left = freeQuestionsLeft();
    const homeTop = document.getElementById('home-scroll-top');
    if(!homeTop) return;
    const nudge = document.createElement('div');
    nudge.className = 'upgrade-nudge';
    nudge.onclick = ()=>openPlanSheet('basic');
    nudge.innerHTML = `
      <div class="upgrade-nudge-icon">🚀</div>
      <div class="upgrade-nudge-text">
        <div class="upgrade-nudge-title">${left <= 5 ? '⚠️ Only '+left+' free questions left today!' : 'Unlock unlimited practice'}</div>
        <div class="upgrade-nudge-sub">${jfCheapestPrice('basic') ? 'Plans from ' + jfRupees(jfCheapestPrice('basic')) : 'See plans'}</div>
      </div>
      <div class="upgrade-nudge-cta">View plans →</div>`;
    homeTop.insertAdjacentElement('afterend', nudge);
    markNudgeShown();
  }
}

let timeLeft=null;
let timerInterval=null;
let questionHistory=new Set(); // Track shown questions for variety

jfApplyTheme();

// ═══════════════════════════════════════════════════════════════
// CHAPTER → CLASS MAPPING
// ═══════════════════════════════════════════════════════════════
const CLASS11_CHAPTERS = {
  physics: ["Physics & Measurement","Kinematics","Laws of Motion","Work, Energy & Power","Rotational Motion","Gravitation","Properties of Solids & Liquids","Thermodynamics","Kinetic Theory of Gases","Oscillation & Waves"],
  chemistry: ["Some Basic Concepts in Chemistry","Atomic Structure","Chemical Bonding & Molecular Structure","Equilibrium","Chemical Thermodynamics","Classification of Elements & Periodicity","Some Basic Principles of Organic Chemistry","Hydrocarbons","Redox Reactions & Electrochemistry","Environmental Chemistry"],
  mathematics: ["Trigonometry","Complex Numbers & Quadratic Equations","Sequence & Series","Binomial Theorem","Coordinate Geometry","Sets, Relations & Functions","Permutations & Combinations","Statistics & Probability","Limit, Continuity & Differentiability"],
  biology: ["The Living World","Biological Classification","Plant Kingdom","Animal Kingdom","Morphology of Flowering Plants","Anatomy of Flowering Plants","Structural Organisation in Animals","Cell: The Unit of Life","Biomolecules","Cell Cycle & Cell Division","Transport in Plants","Mineral Nutrition","Photosynthesis in Higher Plants","Respiration in Plants","Plant Growth & Development","Digestion & Absorption","Breathing & Exchange of Gases","Body Fluids & Circulation","Excretory Products & Elimination","Locomotion & Movement","Neural Control & Coordination","Chemical Coordination & Integration"]
};

// ── ANSWER SHUFFLER (Fisher-Yates) ──────────────────────────────
// THE key fix: each question gets options shuffled at render time
// so the correct answer is NOT always A or B
/* Options can be shuffled only when nothing refers to their position. */
const JF_POSITIONAL_OPT = /\b(all|none|both|neither) of (the )?(above|these|them)\b|\b(both|only) \(?[a-d]\)? and \(?[a-d]\)?\b|\(?[a-d]\)? (and|&) \(?[a-d]\)? (both|are correct)/i;
const JF_POSITIONAL_SOL = /\b(option|opt\.?|choice|answer is)\s*\(?[a-d]\)?(?![a-z])|\([a-d]\)/i;
function jfCanShuffle(q) {
  if (!q || !Array.isArray(q.o) || q.o.length < 2) return false;
  if (q.noShuf || q.pyq || (q.type && q.type !== 'mcq')) return false;
  if (q.o.some(o => JF_POSITIONAL_OPT.test(String(o)))) return false;
  return !JF_POSITIONAL_SOL.test(String(q.sol || '')) && !JF_POSITIONAL_SOL.test(String(q.con || ''));
}
function shuffleQuestion(q) {
  if (!jfCanShuffle(q) || q._shuf) return q;
  const pairs = q.o.map((text, i) => ({ text, correct: i === q.a }));
  for (let i = pairs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
  }
  return { ...q, o: pairs.map(p => p.text), a: pairs.findIndex(p => p.correct), _shuf: 1 };
}

function getAllowedDifficulties(level) {
  // All difficulties unlocked for every user
  return ['easy', 'medium', 'hard', 'extreme'];
}

function getChapterClass(subj, ch) {
  return (CLASS11_CHAPTERS[subj] || []).includes(ch) ? 'class11' : 'class12';
}

const fisherShuffle = arr => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// ═══════════════════════════════════════════════════════════════
// SMART QUESTION POOL ALGORITHM — Level + Difficulty aware (v6 FIXED)
// ═══════════════════════════════════════════════════════════════
/* Chapters dropped from the JEE Main syllabus (NTA 2024+). Hidden for JEE Main students. */
const JF_JEE_MAIN_DROPPED = /s-?block|environmental chemistry|chemistry in everyday life|mathematical reasoning|surface chemistry|polymers/i;
function jfInExam(q) {
  const ex = (profile && profile.exam) || 'JEE_MAIN';
  if (q.pyq && typeof jfPyqAllowed === 'function' && !jfPyqAllowed(q, ex)) return false;
  if (ex === 'NEET') return q.s !== 'mathematics';
  if (q.s === 'biology') return false;
  if (ex === 'JEE_MAIN' && JF_JEE_MAIN_DROPPED.test(q.ch || '')) return false;
  return true;
}
function buildPool(diff=null, subjectFilter=null){
  const subjs = subjectFilter ? [subjectFilter] : subjectsForExam(profile.exam==="NEET"?"NEET":"JEE");
  const level = profile.level || 'class12';
  const allowedDiffs = getAllowedDifficulties(level);

  // Auto-determine difficulty from accuracy
  const acc = stats.total > 5 ? stats.correct / stats.total : 0.5;
  let targetDiff = diff;
  if (!targetDiff) {
    if (acc >= 0.82) targetDiff = 'extreme';
    else if (acc >= 0.65) targetDiff = 'hard';
    else if (acc >= 0.45) targetDiff = 'medium';
    else targetDiff = 'easy';
  }
  if (!allowedDiffs.includes(targetDiff)) targetDiff = allowedDiffs[allowedDiffs.length - 1];

  // ── BUG FIX: Build filtered pool with progressive fallbacks ──
  // Step 1: Questions of the target difficulty for current subjects & level
  let allSubjQ = Q.filter(q => subjs.includes(q.s) && jfInExam(q));
  let levelQ = level === 'class11'
    ? allSubjQ.filter(q => getChapterClass(q.s, q.ch) === 'class11')
    : allSubjQ;

  let filtered = levelQ.filter(q => q.d === targetDiff);

  // Step 2: Relax level constraint (keep subjects + difficulty)
  if (filtered.length < 5) {
    filtered = allSubjQ.filter(q => q.d === targetDiff);
  }

  // Step 3: Relax subject constraint (keep difficulty, any subject)
  if (filtered.length < 5) {
    filtered = allSubjQ.filter(q => q.d === targetDiff); // never serve another exam's subject
  }

  // Step 4: For adaptive OR tiny pools — mix adjacent difficulty levels
  if (filtered.length < 3 || diff === null) {
    const diffOrder = ['easy','medium','hard','extreme'];
    const idx = diffOrder.indexOf(targetDiff);
    // Include adjacent levels: e.g. if hard, also include medium and extreme
    const adjacent = diffOrder.filter((_, i) => Math.abs(i - idx) <= 1);
    const mixedPool = allSubjQ.filter(q => adjacent.includes(q.d));
    if (mixedPool.length > filtered.length) filtered = mixedPool;
  }

  // Step 5: Absolute fallback — return all available questions for subjects
  if (filtered.length === 0) {
    filtered = allSubjQ;
  }


  // Prioritize weak chapters
  const weak = filtered.filter(q => (weakChapSel[q.s]||[]).includes(q.ch));
  const rest = filtered.filter(q => !(weakChapSel[q.s]||[]).includes(q.ch));
  const shuffled = [...fisherShuffle(weak), ...fisherShuffle(rest)];
  const unseen = shuffled.filter(q => !questionHistory.has(q.id));
  const seen = shuffled.filter(q => questionHistory.has(q.id));
  if(unseen.length===0) questionHistory.clear();

  return [...unseen, ...seen].map(shuffleQuestion);
}
// ═══════════════════════════════════════════════════════════════
// CONNECTIVITY MANAGER
// ═══════════════════════════════════════════════════════════════
'use strict';
const ConnectivityManager = (() => {
  let _online = navigator.onLine;
  const _listeners = [];

  function _notify(online) {
    _online = online;
    showToast(
      online ? '✅ Back online' : '📴 Offline — core features still work',
      online ? 'success' : 'warn'
    );
    _updateHeaderDot(online);
    _listeners.forEach(fn => { try { fn(online); } catch(e) {} });
  }

  function _updateHeaderDot(online) {
    const dot = document.getElementById('connectivity-dot');
    if (!dot) return;
    dot.style.background = online ? 'var(--success)' : 'var(--warn)';
    dot.title = online ? 'Online' : 'Offline — core features available';
  }

  window.addEventListener('online',  () => _notify(true));
  window.addEventListener('offline', () => _notify(false));

  // Call after DOM loads to set initial dot state
  window.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => _updateHeaderDot(_online), 2000);
  });

  return {
    isOnline: () => _online,

    requireOnline(featureName, callback) {
      if (!_online) {
        showToast(`📡 "${featureName}" needs internet`, 'warn');
        return false;
      }
      if (typeof callback === 'function') callback();
      return true;
    },

    onChange(fn) {
      if (typeof fn === 'function') _listeners.push(fn);
    }
  };
})();

// ═══════════════════════════════════════════════════════════════
// MISTAKE BOOK — DATA LAYER (UI in Part 2)
// ═══════════════════════════════════════════════════════════════
'use strict';
const MISTAKE_BOOK_MAX = 200;

function getMistakeBook() {
  const data = LS.get('jf_mistake_book', []);
  return Array.isArray(data) ? data : [];
}

function recordMistake(q, studentAnswerIndex) {
  'use strict';
  if (!q || typeof q.id === 'undefined') return;
  try {
    const book = getMistakeBook();
    const existing = book.find(m => m.id === q.id);
    if (existing) {
      existing.wrongCount = (existing.wrongCount || 1) + 1;
      existing.lastWrong = new Date().toDateString();
      existing.studentAnswer = studentAnswerIndex;
    } else {
      book.push({
        id: q.id,
        subject: q.s || 'unknown',
        chapter: q.ch || 'unknown',
        difficulty: q.d || 'medium',
        wrongCount: 1,
        lastWrong: new Date().toDateString(),
        studentAnswer: typeof studentAnswerIndex === 'number' ? studentAnswerIndex : -1,
        correctAnswer: typeof q.a === 'number' ? q.a : 0
      });
    }
    // Prune if over limit — remove oldest entries
    if (book.length > MISTAKE_BOOK_MAX) {
      book.sort((a, b) => new Date(a.lastWrong) - new Date(b.lastWrong));
      book.splice(0, book.length - MISTAKE_BOOK_MAX);
    }
    LS.set('jf_mistake_book', book);
  } catch(e) {
    console.warn('[MistakeBook] recordMistake error:', e);
  }
}

function removeMistake(questionId) {
  'use strict';
  try {
    const book = getMistakeBook().filter(m => m.id !== questionId);
    LS.set('jf_mistake_book', book);
  } catch(e) {
    console.warn('[MistakeBook] removeMistake error:', e);
  }
}

function getMistakePatterns() {
  'use strict';
  try {
    const book = getMistakeBook();
    if (!book.length) return [];
    const chapterCount = {};
    book.forEach(m => {
      if (!m.subject || !m.chapter) return;
      const key = `${m.subject}|||${m.chapter}`;
      chapterCount[key] = (chapterCount[key] || 0) + (m.wrongCount || 1);
    });
    return Object.entries(chapterCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([k, v]) => ({
        chapter: k.split('|||')[1] || 'Unknown',
        subject: k.split('|||')[0] || 'unknown',
        count: v
      }));
  } catch(e) {
    console.warn('[MistakeBook] getMistakePatterns error:', e);
    return [];
  }
}

function buildMistakeBookPool() {
  'use strict';
  try {
    const book = getMistakeBook();
    if (!book.length) return [];
    const ids = new Set(book.map(m => m.id));
    const pool = Q.filter(q => ids.has(q.id));
    // Sort by wrongCount descending so most-failed appear first
    const countMap = {};
    book.forEach(m => { countMap[m.id] = m.wrongCount || 1; });
    pool.sort((a, b) => (countMap[b.id] || 0) - (countMap[a.id] || 0));
    return pool.map(shuffleQuestion);
  } catch(e) {
    console.warn('[MistakeBook] buildMistakeBookPool error:', e);
    return [];
  }
}

// ═══════════════════════════════════════════════════════════════
// RANK ESTIMATOR — DATA LAYER (UI in Part 2)
// ═══════════════════════════════════════════════════════════════
'use strict';

// JEE Main score → percentile (historical approximation)
const JEE_MAIN_PERCENTILE_CURVE = [
  {score:0,   pct:0},    {score:20,  pct:15},   {score:40,  pct:30},
  {score:60,  pct:48},   {score:80,  pct:62},   {score:100, pct:73},
  {score:120, pct:82},   {score:140, pct:89},   {score:160, pct:93},
  {score:180, pct:96},   {score:200, pct:97.5}, {score:220, pct:98.5},
  {score:250, pct:99},   {score:275, pct:99.5}, {score:300, pct:99.9}
];

// NEET score → percentile
const NEET_PERCENTILE_CURVE = [
  {score:0,   pct:0},    {score:100, pct:20},   {score:200, pct:40},
  {score:300, pct:60},   {score:400, pct:75},   {score:450, pct:82},
  {score:500, pct:88},   {score:550, pct:93},   {score:600, pct:96},
  {score:640, pct:98},   {score:670, pct:99},   {score:700, pct:99.7},
  {score:720, pct:99.99}
];

function interpolatePercentile(score, curve) {
  'use strict';
  if (!curve || !curve.length) return 0;
  if (score <= curve[0].score) return curve[0].pct;
  if (score >= curve[curve.length - 1].score) return curve[curve.length - 1].pct;
  for (let i = 0; i < curve.length - 1; i++) {
    if (score >= curve[i].score && score <= curve[i + 1].score) {
      const t = (score - curve[i].score) / (curve[i + 1].score - curve[i].score);
      return curve[i].pct + t * (curve[i + 1].pct - curve[i].pct);
    }
  }
  return 0;
}

function calculateRankEstimate() {
  'use strict';
  try {
    const _freshProfile = LS.get('jf_profile', {});
    const isNEET = _freshProfile.exam === 'NEET' || _freshProfile.exam === 'NEET UG';
    const subs = isNEET
      ? { physics: 0.25, chemistry: 0.25, biology: 0.50 }
      : { physics: 0.33, chemistry: 0.33, mathematics: 0.34 };

    const subStatsNow = LS.get('jf_subStats', {});
    if(Object.keys(subStatsNow).length===0) return null;
    let weightedAccuracy = 0;
    let totalWeight = 0;

    Object.entries(subs).forEach(([subj, weight]) => {
      const ss = subStatsNow[subj];
      if (ss && ss.total >= 5) {
        weightedAccuracy += (ss.correct / ss.total) * weight;
        totalWeight += weight;
      }
    });

    if (totalWeight < 0.2) return null; // Not enough data yet

    const normalizedAcc = weightedAccuracy / totalWeight;
    const totalMarks = isNEET ? 720 : 300;
    // Conservative factor: practice accuracy → exam score estimate
    const estimatedScore = Math.round(normalizedAcc * totalMarks * 0.80);
    const curve = isNEET ? NEET_PERCENTILE_CURVE : JEE_MAIN_PERCENTILE_CURVE;
    const percentile = interpolatePercentile(estimatedScore, curve);
    const totalCandidates = isNEET ? 2200000 : 1200000;
    const estimatedAIR = Math.max(1, Math.round(totalCandidates * (1 - percentile / 100)));

    const _totalQs=Object.values(subStatsNow||{}).reduce((s,ss)=>s+(ss.total||0),0);
    const _nSess=LS.get('jf_sessions',[]).length;
    const _rankConf=_totalQs>=200&&_nSess>=5
      ?{level:'high',label:'High Confidence',color:'var(--success)',
        reason:`Based on ${_totalQs} questions, ${_nSess} sessions`}
      :_totalQs>=50&&_nSess>=2
      ?{level:'medium',label:'Medium Confidence',color:'var(--warn)',
        reason:`Based on ${_totalQs} questions — practice more for accuracy`}
      :{level:'low',label:'Low Confidence',color:'var(--text3)',
        reason:'Answer 50+ questions per subject for a reliable estimate'};

    const result = {
      score: estimatedScore,
      totalMarks,
      percentile: Math.round(percentile * 10) / 10,
      estimatedAIR,
      isNEET,
      calculatedAt: Date.now(),
      confidence: _rankConf,
      subjectBreakdown: Object.entries(subs).map(([subj, weight]) => {
        const ss = subStatsNow[subj] || { correct: 0, total: 0 };
        return {
          subject: subj,
          accuracy: ss.total > 0 ? Math.round(ss.correct / ss.total * 100) : 0,
          total: ss.total
        };
      }).sort((a, b) => a.accuracy - b.accuracy)
    };

    // Save weekly snapshot
    const history = LS.get('jf_rank_history', []);
    const lastSnap = history[history.length - 1];
    const oneWeekAgo = Date.now() - 7 * 86400000;
    if (!lastSnap || lastSnap.calculatedAt < oneWeekAgo) {
      history.push({ ...result });
      if (history.length > 12) history.splice(0, history.length - 12); // Keep 12 weeks
      LS.set('jf_rank_history', history);
    }

    return result;
  } catch(e) {
    console.warn('[RankEstimator] calculation error:', e);
    return null;
  }
}

// ═══════════════════════════════════════════════════════════════
// V28 → V29 DATA MIGRATION
// ═══════════════════════════════════════════════════════════════
function migrateV28ToV29() {
  'use strict';
  const migrated = LS.get('jf_v29_migrated', false);
  if (migrated) return;

  try {
    // Migrate jf_incorrect (simple ID array) → jf_mistake_book (rich objects)
    const oldIncorrect = LS.get('jf_incorrect', []);
    const existingBook = LS.get('jf_mistake_book', []);

    if (oldIncorrect.length > 0 && existingBook.length === 0) {
      const newBook = oldIncorrect.map(id => {
        const q = Q.find(question => question.id === id);
        if (!q) return null;
        return {
          id: q.id,
          subject: q.s || 'unknown',
          chapter: q.ch || 'unknown',
          difficulty: q.d || 'medium',
          wrongCount: 1,
          lastWrong: new Date().toDateString(),
          studentAnswer: -1,
          correctAnswer: typeof q.a === 'number' ? q.a : 0
        };
      }).filter(Boolean);
      LS.set('jf_mistake_book', newBook);
    }

    LS.set('jf_v29_migrated', true);
    console.log('[JEEForge v4.2] Migration complete.');
  } catch(e) {
    console.warn('[JEEForge v4.2] Migration error (non-critical):', e);
    // Never block app start for migration errors
    LS.set('jf_v29_migrated', true);
  }
}

// ═══════════════════════════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════════════════════════
window.addEventListener('DOMContentLoaded',()=>{
  // Register service worker — inlined as Blob so it works in single-file deployments
  // v8.0: the Android app serves its files from inside the APK, so it needs no service worker (and must not keep one).
  if (JF_NATIVE_APP && 'serviceWorker' in navigator) navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister())).catch(() => {});
  else if ('serviceWorker' in navigator) {
    // v7.7: only remove stray workers that are not /sw.js. (The old check unregistered our own worker on every load,
    // so the app could not open offline.)
    navigator.serviceWorker.getRegistrations().then(regs=>{
      regs.forEach(r=>{ const w = r.active || r.waiting || r.installing; const s = (w && w.scriptURL) || ''; if (s && !/\/sw\.js(\?|$)/.test(s)) r.unregister(); });
    });
    navigator.serviceWorker.register('/sw.js', { scope: '/' })
      .then(() => console.log('[SW] Registered'))
      .catch(e => console.warn('[SW] Registration failed (non-critical):', e));
  }
  // ── VERSION GUARD ──
  const APP_VER = '5.0';  // JEEForge v5.0
  const storedVer = localStorage.getItem('jf_ver');
  if(storedVer !== APP_VER && storedVer !== '14.0' && storedVer !== '9.0' && storedVer !== '6.0' && storedVer !== '5.0' && storedVer !== '3.2' && storedVer !== '3.1' && storedVer !== '3.0' && storedVer !== '14.0'){
    // Only clear non-auth, non-user data on version upgrade (preserve API key)
    Object.keys(localStorage).filter(k=>k.startsWith('jf_') && !k.startsWith('jf_auth') && !k.startsWith('jf_profile_') && !k.startsWith('jf_stats_') && !k.startsWith('jf_streak_') && !k.startsWith('jf_subStats_') && !k.startsWith('jf_diffStats_') && !k.startsWith('jf_weak_') && !k.startsWith('jf_incorrect_') && !k.startsWith('jf_anthropic_') && k !== 'jf_auth_session').forEach(k=>localStorage.removeItem(k));
    localStorage.setItem('jf_ver', APP_VER);
  }
  
  dark = LS.get('jf_dark', (window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches));
  jfApplyTheme();
  
  // Streak reset check
  const sd=LS.get("jf_streak",{count:0,lastDate:"",activeDays:[],xp:0});
  const yest=new Date(Date.now()-86400000).toDateString();
  if(sd.lastDate&&sd.lastDate!==todayStr()&&sd.lastDate!==yest){
    // Streak freeze: one missed day per week is forgiven automatically.
    const dayBefore=new Date(Date.now()-2*86400000).toDateString();
    const wk=jfIsoWeek();
    if(sd.lastDate===dayBefore && sd.count>0 && LS.get('jf_freeze_week','')!==wk){
      LS.set('jf_freeze_week',wk); sd.lastDate=yest; LS.set("jf_streak",sd);
      setTimeout(()=>showToast('🧊 Streak freeze used — your '+sd.count+'-day streak is safe. 1 freeze per week.','info'),2500);
    } else { sd.count=0;LS.set("jf_streak",sd); }
  }
  streakData=sd;
  
  stats = LS.get('jf_stats', {correct:0,total:0,streak:0});
  subStats = LS.get('jf_subStats', {});
  diffStats = LS.get('jf_diffStats', {});
  weakChapSel = LS.get('jf_weak', {});

  setTimeout(()=>{
    // v5.0: Boot sequence
    migrateV28ToV29();
    // Inject custom questions from localStorage into live Q array
    injectCustomQuestionsToPool();
    // Plan expiry check on boot
    checkPlanExpiry();
    // AUTH CHECK
    checkAuthAndBoot();
  },120);   // v8.1: was 1800 ms of splash before anything happened (Play check: start < 2 s on a mid phone)
});

// ═══════════════════════════════════════════════════════════════
// NAVIGATION
// ═══════════════════════════════════════════════════════════════
function showScreen(id){
  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
  const el=document.getElementById(id);
  if(el)el.classList.add('active');
}

function showMainApp(){
  const _el16=document.getElementById('splash');if(_el16){_el16.style.display='none';}
  const _obEl=document.getElementById('onboarding');if(_obEl)_obEl.style.display='none';
  const _el17=document.getElementById('auth-screen');if(_el17){_el17.style.display='none';_el17.classList.remove('active');}
  const app=document.getElementById('main-app');
  if(!app){console.error('main-app not found');return;}
  app.style.display='flex';
  // v7.5.2: accounts made before the exam lock get locked to their current exam (one correction still allowed)
  try{ if(profile&&profile.exam&&!profile.examSetAt){ profile.examSetAt=Date.now(); profile.examChanges=0; LS.set('jf_profile',profile);
    const _un=window._currentUsername||(getSession()&&getSession().username); if(_un) localStorage.setItem('jf_profile_'+_un,JSON.stringify(profile)); } }catch(e){}

  // v5.0: Plan expiry check & custom question injection
  checkPlanExpiry();
  injectCustomQuestionsToPool();

  // v5.0: Show admin nav tab if admin user
  const adminNav = document.getElementById('nav-admin');
  if (adminNav && checkAdminAccess()) adminNav.style.display = '';
  const teamNav = document.getElementById('nav-team');
  if (teamNav) teamNav.style.display = (window._jfIsPartner && !checkAdminAccess()) ? '' : 'none';

  updateHeader();
  updatePlanBadge();
  renderHome();
  renderSyllabus();
  renderNotes();
  renderProgress();
  switchTab('home');
  // Show upgrade nudge for free users after a moment
  setTimeout(()=>{
    injectUpgradeNudge();
    updateFreeCounter();
  }, 1200);
  // PART 7: Reload imported questions on boot
  reloadImported();
  setTimeout(updateImportStatusBar, 800);
  // Resume banner check
  setTimeout(()=>{
    const _draft=LS.get('jf_active_session',null);
    if(_draft&&Date.now()-_draft.startTime<14400000){
      const banner=document.getElementById('resume-banner');
      if(banner){
        banner.style.display='flex';
        const txt=banner.querySelector('#resume-txt');
        if(txt) txt.textContent='Unfinished session (Q'+((_draft.qIdx||0)+1)+'/'+(_draft.questionIds?.length||'?')+')';
      }
    }
  }, 700);
  // PART 5: Daily planner auto-reset
  const _savedPlan=LS.get('jf_plan_today',null);
  const _todayStr=new Date().toISOString().slice(0,10);
  setTimeout(()=>{
    if(!_savedPlan||_savedPlan.date!==_todayStr) generateDailyPlan();
    renderDailyPlan();
  },600);
}



// ── Toast notifications ───────────────────────────────────────
function showToast(msg, type){
  const existing = document.getElementById('jf-toast');
  if(existing) existing.remove();
  const colors = {
    success: {bg:'var(--successBg)', border:'var(--successBdr)', text:'var(--success)'},
    warn:    {bg:'var(--warnBg)',    border:'var(--warnBdr)',    text:'var(--warn)'},
    info:    {bg:'var(--accentLight)',border:'var(--accentMid)', text:'var(--accent)'},
    danger:  {bg:'var(--dangerBg)', border:'var(--dangerBdr)',  text:'var(--danger)'}
  };
  const c = colors[type] || colors.info;
  const t = document.createElement('div');
  t.id = 'jf-toast';
  t.style.cssText = [
    'position:fixed','top:72px','left:50%','transform:translateX(-50%) translateY(-12px)',
    'z-index:99999','background:'+c.bg,'border:1.5px solid '+c.border,
    'color:'+c.text,'font-size:14px','font-weight:700',
    'padding:11px 20px','border-radius:40px',
    'box-shadow:0 8px 28px rgba(0,0,0,0.14)',
    'white-space:nowrap','pointer-events:none',
    'opacity:0','transition:all 0.28s cubic-bezier(.34,1.56,.64,1)',
    'max-width:90vw','text-align:center'
  ].join(';');
  t.textContent = msg;
  document.body.appendChild(t);
  requestAnimationFrame(()=>{
    t.style.opacity = '1';
    t.style.transform = 'translateX(-50%) translateY(0)';
  });
  setTimeout(()=>{
    t.style.opacity = '0';
    t.style.transform = 'translateX(-50%) translateY(-10px)';
    setTimeout(()=>t.remove(), 300);
  }, 2800);
}

// ── Free practice counter UI helpers ─────────────────────────
function updateFreeCounter(){
  if(isPlanAtLeast('basic')) return;
  const left = freeQuestionsLeft();
  const banner = document.getElementById('practice-plan-banner');
  if(banner){
    if(left <= 0){
      banner.style.display = 'flex';
      const txt = document.getElementById('practice-limit-txt');
      if(txt) txt.textContent = '🚫 Daily free limit reached (' + FREE_DAILY_LIMIT + ' questions)';
    } else {
      banner.style.display = 'none';
    }
  }
  injectUpgradeNudge();
}

/* showPracticeLimitWall() lives in jf-start.js (v7.8, IMPROVEMENTS #2): when the free limit is reached it offers
   "Review today's mistakes" and notes instead of an upgrade wall. */
function _jfFreeReview(){ return currentDiff==='review_today'; }   // today's mistakes: already counted today

function switchTab(tab){
  navTab=tab;
  document.querySelectorAll('.tab-pane').forEach(p=>p.classList.remove('active'));
  const tabEl = document.getElementById('tab-'+tab);
  if (tabEl) tabEl.classList.add('active');
  // v5.0: SVG nav pill active state
  ['home','practice','syllabus','notes','progress','profile'].forEach(t=>{
    const btn=document.getElementById('nav-'+t);
    if(!btn) return;
    const lbl=btn.querySelector('.nav-label');
    if(t===tab){
      btn.classList.add('active');
      if(lbl) lbl.style.color='var(--accent)';
    } else {
      btn.classList.remove('active');
      if(lbl) lbl.style.color='var(--text3)';
    }
  });
  if(tab!=='practice') _spacedReviewMode=false;
  // v7.9: the Practice tab opens on its hub (three big choices). Adaptive practice is under "More" (openDiffModal).
  if(tab==='progress'){renderProgress();renderAnalytics();}
  if(tab==='profile') renderProfile();
  if(tab==='mistakes'){renderMistakeBook();}
  if(tab!=='practice'&&sesStats&&sesStats.total>0){
    detectMistakePatterns();
    setTimeout(showMistakeIntervention,1500);
  }
}

// ═══════════════════════════════════════════════════════════════
// DARK MODE
// ═══════════════════════════════════════════════════════════════
function toggleDark(){
  dark=!dark;
  LS.set('jf_dark',dark);
  jfApplyTheme();
}
/* v6.6 theme: light / dark / night (dark + warm low-blue palette). Default follows the phone setting. */
function jfSetWarm(on){
  LS.set('jf_warm', !!on);
  if (on && !dark) { dark = true; LS.set('jf_dark', true); }
  jfApplyTheme();
}
function jfApplyTheme(){
  const warm = dark && LS.get('jf_warm', false);
  document.body.classList.toggle('dark', dark);
  document.body.classList.toggle('warm', warm);
  const _dBtn=document.getElementById('dark-btn-icon');
  if(_dBtn) _dBtn.setAttribute('href','#' + (dark?'icon-sun':'icon-moon'));
  const meta=document.querySelector('meta[name="theme-color"]');
  if(meta) meta.setAttribute('content', warm ? '#17130F' : dark ? '#12161E' : '#1D6AE5');
  const dmStatus=document.getElementById('dark-mode-status');
  const dmIcon=document.getElementById('dark-mode-icon');
  if(dmStatus)dmStatus.textContent=dark?'Currently: Dark mode':'Currently: Light mode';
  if(dmIcon)dmIcon.textContent=dark?'☀️':'🌙';
  const w=document.getElementById('pref-warm');
  if(w) w.checked = warm;
}

// ═══════════════════════════════════════════════════════════════
// ONBOARDING
// ═══════════════════════════════════════════════════════════════
let obStep=0;
function startOnboarding(){
  const _el18=document.getElementById('splash');if(_el18){_el18.style.display='none';}
  const ob=document.getElementById('onboarding');
  ob.style.display='block';
  showObStep(0);
}
function setObProgress(pct,label){
  const _el19=document.getElementById('ob-progress');if(_el19){_el19.style.width=pct;}
  (document.getElementById('ob-step-label')||{}).textContent=label;
}
/* v7.8 (IMPROVEMENTS #1): onboarding is exam + class only, then one welcome screen.
   The name comes from the sign-in. Target, study hours and weak chapters are optional in Profile
   ("Edit name, class & target", "Edit Weak Chapters"); school/city are part of the details asked before a purchase. */
function showObStep(s){
  obStep=s;
  const c=document.getElementById('ob-content');
  if(s===0){
    setObProgress('50%','Step 1 of 2');
    c.innerHTML=`
      <span class="ob-icon">🎓</span>
      <h2 class="ob-title">Which exam are you<br/>preparing for?</h2>
      <p class="ob-sub">You can practise right after this.</p>
      ${[{id:"JEE_ADV",label:"JEE Advanced",sub:"IIT admission · PCM · Most challenging",icon:"🏆"},
         {id:"JEE_MAIN",label:"JEE Mains",sub:"NIT/IIIT admission · PCM · 75 questions",icon:"📘"},
         {id:"NEET",label:"NEET UG",sub:"Medical admission · PCB · 180 questions",icon:"🏥"}]
        .map(o=>`<button class="ob-card" data-onclick="selectExam('${o.id}')">
          <span class="ob-card-icon">${o.icon}</span>
          <div><div class="ob-card-label">${o.label}</div><div class="ob-card-sub">${o.sub}</div></div>
          <span class="ob-card-arrow">›</span>
        </button>`).join('')}
    `;
  } else if(s===1){
    setObProgress('100%','Step 2 of 2');
    c.innerHTML=`
      <button class="btn-back" data-onclick="showObStep(0)">← Back</button>
      <span class="ob-icon">📚</span>
      <h2 class="ob-title">Which class are you in?</h2>
      <p class="ob-sub">Sets the right pace and difficulty.</p>
      ${[{id:"class11",label:"Class 11",sub:"Just started — building foundations",icon:"🌱"},
         {id:"class12",label:"Class 12",sub:"Boards + entrance exam together",icon:"📖"},
         {id:"dropper",label:"Repeater / Dropper",sub:"Full-time entrance exam focus",icon:"🎯"}]
        .map(o=>`<button class="ob-card" data-onclick="selectLevel('${o.id}')">
          <span class="ob-card-icon">${o.icon}</span>
          <div><div class="ob-card-label">${o.label}</div><div class="ob-card-sub">${o.sub}</div></div>
          <span class="ob-card-arrow">›</span>
        </button>`).join('')}
    `;
  } else if(s===6){
    // The one welcome screen. "Start your first 10 questions" opens today's 10 (jf-start.js → jfWelcomeStart).
    setObProgress('100%','Ready');
    const first=String(profile.name||'').trim().split(/\s+/)[0]||'there';
    const examLbl=(typeof JF_EXAM_LABEL!=='undefined'&&JF_EXAM_LABEL[profile.exam])||String(profile.exam||'JEE').replace('_',' ');
    const lvl=profile.level==="class11"?"Class 11":profile.level==="class12"?"Class 12":"Dropper";
    c.innerHTML=`
      <div class="jf-welcome" style="text-align:center;padding:36px 0 12px;">
        <div class="ob-done-check">✓</div>
        <h2 class="ob-title" style="text-align:center;">Welcome, ${jfEsc(first)}! 👋</h2>
        <p class="ob-sub" style="text-align:center;margin-bottom:6px;">Your <strong style="color:var(--accent);">${jfEsc(examLbl)}</strong> practice is ready · ${lvl}</p>
        <p style="font-size:14px;color:var(--text2);line-height:1.6;margin:0 auto 26px;max-width:320px;">Start with today's 10 questions. You see the right answer after each one.</p>
        <button class="btn-primary" id="ob-start-10" data-onclick="jfWelcomeStart()">Start your first 10 questions →</button>
        <button class="btn-secondary" id="ob-look-around" data-onclick="jfWelcomeLater()" style="margin-top:10px;">Look around first</button>
      </div>
    `;
  }
}

function selectExam(id){profile.exam=id;showObStep(1);}
function selectLevel(id){profile.level=id;finishOnboarding();}
function finishOnboarding(){
  if(!profile.name) profile.name=String(window._preFillName||(getSession()&&getSession().name)||'Student').trim()||'Student';
  if(!profile.examSetAt){profile.examSetAt=Date.now();profile.examChanges=0;}   // v7.5.2: exam is fixed at sign-up (one correction allowed)
  if(typeof _jfServerExam!=='undefined'&&_jfServerExam&&typeof _jfApplyExamRec==='function') _jfApplyExamRec(profile,_jfServerExam);   // v7.6: the server's exam wins
  if(typeof jfLockExamAtSignup==='function') jfLockExamAtSignup().catch(()=>{});
  LS.set("jf_weak",weakChapSel);
  LS.set("jf_profile",profile);
  // Save user-specific profile
  const _un = window._currentUsername || (getSession()&&getSession().username);
  if(_un){
    localStorage.setItem('jf_profile_'+_un, JSON.stringify(profile));
    saveUserData(_un);
  }
  // v7.8: no 7-second set-up screen. The question bank loads in the background while the welcome screen shows.
  if(typeof jfWarmStart==='function') jfWarmStart();
  showObStep(6);
}

// ═══════════════════════════════════════════════════════════════
// HEADER UPDATE
// ═══════════════════════════════════════════════════════════════
function updateHeader(){
  (document.getElementById('hdr-name')||{}).textContent=`Hi, ${String(profile.name||"Student").trim().split(/\s+/)[0]} 👋`;
  (document.getElementById('hdr-exam')||{}).textContent=`${(profile.exam||"JEE").replace("_"," ")} · ${profile.level==="class11"?"Class 11":profile.level==="class12"?"Class 12":"Dropper"}`;
  // v5.0 — XP badge uses separate span
  const xpVal = document.getElementById('hdr-xp-val');
  if (xpVal) xpVal.textContent = streakData.xp||0;
  else (document.getElementById('hdr-xp')||{}).textContent = `⚡${streakData.xp||0}`;
  // Dark mode icon — use SVG symbol
  const darkIcon = document.getElementById('dark-btn-icon');
  if (darkIcon) {
    darkIcon.innerHTML = dark
      ? '<use href="#icon-sun"/>'
      : '<use href="#icon-moon"/>';
  } else {
    (document.getElementById('dark-btn')||{}).textContent = dark ? '☀️' : '🌙';
  }
  updatePlanBadge();
}

// ═══════════════════════════════════════════════════════════════
// HOME TAB
// ═══════════════════════════════════════════════════════════════
function renderHome(){
  if(!document.getElementById('tab-home')) return; // guard: DOM not ready
  renderDailyPlan();
  try{jfRenderCountdownPlan();}catch(e){console.warn(e);}
  try{jfRenderDetailsReminder();}catch(e){}
  // ── Upcoming exam countdown ──────────────────────────────────
  (function(){
    const stored = JSON.parse(localStorage.getItem('jf_upcoming_exams')||'[]');
    const now = Date.now();
    const next = stored.filter(e=>new Date(e.date).getTime()>now-86400000)
      .sort((a,b)=>new Date(a.date)-new Date(b.date))[0];
    const banner = document.getElementById('exam-countdown-banner');
    if (banner) {
      if (next) {
        const daysLeft = Math.ceil((new Date(next.date).getTime()-now)/86400000);
        (document.getElementById('countdown-exam-name')||{}).textContent = next.type;
        (document.getElementById('countdown-date')||{}).textContent = new Date(next.date)
          .toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})+(next.note?' · '+next.note:'');
        (document.getElementById('countdown-days')||{}).textContent = daysLeft<=0?'Today!':daysLeft;
        banner.style.display='';
      } else {
        banner.style.display='none';
      }
    }
  })();
  // Streak card
  (document.getElementById('streak-count')||{}).innerHTML=`${streakData.count} <span class="streak-unit">days</span>`;
  // v7.9: show the weekly streak freeze (1 missed day a week is forgiven automatically at app start)
  (function(){
    const used = LS.get('jf_freeze_week','') === jfIsoWeek();
    let el = document.getElementById('jf-freeze');
    const anchor = document.getElementById('streak-best');
    if (!el && anchor && anchor.parentNode) { el = document.createElement('div'); el.id = 'jf-freeze'; el.style.cssText = 'font-size:11px;color:rgba(255,255,255,0.8);margin-top:3px;'; anchor.parentNode.parentNode.insertBefore(el, anchor.parentNode.nextSibling); }
    if (el) el.textContent = used ? '🧊 Streak freeze used this week · new one on Monday' : '🧊 1 streak freeze ready · a missed day this week is forgiven';
  })();
  // v5.0: Best streak secondary stat
  const _bestStreak = Math.max(LS.get('jf_best_streak', 0), streakData.count);
  LS.set('jf_best_streak', _bestStreak);
  const _bestEl = document.getElementById('streak-best');
  if (_bestEl) _bestEl.textContent = _bestStreak;
  // v6.7: XP ranks removed from the UI
  
  // Week dots
  const wd=getWeekDays();
  (document.getElementById('week-dots')||{}).innerHTML=wd.map(d=>{
    const done=streakData.activeDays?.includes(d.dateStr);
    const bg=done?'var(--accent)':d.isToday?'var(--accentMid)':'rgba(29,106,229,0.1)';
    const bdr=d.isToday?'2px solid var(--accent)':'2px solid transparent';
    const col=done?'#fff':'var(--text3)';
    return `<div style="flex:1;text-align:center;">
      <div class="week-dot" style="background:${bg};border:${bdr};color:${col};font-size:${done?'13':'16'}px;">${done?'🔥':'·'}</div>
      <div class="week-label" style="color:${d.isToday?"var(--accent)":"var(--text3)"};">${d.label}</div>
    </div>`;
  }).join('');
  
  // Daily goal
  const daily=LS.get("jf_daily",{date:"",count:0});
  const dailyCount=daily.date===todayStr()?daily.count:0;
  const DAILY_GOAL=15;
  (document.getElementById('daily-goal-text')||{}).textContent=`${Math.min(dailyCount,DAILY_GOAL)}/${DAILY_GOAL} questions`;
  const _el21=document.getElementById('goal-bar');if(_el21){_el21.style.width=`${Math.min(100,(dailyCount/DAILY_GOAL)*100)}%`;}
  
  // Stats
  const acc=stats.total>0?Math.round(stats.correct/stats.total*100):0;
  (document.getElementById('stat-total')||{}).textContent=stats.total;
  (document.getElementById('stat-acc')||{}).textContent=acc+'%';
  const _el22=document.getElementById('stat-acc');if(_el22){_el22.style.color=acc>=70?'var(--success)':acc>=40?"var(--warn)":"var(--danger)";}
  (document.getElementById('stat-streak')||{}).textContent=stats.streak;
  (document.getElementById('stat-xp')||{}).textContent=streakData.xp||0;
  
  // Priority banner
  const weakCount=Object.values(weakChapSel).flat().length;
  const banner=document.getElementById('priority-banner');
  banner.style.display=weakCount>0?'flex':'none';
  (document.getElementById('priority-sub')||{}).textContent=`${weakCount} weak chapters queued first`;
  
  // AI model banner (C1: surface this whenever no key is set, instead of hiding always)

  // Start btn
  const subjs=subjectsForExam(profile.exam==="NEET"?"NEET":"JEE");
  (document.getElementById('start-btn-sub')||{}).textContent=`Adaptive difficulty · ${Q.filter(q=>subjs.includes(q.s)&&jfInExam(q)).length.toLocaleString('en-IN')} questions for ${(typeof JF_EXAM_LABEL!=='undefined'&&JF_EXAM_LABEL[profile.exam])||'your exam'}`;
  
  // Subject grid
  renderSubjectGrid();
  
  // Tips
  const isNEET=profile.exam==="NEET";
  (document.getElementById('tips-head')||{}).textContent=`Strategy for ${(profile.exam||"JEE").replace("_"," ")}`;
  const tips=isNEET?[
    "NCERT is your bible — 90% of NEET Biology comes directly from NCERT",
    "Biology (360/720 marks) — solve 30+ MCQs daily for consistent marks",
    "Physical Chemistry numericals: practise at least 10 per day",
    "Organic reactions: build a reaction map/mindmap for quick recall",
    "Attempt confident questions first; mark uncertain ones to revisit",
  ]:[
    "Solve all 10+ years of previous JEE papers — question patterns repeat",
    "Maths accuracy > speed: one wrong MCQ = -1, avoid silly mistakes",
    "Physical Chemistry numericals need daily practice for speed",
    "JEE Advanced: attempt only if 80%+ confident — −2 penalty is severe",
    "In exam: skip difficult questions, return with fresh perspective at end",
  ];
  (document.getElementById('tips-container')||{}).innerHTML=tips.map((t,i)=>`
    <div class="tip-item">
      <span class="tip-num">${i+1}</span>
      <span class="tip-text">${t}</span>
    </div>
  `).join('');
}

function renderSubjectGrid(){
  const subjs=subjectsForExam(profile.exam==="NEET"?"NEET":"JEE");
  (document.getElementById('subj-grid')||{}).innerHTML=subjs.map(subj=>{
    const ss=subStats[subj]||{correct:0,total:0};
    const acc=ss.total>0?Math.round(ss.correct/ss.total*100):0;
    const wk=(weakChapSel[subj]||[]).length;
    return `<div class="card subj-card" style="border-top-color:${SYLLABUS[subj].color};">
      <span style="font-size:22px;display:block;margin-bottom:6px;">${SYLLABUS[subj].icon}</span>
      <div style="font-size:14px;font-weight:700;color:var(--text);">${SYLLABUS[subj].name}</div>
      <div style="font-size:12px;color:var(--text3);margin-top:2px;">${SYLLABUS[subj].chapters.length} chapters</div>
      ${ss.total>0?`<div style="font-size:12px;font-weight:700;color:${SYLLABUS[subj].color};margin-top:4px;">${acc}% acc (${ss.total}Q)</div>`:''}
      ${wk>0?`<div style="font-size:11px;font-weight:700;color:${SYLLABUS[subj].color};margin-top:4px;">⚑ ${wk} priority</div>`:''}
    </div>`;
  }).join('');
}

// ═══════════════════════════════════════════════════════════════
// DIFFICULTY MODAL
// ═══════════════════════════════════════════════════════════════
let practiceSubjectFilter=null;
function openDiffModal(){
  const acc=stats.total>0?Math.round(stats.correct/stats.total*100):0;
  const level=profile.level||'class12';
  const allowed=getAllowedDifficulties(level);
  const subjs=subjectsForExam(profile.exam==="NEET"?"NEET":"JEE");
  const all=[
    {id:null,label:"🤖 Adaptive",desc:`Auto (${acc}% acc)`,col:"var(--accent)"},
    {id:"easy",label:"🌱 Easy",desc:"Foundation",col:"#059669"},
    {id:"medium",label:"🔥 Medium",desc:"Mains level",col:"#D97706"},
    {id:"hard",label:"⚡ Hard",desc:"Advanced",col:"#DC2626",locked:false},
    {id:"extreme",label:"💀 Extreme",desc:"JEE Advanced level",col:"#7C3AED",locked:false},
  ];
  const subjFilterHTML=`
    <div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:1px;text-transform:uppercase;margin-bottom:8px;">📚 Filter by Subject</div>
    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px;">
      <button data-onclick="setSubjectFilter(null)" id="sfilt-all" style="padding:6px 12px;border-radius:20px;font-size:12px;font-weight:700;border:1.5px solid var(--accent);background:${practiceSubjectFilter===null?"var(--accent)":"var(--cardBg)"};color:${practiceSubjectFilter===null?'#fff':'var(--accent)'};cursor:pointer;">All</button>
      ${subjs.map(s=>`<button data-onclick="setSubjectFilter('${s}')" id="sfilt-${s}" style="padding:6px 12px;border-radius:20px;font-size:12px;font-weight:700;border:1.5px solid ${SYLLABUS[s].color};background:${practiceSubjectFilter===s?SYLLABUS[s].color:'var(--cardBg)'};color:${practiceSubjectFilter===s?'#fff':SYLLABUS[s].color};cursor:pointer;">${SYLLABUS[s].icon} ${SYLLABUS[s].name}</button>`).join('')}
    </div>`;
  const diffHTML=`
    <div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:1px;text-transform:uppercase;margin-bottom:8px;">⚡ Select Difficulty</div>
    ${all.map(d=>`<button class="diff-btn" data-onclick="${d.locked?'alert(\'Switch to Class 12 or Dropper to unlock\')':d.id===null?'startPractice(null)':"startPractice('"+(d.id)+"')"}" style="${d.locked?"opacity:0.4;":""}"><span class="diff-label" style="color:${d.col};">${d.label}</span><span class="diff-desc">${d.desc}${d.locked?' 🔒':''}</span></button>`).join('')}`;
  const modesHTML=`
    <div style="font-size:11px;font-weight:700;color:var(--text3);letter-spacing:1px;text-transform:uppercase;margin:12px 0 8px;">🎮 Quick Modes</div>
    <button class="diff-btn" data-onclick="startBlitzMode()" style="border-color:#F59E0B;"><span class="diff-label" style="color:#F59E0B;">⚡ Speed Blitz</span><span class="diff-desc">15s/question · Fast-paced</span></button>
    <button class="diff-btn" data-onclick="startMarathonMode()" style="border-color:#059669;"><span class="diff-label" style="color:#059669;">🏃 Marathon 20Q</span><span class="diff-desc">20 questions · Full tracker</span></button>
    <button class="diff-btn" data-onclick="startRevisionMode()" style="border-color:#7C3AED;"><span class="diff-label" style="color:#7C3AED;">🔁 Revision</span><span class="diff-desc">Redo wrong answers only</span></button>
    <button class="diff-btn" data-onclick="openMistakeBook()" style="border-color:var(--danger);"><span class="diff-label" style="color:var(--danger);">📒 Mistake Book</span><span class="diff-desc">${getMistakeBook().length} tracked · Pattern analysis</span></button>
    <button class="diff-btn" data-onclick="startChapterMode()" style="border-color:#0891B2;"><span class="diff-label" style="color:#0891B2;">📖 Chapter Mode</span><span class="diff-desc">Focus on one chapter</span></button>
    <button class="diff-btn" data-onclick="openPYQScreen()" style="border-color:#D97706;"><span class="diff-label" style="color:#D97706;">📖 PYQ Mode</span><span class="diff-desc" data-jf-pyq>Official papers, year-wise</span></button>
`;
  (document.getElementById('diff-options')||{}).innerHTML=subjFilterHTML+diffHTML+modesHTML;
  const _el23=document.getElementById('diff-modal');if(_el23){_el23.style.display='flex';}
}
function setSubjectFilter(s){
  practiceSubjectFilter=s;
  const subjs=subjectsForExam(profile.exam==="NEET"?"NEET":"JEE");
  const ab=document.getElementById('sfilt-all');
  if(ab){ab.style.background=s===null?"var(--accent)":"var(--cardBg)";ab.style.color=s===null?'#fff':'var(--accent)';}
  subjs.forEach(sub=>{
    const b=document.getElementById('sfilt-'+sub);
    if(b){b.style.background=s===sub?SYLLABUS[sub].color:'var(--cardBg)';b.style.color=s===sub?'#fff':SYLLABUS[sub].color;}
  });
}
function startBlitzMode(){
  const _el24=document.getElementById('diff-modal');if(_el24){_el24.style.display='none';}
  const pool=buildPool(null,practiceSubjectFilter);
  if(!pool.length){alert("No questions available!");return;}
  quizPool=pool;qIdx=0;currentDiff='blitz';
  quizQ=pool[0];chosen=null;showSol=false;
  switchTabSilent('practice');sesStats={correct:0,total:0};
  renderQuiz();startTimer(15);
}
function startMarathonMode(){
  const _el25=document.getElementById('diff-modal');if(_el25){_el25.style.display='none';}
  const pool=buildPool(null,practiceSubjectFilter);
  if(!pool.length){alert("No questions available!");return;}
  quizPool=pool.slice(0,Math.min(20,pool.length));qIdx=0;currentDiff=null;
  quizQ=quizPool[0];chosen=null;showSol=false;
  switchTabSilent('practice');sesStats={correct:0,total:0,goal:20};
  renderQuiz();startTimer(TIMER_TABLE[quizQ.d||"medium"]);
}
function startRevisionMode(){
  const incorrectIds=LS.get('jf_incorrect',[]);
  let pool=Q.filter(q=>incorrectIds.includes(q.id));
  if(!pool.length){alert("No incorrect questions yet! Answer some questions first to build your revision list.");return;}
  document.getElementById('diff-modal').style.display='none';
  pool=fisherShuffle(pool.map(shuffleQuestion));
  quizPool=pool;qIdx=0;currentDiff='revision';
  quizQ=quizPool[0];chosen=null;showSol=false;
  switchTabSilent('practice');sesStats={correct:0,total:0};
  renderQuiz();startTimer(TIMER_TABLE[quizQ.d||"medium"]);
}
function startChapterMode(){
  const _el26=document.getElementById('diff-modal');if(_el26){_el26.style.display='none';}
  // Show chapter picker
  const subjs=subjectsForExam(profile.exam==="NEET"?"NEET":"JEE");
  const opts=subjs.flatMap(s=>SYLLABUS[s].chapters.map(ch=>`<option value="${s}|||${ch}">${SYLLABUS[s].name}: ${ch}</option>`)).join('');
  const sel=document.createElement('div');
  sel.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,0.7);display:flex;align-items:center;justify-content:center;z-index:2000;';
  sel.innerHTML=`<div style="background:var(--cardBg);border-radius:16px;padding:24px;width:90%;max-width:400px;">
    <div style="font-size:17px;font-weight:800;margin-bottom:16px;">📖 Choose Chapter</div>
    <select id="ch-sel" style="width:100%;padding:12px;border-radius:10px;font-size:14px;border:1px solid var(--border);background:var(--inputBg);color:var(--text);margin-bottom:16px;">${opts}</select>
    <button data-onclick="launchChapterMode()" class="btn-primary" style="margin-bottom:8px;">Start Chapter Practice →</button>
    <button data-onclick="this.closest('div').parentNode.remove()" class="btn-secondary">Cancel</button>
  </div>`;
  document.body.appendChild(sel);
}
function launchChapterMode(){
  const val=document.getElementById('ch-sel').value;
  const [subj,ch]=val.split('|||');
  document.querySelector('[data-onclick="this.closest(\'div\').parentNode.remove()"]')?.closest('div')?.parentNode?.remove();
  document.querySelectorAll('div').forEach(d=>{if(d.style.zIndex==='2000')d.remove();});
  const _sid=jfSylIdFor(subj,ch);
  let pool=Q.filter(q=>q.s===subj&&(q.ch===ch||(_sid&&q.c===_sid))).map(shuffleQuestion);
  if(!pool.length){alert("No questions for this chapter yet!");return;}
  pool=fisherShuffle(pool);
  quizPool=pool;qIdx=0;currentDiff=null;
  quizQ=quizPool[0];chosen=null;showSol=false;
  switchTabSilent('practice');sesStats={correct:0,total:0};
  renderQuiz();startTimer(TIMER_TABLE[quizQ.d||"medium"]);
}
function switchTabSilent(tab){
  navTab=tab;
  document.querySelectorAll('.tab-pane').forEach(p=>p.classList.remove('active'));
  document.getElementById('tab-'+tab).classList.add('active');
  ['home','practice','syllabus','notes','progress'].forEach(t=>{
    const btn=document.getElementById('nav-'+t);if(!btn)return;
    const lbl=btn.querySelector('.nav-label');
    if(t===tab){if(lbl)lbl.style.color='var(--accent)';if(!btn.querySelector('.nav-dot')){const d=document.createElement('div');d.className='nav-dot';btn.appendChild(d);}}
    else{if(lbl)lbl.style.color='var(--text3)';const dot2=btn.querySelector('.nav-dot');if(dot2)dot2.remove();}
  });
}
function closeDiffModal(e){
  if(!e||e.target===document.getElementById('diff-modal'))
    document.getElementById('diff-modal').style.display='none';
}

// ═══════════════════════════════════════════════════════════════
// PRACTICE
// ═══════════════════════════════════════════════════════════════
function startPractice(diff=null){
  // Sanitize: string 'null' → real null (defensive guard)
  if(diff==='null'||diff==='undefined') diff=null;
  currentDiff=diff;
  const _el27=document.getElementById('diff-modal');if(_el27){_el27.style.display='none';}
  const pool=buildPool(diff,practiceSubjectFilter);
  quizPool=pool;qIdx=0;
  LS.remove('jf_active_session');
  LS.set('jf_active_session',{mode:'practice',qIdx:0,startTime:Date.now(),questionIds:pool.map(q=>q.id)});
  _initSessionRecord('practice');
  const q=pool[0];quizQ=q;chosen=null;showSol=false;
  switchTabSilent('practice');
  sesStats={correct:0,total:0};
  renderQuiz();
  startTimer(TIMER_TABLE[q.d||"medium"]);

}

function stopTimer(){clearInterval(timerInterval);}
function startTimer(secs){
  window._jfQT0=Date.now();
  timeLeft=secs;stopTimer();
  updateTimerBar();
  timerInterval=setInterval(()=>{
    timeLeft--;
    updateTimerBar();
    if(timeLeft<=0){clearInterval(timerInterval);doAutoFail();}
  },1000);
}
function updateTimerBar(){
  const total=TIMER_TABLE[quizQ?.d||"medium"]||30;
  const pct=(timeLeft/total)*100;
  const bar=document.getElementById('timer-bar');
  const num=document.getElementById('timer-num');
  if(!bar||!num)return;
  bar.style.width=pct+'%';
  bar.style.background=timeLeft<=8?'#EF4444':timeLeft<=15?'#F59E0B':'var(--accent)';
  bar.style.animation=timeLeft<=8?'pulse 0.5s infinite':'none';
  num.textContent=timeLeft+'s';
  num.style.color=timeLeft<=8?'#EF4444':timeLeft<=15?'#F59E0B':'var(--accent)';
}
function doAutoFail(){if(chosen===null){chosen=-1;if(quizQ)srsOnWrong(quizQ);updateStatsFor(false,quizQ);renderQuizResult();jfShowReasonChips('time');}}

/* ── Server-enforced usage limits (Phase 2) ───────────────────── */
let _jfUsageBlocked = null;   // { date, limit } once the server says no for today
const _jfCountedToday = new Set();
function _jfIstDate() { return new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10); }
async function jfCountQuestion(mode, questionId) {
  if (!_jfBackendConfigured() || !_jfUser) return { allowed: true, offline: true };
  const key = _jfIstDate() + ':' + questionId;
  if (_jfCountedToday.has(key)) return { allowed: true };
  try {
    const r = await jfApi('/usage/question', { mode, questionId });
    _jfCountedToday.add(key);
    return r;
  } catch (e) {
    // v8.2.3: only the server's real daily limit blocks practice ({allowed:false, limit:'questionsPerDay'|'pyqPerDay'}).
    // A "too many requests" 429 (shared Wi-Fi / mobile IP, quick taps) used to block the whole day for everyone.
    if (e.status === 429 && e.data && e.data.allowed === false && /PerDay$/.test(e.data.limit || '')) {
      _jfUsageBlocked = { date: _jfIstDate(), limit: e.data.limit === 'pyqPerDay' ? 'pyq' : 'questions' };
      return { allowed: false };
    }
    return { allowed: true, offline: true };   // rate limit / network error: don't block studying (not marked counted)
    return { allowed: true, offline: true };   // network error: don't block studying
  }
}
function _jfServerBlockedToday() { return !!(_jfUsageBlocked && _jfUsageBlocked.date === _jfIstDate()); }
async function jfReportQuestion(qid) {
  if (!_jfUser) { showToast('Sign in to report an error.', 'warn'); return; }
  const kind = prompt('What is wrong? (e.g. wrong answer, typo, unclear solution)');
  if (!kind || !kind.trim()) return;
  try {
    await _jfFbPush('question_reports', { qid: String(qid).slice(0, 40), note: kind.trim().slice(0, 300), uid: _jfUser.uid, at: Date.now() });
    showToast('Thanks! Our team will check this question.', 'success');
  } catch (e) { showToast('Could not send the report. Try again later.', 'warn'); }
}
function renderQuiz(){
  if (_jfServerBlockedToday() && !isPlanAtLeast('basic') && !_jfFreeReview()) { showPracticeLimitWall(); return; }
  if (quizQ && !quizQ._shuf) { quizQ = shuffleQuestion(quizQ); if (quizPool && quizPool[qIdx] && quizPool[qIdx].id === quizQ.id) quizPool[qIdx] = quizQ; }
  _renderQuizInner();
  const q = quizQ;
  if (!q || isPlanAtLeast('basic')) return;
  const mode = currentDiff === 'pyq' ? 'pyq' : 'practice';
  jfCountQuestion(mode, q._origId || q.id).then(r => { if (r && r.allowed === false && !_jfFreeReview()) showPracticeLimitWall(); });
}
function _renderQuizInner(){
  const _el28=document.getElementById('practice-empty');if(_el28){_el28.style.display='none';}
  document.getElementById('practice-quiz').style.display='block';
  
  const q=quizQ;
  // Meta
  const dc=getDiffColors(q.d);
  (document.getElementById('q-meta')||{}).innerHTML=`
    <span class="subj-badge" style="background:${SYLLABUS[q.s]?.color}22;color:${SYLLABUS[q.s]?.color};border:1px solid ${SYLLABUS[q.s]?.color}44;">${SYLLABUS[q.s]?.icon} ${SYLLABUS[q.s]?.name}</span>
    <span style="font-size:12px;color:var(--text3);">${q.ch}</span>
    <span class="diff-badge" style="background:${dc.bg};color:${dc.col};border:1px solid ${dc.bdr};">${q.d?.toUpperCase()}</span>
    ${(weakChapSel[q.s]||[]).includes(q.ch)?`<span class="diff-badge" style="color:var(--warn);background:var(--warnBg);border-color:var(--warnBdr);">🎯 Priority</span>`:''}
    ${q.pyq?jfPyqBadge(q):(q.src?`<span style="font-size:10px;color:var(--text3);background:var(--card2);border:1px solid var(--border);border-radius:8px;padding:2px 6px;">📖 ${jfEsc(jfSrcLabel(q.src))}</span>`:'')}
    ${q.type&&q.type!=='mcq'?`<span class="jfx-badge">${JF_TYPE_LABEL[q.type]||q.type}</span>`:''}${typeof jfHotBadge==='function'?jfHotBadge(q):''}
  `;
  
  // Question
  {const _qt=document.getElementById('q-text'); if(_qt){ if(q.tex||q.fig||q.lists) _qt.innerHTML=jfQHTML(q); else _qt.textContent=q.q; }}
  
  // Options
  const _qtype = getQType(quizQ);
  const _optsEl = document.getElementById('q-opts');
  if (!_optsEl) return;

  if (_qtype === 'mcq' || _qtype === 'ar' || _qtype === 'match') {
    if (_qtype === 'ar') {
      _optsEl.insertAdjacentHTML('beforebegin',
        `<div style="font-size:11px;color:var(--text3);font-weight:600;
          letter-spacing:0.07em;text-transform:uppercase;margin-bottom:6px;
          padding:0 2px;">A = Assertion &nbsp;&middot;&nbsp; R = Reason</div>`);
    }
    _optsEl.innerHTML = (quizQ.o||[]).map((opt,i)=>`
      <button class="opt-btn" data-onclick="submitAnswer(${i})" id="opt-${i}"
        style="background:var(--card);border:1.5px solid var(--border);">
        <span class="opt-circle" style="background:var(--card2);color:var(--text2);">
          ${String.fromCharCode(65+i)}
        </span>
        <span style="font-size:14px;flex:1;color:var(--text2);line-height:1.4;">${jfT(quizQ,opt)}</span>
      </button>`).join('');

  } else if (_qtype === 'multi') {
    _optsEl.innerHTML = jfMultiOptsHTML(quizQ);
  } else if (_qtype === 'num') {
    _optsEl.innerHTML = `
      <div style="border-left:3px solid var(--accent);padding:14px 16px;
        background:var(--accentLight);border-radius:0 12px 12px 0;margin-bottom:4px;">
        <div style="font-size:11px;color:var(--accent);font-weight:700;
          text-transform:uppercase;letter-spacing:0.07em;margin-bottom:10px;">
          Numerical Answer
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <input type="number" id="num-ans-inp" step="any"
            placeholder="Enter your answer"
            style="flex:1;padding:10px 14px;font-size:17px;font-family:inherit;
              background:var(--inputBg,var(--card2));border:1.5px solid var(--inputBdr,var(--border));
              border-radius:10px;color:var(--text);-moz-appearance:textfield;"
            data-onkeydown="if(event.key==='Enter')submitNumericalAnswer()"/>
          <button data-onclick="submitNumericalAnswer()"
            style="padding:10px 18px;background:var(--accentGrad);color:#fff;
              border:none;border-radius:10px;font-size:14px;font-weight:700;
              font-family:inherit;cursor:pointer;">Submit</button>
        </div>
      </div>`;
    requestAnimationFrame(()=>{ const i=document.getElementById('num-ans-inp'); if(i)i.focus(); });
  }
  
  (document.getElementById('q-result')||{}).innerHTML='';
  renderSesStats();
}

function submitAnswer(i){
  if(chosen!==null)return;
  stopTimer();
  chosen=i;
  const correct=quizQ.bonus?true:i===quizQ.a;
  _recordQuestionTime(correct);
  if(!correct)srsOnWrong(quizQ);
  else if(_spacedReviewMode)srsOnCorrect(quizQ.id);
  updateStatsFor(correct,quizQ);
  sesStats.total++;if(correct)sesStats.correct++;
  questionHistory.add(quizQ.id);
  const _asDraft=LS.get('jf_active_session',null);
  if(_asDraft){_asDraft.qIdx=qIdx;LS.set('jf_active_session',_asDraft);}
  // v5.0: Answer feedback — animation + haptic
  const qCard=document.getElementById('q-card-el');
  if(qCard){
    qCard.classList.remove('answer-correct-anim','answer-wrong-anim');
    void qCard.offsetWidth; // reflow
    qCard.classList.add(correct?'answer-correct-anim':'answer-wrong-anim');
  }
  if(navigator.vibrate){
    navigator.vibrate(correct?[30]:[80,40,80]);
  }
  renderQuizResult();
  if(!correct)jfShowReasonChips();
  renderSesStats();
  updateHeader();
}

function submitNumericalAnswer(){
  'use strict';
  if(chosen!==null)return;
  const inp=document.getElementById('num-ans-inp');
  if(!inp||inp.value==='')return;
  const userVal=parseFloat(inp.value);
  if(isNaN(userVal)){inp.style.borderColor='var(--danger)';inp.placeholder='Enter a valid number';return;}
  const correct=jfNumOk(quizQ,userVal);
  chosen=userVal;
  stopTimer();
  _recordQuestionTime(correct);
  updateStatsFor(correct,quizQ);
  sesStats.total++;if(correct)sesStats.correct++;
  questionHistory.add(quizQ.id);
  const _snaDraft=LS.get('jf_active_session',null);
  if(_snaDraft){_snaDraft.qIdx=qIdx;LS.set('jf_active_session',_snaDraft);}
  if(!correct)srsOnWrong(quizQ);
  else if(_spacedReviewMode)srsOnCorrect(quizQ.id);
  inp.style.borderColor=correct?'var(--success)':'var(--danger)';
  inp.style.background=correct?'var(--successBg)':'var(--dangerBg)';
  inp.disabled=true;
  renderQuizResult();
  if(!correct)jfShowReasonChips();
  renderSesStats();
  updateHeader();
}

function renderQuizResult(){
  const q=quizQ;
  if(getQType(q)==='multi'){ jfRenderMultiResult(); return; }
  // Numerical answer display
  if(getQType(q)==='num'){
    const resEl=document.getElementById('q-result');
    const isCorrect=jfNumOk(q,chosen);
    if(resEl){
      resEl.innerHTML=`
        <div style="display:flex;gap:10px;margin-bottom:12px;">
          <div style="flex:1;padding:12px;border-radius:10px;text-align:center;
            background:${isCorrect?'var(--successBg)':'var(--dangerBg)'};
            border:1.5px solid ${isCorrect?'var(--successBdr)':'var(--dangerBdr)'};">
            <div style="font-size:10px;color:var(--text3);margin-bottom:3px;">Your Answer</div>
            <div style="font-size:22px;font-weight:800;
              color:${isCorrect?'var(--success)':'var(--danger)'};">${chosen}</div>
          </div>
          <div style="flex:1;padding:12px;border-radius:10px;text-align:center;
            background:var(--successBg);border:1.5px solid var(--successBdr);">
            <div style="font-size:10px;color:var(--text3);margin-bottom:3px;">Correct Answer</div>
            <div style="font-size:22px;font-weight:800;color:var(--success);">${jfAnsText(q)}</div>
          </div>
        </div>
        <div style="margin-top:0px;padding:12px 16px;border-radius:10px;border:1px solid ${isCorrect?'var(--successBdr)':'var(--dangerBdr)'};background:${isCorrect?'var(--successBg)':'var(--dangerBg)'};display:flex;justify-content:space-between;align-items:center;">
          <div style="font-weight:700;color:${isCorrect?'var(--success)':'var(--danger)'};font-size:15px;">
            ${isCorrect?'✓ Correct!':'✗ Incorrect'}
            
          </div>
          <button data-onclick="toggleSolution()" style="background:none;border:none;color:var(--accent);font-size:13px;font-weight:700;cursor:pointer;" id="sol-btn">View Solution</button>
        </div>
        <div id="sol-box" style="display:none;background:var(--successBg);border-radius:10px;padding:14px;border:1px solid var(--successBdr);margin-top:10px;">
          <div style="font-size:13px;font-weight:700;color:var(--success);margin-bottom:6px;">📐 Solution</div>
          <p style="font-size:13px;color:var(--success);line-height:1.6;margin-bottom:10px;">${jfT(q,q.sol)}</p>
          <div style="background:var(--successBdr)22;border-radius:8px;padding:8px 12px;">
            <span style="font-size:12px;font-weight:700;color:var(--success);">🔑 Key Concept: </span>
            <span style="font-size:12px;color:var(--success);">${jfT(q,q.con)}</span>
        <button data-onclick="jfReportQuestion(${jfEsc(JSON.stringify(String(q.id)))})" style="display:block;margin-top:8px;background:none;border:none;color:var(--text3);font-size:11px;font-weight:700;cursor:pointer;text-decoration:underline;">Report an error in this question</button>
          </div>
          ${q.src?`<div style="margin-top:8px;font-size:11px;color:var(--text3);">📖 Source: ${jfEsc(jfSrcLabel(q.src))}</div>`:''}${typeof jfSimilarHTML==='function'?jfSimilarHTML(q):''}
        </div>
        <button data-onclick="nextQuestion()" class="btn-primary" style="margin-top:14px;">Next Question →</button>
      `;
    }
    return;
  }
  // Style MCQ/AR options
  (q.o||[]).forEach((_,i)=>{
    const btn=document.getElementById('opt-'+i);
    if(!btn)return;
    const circle=btn.querySelector('.opt-circle');
    const textSpan=btn.querySelector('span:nth-child(2)');
    if(i===q.a){
      btn.style.background='var(--successBg)';btn.style.borderColor='var(--success)';
      circle.style.background='var(--success)';
      circle.style.color='#fff';
      circle.textContent='✓';
      if(textSpan)textSpan.style.color='var(--success)';
    } else if(i===chosen&&i!==q.a){
      btn.style.background='var(--dangerBg)';btn.style.borderColor='var(--danger)';
      circle.style.background='var(--danger)';
      circle.style.color='#fff';
      circle.textContent='✗';
      if(textSpan)textSpan.style.color='var(--danger)';
    } else {
      btn.style.background='var(--card2)';btn.style.borderColor='var(--border)';
      if(textSpan)textSpan.style.color='var(--text3)';
    }
    btn.style.cursor='default';
  });
  
  const correct=chosen===q.a;
  (document.getElementById('q-result')||{}).innerHTML=`
    <div style="margin-top:14px;padding:12px 16px;border-radius:10px;border:1px solid ${correct?"var(--successBdr)":"var(--dangerBdr)"};background:${correct?"var(--successBg)":"var(--dangerBg)"};display:flex;justify-content:space-between;align-items:center;">
      <div style="font-weight:700;color:${correct?"var(--success)":"var(--danger)"};font-size:15px;">
        ${correct?'✓ Correct!':chosen===-1?'⏰ Time Up!':'✗ Incorrect'}
        
      </div>
      <button data-onclick="toggleSolution()" style="background:none;border:none;color:var(--accent);font-size:13px;font-weight:700;cursor:pointer;" id="sol-btn">View Solution</button>
    </div>
    <div id="sol-box" style="display:none;background:var(--successBg);border-radius:10px;padding:14px;border:1px solid var(--successBdr);margin-top:10px;">
      <div style="font-size:13px;font-weight:700;color:var(--success);margin-bottom:6px;">📐 Solution</div>
      <p style="font-size:13px;color:var(--success);line-height:1.6;margin-bottom:10px;">${jfT(q,q.sol)}</p>
      <div style="background:var(--successBdr)22;border-radius:8px;padding:8px 12px;">
        <span style="font-size:12px;font-weight:700;color:var(--success);">🔑 Key Concept: </span>
        <span style="font-size:12px;color:var(--success);">${jfT(q,q.con)}</span>
        <button data-onclick="jfReportQuestion(${jfEsc(JSON.stringify(String(q.id)))})" style="display:block;margin-top:8px;background:none;border:none;color:var(--text3);font-size:11px;font-weight:700;cursor:pointer;text-decoration:underline;">Report an error in this question</button>
      </div>
      ${q.src?`<div style="margin-top:8px;font-size:11px;color:var(--text3);">📖 Source: ${jfEsc(jfSrcLabel(q.src))}</div>`:''}${typeof jfSimilarHTML==='function'?jfSimilarHTML(q):''}
    </div>
    <button data-onclick="nextQuestion()" class="btn-primary" style="margin-top:14px;">Next Question →</button>
    ${isPlanAtLeast('pro')
      ? `<button data-onclick="openDoubtSolver('Explain this: ${(q&&q.q||'').replace(/`/g,'').replace(/'/g,'').substring(0,60)}')"
           style="width:100%;padding:12px;background:var(--card);border:1.5px solid var(--accent);
           border-radius:12px;color:var(--accent);font-size:13px;font-weight:700;cursor:pointer;margin-top:6px;">
           🤖 Explain this to me (AI)
         </button>`
      : `<button data-onclick="openPlanSheet('pro')"
           style="width:100%;padding:12px;background:var(--card);border:1.5px solid var(--border);
           border-radius:12px;color:var(--text3);font-size:13px;font-weight:600;cursor:pointer;margin-top:6px;">
           🔒 AI Doubt Solver — Pro only
         </button>`
    }
  `;
}

function toggleSolution(){
  const box=document.getElementById('sol-box');
  const btn=document.getElementById('sol-btn');
  showSol=!showSol;
  box.style.display=showSol?'block':'none';
  btn.textContent=showSol?'Hide Solution':'View Solution';
}

function nextQuestion(){
  // Check free-tier limit before loading next question (reviewing today's mistakes uses no new questions)
  if(!canPractice() && !_jfFreeReview()){
    showPracticeLimitWall();
    return;
  }
  stopTimer();
  qIdx=(qIdx+1)%quizPool.length;
  // If we've gone through all, rebuild pool for fresh questions
  if(qIdx===0){
    _saveSessionRecord();
    LS.remove('jf_active_session');
    showSessionSummary();
    setTimeout(()=>{
      quizPool=buildPool(currentDiff,practiceSubjectFilter);
      LS.set('jf_active_session',{mode:'practice',qIdx:0,startTime:Date.now(),questionIds:quizPool.map(q=>q.id)});
      _initSessionRecord('practice');
    },500);
  }
  const q=quizPool[qIdx];
  quizQ=q;chosen=null;showSol=false;
  renderQuiz();
  startTimer(TIMER_TABLE[q.d||"medium"]);
}

function renderSesStats(){
  (document.getElementById('ses-stats')||{}).innerHTML=`
    <span>${sesStats.total} attempted</span>
    <span style="color:var(--border);">·</span>
    <span style="color:var(--success);">${sesStats.correct} correct</span>
    <span style="color:var(--border);">·</span>
    <span style="color:var(--danger);">${sesStats.total>0?Math.round(sesStats.correct/sesStats.total*100):0}% accuracy</span>
  `;
}

// ═══════════════════════════════════════════════════════════════
// STATS UPDATE
// ═══════════════════════════════════════════════════════════════
function updateStatsFor(correct,q){
  if(!q)return;
  jfTrackAnswer(correct,q);
  stats.correct+=(correct?1:0);
  stats.total+=1;
  stats.streak=correct?stats.streak+1:0;
  LS.set("jf_stats",stats);
  // Track incorrect for revision mode
  const inc=LS.get('jf_incorrect',[]);
  if(!correct){if(!inc.includes(q.id))inc.push(q.id);}
  else{const ix=inc.indexOf(q.id);if(ix>=0)inc.splice(ix,1);}
  LS.set('jf_incorrect',inc);
  // v29: Also update mistake book
  if (!correct && q) {
    recordMistake(q, chosen); // 'chosen' is the global selected answer index
  } else if (correct && q) {
    removeMistake(q.id);
  }
  // Persist user-specific data
  if(window._currentUsername) saveUserData(window._currentUsername);
  else {const s=getSession();if(s)saveUserData(s.username);}
  
  if(!subStats[q.s])subStats[q.s]={correct:0,total:0};
  subStats[q.s].correct+=(correct?1:0);
  subStats[q.s].total+=1;
  LS.set("jf_subStats",subStats);
  
  if(!diffStats[q.d])diffStats[q.d]={correct:0,total:0};
  diffStats[q.d].correct+=(correct?1:0);
  diffStats[q.d].total+=1;
  LS.set("jf_diffStats",diffStats);
  
  const xpGain=(XP_TABLE[q.d||"medium"]||10)*(correct?1:0);
  const today=todayStr();
  const yest=new Date(Date.now()-86400000).toDateString();
  let cnt=streakData.count;
  if(streakData.lastDate!==today)cnt=streakData.lastDate===yest?streakData.count+1:1;
  const active=streakData.activeDays?.includes(today)?streakData.activeDays:[...(streakData.activeDays||[]).slice(-99),today];
  streakData={count:cnt,lastDate:today,activeDays:active,xp:(streakData.xp||0)+xpGain};
  LS.set("jf_streak",streakData);
  
  const dc=LS.get("jf_daily",{date:"",count:0});
  LS.set("jf_daily",dc.date===today?{...dc,count:dc.count+1}:{date:today,count:1});

  // PYQ mode: track attempted question IDs
  if(currentDiff==='pyq'&&quizQ){
    try{
      const attempted=LS.get('jf_pyq_attempted',[]);
      if(!attempted.includes(quizQ.id)){
        attempted.push(quizQ.id);
        if(attempted.length>2000)attempted.splice(0,200);
        LS.set('jf_pyq_attempted',attempted);
      }
    }catch(e){}
  }
}

// ═══════════════════════════════════════════════════════════════
// SYLLABUS TAB
// ═══════════════════════════════════════════════════════════════
/* v8.1: the Syllabus tab's chapter names → official chapter id in jf-syllabus.js (questions carry it as q.c). */
const JF_SYL_NAME_ALIAS={'physics & measurement':'p-units','oscillation & waves':'p-shm-waves','electromagnetic induction & ac':'p-emi-ac',
  'organic compounds (halogens)':'c-halo','organic compounds (oxygen)':'c-oxygen','organic compounds (nitrogen)':'c-nitrogen','practical chemistry':'c-practical',
  'excretory products & elimination':'b-excretion','biodiversity & conservation':'b-biodiversity','reproduction in organisms':'b-repro-organisms','digestion & absorption':'b-digestion'};
function jfSylIdFor(subj,name){
  if(!window.JF_SYL)return null;
  const n=String(name||'').toLowerCase();if(JF_SYL_NAME_ALIAS[n])return JF_SYL_NAME_ALIAS[n];
  const norm=(x)=>String(x).toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]/g,'');
  return (JF_SYL.order[subj]||[]).find((id)=>norm(JF_SYL.chapters[id].n)===norm(name))||null;
}
function jfExamLetter(){return profile.exam==='NEET'?'N':profile.exam==='JEE_ADV'?'A':'M';}
function renderSyllabus(){
  const isNEET=profile.exam==="NEET";
  const subjs=subjectsForExam(isNEET?"NEET":"JEE");
  (document.getElementById('syl-head')||{}).textContent=profile.exam==='NEET'?'NEET UG syllabus · NMC (latest official: 2026)':profile.exam==='JEE_ADV'?'JEE Advanced syllabus · IIT (latest official: 2026)':'Official NTA syllabus · JEE Main 2027';
  
  const wBadgeColor=(w)=>{
    if(!w)return{bg:'var(--card2)',col:'var(--text3)'};
    if(w.includes('Very High'))return{bg:'#FEF2F2',col:'#DC2626'};
    if(w.includes('🔥'))return{bg:'#FFF7ED',col:'#EA580C'};
    if(w.includes('High'))return{bg:'#FEFCE8',col:'#CA8A04'};
    if(w.includes('Medium'))return{bg:'#F0FDF4',col:'#16A34A'};
    return{bg:'var(--card2)',col:'var(--text3)'};
  };
  const typeColor=(t)=>{
    if(!t)return{bg:'var(--card2)',col:'var(--text3)'};
    if(t.includes('Concept'))return{bg:'#EDE9FE',col:'#7C3AED'};
    if(t.includes('Calculation'))return{bg:'#FEF3C7',col:'#D97706'};
    if(t.includes('Memory'))return{bg:'#ECFDF5',col:'#059669'};
    if(t.includes('Diagram'))return{bg:'#EFF6FF',col:'#2563EB'};
    if(t.includes('NCERT'))return{bg:'#F0FDF4',col:'#15803D'};
    if(t.includes('Mechanism'))return{bg:'#FFF1F2',col:'#BE123C'};
    return{bg:'var(--card2)',col:'var(--text3)'};
  };

  (document.getElementById('syllabus-content')||{}).innerHTML=subjs.map(subj=>{
    const S=SYLLABUS[subj];
    const units=S.units||[];
    const totalCh=S.chapters.length;
    const totalQ=Q.filter(q=>q.s===subj).length;
    
    return `<div style="margin-bottom:24px;">
      <!-- Subject Header -->
      <div style="background:linear-gradient(135deg,${S.color}18,${S.color}08);border:1.5px solid ${S.color}44;border-radius:14px;padding:14px 16px;margin-bottom:12px;">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;">
          <span style="font-size:22px;">${S.icon}</span>
          <span style="font-size:18px;font-weight:900;color:${S.color};">${S.name}</span>
          <span style="margin-left:auto;font-size:11px;font-weight:700;background:${S.color}22;color:${S.color};padding:3px 10px;border-radius:20px;">${totalCh} chapters · ${totalQ}+ Q</span>
        </div>
        ${isNEET&&subj==='biology'?'<div style="font-size:11px;color:var(--text3);">Total: 360 marks · 90 Questions · Based on NCERT Class 11 &amp; 12</div>':
          !isNEET?`<div style="font-size:11px;color:var(--text3);">Latest NTA Structure 2026 · Chapter-wise Weightage shown</div>`:''}
      </div>
      
      <!-- Units -->
      ${units.map((unit,ui)=>`
        <div style="margin-bottom:10px;">
          <!-- Unit Header -->
          <button data-onclick="toggleSylUnit('syu_${subj}_${ui}')" style="display:flex;align-items:center;gap:10px;width:100%;background:${unit.color}18;border:1px solid ${unit.color}44;border-radius:10px;padding:10px 14px;cursor:pointer;text-align:left;margin-bottom:4px;">
            <span style="font-size:13px;font-weight:800;color:${unit.color};flex:1;">${unit.unit}</span>
            ${unit.badge?`<span style="font-size:10px;font-weight:700;padding:2px 8px;border-radius:20px;background:${unit.color}22;color:${unit.color};">${unit.badge}</span>`:''}
            <span style="font-size:12px;color:var(--text3);" id="syu_${subj}_${ui}_arr">▼</span>
          </button>
          ${unit.type||unit.style?`<div style="font-size:11px;color:var(--text3);padding:0 6px 6px;">
            ${unit.type?`<span style="font-weight:700;">Focus: </span>${unit.type}`:''} 
            ${unit.style?` · ${unit.style}`:''}
          </div>`:''}
          
          <!-- Chapters in this unit -->
          <div id="syu_${subj}_${ui}" style="display:block;">
            ${unit.chapters.map((ch,ci)=>{
              const chName=ch.name||ch;
              const isPriority=(weakChapSel[subj]||[]).includes(chName);
              const sylId=jfSylIdFor(subj,chName),syl=sylId&&JF_SYL.chapters[sylId];
              const qCount=Q.filter(q=>q.s===subj&&(q.ch===chName||(sylId&&q.c===sylId))).length;
              const offExam=syl&&!syl.x.includes(jfExamLetter());
              const tps=syl?Object.keys(syl.t).filter(t=>{const x=syl.t[t];return (typeof x==='string'?x:syl.x).includes(jfExamLetter());}):[];
              const tN=(t)=>Q.filter(q=>q.c===sylId&&q.t===t).length;
              const wb=wBadgeColor(ch.mainW);
              const tb=typeColor(ch.type);
              return `<div style="background:var(--cardBg);border:1px solid var(--border);border-radius:10px;padding:10px 12px;margin-bottom:5px;margin-left:8px;">
                <div style="display:flex;align-items:center;gap:8px;margin-bottom:${ch.mainW||ch.type?'6':'0'}px;">
                  <span style="font-size:16px;">${ch.icon||'📌'}</span>
                  <span style="font-size:13px;font-weight:700;color:var(--text);flex:1;">${chName}</span>
                  ${ch.cls?`<span style="font-size:10px;font-weight:700;background:var(--accentLight);color:var(--accent);border-radius:4px;padding:1px 6px;">Cl.${ch.cls}</span>`:''}
                  ${isPriority?`<span style="font-size:10px;font-weight:700;background:var(--warnBg);padding:1px 7px;border-radius:10px;border:1px solid var(--warnBdr);color:var(--warn);">⚑</span>`:''}
                  ${offExam?`<span style="font-size:10px;font-weight:700;background:var(--card2);padding:1px 7px;border-radius:10px;border:1px solid var(--border);color:var(--text3);">${syl.x?'Not in your exam':'Not in current syllabus'}</span>`:''}
                </div>
                ${ch.mainW||ch.type||ch.pyq?`
                <div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin-bottom:6px;">
                  ${ch.mainW?`<span style="font-size:10px;font-weight:700;padding:2px 7px;border-radius:8px;background:${wb.bg};color:${wb.col};">⚡ ${ch.mainW}</span>`:''}
                  ${ch.type?`<span style="font-size:10px;font-weight:700;padding:2px 7px;border-radius:8px;background:${tb.bg};color:${tb.col};">${ch.type}</span>`:''}
                  ${ch.pyq?`<span style="font-size:10px;color:var(--text3);padding:2px 7px;border-radius:8px;background:var(--card2);">📊 ${ch.pyq} PYQs</span>`:''}
                  ${qCount>0?`<span style="font-size:10px;color:var(--accent);font-weight:700;">${qCount}Q available</span>`:''}
                </div>`:''}
                ${tps.length&&!offExam?`<details class="jfx-topics" style="margin-bottom:6px;"><summary>${tps.length} official topic${tps.length===1?'':'s'}</summary>${tps.map(t=>{const n=tN(t);return `<button class="jfx-topic-row" data-onclick="jfTopicPracticeT('${subj}','${encodeURIComponent('c:'+sylId).replace(/'/g,'%27')}','${encodeURIComponent(t).replace(/'/g,'%27')}')"><span>${jfEsc(t)}</span><b>${n?n+' Q':'coming soon'}</b></button>`;}).join('')}</details>`:''}
                <button data-onclick="practiceChapter(this.dataset.subj,this.dataset.ch)" data-subj="${subj}" data-ch="${chName}" style="background:${S.color}11;border:1px solid ${S.color}44;border-radius:7px;padding:5px 12px;font-size:11px;font-weight:700;cursor:pointer;color:${S.color};width:100%;">▶ Practice This Chapter</button>
              </div>`;
            }).join('')}
          </div>
        </div>
      `).join('')}
    </div>`;
  }).join('');
}

function toggleSylUnit(id){
  const el=document.getElementById(id);
  const arr=document.getElementById(id+'_arr');
  if(!el)return;
  const open=el.style.display!=='none';
  el.style.display=open?'none':'block';
  if(arr)arr.textContent=open?'▼':'▲';
}

function practiceChapter(subj,ch){
  if(!weakChapSel[subj])weakChapSel[subj]=[];
  if(!weakChapSel[subj].includes(ch))weakChapSel[subj].push(ch);
  LS.set("jf_weak",weakChapSel);
  // Build pool specifically for this subject/chapter
  const _el29=document.getElementById('diff-modal');if(_el29){_el29.style.display='none';}
  const pool=buildPool(null, subj);
  const _sid=jfSylIdFor(subj,ch);
  const chPool=pool.filter(q=>q.ch===ch||(_sid&&q.c===_sid));
  const usePool=chPool.length>=2?chPool:pool;
  if(!usePool.length){alert("No questions for this chapter yet. Try Adaptive!");return;}
  quizPool=usePool;qIdx=0;
  const q=usePool[0];quizQ=q;chosen=null;showSol=false;
  switchTab('practice');
  sesStats={correct:0,total:0};
  renderQuiz();
  startTimer(TIMER_TABLE[q.d||"medium"]);
  renderQuiz();
  startTimer(TIMER_TABLE[q.d||"medium"]);
}

// ═══════════════════════════════════════════════════════════════
// NOTES TAB
// ═══════════════════════════════════════════════════════════════
function renderNotes(){
  const _allNoteSubjs=subjectsForExam(profile.exam==="NEET"?"NEET":"JEE");
  const subjs=can('formula_all')?_allNoteSubjs:_allNoteSubjs.filter(s=>s==='physics');
  setTimeout(()=>{ const nc2=document.getElementById('notes-content'); if(nc2 && !can('formula_all') && !nc2.querySelector('.jf-notes-lock')){ const d=document.createElement('div'); d.className='jf-notes-lock'; d.innerHTML=jfLockedCardHTML('formula_all','Chemistry, Maths & Biology formulas'); nc2.appendChild(d);} },0);
  const nc=document.getElementById('notes-content');
  if(!nc)return;
  nc.innerHTML='';

  // Render flashcard launcher
  const launcher = document.getElementById('notes-flashcard-launcher');
  if(launcher){
    launcher.innerHTML=`
      <div style="background:linear-gradient(135deg,var(--accent) 0%,var(--accent2) 100%);
        border-radius:var(--radius);padding:16px 18px;display:flex;align-items:center;gap:14px;">
        <div style="font-size:28px;background:rgba(255,255,255,0.18);width:48px;height:48px;
          border-radius:12px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">🃏</div>
        <div style="flex:1;">
          <div style="font-size:15px;font-weight:800;color:#fff;">Formula Flashcards</div>
          <div style="font-size:12px;color:rgba(255,255,255,0.75);margin-top:2px;">Quiz yourself on key formulas</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;flex-shrink:0;">
          ${subjs.map(s=>`<button data-onclick="openFlashcards('${s}',null)"
            style="padding:6px 12px;background:rgba(255,255,255,0.22);border:1.5px solid rgba(255,255,255,0.4);
              border-radius:8px;color:#fff;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;">
            ${SYLLABUS[s]?SYLLABUS[s].icon:''} ${s.charAt(0).toUpperCase()+s.slice(1)}
          </button>`).join('')}
        </div>
      </div>
    `;
  }

  const chemGroupLabels={physical:"🧮 Physical Chemistry",organic:"🌿 Organic Chemistry",inorganic:"🏛️ Inorganic Chemistry"};

  function renderTopicCard(topic, cardKey, isOpen){
    const card=document.createElement('div');
    card.className='formula-card';
    card.innerHTML=`
      <button class="formula-card-header" data-onclick="toggleFormulaCard('fc_${cardKey}','fca_${cardKey}')">
        <div>
          <div style="font-size:13px;font-weight:800;color:var(--text);">${topic.heading}</div>
          <div style="font-size:11px;color:var(--text3);margin-top:2px;">${topic.subtags||''}</div>
        </div>
        <span id="fca_${cardKey}" style="font-size:18px;color:var(--text3);">${isOpen?'▲':'▼'}</span>
      </button>
      <div class="formula-card-body" id="fc_${cardKey}" style="display:${isOpen?'block':'none'};">
        ${(topic.importantTopics||[]).length>0?`
          <div style="font-size:11px;font-weight:800;color:var(--text3);letter-spacing:1px;text-transform:uppercase;margin-bottom:8px;">📌 Important Topics</div>
          ${topic.importantTopics.map(t=>`<div class="important-topic">${t}</div>`).join('')}
          <div style="height:10px;"></div>
        `:''}
        ${(topic.formulas||[]).map(f=>`
          <div class="formula-block">
            <div class="formula-heading">⚡ ${f.name}</div>
            <div class="formula-expr">${f.expr}</div>
            <div class="formula-explain">${f.explain}</div>
            ${f.vars&&f.vars.length>0?`<div class="formula-vars">${f.vars.map(v=>`<span class="formula-var">${v}</span>`).join('')}</div>`:''}
          </div>
        `).join('')}
        ${(topic.reactions||[]).map(r=>`
          <div class="reaction-block">
            <div style="font-size:12px;font-weight:800;color:var(--warn);margin-bottom:4px;">🧪 ${r.name}</div>
            <div class="reaction-eq">${r.eq}</div>
            <div class="reaction-note">${r.note}</div>
          </div>
        `).join('')}
      </div>
    `;
    return card;
  }

  subjs.forEach(subj=>{
    const data=ENHANCED_NOTES[subj];
    if(!data)return;
    const secHead=document.createElement('div');
    secHead.className='sec-head';
    secHead.style.cssText=`color:${SYLLABUS[subj].color};font-size:13px;margin-top:20px;`;
    secHead.innerHTML=`${SYLLABUS[subj].icon} ${SYLLABUS[subj].name}`;
    nc.appendChild(secHead);

    // Check if grouped (chemistry) or flat array
    const isGrouped = !Array.isArray(data) && typeof data === 'object';
    if(isGrouped){
      Object.entries(data).forEach(([grpKey,grpArr],gi)=>{
        // Group divider
        const grpDiv=document.createElement('div');
        grpDiv.style.cssText='font-size:12px;font-weight:900;letter-spacing:1.5px;text-transform:uppercase;padding:10px 4px 6px;color:var(--text2);border-bottom:2px solid var(--border);margin:10px 0 6px;';
        grpDiv.textContent=chemGroupLabels[grpKey]||grpKey;
        nc.appendChild(grpDiv);
        grpArr.forEach((topic,ti)=>{
          nc.appendChild(renderTopicCard(topic,`${subj}_${grpKey}_${ti}`,gi===0&&ti===0));
        });
      });
    } else {
      data.forEach((topic,ti)=>{
        nc.appendChild(renderTopicCard(topic,`${subj}_${ti}`,ti===0));
      });
    }
  });
  
  // Version footer in notes
  const footer=document.createElement('div');
  footer.style.cssText='text-align:center;padding:20px;font-size:12px;color:var(--text3);font-weight:600;';
  footer.textContent='JEEForge v8.2.3';
  nc.appendChild(footer);
  nc.appendChild(Object.assign(document.createElement('div'),{className:'spacer'}));
}

function toggleFormulaCard(bodyId, arrowId){
  const body=document.getElementById(bodyId);
  const arrow=document.getElementById(arrowId);
  if(!body)return;
  const open=body.style.display==='block';
  body.style.display=open?'none':'block';
  if(arrow)arrow.textContent=open?'▼':'▲';
}


function renderNoteCard(note, subj, i, color){
  const key=`${subj}-${i}`;
  const formulas=note.formulas||[];
  let bodyHtml='<div style="padding-top:4px;">';
  formulas.forEach((item,fi)=>{
    if(item.section){
      bodyHtml+=`<div class="formula-section">${item.section}</div>`;
    } else if(item.key){
      bodyHtml+=`<div class="formula-row key-formula" style="border-left:3px solid ${color};background:${color}10;">
        <span class="formula-label" style="color:${color};">★</span>
        <span class="formula-text" style="color:${color};font-weight:700;">${escHtml(item.f)}</span>
      </div>`;
    } else {
      bodyHtml+=`<div class="formula-row">
        <span class="formula-label">${fi+1}</span>
        <span class="formula-text">${escHtml(item.f)}</span>
      </div>`;
    }
  });
  bodyHtml+='</div>';

  return `<div class="note-card">
    <button class="note-header" data-onclick="toggleNote(${key})">
      <div style="display:flex;align-items:center;gap:10px;min-width:0;">
        <span style="font-size:16px;font-weight:800;color:var(--text);flex:1;">${note.t}</span>
        ${note.tag?`<span class="note-tag">${note.tag}</span>`:''}
      </div>
      <span style="color:var(--text3);font-size:14px;transition:transform 0.25s;flex-shrink:0;" id="note-arr-${key}">▼</span>
    </button>
    <div id="note-body-${key}" class="note-body" style="display:none;">${bodyHtml}</div>
  </div>`;
}

function escHtml(s){
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
function toggleNote(key){
  const body=document.getElementById('note-body-'+key);
  const arr=document.getElementById('note-arr-'+key);
  const open=body.style.display!=='none';
  if(expandedNote&&expandedNote!==key){
    const prevBody=document.getElementById('note-body-'+expandedNote);
    const prevArr=document.getElementById('note-arr-'+expandedNote);
    if(prevBody)prevBody.style.display='none';
    if(prevArr)prevArr.style.transform='rotate(0deg)';
  }
  body.style.display=open?'none':'block';
  arr.style.transform=open?'rotate(0deg)':'rotate(180deg)';
  expandedNote=open?null:key;
}

// ═══════════════════════════════════════════════════════════════
// PROGRESS TAB
// ═══════════════════════════════════════════════════════════════
function renderProgress(){
  if(!document.getElementById('tab-progress')) return; // guard
  try{jfRenderInsights();}catch(e){console.warn(e);}
  renderRankEstimator();
  const acc=stats.total>0?Math.round(stats.correct/stats.total*100):0;
  const el=document.getElementById('prog-acc');
  el.textContent=acc+'%';
  el.style.color=acc>=70?'var(--success)':acc>=40?"var(--warn)":"var(--danger)";
  
  (document.getElementById('prog-stats')||{}).innerHTML=[
    {v:stats.total,l:"Attempted",c:"var(--text)"},
    {v:stats.correct,l:"Correct",c:"var(--success)"},
    {v:stats.total-stats.correct,l:"Wrong",c:"var(--danger)"},
    {v:stats.streak,l:"Streak",c:"var(--warn)"}
  ].map(s=>`<div style="text-align:center;">
    <div style="font-size:22px;font-weight:800;color:${s.c};">${s.v}</div>
    <div style="font-size:11px;color:var(--text3);margin-top:2px;">${s.l}</div>
  </div>`).join('');
  
  const rank=getRank(streakData.xp||0);
  (document.getElementById('rank-emoji')||{}).textContent=rank.emoji;
  (document.getElementById('rank-name')||{}).textContent=rank.name;
  const _el30=document.getElementById('rank-name');if(_el30){_el30.style.color=rank.color;}
  (document.getElementById('rank-xp')||{}).textContent=`${streakData.xp||0} XP total`;
  
  (document.getElementById('rank-bar-wrap')||{}).innerHTML=rank.next?`
    <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text3);margin-bottom:6px;">
      <span>${streakData.xp||0}</span><span>${rank.next} XP</span>
    </div>
    <div class="xp-bar"><div class="xp-bar-fill" style="width:${Math.min(100,((streakData.xp||0)/rank.next)*100)}%;background:${rank.color};"></div></div>
    <div style="font-size:12px;color:var(--text3);margin-top:6px;">${rank.next-(streakData.xp||0)} XP to next rank</div>
  `:'<div style="font-size:13px;color:var(--success);font-weight:700;">🎉 Maximum Rank Achieved!</div>';
  
  (document.getElementById('prog-streak-count')||{}).textContent=streakData.count;
  const _el31=document.getElementById('prog-streak-count');if(_el31){_el31.style.color='var(--accent)';}
  
  const wd=getWeekDays();
  (document.getElementById('prog-week-dots')||{}).innerHTML=wd.map(d=>{
    const done=streakData.activeDays?.includes(d.dateStr);
    return `<div style="flex:1;text-align:center;">
      <div class="week-dot" style="background:${done?'var(--accent)':d.isToday?"var(--accentMid)":"var(--card2)"};border:${d.isToday?'2px solid var(--accent)':'2px solid transparent'};color:${done?'#fff':'var(--text3)'};">${done?'🔥':'·'}</div>
      <div class="week-label" style="color:${d.isToday?"var(--accent)":"var(--text3)"};">${d.label}</div>
    </div>`;
  }).join('');
  
  // Subject mastery
  const subjs=subjectsForExam(profile.exam==="NEET"?"NEET":"JEE");
  (document.getElementById('subj-mastery')||{}).innerHTML=subjs.map(subj=>{
    const ss=subStats[subj]||{correct:0,total:0};
    const sacc=ss.total>0?Math.round(ss.correct/ss.total*100):0;
    return `<div class="card" style="padding:14px 16px;margin-bottom:10px;">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
        <div style="font-size:14px;font-weight:800;color:${SYLLABUS[subj].color};">${SYLLABUS[subj].icon} ${SYLLABUS[subj].name}</div>
        <div style="font-size:14px;font-weight:800;color:${sacc>=70?'var(--success)':sacc>=40?"var(--warn)":"var(--danger)"};">${sacc}%</div>
      </div>
      <div class="subj-acc-bar"><div class="subj-acc-fill" style="width:${sacc}%;background:${SYLLABUS[subj].color};"></div></div>
      <div style="font-size:12px;color:var(--text3);">${ss.correct}/${ss.total} correct</div>
    </div>`;
  }).join('');
  
  // Difficulty breakdown
  (document.getElementById('diff-breakdown')||{}).innerHTML=[
    ["easy","🌱","#059669"],["medium","🔥","#D97706"],["hard","⚡","#DC2626"],["extreme","💀","#7C3AED"]
  ].map(([d,em,col])=>{
    const ds=diffStats[d]||{correct:0,total:0};
    return `<div class="diff-row">
      <span style="font-size:16px;">${em}</span>
      <span style="font-size:13px;color:var(--text2);font-weight:600;text-transform:capitalize;flex:1;">${d}</span>
      <span style="font-size:13px;font-weight:700;color:${col};">${ds.correct}/${ds.total} correct</span>
    </div>`;
  }).join('');
  
  // Priority topics
  const weakFlat=Object.values(weakChapSel).flat();
  const ptSection=document.getElementById('priority-topics-section');
  if(weakFlat.length>0){
    ptSection.innerHTML=`
      <div class="sec-head">Priority Topics</div>
      ${Object.entries(weakChapSel).filter(([,v])=>v.length>0).map(([subj,chs])=>`
        <div class="card" style="padding:14px 16px;margin-bottom:10px;">
          <div style="font-size:14px;font-weight:800;color:${SYLLABUS[subj].color};margin-bottom:8px;">${SYLLABUS[subj].icon} ${SYLLABUS[subj].name}</div>
          ${chs.map(ch=>`<div style="display:flex;align-items:center;gap:10px;padding:6px 0;border-bottom:1px solid var(--border);">
            <span style="width:6px;height:6px;border-radius:50%;background:var(--accent);flex-shrink:0;"></span>
            <span style="font-size:13px;color:var(--text2);">${ch}</span>
          </div>`).join('')}
        </div>
      `).join('')}
    `;
  } else {
    ptSection.innerHTML='';
  }
  
  // Weak chapter picker
  (document.getElementById('weak-picker')||{}).innerHTML=`
    <p style="font-size:12px;color:var(--text3);margin-bottom:12px;">Toggle chapters you want to practice more:</p>
    ${subjs.map(subj=>`
      <div style="margin-bottom:10px;">
        <button data-onclick="toggleWeakSubjPicker('${subj}')" style="display:flex;align-items:center;gap:10px;background:var(--cardBg);border:1px solid var(--border);border-radius:12px;padding:13px 16px;width:100%;cursor:pointer;">
          <span style="font-size:18px;">${SYLLABUS[subj].icon}</span>
          <span style="font-size:15px;font-weight:700;color:var(--text);">${SYLLABUS[subj].name}</span>
          ${(weakChapSel[subj]||[]).length>0?`<span style="font-size:11px;font-weight:700;color:#fff;background:${SYLLABUS[subj].color};border-radius:20px;padding:2px 8px;">${(weakChapSel[subj]||[]).length}</span>`:''}
          <span style="margin-left:auto;color:var(--text3);" id="picker-arr-${subj}">▼</span>
        </button>
        <div id="picker-ch-${subj}" style="display:none;flex-wrap:wrap;gap:8px;padding:12px 4px;"></div>
      </div>
    `).join('')}
  `;
  subjs.forEach(subj=>{
    const container=document.getElementById('picker-ch-'+subj);
    SYLLABUS[subj].chapters.forEach(ch=>{
      const btn=document.createElement('button');
      const sel=(weakChapSel[subj]||[]).includes(ch);
      btn.className='ch-tag';
      btn.textContent=ch;
      btn.style.cssText=`border:1px solid ${sel?SYLLABUS[subj].color:'var(--border)'};background:${sel?SYLLABUS[subj].color:'var(--cardBg)'};color:${sel?'#fff':'var(--text2)'};`;
      btn.addEventListener('click',()=>{
        if(!weakChapSel[subj])weakChapSel[subj]=[];
        const idx=weakChapSel[subj].indexOf(ch);
        if(idx>=0)weakChapSel[subj].splice(idx,1);
        else weakChapSel[subj].push(ch);
        LS.set("jf_weak",weakChapSel);
        const s=(weakChapSel[subj]||[]).includes(ch);
        btn.style.background=s?SYLLABUS[subj].color:'var(--cardBg)';
        btn.style.borderColor=s?SYLLABUS[subj].color:'var(--border)';
        btn.style.color=s?'#fff':'var(--text2)';
        renderHome();
        renderProgress();
      });
      container.appendChild(btn);
    });
  });
  
  // Exam tips
  (document.getElementById('exam-tips')||{}).innerHTML=`
    <div style="font-size:14px;font-weight:800;color:var(--text);margin-bottom:12px;">🏆 JEE/NEET Exam Day Tips</div>
    ${[
      {t:"Never spend >3 min on one question — skip and return",i:"⏱"},
      {t:"JEE Advanced: skip if <70% sure — −2 penalty is harsh",i:"⚠️"},
      {t:"Eliminate clearly wrong options first (2 are usually obvious)",i:"🗑️"},
      {t:"Physical Chemistry: always check units — many errors are unit mistakes",i:"📐"},
      {t:"NEET Biology: read EVERY option carefully — tricky wording is common",i:"🔬"},
      {t:"Eat a light meal & carry water — brain needs glucose for 3h exam",i:"🥤"},
    ].map(t=>`<div style="display:flex;gap:10px;align-items:flex-start;margin-bottom:10px;">
      <span style="font-size:16px;flex-shrink:0;">${t.i}</span>
      <span style="font-size:13px;color:var(--text2);line-height:1.5;">${t.t}</span>
    </div>`).join('')}
  `;
}
function toggleWeakSubjPicker(subj){
  const el=document.getElementById('picker-ch-'+subj);
  const arr=document.getElementById('picker-arr-'+subj);
  const open=el.style.display==='flex';
  el.style.display=open?'none':'flex';
  arr.textContent=open?'▼':'▲';
}

// ═══════════════════════════════════════════════════════════════
// POST EXAM MODAL
// ═══════════════════════════════════════════════════════════════
function showPostExam(){
  (document.getElementById('feel-btns')||{}).innerHTML=["😟 Hard","😐 Okay","😊 Good","🤩 Excellent"].map(f=>`
    <button class="feel-btn" id="feel-${f.replace(/\s/g,'_')}" data-feel="${f}" data-onclick="selectFeel(this.dataset.feel)"
      style="padding:8px 12px;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;border:1px solid var(--border);background:var(--cardBg);color:var(--text2);">${f}</button>
  `).join('');
  const _el32=document.getElementById('post-exam-modal');if(_el32){_el32.style.display='flex';}
}
function selectFeel(f){
  postExamFeel=f;
  document.querySelectorAll('.feel-btn').forEach(btn=>{
    btn.style.background='var(--cardBg)';btn.style.borderColor='var(--border)';btn.style.color='var(--text2)';
  });
  const safeId='feel-'+(f||'').replace(/\s/g,'_');
  const el=document.getElementById(safeId);
  if(el){el.style.background='var(--accent)';el.style.borderColor='var(--accent)';el.style.color='#fff';}
}
function closePostExam(e){
  if(!e||e.target===document.getElementById('post-exam-modal'))
    document.getElementById('post-exam-modal').style.display='none';
}
function submitPostExam(){
  alert("Thanks for your feedback! Plan updated.");
  closePostExam();
}


// ═══════════════════════════════════════════════════════════════
// PROFILE TAB
// ═══════════════════════════════════════════════════════════════
function renderProfile() {
  try{jfRenderParentCorner();}catch(e){console.warn(e);}
  // Always reload profile from storage to stay in sync
  try {
    const sess = getSession();
    if (sess && sess.username) {
      const stored = localStorage.getItem('jf_profile_' + sess.username);
      if (stored) {
        const p = JSON.parse(stored);
        Object.assign(profile, p); // merge stored into live profile
      }
      if (!profile.name && sess.name) profile.name = sess.name;
    }
  } catch(e) {}
  const name = profile.name || (getSession() && getSession().name) || 'Student';
  const examMap = { JEE_MAIN:'JEE Main', JEE_ADV:'JEE Advanced', NEET:'NEET UG' };
  const levelMap = { class11:'Class 11', class12:'Class 12', dropper:'Dropper / Repeater' };
  const examIcons = { JEE_MAIN:'📘', JEE_ADV:'🏆', NEET:'🩺' };
  const targetMap = { top100:'Top 100 AIR', top1000:'Top 1K AIR', top5000:'Top 5K AIR', top10000:'Top 10K AIR', '680+':'680+ (AIIMS)', '650-680':'650–680 (Govt MBBS)', '600-650':'600–650 (State)', below600:'Below 600' };
  
  // Avatar initials
  const el = document.getElementById('prof-avatar');
  if (el) { const initials = name.split(' ').map(w=>w[0]||'').join('').slice(0,2).toUpperCase(); el.textContent = initials || '👤'; }
  
  (document.getElementById('prof-name')||{}).textContent = name;
  (document.getElementById('prof-exam-tag')||{}).textContent = (examMap[profile.exam]||profile.exam||'JEE Main') + ' · ' + (levelMap[profile.level]||'—');
  (document.getElementById('prof-xp')||{}).textContent = streakData.xp||0;
  (document.getElementById('prof-streak')||{}).textContent = streakData.count||0;
  (document.getElementById('prof-total')||{}).textContent = stats.total||0;
  // Reflect plan in profile card
  const plan = getUserPlan();
  const pd = JF_PLAN_STYLE[plan] || JF_PLAN_STYLE.free;
  const pIcon = document.getElementById('plan-badge-icon');
  const pName = document.getElementById('plan-profile-name');
  const pSub  = document.getElementById('plan-profile-sub');
  const pRow  = document.getElementById('plan-upgrade-row');
  if(pIcon) pIcon.textContent = pd.icon;
  if(pName) { pName.textContent = jfPlanName(plan) + ' Plan'; pName.style.color = pd.color; }
  if(pSub){
    if(plan==='free') pSub.textContent = FREE_DAILY_LIMIT + ' questions a day · Upgrade for more';
    else {
      const exp = _jfPlan && _jfPlan.planExpiresAt ? new Date(_jfPlan.planExpiresAt).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' }) : '';
      pSub.textContent = (_jfPlan && _jfPlan.term === 'trial' ? 'Free trial' : 'Active') + (exp ? ' · until ' + exp : '');
    }
  }
  if(pRow){
    const next = plan==='free' ? 'basic' : plan==='basic' ? 'pro' : null;   // v7.9: Max is no longer sold
    const price = next && jfCheapestPrice(next);
    if(!next || JF_IS_PLAY_BUILD) pRow.style.display='none';
    else { pRow.style.display='block'; pRow.querySelector('span').textContent = price ? 'Upgrade to ' + jfPlanName(next) + ' from ' + jfRupees(price) + ' →' : 'See plans →'; }
  }
  (document.getElementById('prof-detail-exam')||{}).textContent = examMap[profile.exam]||profile.exam||'JEE Main';
  (document.getElementById('prof-detail-level')||{}).textContent = levelMap[profile.level]||'—';
  (document.getElementById('prof-detail-target')||{}).textContent = targetMap[profile.target]||'Not set';
  const examIconEl = document.getElementById('prof-exam-icon');
  if (examIconEl) examIconEl.textContent = examIcons[profile.exam]||'📘';
  

  // Update dark mode toggle state in profile
  const _dm = document.getElementById('dark-mode-status');
  const _dmi = document.getElementById('dark-mode-icon');
  if (_dm) _dm.textContent = dark ? 'Currently: Dark mode' : 'Currently: Light mode';
  if (_dmi) _dmi.textContent = dark ? '☀️' : '🌙';
  
  renderUpcomingExams();
}

// ─── Upcoming Exams ───────────────────────────────────────────
let upcomingExams = JSON.parse(localStorage.getItem('jf_upcoming_exams')||'[]');
let selectedUEType = '';

function renderUpcomingExams() {
  const el = document.getElementById('upcoming-exams-list');
  if (!el) return;
  const now = Date.now();
  // Filter to future + recent past (within 2 days)
  const relevant = upcomingExams.filter(e => new Date(e.date).getTime() > now - 172800000)
    .sort((a,b)=>new Date(a.date)-new Date(b.date));
  if (!relevant.length) {
    el.innerHTML = '<div style="text-align:center;padding:16px;font-size:13px;color:var(--text3);">No upcoming exams tracked yet.<br/>Add one to get targeted prep!</div>';
    return;
  }
  el.innerHTML = relevant.map((ex,i) => {
    const date = new Date(ex.date);
    const daysLeft = Math.ceil((date.getTime() - now) / 86400000);
    const urgency = daysLeft <= 7 ? 'var(--danger)' : daysLeft <= 30 ? 'var(--warn)' : 'var(--success)';
    const status = daysLeft < 0 ? 'Completed' : daysLeft === 0 ? '🔴 Today!' : daysLeft === 1 ? '🟡 Tomorrow!' : `${daysLeft} days left`;
    return `<div style="display:flex;align-items:center;gap:12px;padding:12px;background:var(--card2);border:1px solid var(--border);border-radius:10px;">
      <div style="background:${urgency};color:#fff;border-radius:8px;padding:4px 8px;font-size:10px;font-weight:800;white-space:nowrap;min-width:60px;text-align:center;">${status}</div>
      <div style="flex:1;">
        <div style="font-size:14px;font-weight:700;color:var(--text);">${ex.type}</div>
        <div style="font-size:11px;color:var(--text3);">${date.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}${ex.note?' · '+ex.note:''}</div>
      </div>
      <button data-onclick="removeUpcomingExam(${i})" style="background:none;border:none;color:var(--text3);font-size:16px;cursor:pointer;padding:4px;">✕</button>
    </div>`;
  }).join('');
}

function openAddExamModal() {
  selectedUEType = '';
  // Reset all type buttons
  document.querySelectorAll('.ue-type-btn').forEach(b => b.classList.remove('selected'));
  // Set today as minimum date
  const dateEl = document.getElementById('ue-date');
  if (dateEl) {
    const today = new Date();
    dateEl.min = today.toISOString().split('T')[0];
    dateEl.value = '';
  }
  const noteEl = document.getElementById('ue-note');
  if (noteEl) noteEl.value = '';
  // Hide errors
  ['ue-type-error','ue-date-error'].forEach(id => { const el=document.getElementById(id); if(el) el.style.display='none'; });
  // Show modal
  const m = document.getElementById('add-exam-modal');
  if (m) m.style.display = 'flex';
}

function closeAddExamModal(e) {
  if (!e || e.target === document.getElementById('add-exam-modal')) {
    const m = document.getElementById('add-exam-modal');
    if (m) m.style.display = 'none';
  }
}

function selectUEType(type) {
  selectedUEType = type;
  document.querySelectorAll('.ue-type-btn').forEach(b => b.classList.remove('selected'));
  const key = 'uet-' + type.replace(/ /g,'_');
  const btn = document.getElementById(key);
  if (btn) btn.classList.add('selected');
  const errEl = document.getElementById('ue-type-error');
  if (errEl) errEl.style.display = 'none';
}

function saveUpcomingExam() {
  let valid = true;
  if (!selectedUEType) {
    const errEl = document.getElementById('ue-type-error');
    if (errEl) errEl.style.display = '';
    valid = false;
  }
  const dateEl = document.getElementById('ue-date');
  const date = dateEl?.value;
  if (!date) {
    const errEl = document.getElementById('ue-date-error');
    if (errEl) errEl.style.display = '';
    valid = false;
  }
  if (!valid) return;
  const note = document.getElementById('ue-note')?.value.trim() || '';
  upcomingExams.push({ type: selectedUEType, date, note, addedAt: Date.now() });
  localStorage.setItem('jf_upcoming_exams', JSON.stringify(upcomingExams));
  const m = document.getElementById('add-exam-modal');
  if (m) m.style.display = 'none';
  renderUpcomingExams();
  renderHome(); // refresh countdown banner
}

function removeUpcomingExam(idx) {
  upcomingExams.splice(idx, 1);
  localStorage.setItem('jf_upcoming_exams', JSON.stringify(upcomingExams));
  renderUpcomingExams();
}

// ─── Exam change modal ────────────────────────────────────────
function openExamChange() {
  const m = document.getElementById('exam-change-modal');
  if (!m) return;
  // Reload profile so highlight reflects latest saved exam
  try {
    const sess = getSession();
    if (sess && sess.username) {
      const stored = localStorage.getItem('jf_profile_' + sess.username);
      if (stored) Object.assign(profile, JSON.parse(stored));
    }
  } catch(e) {}
  // Highlight current exam
  ['JEE_MAIN','JEE_ADV','NEET'].forEach(id => {
    const btn = document.getElementById('ecm-'+id);
    if (!btn) return;
    const isCurrent = profile.exam === id;
    btn.style.background = isCurrent ? 'var(--accentLight)' : 'var(--card2)';
    btn.style.borderColor = isCurrent ? 'var(--accent)' : 'var(--border)';
  });
  try {
    let note = document.getElementById('ecm-lock-note');
    if (!note) { note = document.createElement('div'); note.id = 'ecm-lock-note'; note.className = 'jfx-exam-lock-note'; const first = document.getElementById('ecm-JEE_MAIN'); if (first) first.parentNode.insertBefore(note, first); }
    const left = jfExamChangesLeft();
    note.innerHTML = left > 0
      ? '🔒 Your exam was set when you signed up. You can change it <b>once</b> to fix a wrong pick — after that it stays fixed.'
      : '🔒 Your exam is fixed to <b>' + (JF_EXAM_LABEL[profile.exam] || profile.exam) + '</b>. You have already used your one change.';
  } catch (e) {}
  m.style.display = 'flex';
}

function closeExamChangeModal(e) {
  if (!e || e.target === document.getElementById('exam-change-modal')) {
    const m = document.getElementById('exam-change-modal');
    if (m) m.style.display = 'none';
  }
}

function changeExamTo(examId) {
  if (typeof jfRequestExamChange === 'function' && profile.examSetAt && examId !== profile.exam) { jfRequestExamChange(examId); return; }
  _jfChangeExamRaw(examId);
}
function _jfChangeExamRaw(examId) {
  profile.exam = examId;
  // Persist profile to all storage locations
  try {
    const _un = window._currentUsername || (getSession() && getSession().username);
    if (_un) {
      const stored = localStorage.getItem('jf_profile_' + _un);
      const existing = stored ? JSON.parse(stored) : {};
      const updated = Object.assign({}, existing, profile, { exam: examId });   // keep in-memory fields (examSetAt / examChanges)
      localStorage.setItem('jf_profile_' + _un, JSON.stringify(updated));
      Object.assign(profile, updated);
    }
    // Also update LS helper if available
    if (window.LS && LS.set) LS.set('jf_profile', profile);
  } catch(e) { console.warn('Profile save error:', e); }
  // Close modal
  const m = document.getElementById('exam-change-modal');
  if (m) m.style.display = 'none';
  // Re-render ALL sections that depend on exam selection
  updateHeader();
  renderHome();     // subject grid, tips, start btn
  renderSyllabus(); // syllabus chapters change (maths vs bio)
  renderNotes();    // formula notes change
  renderProfile();  // profile card exam tag
}

function openWeakChapEditor() { switchTab('progress'); }



// ═══════════════════════════════════════════════════════════════
// FREE AI API — Settings, Save, Test, Clear
// ═══════════════════════════════════════════════════════════════

// SECURITY (C1): No hardcoded fallback key — was exposed in page source to every visitor.




















// ═══════════════════════════════════════════════════════════════
// PART 2A — MISTAKE BOOK
// ═══════════════════════════════════════════════════════════════
'use strict';

let _mbFilter = 'all';

function openMistakeBook() {
  'use strict';
  const screen = document.getElementById('mistake-book-screen');
  if (!screen) return;
  const dm = document.getElementById('diff-modal');
  if (dm) dm.style.display = 'none';
  screen.style.display = 'block';
  renderMistakeBook();
}

function closeMistakeBook() {
  'use strict';
  const screen = document.getElementById('mistake-book-screen');
  if (screen) screen.style.display = 'none';
}

function setMbFilter(filter) {
  'use strict';
  _mbFilter = filter;
  renderMistakeBook();
}




// ═══════════════════════════════════════════════════════════════
// PART 6 — SESSION HISTORY & ANALYTICS
// ═══════════════════════════════════════════════════════════════

let _sRec=null;   // current session record
let _qStartT=0;   // timestamp when current question rendered

function _initSessionRecord(mode){
  _sRec={id:Date.now(),mode,
    date:new Date().toISOString().slice(0,10),
    subjects:{physics:{attempted:0,correct:0,timeMs:0},
              chemistry:{attempted:0,correct:0,timeMs:0},
              mathematics:{attempted:0,correct:0,timeMs:0},
              biology:{attempted:0,correct:0,timeMs:0}},
    totalScore:0,maxScore:0,questionTimes:[]};
  _qStartT=Date.now();
}

function _saveSessionRecord(){
  if(!_sRec)return;
  const sess=LS.get('jf_sessions',[]);
  sess.push(_sRec);
  if(sess.length>90)sess.splice(0,sess.length-90);
  LS.set('jf_sessions',sess);
  _sRec=null;
}

function _recordQuestionTime(correct){
  if(!_sRec)return;
  const el=Date.now()-_qStartT;
  _sRec.questionTimes.push(el);
  const subj=(typeof quizQ!=='undefined'&&quizQ)?quizQ.s:null;
  if(subj&&_sRec.subjects[subj]){
    _sRec.subjects[subj].attempted++;
    _sRec.subjects[subj].timeMs+=el;
    if(correct)_sRec.subjects[subj].correct++;
  }
  _qStartT=Date.now();
}

// ── TASK 2: CONSISTENCY SCORE ──
function calculateConsistency(subject){
  'use strict';
  const sessions=LS.get('jf_sessions',[])
    .filter(s=>s.subjects[subject]&&s.subjects[subject].attempted>=5)
    .slice(-10);
  if(sessions.length<3)return null;
  const accs=sessions.map(s=>{
    const sub=s.subjects[subject];
    return sub.correct/sub.attempted*100;
  });
  const mean=accs.reduce((a,b)=>a+b,0)/accs.length;
  const variance=accs.reduce((s,a)=>s+Math.pow(a-mean,2),0)/accs.length;
  const stdDev=Math.sqrt(variance);
  const score=Math.max(0,Math.round(100-stdDev*2));
  const last3=accs.slice(-3).reduce((a,b)=>a+b,0)/3;
  const prev=accs.slice(-7,-3);
  const prevMean=prev.length?prev.reduce((a,b)=>a+b,0)/prev.length:last3;
  const trend=last3>prevMean+5?'up':last3<prevMean-5?'down':'stable';
  const label=score>=80?'Exam-Ready':score>=60?'Developing':score>=40?'Inconsistent':'Unstable';
  const color=score>=80?'var(--success)':score>=60?'var(--warn)':score>=40?'#F97316':'var(--danger)';
  return{score,label,color,trend,mean:Math.round(mean),n:sessions.length};
}

// ── TASK 3: TIME ANALYSIS ──
function renderTimeAnalysis(questionTimes){
  if(!questionTimes||questionTimes.length<3)return'';
  const secs=questionTimes.map(t=>t/1000);
  const avg=Math.round(secs.reduce((a,b)=>a+b,0)/secs.length);
  const fast=secs.filter(t=>t<30).length;
  const norm=secs.filter(t=>t>=30&&t<=120).length;
  const slow=secs.filter(t=>t>120).length;
  const total=secs.length;
  return`<div class="card" style="margin-top:12px;padding:16px;">
    <div style="font-size:13px;font-weight:800;color:var(--text);margin-bottom:10px;">⏱ Time Analysis</div>
    <div style="font-size:12px;color:var(--text2);margin-bottom:8px;">
      Avg per question: <strong>${avg}s</strong>
    </div>
    <div style="display:flex;border-radius:6px;overflow:hidden;height:16px;margin-bottom:6px;">
      <div style="width:${Math.round(fast/total*100)}%;background:#10B981;" title="Fast <30s"></div>
      <div style="width:${Math.round(norm/total*100)}%;background:#4F7EFF;" title="Normal"></div>
      <div style="width:${Math.round(slow/total*100)}%;background:#EF4444;" title="Slow >2min"></div>
    </div>
    <div style="display:flex;gap:12px;font-size:11px;color:var(--text3);">
      <span>🟢 Fast &lt;30s: ${Math.round(fast/total*100)}%</span>
      <span>🔵 Normal: ${Math.round(norm/total*100)}%</span>
      <span>🔴 Slow &gt;2min: ${Math.round(slow/total*100)}%</span>
    </div>
  </div>`;
}

// ── TASK 5: ANALYTICS RENDERER ──
function renderAnalytics(){
  'use strict';
  const el=document.getElementById('analytics-section');
  if(!el)return;
  const profile=LS.get('jf_profile',{});
  const isNEET=profile.exam==='NEET'||profile.exam==='NEET UG';
  const subjects=isNEET?['physics','chemistry','biology']:['physics','chemistry','mathematics'];
  const sessions=LS.get('jf_sessions',[]);

  const consistencyHTML=subjects.map(s=>{
    const c=calculateConsistency(s);
    if(!c)return`<div class="card" style="flex:1;padding:14px;min-width:130px;">
      <div style="font-size:11px;color:var(--text3);text-transform:capitalize;">${s}</div>
      <div style="font-size:22px;font-weight:800;color:var(--text3);margin:4px 0;">—</div>
      <div style="font-size:11px;color:var(--text3);">Need 3+ sessions</div>
    </div>`;
    return`<div class="card" style="flex:1;padding:14px;min-width:130px;">
      <div style="font-size:11px;color:var(--text3);text-transform:capitalize;">${s}</div>
      <div style="font-size:28px;font-weight:800;color:${c.color};line-height:1.1;margin:4px 0;">${c.score}</div>
      <div style="font-size:11px;font-weight:700;color:${c.color};">${c.label}</div>
      <div style="font-size:11px;color:var(--text3);margin-top:2px;">
        ${c.trend==='up'?'↑ Improving':c.trend==='down'?'↓ Dropping':'→ Stable'} · avg ${c.mean}%
      </div>
    </div>`;
  }).join('');

  let chartHTML='<div style="font-size:12px;color:var(--text3);padding:12px 0;">Complete 3+ sessions to see score trend.</div>';
  if(sessions.length>=3){
    const last10=sessions.slice(-10);
    const W=300,H=120,padL=24,padB=20,padT=8,padR=8;
    const cW=W-padL-padR,cH=H-padB-padT;
    const colors={physics:'#4F7EFF',chemistry:'#0EA871',mathematics:'#E8870A',biology:'#A78BFA'};
    let svgLines='';
    subjects.forEach(s=>{
      const pts=last10.map((sess,i)=>{
        const sub=sess.subjects[s];
        const acc=sub&&sub.attempted?sub.correct/sub.attempted*100:null;
        return{i,acc};
      }).filter(p=>p.acc!==null);
      if(pts.length<2)return;
      const polyPts=pts.map(p=>{
        const x=padL+p.i/Math.max(last10.length-1,1)*cW;
        const y=padT+cH-(p.acc/100*cH);
        return`${x},${y}`;
      }).join(' ');
      svgLines+=`<polyline points="${polyPts}" fill="none" stroke="${colors[s]}" stroke-width="2"/>`;
      pts.forEach(p=>{
        const x=padL+p.i/Math.max(last10.length-1,1)*cW;
        const y=padT+cH-(p.acc/100*cH);
        svgLines+=`<circle cx="${x}" cy="${y}" r="3" fill="${colors[s]}"/>`;
      });
    });
    const g50=padT+cH-0.5*cH,g75=padT+cH-0.75*cH;
    chartHTML=`<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;">
      <line x1="${padL}" y1="${g50}" x2="${W-padR}" y2="${g50}" stroke="#334" stroke-dasharray="3,3" stroke-width="0.8"/>
      <line x1="${padL}" y1="${g75}" x2="${W-padR}" y2="${g75}" stroke="#334" stroke-dasharray="3,3" stroke-width="0.8"/>
      <text x="${padL-2}" y="${g50+4}" font-size="7" fill="#666" text-anchor="end">50</text>
      <text x="${padL-2}" y="${g75+4}" font-size="7" fill="#666" text-anchor="end">75</text>
      <text x="${padL-2}" y="${padT+cH+4}" font-size="7" fill="#666" text-anchor="end">0</text>
      ${svgLines}
    </svg>
    <div style="display:flex;gap:12px;flex-wrap:wrap;font-size:11px;margin-top:4px;">
      ${subjects.map(s=>`<span style="color:${colors[s]};">● ${s}</span>`).join('')}
    </div>`;
  }

  el.innerHTML=`
    <div style="font-size:14px;font-weight:800;color:var(--text);margin:16px 0 10px;">
      📊 Analytics
    </div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
      ${consistencyHTML}
    </div>
    <div class="card" style="padding:14px;margin-bottom:12px;">
      <div style="font-size:12px;font-weight:700;color:var(--text);margin-bottom:8px;">
        Score Trend — Last 10 Sessions
      </div>
      ${chartHTML}
    </div>`;
}


// ═══════════════════════════════════════════════════════════════
// PART 7 — JSON IMPORTER, SHARE CARD, SESSION RESUME, SUMMARY
// ═══════════════════════════════════════════════════════════════

// ── TASK 1: JSON Batch Importer ──
function validateQ(q){
  if(typeof q.id!=='number')return{valid:false,error:'id must be a number'};
  if(!['physics','chemistry','mathematics','biology'].includes(q.s))
    return{valid:false,error:'s must be physics/chemistry/mathematics/biology'};
  if(typeof q.ch!=='string'||!q.ch)return{valid:false,error:'ch required'};
  if(!['easy','medium','hard','extreme'].includes(q.d))
    return{valid:false,error:'d must be easy/medium/hard/extreme'};
  if(typeof q.q!=='string'||!q.q)return{valid:false,error:'q required'};
  if(typeof q.a!=='number')return{valid:false,error:'a must be a number'};
  return{valid:true,error:null};
}

function handleImportFile(file){
  'use strict';
  if(!file||!file.name.endsWith('.json')){
    showImportStatus('❌ Please select a .json file.','danger');return;
  }
  const reader=new FileReader();
  reader.onload=e=>{
    try{
      let data=JSON.parse(e.target.result);
      if(!Array.isArray(data))data=[data];
      const existingIds=new Set([...Q.map(q=>q.id),...(LS.get('jf_imported_questions',[])).map(q=>q.id)]);
      let imported=0,skipped=0,collisions=0;
      const errors=[],valid=[];
      data.forEach(q=>{
        const r=validateQ(q);
        if(!r.valid){skipped++;errors.push('ID '+(q.id||'?')+': '+r.error);return;}
        if(existingIds.has(q.id))collisions++;
        valid.push(q);imported++;
      });
      const prev=LS.get('jf_imported_questions',[]).filter(q=>!valid.find(v=>v.id===q.id));
      prev.push(...valid);
      LS.set('jf_imported_questions',prev);
      reloadImported();
      let msg='✅ '+imported+' imported.';
      if(skipped)msg+=' ⚠️ '+skipped+' skipped.';
      if(collisions)msg+=' ⚠️ '+collisions+' ID collisions (imported version used).';
      if(errors.length)msg+='\n'+errors.slice(0,3).join('\n');
      showImportStatus(msg,imported>0?'success':'danger');
      updateImportStatusBar();
    }catch(err){showImportStatus('❌ Invalid JSON: '+err.message,'danger');}
  };
  reader.readAsText(file);
}

function handleImportDrop(e){
  e.preventDefault();
  const file=e.dataTransfer.files[0];
  if(file)handleImportFile(file);
  const dz=document.getElementById('import-drop-zone');
  if(dz)dz.style.borderColor='var(--border2)';
}

function reloadImported(){
  const imported=LS.get('jf_imported_questions',[]);
  const ids=new Set(Q.map(q=>q.id));
  imported.forEach(q=>{if(!ids.has(q.id)){Q.push(q);ids.add(q.id);}});
}

function updateImportStatusBar(){
  const n=LS.get('jf_imported_questions',[]).length;
  const bar=document.getElementById('import-status-bar');
  if(bar)bar.innerHTML=n>0
    ?'📦 '+n+' imported questions active &nbsp; <button data-onclick="if(confirm(\'Clear all imported questions?\')){'
     +"LS.remove('jf_imported_questions');"
     +"showImportStatus('Cleared.','success');updateImportStatusBar();}"
     +'" style="color:var(--danger);background:none;border:none;font-size:11px;cursor:pointer;text-decoration:underline;">Clear</button>'
    :'No imported questions.';
}

function showImportStatus(msg,type){
  const box=document.getElementById('import-result-box');
  if(!box)return;
  const color=type==='success'?'var(--successBg)':type==='danger'?'var(--dangerBg)':'var(--card2)';
  const border=type==='success'?'var(--successBdr)':type==='danger'?'var(--dangerBdr)':'var(--border)';
  box.innerHTML='<div style="background:'+color+';border:1px solid '+border+';border-radius:10px;padding:10px 14px;font-size:12px;color:var(--text);white-space:pre-wrap;">'+msg+'</div>';
}

// ── TASK 2: Share Result Card ──
function generateShareCard(results){
  'use strict';
  const canvas=document.createElement('canvas');
  canvas.width=1080;canvas.height=540;
  const ctx=canvas.getContext('2d');
  const g=ctx.createLinearGradient(0,0,1080,540);
  g.addColorStop(0,'#080E20');g.addColorStop(1,'#1A2D5A');
  ctx.fillStyle=g;ctx.fillRect(0,0,1080,540);
  ctx.fillStyle='#ffffff';ctx.font='bold 30px system-ui,sans-serif';
  ctx.textAlign='left';ctx.fillText('JEEForge',48,58);
  ctx.fillStyle='rgba(79,126,255,0.2)';ctx.beginPath();
  if(ctx.roundRect)ctx.roundRect(840,22,200,38,19);else ctx.rect(840,22,200,38);
  ctx.fill();
  ctx.fillStyle='#4F7EFF';ctx.font='14px system-ui,sans-serif';ctx.textAlign='right';
  ctx.fillText(results.examLabel||'Mock Test',1032,47);
  ctx.fillStyle='#ffffff';ctx.font='bold 100px system-ui,sans-serif';ctx.textAlign='center';
  ctx.fillText(String(results.score||0),270,230);
  ctx.fillStyle='#6B8AC4';ctx.font='24px system-ui,sans-serif';
  ctx.fillText('/ '+(results.maxScore||300),270,265);
  ctx.fillStyle='#0EA871';ctx.font='bold 52px system-ui,sans-serif';
  if(results.percentile!=null&&can('percentile_estimate')){
  ctx.fillText(results.percentile+'%ile',270,330);
  ctx.fillStyle='#6B8AC4';ctx.font='20px system-ui,sans-serif';
  if(results.air)ctx.fillText('Est. AIR: '+String(results.air).replace(/\B(?=(\d{3})+(?!\d))/g,','),270,370);
  }else{ctx.font='bold 34px system-ui,sans-serif';ctx.fillText(Math.round(100*(results.score||0)/(results.maxScore||300))+'% score',270,330);}
  const colors={physics:'#4F7EFF',chemistry:'#0EA871',mathematics:'#E8870A',biology:'#A78BFA'};
  const barX=550,barW=450,barH=24,barGap=54,barY=90;
  Object.entries(results.subjects||{}).forEach(([s,d],i)=>{
    const y=barY+i*barGap;
    const acc=d.attempted?Math.round(d.correct/d.attempted*100):0;
    ctx.fillStyle='#1A2D5A';ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(barX,y,barW,barH,12);else ctx.rect(barX,y,barW,barH);
    ctx.fill();
    if(acc>0){
      ctx.fillStyle=colors[s]||'#4F7EFF';ctx.beginPath();
      if(ctx.roundRect)ctx.roundRect(barX,y,barW*acc/100,barH,12);else ctx.rect(barX,y,barW*acc/100,barH);
      ctx.fill();
    }
    ctx.fillStyle='#ffffff';ctx.font='14px system-ui,sans-serif';ctx.textAlign='left';
    ctx.fillText(s.charAt(0).toUpperCase()+s.slice(1),barX,y-7);
    ctx.textAlign='right';ctx.fillText(acc+'%',barX+barW,y-7);
  });
  ctx.fillStyle='#3A5080';ctx.font='16px system-ui,sans-serif';ctx.textAlign='center';
  ctx.fillText('Practice free at jeeforge.app',540,502);
  ctx.fillStyle='#2A3F72';ctx.font='12px system-ui,sans-serif';
  ctx.fillText('Practice-based estimate · Not an official NTA result',540,526);
  canvas.toBlob(async blob=>{
    const file=new File([blob],'jeeforge-result.png',{type:'image/png'});
    if(navigator.share&&navigator.canShare&&navigator.canShare({files:[file]})){
      try{await navigator.share({files:[file],title:'My JEEForge Result',
        text:'Score: '+results.score+'/'+results.maxScore+(results.percentile!=null&&can('percentile_estimate')?' · '+results.percentile+'%ile':'')});return;}
      catch(e){}
    }
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download='jeeforge-result.png';a.click();
  },'image/png');
}

// ── TASK 3: Session Resume ──
function resumeSession(){
  'use strict';
  const draft=LS.get('jf_active_session',null);
  if(!draft)return;
  const qs=draft.questionIds.map(id=>Q.find(q=>q.id===id)).filter(Boolean);
  if(!qs.length)return;
  quizPool=qs;qIdx=draft.qIdx||0;quizQ=quizPool[qIdx];
  chosen=null;showSol=false;sesStats={correct:0,total:qIdx};
  switchTabSilent('practice');
  const banner=document.getElementById('resume-banner');
  if(banner)banner.style.display='none';
  renderQuiz();
  startTimer(TIMER_TABLE[quizQ?.d||'medium']);
}

// ── TASK 4: End-of-practice Session Summary ──
function showSessionSummary(){
  'use strict';
  const acc=sesStats.total?Math.round(sesStats.correct/sesStats.total*100):0;
  const sessions=LS.get('jf_sessions',[]);
  const subj=quizPool[0]?.s;
  const prevSess=sessions.slice(0,-1).reverse()
    .find(s=>s.subjects[subj]&&s.subjects[subj].attempted>=5);
  const prevAcc=prevSess?Math.round(prevSess.subjects[subj].correct/prevSess.subjects[subj].attempted*100):null;
  const delta=prevAcc!==null?acc-prevAcc:null;
  const timeMs=_sRec?.questionTimes?.reduce((a,b)=>a+b,0)||0;
  const timeSec=Math.round(timeMs/1000);
  const timeStr=Math.floor(timeSec/60)+'m '+timeSec%60+'s';
  const rec=acc>=75?'Great session! Try harder questions next.'
    :acc>=50?'Decent. Review the '+(sesStats.total-sesStats.correct)+' wrong answers.'
    :'Tough session. Start Spaced Review for this chapter.';
  document.getElementById('sess-summary-sheet')?.remove();
  const sheet=document.createElement('div');
  sheet.id='sess-summary-sheet';
  sheet.style.cssText='position:fixed;bottom:0;left:0;right:0;max-width:480px;margin:0 auto;'
    +'background:var(--card);border-radius:20px 20px 0 0;border-top:1px solid var(--border);'
    +'padding:20px;z-index:6000;animation:slideUp 0.3s ease;';
  sheet.innerHTML=
    '<div style="width:36px;height:4px;background:var(--border2);border-radius:2px;margin:0 auto 16px;"></div>'
    +'<div style="font-size:16px;font-weight:800;color:var(--text);margin-bottom:14px;">Session Complete ✓</div>'
    +'<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px;">'
    +'<div class="card" style="padding:10px;text-align:center;"><div style="font-size:18px;font-weight:800;color:var(--text);">'+sesStats.total+'</div><div style="font-size:10px;color:var(--text3);">Questions</div></div>'
    +'<div class="card" style="padding:10px;text-align:center;"><div style="font-size:18px;font-weight:800;color:var(--success);">'+sesStats.correct+'</div><div style="font-size:10px;color:var(--text3);">Correct</div></div>'
    +'<div class="card" style="padding:10px;text-align:center;"><div style="font-size:18px;font-weight:800;color:var(--danger);">'+(sesStats.total-sesStats.correct)+'</div><div style="font-size:10px;color:var(--text3);">Wrong</div></div>'
    +'<div class="card" style="padding:10px;text-align:center;"><div style="font-size:18px;font-weight:800;color:var(--accent);">'+acc+'%</div><div style="font-size:10px;color:var(--text3);">Accuracy</div></div>'
    +'</div>'
    +(delta!==null?'<div style="font-size:12px;font-weight:700;color:'+(delta>=0?'var(--success)':'var(--warn)')
      +';margin-bottom:10px;">'+(delta>=0?'↑':'↓')+' '+Math.abs(delta)+'% '+(delta>=0?'better':'lower')
      +' than last '+subj+' session</div>':'')
    +'<div style="font-size:13px;color:var(--text2);margin-bottom:12px;">⚡ '+rec+'</div>'
    +'<div style="font-size:11px;color:var(--text3);margin-bottom:16px;">Time: '+timeStr+'</div>'
    +'<div style="display:flex;gap:8px;">'
    +'<button data-onclick="switchTab(\'mistakes\');document.getElementById(\'sess-summary-sheet\')?.remove();" style="flex:1;padding:11px;background:var(--card2);color:var(--text);border:1.5px solid var(--border);border-radius:12px;font-size:13px;font-weight:700;cursor:pointer;">View Wrong</button>'
    +'<button data-onclick="switchTab(\'home\');document.getElementById(\'sess-summary-sheet\')?.remove();" style="flex:1;padding:11px;background:var(--accentGrad);color:#fff;border:none;border-radius:12px;font-size:13px;font-weight:700;cursor:pointer;">Home</button>'
    +'</div>';
  document.getElementById('app')?.appendChild(sheet);
  setTimeout(()=>sheet.remove(),30000);
}

// ═══════════════════════════════════════════════════════════════
// PART 5 — INTELLIGENT DAILY STUDY PLANNER
// ═══════════════════════════════════════════════════════════════

const SYLLABUS_MAP={
  physics:["Units & Measurements","Kinematics","Laws of Motion","Work, Energy & Power",
    "Rotational Motion","Gravitation","Properties of Matter","Oscillations","Waves",
    "Thermodynamics","Electrostatics","Current Electricity",
    "Magnetic Effects of Current & Magnetism","Electromagnetic Induction & AC",
    "Optics","Dual Nature of Radiation and Matter","Modern Physics",
    "Semiconductor Electronics"],
  chemistry:["Some Basic Concepts in Chemistry","Atomic Structure",
    "Chemical Bonding & Molecular Structure","Chemical Thermodynamics",
    "Equilibrium","Electrochemistry","Solid State","Solutions","Chemical Kinetics",
    "p-Block Elements (Group 13-14)","D & F Block Elements","Co-ordination Compounds",
    "Hydrocarbons","Organic: Basic","Organic: Reactions","Organic Compounds (Oxygen)",
    "Aldehydes and Ketones","Biomolecules","Polymers","Chemistry in Everyday Life",
    "Surface Chemistry","Environmental Chemistry",
    "Periodic Table and Periodicity in Properties","s-Block Elements"],
  mathematics:["Sets, Relations and Functions","Complex Numbers","Quadratic Equations",
    "Sequences and Series","Permutations and Combinations","Binomial Theorem",
    "Trigonometry","Straight Lines","Coordinate Geometry","Circles",
    "Parabola","Ellipse","Hyperbola","Limits, Continuity & Differentiability",
    "Applications of Derivatives","Integral Calculus","Differential Equations",
    "Vectors","3D Geometry","Probability","Statistics",
    "Matrices & Determinants","Mathematical Reasoning","Linear Programming"],
  biology:["Biological Classification","Plant Kingdom","Animal Kingdom",
    "Morphology of Flowering Plants","Anatomy of Flowering Plants",
    "Cell: The Unit of Life","Biomolecules","Cell Division",
    "Transport in Plants","Mineral Nutrition","Photosynthesis in Higher Plants",
    "Respiration in Plants","Plant Growth and Development",
    "Digestion & Absorption","Breathing & Exchange of Gases",
    "Body Fluids & Circulation","Excretory Products & Osmoregulation",
    "Locomotion & Movement","Neural Control & Coordination",
    "Chemical Coordination & Integration","Reproduction","Human Reproduction",
    "Principles of Inheritance & Variation","Molecular Basis of Inheritance",
    "Evolution","Human Health and Disease","Biotechnology","Ecology and Environment"]
};

// ── TASK 3: PLAN GENERATOR ──
function generateDailyPlan(){
  'use strict';
  const today=new Date().toISOString().slice(0,10);
  const profile=LS.get('jf_profile',{});
  const examDate=profile.examDate?new Date(profile.examDate):new Date(new Date().getFullYear(),3,15);
  const daysLeft=Math.max(1,Math.floor((examDate-Date.now())/86400000));
  const isNEET=profile.exam==='NEET'||profile.exam==='NEET UG';
  const subjects=isNEET?['physics','chemistry','biology']:['physics','chemistry','mathematics'];
  const phase=daysLeft>90?'foundation':daysLeft>30?'revision':'exam';
  const timeBudget=daysLeft>60?120:daysLeft>30?150:90;

  const subStats=LS.get('jf_subStats',{});
  const sylDone=LS.get('jf_syllabus_done',{});
  const flags=LS.get('jf_mistake_flags',[]);
  const srsQueue=LS.get('jf_srs_queue',[]);
  const tasks=[];
  let mins=0;

  // 1. SRS due
  const srsDue=srsQueue.filter(c=>c.nextReview<=Date.now()).length;
  if(srsDue>0&&mins<timeBudget){
    const m=Math.min(25,Math.ceil(Math.min(srsDue,20)*1.2));
    tasks.push({id:'srs',type:'spaced_review',icon:'🔁',
      label:`Spaced Review — ${Math.min(srsDue,20)} questions due`,
      subject:'mixed',chapter:null,action:'spaced_review',
      questionCount:Math.min(srsDue,20),estimatedMinutes:m,priority:'critical'});
    mins+=m;
  }

  // 2. Chapter trap drill
  const traps=flags.filter(f=>f.type==='chapter_trap').sort((a,b)=>b.count-a.count);
  if(traps.length&&mins<timeBudget){
    const f=traps[0];
    tasks.push({id:'trap',type:'mistakes',icon:'🔴',
      label:`Drill: ${f.chapter} — ${f.count} past mistakes`,
      subject:f.subject,chapter:f.chapter,action:'drill',
      questionCount:10,estimatedMinutes:15,priority:'high'});
    mins+=15;
  }

  // 3. Weakest subject
  const weakSubjs=subjects.filter(s=>{
    const ss=subStats[s];
    return ss&&ss.total>=5&&ss.correct/ss.total<0.50;
  }).sort((a,b)=>(subStats[a].correct/subStats[a].total)-(subStats[b].correct/subStats[b].total));
  if(weakSubjs.length&&mins<timeBudget){
    const ws=weakSubjs[0];
    const acc=Math.round(subStats[ws].correct/subStats[ws].total*100);
    tasks.push({id:'weak',type:'revise',icon:'🟡',
      label:`Improve ${ws.charAt(0).toUpperCase()+ws.slice(1)} — currently ${acc}% accuracy`,
      subject:ws,chapter:null,action:'practice',
      questionCount:20,estimatedMinutes:25,priority:'medium'});
    mins+=25;
  }

  // 4. New chapter (not in exam phase)
  if(phase!=='exam'&&mins<timeBudget){
    for(const subj of subjects){
      const done=sylDone[subj]||{};
      const pending=(SYLLABUS_MAP[subj]||[]).filter(ch=>!done[ch]);
      if(pending.length){
        tasks.push({id:'new_'+subj,type:'new_chapter',icon:'🔵',
          label:`Study: ${pending[0]} (${subj}) — not started`,
          subject:subj,chapter:pending[0],action:'practice',
          questionCount:15,estimatedMinutes:20,priority:'medium'});
        mins+=20;break;
      }
    }
  }

  // 5. Confidence builder
  const bestSubj=subjects.filter(s=>subStats[s]&&subStats[s].total>=5)
    .sort((a,b)=>(subStats[b].correct/subStats[b].total)-(subStats[a].correct/subStats[a].total))[0];
  if(bestSubj&&mins<timeBudget&&tasks.length<5){
    const acc=Math.round(subStats[bestSubj].correct/subStats[bestSubj].total*100);
    tasks.push({id:'conf',type:'practice',icon:'🟢',
      label:`Confidence: ${bestSubj.charAt(0).toUpperCase()+bestSubj.slice(1)} (${acc}%) — stay sharp`,
      subject:bestSubj,chapter:null,action:'practice',
      questionCount:15,estimatedMinutes:15,priority:'low'});
  }

  const plan={date:today,tasks,completed:[],daysLeft,phase,timeBudget};
  LS.set('jf_plan_today',plan);
  return plan;
}

// ── TASK 5: RENDER DAILY PLAN ──
function renderDailyPlan(){
  'use strict';
  const el=document.getElementById('daily-plan-card');
  if(!el)return;
  const plan=LS.get('jf_plan_today',null);
  if(!plan||!plan.tasks.length){
    el.innerHTML='';return;
  }
  const completed=plan.completed||[];
  const pct=Math.round(completed.length/plan.tasks.length*100);
  const phaseLabel={foundation:'Foundation',revision:'Revision',exam:'Exam Phase'};
  const pBorder={critical:'var(--danger)',high:'var(--danger)',medium:'var(--warn)',low:'var(--success)'};

  el.innerHTML=`
    <div class="card" style="overflow:hidden;margin-bottom:12px;">
      <div style="padding:14px 16px 10px;border-bottom:1px solid var(--border);
        display:flex;justify-content:space-between;align-items:center;">
        <div>
          <div style="font-size:14px;font-weight:800;color:var(--text);">📅 Today's Plan</div>
          <div style="font-size:11px;color:var(--text3);margin-top:2px;">
            ${plan.daysLeft}d left · ${phaseLabel[plan.phase]||''} · ~${plan.timeBudget}min/day
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <span style="font-size:12px;font-weight:700;color:var(--accent);">
            ${completed.length}/${plan.tasks.length}
          </span>
          <button data-onclick="generateDailyPlan();renderDailyPlan();"
            style="background:none;border:1px solid var(--border);border-radius:8px;
              padding:4px 8px;font-size:11px;color:var(--text3);cursor:pointer;">↺</button>
        </div>
      </div>
      <div style="height:3px;background:var(--border);">
        <div style="height:100%;width:${pct}%;background:var(--accentGrad);
          transition:width 0.6s ease;"></div>
      </div>
      <div>
        ${plan.tasks.map(t=>{
          const done=completed.includes(t.id);
          return `<div data-onclick="planTaskTap('${t.id}','${t.subject}','${encodeURIComponent(t.chapter||'')}','${t.action}')"
            style="display:flex;align-items:center;gap:12px;padding:10px 16px;cursor:pointer;
              border-left:3px solid ${done?'var(--success)':pBorder[t.priority]};
              opacity:${done?'0.5':'1'};border-bottom:1px solid var(--border);">
            <div style="font-size:18px;">${done?'✅':t.icon}</div>
            <div style="flex:1;">
              <div style="font-size:13px;font-weight:600;color:var(--text);
                text-decoration:${done?'line-through':'none'};">${t.label}</div>
              <div style="font-size:11px;color:var(--text3);margin-top:2px;">
                ~${t.estimatedMinutes}min · ${t.questionCount}Q
              </div>
            </div>
            <div style="font-size:14px;color:var(--text3);">›</div>
          </div>`;
        }).join('')}
      </div>
      <div style="padding:8px 16px;font-size:11px;color:var(--text3);">
        Resets at midnight · Tap a task to start
      </div>
    </div>`;
}

function planTaskTap(taskId,subject,encChapter,action){
  'use strict';
  const plan=LS.get('jf_plan_today',null);
  if(plan&&!plan.completed.includes(taskId)){
    plan.completed.push(taskId);
    LS.set('jf_plan_today',plan);
    renderDailyPlan();
  }
  const chapter=decodeURIComponent(encChapter);
  if(action==='spaced_review'){startSpacedReview();return;}
  if(action==='drill'&&chapter){startChapterDrill(subject,encChapter);return;}
  if(action==='practice'&&chapter){practiceChapter(subject,chapter);return;}
  if(action==='practice'){practiceSubjectFilter=subject;startPractice(null);}
}

// ═══════════════════════════════════════════════════════════════
// SPACED REPETITION SYSTEM (SM-2)
// ═══════════════════════════════════════════════════════════════
// SRS card schema: { qId, subject, chapter, wrongCount, lastWrong,
//                    nextReview, interval, ease, status }

let _spacedReviewMode = false;

function srsOnWrong(q){
  'use strict';
  const queue=LS.get('jf_srs_queue',[]);
  const card=queue.find(c=>c.qId===q.id);
  const now=Date.now();
  if(!card){
    queue.push({qId:q.id,subject:q.s,chapter:q.ch,wrongCount:1,lastWrong:now,
      nextReview:now+86400000,interval:1,ease:2.5,status:'new'});
  } else {
    card.wrongCount++;card.lastWrong=now;
    card.ease=Math.max(1.3,card.ease-0.2);
    card.interval=Math.max(1,Math.round(card.interval*card.ease*0.5));
    card.nextReview=now+card.interval*86400000;
    card.status='learning';
  }
  LS.set('jf_srs_queue',queue);
}

function srsOnCorrect(qId){
  'use strict';
  const queue=LS.get('jf_srs_queue',[]);
  const card=queue.find(c=>c.qId===qId);
  if(!card)return;
  card.ease=Math.min(3.0,card.ease+0.1);
  card.interval=Math.round(card.interval*card.ease);
  card.nextReview=Date.now()+card.interval*86400000;
  card.status=card.interval>21?'review':'learning';
  LS.set('jf_srs_queue',queue);
}

// ── TASK 2: Pattern Detection Engine ──
function detectMistakePatterns(){
  'use strict';
  const incorrect=LS.get('jf_incorrect',[]);
  const now=Date.now();
  const flags=[];

  // CHAPTER_TRAP: chapter with >=3 total wrongs
  const chapCounts={};
  incorrect.forEach(e=>{
    const k=(e.s||'')+'::'+( e.ch||'');
    chapCounts[k]=(chapCounts[k]||0)+1;
  });
  Object.entries(chapCounts).forEach(([k,count])=>{
    if(count>=3){
      const [subject,chapter]=k.split('::');
      flags.push({type:'chapter_trap',subject,chapter,count,detectedAt:now});
    }
  });

  // RECENCY_SPIKE: >=2 wrongs in same chapter in last 48h
  const recent=incorrect.filter(e=>now-(e.timestamp||0)<172800000);
  const recentChap={};
  recent.forEach(e=>{
    const k=(e.s||'')+'::'+( e.ch||'');
    recentChap[k]=(recentChap[k]||0)+1;
  });
  Object.entries(recentChap).forEach(([k,count])=>{
    if(count>=2){
      const [subject,chapter]=k.split('::');
      if(!flags.find(f=>f.type==='recency_spike'&&f.chapter===chapter))
        flags.push({type:'recency_spike',subject,chapter,recentCount:count,detectedAt:now});
    }
  });

  // DIFFICULTY_WALL: >=85% of wrongs in a subject are hard/extreme, min 5 wrongs
  const subjD={};
  incorrect.forEach(e=>{
    if(!subjD[e.s])subjD[e.s]={hard:0,total:0};
    subjD[e.s].total++;
    if(e.d==='hard'||e.d==='extreme')subjD[e.s].hard++;
  });
  Object.entries(subjD).forEach(([subj,data])=>{
    if(data.total>=5&&data.hard/data.total>=0.85)
      flags.push({type:'difficulty_wall',subject:subj,
        pct:Math.round(data.hard/data.total*100),detectedAt:now});
  });

  // Merge with existing flags, expire those >72h old
  const existing=LS.get('jf_mistake_flags',[])
    .filter(f=>now-f.detectedAt<259200000);
  flags.forEach(f=>{
    const idx=existing.findIndex(e=>e.type===f.type&&e.chapter===f.chapter&&e.subject===f.subject);
    if(idx>=0)existing[idx]=f; else existing.push(f);
  });
  LS.set('jf_mistake_flags',existing);
  return existing;
}

// ── TASK 3: Intervention Bottom Sheet ──
function showMistakeIntervention(){
  'use strict';
  const flags=LS.get('jf_mistake_flags',[]);
  const actionable=flags.filter(f=>f.type==='chapter_trap'||f.type==='recency_spike')
    .sort((a,b)=>(b.count||b.recentCount||0)-(a.count||a.recentCount||0));
  if(!actionable.length)return;
  const f=actionable[0];
  const snoozeKey='jf_int_snz_'+f.chapter.replace(/\W/g,'_');
  const snoozed=LS.get(snoozeKey,0);
  if(snoozed>Date.now())return;
  document.getElementById('mistake-int-sheet')?.remove();
  const sheet=document.createElement('div');
  sheet.id='mistake-int-sheet';
  sheet.style.cssText='position:fixed;bottom:0;left:0;right:0;max-width:480px;margin:0 auto;'
    +'background:var(--card);border-radius:20px 20px 0 0;border-top:1px solid var(--border);'
    +'padding:20px;z-index:6000;animation:slideUp 0.3s ease;';
  sheet.innerHTML=`
    <div style="width:36px;height:4px;background:var(--border2);border-radius:2px;margin:0 auto 16px;"></div>
    <div style="font-size:16px;font-weight:800;color:var(--text);margin-bottom:6px;">⚠️ Pattern Detected</div>
    <div style="font-size:13px;color:var(--text2);line-height:1.6;margin-bottom:18px;">
      You have gotten <strong>${f.chapter}</strong> wrong
      <strong>${f.count||f.recentCount} times</strong>.
      A 10-question drill can fix this.
    </div>
    <div style="display:flex;gap:10px;">
      <button data-onclick="startChapterDrill('${f.subject}','${encodeURIComponent(f.chapter)}');document.getElementById('mistake-int-sheet')?.remove();"
        style="flex:1;padding:12px;background:var(--accentGrad);color:#fff;border:none;
          border-radius:12px;font-size:14px;font-weight:700;cursor:pointer;">
        Start Drill (10 Qs)
      </button>
      <button data-onclick="LS.set('${snoozeKey}',Date.now()+86400000);document.getElementById('mistake-int-sheet')?.remove();"
        style="flex:1;padding:12px;background:var(--card2);color:var(--text2);
          border:1.5px solid var(--border);border-radius:12px;font-size:14px;
          font-weight:700;cursor:pointer;">
        Remind Tomorrow
      </button>
    </div>`;
  document.getElementById('app')?.appendChild(sheet);
}

function startChapterDrill(subject, encodedChapter){
  'use strict';
  const chapter=decodeURIComponent(encodedChapter);
  const pool=Q.filter(q=>q.s===subject&&q.ch===chapter);
  if(!pool.length){showToast('No questions found for this chapter.','warn');return;}
  const drillPool=fisherShuffle(pool).slice(0,10);
  quizPool=drillPool;qIdx=0;quizQ=drillPool[0];chosen=null;showSol=false;
  sesStats={correct:0,total:0};
  switchTabSilent('practice');
  renderQuiz();
  startTimer(TIMER_TABLE[quizQ.d||'medium']);
}

// ── TASK 4: Spaced Review Mode ──
function startSpacedReview(){
  'use strict';
  if (!jfRequire('spaced_revision')) return;
  const queue=LS.get('jf_srs_queue',[]);
  const now=Date.now();
  const due=queue.filter(c=>c.nextReview<=now);
  if(!due.length){
    showToast('✅ All caught up! No reviews due right now.','success');
    return;
  }
  const dueQs=due.slice(0,20).map(c=>Q.find(q=>q.id===c.qId)).filter(Boolean);
  if(!dueQs.length){showToast('Questions not found in bank.','warn');return;}
  quizPool=dueQs;qIdx=0;quizQ=dueQs[0];chosen=null;showSol=false;
  sesStats={correct:0,total:0};
  _spacedReviewMode=true;
  _initSessionRecord('spaced_review');
  switchTabSilent('practice');
  renderQuiz();
  startTimer(TIMER_TABLE[quizQ.d||'medium']);
}

function renderMistakeBook() {
  'use strict';
  const content = document.getElementById('mb-content');
  if (!content) return;

  const book = getMistakeBook();
  const patterns = getMistakePatterns();
  const subjs = subjectsForExam(profile && profile.exam === 'NEET' ? 'NEET' : 'JEE');

  const filtered = _mbFilter === 'all'
    ? book
    : book.filter(m => m.subject === _mbFilter);

  const maxCount = patterns.length ? patterns[0].count : 1;

  // SRS & pattern data
  const _srsQueue=LS.get('jf_srs_queue',[]);
  const _mbNow=Date.now();
  const _srsDue=_srsQueue.filter(c=>c.nextReview<=_mbNow).length;
  const _mbFlags=detectMistakePatterns();
  const _trapCount=_mbFlags.filter(f=>f.type==='chapter_trap').length;
  const _wallFlags=_mbFlags.filter(f=>f.type==='difficulty_wall');

  content.innerHTML = `
    ${_srsDue>0||_trapCount>0?`
    <div style="background:var(--card2);border:1px solid var(--border);border-radius:12px;
      padding:12px 14px;margin-bottom:12px;display:flex;align-items:center;gap:12px;">
      <div style="flex:1;">
        <div style="font-size:13px;font-weight:700;color:var(--text);">
          ${_srsDue} due for review · ${_trapCount} chapter trap${_trapCount!==1?'s':''}
        </div>
        <div style="font-size:11px;color:var(--text3);margin-top:2px;">Updated just now</div>
      </div>
      ${_srsDue>0?`<button data-onclick="startSpacedReview()"
        style="padding:9px 14px;background:var(--accentGrad);color:#fff;border:none;
          border-radius:10px;font-size:12px;font-weight:700;cursor:pointer;flex-shrink:0;">
        🔁 Start Review
      </button>`:''}
    </div>`:''}
    ${_wallFlags.map(wf=>`
    <div style="background:var(--warnBg);border:1px solid var(--warnBdr);border-radius:10px;
      padding:10px 14px;margin-bottom:10px;font-size:12px;color:var(--warn);">
      ⚠️ ${wf.pct}% of your ${wf.subject} mistakes are hard/extreme level.
      Master medium questions first to build confidence.
    </div>`).join('')}
    <div class="mb-header-card">
      <div style="font-size:11px;font-weight:700;color:rgba(255,255,255,0.75);
        letter-spacing:0.5px;text-transform:uppercase;margin-bottom:4px;">Mistakes to Master</div>
      <div style="font-size:38px;font-weight:900;color:#fff;line-height:1;letter-spacing:-1px;">
        ${book.length}
        <span style="font-size:16px;font-weight:600;">questions</span>
      </div>
      <div style="font-size:13px;color:rgba(255,255,255,0.8);margin-top:6px;">
        ${book.length === 0
          ? 'No mistakes yet — practice to build your book'
          : 'Get these right → boost your rank significantly'}
      </div>
      ${book.length > 0 ? `
      <button data-onclick="startMistakeBookPractice()" style="
        margin-top:14px; padding:11px 20px; background:rgba(255,255,255,0.2);
        border:1.5px solid rgba(255,255,255,0.5); border-radius:12px;
        color:#fff; font-size:14px; font-weight:700; cursor:pointer;">
        🔁 Revise All Mistakes →
      </button>` : ''}
    </div>

    ${patterns.length > 0 ? `
    <div class="mb-pattern-card">
      <div style="font-size:13px;font-weight:800;color:var(--text);margin-bottom:12px;">
        📉 Your Weak Spots
      </div>
      ${patterns.map(p => `
        <div class="mb-pattern-row">
          <div style="flex:1;min-width:0;">
            <div style="font-size:13px;font-weight:700;color:var(--text);
              white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${p.chapter}</div>
            <div style="font-size:11px;color:var(--text3);margin-top:2px;
              text-transform:capitalize;">${p.subject}</div>
          </div>
          <div style="width:80px;">
            <div class="mb-pattern-bar">
              <div class="mb-pattern-fill" style="width:${Math.round(p.count/maxCount*100)}%"></div>
            </div>
          </div>
          <div style="font-size:12px;font-weight:800;color:var(--danger);
            min-width:36px;text-align:right;">${p.count}✗</div>
        </div>
      `).join('')}
    </div>` : ''}

    <div class="mb-filter-row">
      <button class="mb-filter-btn ${_mbFilter==='all'?'active':''}" data-onclick="setMbFilter('all')">All (${book.length})</button>
      ${subjs.map(s => {
        const cnt = book.filter(m => m.subject === s).length;
        return `<button class="mb-filter-btn ${_mbFilter===s?'active':''}"
          data-onclick="setMbFilter('${s}')">${SYLLABUS[s] ? SYLLABUS[s].icon : ''} ${s.charAt(0).toUpperCase()+s.slice(1)} (${cnt})</button>`;
      }).join('')}
    </div>

    ${filtered.length === 0
      ? `<div style="text-align:center;padding:32px 16px;color:var(--text3);font-size:14px;">
          ${book.length === 0 ? '🎉 No mistakes tracked yet — start practicing!' : 'No mistakes in this subject.'}
        </div>`
      : filtered
          .sort((a, b) => (b.wrongCount || 1) - (a.wrongCount || 1))
          .map(m => {
            const q = Q.find(qu => qu.id === m.id);
            const preview = q ? q.q.substring(0, 80) + (q.q.length > 80 ? '…' : '') : 'Question not found';
            const _mbQtype = q ? getQType(q) : 'mcq';
            const _mbAnsLine = _mbQtype==='num'
              ? `Correct: <strong>${q?q.a:'?'}</strong>${q&&q.tolerance?' (±'+q.tolerance+')':''}`
              : (q && q.a!=null ? (q.o && typeof q.a==='number' ? `Correct: <strong>${['A','B','C','D'][q.a]}</strong> — ${String(jfT(q,q.o[q.a]||'')).substring(0,q.tex?400:40)}` : `Correct: <strong>${jfAnsText(q)}</strong>`) : '');
            const _srsCard=_srsQueue.find(c=>c.qId===m.id);
            const _srsBadge=_srsCard
              ? (_srsCard.nextReview<=_mbNow
                  ? `<span style="font-size:10px;font-weight:700;color:var(--danger);">🔴 Due now</span>`
                  : `<span style="font-size:10px;color:var(--text3);">Review in ${Math.ceil((_srsCard.nextReview-_mbNow)/86400000)}d</span>`)
              : '';
            return `
              <div class="mb-q-card" data-onclick="startSingleMistakePractice(${m.id})">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                  <div style="flex:1;">
                    <div style="font-size:10px;font-weight:700;color:var(--text3);
                      text-transform:uppercase;letter-spacing:0.5px;margin-bottom:5px;display:flex;gap:6px;align-items:center;">
                      <span>${m.chapter || '—'} · ${m.difficulty || 'medium'}${_mbQtype!=='mcq'?' · '+_mbQtype.toUpperCase():''}</span>
                      ${_srsBadge}
                    </div>
                    <div style="font-size:13px;color:var(--text);line-height:1.5;">${preview}</div>
                    ${_mbAnsLine?`<div style="font-size:11px;color:var(--success);margin-top:4px;">${_mbAnsLine}</div>`:''}
                  </div>
                  <div style="flex-shrink:0;text-align:right;">
                    <div style="font-size:18px;font-weight:900;color:var(--danger);">${m.wrongCount||1}✗</div>
                    <div style="font-size:10px;color:var(--text3);margin-top:2px;">${m.lastWrong||''}</div>
                  </div>
                </div>
              </div>`;
          }).join('')
    }
  `;
}

function startMistakeBookPractice() {
  'use strict';
  let pool = buildMistakeBookPool();
  const maxMB = jfLimit(getUserPlan(), 'mistakeBookMax');
  if (typeof maxMB === 'number' && pool.length > maxMB) { pool = pool.slice(-maxMB); showToast('Free plan: practising your last ' + maxMB + ' mistakes.', 'info'); }
  if (!pool.length) {
    showToast('No questions in mistake book yet!', 'warn');
    return;
  }
  closeMistakeBook();
  quizPool = pool;
  qIdx = 0;
  currentDiff = 'revision';
  quizQ = pool[0];
  chosen = null;
  showSol = false;
  sesStats = { correct: 0, total: 0 };
  switchTabSilent('practice');
  renderQuiz();
  startTimer(TIMER_TABLE[quizQ.d || 'medium']);
}

function startSingleMistakePractice(questionId) {
  'use strict';
  const q = Q.find(qu => qu.id === questionId);
  if (!q) { showToast('Question not found', 'warn'); return; }
  closeMistakeBook();
  quizPool = [shuffleQuestion(q)];
  qIdx = 0;
  currentDiff = 'revision';
  quizQ = quizPool[0];
  chosen = null;
  showSol = false;
  sesStats = { correct: 0, total: 0 };
  switchTabSilent('practice');
  renderQuiz();
  startTimer(TIMER_TABLE[q.d || 'medium']);
}

// ═══════════════════════════════════════════════════════════════
// PART 2B — RANK ESTIMATOR
// ═══════════════════════════════════════════════════════════════

// ── RANK ESTIMATOR v2 — Full Interactive Estimator ──────────────
const _RE = {
  activeTab: null,  // 'practice' | 'manual'
  manualScores: { physics: '', chemistry: '', maths: '', biology: '' },
  manualExam: null,
};

function renderRankEstimator() {
  'use strict';
  const container = document.getElementById('rank-estimator-section');
  if (!container) return;
  if (!can('percentile_estimate')) { container.innerHTML = jfLockedCardHTML('percentile_estimate', 'Rank estimate & college list'); return; }

  const profile = LS.get('jf_profile', {});
  const isNEET = profile.exam === 'NEET' || profile.exam === 'NEET UG';
  _RE.activeTab = _RE.activeTab || 'practice';
  _RE.manualExam = _RE.manualExam || (isNEET ? 'NEET' : 'JEE_MAIN');

  const estimate = calculateRankEstimate();
  const mockHist = (LS.get('jf_mock_history', []) || []).slice(-5).reverse();

  container.innerHTML = `
    <div class="sec-head" style="margin-top:16px;">🎯 Rank Estimator</div>
    <div style="background:var(--card);border:1px solid var(--border);border-radius:var(--radius);overflow:hidden;margin-bottom:16px;box-shadow:var(--shadow);">

      <!-- Tab bar -->
      <div style="display:flex;border-bottom:1px solid var(--border);">
        <button data-onclick="_reSetTab('practice')" id="re-tab-practice"
          style="flex:1;padding:12px 8px;border:none;font-size:13px;font-weight:700;cursor:pointer;
          background:${_RE.activeTab==='practice'?'var(--accentLight)':'var(--card)'};
          color:${_RE.activeTab==='practice'?'var(--accent)':'var(--text3)'};
          border-bottom:2px solid ${_RE.activeTab==='practice'?'var(--accent)':'transparent'};
          transition:all 0.15s;font-family:inherit;">
          📊 Practice-Based
        </button>
        <button data-onclick="_reSetTab('manual')" id="re-tab-manual"
          style="flex:1;padding:12px 8px;border:none;font-size:13px;font-weight:700;cursor:pointer;
          background:${_RE.activeTab==='manual'?'var(--accentLight)':'var(--card)'};
          color:${_RE.activeTab==='manual'?'var(--accent)':'var(--text3)'};
          border-bottom:2px solid ${_RE.activeTab==='manual'?'var(--accent)':'transparent'};
          transition:all 0.15s;font-family:inherit;">
          ✏️ Score-Based
        </button>
        <button data-onclick="_reSetTab('mock')" id="re-tab-mock"
          style="flex:1;padding:12px 8px;border:none;font-size:13px;font-weight:700;cursor:pointer;
          background:${_RE.activeTab==='mock'?'var(--accentLight)':'var(--card)'};
          color:${_RE.activeTab==='mock'?'var(--accent)':'var(--text3)'};
          border-bottom:2px solid ${_RE.activeTab==='mock'?'var(--accent)':'transparent'};
          transition:all 0.15s;font-family:inherit;">
          📝 Mock History
        </button>
      </div>

      <!-- Panel content -->
      <div id="re-panel" style="padding:16px;">
        ${_RE.activeTab === 'practice' ? _reRenderPracticePanel(estimate, isNEET) :
          _RE.activeTab === 'manual' ? _reRenderManualPanel() :
          _reRenderMockPanel(mockHist)}
      </div>
    </div>
  `;
}

function _reSetTab(tab) {
  _RE.activeTab = tab;
  renderRankEstimator();
}

function _reRenderPracticePanel(estimate, isNEET) {
  if (!estimate) {
    return `
      <div style="text-align:center;padding:20px 0;">
        <div style="font-size:36px;margin-bottom:12px;">📚</div>
        <div style="font-size:15px;font-weight:700;color:var(--text);margin-bottom:6px;">Keep Practising!</div>
        <div style="font-size:13px;color:var(--text3);line-height:1.6;max-width:280px;margin:0 auto;">
          Answer at least <strong>5 questions per subject</strong> to unlock your estimated AIR.
        </div>
        <button data-onclick="openDiffModal()" style="margin-top:16px;padding:10px 24px;
          background:var(--accentGrad);border:none;border-radius:10px;
          color:#fff;font-size:13px;font-weight:700;cursor:pointer;">
          Start Practising →
        </button>
      </div>`;
  }

  const history = LS.get('jf_rank_history', []);
  const prevSnap = history.length >= 2 ? history[history.length - 2] : null;
  let trendHTML = '';
  if (prevSnap) {
    const delta = estimate.estimatedAIR - prevSnap.estimatedAIR;
    if (Math.abs(delta) > 200) {
      trendHTML = delta < 0
        ? `<span style="color:var(--success);font-size:12px;font-weight:700;">↑ +${Math.abs(delta).toLocaleString('en-IN')} ranks improved</span>`
        : `<span style="color:var(--danger);font-size:12px;font-weight:700;">↓ −${Math.abs(delta).toLocaleString('en-IN')} ranks dropped</span>`;
    }
  }

  const pctColor = estimate.percentile >= 95 ? 'var(--success)' : estimate.percentile >= 80 ? 'var(--accent)' : estimate.percentile >= 60 ? 'var(--warn)' : 'var(--danger)';
  const pctBarW = Math.min(100, estimate.percentile);

  // College prediction
  const college = _rePredictCollege(estimate.estimatedAIR, isNEET);

  return `
    <!-- Main AIR display -->
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">
      <div>
        <div style="font-size:10px;font-weight:800;color:var(--text3);letter-spacing:1px;text-transform:uppercase;margin-bottom:4px;">ESTIMATED AIR</div>
        <div style="font-size:36px;font-weight:900;color:var(--text);letter-spacing:-1.5px;line-height:1;">
          ${estimate.estimatedAIR.toLocaleString('en-IN')}
        </div>
        ${trendHTML ? `<div style="margin-top:4px;">${trendHTML}</div>` : ''}
      </div>
      <div style="text-align:center;">
        <div style="width:72px;height:72px;border-radius:50%;
          background:conic-gradient(${pctColor} ${pctBarW * 3.6}deg, var(--border2) 0deg);
          display:flex;align-items:center;justify-content:center;position:relative;">
          <div style="width:54px;height:54px;border-radius:50%;background:var(--card);
            display:flex;flex-direction:column;align-items:center;justify-content:center;">
            <div style="font-size:15px;font-weight:900;color:${pctColor};line-height:1;">${estimate.percentile}%</div>
            <div style="font-size:9px;color:var(--text3);font-weight:600;">ile</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Confidence badge -->
    ${estimate.confidence ? `
    <div style="display:inline-flex;align-items:center;gap:6px;margin-bottom:12px;
      padding:4px 12px;border-radius:20px;
      background:${estimate.confidence.color}18;border:1px solid ${estimate.confidence.color}35;">
      <span style="width:7px;height:7px;border-radius:50%;background:${estimate.confidence.color};flex-shrink:0;"></span>
      <span style="font-size:11px;font-weight:700;color:${estimate.confidence.color};">${estimate.confidence.label}</span>
      <span style="font-size:11px;color:var(--text3);">— ${estimate.confidence.reason}</span>
    </div>` : ''}

    <!-- Estimated score -->
    <div style="background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:10px 14px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;">
      <div style="font-size:12px;color:var(--text3);font-weight:600;">Predicted Score</div>
      <div style="font-size:16px;font-weight:800;color:var(--accent);">${estimate.score} / ${estimate.totalMarks}</div>
    </div>

    <!-- Subject breakdown -->
    <div style="border-top:1px solid var(--border);padding-top:12px;margin-bottom:12px;">
      <div style="font-size:11px;font-weight:800;color:var(--text3);letter-spacing:0.8px;text-transform:uppercase;margin-bottom:8px;">Subject Accuracy</div>
      ${estimate.subjectBreakdown.map(sb => {
        const col = sb.accuracy >= 70 ? 'var(--success)' : sb.accuracy >= 45 ? 'var(--warn)' : 'var(--danger)';
        return `<div style="margin-bottom:8px;">
          <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
            <span style="font-size:12px;color:var(--text2);text-transform:capitalize;font-weight:600;">${sb.subject}</span>
            <span style="font-size:12px;font-weight:700;color:${col};">${sb.total > 0 ? sb.accuracy + '%' : '—'}</span>
          </div>
          <div style="background:var(--border);border-radius:4px;height:5px;overflow:hidden;">
            <div style="height:100%;width:${sb.accuracy}%;background:${col};border-radius:4px;transition:width 0.6s ease;"></div>
          </div>
          <div style="font-size:10px;color:var(--text3);margin-top:2px;">${sb.total} questions attempted</div>
        </div>`;
      }).join('')}
    </div>

    <!-- College prediction -->
    ${college ? `
    <div style="background:linear-gradient(135deg,var(--accentLight),rgba(107,33,232,0.05));
      border:1px solid var(--accentMid);border-radius:10px;padding:12px 14px;margin-bottom:4px;">
      <div style="font-size:11px;font-weight:800;color:var(--accent);letter-spacing:0.5px;text-transform:uppercase;margin-bottom:6px;">🏛️ College Prediction</div>
      ${college.map(c => `<div style="font-size:12px;color:var(--text2);margin-bottom:3px;">✦ ${c}</div>`).join('')}
    </div>` : ''}
  `;
}

function _reRenderManualPanel() {
  const examKey = _RE.manualExam || 'JEE_MAIN';
  const isNEET = examKey === 'NEET';
  const isAdv = examKey === 'JEE_ADV';
  const scores = _RE.manualScores;

  // Calculate if values entered
  let result = null;
  if (isNEET) {
    const p = parseFloat(scores.physics) || 0;
    const c = parseFloat(scores.chemistry) || 0;
    const b = parseFloat(scores.biology) || 0;
    const total = p + c + b;
    if (total > 0) result = _reCalcManual(total, 720, 'NEET');
  } else if (isAdv) {
    const p = parseFloat(scores.physics) || 0;
    const c = parseFloat(scores.chemistry) || 0;
    const m = parseFloat(scores.maths) || 0;
    const total = p + c + m;
    if (total > 0) result = _reCalcManual(total, 360, 'JEE_ADV');
  } else {
    const p = parseFloat(scores.physics) || 0;
    const c = parseFloat(scores.chemistry) || 0;
    const m = parseFloat(scores.maths) || 0;
    const total = p + c + m;
    if (total > 0) result = _reCalcManual(total, 300, 'JEE_MAIN');
  }

  const subjects = isNEET
    ? [{key:'physics',label:'Physics',max:180},{key:'chemistry',label:'Chemistry',max:180},{key:'biology',label:'Biology',max:360}]
    : isAdv
    ? [{key:'physics',label:'Physics',max:120},{key:'chemistry',label:'Chemistry',max:120},{key:'maths',label:'Mathematics',max:120}]
    : [{key:'physics',label:'Physics',max:100},{key:'chemistry',label:'Chemistry',max:100},{key:'maths',label:'Mathematics',max:100}];

  const resultHTML = result ? `
    <div style="background:linear-gradient(135deg,var(--accent),var(--accent2));
      border-radius:14px;padding:18px;margin-top:16px;text-align:center;">
      <div style="font-size:11px;font-weight:700;color:rgba(255,255,255,0.75);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;">Your Estimated AIR</div>
      <div style="font-size:42px;font-weight:900;color:#fff;letter-spacing:-2px;line-height:1;">${result.air.toLocaleString('en-IN')}</div>
      <div style="font-size:14px;color:rgba(255,255,255,0.85);margin-top:6px;">Percentile: <strong>${result.percentile}%</strong></div>
      <div style="font-size:13px;color:rgba(255,255,255,0.7);margin-top:3px;">Score: ${result.score} / ${result.maxMarks}</div>
    </div>
    ${result.college && result.college.length ? `
    <div style="background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:12px;margin-top:10px;">
      <div style="font-size:11px;font-weight:800;color:var(--text3);letter-spacing:0.5px;text-transform:uppercase;margin-bottom:6px;">🏛️ Likely Colleges</div>
      ${result.college.map(c => `<div style="font-size:12px;color:var(--text2);margin-bottom:3px;padding:3px 0;border-bottom:1px solid var(--border);">✦ ${c}</div>`).join('')}
    </div>` : ''}
  ` : '';

  return `
    <!-- Exam selector -->
    <div style="font-size:11px;font-weight:800;color:var(--text3);letter-spacing:0.8px;text-transform:uppercase;margin-bottom:10px;">Select Exam</div>
    <div style="display:flex;gap:8px;margin-bottom:16px;">
      ${['JEE_MAIN','JEE_ADV','NEET'].map(ex => `
        <button data-onclick="_reSetManualExam('${ex}')"
          style="flex:1;padding:9px 4px;border-radius:10px;font-size:12px;font-weight:700;cursor:pointer;
          border:1.5px solid ${_RE.manualExam===ex?'var(--accent)':'var(--border)'};
          background:${_RE.manualExam===ex?'var(--accentLight)':'var(--card)'};
          color:${_RE.manualExam===ex?'var(--accent)':'var(--text3)'};font-family:inherit;transition:all 0.15s;">
          ${ex === 'JEE_MAIN' ? '📘 JEE Main' : ex === 'JEE_ADV' ? '🏆 JEE Adv' : '🩺 NEET'}
        </button>`).join('')}
    </div>

    <!-- Score inputs -->
    <div style="font-size:11px;font-weight:800;color:var(--text3);letter-spacing:0.8px;text-transform:uppercase;margin-bottom:10px;">Enter Your Scores</div>
    <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:4px;">
      ${subjects.map(s => `
        <div style="display:flex;align-items:center;gap:10px;">
          <div style="width:90px;font-size:13px;font-weight:600;color:var(--text2);">${s.label}</div>
          <div style="flex:1;position:relative;">
            <input type="number" min="0" max="${s.max}" value="${scores[s.key]}"
              data-oninput="_reUpdateScore('${s.key}', this.value)"
              placeholder="0 – ${s.max}"
              style="width:100%;padding:10px 12px;border:1.5px solid var(--inputBdr);border-radius:10px;
                font-size:14px;font-weight:700;background:var(--inputBg);color:var(--text);
                font-family:'Outfit',sans-serif;box-sizing:border-box;"/>
          </div>
          <div style="font-size:11px;color:var(--text3);min-width:36px;text-align:right;">/${s.max}</div>
        </div>`).join('')}
    </div>
    ${resultHTML}
  `;
}

function _reRenderMockPanel(mockHist) {
  if (!mockHist || mockHist.length === 0) {
    return `
      <div style="text-align:center;padding:20px 0;">
        <div style="font-size:36px;margin-bottom:12px;">📝</div>
        <div style="font-size:15px;font-weight:700;color:var(--text);margin-bottom:6px;">No Mock Tests Yet</div>
        <div style="font-size:13px;color:var(--text3);margin-bottom:16px;line-height:1.5;">Take a full mock test to see your rank history here.</div>
        <button data-onclick="openMockSetup()" style="padding:10px 24px;background:var(--accentGrad);border:none;border-radius:10px;color:#fff;font-size:13px;font-weight:700;cursor:pointer;">
          Take Mock Test →
        </button>
      </div>`;
  }

  return `
    <div style="font-size:11px;font-weight:800;color:var(--text3);letter-spacing:0.8px;text-transform:uppercase;margin-bottom:12px;">Recent Mock Results</div>
    ${mockHist.map((h, i) => {
      const pctColor = h.percentile >= 95 ? 'var(--success)' : h.percentile >= 80 ? 'var(--accent)' : h.percentile >= 60 ? 'var(--warn)' : 'var(--danger)';
      const airStr = h.estimatedAIR ? h.estimatedAIR.toLocaleString('en-IN') : '—';
      return `
        <div style="background:var(--bg2);border:1px solid var(--border);border-radius:12px;
          padding:14px;margin-bottom:10px;${i===0?'border-color:var(--accent);background:var(--accentLight);':''}">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;">
            <div>
              <div style="font-size:12px;font-weight:800;color:var(--text);">${h.examLabel || 'Mock Test'}</div>
              <div style="font-size:11px;color:var(--text3);margin-top:2px;">${h.date || ''}</div>
            </div>
            ${i===0?`<span style="background:var(--accent);color:#fff;font-size:10px;font-weight:700;padding:2px 8px;border-radius:6px;">Latest</span>`:''}
          </div>
          <div style="display:flex;gap:10px;">
            <div style="flex:1;background:var(--card);border-radius:8px;padding:10px;text-align:center;">
              <div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:3px;">AIR</div>
              <div style="font-size:18px;font-weight:900;color:var(--text);">${airStr}</div>
            </div>
            <div style="flex:1;background:var(--card);border-radius:8px;padding:10px;text-align:center;">
              <div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:3px;">Percentile</div>
              <div style="font-size:18px;font-weight:900;color:${pctColor};">${h.percentile || '—'}%</div>
            </div>
            <div style="flex:1;background:var(--card);border-radius:8px;padding:10px;text-align:center;">
              <div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:3px;">Score</div>
              <div style="font-size:18px;font-weight:900;color:var(--text);">${h.score || '—'}</div>
            </div>
          </div>
          ${h.correct !== undefined ? `
          <div style="display:flex;gap:8px;margin-top:8px;font-size:11px;font-weight:700;">
            <span style="color:var(--success);">✓ ${h.correct} correct</span>
            <span style="color:var(--danger);">✗ ${h.incorrect || 0} wrong</span>
            <span style="color:var(--text3);">— ${h.unattempted || 0} skipped</span>
          </div>` : ''}
        </div>`;
    }).join('')}
  `;
}

function _reSetManualExam(exam) {
  _RE.manualExam = exam;
  _RE.manualScores = { physics: '', chemistry: '', maths: '', biology: '' };
  renderRankEstimator();
}

function _reUpdateScore(key, val) {
  _RE.manualScores[key] = val;
  // Live update result only (re-render just the result block)
  const examKey = _RE.manualExam || 'JEE_MAIN';
  const isNEET = examKey === 'NEET';
  const isAdv = examKey === 'JEE_ADV';
  const scores = _RE.manualScores;
  let total = 0, maxMarks = 300;
  if (isNEET) { total = (parseFloat(scores.physics)||0)+(parseFloat(scores.chemistry)||0)+(parseFloat(scores.biology)||0); maxMarks = 720; }
  else if (isAdv) { total = (parseFloat(scores.physics)||0)+(parseFloat(scores.chemistry)||0)+(parseFloat(scores.maths)||0); maxMarks = 360; }
  else { total = (parseFloat(scores.physics)||0)+(parseFloat(scores.chemistry)||0)+(parseFloat(scores.maths)||0); maxMarks = 300; }

  const existingResult = document.getElementById('re-manual-result');
  if (total <= 0) { if (existingResult) existingResult.innerHTML = ''; return; }

  const result = _reCalcManual(total, maxMarks, examKey);
  if (!result) return;

  const panel = document.getElementById('re-panel');
  // Inject/update result div
  let rd = document.getElementById('re-manual-result');
  if (!rd) {
    rd = document.createElement('div');
    rd.id = 're-manual-result';
    panel.appendChild(rd);
  }
  rd.innerHTML = `
    <div style="background:linear-gradient(135deg,var(--accent),var(--accent2));
      border-radius:14px;padding:18px;margin-top:16px;text-align:center;">
      <div style="font-size:11px;font-weight:700;color:rgba(255,255,255,0.75);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;">Your Estimated AIR</div>
      <div style="font-size:42px;font-weight:900;color:#fff;letter-spacing:-2px;line-height:1;">${result.air.toLocaleString('en-IN')}</div>
      <div style="font-size:14px;color:rgba(255,255,255,0.85);margin-top:6px;">Percentile: <strong>${result.percentile}%</strong></div>
      <div style="font-size:13px;color:rgba(255,255,255,0.7);margin-top:3px;">Score: ${result.score} / ${result.maxMarks}</div>
    </div>
    ${result.college && result.college.length ? `
    <div style="background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:12px;margin-top:10px;">
      <div style="font-size:11px;font-weight:800;color:var(--text3);letter-spacing:0.5px;text-transform:uppercase;margin-bottom:6px;">🏛️ Likely Colleges</div>
      ${result.college.map(c => `<div style="font-size:12px;color:var(--text2);margin-bottom:3px;padding:3px 0;border-bottom:1px solid var(--border);">✦ ${c}</div>`).join('')}
    </div>` : ''}
  `;
}

function _reCalcManual(score, maxMarks, examKey) {
  try {
    const isNEET = examKey === 'NEET';
    const isAdv = examKey === 'JEE_ADV';
    score = Math.min(score, maxMarks);
    let percentile, air, totalC;
    if (isNEET) {
      const curve = NEET_PERCENTILE_CURVE;
      percentile = interpolatePercentile(score, curve);
      totalC = 2200000;
    } else if (isAdv) {
      // JEE Advanced: rough curve
      const advCurve = [
        {score:0,pct:0},{score:30,pct:30},{score:60,pct:55},{score:90,pct:72},
        {score:120,pct:83},{score:150,pct:90},{score:180,pct:95},{score:210,pct:97.5},
        {score:240,pct:99},{score:270,pct:99.5},{score:300,pct:99.8},{score:360,pct:100}
      ];
      percentile = interpolatePercentile(score, advCurve);
      totalC = 180000;
    } else {
      const curve = JEE_MAIN_PERCENTILE_CURVE;
      percentile = interpolatePercentile(score, curve);
      totalC = 1200000;
    }
    air = Math.max(1, Math.round(totalC * (1 - percentile / 100)));
    const college = _rePredictCollegeManual(air, isNEET, isAdv);
    return { air, percentile: Math.round(percentile * 10) / 10, score, maxMarks, college };
  } catch(e) { return null; }
}

/* v7.7 College list (Max). Broad tiers only, from recent official closing-rank trends for the General category.
   JEE Main ranks lead to NITs, IIITs and GFTIs (JoSAA); IITs admit through JEE Advanced. Not a guarantee. */
function _reCollegeLocked() {
  // v7.9: the college list comes with the Parent add-on (legacy Max keeps it)
  const _cl = (JF_PLAN_CONFIG && JF_PLAN_CONFIG.features.college_list) || 'parent';
  return can('college_list') ? null : ['🔒 College list · ' + (jfIsAddon(_cl) ? 'Part of the ' + jfPlanName(_cl) : 'Included in ' + jfPlanName(_cl))];
}
function _rePredictCollege(air, isNEET) {
  const lock = _reCollegeLocked(); if (lock) return lock;
  const n = (x) => x.toLocaleString('en-IN');
  let list;
  if (isNEET) {
    if (air <= 50) list = ['AIIMS New Delhi and other top AIIMS — MBBS (All India Quota)'];
    else if (air <= 2000) list = ['AIIMS institutes and top central / government medical colleges — MBBS'];
    else if (air <= 25000) list = ['Government medical colleges — MBBS through the All India Quota'];
    else if (air <= 100000) list = ['Government MBBS through your state quota (varies a lot by state)', 'Government BDS and deemed-university MBBS'];
    else list = ['Private and deemed MBBS, BDS and AYUSH courses (fees vary)'];
    list.push('Guide only · General category trends · check official cutoffs on mcc.nic.in and your state portal');
  } else {
    if (air <= 2000) list = ['Top NITs — CSE / ECE', 'Top IIITs in JoSAA — CSE'];
    else if (air <= 10000) list = ['Top NITs — most branches', 'Other NITs and IIITs — CSE / ECE'];
    else if (air <= 25000) list = ['NITs — core branches (home-state quota helps)', 'IIITs — CSE / ECE'];
    else if (air <= 50000) list = ['Newer NITs and IIITs — core branches', 'GFTIs (government-funded institutes)'];
    else if (air <= 100000) list = ['GFTIs and home-state NIT seats', 'State government engineering colleges'];
    else list = ['State and private engineering colleges (state counselling)'];
    list.push('IITs need a JEE Advanced rank · JEE Main rank ' + n(Math.round(air)) + ' · General category trends · check josaa.nic.in');
  }
  return list;
}

function _rePredictCollegeManual(air, isNEET, isAdv) {
  if (isAdv) {
    const lock = _reCollegeLocked(); if (lock) return lock;
    let list;
    if (air <= 100) list = ['IIT Bombay / Delhi / Madras — CSE'];
    else if (air <= 500) list = ['Top IITs — CSE / EE'];
    else if (air <= 2000) list = ['Older IITs — most branches', 'Newer IITs — CSE'];
    else if (air <= 6000) list = ['Newer IITs — CSE / ECE', 'Older IITs — core branches'];
    else if (air <= 12000) list = ['Newer IITs — core branches'];
    else list = ['IIT seats are unlikely at this rank — use your JEE Main rank for NITs and IIITs'];
    list.push('Guide only · JEE Advanced rank · General category trends · check josaa.nic.in');
    return list;
  }
  return _rePredictCollege(air, isNEET);
}

// ═══════════════════════════════════════════════════════════════
// PART 2C — FORMULA FLASHCARDS
// ═══════════════════════════════════════════════════════════════

let _fcDeck = [];
let _fcGotItCount = 0;
let _fcTotalCards = 0;
let _fcCurrentIndex = 0;
let _fcSubject = '';
let _fcChapter = '';

function openFlashcards(subject, chapter) {
  'use strict';
  if (!subject || !NOTES[subject]) {
    showToast('Select a subject first', 'warn');
    return;
  }

  _fcSubject = subject;
  _fcChapter = chapter || null;
  _fcGotItCount = 0;

  let noteTopics = NOTES[subject] || [];
  if (chapter) {
    noteTopics = noteTopics.filter(n => n && n.t === chapter);
  }

  const cards = [];
  noteTopics.forEach(topic => {
    if (!topic || !topic.formulas) return;
    const chapterName = topic.t || 'Formula';
    let sectionName = null;
    topic.formulas.forEach(f => {
      if (f && f.section) { sectionName = f.section; return; }
      if (!f || !f.f) return;
      cards.push({
        section: sectionName,
        chapter: chapterName,
        formula: f.f,
        isKey: f.key === true,
        context: null
      });
    });
  });

  if (!cards.length) {
    showToast('No formula cards available for this subject', 'warn');
    return;
  }

  _fcDeck = fisherShuffle ? fisherShuffle([...cards]) : cards.sort(() => Math.random() - 0.5);
  _fcTotalCards = _fcDeck.length;
  _fcCurrentIndex = 0;

  const fcScreen = document.getElementById('fc-screen');
  if (fcScreen) fcScreen.classList.add('active');

  const sub = document.getElementById('fc-subtitle');
  if (sub) sub.textContent = (SYLLABUS[subject] ? SYLLABUS[subject].icon + ' ' + SYLLABUS[subject].name : subject) + (chapter ? ' · ' + chapter : '');

  _fcRenderCard();
}

function closeFlashcards() {
  'use strict';
  const fcScreen = document.getElementById('fc-screen');
  if (fcScreen) fcScreen.classList.remove('active');
}

function _fcRenderCard() {
  'use strict';
  if (!_fcDeck.length) {
    _fcShowComplete();
    return;
  }

  const card = _fcDeck[_fcCurrentIndex];
  const remaining = _fcDeck.length - _fcCurrentIndex;
  const progress = _fcTotalCards > 0 ? Math.round((_fcGotItCount / _fcTotalCards) * 100) : 0;

  const counter = document.getElementById('fc-counter');
  if (counter) counter.textContent = `${_fcCurrentIndex + 1} / ${_fcDeck.length}`;

  const masteredEl = document.getElementById('fc-mastered-count');
  if (masteredEl) masteredEl.textContent = `✓ ${_fcGotItCount} mastered · ${remaining} remaining`;

  const progBar = document.getElementById('fc-prog-bar');
  if (progBar) progBar.style.width = progress + '%';

  const display = document.getElementById('fc-card-display');
  if (display && typeof jfFcRender === 'function') { jfFcRender(card); return; }
  if (display) {
    display.innerHTML = `
      <div style="font-size:10px;font-weight:800;color:var(--text3);letter-spacing:1.5px;
        text-transform:uppercase;margin-bottom:10px;">${card.chapter}</div>
      ${card.isKey ? `<div style="font-size:11px;font-weight:700;color:var(--accent);
        margin-bottom:8px;letter-spacing:0.5px;">⭐ KEY FORMULA</div>` : ''}
      <div class="fc-formula">${card.formula}</div>
      <div class="fc-context">${card.context || 'Tap "Got it" if you can recall this, or "Review Again" to see it later.'}</div>
    `;
    display.style.borderColor = card.isKey ? 'var(--accent)' : 'var(--border)';
  }
}

function fcGotIt() {
  'use strict';
  _fcGotItCount++;
  _fcCurrentIndex++;
  if (_fcCurrentIndex >= _fcDeck.length) {
    _fcShowComplete();
  } else {
    _fcRenderCard();
  }
}

function fcSkip() {
  'use strict';
  if (_fcCurrentIndex < _fcDeck.length) {
    const skipped = _fcDeck.splice(_fcCurrentIndex, 1)[0];
    _fcDeck.push(skipped);
    _fcRenderCard();
  }
}

function _fcShowComplete() {
  'use strict';
  const display = document.getElementById('fc-card-display');
  if (!display) return;
  display.className = 'fc-card'; display.onclick = null; display.ontouchend = null; display.onkeydown = null; display.removeAttribute('data-onclick'); display.removeAttribute('data-onkeydown');

  const pct = _fcTotalCards > 0 ? Math.round((_fcGotItCount / _fcTotalCards) * 100) : 0;
  const emoji = pct >= 90 ? '🏆' : pct >= 70 ? '🎯' : pct >= 50 ? '📈' : '💪';

  display.innerHTML = `
    <div style="font-size:48px;margin-bottom:12px;">${emoji}</div>
    <div style="font-size:20px;font-weight:900;color:var(--text);margin-bottom:8px;">
      Session Complete!
    </div>
    <div style="font-size:14px;color:var(--text2);margin-bottom:20px;line-height:1.6;">
      You mastered <strong style="color:var(--success);">${_fcGotItCount}</strong> of 
      <strong>${_fcTotalCards}</strong> formulas (${pct}%)
    </div>
    <button data-onclick="openFlashcards('${_fcSubject}', ${_fcChapter ? `'${_fcChapter}'` : 'null'})"
      style="padding:12px 24px;background:var(--accentGrad);border:none;border-radius:12px;
        color:#fff;font-size:14px;font-weight:700;cursor:pointer;margin-bottom:8px;width:100%;">
      🔄 Start Over
    </button>
    <button data-onclick="closeFlashcards()"
      style="padding:12px 24px;background:var(--card);border:1.5px solid var(--border);
        border-radius:12px;color:var(--text2);font-size:14px;font-weight:700;cursor:pointer;width:100%;">
      ← Back to Notes
    </button>
  `;
  display.style.borderColor = 'var(--border)';

  const counter = document.getElementById('fc-counter');
  if (counter) counter.textContent = '';
  const masteredEl = document.getElementById('fc-mastered-count');
  if (masteredEl) masteredEl.textContent = '';
  const progBar = document.getElementById('fc-prog-bar');
  if (progBar) progBar.style.width = '100%';
}



// ═══════════════════════════════════════════════════════════════
// PART 3A — 30-MIN EXAM BOOSTER
// ═══════════════════════════════════════════════════════════════
let _booster = {
  subject: null, chapter: null, duration: 30, phase: 0,
  phaseStartTime: 0, conceptIdx: 0, quizPool: [],
  quizIdx: 0, quizCorrect: 0, quizTotal: 0,
  wrongQuestions: [], readyPct: 0, timer: null
};
const BOOSTER_PHASES = [
  { label: '⚡ Concepts',  pct: 0,  endPct: 25  },
  { label: '📋 Questions', pct: 25, endPct: 65  },
  { label: '🧠 Quiz',      pct: 65, endPct: 90  },
  { label: '🎯 Report',    pct: 90, endPct: 100 }
];

function openBoosterSetup() {
  'use strict';
  if (!jfRequire('exam_booster')) return;
  const subjs = subjectsForExam(profile && profile.exam === 'NEET' ? 'NEET' : 'JEE');
  const screen = document.getElementById('booster-screen');
  if (!screen) return;
  screen.classList.add('active');
  document.getElementById('booster-subtitle').textContent = 'Setup';
  document.getElementById('booster-phase-label').textContent = 'Setup';
  document.getElementById('booster-content').innerHTML = `
    <div style="margin-bottom:20px;">
      <div style="font-size:11px;font-weight:700;color:var(--text3);
        letter-spacing:1px;text-transform:uppercase;margin-bottom:10px;">1. Select Subject</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        ${subjs.map(s => `
          <button id="bs-subj-${s}" data-onclick="selectBoosterSubject('${s}')"
            style="padding:10px 18px;border-radius:12px;font-size:14px;font-weight:700;
            border:1.5px solid var(--border);background:var(--card);
            color:var(--text2);cursor:pointer;transition:all 0.18s;">
            ${SYLLABUS[s] ? SYLLABUS[s].icon : ''} ${s.charAt(0).toUpperCase()+s.slice(1)}
          </button>
        `).join('')}
      </div>
    </div>
    <div id="bs-chapter-section" style="margin-bottom:20px;display:none;">
      <div style="font-size:11px;font-weight:700;color:var(--text3);
        letter-spacing:1px;text-transform:uppercase;margin-bottom:10px;">2. Select Chapter</div>
      <div id="bs-chapter-list"></div>
    </div>
    <div style="margin-bottom:20px;">
      <div style="font-size:11px;font-weight:700;color:var(--text3);
        letter-spacing:1px;text-transform:uppercase;margin-bottom:10px;">3. Session Duration</div>
      <div style="display:flex;gap:10px;">
        ${[20,30,60].map(d => `
          <button id="bs-dur-${d}" data-onclick="selectBoosterDuration(${d})"
            style="flex:1;padding:12px;border-radius:12px;font-size:14px;font-weight:700;
            border:1.5px solid var(--border);background:var(--card);
            color:var(--text2);cursor:pointer;transition:all 0.18s;">
            ${d} min
          </button>
        `).join('')}
      </div>
    </div>
    <button data-onclick="startBooster()" id="bs-start-btn"
      style="width:100%;padding:15px;background:var(--accentGrad);border:none;
      border-radius:14px;color:#fff;font-size:15px;font-weight:800;
      cursor:pointer;opacity:0.4;" disabled>
      Start Booster →
    </button>
  `;
  selectBoosterDuration(30);
}

function selectBoosterSubject(subj) {
  'use strict';
  _booster.subject = subj; _booster.chapter = null;
  const subjs = subjectsForExam(profile && profile.exam === 'NEET' ? 'NEET' : 'JEE');
  subjs.forEach(s => {
    const btn = document.getElementById('bs-subj-'+s);
    if (!btn) return;
    const active = s === subj;
    btn.style.background = active ? 'var(--accentLight)' : 'var(--card)';
    btn.style.borderColor = active ? 'var(--accent)' : 'var(--border)';
    btn.style.color = active ? 'var(--accent)' : 'var(--text2)';
  });
  const chapSection = document.getElementById('bs-chapter-section');
  const chapList = document.getElementById('bs-chapter-list');
  if (!chapSection || !chapList) return;
  chapSection.style.display = 'block';
  const chapters = SYLLABUS[subj] ? SYLLABUS[subj].chapters : [];
  chapList.innerHTML = `
    <button id="bs-ch-all" data-onclick="selectBoosterChapter(null,'${subj}')"
      style="display:block;width:100%;text-align:left;padding:11px 14px;margin-bottom:8px;
      border-radius:10px;font-size:13px;font-weight:700;border:1.5px solid var(--accent);
      background:var(--accentLight);color:var(--accent);cursor:pointer;">
      🔄 Full Revision (All Chapters)
    </button>
    <select id="bs-ch-sel" data-onchange="selectBoosterChapter(this.value,'${subj}')"
      style="width:100%;padding:12px;border-radius:10px;font-size:14px;
      border:1.5px solid var(--border);background:var(--inputBg);color:var(--text);">
      <option value="">— Or select a specific chapter —</option>
      ${chapters.map(ch => `<option value="${ch}">${ch}</option>`).join('')}
    </select>
  `;
  _updateBoosterStartBtn();
}

function selectBoosterChapter(ch, subj) {
  'use strict';
  _booster.chapter = ch || null;
  _booster.subject = subj || _booster.subject;
  _updateBoosterStartBtn();
}

function selectBoosterDuration(d) {
  'use strict';
  _booster.duration = d;
  [20,30,60].forEach(dur => {
    const btn = document.getElementById('bs-dur-'+dur);
    if (!btn) return;
    btn.style.background = dur===d ? 'var(--accentLight)' : 'var(--card)';
    btn.style.borderColor = dur===d ? 'var(--accent)' : 'var(--border)';
    btn.style.color = dur===d ? 'var(--accent)' : 'var(--text2)';
  });
  _updateBoosterStartBtn();
}

function _updateBoosterStartBtn() {
  const btn = document.getElementById('bs-start-btn');
  if (!btn) return;
  const ready = !!_booster.subject;
  btn.disabled = !ready; btn.style.opacity = ready ? '1' : '0.4';
}

function startBooster() {
  'use strict';
  if (!_booster.subject) { showToast('Select a subject first', 'warn'); return; }
  _booster.phase = 0; _booster.readyPct = 0; _booster.wrongQuestions = [];
  _booster.conceptIdx = 0; _booster.quizCorrect = 0; _booster.quizTotal = 0;
  LS.set('jf_booster_draft', { subject: _booster.subject, chapter: _booster.chapter, duration: _booster.duration, startedAt: Date.now() });
  document.getElementById('booster-subtitle').textContent =
    `${_booster.subject.charAt(0).toUpperCase()+_booster.subject.slice(1)}${_booster.chapter ? ' · ' + _booster.chapter : ' · Full Revision'}`;
  _renderBoosterPhase(0);
}

function _renderBoosterPhase(phase) {
  'use strict';
  _booster.phase = phase;
  const ph = BOOSTER_PHASES[phase];
  if (!ph) { _renderBoosterComplete(); return; }
  for (let i = 0; i < 4; i++) {
    const seg = document.getElementById('bp-seg-'+i);
    if (!seg) continue;
    seg.className = 'booster-phase-seg' + (i<phase?' done':i===phase?' active':'');
  }
  const phLabel = document.getElementById('booster-phase-label');
  if (phLabel) phLabel.textContent = ph.label;
  if (phase===0) _renderBoosterConcepts();
  else if (phase===1) _renderBoosterQuestions();
  else if (phase===2) _renderBoosterQuiz();
  else if (phase===3) _renderBoosterReport();
}

function _renderBoosterConcepts() {
  'use strict';
  const subj = _booster.subject;
  const ch = _booster.chapter;
  const content = document.getElementById('booster-content');
  if (!content) return;
  let topics = [];
  try {
    const noteSubj = NOTES[subj] || [];
    noteSubj.forEach(note => {
      if (!ch || note.t === ch) {
        (note.formulas || []).forEach(f => {
          if (f && f.section) topics.push('📌 ' + f.section);
          else if (f && f.key && f.f) topics.push(f.f);
        });
      }
    });
    if (!topics.length) topics = ['Review all formulas in this chapter', 'Focus on NCERT-based concepts', 'Practice numerical problems', 'Understand derivations step-by-step', 'Solve at least 5 examples per concept'];
  } catch(e) {
    topics = ['Review key formulas', 'Practice NCERT examples', 'Solve previous year questions', 'Understand concepts deeply', 'Time management is key'];
  }
  topics = topics.slice(0, 8);
  content.innerHTML = `
    <div style="text-align:center;margin-bottom:20px;">
      <div style="font-size:11px;font-weight:700;color:var(--text3);
        letter-spacing:1px;text-transform:uppercase;margin-bottom:6px;">Phase 1 of 4</div>
      <div style="font-size:22px;font-weight:800;color:var(--text);margin-bottom:4px;">⚡ Concept Burst</div>
      <div style="font-size:13px;color:var(--text3);">High-yield points only — read carefully</div>
    </div>
    <div style="background:var(--card);border:1px solid var(--border);
      border-radius:var(--radius);padding:18px;margin-bottom:20px;">
      ${topics.map((t, i) => `
        <div class="booster-concept-item">
          <div class="booster-concept-bullet">${i+1}</div>
          <div style="font-size:13px;color:var(--text);line-height:1.6;flex:1;">${t}</div>
        </div>
      `).join('')}
    </div>
    <button data-onclick="_renderBoosterPhase(1)"
      style="width:100%;padding:15px;background:var(--accentGrad);border:none;
      border-radius:14px;color:#fff;font-size:15px;font-weight:800;cursor:pointer;">
      Got it — Next Phase →
    </button>
  `;
  _booster.readyPct = 25;
}

function _renderBoosterQuestions() {
  'use strict';
  const subj = _booster.subject;
  const ch = _booster.chapter;
  let pool = Q.filter(q => q.s===subj && (!ch||q.ch===ch) && ['hard','extreme'].includes(q.d));
  if (!pool.length) pool = Q.filter(q => q.s===subj && (!ch||q.ch===ch));
  pool = fisherShuffle(pool).slice(0, 6).map(shuffleQuestion);
  if (!pool.length) { _renderBoosterPhase(2); return; }
  _booster.phasePool = pool; _booster.phaseIdx = 0;
  _renderSingleKeyQuestion();
}

function _renderSingleKeyQuestion() {
  'use strict';
  const pool = _booster.phasePool || [];
  const idx = _booster.phaseIdx || 0;
  if (idx >= pool.length) { _renderBoosterPhase(2); return; }
  const q = pool[idx];
  const content = document.getElementById('booster-content');
  if (!content) return;
  content.innerHTML = `
    <div style="margin-bottom:14px;">
      <div style="font-size:11px;font-weight:700;color:var(--text3);
        letter-spacing:1px;text-transform:uppercase;margin-bottom:6px;">
        Phase 2 · Question ${idx+1} of ${pool.length}
      </div>
      <div style="font-size:22px;font-weight:800;color:var(--text);">📋 Key Questions</div>
    </div>
    <div style="background:var(--card);border:1.5px solid var(--border);
      border-radius:var(--radius);padding:20px;margin-bottom:14px;">
      <div style="font-size:10px;font-weight:700;color:var(--text3);
        text-transform:uppercase;letter-spacing:0.5px;margin-bottom:10px;">
        ${q.ch} · ${q.d}
      </div>
      <div style="font-size:15px;color:var(--text);line-height:1.6;margin-bottom:16px;">${q.q}</div>
      ${(q.o||[]).map((opt, i) => `
        <button data-onclick="_selectBoosterAnswer(${i},${q.a})"
          id="bq-opt-${i}"
          style="display:flex;gap:12px;width:100%;margin-bottom:8px;padding:12px 14px;
          border-radius:var(--radius2);border:1.5px solid var(--border);
          background:var(--card);text-align:left;cursor:pointer;font-family:inherit;transition:all 0.18s;">
          <span style="width:24px;height:24px;border-radius:50%;background:var(--card2);
            display:flex;align-items:center;justify-content:center;font-size:11px;
            font-weight:800;flex-shrink:0;">${['A','B','C','D'][i]}</span>
          <span style="font-size:14px;color:var(--text);line-height:1.4;">${opt}</span>
        </button>
      `).join('')}
    </div>
    <div id="bq-solution" style="display:none;background:var(--successBg);
      border:1px solid var(--successBdr);border-radius:var(--radius2);
      padding:14px;margin-bottom:14px;">
      <div style="font-size:12px;font-weight:700;color:var(--success);margin-bottom:6px;">📐 Solution</div>
      <div style="font-size:13px;color:var(--success);line-height:1.6;margin-bottom:8px;">${q.sol||''}</div>
      <div style="background:rgba(255,255,255,0.2);border-radius:8px;padding:8px 10px;">
        <span style="font-size:12px;font-weight:700;color:var(--success);">🔑 Key: </span>
        <span style="font-size:12px;color:var(--success);">${q.con||''}</span>
      </div>
    </div>
    <button id="bq-next-btn" data-onclick="_nextBoosterQuestion()" style="display:none;
      width:100%;padding:14px;background:var(--accentGrad);border:none;
      border-radius:12px;color:#fff;font-size:15px;font-weight:800;cursor:pointer;">
      ${idx < pool.length-1 ? 'Next Question →' : 'Go to Quiz →'}
    </button>
  `;
}

function _selectBoosterAnswer(chosen, correct) {
  'use strict';
  for (let i = 0; i < 4; i++) {
    const btn = document.getElementById('bq-opt-'+i);
    if (!btn) continue;
    btn.style.cursor = 'default'; btn.onclick = null; btn.removeAttribute('data-onclick');
    if (i===correct) { btn.style.background='var(--successBg)'; btn.style.borderColor='var(--success)'; }
    else if (i===chosen&&i!==correct) { btn.style.background='var(--dangerBg)'; btn.style.borderColor='var(--danger)'; }
    else { btn.style.background='var(--card2)'; }
  }
  const sol = document.getElementById('bq-solution');
  const next = document.getElementById('bq-next-btn');
  if (sol) sol.style.display = 'block';
  if (next) next.style.display = 'block';
}

function _nextBoosterQuestion() {
  'use strict';
  _booster.phaseIdx = (_booster.phaseIdx||0)+1;
  _renderSingleKeyQuestion();
}

function _renderBoosterQuiz() {
  'use strict';
  const subj = _booster.subject;
  const ch = _booster.chapter;
  let pool = Q.filter(q => q.s===subj && (!ch||q.ch===ch));
  pool = fisherShuffle(pool).slice(0, 8).map(shuffleQuestion);
  if (!pool.length) { _renderBoosterPhase(3); return; }
  _booster.quizPool = pool; _booster.quizIdx = 0;
  _booster.quizCorrect = 0; _booster.quizTotal = 0; _booster.wrongQuestions = [];
  _renderBoosterQuizQuestion();
}

function _renderBoosterQuizQuestion() {
  'use strict';
  const pool = _booster.quizPool || [];
  const idx = _booster.quizIdx || 0;
  if (idx >= pool.length) { _renderBoosterPhase(3); return; }
  const q = pool[idx];
  const content = document.getElementById('booster-content');
  if (!content) return;
  const timePerQ = 30;
  content.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <div>
        <div style="font-size:11px;font-weight:700;color:var(--text3);
          text-transform:uppercase;letter-spacing:0.5px;">Phase 3 · Q${idx+1}/${pool.length}</div>
        <div style="font-size:17px;font-weight:800;color:var(--text);">🧠 Speed Quiz</div>
      </div>
      <div class="booster-timer-ring">
        <span id="bq-timer" style="font-size:18px;font-weight:800;color:var(--accent);">${timePerQ}</span>
      </div>
    </div>
    <div style="background:var(--card);border:1.5px solid var(--border);
      border-radius:var(--radius);padding:18px;margin-bottom:14px;">
      <div style="font-size:15px;color:var(--text);line-height:1.6;margin-bottom:14px;">${q.q}</div>
      ${(q.o||[]).map((opt,i) => `
        <button data-onclick="_selectBoosterQuizAnswer(${i},${q.a},${JSON.stringify(q).replace(/"/g,'&quot;')})"
          id="bqz-opt-${i}"
          style="display:flex;gap:12px;width:100%;margin-bottom:8px;padding:12px 14px;
          border-radius:var(--radius2);border:1.5px solid var(--border);
          background:var(--card);text-align:left;cursor:pointer;font-family:inherit;transition:all 0.18s;">
          <span style="width:24px;height:24px;border-radius:50%;background:var(--card2);
            display:flex;align-items:center;justify-content:center;font-size:11px;
            font-weight:800;flex-shrink:0;">${['A','B','C','D'][i]}</span>
          <span style="font-size:14px;color:var(--text);">${opt}</span>
        </button>
      `).join('')}
    </div>
    <div id="bqz-result" style="display:none;"></div>
    <button id="bqz-next" data-onclick="_nextBoosterQuizQuestion()" style="display:none;
      width:100%;padding:14px;background:var(--accentGrad);border:none;
      border-radius:12px;color:#fff;font-size:15px;font-weight:800;cursor:pointer;">
      ${idx < pool.length-1 ? 'Next →' : 'See Report →'}
    </button>
  `;
  let t = timePerQ;
  if (_booster.timer) clearInterval(_booster.timer);
  _booster.timer = setInterval(() => {
    t--;
    const el = document.getElementById('bq-timer');
    if (el) { el.textContent = t; el.style.color = t<=5 ? 'var(--danger)' : 'var(--accent)'; }
    if (t <= 0) { clearInterval(_booster.timer); _selectBoosterQuizAnswer(-1, q.a, q); }
  }, 1000);
}

function _selectBoosterQuizAnswer(chosen, correct, q) {
  'use strict';
  if (_booster.timer) clearInterval(_booster.timer);
  _booster.quizTotal++;
  const isCorrect = chosen===correct;
  if (isCorrect) _booster.quizCorrect++;
  else if (q) _booster.wrongQuestions.push(q);
  for (let i = 0; i < 4; i++) {
    const btn = document.getElementById('bqz-opt-'+i);
    if (!btn) continue;
    btn.onclick = null; btn.removeAttribute('data-onclick');
    if (i===correct) { btn.style.background='var(--successBg)'; btn.style.borderColor='var(--success)'; }
    else if (i===chosen&&i!==correct) { btn.style.background='var(--dangerBg)'; btn.style.borderColor='var(--danger)'; }
    else { btn.style.background='var(--card2)'; }
  }
  const res = document.getElementById('bqz-result');
  if (res) {
    res.style.display = 'block';
    res.innerHTML = `<div style="padding:10px 14px;border-radius:8px;margin-bottom:10px;
      background:${isCorrect?'var(--successBg)':'var(--dangerBg)'};
      border:1px solid ${isCorrect?'var(--successBdr)':'var(--dangerBdr)'};
      font-size:14px;font-weight:700;color:${isCorrect?'var(--success)':'var(--danger)'};">
      ${chosen===-1?'⏰ Time Up!':isCorrect?'✅ Correct!':'❌ Incorrect'}
    </div>`;
  }
  const next = document.getElementById('bqz-next');
  if (next) next.style.display = 'block';
}

function _nextBoosterQuizQuestion() {
  'use strict';
  _booster.quizIdx = (_booster.quizIdx||0)+1;
  _renderBoosterQuizQuestion();
}

function _renderBoosterReport() {
  'use strict';
  if (_booster.timer) clearInterval(_booster.timer);
  const content = document.getElementById('booster-content');
  if (!content) return;
  const acc = _booster.quizTotal>0 ? Math.round(_booster.quizCorrect/_booster.quizTotal*100) : 0;
  const readyPct = Math.round(25+(acc*0.75));
  try {
    const hist = LS.get('jf_booster_hist', []);
    hist.push({ subject:_booster.subject, chapter:_booster.chapter, duration:_booster.duration, readyPct, quizAcc:acc, wrongCount:(_booster.wrongQuestions||[]).length, date:new Date().toDateString() });
    if (hist.length>30) hist.splice(0, hist.length-30);
    LS.set('jf_booster_hist', hist);
    LS.set('jf_booster_draft', null);
  } catch(e) {}
  content.innerHTML = `
    <div style="text-align:center;margin-bottom:24px;">
      <div style="font-size:11px;font-weight:700;color:var(--text3);
        text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;">Session Complete</div>
      <div class="booster-ready-pct">${readyPct}%</div>
      <div style="font-size:15px;font-weight:700;color:var(--text);margin-top:6px;">Exam Ready</div>
      <div style="font-size:13px;color:var(--text3);margin-top:4px;">
        for ${_booster.chapter||_booster.subject}
      </div>
    </div>
    <div style="background:var(--card);border:1px solid var(--border);
      border-radius:var(--radius);padding:16px;margin-bottom:16px;">
      <div style="display:flex;justify-content:space-around;text-align:center;">
        <div><div style="font-size:22px;font-weight:800;color:var(--success);">${_booster.quizCorrect}</div>
          <div style="font-size:11px;color:var(--text3);">Correct</div></div>
        <div style="width:1px;background:var(--border);"></div>
        <div><div style="font-size:22px;font-weight:800;color:var(--danger);">${(_booster.wrongQuestions||[]).length}</div>
          <div style="font-size:11px;color:var(--text3);">Wrong</div></div>
        <div style="width:1px;background:var(--border);"></div>
        <div><div style="font-size:22px;font-weight:800;color:var(--accent);">${acc}%</div>
          <div style="font-size:11px;color:var(--text3);">Quiz Acc</div></div>
      </div>
    </div>
    ${(_booster.wrongQuestions||[]).length>0 ? `
    <div style="background:var(--dangerBg);border:1px solid var(--dangerBdr);
      border-radius:var(--radius);padding:14px;margin-bottom:16px;">
      <div style="font-size:13px;font-weight:800;color:var(--danger);margin-bottom:8px;">
        📌 Revise Before Your Exam
      </div>
      ${_booster.wrongQuestions.slice(0,4).map(q => `
        <div style="font-size:12px;color:var(--danger);padding:6px 0;border-bottom:1px solid var(--dangerBdr);">
          · ${q.con||q.q.substring(0,60)+'…'}
        </div>
      `).join('')}
      <button data-onclick="_practiceBoosterWrongAnswers()"
        style="margin-top:12px;width:100%;padding:11px;border:1.5px solid var(--danger);
        border-radius:10px;background:transparent;color:var(--danger);
        font-size:13px;font-weight:700;cursor:pointer;">
        🔁 Retry Wrong Questions
      </button>
    </div>` : `
    <div style="background:var(--successBg);border:1px solid var(--successBdr);
      border-radius:var(--radius);padding:14px;margin-bottom:16px;text-align:center;">
      <div style="font-size:20px;margin-bottom:6px;">🎉</div>
      <div style="font-size:14px;font-weight:700;color:var(--success);">Perfect quiz! You're well prepared.</div>
    </div>`}
    <button data-onclick="closeBooster()"
      style="width:100%;padding:14px;background:var(--accentGrad);border:none;
      border-radius:12px;color:#fff;font-size:15px;font-weight:800;cursor:pointer;">
      Done →
    </button>
  `;
  for (let i = 0; i < 4; i++) {
    const seg = document.getElementById('bp-seg-'+i);
    if (seg) seg.className = 'booster-phase-seg done';
  }
}

function _renderBoosterComplete() { _renderBoosterReport(); }

function _practiceBoosterWrongAnswers() {
  'use strict';
  const wrong = _booster.wrongQuestions||[];
  if (!wrong.length) return;
  closeBooster();
  quizPool = wrong.map(shuffleQuestion);
  qIdx=0; currentDiff='revision';
  quizQ=quizPool[0]; chosen=null; showSol=false;
  sesStats={correct:0,total:0};
  switchTabSilent('practice');
  renderQuiz();
  startTimer(TIMER_TABLE[quizQ.d||'medium']);
}

function closeBooster() {
  'use strict';
  if (_booster.timer) clearInterval(_booster.timer);
  const screen = document.getElementById('booster-screen');
  if (screen) screen.classList.remove('active');
}

// ═══════════════════════════════════════════════════════════════
// PART 3B — AI DOUBT SOLVER
// ═══════════════════════════════════════════════════════════════
let _doubtHistory = [];
const DOUBT_SYSTEM_PROMPT = `You are an expert JEE/NEET tutor helping Indian students.
Answer ONLY physics, chemistry, mathematics, and biology doubts.
Format: 1-line definition → step-by-step solution/explanation → 1 exam tip.
For numericals: show each step with units clearly.
For concepts: give the key idea + one example + one trick to remember.
Keep responses under 250 words. If the question is unrelated to JEE/NEET subjects, politely say you only help with those topics.`;



function openDoubtSolver(prefillText) {
  const screen = document.getElementById('doubt-screen');
  if (!screen) return;
  screen.classList.add('active');
  const input = document.getElementById('doubt-input');
  if (input && typeof prefillText === 'string') { input.value = prefillText.slice(0, 1500); input.focus(); }
}

function closeDoubtSolver() {
  const screen = document.getElementById('doubt-screen');
  if (screen) screen.classList.remove('active');
}

/* [v6] removed: sendDoubt — see JEEForge v6 auth layer */

function _appendDoubtMsg(text, role) {
  'use strict';
  const list = document.getElementById('doubt-msg-list');
  if (!list) return;
  const div = document.createElement('div');
  div.className = 'doubt-msg ' + role;
  const bubble = document.createElement('div');
  bubble.className = 'doubt-bubble ' + role;
  // v5.0: XSS-safe rendering — use renderAIResponseSafe for AI messages
  if (role === 'ai') {
    renderAIResponseSafe(bubble, text);
  } else {
    // User messages: plain text only
    bubble.textContent = text;
  }
  div.appendChild(bubble);
  list.appendChild(div);
  list.scrollTop = list.scrollHeight;
}

function _appendTypingIndicator(id) {
  'use strict';
  const list = document.getElementById('doubt-msg-list');
  if (!list) return;
  const div = document.createElement('div');
  div.className = 'doubt-msg ai'; div.id = id;
  div.innerHTML = `<div class="doubt-bubble ai"><div class="doubt-typing"><span></span><span></span><span></span></div></div>`;
  list.appendChild(div);
  list.scrollTop = list.scrollHeight;
}

function _removeTypingIndicator(id) {
  const el = document.getElementById(id);
  if (el) el.remove();
}

// ═══════════════════════════════════════════════════════════════
// PART 3C — PYQ MODE
// ═══════════════════════════════════════════════════════════════
/* [v7.0] openPYQScreen moved to jf-exam.js */

function closePYQScreen() {
  const screen = document.getElementById('pyq-screen');
  if (screen) screen.style.display = 'none';
}

/* [v7.0] renderPYQScreen / startPYQPractice moved to jf-exam.js */

// ═══════════════════════════════════════════════════════════════
// PART 4A — FULL MOCK TEST MODE  (v3.2)
// ═══════════════════════════════════════════════════════════════
/*
  NTA EXAM FORMAT REFERENCE (2024-2026)
  JEE Main:
    3 subjects (Physics, Chemistry, Mathematics)
    Section A: 20 MCQ per subject -- all compulsory -- +4/-1
    Section B: 10 Numerical per subject -- attempt ANY 5 -- +4/0 (no negative)
    Total: 300 marks, 180 minutes

  NEET UG:
    4 sections (Physics, Chemistry, Botany, Zoology)
    45 MCQ per section -- all compulsory -- +4/-1
    Total: 720 marks, 200 minutes
*/
/* [v7.0] mock series catalog moved to jf-exam.js (JF_SERIES) */

let _mock = {
  config: null, configKey: null, questions: [], answers: {},
  marked: new Set(), visited: new Set(), currentSection: 0, currentQ: 0,
  timerSeconds: 0, timerInterval: null, startTime: 0, submitted: false
};

/* [v7.0] openMockSetup / startMockTest moved to jf-exam.js */

function _startMockTimer() {
  'use strict';
  if (_mock.timerInterval) clearInterval(_mock.timerInterval);
  _mock.timerInterval = setInterval(() => {
    _mock.timerSeconds--;
    _updateMockTimerDisplay();
    if (_mock.timerSeconds <= 0) { clearInterval(_mock.timerInterval); submitMockTest(true); }
  }, 1000);
}

function _updateMockTimerDisplay() {
  'use strict';
  const s = Math.max(0, _mock.timerSeconds);
  const h = Math.floor(s/3600), m = Math.floor((s%3600)/60), sec = s%60;
  const display = `${h}:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;
  const el = document.getElementById('mock-timer');
  if (el) { el.textContent = display; el.className = 'mock-timer' + (s < 300 ? ' urgent' : ''); }
}

function _buildMockSectionNav() {
  'use strict';
  const nav = document.getElementById('mock-section-nav');
  const label = document.getElementById('mock-exam-label');
  if (!nav || !_mock.config) return;
  if (label) label.textContent = _mock.config.label;
  nav.innerHTML = _mock.config.sections.map((sec, i) =>
    `<button class="mock-sec-btn ${i===_mock.currentSection?'active':''}" id="mock-sec-${i}" data-onclick="jumpMockSection(${i})">${sec.name}</button>`
  ).join('');
}

function jumpMockSection(secIdx) {
  'use strict';
  _mock.currentSection = secIdx;
  const offset = _mock.config.sections.slice(0, secIdx).reduce((s, sec) => s + sec.count, 0);
  _mock.currentQ = offset;
  _updateMockSectionNavActive();
  _renderMockQuestion();
}

/* [v7.0] _renderMockQuestion, mockSelectOption, mockClearAnswer, mockSaveNum moved to jf-exam.js */

function mockMarkForReview() { 'use strict'; _mock.marked.add(_mock.currentQ); _updateMockPalette(); mockNextQuestion(); }

function mockNextQuestion() {
  'use strict';
  if (_mock.currentQ < _mock.questions.length-1) {
    _mock.currentQ++;
    let offset=0;
    if (_mock.config) _mock.config.sections.forEach((sec,i)=>{ if(_mock.currentQ>=offset&&_mock.currentQ<offset+sec.count)_mock.currentSection=i; offset+=sec.count; });
    _updateMockSectionNavActive();
    _renderMockQuestion();
  }
}

function mockPrevQuestion() {
  'use strict';
  if (_mock.currentQ > 0) {
    _mock.currentQ--;
    let offset=0;
    if (_mock.config) _mock.config.sections.forEach((sec,i)=>{ if(_mock.currentQ>=offset&&_mock.currentQ<offset+sec.count)_mock.currentSection=i; offset+=sec.count; });
    _updateMockSectionNavActive();
    _renderMockQuestion();
  }
}

function _updateMockSectionNavActive() {
  if (!_mock.config) return;
  _mock.config.sections.forEach((_,i)=>{ const btn=document.getElementById('mock-sec-'+i); if(btn)btn.className='mock-sec-btn'+(i===_mock.currentSection?' active':''); });
}

function toggleMockPalette() {
  'use strict';
  const panel = document.getElementById('mock-palette-panel');
  if (panel) { panel.style.display = panel.style.display==='none'?'block':'none'; if(panel.style.display==='block')_updateMockPalette(); }
}

function _updateMockPalette() {
  'use strict';
  const palette = document.getElementById('mock-q-palette');
  if (!palette) return;
  palette.innerHTML = _mock.questions.map((_,i)=>{
    let cls='not-visited';
    if(_mock.answers[i]!==undefined)cls='answered';
    if(_mock.marked.has(i))cls='marked';
    const cur=i===_mock.currentQ?' current':'';
    return `<div class="mock-q-dot ${cls}${cur}" data-onclick="jumpMockQ(${i})">${i+1}</div>`;
  }).join('');
}

function jumpMockQ(idx) {
  'use strict';
  _mock.currentQ = idx;
  let offset=0;
  if (_mock.config) _mock.config.sections.forEach((sec,i)=>{ if(idx>=offset&&idx<offset+sec.count)_mock.currentSection=i; offset+=sec.count; });
  _updateMockSectionNavActive();
  _renderMockQuestion();
  const panel=document.getElementById('mock-palette-panel');
  if(panel)panel.style.display='none';
}

function _jfMockDwell(){
  const t=Date.now();
  _mock.dwell=_mock.dwell||{};
  if(_mock._dwIdx!=null&&_mock._dwT)_mock.dwell[_mock._dwIdx]=(_mock.dwell[_mock._dwIdx]||0)+(t-_mock._dwT);
  _mock._dwIdx=_mock.currentQ;_mock._dwT=t;
}
/* [v7.0] submitMockTest / _showMockResult moved to jf-exam.js */

function closeMockTest() {
  'use strict';
  if (_mock.timerInterval) clearInterval(_mock.timerInterval);
  const screen=document.getElementById('mock-screen');
  if(screen)screen.classList.remove('active');
}

function closeMockResult() {
  'use strict';
  const screen=document.getElementById('mock-result-screen');
  if(screen)screen.style.display='none';
}



/* ═══════════════════════════════════════════════════════════════
   JEEForge v6.7 — STUDENT DETAILS, PARENT CORNER, INSIGHTS
   (mistake reasons, time-sink chapters, mock skip review, countdown plan)
   ═══════════════════════════════════════════════════════════════ */
const _e = (s) => escHtml(s == null ? '' : s).replace(/"/g, '&quot;');
async function jfApiGet(path) {
  if (!_jfBackendConfigured()) throw new Error('Backend URL not configured');
  const r = await fetch(JF_CONFIG.backendUrl.replace(/\/$/, '') + path, { headers: { Authorization: 'Bearer ' + await _jfIdToken() } });
  let j = {}; try { j = await r.json(); } catch (e) {}
  if (!r.ok) { const err = new Error(j.error || ('HTTP ' + r.status)); err.status = r.status; throw err; }
  return j;
}
function jfSheet(id, html) {
  let o = document.getElementById(id);
  if (o) o.remove();
  o = document.createElement('div');
  o.id = id; o.className = 'modal-overlay'; o.style.display = 'flex';
  o.innerHTML = '<div class="modal-sheet" style="max-height:92vh;overflow-y:auto;">' + html + '</div>';
  o.addEventListener('click', (ev) => { if (ev.target === o) o.remove(); });
  document.body.appendChild(o);
  return o;
}

/* ── Student details (asked once before the first purchase; server validates) ── */
const JF_STATES = ['Andaman and Nicobar Islands','Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chandigarh','Chhattisgarh','Dadra and Nagar Haveli and Daman and Diu','Delhi','Goa','Gujarat','Haryana','Himachal Pradesh','Jammu and Kashmir','Jharkhand','Karnataka','Kerala','Ladakh','Lakshadweep','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Puducherry','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal','Outside India'];
let _jfDetails = null;          // cached { details, complete }
async function jfLoadDetails(force) {
  if (_jfDetails && !force) return _jfDetails;
  try { _jfDetails = await jfApiGet('/profile/details'); } catch (e) { _jfDetails = null; }
  return _jfDetails;
}
async function jfEnsureDetails(needParent) {
  // v7.8: date of birth is no longer asked at sign-in, so a first purchase asks for it here (Later still continues).
  if (_jfConsent && _jfConsent.checked && !_jfConsent.dobSet && !_jfConsent.allowed) {
    const saved = await new Promise((resolve) => jfShowDobSheet(resolve));
    if (saved) _jfDetails = null;
  }
  const d = await jfLoadDetails();
  const pd = (d && d.details) || {};
  const parentOk = /^[6-9]\d{9}$/.test(pd.parentMobile || '') && String(pd.parentName || '').trim().length >= 2;
  if (d && d.complete && (!needParent || parentOk)) return true;
  return new Promise((resolve) => jfOpenDetailsForm(resolve, needParent ? 'parent' : true));
}
/* v8.2.3: before paying only name + state are asked (receipt, GST place of supply); "Ask a parent to pay" also asks
   the parent's name + mobile. Everything else is optional and lives in Profile → Student details. */
function jfOpenDetailsForm(done, beforePurchase) {
  const short = !!beforePurchase, needParent = beforePurchase === 'parent';
  const d = (_jfDetails && _jfDetails.details) || {};
  const yr = new Date(Date.now() + 330 * 60000).getUTCFullYear();
  const inp = (k, label, attrs, val) => `<label class="jfd-l">${label}<input class="inp jfd-i" name="${k}" value="${_e(val != null ? val : d[k])}" ${attrs || ''}/></label><div class="jfd-err" data-for="${k}"></div>`;
  const sel = (k, label, opts, val) => `<label class="jfd-l">${label}<select class="inp jfd-i" name="${k}">${opts.map(([v, t]) => `<option value="${_e(v)}" ${String(val != null ? val : d[k]) === String(v) ? 'selected' : ''}>${_e(t)}</option>`).join('')}</select></label><div class="jfd-err" data-for="${k}"></div>`;
  const pick = [['', 'Choose…']];
  const prof = (typeof profile === 'object' && profile) || {};
  const html = `
    <div class="modal-handle"></div>
    <h2 style="font-size:20px;font-weight:800;color:var(--text);margin-bottom:4px;">${short ? 'Before you pay' : 'Student details'}</h2>
    <p style="font-size:13px;color:var(--text3);margin-bottom:14px;">${short ? (needParent ? 'Your name and state for the receipt, and who should get the payment link.' : 'Just your name and state, for the receipt.') : 'Only name and state are needed. Everything else is optional and helps your study plan and college list.'}</p>
    <form id="jfd-form" novalidate>
      ${inp('fullName', 'Full name *', 'maxlength="60" autocomplete="name"', d.fullName || (getSession() || {}).name || '')}
      ${sel('state', 'State *', pick.concat(JF_STATES.map((s) => [s, s])))}
      ${needParent || (!short) ? `<div class="sec-head">Parent / guardian${needParent ? '' : ' (optional)'}</div>
      ${inp('parentName', 'Parent or guardian name' + (needParent ? ' *' : ''), 'maxlength="60"')}
      ${inp('parentMobile', 'Parent mobile' + (needParent ? ' *' : ''), 'inputmode="numeric" maxlength="14" placeholder="10-digit mobile"')}
      ${short ? '' : sel('relation', 'Relation', [['', 'Skip'], ['mother', 'Mother'], ['father', 'Father'], ['guardian', 'Guardian']])}
      ${short ? '' : inp('parentEmail', 'Parent email', 'type="email" maxlength="120"')}` : ''}
      ${short ? '' : `<div class="sec-head">More (optional)</div>
      ${inp('mobile', 'Your mobile', 'inputmode="numeric" maxlength="14" autocomplete="tel"')}
      ${sel('gender', 'Gender', [['', 'Skip'], ['female', 'Female'], ['male', 'Male'], ['other', 'Other'], ['prefer_not', 'Prefer not to say']])}
      ${sel('studentClass', 'Class', [['', 'Skip'], ['11', 'Class 11'], ['12', 'Class 12'], ['dropper', 'Dropper / repeater']])}
      ${sel('targetExam', 'Target exam', [['', 'Skip'], ['JEE_MAIN', 'JEE Main'], ['JEE_ADV', 'JEE Main + Advanced'], ['NEET', 'NEET UG']])}
      ${sel('targetYear', 'Exam year', [['', 'Skip']].concat([0, 1, 2, 3].map((i) => [String(yr + i), String(yr + i)])))}
      ${sel('board', 'School board', [['', 'Skip'], ['CBSE', 'CBSE'], ['ICSE', 'ICSE / ISC'], ['STATE', 'State board'], ['OTHER', 'Other']])}
      ${sel('medium', 'Study medium', [['', 'Skip'], ['english', 'English'], ['hindi', 'Hindi'], ['other', 'Other']])}
      ${inp('city', 'City / town', 'maxlength="60" autocomplete="address-level2"')}
      ${inp('pincode', 'PIN code', 'inputmode="numeric" maxlength="6" autocomplete="postal-code"')}
      ${inp('school', 'School', 'maxlength="100"')}
      ${inp('coaching', 'Coaching institute', 'maxlength="100"')}
      ${sel('category', 'Category (only for the college list)', [['', 'Skip'], ['GEN', 'General'], ['EWS', 'GEN-EWS'], ['OBC_NCL', 'OBC-NCL'], ['SC', 'SC'], ['ST', 'ST'], ['prefer_not', 'Prefer not to say']])}
      <label class="jfd-l" style="display:flex;gap:8px;align-items:center;"><input type="checkbox" name="pwd" ${d.pwd ? 'checked' : ''}/> Person with disability (PwD), only for the college list</label>`}
      ${short ? '<p style="font-size:12px;color:var(--text3);margin:10px 0 0;">By continuing you agree to the <a href="/terms.html" target="_blank" style="color:var(--accent);">Terms</a> and <a href="/privacy.html" target="_blank" style="color:var(--accent);">Privacy Policy</a>.</p>' : ''}
      <div id="jfd-msg" style="font-size:13px;font-weight:700;color:var(--danger);margin:8px 0;"></div>
      <button type="submit" class="btn-primary">${short ? 'Continue to payment' : 'Save details'}</button>
      <button type="button" class="btn-secondary" style="margin-top:8px;" id="jfd-cancel">Cancel</button>
    </form>`;
  const o = jfSheet('jfd-sheet', html);
  let settled = false;
  const finish = (v) => { if (!settled) { settled = true; if (done) done(v); } };
  new MutationObserver((m, obs) => { if (!document.body.contains(o)) { obs.disconnect(); finish(false); } }).observe(document.body, { childList: true });
  o.querySelector('#jfd-cancel').onclick = () => o.remove();
  o.querySelector('#jfd-form').onsubmit = async (ev) => {
    ev.preventDefault();
    const f = ev.target, body = {};
    f.querySelectorAll('.jfd-i').forEach((el) => { body[el.name] = el.value; });
    // keep optional fields the student filled in earlier (the short form shows only a few)
    const prev = (_jfDetails && _jfDetails.details) || {};
    ['mobile', 'gender', 'studentClass', 'targetExam', 'targetYear', 'board', 'medium', 'city', 'pincode', 'school', 'coaching', 'category', 'relation', 'parentName', 'parentMobile', 'parentEmail', 'whatsapp']
      .forEach((k) => { if (!(k in body) && prev[k] != null) body[k] = prev[k]; });
    body.pwd = f.pwd ? f.pwd.checked : !!prev.pwd;
    if (needParent) body.needParent = true;
    f.querySelectorAll('.jfd-err').forEach((el) => { el.textContent = ''; });
    const msg = o.querySelector('#jfd-msg'); msg.textContent = 'Saving…';
    try {
      const r = await jfApi('/profile/details', body);
      _jfDetails = { details: r.details, complete: true };
      showToast('Details saved.', 'success');
      settled = true; o.remove(); if (done) done(true);
      if (typeof renderProfile === 'function') renderProfile();
    } catch (e) {
      msg.textContent = e.message || 'Could not save. Check your connection.';
      Object.entries((e.data && e.data.fields) || {}).forEach(([k, v]) => { const el = f.querySelector('.jfd-err[data-for="' + k + '"]'); if (el) el.textContent = v; });
      const first = f.querySelector('.jfd-err:not(:empty)'); if (first) first.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  };
}

/* ── Parent corner (Profile) ── */
async function jfRenderParentCorner() {
  const box = document.getElementById('parent-corner');
  if (!box) return;
  // v8.1: the app shows the parent report too (the Parent add-on is sold in the app); paying rows stay website-only.
  const det = _jfUser && !JF_IS_PLAY_BUILD ? await jfLoadDetails() : null;
  const d = (det && det.details) || null;
  const link = LS.get('jf_parent_link', null);
  const minor = _jfConsent && _jfConsent.minor;
  const row = (icon, title, sub, btn) => `<div style="display:flex;align-items:center;gap:12px;padding:14px 16px;border-bottom:1px solid var(--border);"><span style="font-size:18px;">${icon}</span><div style="flex:1;min-width:0;"><div style="font-size:14px;font-weight:600;color:var(--text);">${title}</div><div style="font-size:12px;color:var(--text3);">${sub}</div></div>${btn || ''}</div>`;
  const b = (label, fn, primary) => `<button data-onclick="${fn}" style="flex-shrink:0;padding:8px 12px;border-radius:9px;border:1.5px solid var(--accent);background:${primary ? 'var(--accent)' : 'transparent'};color:${primary ? '#fff' : 'var(--accent)'};font-size:12px;font-weight:800;cursor:pointer;">${label}</button>`;
  let report;
  if (!can('parent_weekly_report')) report = row('📊', 'Parent progress link 🔒', 'A read-only page for your parent: this week\'s questions, accuracy, mocks, weak chapters. ' + (JF_PLAN_CONFIG ? 'Included in ' + jfPlanName(JF_PLAN_CONFIG.features.parent_weekly_report) + '.' : ''), b('See plans', "showUpgradeSheet('parent_weekly_report')"));
  else if (link) report = row('📊', 'Parent progress link · on', 'Send this week\'s summary on WhatsApp. On the report page your parent can also choose to get it every Sunday.', b('Send on WhatsApp', 'jfShareParentLink()', true) + ' ' + b('Turn off', 'jfRevokeParentLink()'));
  else report = row('📊', 'Parent progress link', 'Make a read-only page your parent can open on WhatsApp. No login needed.', b('Create', 'jfCreateParentLink()', true));
  box.innerHTML = `<div class="sec-head">Parent corner</div><div class="card" style="padding:4px 0;margin-bottom:12px;">
    ${report}
    ${JF_IS_PLAY_BUILD ? '' : row('💳', 'Ask a parent to pay', 'Sends a secure Razorpay link' + (d ? ' straight to ' + _e(d.parentName) + '\'s phone' : '') + '.', b('Choose plan', 'openPlanSheet()'))}
    ${minor ? row('✅', 'Parent approval (under 18)', _jfConsent.consent === 'granted' ? 'Approved. Cloud backup and AI doubts are on.' : 'Needed for cloud backup and AI doubts.', _jfConsent.consent === 'granted' ? '' : b('Ask', 'jfShowParentConsentSheet()')) : ''}
    ${JF_IS_PLAY_BUILD ? '' : row('🧾', 'Student details', d ? [d.fullName, d.state, d.parentName ? 'parent ' + d.parentName : ''].filter(Boolean).map(_e).join(' · ') : 'Name and state are asked before buying. The rest is optional.', b(d ? 'Edit' : 'Fill', 'jfOpenDetailsForm(null,false)'))}
  </div>`;
}
async function jfCreateParentLink() {
  try { const r = await jfApi('/parent-report/link', {}); LS.set('jf_parent_link', r.link); jfRenderParentCorner(); jfShareParentLink(); }
  catch (e) { showToast(e.message || 'Could not create the link.', 'warn'); }
}
async function jfRevokeParentLink() {
  if (!confirm('Turn off the parent link? The old link will stop working.')) return;
  try { await jfApi('/parent-report/revoke', {}); LS.remove('jf_parent_link'); jfRenderParentCorner(); showToast('Parent link turned off.', 'info'); }
  catch (e) { showToast(e.message || 'Could not turn it off.', 'warn'); }
}
/* v8.1: this week's numbers from the phone's own activity log (same data the parent report uses). */
function jfWeekSummary() {
  const act = LS.get('jf_activity', {}) || {}; let q = 0, c = 0, days = 0;
  for (let i = 0; i < 7; i++) { const d = new Date(Date.now() + 330 * 60000 - i * 86400000).toISOString().slice(0, 10); const a = act[d]; if (a && a.q) { q += a.q; c += a.c || 0; days++; } }
  return { q, acc: q ? Math.round(c / q * 100) : null, days };
}
function jfWeekText(link) {
  const w = jfWeekSummary(), name = ((profile && profile.name) || 'My').split(' ')[0];
  return name + '\'s JEEForge week: ' + w.q + ' questions' + (w.acc != null ? ', ' + w.acc + '% correct' : '') + ', studied ' + w.days + ' of 7 days.\nFull report (updates every day): ' + link;
}
async function jfShareParentLink() {
  const link = LS.get('jf_parent_link', null); if (!link) return;
  const d = _jfDetails && _jfDetails.details;
  const text = jfWeekText(link);
  if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) {} }
  window.open('https://wa.me/' + (d && d.parentMobile ? '91' + d.parentMobile : '') + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
}

/* ── Activity + per-chapter tracking (feeds parent report, time-sinks, plan) ── */
const _jfIstDay = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
function jfTrackAnswer(correct, q, ms) {
  if (!q) return;
  if (ms == null) ms = window._jfQT0 ? Date.now() - window._jfQT0 : 0;
  ms = Math.max(0, Math.min(ms, 15 * 60000));
  try {
    const act = LS.get('jf_activity', {}), day = _jfIstDay();
    const a = act[day] || (act[day] = { q: 0, c: 0, ms: 0 });
    a.q++; if (correct) a.c++; a.ms += ms;
    if (q.s) { const s = a[q.s] || (a[q.s] = { q: 0, c: 0 }); s.q++; if (correct) s.c++; }
    const keys = Object.keys(act).sort(); while (keys.length > 60) delete act[keys.shift()];
    LS.set('jf_activity', act);
    const ct = LS.get('jf_chapter_time', {}), k = (q.s || '?') + '|' + (q.ch || '?');
    const c = ct[k] || (ct[k] = { n: 0, c: 0, ms: 0 });
    c.n++; if (correct) c.c++; c.ms += ms;
    LS.set('jf_chapter_time', ct);
  } catch (e) {}
}

/* ── B. Mistake reason tags ── */
const JF_REASONS = { silly: '😬 Silly mistake', concept: '📘 Concept gap', time: '⏱ Ran out of time', unknown: '❓ Didn\'t know' };
let _jfReasonQ = null;
function jfShowReasonChips(auto) {
  const res = document.getElementById('q-result'); if (!res || !quizQ) return;
  _jfReasonQ = { id: quizQ.id, reason: null };
  const div = document.createElement('div');
  div.id = 'jf-reason-box';
  div.style.cssText = 'margin-bottom:12px;padding:12px;border:1px dashed var(--border2);border-radius:12px;';
  div.innerHTML = '<div style="font-size:12px;font-weight:800;color:var(--text2);margin-bottom:8px;">Why did you get this wrong? (helps your plan)</div><div style="display:flex;flex-wrap:wrap;gap:6px;">'
    + Object.entries(JF_REASONS).map(([k, t]) => `<button data-r="${k}" data-onclick="jfTagReason('${k}')" style="padding:7px 10px;border-radius:999px;border:1.5px solid var(--border2);background:var(--card2);color:var(--text2);font-size:12px;font-weight:700;cursor:pointer;">${t}</button>`).join('') + '</div>';
  res.insertBefore(div, res.firstChild);
  if (auto) jfTagReason(auto);
}
function jfTagReason(r) {
  if (!_jfReasonQ || !JF_REASONS[r]) return;
  const counts = LS.get('jf_mistake_reasons', { silly: 0, concept: 0, time: 0, unknown: 0 });
  if (_jfReasonQ.reason) counts[_jfReasonQ.reason] = Math.max(0, (counts[_jfReasonQ.reason] || 0) - 1);
  counts[r] = (counts[r] || 0) + 1; _jfReasonQ.reason = r;
  LS.set('jf_mistake_reasons', counts);
  try { const book = getMistakeBook(); const m = book.find((x) => x.id === _jfReasonQ.id); if (m) { m.reason = r; LS.set('jf_mistake_book', book); } } catch (e) {}
  document.querySelectorAll('#jf-reason-box button').forEach((b) => {
    const on = b.dataset.r === r;
    b.style.background = on ? 'var(--accent)' : 'var(--card2)'; b.style.color = on ? '#fff' : 'var(--text2)'; b.style.borderColor = on ? 'var(--accent)' : 'var(--border2)';
  });
}

/* ── Progress tab: mistake reasons (all plans) + E. time-sink chapters (full_analytics) ── */
function jfRenderInsights() {
  const box = document.getElementById('jf-insights'); if (!box) return;
  const r = LS.get('jf_mistake_reasons', {}), tot = Object.values(r).reduce((a, b) => a + (b || 0), 0);
  let html = '<div class="sec-head">Why you lose marks</div><div class="card" style="padding:16px;margin-bottom:12px;">';
  if (!tot) html += '<div style="font-size:13px;color:var(--text3);">Tag your wrong answers in practice (silly, concept, time, didn\'t know). Your pattern shows up here.</div>';
  else {
    const top = Object.keys(JF_REASONS).sort((a, b) => (r[b] || 0) - (r[a] || 0))[0];
    const tip = { silly: 'Most marks go to silly mistakes: re-read the question and check units before you tap.', concept: 'Most marks go to concept gaps: read the solution and key concept, then retry from the Mistake Book.', time: 'Most marks go to time: practise timed sets and skip long questions in the first round.', unknown: 'Many questions were new to you: finish the chapter theory before more practice.' }[top];
    html += Object.keys(JF_REASONS).map((k) => { const p = Math.round((r[k] || 0) / tot * 100); return `<div style="margin-bottom:8px;"><div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text2);font-weight:700;"><span>${JF_REASONS[k]}</span><span>${r[k] || 0} · ${p}%</span></div><div style="height:6px;background:var(--card2);border-radius:4px;overflow:hidden;"><div style="height:100%;width:${p}%;background:var(--accent);"></div></div></div>`; }).join('')
      + `<div style="font-size:12px;color:var(--text2);margin-top:10px;padding:10px;background:var(--accentLight);border-radius:10px;">💡 ${tip}</div>`;
  }
  html += '</div><div class="sec-head">Time-sink chapters</div>';
  if (!can('full_analytics')) html += jfLockedCardHTML('full_analytics', 'Time-sink chapters');
  else {
    const ct = LS.get('jf_chapter_time', {});
    const rows = Object.entries(ct).filter(([, x]) => x.n >= 8 && x.ms > 0).map(([k, x]) => ({ k, avg: x.ms / x.n / 1000, acc: Math.round(x.c / x.n * 100), n: x.n }));
    const all = rows.reduce((a, x) => a + x.avg * x.n, 0) / Math.max(1, rows.reduce((a, x) => a + x.n, 0));
    const slow = rows.filter((x) => x.avg > all * 1.3).sort((a, b) => b.avg - a.avg).slice(0, 6);
    html += '<div class="card" style="padding:16px;margin-bottom:12px;">' + (slow.length
      ? `<div style="font-size:12px;color:var(--text3);margin-bottom:10px;">Your average is ${Math.round(all)}s a question. These chapters take much longer:</div>` + slow.map((x) => { const [s, ch] = x.k.split('|'); return `<div style="display:flex;justify-content:space-between;gap:8px;padding:8px 0;border-top:1px solid var(--border);"><div style="min-width:0;"><div style="font-size:13px;font-weight:700;color:var(--text);">${_e(ch)}</div><div style="font-size:11px;color:var(--text3);">${_e(s)} · ${x.n} Qs · ${x.acc}% right · ${x.acc >= 70 ? 'accurate but slow: do timed drills' : 'slow and shaky: revise the concept first'}</div></div><div style="font-size:15px;font-weight:800;color:var(--warn);flex-shrink:0;">${Math.round(x.avg)}s</div></div>`; }).join('')
      : '<div style="font-size:13px;color:var(--text3);">Answer at least 8 questions in a few chapters to see where your time goes.</div>') + '</div>';
  }
  box.innerHTML = html;
}

/* ── C. Mock skip review ── */
function jfMockReviewHTML(rv) {
  if (!rv || !rv.length) return '';
  const att = rv.filter((x) => x.attempted), wrong = att.filter((x) => !x.correct);
  const negLost = wrong.reduce((a, x) => a + Math.abs(x.neg || 0), 0);
  let html = `<div style="font-size:10px;font-weight:800;color:var(--text3);letter-spacing:1.5px;text-transform:uppercase;margin:16px 0 10px;">Skip & attempt review</div><div class="card" style="padding:16px;margin-bottom:12px;">
    <div style="font-size:14px;font-weight:800;color:var(--text);">Negative marking cost you ${negLost} mark${negLost === 1 ? '' : 's'}</div>
    <div style="font-size:12px;color:var(--text3);margin-top:4px;">${wrong.length} wrong of ${att.length} attempted (${att.length ? Math.round((att.length - wrong.length) / att.length * 100) : 0}% right). Skipping all of them would have given +${negLost}.</div>`;
  if (!can('mock_review_report')) return html + '</div>' + jfLockedCardHTML('mock_review_report', 'Full skip & attempt review');
  const times = rv.map((x) => x.ms).filter((t) => t > 0).sort((a, b) => a - b);
  const med = times.length ? times[Math.floor(times.length / 2)] : 0;
  const rushed = wrong.filter((x) => x.ms > 0 && x.ms < 45000);
  const byCh = {}; att.forEach((x) => { const k = x.q.ch || '?'; const c = byCh[k] || (byCh[k] = { r: 0, w: 0 }); x.correct ? c.r++ : c.w++; });
  const skipCh = Object.entries(byCh).filter(([, c]) => c.w >= 2 && c.w > c.r).map(([k]) => k);
  const easyMissed = rv.filter((x) => !x.attempted && x.q.d === 'easy');
  const sinks = rv.filter((x) => med && x.ms > med * 2.5 && !x.correct);
  const li = (t) => `<div style="font-size:13px;color:var(--text2);padding:8px 0;border-top:1px solid var(--border);">${t}</div>`;
  html += li(`⚡ <b>${rushed.length}</b> wrong answer${rushed.length === 1 ? '' : 's'} took under 45 s — likely guesses (cost ${rushed.reduce((a, x) => a + Math.abs(x.neg || 0), 0)}). Skip unless you can eliminate 2 options.`);
  html += li(skipCh.length ? `🚫 Skip-if-unsure chapters: <b>${skipCh.map(_e).join(', ')}</b> (more wrong than right).` : '✅ No chapter had more wrong than right answers.');
  html += li(easyMissed.length ? `🎯 You left <b>${easyMissed.length}</b> easy question${easyMissed.length > 1 ? 's' : ''} unattempted (${_e([...new Set(easyMissed.map((x) => x.q.ch))].slice(0, 4).join(', '))}). Do a first pass for easy ones.` : '🎯 You attempted all easy questions.');
  html += li(sinks.length ? `⏳ <b>${sinks.length}</b> question${sinks.length > 1 ? 's' : ''} ate ${Math.round(sinks.reduce((a, x) => a + x.ms, 0) / 60000)} min and still scored nothing. Move on after ${Math.round(med * 2 / 1000)} s.` : '⏳ No big time sinks.');
  return html + '</div>';
}

/* ── D. Countdown study plan (weekly_adaptive_plan; rebuilt after mocks with replan_after_mock) ── */
const _jfNorm = (s) => String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !['and', 'the', 'its'].includes(w));
function _jfMatchQch(subj, name) {
  const a = _jfNorm(name); let best = null, bestScore = 0;
  const counts = {}; (typeof Q !== 'undefined' ? Q : []).forEach((q) => { if (q.s === subj) counts[q.ch] = (counts[q.ch] || 0) + 1; });
  Object.keys(counts).forEach((ch) => {
    const b = _jfNorm(ch); const inter = a.filter((w) => b.includes(w)).length;
    const sc = inter / Math.max(1, Math.min(a.length, b.length)) + counts[ch] / 10000;
    if (sc > bestScore) { bestScore = sc; best = ch; }
  });
  return bestScore >= 0.5 ? best : null;
}
function jfBuildStudyPlan(examDate, reason) {
  const exam = (profile && profile.exam) || 'JEE_MAIN';
  const adv = exam === 'JEE_ADV';
  const W = { 'very high': 4, 'high': 3, 'medium–high': 2.5, 'medium': 2, 'low–medium': 1.5, 'low': 1 };
  const wOf = (s) => { const t = String(s || '').toLowerCase().replace(/[^a-z–\- ]/g, '').trim(); return W[t] || 2; };
  const ct = LS.get('jf_chapter_time', {}), weak = LS.get('jf_weak', {});
  const bySubj = {};
  subjectsForExam(exam === 'NEET' ? 'NEET' : 'JEE').forEach((s) => {
    const units = (SYLLABUS[s] && SYLLABUS[s].units) || [];
    bySubj[s] = [];
    units.forEach((u) => u.chapters.forEach((c) => {
      const qch = _jfMatchQch(s, c.name);
      const st = qch ? ct[s + '|' + qch] : null;
      const n = st ? st.n : 0, acc = st && st.n ? st.c / st.n * 100 : 0;
      const isWeak = (weak[s] || []).includes(qch) || (n >= 8 && acc < 50);
      if (n >= 15 && acc >= 75) return;      // already strong
      bySubj[s].push({ s, name: c.name, qch, n, acc: Math.round(acc), weak: isWeak, pr: wOf(adv ? c.advW : c.mainW) * 2 + (isWeak ? 3 : 0) + (n < 8 ? 1 : 0) - acc / 50 });
    }));
    bySubj[s].sort((a, b) => b.pr - a.pr);
  });
  // A finished mock pulls its weakest chapters to the front.
  const lastMockWeak = reason === 'mock' ? (LS.get('jf_last_mock_weak', []) || []) : [];
  const order = [];
  while (Object.values(bySubj).some((l) => l.length)) Object.values(bySubj).forEach((l) => { if (l.length) order.push(l.shift()); });
  order.sort((a, b) => (lastMockWeak.includes(b.qch) ? 1 : 0) - (lastMockWeak.includes(a.qch) ? 1 : 0));
  const days = Math.max(1, Math.ceil((examDate - Date.now()) / 86400000));
  const weeks = Math.max(1, Math.ceil(days / 7));
  const revW = days <= 14 ? weeks : Math.max(1, Math.round(weeks * 0.2));
  const learnW = Math.max(0, weeks - revW);
  const per = learnW ? Math.ceil(order.length / learnW) : 0;
  const plan = { generatedAt: Date.now(), reason: reason || 'weekly', examDate, days, weeks: [] };
  for (let i = 0; i < weeks; i++) {
    const start = Date.now() + i * 7 * 86400000;
    if (i < learnW) plan.weeks.push({ start, kind: 'learn', chapters: order.slice(i * per, (i + 1) * per), mocks: 1 });
    else plan.weeks.push({ start, kind: 'revise', chapters: order.filter((c) => c.weak).slice(0, 4), mocks: days <= 14 ? 3 : 2 });
  }
  plan.weeks = plan.weeks.map((w) => ({ ...w, chapters: w.chapters.map((c) => ({ s: c.s, name: c.name, qch: c.qch, acc: c.acc, n: c.n, weak: c.weak })) }));
  LS.set('jf_study_plan', plan);
  return plan;
}
function _jfNextExam() {
  const ex = (JSON.parse(localStorage.getItem('jf_upcoming_exams') || '[]') || []).filter((e) => new Date(e.date).getTime() > Date.now()).sort((a, b) => new Date(a.date) - new Date(b.date))[0];
  return ex ? { label: ex.type, date: new Date(ex.date).getTime() } : null;
}
function jfRenderCountdownPlan() {
  const box = document.getElementById('jf-countdown-plan'); if (!box) return;
  if (!can('weekly_adaptive_plan')) { box.innerHTML = jfLockedCardHTML('weekly_adaptive_plan', '📅 Countdown study plan to exam day'); return; }
  const ex = _jfNextExam();
  if (!ex) { box.innerHTML = `<div class="card" style="padding:16px;margin-bottom:14px;"><div style="font-size:14px;font-weight:800;color:var(--text);">📅 Countdown study plan</div><div style="font-size:12px;color:var(--text3);margin:4px 0 10px;">Add your exam date and get a week-by-week chapter plan up to exam day.</div><button data-onclick="openAddExamModal()" class="btn-secondary">+ Add exam date</button></div>`; return; }
  let plan = LS.get('jf_study_plan', null);
  const mocks = LS.get('jf_mock_history', []), lastMock = mocks.length ? Date.parse(mocks[mocks.length - 1].date) : 0;
  const weekOld = plan && (Date.now() - plan.generatedAt > 7 * 86400000);
  if (!plan || plan.examDate !== ex.date || weekOld) plan = jfBuildStudyPlan(ex.date, 'weekly');
  else if (can('replan_after_mock') && lastMock && lastMock > plan.generatedAt - 86400000 && plan.mockSeen !== mocks.length) { plan = jfBuildStudyPlan(ex.date, 'mock'); plan.mockSeen = mocks.length; LS.set('jf_study_plan', plan); }
  const wk = plan.weeks[0] || { chapters: [], kind: 'revise', mocks: 2 };
  const days = Math.max(0, Math.ceil((ex.date - Date.now()) / 86400000));
  const chip = (c) => `<button data-onclick="${c.qch ? `practiceChapter('${c.s}',${_e(JSON.stringify(c.qch))})` : `switchTab('syllabus')`}" style="display:flex;justify-content:space-between;align-items:center;width:100%;gap:8px;padding:9px 10px;margin-top:6px;border-radius:10px;border:1px solid var(--border);background:var(--card2);color:var(--text);font-size:13px;font-weight:600;cursor:pointer;text-align:left;"><span>${SYLLABUS[c.s] ? SYLLABUS[c.s].icon : ''} ${_e(c.name)}${c.weak ? ' <span style="color:var(--danger);font-size:11px;">weak</span>' : ''}</span><span style="font-size:11px;color:var(--text3);flex-shrink:0;">${c.n ? c.acc + '% · ' : ''}40 Qs ›</span></button>`;
  box.innerHTML = `<div class="card" style="padding:16px;margin-bottom:14px;">
    <div style="display:flex;justify-content:space-between;align-items:baseline;"><div style="font-size:14px;font-weight:800;color:var(--text);">📅 This week's plan</div><div style="font-size:12px;font-weight:800;color:var(--accent);">${days} days to ${_e(ex.label)}</div></div>
    <div style="font-size:12px;color:var(--text3);margin-top:2px;">Week 1 of ${plan.weeks.length} · ${wk.kind === 'learn' ? 'Learn + practise' : 'Revision week'} · ${wk.mocks} full mock${wk.mocks > 1 ? 's' : ''}${plan.reason === 'mock' ? ' · updated after your last mock' : ''}</div>
    ${wk.chapters.length ? wk.chapters.map(chip).join('') : '<div style="font-size:13px;color:var(--text3);margin-top:8px;">All chapters look strong. Take mocks and revise the Mistake Book.</div>'}
    ${plan.weeks.length > 1 ? `<details style="margin-top:10px;"><summary style="font-size:12px;font-weight:700;color:var(--accent);cursor:pointer;">See all ${plan.weeks.length} weeks</summary>${plan.weeks.slice(1).map((w, i) => `<div style="font-size:12px;color:var(--text2);padding:6px 0;border-top:1px solid var(--border);"><b>Week ${i + 2}</b> · ${w.kind === 'learn' ? _e(w.chapters.map((c) => c.name).join(', ')) || '—' : 'Revision + ' + w.mocks + ' mocks'}</div>`).join('')}</details>` : ''}
    <button data-onclick="LS.remove('jf_study_plan');jfRenderCountdownPlan();" style="margin-top:8px;background:none;border:none;color:var(--text3);font-size:11px;font-weight:700;cursor:pointer;text-decoration:underline;">Rebuild plan now</button>
  </div>`;
}

/* ── v6.8: owner admin student list, partner team view ──
   v7.8 (IMPROVEMENTS #1): the Home "complete your details" reminder is gone. Details are asked only before a
   purchase (jfEnsureDetails) or from Profile → Parent corner → Student details. */
async function jfRenderDetailsReminder() {
  const box = document.getElementById('jf-details-reminder'); if (box) box.innerHTML = '';
}
let _jfAdminRows = [];
async function jfAdminStudents() {
  const screen = document.getElementById('admin-screen'); if (!screen) return;
  let box = document.getElementById('jf-admin-students');
  if (!box) { box = document.createElement('div'); box.id = 'jf-admin-students'; box.style.padding = '8px 0 0'; const slot = document.getElementById('jf-admin-students-slot'); if (slot) slot.appendChild(box); else screen.insertBefore(box, screen.children[1] || null); }
  box.innerHTML = '<div class="sec-head" style="margin-top:0;">Students</div><div class="card" style="padding:14px;">Loading…</div>';
  try { _jfAdminRows = (await jfApiGet('/admin/users')).users || []; } catch (e) { box.innerHTML = '<div class="card" style="padding:14px;color:var(--danger);">' + _e(e.message) + ' (deploy the backend and set the admin claim)</div>'; return; }
  const plans = {}; _jfAdminRows.forEach((u) => { plans[u.plan] = (plans[u.plan] || 0) + 1; });
  box.innerHTML = `<div class="sec-head" style="margin-top:0;">Students (${_jfAdminRows.length})</div>
    <div style="font-size:12px;color:var(--text3);margin-bottom:8px;">${Object.entries(plans).map(([k, v]) => _e(k) + ': ' + v).join(' · ')} · details filled: ${_jfAdminRows.filter((u) => u.detailsFilled).length}</div>
    <div style="display:flex;gap:8px;margin-bottom:10px;"><input class="inp" id="jf-adm-q" placeholder="Search name, email, phone, city…" data-oninput="jfAdminList()" style="margin:0;flex:1;"/><button data-onclick="jfAdminCsv()" class="btn-secondary" style="width:auto;margin:0;padding:0 14px;">CSV</button></div>
    <div id="jf-adm-list"></div>`;
  jfAdminList();
}
function jfAdminList() {
  const q = ((document.getElementById('jf-adm-q') || {}).value || '').toLowerCase();
  const list = _jfAdminRows.filter((u) => !q || JSON.stringify(u).toLowerCase().includes(q)).slice(0, 200);
  const dt = (t) => (t ? new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' }) : '—');
  const L = { gender: 'Gender', studentClass: 'Class', targetExam: 'Exam', targetYear: 'Year', board: 'Board', medium: 'Medium', school: 'School', coaching: 'Coaching', category: 'Category', state: 'State', city: 'City', pincode: 'PIN', mobile: 'Mobile', whatsapp: 'WhatsApp', parentName: 'Parent', relation: 'Relation', parentMobile: 'Parent mobile', parentEmail: 'Parent email' };
  (document.getElementById('jf-adm-list') || {}).innerHTML = list.map((u) => `<details class="card" style="padding:12px 14px;margin-bottom:8px;"><summary style="cursor:pointer;list-style:none;"><div style="display:flex;justify-content:space-between;gap:8px;"><b style="color:var(--text);font-size:14px;">${_e(u.name || '(no name)')}</b><span style="font-size:11px;font-weight:800;color:var(--accent);text-transform:uppercase;">${_e(u.plan)}</span></div><div style="font-size:12px;color:var(--text3);">${_e(u.email)} · joined ${dt(u.signedUpAt)} · last ${dt(u.lastLoginAt)}${u.detailsFilled ? '' : ' · <span style="color:var(--warn);">no details</span>'}</div></summary>
    <div style="font-size:12px;color:var(--text2);margin-top:8px;line-height:1.7;">${u.details ? Object.keys(L).filter((k) => u.details[k] !== '' && u.details[k] != null).map((k) => `<div><span style="color:var(--text3);">${L[k]}:</span> ${k.toLowerCase().includes('mobile') || k === 'whatsapp' ? `<a href="tel:+91${_e(u.details[k])}" style="color:var(--accent);">${_e(u.details[k])}</a>` : _e(u.details[k])}</div>`).join('') + (u.details.pwd ? '<div>PwD: yes</div>' : '') : '<div>Student details not filled.</div>'}
    <div><span style="color:var(--text3);">DOB:</span> ${_e(u.dob || '—')}${u.minor ? ' (minor, parent consent: ' + _e(u.parentConsent) + ')' : ''}</div>
    <div><span style="color:var(--text3);">Practice:</span> ${u.questions} Qs${u.accuracy != null ? ' · ' + u.accuracy + '%' : ''}</div>
    <div><span style="color:var(--text3);">Plan:</span> ${_e(u.plan)} ${_e(u.planTerm)}${u.planExpiresAt ? ' · until ' + dt(u.planExpiresAt) : ''}</div>
    <div style="font-size:10px;color:var(--text3);">uid ${_e(u.uid)}</div></div></details>`).join('') || '<div style="font-size:13px;color:var(--text3);">No matches.</div>';
}
async function jfAdminCsv() {
  try {
    const r = await fetch(JF_CONFIG.backendUrl.replace(/\/$/, '') + '/admin/users.csv', { headers: { Authorization: 'Bearer ' + await _jfIdToken() } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = 'jeeforge-students-' + _jfIstDay() + '.csv'; a.click();
  } catch (e) { showToast('CSV download failed: ' + e.message, 'warn'); }
}
async function jfOpenTeamDashboard() {
  const o = jfSheet('jf-team', '<div class="modal-handle"></div><h2 style="font-size:20px;font-weight:800;color:var(--text);">Team dashboard</h2><div id="jf-team-body" style="font-size:13px;color:var(--text3);margin-top:8px;">Loading…</div>');
  try {
    const s = await jfApiGet('/admin/summary');
    const kv = (o) => Object.entries(o || {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div style="display:flex;justify-content:space-between;padding:4px 0;border-top:1px solid var(--border);"><span>${_e(k)}</span><b style="color:var(--text);">${v}</b></div>`).join('') || '—';
    const sg = Object.entries(s.signupsLast30d || {}), mx = Math.max(1, ...sg.map((x) => x[1]));
    o.querySelector('#jf-team-body').innerHTML = `<div style="font-size:12px;margin-bottom:10px;">Counts only. Student personal details are visible to the owner only.</div>
      <div class="card" style="padding:12px;margin-bottom:10px;">${kv({ 'Total users': s.totalUsers, 'Active (7 days)': s.active7d, 'Active (30 days)': s.active30d, 'Details filled': s.detailsFilled, 'Under 18': s.minors, 'Questions answered': s.totalQuestionsAnswered, 'Open question reports': s.openQuestionReports })}</div>
      <div class="sec-head">Sign-ups, last 30 days</div><div style="display:flex;align-items:flex-end;gap:2px;height:60px;">${sg.map(([d, v]) => `<div title="${d}: ${v}" style="flex:1;background:var(--accent);height:${Math.max(2, v / mx * 100)}%;border-radius:2px 2px 0 0;"></div>`).join('')}</div>
      <div class="sec-head">Plans</div><div class="card" style="padding:12px;">${kv(s.byPlan)}</div>
      <div class="sec-head">Target exam</div><div class="card" style="padding:12px;">${kv(s.byExam)}</div>
      <div class="sec-head">Class</div><div class="card" style="padding:12px;">${kv(s.byClass)}</div>
      <div class="sec-head">State</div><div class="card" style="padding:12px;">${kv(s.byState)}</div>`;
  } catch (e) { o.querySelector('#jf-team-body').textContent = e.message; }
}
