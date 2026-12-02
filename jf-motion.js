/* v7.7 Motion for the app: cards slide in on every tab change, a burst when you level up.
   CSS lives in styles.css (.jf-anim, .jf-burst …). Nothing runs with prefers-reduced-motion. */
(function () {
  'use strict';
  const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SEL = '.card,.jfx-card,.jfx-tile,.jfx-daily,.streak-card,.jf-xp-card,.jfx-paper,.jfx-plan';
  function animate(root) {
    if (!root || reduce()) return;
    const els = [...root.querySelectorAll(SEL)].filter((el) => el.offsetParent !== null).slice(0, 14);
    els.forEach((el, i) => { el.classList.remove('jf-anim'); void el.offsetWidth; el.style.setProperty('--i', i); el.classList.add('jf-anim'); });
  }
  window.jfAnimate = animate;
  const o = window.switchTab;
  if (typeof o === 'function') window.switchTab = function (tab) {
    const r = o.apply(this, arguments);
    try { requestAnimationFrame(() => animate(document.getElementById('tab-' + tab))); } catch (e) {}
    return r;
  };
  window.jfBurst = function (x, y) {
    if (reduce()) return;
    const C = ['#1D6AE5', '#4F8DFF', '#FACC15', '#7DB2FF', '#16A34A'];
    for (let i = 0; i < 26; i++) {
      const s = document.createElement('span'); s.className = 'jf-burst';
      const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 120;
      s.style.cssText = 'left:' + x + 'px;top:' + y + 'px;background:' + C[i % C.length] + ';--dx:' + Math.cos(a) * d + 'px;--dy:' + (Math.sin(a) * d - 40) + 'px;--r:' + (Math.random() * 540 - 270) + 'deg';
      document.body.appendChild(s); setTimeout(() => s.remove(), 1000);
    }
  };
})();

/* ── v8.1 Loading screens: the setup art (book pages turning, atom, stars) + a light-hearted line under it.
   Shown while signing in / creating an account, starting practice, mocks, papers, daily set, flashcards, submitting a
   mock, signing out — v8.3: until the work is finished and the next screen is showing (not a fixed time). Lines are shuffled, so the same line never comes twice in a row.
   An error (wrong password etc.) closes it at once so the message is visible. ── */
(function () {
  'use strict';
  const LINES = {
    signin: ['Unlocking your study desk…', 'Finding your notebook in the pile…', 'Dusting off your progress…', 'Welcome back! Warming up your brain cells…', 'Checking your streak is still alive…'],
    signup: ['Building your study corner…', 'Sharpening your pencils…', 'Printing your name on the notebook…', 'Setting up your rank-climbing gear…', 'Making room for 10,000 questions…'],
    practice: ['Picking questions just for you…', 'Shuffling the question deck…', "Hiding the answers so you don't peek…", "Choosing questions that won't go easy on you…", 'Loading brain fuel…'],
    mock: ['Getting your mock ready…', 'Setting up the exam hall…', 'Starting the clock. No pressure! (Okay, a little.)', 'Placing your questions face down…', "Deep breath. You've got this…"],
    pyq: ['Opening real NTA papers…', 'Bringing questions back from previous years…', 'Pulling out real exam questions…'],
    daily: ["Packing today's 10 questions…", 'Your daily dose is almost ready…'],
    submit: ['Checking your answers…', 'Counting your marks carefully…', 'Calculating your rank estimate…', 'Grading without red ink…'],
    cards: ['Shuffling your formula cards…', 'Polishing the formulas…'],
    signout: ['Saving your progress…', 'See you soon! Keep the streak going…']
  };
  // Shuffle bag per kind: every line is used once before any repeats, and a new round never starts with the last line.
  const bags = {}, last = {};
  function nextLine(kind) {
    const all = LINES[kind] || LINES.practice;
    if (!bags[kind] || !bags[kind].length) {
      const b = all.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
      if (b.length > 1 && b[b.length - 1] === last[kind]) b.unshift(b.pop());
      bags[kind] = b;
    }
    return (last[kind] = bags[kind].pop());
  }
  // The local test host skips the waits (its tests click right away) unless a test turns them on.
  const testHost = location.hostname === 'jeeforge.test';
  const enabled = () => { if (!testHost || window.JF_LOADER_TEST === true) return true; try { return localStorage.getItem('jf_loader_test') === '1'; } catch (e) { return false; } };

  let el = null, count = 0, rot = null, kindNow = null;
  function overlay() {
    if (el) return el;
    el = document.createElement('div'); el.id = 'jf-loading'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
    el.innerHTML = '<div class="jf-loading-box">' + (window.JF_LOADER_ART || '') +
      '<p class="jf-loading-line"></p><div class="jf-loading-dots"><span></span><span></span><span></span></div></div>';
    document.body.appendChild(el); return el;
  }
  function say(kind) {
    const p = overlay().querySelector('.jf-loading-line'); p.classList.remove('in');
    void p.offsetWidth; p.textContent = nextLine(kind); p.classList.add('in');
  }
  function show(kind) {
    if (!enabled() || !document.body) return null;
    const t = { at: Date.now() };
    if (count++ === 0) {
      kindNow = kind; overlay(); say(kind);
      el.classList.remove('out'); el.classList.add('on');
      clearInterval(rot); rot = setInterval(() => say(kindNow), 2200);   // a new line every 2.2 s on longer waits
    }
    return t;
  }
  function hide(t, minMs) {
    if (!t) return;
    setTimeout(() => {
      if (--count > 0) return;
      count = 0; clearInterval(rot);
      if (el) { el.classList.add('out'); setTimeout(() => { if (!count && el) el.classList.remove('on', 'out'); }, 260); }
    }, Math.max(0, (minMs || 0) - (Date.now() - t.at)));
  }
  window.jfLoading = { show, hide, lines: LINES };

  const authError = () => { const m = document.querySelector('#auth-screen .auth-msg.is-err'); return !!(m && m.textContent.trim()); };
  /* v8.3: the loader stays until the work is done AND the screen has changed (or an error / message shows), instead of a
     fixed time. "Screen" = which page, tab, quiz, mock, cards or result is showing. Safety cap 20 s. */
  const vis = (id) => { const e = document.getElementById(id); return !!(e && e.offsetParent !== null && getComputedStyle(e).display !== 'none'); };
  function screenSig() {
    const act = Array.from(document.querySelectorAll('.screen.active, .doubt-screen.active, .active[id$="-screen"]')).map((e) => e.id).sort().join(',');
    let tab = ''; try { tab = typeof navTab !== 'undefined' ? navTab : ''; } catch (e) {}
    return [act, tab, vis('main-app'), vis('practice-quiz'), vis('mock-result-screen'), vis('fc-screen'), vis('pyq-screen'), vis('mock-screen'), vis('ob-content'),
      document.querySelectorAll('.jfx-sheet-overlay, .modal-overlay, #limit-wall').length].join('|');
  }
  function hideWhenReady(t, sig0, opts) {
    if (!t) return;
    const start = Date.now(), MIN = 400, CAP = 20000, SAME_OK = opts.auth ? 15000 : 1500;
    (function tick() {
      const el = Date.now() - start, changed = screenSig() !== sig0;
      const done = (opts.auth && authError()) || (changed && el >= MIN) || el >= CAP || (!changed && el >= SAME_OK);
      if (done) hide(t, 0); else setTimeout(tick, 120);
    })();
  }
  // wrap(fnName, kind, minimum ms, opts): opts.confirm → only if the user said OK to the confirm() inside;
  // opts.auth → close at once on a sign-in error; opts.did → only if this returns true after the call.
  function wrap(name, kind, minMs, opts) {
    const orig = window[name]; if (typeof orig !== 'function' || orig._jfLoad) return;
    opts = opts || {};
    const w = function () {
      let ok = true; const c = window.confirm;
      if (opts.confirm) window.confirm = function (m) { return (ok = c.call(window, m)); };
      const sig0 = screenSig();
      const t = (opts.confirm || opts.did) ? null : show(kind);
      let r;
      try { r = orig.apply(this, arguments); } catch (e) { hide(t, 0); throw e; }
      finally { if (opts.confirm) window.confirm = c; }
      const t2 = t || ((opts.confirm ? ok : true) && (!opts.did || opts.did()) ? show(kind) : null);
      Promise.resolve(r).then(() => hideWhenReady(t2, sig0, opts), () => hide(t2, 0));
      return r;
    };
    w._jfLoad = true; window[name] = w;
  }
  function wire() {
    wrap('authSignIn', 'signin', 5000, { auth: true });
    wrap('authSignUp', 'signup', 5000, { auth: true });
    wrap('submitEmailAuth', 'signin', 5000, { auth: true });
    ['startPractice', 'startChapterMode', 'startBlitzMode', 'startMarathonMode', 'startRevisionMode', 'startChapterDrill', 'startSpacedReview',
      'startMistakeBookPractice', 'startSingleMistakePractice', 'startBooster', 'jfStartQuizSet'].forEach((n) => wrap(n, 'practice', 1500));
    wrap('startMockTest', 'mock', 1500); wrap('jfStartMini', 'mock', 1500);
    wrap('startPYQPractice', 'pyq', 1500);
    wrap('jfStartDaily', 'daily', 1500);
    wrap('openFlashcards', 'cards', 1200);
    wrap('submitMockTest', 'submit', 2000, { did: () => !!(window._mock && _mock.submitted) || (typeof _mock !== 'undefined' && _mock && _mock.submitted) });
    wrap('doSignOut', 'signout', 1500, { confirm: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
})();

/* ── v8.2 App background motion: two soft colour glows and a few faint study symbols drifting behind everything.
   Cheap on phones: transform/opacity only (GPU), no blur filters, ~8 elements, paused when the app is hidden
   or a full-screen task (questions, mock, loader) is on top, and off with "reduce motion". ── */
(function () {
  'use strict';
  if (document.getElementById('jf-bgfx')) return;
  const SYM = ['∑', 'π', '∫', 'λ', 'Δ', '√'];
  function mount() {
    const d = document.createElement('div'); d.id = 'jf-bgfx'; d.setAttribute('aria-hidden', 'true');
    d.innerHTML = '<i class="bgfx-glow g1"></i><i class="bgfx-glow g2"></i>' +
      SYM.map((s, k) => '<span class="bgfx-sym s' + (k + 1) + '">' + s + '</span>').join('');
    document.body.insertBefore(d, document.body.firstChild);
    const pause = () => {
      const busy = document.hidden || !!document.querySelector('#jf-loading.on, #practice-screen.active, #mock-screen.active, .jfx-mock.active');
      d.classList.toggle('paused', busy);
    };
    document.addEventListener('visibilitychange', pause);
    setInterval(pause, 1500);
  }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
})();

/* ── v8.2 Back everywhere: one "go back one step" used by the Android Back button (jf-native.js), the browser /
   phone Back button and Safari's edge swipe (through history), and a left-edge swipe in the installed iPhone app.
   Order: dialogs → sheets / pages → full-screen tools → question screen → sign-in sub-pages → other tabs → Home. ── */
(function () {
  'use strict';
  const shown = (el) => !!el && getComputedStyle(el).display !== 'none' && el.getClientRects().length > 0;
  const say = (m) => { if (typeof showToast === 'function') showToast(m, 'info'); };
  window.jfGoBack = function () {
    try {
      const ld = document.getElementById('jf-loading'); if (ld && ld.classList.contains('on')) return true;   // wait for it
      const dialogs = Array.from(document.querySelectorAll('body > [role="dialog"]')).filter(shown);
      if (dialogs.length) {
        const d = dialogs[dialogs.length - 1];
        if (d.id === 'jf-dob-sheet' && typeof _jfDobFinish === 'function') _jfDobFinish(false); else d.remove();
        return true;
      }
      const up = document.getElementById('upgrade-sheet-overlay');
      if (shown(up)) { up.style.display = 'none'; return true; }
      const modals = Array.from(document.querySelectorAll('.modal-overlay, .plan-modal-overlay')).filter(shown);
      if (modals.length) { const m = modals[modals.length - 1]; if (m.classList.contains('jf-page') || /^jf/.test(m.id || '')) m.remove(); else m.style.display = 'none'; return true; }
      if (shown(document.getElementById('mock-result-screen')) && typeof closeMockResult === 'function') { closeMockResult(); return true; }
      const mock = document.getElementById('mock-screen');
      if (mock && mock.classList.contains('active')) { say('Tap "Submit Test" to finish the test.'); return true; }
      const pages = [['admin-screen', 'closeAdminPanel'], ['pyq-screen', 'closePYQScreen'], ['fc-screen', 'closeFlashcards'], ['mistake-book-screen', 'closeMistakeBook'],
        ['booster-screen', 'closeBooster'], ['doubt-screen', 'closeDoubtSolver']];
      for (const [id, fn] of pages) if (shown(document.getElementById(id)) && typeof window[fn] === 'function') { window[fn](); return true; }
      if (shown(document.getElementById('practice-quiz')) && typeof jfQuizBack === 'function') { jfQuizBack(); return true; }
      const auth = document.getElementById('auth-screen');
      if (shown(auth)) {
        const on = (id) => shown(document.getElementById(id));
        if ((on('signup-form') || on('forgot-form')) && typeof jfAuthPage === 'function') { jfAuthPage('signin'); return true; }
        return false;
      }
      const main = document.getElementById('main-app');
      if (!shown(main)) return false;
      if (typeof navTab !== 'undefined' && navTab && navTab !== 'home' && typeof switchTab === 'function') { switchTab('home'); window.scrollTo(0, 0); return true; }
    } catch (e) {}
    return false;
  };
  // Leave the question screen: stop the timer and show what was done so far (same as the Android Back button did).
  window.jfQuizBack = function () { try { stopTimer(); } catch (e) {} if (typeof jfFinishSet === 'function') jfFinishSet(); else if (typeof switchTab === 'function') switchTab('practice'); };

  if (window.JFNativeBridge) return;   // the Android app has its own Back button (jf-native.js → jfGoBack)

  // Browser / phone Back button and Safari's swipe-back: keep one extra history step; each Back closes one layer.
  let leaving = false;
  const guard = () => { try { history.pushState({ jfBack: 1 }, ''); } catch (e) {} };
  window.addEventListener('load', () => setTimeout(guard, 300));
  window.addEventListener('popstate', () => {
    if (leaving) return;
    if (window.jfGoBack()) { guard(); return; }
    leaving = true; history.back();   // nothing left to close → really go back / leave
  });

  // Installed iPhone app (home-screen, no browser swipe): swipe right from the left edge = Back.
  const standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  if (!standalone) return;
  let sx = 0, sy = 0, st = 0, armed = false;
  document.addEventListener('touchstart', (e) => { const t = e.touches[0]; armed = e.touches.length === 1 && t.clientX < 28; sx = t.clientX; sy = t.clientY; st = Date.now(); }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (!armed) return; armed = false;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = Math.abs(t.clientY - sy);
    if (dx > 70 && dy < 60 && Date.now() - st < 700) window.jfGoBack();
  }, { passive: true });
})();
