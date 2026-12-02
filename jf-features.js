/* v7.7 Plan features that were listed but not built:
   • Chapter accuracy (Basic, chapter_analytics): Progress card with accuracy for every chapter practised.
   • Weak-chapter drills (Pro, weak_chapter_drills): a practice set from the 3 weakest chapters.
   • Concept notes (Pro, concept_notes): short notes for every chapter in the syllabus, in our own words.
     The file lives at /data/pyq/concepts.json, which the edge gate serves only to Pro and above.
   Data used: jf_chapter_time {"subject|chapter": {n, c, ms}} written after every answer (works offline). */
(function () {
  'use strict';
  const esc = (s) => (typeof jfEsc === 'function' ? jfEsc(s) : String(s == null ? '' : s));
  const lockCard = (f, t) => (typeof jfLockedCardHTML === 'function' ? jfLockedCardHTML(f, t) : '<div class="card">🔒 ' + esc(t) + '</div>');
  const SUBJ = { physics: '⚡ Physics', chemistry: '🧪 Chemistry', mathematics: '∑ Maths', biology: '🧬 Biology' };
  function chapterRows() {
    const ct = (typeof LS !== 'undefined' && LS.get('jf_chapter_time', {})) || {};
    return Object.keys(ct).map((k) => {
      const [s, ch] = k.split('|'); const r = ct[k] || {};
      return { s, ch, n: r.n || 0, c: r.c || 0, acc: r.n ? Math.round((r.c / r.n) * 100) : 0, sec: r.n ? Math.round((r.ms || 0) / r.n / 1000) : 0 };
    }).filter((r) => r.n > 0 && r.ch && r.ch !== '?' && (typeof jfChapterOpen !== 'function' || jfChapterOpen(r.s, r.ch)));
  }
  function weakest(k) {
    return chapterRows().filter((r) => r.n >= 3 && r.acc < 75).sort((a, b) => a.acc - b.acc || b.n - a.n).slice(0, k || 3);
  }

  /* ── Chapter accuracy (Basic) ── */
  let showAll = false;
  window.jfToggleChapterAll = function () { showAll = !showAll; renderChapterCard(); };
  function renderChapterCard() {
    const anchor = document.getElementById('rank-estimator-section'); if (!anchor) return;
    let box = document.getElementById('jf-chapter-acc');
    if (!box) { box = document.createElement('div'); box.id = 'jf-chapter-acc'; anchor.parentNode.insertBefore(box, anchor); }
    if (typeof can === 'function' && !can('chapter_analytics')) { box.innerHTML = lockCard('chapter_analytics', 'Chapter accuracy'); return; }
    const rows = chapterRows().sort((a, b) => (a.n >= 3) === (b.n >= 3) ? a.acc - b.acc : (a.n >= 3 ? -1 : 1));
    const list = showAll ? rows : rows.slice(0, 8);
    const bar = (r) => { const col = r.acc >= 75 ? 'var(--success,#16A34A)' : r.acc >= 50 ? '#D97706' : 'var(--danger,#DC2626)';
      return '<div style="padding:9px 0;border-bottom:1px solid var(--border);">' +
        '<div style="display:flex;justify-content:space-between;gap:10px;font-size:13px;"><span style="color:var(--text);font-weight:700;">' + esc(r.ch) +
        ' <span style="font-weight:500;color:var(--text3);font-size:11.5px;">' + esc(SUBJ[r.s] || r.s) + '</span></span><b style="color:' + col + ';">' + r.acc + '%</b></div>' +
        '<div style="height:6px;border-radius:3px;background:var(--bg2,rgba(127,127,127,.15));margin-top:6px;overflow:hidden;"><div style="height:100%;width:' + Math.max(3, r.acc) + '%;background:' + col + ';"></div></div>' +
        '<div style="font-size:11px;color:var(--text3);margin-top:4px;">' + r.c + ' / ' + r.n + ' correct · ' + r.sec + 's per question' + (r.n < 3 ? ' · need 3+ answers to rank' : '') + '</div></div>'; };
    box.innerHTML = '<div class="card" style="padding:14px 16px;margin-bottom:12px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;"><div style="font-size:15px;font-weight:900;color:var(--text);">📊 Chapter accuracy</div>' +
      (rows.length ? '<span style="font-size:11.5px;color:var(--text3);">' + rows.length + ' chapters · weakest first</span>' : '') + '</div>' +
      (rows.length ? list.map(bar).join('') +
        (rows.length > 8 ? '<button class="jfx-btn2" data-onclick="jfToggleChapterAll()">' + (showAll ? 'Show less' : 'Show all ' + rows.length + ' chapters') + '</button>' : '') +
        (weakest(3).length ? '<button class="btn-primary" style="width:100%;margin-top:10px;" data-onclick="jfWeakDrill()">💪 Drill my weakest chapters</button>' : '')
        : '<div style="font-size:13px;color:var(--text3);margin-top:8px;">Answer a few questions and your accuracy for each chapter shows up here.</div>') + '</div>';
  }
  window.jfRenderChapterAccuracy = renderChapterCard;

  /* ── Weak-chapter drills (Pro) ── */
  window.jfWeakDrill = function () {
    if (typeof jfRequire === 'function' && !jfRequire('weak_chapter_drills')) return;
    let weak = weakest(3);
    if (!weak.length) {                       // not enough answers yet → chapters the student marked as weak
      const marked = (typeof LS !== 'undefined' && LS.get('jf_weak', {})) || {};
      weak = Object.keys(marked).flatMap((s) => (Array.isArray(marked[s]) ? marked[s] : []).map((ch) => ({ s, ch }))).slice(0, 3);
    }
    if (!weak.length) { showToast('Answer at least 3 questions in a few chapters first, or mark weak chapters in Profile.', 'info'); return; }
    const want = new Set(weak.map((w) => w.s + '|' + w.ch));
    const bank = (typeof Q !== 'undefined' ? Q : []).filter((q) => want.has(q.s + '|' + q.ch) && String(q.q || '').trim());
    if (!bank.length) { showToast('No practice questions found for those chapters yet.', 'warn'); return; }
    const rank = { hard: 0, extreme: 1, medium: 2, easy: 3 };
    const pool = bank.map((q) => ({ q, r: Math.random() })).sort((a, b) => (rank[a.q.d] ?? 2) - (rank[b.q.d] ?? 2) + (a.r - b.r) * 2).slice(0, 20).map((x) => x.q)
      .sort(() => Math.random() - 0.5);
    const orig = window.buildPool;
    window.buildPool = function () { return pool; };
    try { startPractice(); } finally { window.buildPool = orig; }
    showToast('💪 Drill: ' + weak.map((w) => w.ch).join(', '), 'info');
  };

  /* ── Concept notes (Pro) ── */
  let concepts = null;
  async function loadConcepts() {
    if (concepts) return concepts;
    const r = await (typeof jfGatedFetch === 'function' ? jfGatedFetch('/data/pyq/concepts.json') : fetch('/data/pyq/concepts.json'));
    if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? 'locked' : 'HTTP ' + r.status);
    concepts = await r.json(); return concepts;
  }
  window.jfOpenConcepts = async function (subj) {
    if (typeof jfRequire === 'function' && !jfRequire('concept_notes')) return;
    let data; try { data = await loadConcepts(); } catch (e) {
      showToast(e.message === 'locked' ? 'Concept notes are included in Pro. Check your plan status in Profile.' : e.message === 'HTTP 503' ? 'Concept notes are being switched on. Please try again a little later.' : 'Could not load concept notes. Check your internet.', 'warn'); return; }
    const chapters = (data[subj] || []);
    const html = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><div style="font-size:18px;font-weight:900;color:var(--text);">🧠 ' + esc(SUBJ[subj] || subj) + ' · concept notes</div>' +
      '<button class="jfx-chip" data-onclick="jfCloseSheet(\'jf-concepts\')">Close</button></div>' +
      '<div style="max-height:70vh;overflow:auto;">' + chapters.map((c) =>
        '<details style="border-bottom:1px solid var(--border);padding:10px 0;"><summary style="font-size:14px;font-weight:800;color:var(--text);cursor:pointer;">' + esc(c.ch) + '</summary>' +
        '<ul style="margin:8px 0 0;padding-left:18px;font-size:13px;line-height:1.55;color:var(--text2);">' + (c.p || []).map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' +
        ((c.t || []).length ? '<div style="margin-top:8px;font-size:12.5px;color:var(--text2);"><b style="color:#D97706;">⚠️ Common traps</b><ul style="margin:4px 0 0;padding-left:18px;line-height:1.5;">' + c.t.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' : '') +
        '</details>').join('') + '</div>';
    const old = document.getElementById('jf-concepts'); if (old) old.remove();
    const el = document.createElement('div'); el.id = 'jf-concepts'; el.setAttribute('role', 'dialog');
    el.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:10000;display:flex;align-items:flex-end;justify-content:center;';
    el.innerHTML = '<div style="background:var(--card,#fff);width:100%;max-width:560px;border-radius:20px 20px 0 0;padding:20px 18px 24px;">' + html + '</div>';
    el.addEventListener('click', (e) => { if (e.target === el) el.remove(); });
    document.body.appendChild(el);
  };
  function renderConceptsCard() {
    const nc = document.getElementById('notes-content'); if (!nc) return;
    let box = document.getElementById('jf-concepts-card');
    if (!box) { box = document.createElement('div'); box.id = 'jf-concepts-card'; nc.insertBefore(box, nc.firstChild); }
    if (typeof can === 'function' && !can('concept_notes')) { box.innerHTML = lockCard('concept_notes', 'Concept notes for every chapter'); return; }
    let subs = ['physics', 'chemistry', 'mathematics'];
    try { subs = subjectsForExam(profile.exam === 'NEET' ? 'NEET' : 'JEE'); } catch (e) {}
    box.innerHTML = '<div class="card" style="padding:14px 16px;margin-bottom:12px;"><div style="font-size:15px;font-weight:900;color:var(--text);">🧠 Concept notes</div>' +
      '<div style="font-size:12px;color:var(--text3);margin:2px 0 10px;">Key ideas and common traps for every chapter</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;">' + subs.map((s) => '<button class="jfx-chip" data-onclick="jfOpenConcepts(\'' + s + '\')">' + esc(SUBJ[s] || s) + '</button>').join('') + '</div></div>';
  }

  /* ── Step-by-step PYQ solutions (written once by AI, kept only if they match the official key) ── */
  const PLACEHOLDER = /A step-by-step JEEForge solution for this question is being written\./;
  function solBox() {
    const box = document.getElementById('sol-box'); if (!box) return null;
    return [...box.querySelectorAll('p')].find((p) => PLACEHOLDER.test(p.textContent)) || null;
  }
  function addSolButton() {
    try { if (typeof quizQ === 'undefined' || !quizQ || !quizQ.pyq || !PLACEHOLDER.test(String(quizQ.sol || ''))) return; } catch (e) { return; }
    const p = solBox(); if (!p || p.querySelector('#jf-pyqsol-btn')) return;
    p.innerHTML = p.innerHTML.replace(/A step-by-step JEEForge solution for this question is being written\./, '') +
      '<button id="jf-pyqsol-btn" class="jfx-chip" style="display:block;margin-top:10px;" data-onclick="jfPyqSolution()">✨ Show step-by-step solution</button>';
  }
  function showSol(q, sol) {
    const p = solBox() || document.querySelector('#sol-box p'); if (!p) return;
    const lines = String(sol).split(/\n+/).map((l) => (typeof jfRich === 'function' ? jfRich(l) : esc(l)));
    p.innerHTML = 'Answer: ' + esc(typeof jfAnsText === 'function' ? jfAnsText(q) : '') + ' (official key)<br><br>' + lines.join('<br>') +
      '<div style="font-size:11px;opacity:.75;margin-top:8px;">Written by JEEForge AI and checked against the official answer.</div>';
    q.sol = 'Answer: ' + (typeof jfAnsText === 'function' ? jfAnsText(q) : '') + '\n' + sol;   // keep for this session
  }
  window.jfPyqSolution = async function () {
    const q = quizQ; if (!q || !q.pyq) return;
    if (typeof jfRequire === 'function' && !jfRequire('all_solutions')) return;   // v8.3: PYQ solutions come with a subscription
    if (navigator.onLine === false) { if (typeof jfOfflineSheet === 'function') jfOfflineSheet('Step-by-step solutions'); return; }
    const btn = document.getElementById('jf-pyqsol-btn'); if (btn) { btn.disabled = true; btn.textContent = 'Writing the solution…'; }
    try {
      const hit = await _jfFbGet('pyqSolutions/' + String(q.id));
      if (hit && hit.sol) { showSol(q, hit.sol); return; }
    } catch (e) {}
    try {
      const r = await jfApi('/ai/pyq-solution', { pid: q.pyq.id, qid: String(q.id) });
      if (r.sol) { showSol(q, r.sol); return; }
      showToast('Could not write a solution that matches the official answer yet. Try again later.', 'info');
    } catch (e) {
      const m = e.status === 429 ? ((e.data && e.data.code === 'rate_limited') ? 'Too many requests at once. Wait a minute, then try again.' : 'Daily AI limit reached. Try again tomorrow, or get Pro for unlimited AI.') : e.status === 451 ? (e.message || 'AI needs your date of birth first.') :
        e.status === 422 ? 'Solutions for this question type are coming later.' : e.status === 503 ? 'Step-by-step solutions are switched off on the server right now. Please try again later.' : 'Solutions are not available right now.';
      showToast(m, 'warn');
    }
    if (btn) { btn.disabled = false; btn.textContent = '✨ Show step-by-step solution'; }
  };
  /* ── Admin: give an account a plan (owner / testers). Only shown to accounts with the admin claim. ── */
  function renderGrantCard() {
    let ok = false; try { ok = typeof checkAdminAccess === 'function' && checkAdminAccess(); } catch (e) {}
    const prof = document.getElementById('profile-content') || document.getElementById('tab-profile'); if (!prof) return;
    let box = document.getElementById('jf-grant-card');
    if (!ok) { if (box) box.remove(); return; }
    if (!box) { box = document.createElement('div'); box.id = 'jf-grant-card'; prof.insertBefore(box, prof.firstChild); }
    box.innerHTML = '<div class="card" style="padding:14px 16px;margin-bottom:12px;border:1.5px dashed var(--accent);"><div style="font-size:14px;font-weight:900;color:var(--text);">🛠 Admin · give a plan</div>' +
      '<input id="jf-g-email" class="auth-inp" placeholder="Account email" style="margin-top:8px;">' +
      '<div style="display:flex;gap:8px;margin-top:8px;"><select id="jf-g-plan" class="auth-inp" style="flex:1;"><option>max</option><option>pro</option><option>basic</option><option>free</option></select>' +
      '<input id="jf-g-days" class="auth-inp" type="number" min="1" max="3660" value="365" style="width:90px;"></div>' +
      '<button class="btn-primary" style="width:100%;margin-top:8px;" data-onclick="jfAdminGrant()">Give plan</button></div>';
  }
  window.jfAdminGrant = async function () {
    const email = (document.getElementById('jf-g-email') || {}).value || '', plan = document.getElementById('jf-g-plan').value, days = Number(document.getElementById('jf-g-days').value);
    try { const r = await jfApi('/admin/grant-plan', { email, plan, days }); showToast('Done: ' + email + ' → ' + plan + (plan === 'free' ? '' : ' for ' + days + ' days'), 'success'); if (_jfUser && r.uid === _jfUser.uid) refreshPlanFromServer(); }
    catch (e) { showToast(e.message || 'Could not give the plan', 'danger'); }
  };
  /* ── Help & support + "not an official app" notice (all builds; no prices or payment links) ── */
  function renderSupport() {
    const prof = document.getElementById('profile-content') || document.getElementById('tab-profile'); if (!prof || document.getElementById('jf-support')) return;
    const box = document.createElement('div'); box.id = 'jf-support';
    box.innerHTML = '<a class="card" href="mailto:jeeforge.support@gmail.com" style="display:block;padding:14px 16px;margin:12px 0;font-size:14px;font-weight:700;color:var(--text);text-decoration:none;">✉️ Help &amp; support · jeeforge.support@gmail.com</a>' +
      '<a class="card jf-insta-row" href="https://www.instagram.com/jeeforge.app/" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1"/></svg><span>Instagram · @jeeforge.app<small>Updates, and tell us about any error you find</small></span></a>' +
      '<p style="font-size:11.5px;color:var(--text3);line-height:1.5;margin:6px 4px 16px;">JEEForge is an independent study app, not affiliated with the NTA, the IITs, the NMC or any government body. Previous-year questions are the real exam questions set by the NTA and the IITs; each paper shows where our copy and its answer key come from.</p>' +
      '<p class="jf-tagline jf-tagline-sm" style="margin:4px 0 20px;">CARRY YOUR SYLLABUS EVERYWHERE</p>';
    const about = prof.querySelector('#jf-about-row'); if (about && about.nextSibling) prof.insertBefore(box, about.nextSibling); else prof.appendChild(box);
  }
  wrap('renderProfile', renderSupport);
  wrap('renderProfile', renderGrantCard);

  wrap('renderQuizResult', addSolButton);
  wrap('toggleSolution', addSolButton);

  function wrap(fn, after) {
    const o = window[fn]; if (typeof o !== 'function') return;
    window[fn] = function () { const r = o.apply(this, arguments); try { after(); } catch (e) {} return r; };
  }
  wrap('renderProgress', renderChapterCard);
  wrap('renderNotes', renderConceptsCard);
  wrap('updatePlanBadge', () => { renderChapterCard(); renderConceptsCard(); });
})();

/* v8.2 testers on the website: after sign-in ask the server for tester Pro (the Android app already does this in
   jf-native.js). The server decides: tester list, accounts made by the owner, or open testing (OPEN_TESTING=on).
   At most once every 12 hours per account. */
(function () {
  'use strict';
  if (window.JFNativeBridge) return;
  let tries = 0;
  (function wait() {
    if (!(window.firebase && firebase.apps && firebase.apps.length && firebase.auth)) { if (tries++ < 120) setTimeout(wait, 500); return; }
    firebase.auth().onAuthStateChanged((u) => {
      if (!u) return;
      setTimeout(async () => {
        const key = 'jf_tpro_' + u.uid; let last = 0; try { last = Number(localStorage.getItem(key)) || 0; } catch (e) {}
        if (Date.now() - last < 12 * 3600000) return;
        try {
          const r = await jfApi('/test/pro', {});
          try { localStorage.setItem(key, String(Date.now())); } catch (e) {}
          if (r && r.granted) { if (typeof refreshPlanFromServer === 'function') await refreshPlanFromServer(); if (typeof showToast === 'function') showToast('Tester: Pro is on for 30 days. Thank you for testing!', 'success'); }
        } catch (e) {}
      }, 2500);
    });
  })();
})();
