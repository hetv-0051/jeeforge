/* JEEForge v7.8 — simpler start + a kinder free limit (IMPROVEMENTS.md, Top 5 items 1 and 2). Loaded after jf-features.js.
   1. Sign-in: one "Continue with Google" button (it signs in or makes the free account). Email and username sit
      behind "Use email or username instead".
   2. Onboarding: exam + class only (app.js showObStep), then one welcome screen: "Start your first 10 questions".
      The name comes from the sign-in. Target, study hours and "how did you hear" are optional: Profile → "Edit
      name, class & target". Date of birth is asked only when needed: an AI doubt, a payment, or turning on cloud
      backup (the row below "My Study Setup"). Student details are asked only before a purchase.
   3. Home: one main action, "Today's 10" (the same daily set as Practice → Daily practice, jf-ui.js).
   4. The 30-second tour no longer opens by itself; it is in Profile → Settings.
   5. Free daily limit reached: "Review today's mistakes" and notes instead of an upgrade wall. Today's mistakes were
      already counted today (the server counts a question once a day), so reviewing them uses no new questions.
      The website still shows a small "See plans" link; the Play app shows none (store mode). */
(function () {
  'use strict';
  const esc = (s) => (typeof jfEsc === 'function' ? jfEsc(s) : String(s == null ? '' : s));
  const $ = (id) => document.getElementById(id);

  /* ── 1. Sign-in: email / username behind one link ── */
  window.jfAuthMore = function () {
    const box = $('auth-more'), btn = $('auth-more-btn');
    if (!box) return;
    const open = box.style.display === 'none';
    box.style.display = open ? 'block' : 'none';
    if (btn) { btn.setAttribute('aria-expanded', String(open)); btn.textContent = open ? 'Hide email and username sign-in' : 'Use email or username instead'; }
    if (open) { const f = $('si-username'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {} }
  };

  /* ── 2. Welcome screen ── */
  let warm = null;
  // The real set-up work (track bank, counts, PYQs mixed into practice), started as soon as the class is picked.
  window.jfWarmStart = function () {
    if (warm) return warm;
    const track = typeof jfTrack === 'function' ? jfTrack() : 'JEE';
    warm = Promise.resolve(typeof jfEnsureTrackBank === 'function' ? jfEnsureTrackBank(track) : true)
      .then((ok) => {
        try { if (typeof jfRenderTrackCard === 'function') jfRenderTrackCard(); if (typeof jfUpdateCountTexts === 'function') jfUpdateCountTexts(); } catch (e) {}
        return typeof jfLoadPracticePyq === 'function' ? Promise.resolve(jfLoadPracticePyq(track)).then(() => ok, () => ok) : ok;
      })
      .catch(() => false);
    warm.then((ok) => { if (!ok) warm = null; });   // offline: try again on the next tap
    return warm;
  };
  window.jfWelcomeStart = async function () {
    const b = $('ob-start-10');
    if (b) { b.disabled = true; b.textContent = 'Getting your questions ready…'; }
    const ok = await jfWarmStart();
    if (!ok) {
      if (b) { b.disabled = false; b.textContent = 'Start your first 10 questions →'; }
      showToast('Could not load the questions. Check your internet and try again.', 'warn');
      return;
    }
    showMainApp();
    if (typeof jfStartDaily === 'function') await jfStartDaily();
  };
  window.jfWelcomeLater = function () { showMainApp(); };

  /* ── 3. Home: "Today's 10" is the one main action ── */
  function todayState() {
    const date = typeof jfISTDate === 'function' ? jfISTDate() : new Date().toISOString().slice(0, 10);
    const day = (typeof jfDailyState === 'function' ? jfDailyState() : {})[date];
    const total = day && day.ids ? day.ids.length : 10;
    const done = day && day.done ? Math.min(day.done.length, total) : 0;
    return { total, done, correct: (day && day.correct) || 0 };
  }
  function renderToday10() {
    const el = $('jf-today10');
    if (!el) return;
    const t = todayState(), finished = t.done >= t.total;
    const track = typeof jfTrack === 'function' ? jfTrack() : 'JEE';
    const short = (typeof JF_TRACKS !== 'undefined' && JF_TRACKS[track] && JF_TRACKS[track].short) || track;
    const pct = Math.round((t.done / t.total) * 100);
    const title = finished ? 'Today\'s 10 done ✓' : t.done ? 'Continue today\'s 10' : 'Start today\'s 10';
    const sub = finished ? t.correct + ' of ' + t.total + ' right · tap to practise more'
      : t.done ? (t.total - t.done) + ' left · same set for every ' + short + ' student today'
      : 'Same set for every ' + short + ' student today';
    el.innerHTML = '<button class="jfx-daily jf-t10" id="jf-t10-btn" data-onclick="' + (finished ? 'switchTab(\'practice\')' : 'jfStartDaily()') + '">' +
      '<div class="jfx-daily-ring" style="--p:' + pct + '"><b>' + t.done + '/' + t.total + '</b></div>' +
      '<div class="jfx-daily-txt"><span class="jfx-daily-k">TODAY\'S 10 · ' + esc(new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })) + '</span>' +
      '<b>' + title + '</b><span>' + esc(sub) + '</span></div><span class="jfx-daily-go">›</span></button>';
  }
  window.jfRenderToday10 = renderToday10;

  /* ── 4. Profile: optional study setup + cloud backup ── */
  const TARGETS = {
    JEE: [['', 'Not set'], ['top100', 'Top 100 AIR'], ['top1000', 'Top 1K AIR'], ['top5000', 'Top 5K AIR'], ['top10000', 'Top 10K AIR']],
    NEET: [['', 'Not set'], ['680+', '680+ (AIIMS)'], ['650-680', '650–680 (Govt MBBS)'], ['600-650', '600–650 (State)'], ['below600', 'Below 600']]
  };
  const LEVELS = [['class11', 'Class 11'], ['class12', 'Class 12'], ['dropper', 'Repeater / Dropper']];
  const HOURS = [['', 'Not set'], ['1-2', '1–2 hrs'], ['3-4', '3–4 hrs'], ['5-6', '5–6 hrs'], ['7-8', '7–8 hrs'], ['9+', '9+ hrs']];
  const SOURCES = [['', 'Skip'], ['youtube', 'YouTube'], ['friend', 'Friend / Classmate'], ['instagram', 'Instagram'], ['google', 'Google Search'], ['teacher', 'Teacher / Coaching'], ['other', 'Other']];
  const sel = (id, label, opts, val) => '<label style="display:block;font-size:12px;font-weight:700;color:var(--text3);margin:12px 0 6px;">' + label + '</label>' +
    '<select class="inp" id="' + id + '" style="margin:0;">' + opts.map(([v, t]) => '<option value="' + esc(v) + '"' + (String(val || '') === v ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select>';
  window.jfOpenSetupSheet = function () {
    const p = (typeof profile === 'object' && profile) || {};
    const neet = p.exam === 'NEET';
    _jfSheet('jf-setup-sheet',
      '<div style="font-size:17px;font-weight:800;color:var(--text);margin-bottom:4px;">My study setup</div>' +
      '<div style="font-size:13px;color:var(--text3);line-height:1.5;">All optional except your name and class. The target exam is changed in Settings.</div>' +
      '<label style="display:block;font-size:12px;font-weight:700;color:var(--text3);margin:12px 0 6px;">Name</label>' +
      '<input class="inp" id="jf-setup-name" maxlength="60" style="margin:0;" value="' + esc(p.name || '') + '"/>' +
      sel('jf-setup-level', 'Class', LEVELS, p.level || 'class12') +
      sel('jf-setup-target', neet ? 'Target NEET score' : 'Target JEE rank', TARGETS[neet ? 'NEET' : 'JEE'], p.target) +
      sel('jf-setup-hours', 'Daily study hours', HOURS, p.studyHours) +
      sel('jf-setup-source', 'How did you hear about JEEForge?', SOURCES, p.source) +
      '<div id="jf-setup-err" style="color:var(--danger);font-size:12px;margin-top:6px;"></div>' +
      '<button class="btn-primary" style="margin-top:14px;" data-onclick="jfSaveSetup()">Save</button>' +
      '<button style="width:100%;margin-top:8px;padding:10px;border:none;background:none;color:var(--text3);font-weight:700;cursor:pointer;" data-onclick="document.getElementById(\'jf-setup-sheet\').remove()">Cancel</button>');
    const sh = $('jf-setup-sheet'); if (sh) { sh.firstElementChild.style.maxHeight = '92vh'; sh.firstElementChild.style.overflowY = 'auto'; }
  };
  window.jfSaveSetup = function () {
    const v = (id) => (($(id) || {}).value || '').trim();
    const name = (typeof _jfCleanName === 'function' ? _jfCleanName(v('jf-setup-name')) : v('jf-setup-name').slice(0, 60));
    if (!name) { $('jf-setup-err').textContent = 'Enter your name.'; return; }
    profile.name = name;
    profile.level = v('jf-setup-level') || profile.level;
    profile.target = v('jf-setup-target') || undefined;
    profile.studyHours = v('jf-setup-hours') || undefined;
    profile.source = v('jf-setup-source') || undefined;
    LS.set('jf_profile', profile);
    const un = window._currentUsername || (getSession() && getSession().username);
    if (un) { localStorage.setItem('jf_profile_' + un, JSON.stringify(profile)); try { saveUserData(un); } catch (e) {} }
    const sh = $('jf-setup-sheet'); if (sh) sh.remove();
    try { updateHeader(); renderProfile(); } catch (e) {}
    showToast('Saved.', 'success');
  };

  // Cloud backup needs a date of birth (and a parent's OK under 18) — DPDP Act; see jfCheckConsent in app.js.
  window.jfRenderBackupRow = function () {
    const el = $('jf-backup-row');
    if (!el) return;
    const c = (typeof _jfConsent !== 'undefined' && _jfConsent) || {};
    if (typeof _jfUser === 'undefined' || !_jfUser || !c.checked) { el.innerHTML = ''; return; }
    let sub, btn = '';
    if (c.allowed) sub = 'On. Your progress is saved to your account.';
    else if (!c.dobSet) { sub = 'Off. Add your date of birth to save your progress to your account.'; btn = '<button id="jf-backup-on" data-onclick="jfShowDobSheet()" style="flex-shrink:0;padding:8px 12px;border-radius:9px;border:none;background:var(--accent);color:#fff;font-size:12px;font-weight:800;cursor:pointer;">Turn on</button>'; }
    else { sub = 'Off until a parent approves (under 18).'; btn = '<button data-onclick="jfShowParentConsentSheet()" style="flex-shrink:0;padding:8px 12px;border-radius:9px;border:1.5px solid var(--accent);background:transparent;color:var(--accent);font-size:12px;font-weight:800;cursor:pointer;">Ask a parent</button>'; }
    el.innerHTML = '<div class="card" style="display:flex;align-items:center;gap:12px;padding:14px 16px;margin-bottom:12px;">' +
      '<span style="font-size:20px;">☁️</span><div style="flex:1;min-width:0;"><div style="font-size:14px;font-weight:700;color:var(--text);">Cloud backup</div>' +
      '<div style="font-size:12px;color:var(--text3);line-height:1.5;">' + esc(sub) + '</div></div>' + btn + '</div>';
  };

  /* ── 5. Free daily limit: review today's mistakes, or read notes ── */
  function todaysMistakes() {
    const today = new Date().toDateString();
    const book = typeof getMistakeBook === 'function' ? getMistakeBook() : [];
    const ids = new Set(book.filter((m) => m && m.lastWrong === today).map((m) => m.id));
    return ids.size ? Q.filter((q) => ids.has(q.id)) : [];
  }
  // The chapter to revise: most mistakes today, else the weakest chapter overall. Free notes cover Physics.
  function notesPick() {
    const today = new Date().toDateString();
    const book = typeof getMistakeBook === 'function' ? getMistakeBook() : [];
    const count = {};
    book.filter((m) => m.lastWrong === today).forEach((m) => { const k = m.subject + '|' + m.chapter; count[k] = (count[k] || 0) + 1; });
    let top = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
    if (!top) { const pt = typeof getMistakePatterns === 'function' ? getMistakePatterns()[0] : null; if (pt) top = pt.subject + '|' + pt.chapter; }
    const [subject, chapter] = (top || '|').split('|');
    const open = subject === 'physics' || (typeof can === 'function' && can('formula_all'));
    return open && chapter ? { subject, chapter } : null;
  }
  window.showPracticeLimitWall = function () {
    if ($('limit-wall')) return;
    const n = todaysMistakes().length, pick = notesPick();
    const pyq = typeof _jfUsageBlocked !== 'undefined' && _jfUsageBlocked && _jfUsageBlocked.limit === 'pyq';
    const lim = typeof FREE_DAILY_LIMIT !== 'undefined' ? FREE_DAILY_LIMIT : 30;
    const div = document.createElement('div');
    div.id = 'limit-wall';
    div.setAttribute('role', 'dialog'); div.setAttribute('aria-label', 'Today\'s free questions are done');
    div.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);backdrop-filter:blur(8px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:24px;';
    const opt = (id, icon, title, sub, fn, primary) => '<button id="' + id + '" data-onclick="' + fn + '" style="display:flex;align-items:center;gap:12px;width:100%;padding:14px;margin-bottom:10px;border-radius:14px;text-align:left;cursor:pointer;font-family:inherit;' +
      (primary ? 'border:none;background:var(--accentGrad);color:#fff;' : 'border:1.5px solid var(--border);background:var(--card2);color:var(--text);') + '">' +
      '<span style="font-size:22px;">' + icon + '</span><span style="flex:1;min-width:0;"><b style="display:block;font-size:15px;font-weight:800;">' + esc(title) + '</b>' +
      '<span style="display:block;font-size:12px;opacity:.8;margin-top:2px;">' + esc(sub) + '</span></span></button>';
    div.innerHTML = '<div style="background:var(--card);border-radius:24px;padding:28px 20px 20px;max-width:380px;width:100%;animation:popIn 0.3s cubic-bezier(.34,1.56,.64,1);">' +
      '<div style="text-align:center;font-size:44px;margin-bottom:8px;">🎯</div>' +
      '<div style="text-align:center;font-size:20px;font-weight:800;color:var(--text);margin-bottom:6px;">Today\'s free questions are done</div>' +
      '<div style="text-align:center;font-size:13px;color:var(--text3);line-height:1.6;margin-bottom:18px;">' +
        (pyq ? 'You have used today\'s free previous-year questions.' : 'You have used your ' + esc(lim) + ' free questions for today.') + ' New ones unlock at midnight. Until then:</div>' +
      (n ? opt('lw-review', '🔁', 'Review today\'s mistakes (' + n + ')', 'Try them again. They don\'t use new questions.', 'jfReviewToday()', true)
         : '<div style="text-align:center;font-size:13px;font-weight:700;color:var(--success);margin-bottom:12px;">No mistakes today. Well done! 🎉</div>') +
      opt('lw-notes', '📖', pick ? 'Read notes: ' + pick.chapter : 'Read chapter notes', pick ? 'Formulas for the chapter you missed most' : 'Formulas and key points, chapter by chapter', 'jfLimitNotes()', !n) +
      '<button id="lw-close" data-onclick="document.getElementById(\'limit-wall\').remove()" style="width:100%;padding:12px;background:none;border:none;color:var(--text3);font-size:14px;font-weight:700;cursor:pointer;">Done for today</button>' +
      (typeof JF_IS_PLAY_BUILD !== 'undefined' && JF_IS_PLAY_BUILD ? '' : '<button class="jf-web-only" id="lw-plans" data-onclick="document.getElementById(\'limit-wall\').remove();showUpgradeSheet(null)" style="display:block;margin:2px auto 0;background:none;border:none;color:var(--accent);font-size:12px;font-weight:700;cursor:pointer;text-decoration:underline;">Need more questions a day? See plans</button>') +
      '</div>';
    document.body.appendChild(div);
  };
  window.jfReviewToday = function () {
    const w = $('limit-wall'); if (w) w.remove();
    const pool = todaysMistakes();
    if (!pool.length) { showToast('No mistakes to review today.', 'info'); return; }
    try { stopTimer(); } catch (e) {}
    jfStartQuizSet(pool.map(shuffleQuestion), 'review_today');
  };
  window.jfLimitNotes = function () {
    const w = $('limit-wall'); if (w) w.remove();
    try { stopTimer(); } catch (e) {}
    const pick = notesPick();
    switchTab('notes');
    if (!pick) return;
    setTimeout(() => {   // best effort: scroll to the chapter if its heading is on the page
      const want = pick.chapter.toLowerCase().slice(0, 14);
      const nc = $('notes-content'); if (!nc) return;
      const hit = [...nc.querySelectorAll('div,button,h3,h4,summary')].find((el) => el.children.length < 4 && (el.textContent || '').toLowerCase().includes(want));
      if (hit) hit.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }, 350);
  };
  // The review set ends with a short summary instead of looping (and never builds a new pool).
  function finishReview() {
    const s = (typeof sesStats !== 'undefined' && sesStats) || { correct: 0, total: 0 };
    try { stopTimer(); } catch (e) {}
    try { _saveSessionRecord(); } catch (e) {}
    currentDiff = null;
    const pq = $('practice-quiz'), pe = $('practice-empty');
    if (pq) pq.style.display = 'none';
    if (pe) pe.style.display = 'block';
    try { jfRenderPracticeHub(); } catch (e) {}
    jfSheet('jfx-review-done', '<div class="jfx-done"><div class="jfx-done-ring" style="--p:' + (s.total ? Math.round(s.correct / s.total * 100) : 0) + '"><b>' + s.correct + '/' + s.total + '</b></div>' +
      '<div class="jfx-h1" style="text-align:center;">Review done</div><div class="jfx-sub" style="text-align:center;margin-bottom:14px;">' +
      (s.total && s.correct === s.total ? 'All fixed. New questions unlock at midnight.' : 'The ones you missed stay in your Mistake Book. New questions unlock at midnight.') + '</div>' +
      '<button class="btn-primary" data-onclick="document.getElementById(\'jfx-review-done\').remove()">Done</button></div>');
  }
  const origNext = window.nextQuestion;
  if (typeof origNext === 'function') window.nextQuestion = function () {
    if (currentDiff === 'review_today' && qIdx >= quizPool.length - 1) { finishReview(); return; }
    return origNext.apply(this, arguments);
  };

  /* ── wiring ── */
  ['renderHome', 'switchTab'].forEach((fn) => {
    const o = window[fn]; if (typeof o !== 'function') return;
    window[fn] = function (tab) {
      const r = o.apply(this, arguments);
      if (fn === 'renderHome' || tab === 'home') { try { renderToday10(); } catch (e) {} }
      return r;
    };
  });
  const origProfile = window.renderProfile;
  if (typeof origProfile === 'function') window.renderProfile = function () {
    const r = origProfile.apply(this, arguments);
    try { jfRenderBackupRow(); } catch (e) {}
    return r;
  };
  // Today's 10 progress changes as questions are answered; refresh the Home card after each daily answer.
  const origStats = window.updateStatsFor;
  if (typeof origStats === 'function') window.updateStatsFor = function () {
    const r = origStats.apply(this, arguments);
    if (currentDiff === 'daily') { try { renderToday10(); } catch (e) {} }
    return r;
  };
})();
