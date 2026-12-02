/* JEEForge v8.3 — Class access (Class 11 · Class 12 · Dropper).
   • The student's class comes from onboarding (profile.level: class11 | class12 | dropper) and is kept on the server
     (users/{uid}/cls, GET/POST /profile/class). The server decides which classes are open:
       own class (Dropper = both) + the class of the paid plan + the "other class" add-on (backend/lib/plans.js classAccess).
   • Everything in the app reads the question bank (Q) and the chapter tree (SYLLABUS). This file keeps a full copy of both
     and filters them IN PLACE to the open classes, so practice, tests, mocks, search, weak chapters, flashcards, notes and
     analytics all show only the student's classes. Questions added later (PYQ packs, imports) go through the same filter.
   • Prices: plans.<id>.classPrices.<11|drop> (Class 12 = plans.<id>.prices). jfPlanPrices(pid) gives the student's table;
     the Android app picks the Google Play product for the student's class (plus11_*, plus_*, plusdrop_* …). */
(function () {
  'use strict';
  const LSG = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const LSS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const prof = () => { try { return (typeof profile === 'object' && profile) || {}; } catch (e) { return {}; } };
  const user = () => { try { return _jfUser; } catch (e) { return null; } };
  const esc = (s) => (typeof jfEsc === 'function' ? jfEsc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));

  /* ── the student's class ── */
  const LEVEL_TO_CLS = { class11: '11', class12: '12', dropper: 'drop' };
  const CLS_TO_LEVEL = { '11': 'class11', '12': 'class12', drop: 'dropper' };
  const CLS_NAME = { '11': 'Class 11', '12': 'Class 12', drop: 'Dropper' };
  function myClass() { return LEVEL_TO_CLS[prof().level] || null; }
  window.jfMyClass = myClass;
  window.jfClassName = (c) => CLS_NAME[c || myClass()] || 'Class 12';

  /* ── which classes are open ── */
  const planNow = () => { try { return (typeof _jfPlan !== 'undefined' && _jfPlan) || {}; } catch (e) { return {}; } };
  const addonsNow = () => { try { return (typeof _jfAddons !== 'undefined' && _jfAddons) || {}; } catch (e) { return {}; } };
  function localAccess() {
    const own = myClass(), set = new Set();
    // No class yet (before onboarding, or a very old profile): nothing is hidden until the student picks one.
    if (own === 'drop' || !own) { set.add('11'); set.add('12'); } else set.add(own);
    const p = planNow();
    const active = p && p.plan && p.plan !== 'free' && p.planExpiresAt > Date.now();
    if (active) {
      const pc = ['11', '12', 'drop'].includes(p.cls) ? p.cls : (own || '12');
      if (pc === 'drop') { set.add('11'); set.add('12'); } else set.add(pc);
      const oc = addonsNow().otherclass;
      if (oc && oc.expiresAt > Date.now() && p.term !== 'trial') { set.add('11'); set.add('12'); }
    }
    return ['11', '12'].filter((c) => set.has(c));
  }
  let serverStatus = null;   // { uid, cls, access, planCls, otherClassAddon, at }
  function access() {
    const u = user();
    const s = serverStatus || LSG('jf_cls_status', null);
    // The server's answer wins when it is for this account and matches the class the app shows; otherwise compute locally
    // (offline, signed out, or the plan changed since).
    if (u && s && s.uid === u.uid && s.cls === myClass() && Array.isArray(s.access) && Date.now() - (s.at || 0) < 6 * 3600000) {
      const loc = localAccess();
      // A plan bought in this session is already in _jfPlan: never show fewer classes than it gives.
      return ['11', '12'].filter((c) => s.access.includes(c) || loc.includes(c));
    }
    return localAccess();
  }
  window.jfClassAccess = access;
  window.jfHasBothClasses = () => access().length === 2;

  /* ── class of a question / chapter ── */
  const SYL = () => (typeof window.JF_SYL === 'object' && window.JF_SYL) || null;
  let chMap = null;   // "subject|chapter name" → "11" | "12" (from the syllabus units, then the old Class 11 list)
  function buildChMap() {
    chMap = new Map();
    try {
      Object.keys(SYLLABUS_ALL).forEach((s) => {
        (SYLLABUS_ALL[s].units || []).forEach((u) => (u.chapters || []).forEach((c) => {
          const cl = String(c.cls || (/11/.test(u.unit || '') ? '11' : /12/.test(u.unit || '') ? '12' : ''));
          if (cl === '11' || cl === '12') chMap.set(s + '|' + c.name, cl);
        }));
      });
    } catch (e) {}
    try {
      Object.keys(CLASS11_CHAPTERS).forEach((s) => (CLASS11_CHAPTERS[s] || []).forEach((n) => { if (!chMap.has(s + '|' + n)) chMap.set(s + '|' + n, '11'); }));
    } catch (e) {}
  }
  function chClass(s, ch) {
    if (!chMap) buildChMap();
    const v = chMap.get(s + '|' + ch);
    if (v) return v;
    try { return (CLASS11_CHAPTERS[s] || []).includes(ch) ? '11' : '12'; } catch (e) { return '12'; }
  }
  function qClass(q) {
    if (!q) return '12';
    const y = SYL();
    if (q.c && y && y.chapters && y.chapters[q.c] && (y.chapters[q.c].c === 11 || y.chapters[q.c].c === 12)) return String(y.chapters[q.c].c);
    return chClass(q.s, q.ch);
  }
  window.jfQClass = qClass;
  window.jfChClass = chClass;
  window.jfClassOpen = (cls) => access().includes(String(cls));
  window.jfChapterOpen = (s, ch) => access().includes(chClass(s, ch));
  window.jfQOpen = (q) => access().includes(qClass(q));

  /* ── keep full copies, filter in place ── */
  let SYLLABUS_ALL = null;
  let Q_ALL = null;
  let NOTES_ALL = null, ENOTES_ALL = null;
  // NOTES topics carry tag "Class 11" / "Class 12"; ENHANCED_NOTES only a heading ("📐 Kinematics") → match by chapter name.
  function noteClass(s, topic) {
    const tag = String((topic && topic.tag) || '');
    if (/11/.test(tag)) return '11';
    if (/12/.test(tag)) return '12';
    const name = String((topic && (topic.t || topic.heading)) || '').replace(/^[^A-Za-z]+/, '').trim();
    if (!chMap) buildChMap();
    const n = name.toLowerCase();
    for (const [k, v] of chMap) { const [ks, kn] = k.split('|'); if (ks === s && (kn.toLowerCase() === n || n.startsWith(kn.toLowerCase()) || kn.toLowerCase().startsWith(n))) return v; }
    return chClass(s, name);
  }
  window.jfNoteClass = noteClass;
  function snapshot() {
    if (Q_ALL) return;
    try { Q_ALL = Q.slice(); } catch (e) { Q_ALL = []; }
    try {
      SYLLABUS_ALL = {};
      Object.keys(SYLLABUS).forEach((s) => {
        SYLLABUS_ALL[s] = Object.assign({}, SYLLABUS[s], {
          chapters: (SYLLABUS[s].chapters || []).slice(),
          units: (SYLLABUS[s].units || []).map((u) => Object.assign({}, u, { chapters: (u.chapters || []).slice() }))
        });
      });
    } catch (e) { SYLLABUS_ALL = null; }
    try { NOTES_ALL = {}; Object.keys(NOTES).forEach((k) => { NOTES_ALL[k] = (NOTES[k] || []).slice(); }); } catch (e) { NOTES_ALL = null; }
    try { ENOTES_ALL = {}; Object.keys(ENHANCED_NOTES).forEach((k) => { ENOTES_ALL[k] = (ENHANCED_NOTES[k] || []).slice(); }); } catch (e) { ENOTES_ALL = null; }
    // Questions added later (PYQ packs, imported / cloud questions) are kept in the full copy and filtered on the way in.
    try {
      const push = Array.prototype.push;
      Object.defineProperty(Q, 'push', {
        configurable: true, writable: true, enumerable: false,
        value: function () {
          const items = Array.prototype.slice.call(arguments);
          push.apply(Q_ALL, items);
          const open = access();
          return push.apply(this, items.filter((q) => open.includes(qClass(q))));
        }
      });
    } catch (e) {}
  }
  window.jfAllQuestions = () => { snapshot(); return Q_ALL; };
  let applied = '';
  function apply(force) {
    snapshot();
    const open = access();
    const key = open.join(',') + '|' + Q_ALL.length;
    if (!force && key === applied) return;
    applied = key;
    try {
      const keep = Q_ALL.filter((q) => open.includes(qClass(q)));
      Q.length = 0;
      Array.prototype.push.apply(Q, keep);
    } catch (e) {}
    if (SYLLABUS_ALL) {
      try {
        Object.keys(SYLLABUS_ALL).forEach((s) => {
          const all = SYLLABUS_ALL[s], cur = SYLLABUS[s];
          cur.chapters.length = 0;
          Array.prototype.push.apply(cur.chapters, all.chapters.filter((n) => open.includes(chClass(s, n))));
          cur.units = all.units.map((u) => Object.assign({}, u, { chapters: u.chapters.filter((c) => open.includes(String(c.cls || chClass(s, c.name)))) }))
            .filter((u) => u.chapters.length);
        });
      } catch (e) {}
    }
    // Notes + formula flashcards (both read NOTES) and the chapter notes cards (ENHANCED_NOTES)
    [[NOTES_ALL, () => NOTES], [ENOTES_ALL, () => ENHANCED_NOTES]].forEach(([all, live]) => {
      if (!all) return;
      try {
        const L = live();
        Object.keys(all).forEach((k) => {
          const keep = all[k].filter((t) => open.includes(noteClass(k, t)));
          L[k].length = 0; Array.prototype.push.apply(L[k], keep);
        });
      } catch (e) {}
    });
    try { document.documentElement.setAttribute('data-jf-classes', open.join('-')); } catch (e) {}
    rerender();
  }
  window.jfApplyClassAccess = apply;
  let rr = null;
  function rerender() {
    clearTimeout(rr);
    rr = setTimeout(() => {
      const tab = (typeof navTab !== 'undefined' && navTab) || 'home';
      const R = { home: ['renderHome'], practice: ['renderSubjectGrid'], syllabus: ['renderSyllabus'], notes: ['renderNotes'], progress: ['renderProgress'], profile: ['renderProfile'] }[tab] || [];
      R.forEach((f) => { try { if (typeof window[f] === 'function') window[f](); } catch (e) {} });
      try { renderClassBanners(); } catch (e) {}
    }, 50);
  }

  /* ── server sync ── */
  const api = () => { try { return JF_CONFIG.backendUrl.replace(/\/$/, ''); } catch (e) { return '/v1'; } };
  async function token() { try { return await _jfIdToken(); } catch (e) { return null; } }
  async function getStatus() {
    const u = user(); if (!u) return null;
    try {
      const t = await token(); if (!t) return null;
      const r = await fetch(api() + '/profile/class', { headers: { Authorization: 'Bearer ' + t } });
      if (!r.ok) return null;
      return await r.json();
    } catch (e) { return null; }
  }
  async function postClass(cls) {
    const u = user(); if (!u) return { ok: false, offline: true };
    try {
      const t = await token(); if (!t) return { ok: false, offline: true };
      const r = await fetch(api() + '/profile/class', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t }, body: JSON.stringify({ cls }) });
      const j = await r.json().catch(() => ({}));
      return { ok: r.ok, status: r.status, body: j };
    } catch (e) { return { ok: false, offline: true }; }
  }
  function remember(st) {
    const u = user(); if (!u || !st) return;
    serverStatus = { uid: u.uid, cls: st.cls, access: st.access || [], planCls: st.planCls || null, otherClassAddon: !!st.otherClassAddon, changes: st.changes || 0, at: Date.now() };
    LSS('jf_cls_status', serverStatus);
  }
  function setLevel(cls) {
    const lv = CLS_TO_LEVEL[cls]; if (!lv) return;
    try { if (profile.level !== lv) { profile.level = lv; LS.set('jf_profile', profile); } } catch (e) {}
  }
  let syncing = false;
  async function sync() {
    if (syncing || !user()) return;
    syncing = true;
    try {
      let st = await getStatus();
      if (st && !st.cls && myClass()) {            // first time: the class chosen at onboarding goes to the server
        const r = await postClass(myClass());
        if (r.ok) st = r.body;
      } else if (st && st.cls && st.cls !== myClass()) {
        setLevel(st.cls);                          // the server's class wins (another phone, support change)
      }
      if (st) remember(st);
    } finally { syncing = false; apply(true); }
  }
  window.jfClassSync = sync;

  /** Change the class (Profile → Class). The server allows the first choice, 11 → 12, and one other correction. */
  window.jfChangeClass = async function (cls) {
    if (!CLS_NAME[cls]) return;
    const prev = myClass();
    if (cls === prev) { closeSheet(); return; }
    if (user()) {
      const r = await postClass(cls);
      if (!r.ok) {
        if (r.offline) { toast('Connect to the internet to change your class.', 'warn'); return; }
        toast((r.body && r.body.error) || 'Could not change the class.', 'warn'); return;
      }
      remember(r.body);
    }
    setLevel(cls);
    closeSheet();
    apply(true);
    toast('Class set to ' + CLS_NAME[cls] + '.', 'success');
    try { if (typeof updateHeader === 'function') updateHeader(); } catch (e) {}
  };
  const toast = (m, k) => { try { showToast(m, k || 'info'); } catch (e) {} };
  function closeSheet() { const el = document.getElementById('jf-class-sheet'); if (el) el.remove(); }
  window.jfOpenClassSheet = function () {
    closeSheet();
    const cur = myClass();
    const st = serverStatus || LSG('jf_cls_status', null);
    const changed = st && st.changes >= 1;
    const opt = (c, icon, sub) => '<button class="jfc-opt' + (c === cur ? ' on' : '') + '" data-onclick="jfChangeClass(\'' + c + '\')"><span class="jfc-ic">' + icon + '</span><span><b>' + CLS_NAME[c] + '</b><small>' + sub + '</small></span>' + (c === cur ? '<span class="jfc-tick">✓</span>' : '') + '</button>';
    const o = document.createElement('div');
    o.id = 'jf-class-sheet'; o.className = 'jfc-overlay';
    o.innerHTML = '<div class="jfc-sheet" role="dialog" aria-label="Your class"><div class="modal-handle"></div><h2>Your class</h2>' +
      '<p class="jfc-p">You see the chapters of your class. Moving from Class 11 to Class 12 is always allowed. ' +
      (changed ? 'You have already used your one other change; write to support to change it again.' : 'You can make one other change, so pick carefully.') + '</p>' +
      opt('11', '🌱', 'Class 11 chapters') + opt('12', '📖', 'Class 12 chapters') + opt('drop', '🎯', 'Class 11 + 12 chapters (Dropper price)') +
      '<button class="jfc-cancel" data-onclick="document.getElementById(\'jf-class-sheet\').remove()">Cancel</button></div>';
    o.addEventListener('click', (e) => { if (e.target === o) o.remove(); });
    document.body.appendChild(o);
  };

  /* ── "Class 12 chapters are locked" banners (practice, syllabus, notes, analytics) ── */
  function lockedClass() {
    const open = access();
    if (open.length === 2) return null;
    return open[0] === '11' ? '12' : '11';
  }
  window.jfLockedClass = lockedClass;
  function bannerHTML(where) {
    const lc = lockedClass(); if (!lc) return '';
    const own = myClass();
    const paidPlan = (() => { const p = planNow(); return p && p.plan && p.plan !== 'free' && p.planExpiresAt > Date.now() && p.term !== 'trial'; })();
    const how = paidPlan ? 'Add the other class for a small add-on' : 'Get the Dropper plan for both classes, or a plan + the other-class add-on';
    return '<div class="jfc-banner" data-where="' + esc(where) + '"><span class="jfc-b-ic">🔒</span><span class="jfc-b-tx"><b>Showing ' + esc(CLS_NAME[own === 'drop' ? '12' : (own || '12')]) +
      ' chapters</b><small>Class ' + lc + ' chapters are locked. ' + how + '.</small></span><button data-onclick="jfUnlockOtherClass()">Unlock</button></div>';
  }
  window.jfClassBannerHTML = bannerHTML;
  window.jfUnlockOtherClass = function () {
    try { showUpgradeSheet('other_class'); } catch (e) {}
  };
  const SLOTS = [['tab-practice', 'practice'], ['tab-syllabus', 'syllabus'], ['tab-notes', 'notes'], ['tab-progress', 'progress']];
  function renderClassBanners() {
    SLOTS.forEach(([id, where]) => {
      const tab = document.getElementById(id); if (!tab) return;
      let el = tab.querySelector(':scope > .jfc-banner-slot');
      const html = bannerHTML(where);
      if (!html) { if (el) el.remove(); return; }
      if (!el) { el = document.createElement('div'); el.className = 'jfc-banner-slot'; tab.insertBefore(el, tab.firstChild); }
      if (el.innerHTML !== html) el.innerHTML = html;
    });
  }
  window.jfRenderClassBanners = renderClassBanners;

  /* ── Weak chapters, Class 11 and Class 12 apart (Progress tab) ── */
  const SUBJ = { physics: ['⚡', 'Physics'], chemistry: ['🧪', 'Chemistry'], mathematics: ['∑', 'Maths'], biology: ['🧬', 'Biology'] };
  window.jfWeakChapters = function () {
    const open = access(), out = { '11': [], '12': [] };
    let marked = {}; try { marked = (typeof weakChapSel !== 'undefined' && weakChapSel) || {}; } catch (e) {}
    const ct = LSG('jf_chapter_time', {}) || {};
    const seen = new Set();
    Object.keys(ct).forEach((k) => {
      const [sj, ch] = k.split('|'); const r = ct[k] || {};
      if (!ch || !r.n || r.n < 3) return;
      const acc = Math.round((r.c || 0) / r.n * 100);
      if (acc >= 60) return;
      const cl = chClass(sj, ch); if (!open.includes(cl)) return;
      seen.add(sj + '|' + ch);
      out[cl].push({ s: sj, ch, acc, n: r.n, marked: (marked[sj] || []).includes(ch) });
    });
    Object.keys(marked).forEach((sj) => (marked[sj] || []).forEach((ch) => {
      if (seen.has(sj + '|' + ch)) return;
      const cl = chClass(sj, ch); if (!open.includes(cl)) return;
      const r = ct[sj + '|' + ch] || {};
      out[cl].push({ s: sj, ch, acc: r.n ? Math.round((r.c || 0) / r.n * 100) : null, n: r.n || 0, marked: true });
    }));
    ['11', '12'].forEach((c) => out[c].sort((a, b) => (a.acc == null ? 101 : a.acc) - (b.acc == null ? 101 : b.acc)));
    return out;
  };
  window.jfWeakByClassHTML = function () {
    const w = window.jfWeakChapters(), open = access();
    const total = open.reduce((n, c) => n + w[c].length, 0);
    const row = (x) => {
      const col = x.acc == null ? 'var(--text3)' : x.acc < 40 ? 'var(--danger,#DC2626)' : '#D97706';
      return '<button class="jfc-weak" data-onclick="practiceChapter(\'' + x.s + '\',' + esc(JSON.stringify(x.ch)) + ')">' +
        '<span class="jfc-w-s">' + (SUBJ[x.s] || ['•'])[0] + '</span><span class="jfc-w-n">' + esc(x.ch) + (x.marked ? ' <span class="jfc-w-m" title="Marked by you">★</span>' : '') + '</span>' +
        '<span class="jfc-w-a" style="color:' + col + '">' + (x.acc == null ? 'marked' : x.acc + '%') + '</span></button>';
    };
    const group = (c) => '<div class="card jfc-wgroup"><div class="jfc-wh"><b>Class ' + c + '</b><small>' + (w[c].length ? w[c].length + ' weak chapter' + (w[c].length > 1 ? 's' : '') : 'No weak chapters yet') + '</small></div>' +
      (w[c].length ? w[c].map(row).join('') : '<div class="jfc-wempty">Chapters below 60% (after 3 or more answers) and chapters you mark show here.</div>') + '</div>';
    return '<div class="sec-head">Weak chapters' + (total ? ' (' + total + ')' : '') + '</div>' + open.map(group).join('');
  };

  /* ── prices for the student's class (website / Razorpay; the Play app shows Google's price) ── */
  window.jfPriceClass = function () { return myClass() || '12'; };
  window.jfPlanPrices = function (pid) {
    let cfg = null; try { cfg = JF_PLAN_CONFIG; } catch (e) {}
    const p = cfg && cfg.plans && cfg.plans[pid];
    if (!p) return {};
    const c = myClass();
    return (c && p.classPrices && p.classPrices[c]) || p.prices || {};
  };
  window.jfClassPlanLabel = function () {
    const c = myClass() || '12';
    return c === 'drop' ? 'Dropper · Class 11 + 12' : CLS_NAME[c] + ' chapters';
  };

  /* ── hooks into the app ── */
  function wrap(name, after) {
    const f = window[name];
    if (typeof f !== 'function' || f._jfc) return;
    const w = function () { const r = f.apply(this, arguments); try { if (r && typeof r.then === 'function') r.then(() => after.apply(this, arguments)).catch(() => {}); else after.apply(this, arguments); } catch (e) {} return r; };
    w._jfc = true;
    window[name] = w;
  }
  function hook() {
    // Plan or add-ons changed → re-filter (a purchase can open the other class at once).
    wrap('refreshPlanFromServer', () => { serverStatus = null; sync(); });
    // Onboarding: the class picked there is the student's class.
    wrap('selectLevel', () => { apply(true); sync(); });
    ['switchTab', 'renderSubjectGrid', 'renderSyllabus', 'renderNotes', 'renderProgress'].forEach((n) => wrap(n, () => { try { renderClassBanners(); } catch (e) {} }));
  }
  function start() {
    snapshot();
    hook();
    apply(true);
    // Sign-in state: sync with the server once Firebase knows the user.
    (function waitAuth(n) {
      try {
        if (typeof _jfFbReady !== 'undefined' && _jfFbReady && window.firebase && firebase.auth) {
          firebase.auth().onAuthStateChanged((u) => { serverStatus = null; if (u) setTimeout(sync, 800); else apply(true); });
          return;
        }
      } catch (e) {}
      if (n < 240) setTimeout(() => waitAuth(n + 1), 500);
    })(0);
    // The profile can change from other places (setup sheet, cloud restore): re-check now and then.
    let lastLevel = prof().level;
    setInterval(() => { const lv = prof().level; if (lv !== lastLevel) { lastLevel = lv; apply(true); if (user()) sync(); } }, 2000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
