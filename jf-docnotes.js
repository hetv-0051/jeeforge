/* JEEForge v8.3 — chapter notes as a document pop-up (Google Docs style page): a summary built on derivations, no
   formula lists. Content: jf-notes-<subject>.js (Markdown + LaTeX, rendered by renderAIResponseSafe — DOM only, no
   innerHTML with the text). Shown in the Notes tab grouped by class, only the student's open classes (jf-class.js).
   Physics notes are free; other subjects need the "formula_all" feature (Plus), like the old notes. */
(function () {
  'use strict';
  const FILES = { physics: '/jf-notes-physics.js', chemistry: '/jf-notes-chemistry.js', mathematics: '/jf-notes-mathematics.js', biology: '/jf-notes-biology.js' };
  const SUBJ = { physics: 'Physics', chemistry: 'Chemistry', mathematics: 'Maths', biology: 'Biology' };
  const loaded = {};
  const esc = (s) => (typeof jfEsc === 'function' ? jfEsc(s) : String(s == null ? '' : s));
  const syl = () => window.JF_SYL || { chapters: {}, order: {} };
  function load(subj) {
    if (!FILES[subj]) return Promise.resolve(false);
    if (loaded[subj]) return loaded[subj];
    loaded[subj] = new Promise((res) => {
      const s = document.createElement('script'); s.src = FILES[subj]; s.async = true;
      s.onload = () => res(true); s.onerror = () => { loaded[subj] = null; res(false); };
      document.head.appendChild(s);
    });
    return loaded[subj];
  }
  const open = (subj) => subj === 'physics' || (typeof can !== 'function' || can('formula_all'));
  const classOpen = (c) => (typeof jfClassOpen === 'function' ? jfClassOpen(String(c)) : true);

  function listHTML(subj) {
    const N = window.JF_DOCNOTES || {}, S = syl();
    // only chapters in the student's exam (x: M = JEE Main, A = JEE Advanced, N = NEET) and open classes
    const L = (() => { try { return profile.exam === 'NEET' ? 'N' : profile.exam === 'JEE_ADV' ? 'A' : 'M'; } catch (e) { return 'M'; } })();
    const ids = (S.order[subj] || []).filter((id) => N[id] && String(S.chapters[id].x || '').includes(L) && classOpen(S.chapters[id].c));
    if (!ids.length) return '';
    const lock = !open(subj);
    const groups = ['11', '12'].map((c) => [c, ids.filter((id) => String(S.chapters[id].c) === c)]).filter((g) => g[1].length);
    return '<div class="jfd-notes"><div class="sec-head">' + esc(SUBJ[subj]) + ' chapter notes</div>' +
      groups.map(([c, list]) => (groups.length > 1 ? '<div class="jfx-cls-head">Class ' + c + '</div>' : '') +
        '<div class="card jfd-list">' + list.map((id) => '<button class="jfd-row" data-onclick="jfOpenDocNote(\'' + id + '\')"><span class="jfd-r-t">' + esc(S.chapters[id].n) +
          '</span><span class="jfd-r-s">' + (lock ? '🔒 Plus' : readMin(N[id]) + ' min read') + '</span></button>').join('') + '</div>').join('') + '</div>';
  }
  const readMin = (txt) => Math.max(1, Math.round(String(txt).split(/\s+/).length / 180));

  async function inject() {
    const nc = document.getElementById('notes-content'); if (!nc) return;
    const subs = (typeof subjectsForExam === 'function' ? subjectsForExam(profile.exam === 'NEET' ? 'NEET' : 'JEE') : ['physics']).filter((s) => FILES[s]);
    for (const s of subs) await load(s);
    let box = document.getElementById('jfd-notes-box');
    if (!box) { box = document.createElement('div'); box.id = 'jfd-notes-box'; nc.insertBefore(box, nc.firstChild); }
    box.innerHTML = subs.map(listHTML).join('');
    // v8.3: the chapter notes replace the old formula-list notes (the formulas live on as flashcards)
    Array.from(nc.children).forEach((el) => { if (el !== box) el.style.display = 'none'; });
  }

  window.jfOpenDocNote = async function (id) {
    const S = syl(), ch = S.chapters[id]; if (!ch) return;
    if (!open(ch.s)) { if (typeof showUpgradeSheet === 'function') showUpgradeSheet('formula_all'); return; }
    await load(ch.s);
    const txt = (window.JF_DOCNOTES || {})[id]; if (!txt) return;
    const old = document.getElementById('jfd-pop'); if (old) old.remove();
    const o = document.createElement('div'); o.id = 'jfd-pop'; o.className = 'jfd-overlay';
    o.innerHTML = '<div class="jfd-doc" role="dialog" aria-label="' + esc(ch.n) + ' notes">' +
      '<div class="jfd-bar"><button class="jfd-x" aria-label="Close" data-onclick="document.getElementById(\'jfd-pop\').remove()">✕</button>' +
      '<span class="jfd-bar-t">' + esc(ch.n) + '</span>' +
      '<button class="jfd-a" aria-label="Smaller text" data-onclick="jfDocFont(-1)">A−</button><button class="jfd-a" aria-label="Bigger text" data-onclick="jfDocFont(1)">A+</button></div>' +
      '<div class="jfd-scroll"><article class="jfd-page"><div class="jfd-kicker">Class ' + esc(ch.c) + ' · ' + esc(SUBJ[ch.s] || ch.s) + ' · ' + readMin(txt) + ' min read</div>' +
      '<h1 class="jfd-h1">' + esc(ch.n) + '</h1><div class="jfd-body" id="jfd-body"></div>' +
      '<div class="jfd-foot">JEEForge notes · written with AI and reviewed for accuracy. Spotted a mistake? Tell us from Profile → Contact.</div></article></div></div>';
    o.addEventListener('click', (e) => { if (e.target === o) o.remove(); });
    document.body.appendChild(o);
    const body = document.getElementById('jfd-body');
    if (typeof renderAIResponseSafe === 'function') renderAIResponseSafe(body, txt); else body.textContent = txt;
    body.classList.add('jfd-md');
    applyFont();
  };
  let fs = 0; try { fs = Number(localStorage.getItem('jf_doc_fs') || 0); } catch (e) {}
  function applyFont() { const p = document.querySelector('#jfd-pop .jfd-page'); if (p) p.style.fontSize = (16 + fs * 1.5) + 'px'; }
  window.jfDocFont = function (d) { fs = Math.max(-2, Math.min(4, fs + d)); try { localStorage.setItem('jf_doc_fs', String(fs)); } catch (e) {} applyFont(); };

  // After the Notes tab renders (and when classes / plans change), add the chapter notes list on top.
  function hook() {
    const f = window.renderNotes;
    if (typeof f !== 'function' || f._jfd) return;
    const w = function () { const r = f.apply(this, arguments); inject(); return r; };
    w._jfd = true; window.renderNotes = w;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook); else hook();
})();
