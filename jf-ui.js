/* ═══════════════════════════════════════════════════════════════
   JEEForge v7.1 — UI layer (loaded after jf-exam.js)
   1. Pricing window: Free · Basic · Pro · Max × Monthly / Quarterly / Half-yearly / Yearly / Exam pass
   2. Practice hub: daily practice, topic tests, sectional tests, mocks, PYQs, most-asked topics, flashcards
   3. Flip flashcards
   Colours come only from the existing theme variables and JF_PLAN_STYLE / SYLLABUS colours.
   ═══════════════════════════════════════════════════════════════ */

/* ── 1. PRICING WINDOW ─────────────────────────────────────────── */
/* v7.9 pricing: Free · Plus · Pro, monthly or as an exam pass (this season / next season), + Parent add-on. */
const JF_TERMS_ORDER = ['monthly', 'exam_pass', 'exam_pass_next', 'yearly'];
const JF_TERM_MONTHS = { monthly: 1, yearly: 12 };
let _jfPlanTerm = null, _jfPlanCur = 'free';
function jfPlanTerms(cfg) {
  return JF_TERMS_ORDER.filter((t) => jfTermOpen(t, cfg) &&
    Object.keys(cfg.plans).some((id) => cfg.plans[id].prices && cfg.plans[id].prices[t]));
}
function jfTermMonths(cfg, t) {
  if (t === 'exam_pass' || t === 'exam_pass_next') return Math.max(1, Math.round((jfPassEnd(t, cfg) - Date.now()) / (30.44 * 86400000)));
  return JF_TERM_MONTHS[t] || 1;
}
/* v8.0: a price to show. Website: from plans.config.json (paise). Android app: from Google Play (jf-native.js sets
   window.jfPlayPrice). Returns { text, value, fmt } (value in rupees, fmt(n) formats rupees), { loading: true }, or null
   (not sold here). */
function jfPriceOf(pid, term, paise) {
  if (typeof window.jfPlayPrice === 'function') return window.jfPlayPrice(pid, term);
  return paise ? { text: jfRupees(paise), value: paise / 100, fmt: (v) => jfRupees(Math.round(v * 100)) } : null;
}
function jfPriceBtn(label, pr) {
  return !pr ? '<button class="jfx-plan-cta ghost" disabled>Not available in the app yet</button>'
    : pr.loading ? '<button class="jfx-plan-cta ghost" disabled>Loading price…</button>' : null;
}
function jfTillDate(t, cfg) { return new Date(jfPassEnd(t, cfg)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); }
/* Parent add-on card: weekly parent report + college list, bought on top of Plus or Pro. */
function jfAddonHTML(cfg, term) {
  const id = 'parent', a = (cfg.addons || {})[id];
  if (!a) return '';
  const price = (a.prices || {})[term], pr = price ? jfPriceOf(id, term, price) : null;
  const plan = _jfPlanCur, need = a.requires || 'basic';
  const included = (a.includedWith || []).includes(plan);
  const eligible = !included && jfPlanRank(plan) >= jfPlanRank(need) && !(typeof _jfPlan !== 'undefined' && _jfPlan && _jfPlan.term === 'trial');
  const feats = (a.features || []).map((f) => JF_FEATURE_LABEL[f]).filter(Boolean);
  let cta;
  if (included) cta = '<div class="jfx-plan-free">✓ Included in your ' + jfEsc(jfPlanName(plan)) + ' plan</div>';
  else if (jfAddonActive(id)) cta = '<div class="jfx-plan-free">✓ Active until ' + new Date(_jfAddons[id].expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) + '</div>' +
    (price && eligible && pr && !pr.loading ? '<button class="jfx-plan-parent" data-onclick="initiateRazorpayPayment(\'' + id + '\',\'' + term + '\')">Extend · ' + pr.text + '</button>' : '');
  else if (!price) cta = '<div class="jfx-plan-free">Not sold for this option. Pick monthly or an exam pass.</div>';
  else if (eligible && jfPriceBtn('', pr)) cta = jfPriceBtn('', pr);
  else if (eligible) cta = '<button class="jfx-plan-cta" style="background:#0F766E" id="jfx-addon-buy" data-onclick="initiateRazorpayPayment(\'' + id + '\',\'' + term + '\')">Add for ' + pr.text + '</button>' +
    '<button class="jfx-plan-parent" data-onclick="jfAskParent(\'' + id + '\',\'' + term + '\')">Ask a parent to pay</button>';
  else cta = '<button class="jfx-plan-cta ghost" disabled>Needs ' + jfEsc(jfPlanName(need)) + ' or Pro first</button>';
  return '<div class="jfx-plan jfx-addon" id="jfx-addon-parent" style="--pc:#0F766E"><div class="jfx-plan-top" style="background:linear-gradient(135deg,#CCFBF1,#99F6E4)">' +
    '<div class="jfx-plan-name">👪 ' + jfEsc(a.name) + '</div><div class="jfx-plan-tag2">For parents: add to Plus or Pro</div>' +
    (price && pr ? '<div class="jfx-plan-price">+' + (pr.loading ? '…' : pr.text) + '<small> / ' + (term === 'monthly' ? 'month' : 'till ' + jfTillDate(term, cfg)) + '</small></div>' : '') +
    '</div><ul class="jfx-plan-list">' + feats.map((x) => '<li>' + jfEsc(x) + '</li>').join('') + '</ul>' + cta + '</div>';
}
function jfPlanPerks(cfg, pid) {
  const lim = cfg.limits[pid] || {}, out = [];
  out.push(lim.questionsPerDay == null ? 'Unlimited practice questions' : lim.questionsPerDay + ' practice questions a day');
  out.push(lim.pyqPerDay == null ? 'Unlimited previous-year questions' : lim.pyqPerDay + ' previous-year questions a day');
  out.push(lim.mocksPerMonth == null ? 'Every mock test in every series' : lim.mocksPerMonth + ' full mock test' + (lim.mocksPerMonth > 1 ? 's' : '') + ' a month');
  out.push(lim.aiDoubtsPerDay + ' AI doubts a day');
  if (lim.mistakeBookMax != null) out.push('Mistake book: last ' + lim.mistakeBookMax + ' mistakes');
  return out;
}
function jfPlansHTML(cur) {
  const cfg = JF_PLAN_CONFIG;
  _jfPlanCur = cur || 'free';
  if (!cfg) return '<div id="jfx-plans" class="jfx-plans"><div class="jfx-loading"><span class="jfx-spin"></span>Loading plans…</div></div>';
  const terms = jfPlanTerms(cfg);
  const term = terms.includes(_jfPlanTerm) ? _jfPlanTerm : (terms.includes('exam_pass') ? 'exam_pass' : terms[0]);
  _jfPlanTerm = term;
  // Plans with no prices (Max) are no longer sold; they show only to people who have them.
  const ids = Object.keys(cfg.plans).filter((id) => cfg.plans[id].rank === 0 || Object.keys(cfg.plans[id].prices || {}).length || id === cur)
    .sort((a, b) => cfg.plans[a].rank - cfg.plans[b].rank);
  const curRank = jfPlanRank(_jfPlanCur);
  const tabs = '<div class="jfx-seg jfx-term-seg" role="tablist" aria-label="Billing period">' + terms.map((t) =>
    '<button role="tab" aria-selected="' + (t === term) + '" class="' + (t === term ? 'on' : '') + '" data-onclick="jfSetPlanTerm(\'' + t + '\')">' + jfTermLabel(t, cfg) + '</button>').join('') + '</div>';
  const months = jfTermMonths(cfg, term);
  const cards = ids.map((pid, i) => {
    const p = cfg.plans[pid], st = JF_PLAN_STYLE[pid] || JF_PLAN_STYLE.free;
    const price = p.prices ? p.prices[term] : null;
    const isFree = p.rank === 0;
    if (!isFree && !price) return '';
    const isCur = pid === _jfPlanCur, lower = p.rank < curRank;
    const own = Object.keys(cfg.features).filter((f) => cfg.features[f] === pid && JF_FEATURE_LABEL[f] && !JF_FEATURE_NOT_BUILT.has(f)).map((f) => JF_FEATURE_LABEL[f]);
    const prev = i > 0 ? cfg.plans[ids[i - 1]].name : null;
    const pr = isFree ? null : jfPriceOf(pid, term, price);
    const mpr = (!isFree && term !== 'monthly' && p.prices && p.prices.monthly) ? jfPriceOf(pid, 'monthly', p.prices.monthly) : null;
    const save = (pr && pr.value && mpr && mpr.value) ? Math.round((1 - pr.value / (mpr.value * months)) * 100) : 0;
    let cta;
    if (isCur) cta = '<button class="jfx-plan-cta ghost" disabled>✓ Your current plan</button>';
    else if (isFree) cta = '<div class="jfx-plan-free">Free forever · no card needed</div>';
    else if (lower) cta = '<button class="jfx-plan-cta ghost" disabled>Included in your plan</button>';
    else if (jfPriceBtn('', pr)) cta = jfPriceBtn('', pr);
    else cta = '<button class="jfx-plan-cta" style="background:' + st.color + '" data-onclick="initiateRazorpayPayment(\'' + pid + '\',\'' + term + '\')">Get ' + jfEsc(p.name) + ' · ' + pr.text + '</button>' +
      '<button class="jfx-plan-parent" data-onclick="jfAskParent(\'' + pid + '\',\'' + term + '\')">Ask a parent to pay</button>';
    return '<div class="jfx-plan' + (pid === 'pro' ? ' pop' : '') + (isCur ? ' cur' : '') + '" style="--pc:' + st.color + '">' +
      (pid === 'pro' && !isCur ? '<div class="jfx-plan-tag">Most complete</div>' : '') +
      '<div class="jfx-plan-top" style="background:' + st.bg + '"><div class="jfx-plan-name">' + st.icon + ' ' + jfEsc(p.name) + '</div>' + jfPlanTagline(pid) +
      (isFree ? '<div class="jfx-plan-price">₹0</div><div class="jfx-plan-sub">forever</div>'
        : '<div class="jfx-plan-price">' + (!pr ? '—' : pr.loading ? '…' : pr.text) + '<small> / ' + (term === 'exam_pass' || term === 'exam_pass_next' ? 'till ' + jfTillDate(term, cfg) : term === 'yearly' ? 'year' : 'month') + '</small></div>' +
          '<div class="jfx-plan-sub">' + (months > 1 && pr && pr.value ? '≈ ' + pr.fmt(pr.value / months) + ' a month' : 'billed once') + (save > 0 ? ' · <b>save ' + save + '%</b>' : '') + '</div>') +
      '</div><ul class="jfx-plan-list">' +
      (prev && !isFree ? '<li class="all">Everything in ' + jfEsc(prev) + ', plus:</li>' : '') +
      jfPlanPerks(cfg, pid).map((x) => '<li>' + jfEsc(x) + '</li>').join('') +
      own.map((x) => '<li>' + jfEsc(x) + '</li>').join('') + '</ul>' + cta + '</div>';
  }).join('');
  // comparison table
  const lim = (pid, k, unit) => { const v = (cfg.limits[pid] || {})[k]; return v == null ? '∞' : v + (unit || ''); };
  const rows = [['Practice questions / day', 'questionsPerDay'], ['PYQs / day', 'pyqPerDay'], ['Full mocks / month', 'mocksPerMonth'], ['AI doubts / day', 'aiDoubtsPerDay']]
    .map((r) => '<tr><td>' + r[0] + '</td>' + ids.map((id) => '<td>' + lim(id, r[1]) + '</td>').join('') + '</tr>').join('') +
    Object.keys(cfg.features).filter((f) => JF_FEATURE_LABEL[f]).map((f) => '<tr><td>' + jfEsc(JF_FEATURE_LABEL[f]) + '</td>' +
      ids.map((id) => '<td>' + (jfIsAddon(cfg.features[f])
        ? (((cfg.addons[cfg.features[f]] || {}).includedWith || []).includes(id) ? '<span class="yes">✓</span>' : cfg.plans[id].rank >= jfPlanRank((cfg.addons[cfg.features[f]] || {}).requires || 'basic') ? '<span class="no">add-on</span>' : '<span class="no">—</span>')
        : (cfg.plans[id].rank >= jfPlanRank(cfg.features[f]) ? '<span class="yes">✓</span>' : '<span class="no">—</span>')) + '</td>').join('') + '</tr>').join('');
  const compare = '<details class="jfx-compare"><summary>Compare all features</summary><div class="jfx-compare-wrap"><table><thead><tr><th></th>' +
    ids.map((id) => '<th style="color:' + (JF_PLAN_STYLE[id] || {}).color + '">' + jfEsc(cfg.plans[id].name) + '</th>').join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div></details>';
  return '<div id="jfx-plans" class="jfx-plans">' + tabs + '<div class="jfx-plan-grid">' + cards + '</div>' + jfAddonHTML(cfg, term) + compare +
    '<p class="jfx-plan-note">' + (typeof window.jfPlayPrice === 'function'
      ? 'Paid through Google Play. One payment, no auto-renewal: monthly gives 30 days, an exam pass lasts until the date shown. Upgrading from Plus to Pro turns your unused days into extra Pro days.'
      : 'One-time payment, no auto-renewal. An exam pass lasts until the date shown. Upgrading from Plus to Pro credits your unused days.' +
        (cfg._static ? ' The amount is confirmed at checkout.' : '')) + '</p></div>';
}
/* What each plan means for the student's exam (same prices; Pro is the 'Main + Advanced' plan for JEE). */
function jfPlanTagline(pid) {
  const ex = (typeof profile !== 'undefined' && profile && profile.exam) || 'JEE_MAIN';
  const T = ex === 'NEET'
    ? { free: 'Start NEET practice', basic: 'NEET complete: unlimited practice, all NEET PYQs, drills & analytics', pro: 'For top ranks: all mocks, concept notes, rank estimate, mock review + JEE Physics & Chemistry PYQs', max: 'Everything + college list & parent reports' }
    : { free: 'Start JEE practice', basic: 'JEE Main complete: unlimited practice, all JEE Main PYQs, drills & analytics', pro: 'For top ranks: JEE Advanced, all mocks, concept notes, rank estimate, mock review', max: 'Everything + college list & parent reports' };
  return T[pid] ? '<div class="jfx-plan-tag2">' + jfEsc(T[pid]) + '</div>' : '';
}
function jfSetPlanTerm(t) {
  _jfPlanTerm = t;
  const el = document.getElementById('jfx-plans');
  if (el) el.outerHTML = (window._jfPlansCore || jfPlansHTML)(_jfPlanCur);
}
function openPlans() { showUpgradeSheet(null); }

/* ── 2. PRACTICE HUB ───────────────────────────────────────────── */
function jfExamNow() { return (typeof profile !== 'undefined' && profile && ['JEE_MAIN', 'JEE_ADV', 'NEET'].includes(profile.exam)) ? profile.exam : 'JEE_MAIN'; }
function jfISTDate(d) { const t = new Date((d || Date.now()) + 5.5 * 3600000); return t.toISOString().slice(0, 10); }
function jfDailyState() { return LS.get('jf_daily_set', {}) || {}; }

/* Daily practice: 10 questions, the same for everyone on the same track that day (IST). */
function jfDailyIds(date) {
  const exam = jfExamNow(), track = jfExamTrack(exam);
  const per = track === 'NEET' ? { physics: 3, chemistry: 3, biology: 4 } : { physics: 3, chemistry: 3, mathematics: 4 };
  const ids = [];
  Object.keys(per).forEach((s) => {
    const pool = Q.filter((q) => q.s === s && !q.pyq && jfIsChoice(getQType(q)) && jfInExamFor(q, exam) && (q.d === 'medium' || q.d === 'hard')).sort((a, b) => a.id - b.id);
    jfSeedShuffle(pool, jfHash('daily|' + date + '|' + track + '|' + s)).slice(0, per[s]).forEach((q) => ids.push(q.id));
  });
  // two real previous-year questions in every daily set (replacing two bank questions)
  const pyqs = Q.filter((q) => q.pyq && jfInExamFor(q, exam) && jfIsChoice(getQType(q))).sort((a, b) => a.id - b.id);
  if (pyqs.length) { const pick = jfSeedShuffle(pyqs, jfHash('dailypyq|' + date + '|' + track)).slice(0, 2); ids.splice(ids.length - pick.length, pick.length, ...pick.map((q) => q.id)); }
  return ids;
}
async function jfStartDaily() {
  await jfEnsureTrackBank(jfTrack());
  await jfLoadPracticePyq(jfTrack());
  const date = jfISTDate();
  const st = jfDailyState();
  if (!st[date]) { st[date] = { ids: jfDailyIds(date), done: [], correct: 0 }; }
  Object.keys(st).sort().slice(0, -30).forEach((k) => delete st[k]);
  LS.set('jf_daily_set', st);
  const day = st[date];
  const byId = new Map(Q.map((q) => [q.id, q]));
  let pool = day.ids.map((id) => byId.get(id)).filter(Boolean);
  const left = pool.filter((q) => !day.done.includes(q.id));
  if (left.length) pool = left;
  jfStartQuizSet(pool.map(shuffleQuestion), 'daily');
}
function jfStartQuizSet(pool, mode) {
  if (!pool.length) { showToast('No questions here yet', 'warn'); return; }
  quizPool = pool; qIdx = 0; currentDiff = mode;
  quizQ = quizPool[0]; chosen = null; showSol = false;
  sesStats = { correct: 0, total: 0 };
  switchTabSilent('practice');
  renderQuiz();
  startTimer(TIMER_TABLE[quizQ.d || 'medium']);
}
/* Record answers for the daily set; end finite sets with a summary instead of looping. */
(function () {
  const origStats = window.updateStatsFor;
  if (typeof origStats === 'function') {
    window.updateStatsFor = function (correct, q) {
      try {
        if (currentDiff === 'daily' && q) {
          const st = jfDailyState(), day = st[jfISTDate()];
          if (day && day.ids.includes(q._origId || q.id) && !day.done.includes(q._origId || q.id)) { day.done.push(q._origId || q.id); if (correct) day.correct++; LS.set('jf_daily_set', st); }
        }
      } catch (e) {}
      return origStats.apply(this, arguments);
    };
  }
  const origNext = window.nextQuestion;
  if (typeof origNext === 'function') {
    window.nextQuestion = function () {
      if (['daily', 'topicp', 'pyq', 'mostasked'].includes(currentDiff) && qIdx >= quizPool.length - 1) { stopTimer(); jfFinishSet(); return; }
      return origNext.apply(this, arguments);
    };
  }
  const origTab = window.switchTab;
  if (typeof origTab === 'function') {
    window.switchTab = function (tab) {
      const r = origTab.apply(this, arguments);
      if (tab === 'practice') jfRenderPracticeHub();
      return r;
    };
  }
})();
function jfFinishSet() {
  const mode = currentDiff;
  const s = sesStats || { correct: 0, total: 0 };
  try { _saveSessionRecord(); } catch (e) {}
  const pq = document.getElementById('practice-quiz'), pe = document.getElementById('practice-empty');
  if (pq) pq.style.display = 'none';
  if (pe) pe.style.display = 'block';
  currentDiff = null;
  jfRenderPracticeHub();
  const label = mode === 'daily' ? 'Daily practice' : mode === 'pyq' ? 'PYQ set' : 'Topic practice';
  jfSheet('jfx-set-done', '<div class="jfx-done"><div class="jfx-done-ring" style="--p:' + (s.total ? Math.round(s.correct / s.total * 100) : 0) + '"><b>' + s.correct + '/' + s.total + '</b></div>' +
    '<div class="jfx-h1" style="text-align:center;">' + label + ' complete 🎉</div><div class="jfx-sub" style="text-align:center;margin-bottom:14px;">' +
    (mode === 'daily' ? 'Come back tomorrow for a new set. Your streak counts it.' : 'Review mistakes in the Mistake Book, or try a timed test.') + '</div>' +
    '<button class="btn-primary" data-onclick="document.getElementById(\'jfx-set-done\').remove()">Done</button></div>');
}

function jfRenderPracticeHub() {
  const pe = document.getElementById('practice-empty');
  if (!pe) return;
  const exam = jfExamNow(), track = jfExamTrack(exam);
  const date = jfISTDate(), day = jfDailyState()[date];
  const doneN = day ? day.done.length : 0, total = day ? day.ids.length : 10;
  const streak = (() => { const st = jfDailyState(); let n = 0; for (let i = 0; i < 60; i++) { const d = jfISTDate(Date.now() - i * 86400000); const x = st[d]; if (x && x.done.length >= x.ids.length) n++; else if (i > 0) break; } return n; })();
  const pct = Math.round(doneN / total * 100);
  const tile = (icon, title, sub, onclick, cls) => '<button class="jfx-tile ' + (cls || '') + '" data-onclick="' + onclick + '"><span class="jfx-tile-ico">' + icon + '</span><b>' + title + '</b><span>' + sub + '</span></button>';
  const big = (icon, title, sub, onclick, id) => '<button class="jfx-big" id="' + id + '" data-onclick="' + onclick + '"><span class="jfx-big-ico">' + icon + '</span><span class="jfx-big-t"><b>' + title + '</b><span>' + jfEsc(sub) + '</span></span><span class="jfx-next-go">›</span></button>';
  const mistakes = (typeof getMistakeBook === 'function' ? getMistakeBook() : []).length;
  const c = jfBankCounts();
  pe.style.textAlign = 'left'; pe.style.padding = '4px 0 20px';
  pe.innerHTML =
    '<div class="jfx-hub-head"><div><div class="jfx-h1">Practice</div><div class="jfx-sub">' + JF_EXAM_LABEL[exam] + ' · ' + jfFmt(c[track]) + ' questions</div></div>' +
    '<button class="jfx-chip" data-onclick="openExamChange()">Change exam</button></div>' +
    '<button class="jfx-daily" data-onclick="jfStartDaily()">' +
      '<div class="jfx-daily-ring" style="--p:' + pct + '"><b>' + doneN + '/' + total + '</b></div>' +
      '<div class="jfx-daily-txt"><span class="jfx-daily-k">DAILY PRACTICE · ' + new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) + '</span>' +
      '<b>' + (doneN >= total ? 'Done for today ✓' : doneN ? 'Continue today\'s 10' : 'Today\'s 10 questions') + '</b>' +
      '<span>Same set for every ' + JF_TRACKS[track].short + ' student today' + (streak ? ' · 🔥 ' + streak + '-day streak' : '') + '</span></div><span class="jfx-daily-go">›</span></button>' +
    // v7.9 (IMPROVEMENTS "Next"): three big choices; everything else under "More".
    '<div class="jfx-search"><input id="jfx-search" type="search" autocomplete="off" placeholder="Search a chapter or topic, e.g. projectile" aria-label="Search a chapter or topic" data-oninput="jfPracticeSearch(this.value)"/><div id="jfx-search-res" aria-live="polite"></div></div>' +
    '<div class="jfx-h2">What do you want to do?</div><div class="jfx-big3">' +
      big('📚', 'Practise a chapter', 'Any chapter · untimed, answer after each', 'jfOpenTopicPicker()', 'jfx-big-ch') +
      big('📝', 'Take a test', 'Mini mock (15 Q · 30 min), full mocks, papers', 'jfOpenTestPicker()', 'jfx-big-test') +
      big('🔁', 'Revise mistakes', mistakes ? mistakes + ' question' + (mistakes === 1 ? '' : 's') + ' to fix' : 'Nothing yet. Wrong answers land here', 'openMistakeBook()', 'jfx-big-mb') +
    '</div><details class="jfx-more"><summary>More ways to practise</summary><div class="jfx-tiles">' +
      tile('🎯', 'Adaptive practice', 'Difficulty grows with you', 'openDiffModal()') +
      tile('💪', 'Weak-chapter drill', 'Your 3 weakest chapters', 'jfWeakDrill()') +
      tile('🧩', 'Sectional test', 'One subject, exam pattern', 'jfOpenSectional()') +
      tile('📜', 'Previous year papers', 'Practise or take as a test', 'openPYQScreen()') +
      tile('🔥', 'Most asked topics', 'Chapters PYQs repeat most', 'jfOpenMostAsked()') +
      tile('🃏', 'Flashcards', 'Flip-to-recall formulas', 'jfOpenFlashPicker()') +
    '</div></details>';
}
/* "Take a test": mini mock first, then the longer formats. */
function jfOpenTestPicker() {
  const exam = jfExamNow();
  const row = (icon, t, sub, fn, id) => '<button class="jfx-next" id="' + id + '" data-onclick="' + fn + '"><span class="jfx-next-i">' + icon + '</span><span class="jfx-next-t"><b>' + t + '</b><span>' + sub + '</span></span><span class="jfx-next-go">›</span></button>';
  jfSheet('jfx-testpick', '<div class="jfx-h1">📝 Take a test</div><div class="jfx-sub" style="margin-bottom:12px;">Timed, with the real marking. Results show what to do next.</div><div class="jfx-next3">' +
    row('⚡', 'Mini mock', '15 questions · ' + (exam === 'JEE_ADV' && jfAdvUnlocked() ? '45' : '30') + ' minutes · real marking', 'jfStartMini()', 'tp-mini') +
    row('📘', 'Full mock test', 'Full length, real exam pattern', "document.getElementById('jfx-testpick').remove();openMockSetup(null,'" + exam + "')", 'tp-full') +
    row('🧩', 'Sectional test', 'One subject, exam pattern', "document.getElementById('jfx-testpick').remove();jfOpenSectional()", 'tp-sec') +
    row('📚', 'Topic test', 'One chapter · 15 questions', "document.getElementById('jfx-testpick').remove();jfOpenTopicPicker()", 'tp-topic') +
    row('📜', 'Previous year paper', 'Real papers · official answers', "document.getElementById('jfx-testpick').remove();openPYQScreen()", 'tp-pyq') +
    '</div><button class="jfx-btn2" data-onclick="document.getElementById(\'jfx-testpick\').remove()">Close</button>').style.zIndex = 8000;
}
/* Search: chapter names, and questions whose text or key idea mentions the words (a "topic"). */
let _jfSearchT = null;
function jfPracticeSearch(v) {
  clearTimeout(_jfSearchT);
  _jfSearchT = setTimeout(() => jfPracticeSearchNow(v), 180);
}
async function jfPracticeSearchNow(v) {
  const box = document.getElementById('jfx-search-res'); if (!box) return;
  const qy = String(v || '').trim().toLowerCase();
  if (qy.length < 2) { box.innerHTML = ''; return; }
  const exam = jfExamNow(), track = jfExamTrack(exam);
  if (!window.JF_BANKS[track]) { box.innerHTML = '<div class="jfx-sub">Loading questions…</div>'; await jfEnsureTrackBank(track); }
  const words = qy.split(/\s+/).filter(Boolean);
  const has = (t) => { t = String(t || '').toLowerCase(); return words.every((w) => t.includes(w)); };
  const chs = [];
  JF_TRACKS[track].subjects.forEach((subj) => jfTopicChapters(subj, exam).forEach((x) => { if (has(x.name)) chs.push({ subj, ch: x.ch, name: x.name, n: x.n }); }));
  const hits = Q.filter((q) => JF_TRACKS[track].subjects.includes(q.s) && jfInExamFor(q, exam) && jfIsChoice(getQType(q)) && (has(q.q) || has(q.con) || has(q.t)));
  const enc = (ch) => encodeURIComponent(ch).replace(/'/g, '%27');
  box.innerHTML = (chs.length || hits.length) ? '<div class="jfx-chlist">' +
    chs.slice(0, 6).map((x) => '<div class="jfx-ch"><div class="jfx-ch-t"><b>' + jfEsc(x.name) + '</b><span>' + jfEsc(JF_SUBJ_NAME[x.subj]) + ' · ' + x.n + ' questions</span></div>' +
      '<button class="jfx-chip" data-onclick="jfTopicPractice(\'' + x.subj + '\',\'' + enc(x.ch) + '\')">Practise</button>' +
      '<button class="jfx-chip on" data-onclick="jfTopicTest(\'' + x.subj + '\',\'' + enc(x.ch) + '\')">Test</button></div>').join('') +
    (hits.length ? '<button class="jfx-next" id="jfx-search-topic" data-onclick="jfSearchPractice(\'' + enc(qy) + '\')"><span class="jfx-next-i">🔎</span><span class="jfx-next-t"><b>' +
      jfFmt(hits.length) + ' question' + (hits.length === 1 ? '' : 's') + ' about “' + jfEsc(qy) + '”</b><span>Practise ' + Math.min(20, hits.length) + ' of them now</span></span><span class="jfx-next-go">›</span></button>' : '') +
    '</div>' : '<div class="jfx-sub" style="padding:8px 2px;">Nothing found for “' + jfEsc(qy) + '”. Try a chapter name or a shorter word.</div>';
}
function jfSearchPractice(enc) {
  const qy = decodeURIComponent(enc).toLowerCase(), words = qy.split(/\s+/).filter(Boolean);
  const has = (t) => { t = String(t || '').toLowerCase(); return words.every((w) => t.includes(w)); };
  const exam = jfExamNow(), track = jfExamTrack(exam);
  const pool = Q.filter((q) => JF_TRACKS[track].subjects.includes(q.s) && jfInExamFor(q, exam) && jfIsChoice(getQType(q)) && (has(q.q) || has(q.con) || has(q.t)));
  if (!pool.length) { showToast('No questions found.', 'info'); return; }
  jfStartQuizSet(fisherShuffle(pool).slice(0, 20).map(shuffleQuestion), 'topicp');
}
function jfOpenSectional() {
  const exam = jfExamNow();
  const first = JF_SERIES.find((s) => s.exam === exam && /_(PHY|CHE|MAT|BIO)$/.test(s.id));
  openMockSetup(first ? first.id : null, exam);
}

/* Topic picker → chapter → untimed practice or timed topic test */
let _jfTopicSubj = null;
/* v8.1: chapters are the OFFICIAL syllabus chapters (q.c, jf-syllabus.js) with their topics (q.t); questions without a
   tag (some previous-year questions are images) keep their old chapter name. Key "c:<id>" = official chapter. */
function jfChKey(q) { return q.c && window.JF_SYL && JF_SYL.chapters[q.c] ? 'c:' + q.c : q.ch; }
function jfChName(key) { return /^c:/.test(key) && window.JF_SYL && JF_SYL.chapters[key.slice(2)] ? JF_SYL.chapters[key.slice(2)].n : key; }
function jfTopicChapters(subj, exam) {
  const m = {}, tp = {}, py = {};
  Q.forEach((q) => {
    if (q.s !== subj || !jfInExamFor(q, exam) || !jfIsChoice(getQType(q))) return;
    const k = jfChKey(q);
    m[k] = (m[k] || 0) + 1;
    if (q.pyq) py[k] = (py[k] || 0) + 1;
    if (q.t) { tp[k] = tp[k] || {}; tp[k][q.t] = (tp[k][q.t] || 0) + 1; }
  });
  const order = (window.JF_SYL && JF_SYL.order[subj]) || [];
  const rank = (k) => { const i = /^c:/.test(k) ? order.indexOf(k.slice(2)) : -1; return i < 0 ? 1e4 : i; };
  return Object.keys(m).filter((k) => m[k] >= (/^c:/.test(k) ? 1 : 5))
    .sort((a, b) => rank(a) - rank(b) || jfChName(a).localeCompare(jfChName(b)))
    .map((ch) => {
      const syl = /^c:/.test(ch) && JF_SYL.chapters[ch.slice(2)];
      const names = syl ? Object.keys(syl.t) : [];
      const topics = Object.keys(tp[ch] || {}).sort((a, b) => (names.indexOf(a) < 0 ? 1e4 : names.indexOf(a)) - (names.indexOf(b) < 0 ? 1e4 : names.indexOf(b)))
        .map((t) => ({ t, n: tp[ch][t] }));
      return { ch, name: jfChName(ch), n: m[ch], pyq: py[ch] || 0, topics };
    });
}
const _jfEnc = (v) => encodeURIComponent(v).replace(/'/g, '%27');
function jfTopicPool(subj, ch, topic, exam) {
  return Q.filter((q) => q.s === subj && jfChKey(q) === ch && (!topic || q.t === topic) && jfInExamFor(q, exam) && jfIsChoice(getQType(q)));
}
function jfTopicPracticeT(subj, enc, tenc) {
  const pool = jfTopicPool(subj, decodeURIComponent(enc), decodeURIComponent(tenc), jfExamNow());
  const o = document.getElementById('jfx-topic'); if (o) o.remove();
  if (!pool.length) { showToast('No questions on this topic yet.', 'info'); return; }
  jfStartQuizSet(fisherShuffle(pool).slice(0, 20).map(shuffleQuestion), 'topicp');
}
async function jfOpenTopicPicker(subj) {
  const exam = jfExamNow();
  await jfEnsureTrackBank(jfExamTrack(exam));
  await jfLoadPracticePyq(jfExamTrack(exam));
  const subs = JF_TRACKS[jfExamTrack(exam)].subjects;
  _jfTopicSubj = subj || _jfTopicSubj || subs[0];
  if (!subs.includes(_jfTopicSubj)) _jfTopicSubj = subs[0];
  const chs = jfTopicChapters(_jfTopicSubj, exam);
  const html = '<div class="jfx-h1">📚 Chapters and topics</div><div class="jfx-sub" style="margin-bottom:10px;">Official ' + jfEsc(JF_EXAM_LABEL[exam]) + ' chapters. Practise untimed with solutions, take a timed 15-question test, or open the topics.</div>' +
    '<div class="jfx-seg">' + subs.map((s) => '<button class="' + (s === _jfTopicSubj ? 'on' : '') + '" data-onclick="jfOpenTopicPicker(\'' + s + '\')">' + JF_SUBJ_NAME[s] + '</button>').join('') + '</div>' +
    '<div class="jfx-chlist">' + chs.map((x) => {
      const enc = _jfEnc(x.ch);
      const tps = x.topics.filter((t) => t.t !== 'Mixed');
      return '<div class="jfx-ch"><div class="jfx-ch-t"><b>' + jfEsc(x.name) + '</b><span>' + x.n + ' questions' + (x.pyq ? ' · <em class="jfx-hot">' + x.pyq + ' from past papers</em>' : '') + '</span></div>' +
        '<button class="jfx-chip" data-onclick="jfTopicPractice(\'' + _jfTopicSubj + '\',\'' + enc + '\')">Practise</button>' +
        '<button class="jfx-chip on" data-onclick="jfTopicTest(\'' + _jfTopicSubj + '\',\'' + enc + '\')">Test</button>' +
        (tps.length ? '<details class="jfx-topics"><summary>' + tps.length + ' topic' + (tps.length === 1 ? '' : 's') + '</summary>' + tps.map((t) =>
          '<button class="jfx-topic-row" data-onclick="jfTopicPracticeT(\'' + _jfTopicSubj + '\',\'' + enc + '\',\'' + _jfEnc(t.t) + '\')"><span>' + jfEsc(t.t) + '</span><b>' + t.n + '</b></button>').join('') + '</details>' : '') +
        '</div>';
    }).join('') + '</div>';
  jfSheet('jfx-topic', html).style.zIndex = 8000;
}
function jfTopicPractice(subj, enc) {
  const pool = jfTopicPool(subj, decodeURIComponent(enc), null, jfExamNow());
  const o = document.getElementById('jfx-topic'); if (o) o.remove();
  jfStartQuizSet(fisherShuffle(pool).slice(0, 20).map(shuffleQuestion), 'topicp');
}
function jfTopicTest(subj, enc) {
  const done = jfSeriesDone();
  let n = 1; while (done['TOPIC#' + subj + '#' + enc + '#' + n]) n++;
  const o = document.getElementById('jfx-topic'); if (o) o.remove();
  jfConfirmTest('TOPIC#' + subj + '#' + enc + '#' + n);
}
/* Called by jfGetTest for TOPIC# keys (see jf-exam.js hook below). */
function jfBuildTopicTest(key) {
  const parts = key.split('#'), subj = parts[1], ch = decodeURIComponent(parts[2]), n = parseInt(parts[3], 10) || 1;
  const exam = jfExamNow();
  const pool = jfSeedShuffle(jfTopicPool(subj, ch, null, exam).sort((a, b) => a.id - b.id), jfHash('topic|' + subj + '|' + ch));
  const size = Math.min(15, pool.length);
  if (size < 5) return null;
  const start = ((n - 1) * size) % pool.length;
  const pick = pool.slice(start, start + size).concat(pool.slice(0, Math.max(0, start + size - pool.length)));
  const mk = exam === 'JEE_ADV' ? JF_MK.advS : JF_MK.main;
  const chN = jfChName(ch);
  const sec = { name: JF_SUBJ_ABBR[subj], label: chN, subject: subj, type: 'mcq', count: pick.length, marking: mk };
  return {
    key, series: 'TOPIC', exam, track: jfExamTrack(exam), label: 'Topic test · ' + chN + ' #' + n, time: Math.max(10, Math.round(pick.length * (exam === 'NEET' ? 1 : 2))), rankable: false,
    sections: [sec],
    questions: pick.map((q) => Object.assign(jfSeedOpts(q, jfHash(key + q.id)), { _section: 0, _sectionType: 'mcq', _sectionLabel: chN, _marking: mk, _origId: q.id }))
  };
}
(function () {
  const orig = window.jfGetTest;
  window.jfGetTest = async function (key) {
    if (String(key).indexOf('TOPIC#') === 0) { await jfEnsureTrackBank(jfTrack()); return jfBuildTopicTest(key); }
    return orig.apply(this, arguments);
  };
})();

/* Most asked: chapters counted across every verified PYQ paper of the exam. */
async function jfMostAskedMap(exam) {
  const idx = await jfPyqIndex(), m = {};
  (idx.papers || []).filter((p) => p.exam === exam).forEach((p) => {
    Object.keys(p.chapters || {}).forEach((k) => { m[k] = (m[k] || 0) + p.chapters[k]; });
  });
  return m;
}
async function jfOpenMostAsked() {
  const exam = jfExamNow();
  const idx = await jfPyqIndex();
  const papers = (idx.papers || []).filter((p) => p.exam === exam);
  const m = await jfMostAskedMap(exam);
  const rows = Object.keys(m).filter((k) => !/\|General$/.test(k)).map((k) => ({ k, n: m[k], s: k.split('|')[0], ch: k.split('|').slice(1).join('|') })).sort((a, b) => b.n - a.n);
  const max = rows.length ? rows[0].n : 1;
  const html = '<div class="jfx-h1">🔥 Most asked topics</div><div class="jfx-sub" style="margin-bottom:12px;">' + JF_EXAM_LABEL[exam] + ' · counted from ' + papers.length + ' verified paper' + (papers.length === 1 ? '' : 's') +
    ' (' + papers.reduce((a, p) => a + p.count, 0) + ' questions). The list sharpens as more papers are added.</div>' +
    (rows.length ? rows.slice(0, 40).map((r) => '<button class="jfx-heat" data-onclick="jfPracticeMostAsked(\'' + r.s + '\',\'' + encodeURIComponent(r.ch).replace(/'/g, '%27') + '\')"><span class="jfx-heat-t"><b>' + jfEsc(r.ch) + '</b><span>' + JF_SUBJ_NAME[r.s] + ' · ' + r.n + ' question' + (r.n > 1 ? 's' : '') + '</span></span><span class="jfx-heat-bar"><i style="width:' + Math.round(r.n / max * 100) + '%"></i></span></button>').join('')
      : '<div class="jfx-note">No verified papers for ' + JF_EXAM_LABEL[exam] + ' yet. Switch exam in the Mock sheet tabs to see JEE Advanced.</div>');
  jfSheet('jfx-most', html).style.zIndex = 8000;
}
async function jfPracticeMostAsked(subj, enc) {
  const ch = decodeURIComponent(enc), exam = jfExamNow();
  const idx = await jfPyqIndex();
  const pool = [];
  for (const p of (idx.papers || []).filter((x) => x.exam === exam)) { try { (await jfLoadPaper(p.id)).questions.forEach((q) => { if (q.s === subj && q.ch === ch) pool.push(q); }); } catch (e) {} }
  const o = document.getElementById('jfx-most'); if (o) o.remove();
  jfStartQuizSet(pool, 'mostasked');
}

/* ── 3. FLIP FLASHCARDS ────────────────────────────────────────── */
function jfOpenFlashPicker() {
  const subs = JF_TRACKS[jfTrack()].subjects.filter((s) => NOTES[s]);
  const html = '<div class="jfx-h1">🃏 Flashcards</div><div class="jfx-sub" style="margin-bottom:12px;">Read the prompt, recall the formula, tap to flip. Swipe right if you knew it, left to see it again.</div>' +
    '<div class="jfx-tiles">' + subs.map((s) => '<button class="jfx-tile" data-onclick="document.getElementById(\'jfx-fcpick\').remove();openFlashcards(\'' + s + '\',null)"><span class="jfx-tile-ico">' + ((SYLLABUS[s] || {}).icon || '📘') + '</span><b>' + JF_SUBJ_NAME[s] + '</b><span>' +
      (NOTES[s] || []).reduce((a, t) => a + ((t && t.formulas) || []).filter((f) => f && f.f).length, 0) + ' cards</span></button>').join('') + '</div>';
  jfSheet('jfx-fcpick', html).style.zIndex = 8000;
}
/* Front = prompt ("v = ?" or the formula's name); back = the formula. */
function jfFcPrompt(card) {
  const f = String(card.formula || '');
  const named = f.match(/^([A-Za-z][A-Za-z '’()\-/]{2,40}?)\s{2,}(.+)$/);
  if (named) return { prompt: named[1].trim(), answer: named[2].trim() };
  const eq = f.indexOf('=');
  if (eq > 0 && eq < 28) return { prompt: f.slice(0, eq).trim() + ' = ?', answer: f };
  return { prompt: 'Recall the formula', answer: f };
}
let _jfFcFlipped = false;
function jfFcRender(card) {
  const display = document.getElementById('fc-card-display');
  if (!display) return;
  _jfFcFlipped = false;
  const pa = jfFcPrompt(card);
  const col = (SYLLABUS[_fcSubject] || {}).color || 'var(--accent)';
  display.className = 'fc-card jfx-flip';
  display.style.borderColor = 'transparent';
  display.setAttribute('role', 'button'); display.setAttribute('tabindex', '0');
  display.setAttribute('aria-label', 'Flashcard. Tap to flip.');
  display.innerHTML = '<div class="jfx-flip-in" id="jfx-flip-in">' +
    '<div class="jfx-face jfx-front" style="--fc:' + col + '"><div class="jfx-face-k">' + jfEsc(card.chapter) + (card.section ? ' · ' + jfEsc(card.section) : '') + '</div>' +
      (card.isKey ? '<div class="jfx-face-key">⭐ Key formula</div>' : '') +
      '<div class="jfx-face-q">' + jfMath(pa.prompt, true) + '</div><div class="jfx-face-hint">Tap to flip ↻</div></div>' +
    '<div class="jfx-face jfx-back" style="--fc:' + col + '"><div class="jfx-face-k">' + jfEsc(card.chapter) + '</div><div class="jfx-face-a jf-mathbox">' + jfMath(pa.answer) + '</div>' +
      '<div class="jfx-face-hint">Knew it? Swipe right or tap “Got it”.</div></div></div>';
  display.onclick = () => jfFcFlip();
  display.onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); jfFcFlip(); } else if (e.key === 'ArrowRight') fcGotIt(); else if (e.key === 'ArrowLeft') fcSkip(); };
  let x0 = null;
  display.ontouchstart = (e) => { x0 = e.touches[0].clientX; };
  display.ontouchend = (e) => {
    if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) < 60) return;
    display.classList.add(dx > 0 ? 'out-r' : 'out-l');
    setTimeout(() => { display.classList.remove('out-r', 'out-l'); dx > 0 ? fcGotIt() : fcSkip(); }, 180);
  };
}
function jfFcFlip() {
  _jfFcFlipped = !_jfFcFlipped;
  const el = document.getElementById('jfx-flip-in');
  if (!el) return;
  el.classList.remove('anim-f', 'anim-b'); void el.offsetWidth;
  el.classList.add(_jfFcFlipped ? 'anim-f' : 'anim-b');
  el.classList.toggle('flipped', _jfFcFlipped);
  try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) {}
}

function jfInitUI() { try { jfRenderPracticeHub(); } catch (e) {} }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', jfInitUI); else setTimeout(jfInitUI, 0);

/* ── 4. WHY JEEFORGE: landing showcase, feature tour, upgrade hero ──
   Every number is computed from the real data. No rankings, results or "best" claims. */
function jfFacts() {
  const z = window.JF_BANK_SIZES || {}, bank = (z.COMMON || 0) + (z.JEE || 0) + (z.NEET || 0);
  const idx = JF_PYQ_INDEX || { papers: [] };
  const pyq = (idx.papers || []).reduce((a, p) => a + (p.count || 0), 0);
  const full = (idx.papers || []).filter((p) => p.complete !== false).length;
  const years = [...new Set((idx.papers || []).map((p) => p.year))].sort();
  const by = (ex) => { const ps = (idx.papers || []).filter((p) => p.exam === ex), ys = [...new Set(ps.map((p) => p.year))].sort();
    return { n: ps.reduce((a, p) => a + (p.count || 0), 0), yr: !ys.length ? '' : ys.length === 1 ? String(ys[0]) : (ys.length < ys[ys.length - 1] - ys[0] + 1 ? ys.length + ' years, ' : '') + ys[0] + '–' + ys[ys.length - 1] }; };
  return { bank, pyq, total: bank + pyq, papers: (idx.papers || []).length, full, years, main: by('JEE_MAIN'), adv: by('JEE_ADV'), neet: by('NEET') };
}
async function jfRenderLanding() {
  const el = document.getElementById('jfx-landing');
  if (!el) return;
  await jfPyqIndex();
  const f = jfFacts();
  const yr = f.years.length ? f.years[0] + '–' + f.years[f.years.length - 1] : '';
  el.innerHTML = '<div class="jfx-land">' +
    '<div class="jfx-land-h">Practise exactly like the real exam.</div>' +
    '<div class="jfx-land-s">JEE Main · JEE Advanced · NEET UG — one app, your own track.</div>' +
    '<div class="jfx-land-stats"><div><b>' + jfFmt(f.total) + '</b><span>questions</span></div><div><b>' + jfFmt(f.pyq) + '</b><span>real PYQs' + (yr ? ' ' + yr : '') + '</span></div><div><b>3</b><span>exams, real marking</span></div></div>' +
    '<button class="jfx-land-btn" data-onclick="jfOpenTour(0)">See what\'s inside →</button>' +
    '<a class="jfx-land-btn jf-web-only" href="/plans" style="display:block;text-align:center;text-decoration:none;margin-top:8px;">Plans &amp; pricing →</a></div>';
}
const JF_TOUR = [
  { k: 'pyq', icon: '📜', t: 'Real exam papers, official answers',
    b: (f) => [jfFmt(f.pyq) + ' real exam questions (set by the NTA and the IITs): JEE Main ' + jfFmt(f.main.n) + ' (' + f.main.yr + '), JEE Advanced ' + jfFmt(f.adv.n) + ' (' + f.adv.yr + '), NEET ' + jfFmt(f.neet.n) + ' (' + f.neet.yr + ')', 'Answers: the official key where we have it, otherwise the key printed in published solutions booklets — never guessed', 'Take ' + f.full + ' complete papers as timed tests with the original marking', '🔥 Most-asked chapters highlighted on every question'] },
  { k: 'mock', icon: '📝', t: 'Mock tests that behave like the real one',
    b: () => ['Mock series for JEE Main, JEE Advanced and NEET UG', 'Real marking: negatives, JEE Advanced partial marks, numericals, matching lists', 'Tests in a series never repeat a question', 'Phone died mid-test? Resume exactly where you stopped'] },
  { k: 'practice', icon: '🎯', t: 'Practise every way you need',
    b: () => ['Daily 10: a fresh set every morning, with a streak', 'Topic tests for any chapter, timed or untimed', 'Sectional tests, adaptive practice, flip flashcards', 'Mistake book: every wrong answer comes back until you get it'] },
  { k: 'analysis', icon: '📊', t: 'See exactly where you lose marks',
    b: () => ['Review every question with the right answer and solution', 'Why you got it wrong: silly mistake, concept gap, time', 'Time-sink chapters and section-wise marks after each mock', 'Study plan counting down to your exam date'] },
  { k: 'start', icon: '🚀', t: 'Start free. Upgrade only if it helps.',
    b: () => ['Free plan forever: daily practice, topic tests, sectional tests', 'Try every Pro feature free for 7 days — no card needed', 'One-time payment, no auto-renewal', 'Works offline once loaded — practise anywhere'] }
];
let _jfTourI = 0;
async function jfOpenTour(i) {
  await jfPyqIndex();
  _jfTourI = i || 0;
  let o = document.getElementById('jfx-tour');
  if (!o) { o = document.createElement('div'); o.id = 'jfx-tour'; o.className = 'jfx-tour'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Why JEEForge'); document.body.appendChild(o); }
  const f = jfFacts(), s = JF_TOUR[_jfTourI], last = _jfTourI === JF_TOUR.length - 1;
  const loggedIn = typeof _jfUser !== 'undefined' && !!_jfUser;
  o.innerHTML = '<div class="jfx-tour-card"><button class="jfx-tour-x" aria-label="Close" data-onclick="jfCloseTour()">✕</button>' +
    '<div class="jfx-tour-art jfx-art-' + s.k + '" aria-hidden="true">' + jfTourArt(s.k, f) + '</div>' +
    '<div class="jfx-tour-ico">' + s.icon + '</div><div class="jfx-tour-t">' + jfEsc(s.t) + '</div>' +
    '<ul class="jfx-tour-b">' + s.b(f).map((x) => '<li>' + jfEsc(x) + '</li>').join('') + '</ul>' +
    '<div class="jfx-tour-dots">' + JF_TOUR.map((_, k) => '<i class="' + (k === _jfTourI ? 'on' : '') + '" data-onclick="jfOpenTour(' + k + ')"></i>').join('') + '</div>' +
    (last
      ? (loggedIn && getUserPlanV5() === 'free' && !JF_IS_PLAY_BUILD ? '<button class="btn-primary" data-onclick="jfCloseTour();jfStartTrial()">Start 7-day Pro trial — free</button><button class="jfx-btn2" data-onclick="jfCloseTour();showUpgradeSheet(null)">See plans</button>' : '') +
        '<button class="jfx-btn2" data-onclick="jfCloseTour()">' + (loggedIn ? 'Start practising' : 'Create my free account') + '</button>'
      : '<button class="btn-primary" data-onclick="jfOpenTour(' + (_jfTourI + 1) + ')">Next →</button><button class="jfx-btn2" data-onclick="jfCloseTour()">Skip</button>') +
    '</div>';
  let x0 = null;
  o.ontouchstart = (e) => { x0 = e.touches[0].clientX; };
  o.ontouchend = (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (dx < -60 && !last) jfOpenTour(_jfTourI + 1); else if (dx > 60 && _jfTourI > 0) jfOpenTour(_jfTourI - 1); };
}
function jfCloseTour() { const o = document.getElementById('jfx-tour'); if (o) o.remove(); LS.set('jf_tour_seen', 1); }
function jfTourArt(k, f) {
  if (k === 'pyq') return '<div class="ja-paper"><div class="ja-l w80"></div><div class="ja-l w60"></div><div class="ja-opts"><span>A</span><span class="ok">B ✓</span><span>C</span><span>D</span></div><div class="ja-tag">🔥 Most asked</div></div>';
  if (k === 'mock') return '<div class="ja-mock"><div class="ja-timer">2:59:58</div><div class="ja-grid">' + Array.from({ length: 15 }, (_, i) => '<i class="' + (i % 4 === 0 ? 'm' : i % 3 === 0 ? '' : 'a') + '"></i>').join('') + '</div><div class="ja-mk">+4 · partial · −2</div></div>';
  if (k === 'practice') return '<div class="ja-tiles"><span>🎯</span><span>📚</span><span>🧩</span><span>🃏</span><span>🔁</span><span>📅</span></div>';
  if (k === 'analysis') return '<div class="ja-bars"><i style="height:70%"></i><i style="height:45%"></i><i style="height:85%"></i><i style="height:30%"></i><i style="height:60%"></i></div>';
  return '<div class="ja-start"><b>₹0</b><span>Free forever</span><em>7-day Pro trial</em></div>';
}
/* v7.8 (IMPROVEMENTS #1): the tour no longer opens by itself. It lives in Profile → Settings → "What can JEEForge do?". */
/* Upgrade window hero: what paying unlocks, in real numbers. */
(function () {
  const orig = window.jfPlansHTML;
  window._jfPlansCore = orig;
  window.jfPlansHTML = function (cur) {
    const f = jfFacts();
    const hero = '<div class="jfx-up-hero"><div class="jfx-up-h">Everything you need, nothing you don\'t</div>' +
      '<div class="jfx-up-row"><div><b>' + jfFmt(f.pyq) + '</b><span>real PYQs</span></div><div><b>∞</b><span>practice (Plus)</span></div><div><b>All</b><span>mock series (Pro)</span></div><div><b>' + (((JF_PLAN_CONFIG || {}).limits || {}).pro || {}).aiDoubtsPerDay + '</b><span>AI doubts/day (Pro)</span></div></div>' +
      '<div class="jfx-up-s">One-time payment · no auto-renewal · start free</div>' +
      '<button class="jfx-chip" data-onclick="closeUpgradeSheet();jfOpenTour(0)">Why JEEForge? Take the 30-second tour</button></div>';
    return hero + orig.apply(this, arguments);
  };
})();
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', jfRenderLanding); else setTimeout(jfRenderLanding, 0);

/* Adaptive practice: real PYQs are mixed in, capped at ~40% of the pool so the practice bank still gets used. */
(function () {
  const orig = window.buildPool;
  if (typeof orig !== 'function') return;
  window.buildPool = function () {
    const pool = orig.apply(this, arguments) || [];
    const pyq = pool.filter((q) => q.pyq), bank = pool.filter((q) => !q.pyq);
    if (!pyq.length || !bank.length) return pool;
    const cap = Math.ceil(bank.length * 0.67);
    if (pyq.length <= cap) return pool;
    return fisherShuffle(bank.concat(fisherShuffle(pyq).slice(0, cap)));
  };
})();

/* ── 5. THREE EXAM SECTIONS + PYQ MIX ─────────────────────────── */
/* v7.5.2 — the exam is fixed at sign-up. JEE Main users practise JEE Main only (Advanced PYQs need Pro), JEE Advanced users get Main + Advanced,
   NEET users get NEET only (JEE Physics/Chemistry PYQs need Pro). One correction is allowed for a wrong pick at sign-up. */
function jfExamChangesLeft() { return (typeof profile === 'undefined' || !profile.examSetAt) ? 1 : Math.max(0, 1 - (profile.examChanges || 0)); }
function jfRequestExamChange(ex) {
  if (typeof profile === 'undefined' || profile.exam === ex) return;
  const cur = JF_EXAM_LABEL[profile.exam] || profile.exam, nxt = JF_EXAM_LABEL[ex] || ex;
  const m = document.getElementById('exam-change-modal'); if (m) m.style.display = 'none';
  if (jfExamChangesLeft() <= 0) { showToast('Your exam is fixed to ' + cur + '. Write to support if you need help.', 'warn'); return; }
  if (!confirm('Switch your exam from ' + cur + ' to ' + nxt + '?\n\nYou can change your exam only once, to fix a wrong pick at sign-up. After this, your account stays on ' + nxt + '.')) return;
  // v7.6: the server records the change first (DB rules allow exactly one). Only then does the app switch.
  if (typeof jfWriteServerExam !== 'function' || typeof _jfUser === 'undefined' || !_jfUser) { showToast('Connect to the internet and sign in to change your exam.', 'warn'); return; }
  jfWriteServerExam(ex, 1).then(() => {
    profile.examChanges = 1;
    jfSetExam(ex, true);
  }, async () => {
    const rec = typeof jfFetchServerExam === 'function' ? await jfFetchServerExam() : null;
    if (rec === null) { showToast('Could not reach the server. Check your connection and try again.', 'warn'); return; }
    if (rec && rec.exam !== profile.exam) { profile.examChanges = rec.changes; jfSetExam(rec.exam, true); return; }
    if (rec) profile.examChanges = rec.changes;
    showToast('Your exam is fixed to ' + cur + '. Write to support if you need help.', 'warn');
  });
}
async function jfSetExam(ex, confirmed) {
  if (typeof profile === 'undefined' || profile.exam === ex) return;
  if (profile.examSetAt && !confirmed) { jfRequestExamChange(ex); return; }
  const ok = await jfEnsureTrackBank(jfExamTrack(ex));
  if (!ok) { showToast('Could not load questions. Check your connection.', 'warn'); return; }
  if (typeof _jfChangeExamRaw === 'function') _jfChangeExamRaw(ex); else { profile.exam = ex; LS.set('jf_profile', profile); }
  try { const _un = window._currentUsername || (getSession() && getSession().username); if (_un) localStorage.setItem('jf_profile_' + _un, JSON.stringify(profile)); LS.set('jf_profile', profile); if (typeof _jfMarkDirty === 'function') _jfMarkDirty(); } catch (e) {}
  try { stopTimer(); } catch (e) {}
  currentDiff = null; { const pq = document.getElementById('practice-quiz'), pe = document.getElementById('practice-empty'); if (pq) pq.style.display = 'none'; if (pe) pe.style.display = 'block'; }
  await jfLoadPracticePyq(jfExamTrack(ex));
  try { jfRenderTrackCard(); jfUpdateCountTexts(); } catch (e) {}
  jfRenderPracticeHub();
  showToast('Now preparing for ' + JF_EXAM_LABEL[ex], 'success');
}
function jfSetMix(key, on) {
  const s = LS.get('jf_pyq_mix', {}) || {};
  if (on && (key === 'mainAdv' || key === 'neetJee') && !jfAdvUnlocked()) { jfRequire('pyq_jee_advanced'); return; }
  s[key] = !!on; LS.set('jf_pyq_mix', s);
  const after = () => { jfRenderPracticeHub(); showToast(on ? 'Added to your practice' : 'Removed from your practice', 'info'); };
  if (key === 'neetJee' && on) jfLoadPracticePyq('JEE_PC').then(after); else after();
}
function jfExamPillHTML(ex) {
  const scope = ex === 'JEE_ADV' ? 'JEE Main + Advanced questions' : ex === 'NEET' ? 'NEET questions' + (jfAdvUnlocked() ? ' + JEE Physics/Chemistry PYQs (Pro)' : '') : 'JEE Main questions' + (jfAdvUnlocked() ? ' + Advanced PYQs (Pro)' : '');
  return '<div class="jfx-exam-pill"><span class="jfx-exam-pill-ico">' + JF_EXAM_ICON[ex] + '</span><span><b>' + JF_EXAM_LABEL[ex] + '</b><small>🔒 Your exam · ' + scope + '</small></span></div>';
}
function jfPyqCount(exam, s) { return Q.filter((q) => q.pyq && q.pyq.exam === exam && (!s || s.includes(q.s))).length; }
function jfMixCardHTML() {
  const ex = jfExamNow(), mix = jfPyqMix(ex), s = LS.get('jf_pyq_mix', {}) || {};
  const row = (on, locked, title, sub, key) => '<label class="jfx-mix-row' + (locked ? ' fixed' : '') + '"><span><b>' + title + '</b><small>' + sub + '</small></span>' +
    (locked ? '<em>Always on</em>' : '<input type="checkbox" ' + (on ? 'checked' : '') + ' data-onchange="jfSetMix(\'' + key + '\',this.checked)"/>') + '</label>';
  let rows = '';
  if (ex === 'JEE_MAIN') rows = row(true, true, 'JEE Main PYQs', jfFmt(jfPyqCount('JEE_MAIN')) + ' questions', '') +
    row(!!s.mainAdv, false, 'Add JEE Advanced PYQs', (jfAdvUnlocked() ? jfFmt(jfPyqCount('JEE_ADV')) + ' tougher questions' : '🔒 Pro — tougher questions for top ranks'), 'mainAdv');
  else if (ex === 'JEE_ADV') rows = row(true, true, 'JEE Advanced PYQs', (jfAdvUnlocked() ? jfFmt(jfPyqCount('JEE_ADV')) + ' questions' : '🔒 needs Pro'), '') +
    row(true, true, 'JEE Main PYQs', jfFmt(jfPyqCount('JEE_MAIN')) + ' questions for speed and basics', '');
  else rows = row(true, true, 'NEET PYQs', jfFmt(jfPyqCount('NEET')) + ' questions', '') +
    row(!!s.neetJee, false, 'Add JEE Main / Advanced PYQs', (jfAdvUnlocked() ? 'Physics + Chemistry only — great for harder practice' : '🔒 Pro — JEE Physics + Chemistry PYQs for tougher practice'), 'neetJee');
  return '<div class="jfx-mix"><div class="jfx-h2" style="margin-top:0;">Previous-year questions in your practice</div>' + rows + '</div>';
}
(function () {
  const orig = window.jfRenderPracticeHub;
  window.jfRenderPracticeHub = function () {
    orig.apply(this, arguments);
    const pe = document.getElementById('practice-empty'); if (!pe) return;
    const ex = jfExamNow();
    const seg = jfExamPillHTML(ex);
    const head = pe.querySelector('.jfx-hub-head');
    if (head) { head.insertAdjacentHTML('afterend', seg); const ch = head.querySelector('.jfx-chip'); if (ch) ch.remove(); }
    const tiles = pe.querySelector('.jfx-tiles');
    if (tiles) tiles.insertAdjacentHTML('afterend', jfMixCardHTML());
  };
})();

/* ── v8.1 math text fix: some phones have no font for the combining arrow (a⃗) or ⊥ and show □.
   Draw them with CSS instead, and turn a_z / aᵧ into real subscripts. Text nodes only; no HTML from data. ── */
(function () {
  const NEED = /[⃗⊥ᵧₓ]|[A-Za-z]_[a-z0-9]/;
  const RX = /(\S)⃗|⊥|([A-Za-z])_([a-z0-9])(?=$|[^a-z]|[a-z]_)|ᵧ|ₓ/g;
  const SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, CODE: 0 };
  function fixNode(t) {
    const s = t.nodeValue; if (!s || !NEED.test(s)) return;
    const p = t.parentNode; if (!p || SKIP[p.nodeName] || (p.closest && p.closest('[contenteditable],.jf-vec,.jf-perp'))) return;
    const frag = document.createDocumentFragment(); let last = 0, m; RX.lastIndex = 0; let hit = false;
    while ((m = RX.exec(s))) {
      hit = true; frag.appendChild(document.createTextNode(s.slice(last, m.index))); last = RX.lastIndex;
      const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = txt; return e; };
      if (m[1]) frag.appendChild(el('span', 'jf-vec', m[1]));
      else if (m[0] === '⊥') frag.appendChild(el('span', 'jf-perp', 'T'));
      else if (m[2]) { frag.appendChild(document.createTextNode(m[2])); frag.appendChild(el('sub', '', m[3])); }
      else frag.appendChild(el('sub', '', m[0] === 'ᵧ' ? 'y' : 'x'));
    }
    if (!hit) return;
    frag.appendChild(document.createTextNode(s.slice(last))); p.replaceChild(frag, t);
  }
  function walk(root) {
    if (root.nodeType === 3) return fixNode(root);
    if (root.nodeType !== 1 || SKIP[root.nodeName]) return;
    if (!NEED.test(root.textContent || '')) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const list = []; let n;
    while ((n = w.nextNode())) list.push(n);
    list.forEach(fixNode);
  }
  window.jfFixMath = walk;
  // v8.1 loaders: every spinner element shows the setup art (book pages turning, atom, twinkling stars).
  const LOADER = '<div class="jfx-setup-art jf-ld" aria-hidden="true"><div class="jsa-atom"><b></b><em></em><em></em><em></em></div>' +
    '<div class="jsa-book"><i></i><i></i><i></i></div><span class="jsa-spark s1">✦</span><span class="jsa-spark s2">✦</span><span class="jsa-spark s3">✧</span></div>';
  const LSEL = '.pay-spinner,.auth-g-spin,.jfx-spin,.jfx-obload-ring span';
  function loaders(root) {
    if (!root || root.nodeType !== 1) return;
    const list = root.matches && root.matches(LSEL) ? [root] : [];
    root.querySelectorAll && root.querySelectorAll(LSEL).forEach((e) => list.push(e));
    list.forEach((e) => { if (!e.querySelector('.jf-ld')) e.innerHTML = LOADER; });
  }
  window.jfLoaderHTML = () => '<span class="jfx-spin">' + LOADER + '</span>';
  function start() {
    walk(document.body); loaders(document.body);
    // Batched: changes are collected and fixed once per frame, so typing / timers / big screens stay smooth.
    let q = [], queued = false;
    const flush = () => { queued = false; const list = q; q = []; list.forEach((n) => { if (n.isConnected) { walk(n); loaders(n); } }); };
    new MutationObserver((ms) => {
      for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 || n.nodeType === 3) q.push(n);
      if (q.length && !queued) { queued = true; requestAnimationFrame(flush); }
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();

/* ── v8.1 formulas as written on paper: stacked fractions, real powers/subscripts, √ with a bar, one formula per line.
   jfMath(text, prose): text is our own notes data; output is escaped HTML. prose=true is careful with "/" in words
   (and/or, H₂/Pt, o/p stay as they are). ── */
const JF_SUBS = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9', 'ₐ': 'a', 'ₑ': 'e', 'ₒ': 'o', 'ₓ': 'x', 'ₙ': 'n', 'ᵣ': 'r', 'ᵢ': 'i', 'ⱼ': 'j', 'ₘ': 'm', 'ₚ': 'p', 'ₛ': 's', 'ₜ': 't', 'ₖ': 'k', 'ₗ': 'l', 'ₕ': 'h', 'ᵧ': 'y', '₊': '+', '₋': '−' };
function jfMathCore(s, prose) {
  const esc = (c) => (c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '&' ? '&amp;' : c === '"' ? '&quot;' : c);
  const OPEN = { '(': ')', '[': ']', '{': '}' };
  // 1. parse into chars and bracket groups
  function parse(i, close) {
    const out = [];
    while (i < s.length) {
      const c = s[i];
      if (close && c === close) return [out, i + 1];
      if (OPEN[c]) { const [kids, j] = parse(i + 1, OPEN[c]); if (j === -1) { out.push({ c }); i++; continue; } out.push({ g: c, kids, close: OPEN[c] }); i = j; continue; }
      out.push({ c }); i++;
    }
    return close ? [out, -1] : [out, i];
  }
  const SEP = /[\s=+\-−,;|<>≤≥→⇒⇌±∓:≈~≠∝]/;
  const plain = (nodes) => nodes.map((n) => (n.c != null ? n.c : n.g + plain(n.kids) + n.close)).join('');
  const word = /^[A-Za-z]+$/;
  // 2. render one level
  function render(nodes, noFrac) {
    const it = [];   // items: {h: html, sep: bool, sp: bool, grp: inner html or null, txt}
    const push = (h, extra) => it.push(Object.assign({ h, sep: false, sp: false, grp: null }, extra || {}));
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (n.g) { render.single = false; const inner = render(n.kids, noFrac); if (n.g === '(' && render.single && !noFrac) { push(inner, { fr: true }); continue; } push(esc(n.g) + inner + esc(n.close), { grp: n.g === '(' ? inner : null, txt: plain([n]) }); continue; }
      const c = n.c;
      if ((c === '^' || c === '_') && i + 1 < nodes.length) {
        const nx = nodes[i + 1]; let h = '', j = i + 1;
        if (nx.g) { h = render(nx.kids, true); j = i + 2; }
        else if (c === '^') { while (j < nodes.length && nodes[j].c != null && /[A-Za-z0-9+\-−∫]/.test(nodes[j].c) && !(j > i + 1 && /[+\-−]/.test(nodes[j].c))) h += esc(nodes[j++].c); }
        else { let w = ''; while (j < nodes.length && nodes[j].c != null && /[A-Za-z0-9]/.test(nodes[j].c)) w += nodes[j++].c; if (w.length > 1 && nodes[j] && nodes[j].c === '_') { j -= w.length - 1; w = w[0]; } h = esc(w); }
        if (h && it.length) { it[it.length - 1].h += c === '^' ? '<sup>' + h + '</sup>' : '<sub>' + h + '</sub>'; it[it.length - 1].grp = null; i = j - 1; continue; }
      }
      if (JF_SUBS[c]) { let h = ''; let j = i; while (j < nodes.length && JF_SUBS[nodes[j].c]) h += JF_SUBS[nodes[j++].c]; if (it.length && !it[it.length - 1].sp) { it[it.length - 1].h += '<sub>' + esc(h) + '</sub>'; i = j - 1; continue; } }
      if (c === '⃗' && it.length) { const last = it[it.length - 1]; const m = /^(.*?)((?:&[a-z]+;|.))$/s.exec(last.h); last.h = m ? m[1] + '<span class="jf-vec">' + m[2] + '</span>' : last.h; continue; }
      if (c === '√' && i + 1 < nodes.length && (nodes[i + 1].g || /[A-Za-z0-9]/.test(nodes[i + 1].c || ''))) {
        let inner, j = i + 1;
        if (nodes[j].g) { inner = render(nodes[j].kids, noFrac); j++; } else { let w = ''; while (j < nodes.length && /[A-Za-z0-9.]/.test(nodes[j].c || '')) w += nodes[j++].c; inner = esc(w); }
        push('<span class="jf-sqrt">√<span class="jf-rad">' + inner + '</span></span>'); i = j - 1; continue;
      }
      if (c === '⊥') { push('<span class="jf-perp">T</span>'); continue; }
      if (!prose && c === '*') { push(' × ', { sep: false }); continue; }
      push(esc(c), { sep: SEP.test(c), sp: /\s/.test(c), ch: c });
    }
    if (noFrac) return it.map((x) => x.h).join('');
    // 3. fractions: a/b → stacked
    const relation = (k) => { // prose: only inside a formula-looking stretch (has = or ≥ etc. between ; , separators)
      let a = k, b = k; while (a > 0 && !/[;,:]/.test(it[a - 1].ch || '')) a--; while (b < it.length - 1 && !/[;,]/.test(it[b + 1].ch || '')) b++;
      for (let x = a; x <= b; x++) if (/[=≥≤<>≈∝]/.test(it[x].ch || '')) return true; return false; };
    for (let k = 1; k < it.length - 1; k++) {
      if (it[k].ch !== '/') continue;
      const spaced = it[k - 1].sp && it[k + 1].sp;
      const stop = (x) => x.ch === '/' || (spaced ? x.sep && !x.sp : x.sep);
      let a = k - 1; if (spaced) while (a >= 0 && it[a].sp) a--; let a0 = a; while (a0 >= 0 && !stop(it[a0])) a0--; a0++;
      let b = k + 1; if (spaced) while (b < it.length && it[b].sp) b++; let b1 = b; while (b1 < it.length && !stop(it[b1])) b1++;
      if (a0 > a || b >= b1) continue;
      const N = it.slice(a0, a + 1), D = it.slice(b, b1);
      if (spaced) { while (a0 < a && it[a0].sp) a0++; while (b1 > b && it[b1 - 1].sp) b1--; }
      const N2 = it.slice(a0, a + 1), D2 = it.slice(b, b1); N.length = 0; D.length = 0; N.push(...N2); D.push(...D2);
      if (prose) {
        const nt = N.map((x) => x.txt || x.ch || '').join(''), dt = D.map((x) => x.txt || x.ch || '').join('');
        if (!relation(k)) continue;
        if (word.test(nt) && word.test(dt) && (nt.length > 2 || dt.length > 2)) continue;
      }
      { const U = /^(m|s|kg|g|J|mol|L|K|N|W|C|V|A|h|min|cm|km|Pa|atm|bar|eV|kJ|cal|Hz|mL|dm|T)[²³⁻¹]*$/;
        const tx = (L) => L.map((x) => (x.txt || x.ch || x.h.replace(/<[^>]+>/g, ''))).join('').replace(/[²³⁻¹]/g, '');
        if (U.test(tx(N)) && U.test(tx(D))) continue; }
      const body = (L) => (L.length === 1 && L[0].grp != null ? L[0].grp : L.map((x) => x.h).join(''));
      const fr = { fr: true, h: '<span class="jf-frac"><span class="jf-num">' + body(N) + '</span><span class="jf-den">' + body(D) + '</span></span>', sep: false, sp: false, grp: null };
      it.splice(a0, b1 - a0, fr); k = a0;
    }
    render.single = it.length === 1 && !!it[0].fr;
    return it.map((x) => x.h).join('');
  }
  return render(parse(0, null)[0]);
}
function jfMath(src, prose) {
  const s = String(src == null ? '' : src);
  if (prose) return jfMathCore(s, true);
  // formula box: one formula per line ("; " and " | " start a new line)
  return s.split(/\s*;\s+|\s+\|\s+/).filter(Boolean).map((part) =>
    '<div class="jf-mline">' + jfMathCore(part.replace(/<=/g, '≤').replace(/>=/g, '≥').replace(/!=/g, '≠').replace(/->/g, '→').replace(/(^|[\s=(\[,])-(?=[\s\dA-Za-z(√])/g, '$1−'), false) + '</div>').join('');
}
