/* JEEForge plans / payment website. Prices come from the server (/v1/plans, falls back to /plans.json).
   "Get <plan>" opens the web app's checkout (/?buy=<plan>&term=<term>): sign-in, student details, Razorpay, then the
   "your plan is active — open the JEEForge app" sheet. No payment code lives on this page. */
(function () {
  'use strict';
  const ORDER = ['free', 'basic', 'pro', 'max'];   // v7.9: Max has no prices any more, so it is not shown
  const TERM = { monthly: 'Monthly', yearly: 'Yearly', exam_pass: 'Exam pass', exam_pass_next: 'Exam pass (next year)' };
  const LABEL = {
    all_solutions: 'Step-by-step solutions for every question', formula_all: 'Formula library, all subjects', pyq_jee_main_neet: 'All PYQs for your exam (JEE Main or NEET)',
    chapter_analytics: 'Chapter accuracy', pyq_jee_advanced: 'JEE Advanced section (for JEE Advanced students)', spaced_revision: 'Spaced revision',
    weak_chapter_drills: 'Weak-chapter drills', exam_booster: 'Exam Booster', full_analytics: 'Time, difficulty and weak-chapter analytics',
    weekly_adaptive_plan: 'Countdown study plan to exam day', concept_notes: 'Concept notes for every chapter',
    mock_review_report: 'Mock skip-and-attempt review', percentile_estimate: 'Rank & percentile estimate after mocks',
    college_list: 'College list', replan_after_mock: 'Study plan rebuilt after every mock'
  };
  const TAG = { free: 'Start practising', basic: 'Unlimited practice, solutions, all PYQs for your exam (JEE Advanced too, if you chose it)', pro: 'For top ranks: all mocks, concept notes, in-app rank, college list', max: 'Everything + college list & parent link' };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rupees = (p) => '₹' + Math.round(p / 100).toLocaleString('en-IN');
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cfg = null, term = 'exam_pass', cls = '12';
  // v8.3: prices depend on the class: Class 11 < Class 12 < Dropper (Class 11 + 12). plans.<id>.prices = Class 12.
  const CLS = [['11', 'Class 11'], ['12', 'Class 12'], ['drop', 'Dropper (11 + 12)']];
  const pricesOf = (c, pid) => { const p = c.plans[pid] || {}; return (cls !== '12' && p.classPrices && p.classPrices[cls]) || p.prices || {}; };
  try { const q = new URLSearchParams(location.search).get('class'); if (['11', '12', 'drop'].includes(q)) cls = q; } catch (e) {}

  async function loadConfig() {
    for (const u of ['/v1/plans', '/plans.json']) {
      try { const r = await fetch(u, { headers: { Accept: 'application/json' } }); if (r.ok) { const c = await r.json(); if (c && c.plans) return c; } } catch (e) {}
    }
    return null;
  }
  const passEnd = (c, t) => Date.parse(t === 'exam_pass_next' ? c.examPassNextEndsAt : c.examPassEndsAt);
  function passOpen(c, t) {
    const k = t === 'exam_pass_next' ? 'examPassNextOpen' : 'examPassOpen';
    if (typeof c[k] === 'boolean') return c[k];
    return (passEnd(c, t) - Date.now()) / 86400000 >= (c.minExamPassDays || 14);
  }
  const isPass = (t) => t === 'exam_pass' || t === 'exam_pass_next';
  const termLabel = (c, t) => (isPass(t) && passEnd(c, t) ? 'Exam pass ' + new Date(passEnd(c, t)).getFullYear() : TERM[t]);
  const till = (c, t) => new Date(passEnd(c, t)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  function terms(c) {
    return ['monthly', 'exam_pass', 'exam_pass_next', 'yearly'].filter((t) => ORDER.some((p) => c.plans[p] && pricesOf(c, p)[t]) && (!isPass(t) || passOpen(c, t)));
  }
  function perks(c, pid) {
    const L = c.limits[pid] || {}, out = [];
    out.push(L.questionsPerDay == null ? 'Unlimited practice questions' : L.questionsPerDay + ' practice questions a day');
    out.push(L.pyqPerDay == null ? 'Unlimited previous-year questions' : L.pyqPerDay + ' previous-year questions a day');
    out.push(L.mocksPerMonth == null ? 'Every mock test in every series' : L.mocksPerMonth + ' full mock test' + (L.mocksPerMonth > 1 ? 's' : '') + ' a month');
    out.push(L.aiDoubtsPerDay == null ? 'Unlimited Lakshya AI chat' : L.aiDoubtsPerDay + ' Lakshya AI questions a day');
    if (pid === 'free') out.push('Syllabus, notes and practice work offline');
    Object.keys(c.features || {}).filter((f) => c.features[f] === pid && LABEL[f]).forEach((f) => out.push(LABEL[f]));
    return out;
  }
  // v8.3 Other-class add-on card: a Class 11 or 12 student on Plus/Pro opens the other class's chapters.
  function addonCard(i) {
    if (cls === 'drop') return '';
    const a = (cfg.addons || {}).otherclass; if (!a) return '';
    const price = (a.prices || {})[term]; if (!price) return '';
    const other = cls === '11' ? 'Class 12' : 'Class 11';
    return '<div class="card addon" id="addon-otherclass" style="transition-delay:' + (i * 80) + 'ms"><h3>📚 ' + esc(a.name) + '</h3>' +
      '<div class="per" style="min-height:0;margin-top:2px;">Open ' + other + ' chapters too</div>' +
      '<div class="price">+' + rupees(price) + '<small> / ' + (isPass(term) ? 'till ' + till(cfg, term) : 'month') + '</small></div><div class="per">Needs an active Plus or Pro plan</div><ul>' +
      '<li>' + other + ' chapters in practice, tests, notes and flashcards</li><li>Less than moving to the Dropper plan</li>' +
      '</ul><a class="btn ghost" href="/?buy=otherclass&term=' + term + '">Add ' + other + '</a></div>';
  }
  function render() {
    const tabs = document.querySelector('.terms:not(.classes)'), box = document.getElementById('cards');
    if (!cfg) { box.innerHTML = '<div class="loading">Plans could not be loaded. Check your internet and refresh.</div>'; return; }
    const ct = document.querySelector('.terms.classes');
    if (ct) ct.innerHTML = CLS.map(([c, n]) => '<button role="tab" data-cls="' + c + '" aria-selected="' + (c === cls) + '" class="' + (c === cls ? 'on' : '') + '">' + n + '</button>').join('');
    const ts = terms(cfg); if (!ts.includes(term)) term = ts.includes('exam_pass') ? 'exam_pass' : ts[0];
    tabs.innerHTML = ts.map((t) => '<button role="tab" data-term="' + t + '" aria-selected="' + (t === term) + '" class="' + (t === term ? 'on' : '') + '">' + termLabel(cfg, t) + '</button>').join('');
    const shown = ORDER.filter((pid) => cfg.plans[pid] && (pid === 'free' || pricesOf(cfg, pid)[term]));
    box.innerHTML = shown.map((pid, i) => {
      const p = cfg.plans[pid]; if (!p) return '';
      const price = pricesOf(cfg, pid)[term], monthly = pricesOf(cfg, pid).monthly;
      if (pid !== 'free' && !price) return '';
      const months = term === 'yearly' ? 12 : isPass(term) ? Math.max(1, Math.round((passEnd(cfg, term) - Date.now()) / (30 * 86400000))) : 1;
      const save = pid !== 'free' && monthly && term !== 'monthly' ? Math.round((1 - price / (monthly * months)) * 100) : 0;
      const priceHTML = pid === 'free' ? '₹0<small> forever</small>'
        : rupees(price) + '<small> / ' + (isPass(term) ? 'till ' + till(cfg, term) : term === 'yearly' ? 'year' : 'month') + '</small>';
      const per = pid === 'free' ? 'No card needed' : (months > 1 ? '≈ ' + rupees(Math.round(price / months)) + ' a month' : 'One-time payment') + (save > 0 ? ' · save ' + save + '%' : '');
      const cta = pid === 'free' ? '<a class="btn ghost" href="/">Start free</a>'
        : '<a class="btn" href="/?buy=' + pid + '&term=' + term + '&class=' + cls + '">Get ' + esc(p.name) + '</a>';
      return '<div class="card' + (pid === 'pro' ? ' pop' : '') + '" style="transition-delay:' + (i * 80) + 'ms">' + (pid === 'pro' ? '<div class="tag">Most complete</div>' : '') +
        '<h3>' + esc(p.name) + (pid !== 'free' ? ' <small class="cls">' + esc((CLS.find((x) => x[0] === cls) || [])[1] || '') + '</small>' : '') + '</h3><div class="per" style="min-height:0;margin-top:2px;">' + esc(TAG[pid] || '') + '</div>' +
        '<div class="price">' + priceHTML + '</div><div class="per">' + esc(per) + '</div><ul>' +
        (i > 0 && pid !== 'free' ? '<li class="all">Everything in ' + esc(cfg.plans[shown[i - 1]].name) + ', plus:</li>' : '') +
        perks(cfg, pid).map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' + cta + '</div>';
    }).join('') + addonCard(shown.length);
    requestAnimationFrame(() => box.querySelectorAll('.card').forEach((c) => (reduce ? c.classList.add('in') : io.observe(c))));
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.terms button'); if (!b) return;
    if (b.hasAttribute('data-cls')) cls = b.getAttribute('data-cls'); else term = b.getAttribute('data-term');
    render(); document.querySelectorAll('#cards .card').forEach((c) => c.classList.add('in'));
  });

  // Scroll reveals
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: 0.15 })
    : { observe: (el) => el.classList.add('in'), unobserve() {} };
  document.querySelectorAll('.reveal').forEach((el) => (reduce ? el.classList.add('in') : io.observe(el)));

  // Real counts from the paper index (never typed in by hand)
  async function counters() {
    let pyq = 0, papers = 0;
    try { const idx = await (await fetch('/data/pyq/index.json')).json(); papers = (idx.papers || []).length; pyq = (idx.papers || []).reduce((a, p) => a + (p.count || 0), 0); } catch (e) {}
    const set = (k, v) => document.querySelectorAll('[data-count="' + k + '"]').forEach((el) => {
      if (!v) { el.textContent = '—'; return; }
      if (reduce) { el.textContent = v.toLocaleString('en-IN'); return; }
      const t0 = performance.now(), d = 1600;
      const step = (t) => { const p = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(v * e).toLocaleString('en-IN'); if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
    set('pyq', pyq); set('papers', papers);
  }

  // Phones follow the pointer a little (depth effect)
  const phones = document.querySelector('.phones');
  if (phones && !reduce && window.matchMedia('(pointer:fine)').matches) {
    window.addEventListener('pointermove', (e) => {
      const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
      phones.style.transform = 'rotateY(' + (x * 8) + 'deg) rotateX(' + (-y * 6) + 'deg)';
    });
  }

  loadConfig().then((c) => { cfg = c; render(); });
  counters();
})();
