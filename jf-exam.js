/* ═══════════════════════════════════════════════════════════════
   JEEForge v7.0 — EXAM ENGINE (loaded after app.js)
   1. Tracks: JEE (Main + Advanced) and NEET UG. Physics + Chemistry are shared.
   2. Question types: mcq (single), multi (one or more correct, JEE Adv partial
      marking), num (numerical / integer, exact value or range), match (List-I /
      List-II shown as a single-correct question), ar (assertion-reason).
   3. Mock test series: fixed, repeat-free tests built from the bank with a seed,
      plus real previous-year papers as full tests.
   4. Previous-year papers (verified): lazy-loaded from /data/pyq/*.json.
   ═══════════════════════════════════════════════════════════════ */

/* ── 1. TRACKS ─────────────────────────────────────────────────── */
const JF_TRACKS = {
  JEE:  { id: 'JEE',  label: 'JEE Main + Advanced', short: 'JEE',  icon: '📘', subjects: ['physics', 'chemistry', 'mathematics'], exams: ['JEE_MAIN', 'JEE_ADV'] },
  NEET: { id: 'NEET', label: 'NEET UG',             short: 'NEET', icon: '🩺', subjects: ['physics', 'chemistry', 'biology'],     exams: ['NEET'] }
};
const JF_EXAM_LABEL = { JEE_MAIN: 'JEE Main', JEE_ADV: 'JEE Advanced', NEET: 'NEET UG' };
window.JF_BANKS = window.JF_BANKS || {};

function jfTrack() { return (typeof profile !== 'undefined' && profile && profile.exam === 'NEET') ? 'NEET' : 'JEE'; }

/* Loads the track-only part of the bank (Maths for JEE, Biology for NEET) if it is not in Q yet. */
function jfEnsureTrackBank(track) {
  track = track || jfTrack();
  if (window.JF_BANKS[track]) return Promise.resolve(true);
  if (window._jfBankLoading && window._jfBankLoading[track]) return window._jfBankLoading[track];
  window._jfBankLoading = window._jfBankLoading || {};
  window._jfBankLoading[track] = new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = '/questions-' + track.toLowerCase() + '.js';
    s.onload = () => { _jfPlanCache = {}; resolve(!!window.JF_BANKS[track]); jfLoadPracticePyq(track); };
    s.onerror = () => { window._jfBankLoading[track] = null; resolve(false); };
    document.head.appendChild(s);
  });
  return window._jfBankLoading[track];
}

/* Bank counts per track (real numbers, never rounded up). */
function jfBankCounts() {
  const by = { physics: 0, chemistry: 0, mathematics: 0, biology: 0 };
  let pyq = 0;
  for (const q of Q) { if (q.pyq) { pyq++; continue; } if (by[q.s] != null) by[q.s]++; }
  return { by, pyq, JEE: by.physics + by.chemistry + by.mathematics, NEET: by.physics + by.chemistry + by.biology };
}
function jfFmt(n) { return Number(n || 0).toLocaleString('en-IN'); }

/* ── 2. QUESTION TYPES, SCORING, RICH TEXT ─────────────────────── */
const JF_LETTERS = ['A', 'B', 'C', 'D', 'E'];
function jfIsChoice(t) { return t === 'mcq' || t === 'ar' || t === 'match'; }
function jfNumRange(q) {
  const a = q.a;
  if (a && typeof a === 'object') return [Number(a.min), Number(a.max)];
  const t = q.tolerance != null ? Number(q.tolerance) : 0;
  return [Number(a) - t, Number(a) + t];
}
function jfNumOk(q, v) {
  v = parseFloat(v);
  if (isNaN(v)) return false;
  if (q.a && q.a.any) return q.a.any.some((r) => v >= r[0] - 1e-9 && v <= r[1] + 1e-9);
  const r = jfNumRange(q);
  return v >= r[0] - 1e-9 && v <= r[1] + 1e-9;
}
function jfAnsText(q) {
  const t = getQType(q);
  if (q.bonus) return 'any (marks to all)';
  if (t === 'num') { if (q.a && q.a.any) return q.a.any.map((r) => r[0] === r[1] ? String(r[0]) : r[0] + ' to ' + r[1]).join(' or '); const r = jfNumRange(q); return r[0] === r[1] ? String(r[0]) : (r[0] + ' to ' + r[1]); }
  if (t === 'multi') return (q.a || []).map((i) => JF_LETTERS[i]).join(', ');
  return JF_LETTERS[q.a] || '';
}
function jfUserAnsText(q, ans) {
  if (ans === undefined || ans === null || ans === '' || (Array.isArray(ans) && !ans.length)) return '—';
  if (Array.isArray(ans)) return ans.slice().sort().map((i) => JF_LETTERS[i]).join(', ');
  if (getQType(q) === 'num') return String(ans);
  return JF_LETTERS[ans] || '—';
}
/* Marks for one answer. mk = {correct, wrong, partial}. JEE Advanced multi-correct rule:
   all correct options chosen = full; only correct options chosen but not all = +1 per option
   chosen (this gives +3/+2/+1 exactly as in the JEE Advanced scheme); any wrong option = wrong. */
function jfMark(q, ans, mk) {
  mk = mk || { correct: 4, wrong: -1 };
  const empty = ans === undefined || ans === null || ans === '' || (Array.isArray(ans) && !ans.length);
  if (q.bonus) return { m: mk.correct, st: 'correct' };   // official: marks awarded to all
  if (empty) return { m: 0, st: 'skip' };
  const t = getQType(q);
  if (t === 'num') return jfNumOk(q, ans) ? { m: mk.correct, st: 'correct' } : { m: mk.wrong, st: 'wrong' };
  if (t === 'multi') {
    const key = new Set(q.a || []);
    const sel = [...new Set(ans)];
    if (sel.some((i) => !key.has(i))) return { m: mk.wrong, st: 'wrong' };
    if (sel.length === key.size) return { m: mk.correct, st: 'correct' };
    return mk.partial ? { m: sel.length, st: 'partial' } : { m: 0, st: 'partial' };
  }
  return ans === q.a ? { m: mk.correct, st: 'correct' } : { m: mk.wrong, st: 'wrong' };
}
function jfMarkLabel(mk, type) {
  if (!mk) return '+4 / −1';
  if (type === 'multi' && mk.partial) return '+' + mk.correct + ' · partial · ' + String(mk.wrong).replace('-', '−');
  return '+' + mk.correct + ' / ' + (mk.wrong ? String(mk.wrong).replace('-', '−') : '0');
}
const JF_TYPE_LABEL = { mcq: 'Single correct', multi: 'One or more correct', num: 'Numerical', match: 'Matching list', ar: 'Assertion–Reason' };

function jfEsc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
/* Text with $inline$ / $$display$$ maths → safe HTML (non-maths parts are escaped). */
function jfRich(s) {
  s = String(s == null ? '' : s);
  const out = [];
  let last = 0;
  const re = /\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g;
  let m;
  while ((m = re.exec(s))) {
    out.push(jfEsc(s.slice(last, m.index)).replace(/\n/g, '<br>'));
    const tex = m[1] || m[2];
    let html = null;
    if (typeof katex !== 'undefined') { try { html = katex.renderToString(tex, { throwOnError: false, displayMode: !!m[1] }); } catch (e) { html = null; } }
    out.push(html || ('<span class="jfx-tex">' + jfEsc(tex) + '</span>'));
    last = re.lastIndex;
  }
  out.push(jfEsc(s.slice(last)).replace(/\n/g, '<br>'));
  return out.join('');
}
/* Legacy bank text keeps its old rendering; PYQ text (q.tex) is escaped + KaTeX. */
function jfT(q, s) { return q && q.tex ? jfRich(s) : (s == null ? '' : s); }
function jfFigHTML(q) {
  if (!q || !q.fig) return '';
  const figs = Array.isArray(q.fig) ? q.fig : [q.fig];
  return figs.map((f) => '<img class="jfx-fig" src="' + jfEsc(f) + '" alt="Figure for this question" loading="lazy"/>').join('');
}
function jfListsHTML(q) {
  if (!q || !q.lists) return '';
  const L = q.lists, n = Math.max((L.I || []).length, (L.II || []).length);
  const li = L.lI || ['P', 'Q', 'R', 'S', 'T'], lii = L.lII || ['1', '2', '3', '4', '5'];
  let rows = '';
  for (let i = 0; i < n; i++) {
    rows += '<tr><td>' + (L.I[i] != null ? '<b>(' + li[i] + ')</b> ' + jfT(q, L.I[i]) : '') + '</td><td>' +
      (L.II[i] != null ? '<b>(' + lii[i] + ')</b> ' + jfT(q, L.II[i]) : '') + '</td></tr>';
  }
  return '<table class="jfx-lists"><thead><tr><th>' + jfEsc(L.hI || 'List-I') + '</th><th>' + jfEsc(L.hII || 'List-II') + '</th></tr></thead><tbody>' + rows + '</tbody></table>';
}
function jfQHTML(q) { return (q.tex ? jfRich(q.q) : jfEsc(q.q)) + jfFigHTML(q) + jfListsHTML(q); }
/* Mock/review body: legacy bank text is trusted HTML (as before); PYQ text is escaped + KaTeX. */
function jfQBody(q) { return q.tex ? jfQHTML(q) : String(q.q || '').replace(/\n/g, '<br>') + jfFigHTML(q) + jfListsHTML(q); }
let JF_HOT = {};   // exam -> Set('subject|chapter') of the most-asked chapters (top 25%, at least 3 PYQs)
function jfComputeHot(idx) {
  JF_HOT = {};
  ['JEE_MAIN', 'JEE_ADV', 'NEET'].forEach((ex) => {
    const m = {};
    (idx.papers || []).filter((p) => p.exam === ex).forEach((p) => Object.keys(p.chapters || {}).forEach((k) => { m[k] = (m[k] || 0) + p.chapters[k]; }));
    const rows = Object.keys(m).filter((k) => m[k] >= 3 && !/\|General$/.test(k)).sort((a, b) => m[b] - m[a]);
    JF_HOT[ex] = new Map(rows.slice(0, Math.max(1, Math.ceil(rows.length * 0.25))).map((k) => [k, m[k]]));
  });
}
function jfHotBadge(q) {
  if (!q) return '';
  const ex = q.pyq ? q.pyq.exam : ((typeof profile !== 'undefined' && profile && profile.exam) || 'JEE_MAIN');
  const n = JF_HOT[ex] && JF_HOT[ex].get(q.s + '|' + q.ch);
  let out = n ? '<span class="jfx-badge jfx-badge-hot" title="Chapter asked ' + n + ' times in verified papers">🔥 Most asked</span>' : '';
  if (q.rep && q.rep.n > 1) out += '<span class="jfx-badge jfx-badge-rep" title="Similar question asked in: ' + jfEsc(q.rep.yrs.join(', ')) + '">🔁 Pattern asked ' + q.rep.n + '× · ' + jfEsc(jfYearSpan(q.rep.yrs)) + '</span>';
  if (q.fig && Array.isArray(q.fig) && q.fig.length > 1 && q.img) out += '<span class="jfx-badge">Paragraph</span>';
  return out;
}
function jfYearSpan(yrs) {
  const ys = [...new Set((yrs || []).map((t) => +t.split(' ').pop()))].sort();
  return ys.length > 3 ? ys[0] + '–' + ys[ys.length - 1] : ys.join(', ');
}
/* "Similar questions from other years" under a solution, with a one-tap practice set. */
function jfSimilarHTML(q) {
  if (!q || !q.rep || !q.rep.sim || !q.rep.sim.length) return '';
  const byId = new Map(Q.map((x) => [x.id, x]));
  const have = q.rep.sim.map((id) => byId.get(id)).filter(Boolean);
  return '<div class="jfx-similar"><div class="jfx-similar-h">🔁 This pattern was asked ' + q.rep.n + '×: ' + jfEsc(q.rep.yrs.join(' · ')) + '</div>' +
    (have.length ? '<div class="jfx-similar-l">' + have.slice(0, 5).map((x) => '<span>' + jfEsc(x.pyq ? x.pyq.label : '') + '</span>').join('') + '</div>' +
      '<button class="jfx-chip on" data-onclick="jfPractiseSimilar(' + q.id + ')">Practise these ' + have.length + ' similar PYQs →</button>' : '<div class="jfx-sub">Turn on more PYQ sources in Practice to see them.</div>') + '</div>';
}
function jfPractiseSimilar(id) {
  const byId = new Map(Q.map((x) => [x.id, x])); const q = byId.get(id);
  if (!q || !q.rep) return;
  const pool = q.rep.sim.map((j) => byId.get(j)).filter(Boolean);
  if (typeof jfStartQuizSet === 'function') jfStartQuizSet(pool, 'mostasked');
}
/* v8.1 official labels, only where true: every PYQ is a REAL exam question, set by the NTA (JEE Main, NEET) or the
   IITs (JEE Advanced). "Official paper" / "official key" only for papers whose copy / key is official (data/pyq/index.json
   source + answerKey); most copies come from coaching solution booklets with the printed answer. */
const JF_EXAM_BODY = { JEE_MAIN: 'NTA', NEET: 'NTA', JEE_ADV: 'IIT' };
function jfPyqBadge(q) {
  if (!q || !q.pyq) return '';
  const body = JF_EXAM_BODY[q.pyq.exam] || '';
  const tip = 'Real ' + (JF_EXAM_LABEL[q.pyq.exam] || '') + ' question, set by ' + (body === 'IIT' ? 'the IITs' : 'the NTA') + '. ' +
    (q.pyq.official ? 'Copy from the official paper. ' : 'Copy from a published solutions booklet. ') + (q.pyq.officialKey ? 'Answer: official key.' : 'Answer: key printed with the question.');
  return '<span class="jfx-badge jfx-badge-pyq" title="' + jfEsc(tip) + '">' + (body ? body + ' · ' : '') + 'Real exam · ' + jfEsc(q.pyq.label || '') +
    (q.pyq.official ? ' · Official paper' : '') + (q.pyq.officialKey ? ' · Official key' : '') + '</span>';
}

/* A numeric single-correct question can be asked as a numerical-entry question:
   same question, the student types the value instead of picking it. */
const JF_NUM_OPT = /^\s*([-−]?\d+(?:\.\d+)?)\s*([a-zA-Zµμ°%Ω/²³⁻¹·\s.\-]{0,12})$/;
const JF_NUM_BAD = /which|following|option|statement|correct about|incorrect|true|false|not /i;
function jfNumericForm(q) {
  if (!q || getQType(q) !== 'mcq' || !Array.isArray(q.o) || q.o.length !== 4 || q.pyq) return null;
  if (JF_NUM_BAD.test(q.q || '')) return null;
  const p = q.o.map((o) => String(o).match(JF_NUM_OPT));
  if (p.some((x) => !x)) return null;
  const units = new Set(p.map((x) => x[2].trim()));
  if (units.size > 1) return null;
  const v = parseFloat(p[q.a][1].replace('−', '-'));
  if (!isFinite(v)) return null;
  const unit = [...units][0];
  const tol = Number.isInteger(v) ? 0 : Math.max(0.01, Math.abs(v) * 0.01);
  return Object.assign({}, q, {
    type: 'num', o: null, a: v, tolerance: Math.round(tol * 1000) / 1000, _derived: true, _origId: q.id,
    q: String(q.q).replace(/[:：]\s*$/, '') + (unit ? ' (answer in ' + unit + ')' : '') + '\nType the value.'
  });
}

/* ── 3. PRACTICE SCREEN: multi-correct ────────────────────────── */
let _jfMultiSel = [];
function jfMultiOptsHTML(q) {
  _jfMultiSel = [];
  return '<div class="jfx-hint">One or more options are correct. Tick all that apply, then check.</div>' +
    (q.o || []).map((opt, i) => '<button class="opt-btn jfx-multi" data-onclick="jfToggleMulti(' + i + ')" id="opt-' + i + '" aria-pressed="false"' +
      ' style="background:var(--card);border:1.5px solid var(--border);"><span class="opt-circle jfx-box" style="background:var(--card2);color:var(--text2);">' + JF_LETTERS[i] + '</span>' +
      '<span style="font-size:14px;flex:1;color:var(--text2);line-height:1.4;">' + jfT(q, opt) + '</span></button>').join('') +
    '<button class="btn-primary" id="jfx-multi-check" data-onclick="submitMultiAnswer()" style="margin-top:6px;" disabled>Check answer</button>';
}
function jfToggleMulti(i) {
  if (chosen !== null) return;
  const k = _jfMultiSel.indexOf(i);
  if (k >= 0) _jfMultiSel.splice(k, 1); else _jfMultiSel.push(i);
  const btn = document.getElementById('opt-' + i);
  if (btn) {
    const on = _jfMultiSel.includes(i);
    btn.style.borderColor = on ? 'var(--accent)' : 'var(--border)';
    btn.style.background = on ? 'var(--accentLight)' : 'var(--card)';
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    const c = btn.querySelector('.opt-circle');
    if (c) { c.style.background = on ? 'var(--accent)' : 'var(--card2)'; c.style.color = on ? '#fff' : 'var(--text2)'; }
  }
  const chk = document.getElementById('jfx-multi-check');
  if (chk) chk.disabled = !_jfMultiSel.length;
}
function submitMultiAnswer() {
  if (chosen !== null || !_jfMultiSel.length) return;
  stopTimer();
  chosen = _jfMultiSel.slice().sort();
  const r = jfMark(quizQ, chosen, { correct: 4, wrong: -2, partial: true });
  const correct = r.st === 'correct';
  _recordQuestionTime(correct);
  if (!correct) srsOnWrong(quizQ); else if (_spacedReviewMode) srsOnCorrect(quizQ.id);
  updateStatsFor(correct, quizQ);
  sesStats.total++; if (correct) sesStats.correct++;
  questionHistory.add(quizQ.id);
  renderQuizResult();
  if (!correct) jfShowReasonChips();
  renderSesStats();
  updateHeader();
}
function jfRenderMultiResult() {
  const q = quizQ, key = new Set(q.a || []), sel = new Set(Array.isArray(chosen) ? chosen : []);
  (q.o || []).forEach((_, i) => {
    const btn = document.getElementById('opt-' + i);
    if (!btn) return;
    const c = btn.querySelector('.opt-circle');
    const ok = key.has(i), picked = sel.has(i);
    btn.style.cursor = 'default';
    btn.style.background = ok ? 'var(--successBg)' : picked ? 'var(--dangerBg)' : 'var(--card2)';
    btn.style.borderColor = ok ? 'var(--success)' : picked ? 'var(--danger)' : 'var(--border)';
    if (c) { c.style.background = ok ? 'var(--success)' : picked ? 'var(--danger)' : 'var(--card2)'; c.style.color = ok || picked ? '#fff' : 'var(--text3)'; c.textContent = ok ? '✓' : picked ? '✗' : JF_LETTERS[i]; }
  });
  const chk = document.getElementById('jfx-multi-check'); if (chk) chk.remove();
  const r = chosen === -1 ? { st: 'wrong', m: 0 } : jfMark(q, chosen, { correct: 4, wrong: -2, partial: true });
  const col = r.st === 'correct' ? 'success' : r.st === 'partial' ? 'warn' : 'danger';
  const msg = chosen === -1 ? '⏰ Time Up!' : r.st === 'correct' ? '✓ Correct! (+4)' : r.st === 'partial' ? '◐ Partly correct (+' + r.m + ' in JEE Advanced marking)' : '✗ Incorrect (−2 in JEE Advanced marking)';
  (document.getElementById('q-result') || {}).innerHTML = jfSolutionBlock(q, msg, col, 'Correct: ' + jfAnsText(q));
}
function jfSolutionBlock(q, msg, col, extra) {
  return '<div style="margin-top:14px;padding:12px 16px;border-radius:10px;border:1px solid var(--' + col + 'Bdr,var(--border));background:var(--' + col + 'Bg);display:flex;justify-content:space-between;align-items:center;gap:8px;">' +
    '<div style="font-weight:700;color:var(--' + col + ');font-size:14px;">' + msg + (extra ? '<div style="font-size:12px;font-weight:600;margin-top:2px;">' + jfEsc(extra) + '</div>' : '') + '</div>' +
    '<button data-onclick="toggleSolution()" style="background:none;border:none;color:var(--accent);font-size:13px;font-weight:700;cursor:pointer;" id="sol-btn">View Solution</button></div>' +
    '<div id="sol-box" style="display:none;background:var(--successBg);border-radius:10px;padding:14px;border:1px solid var(--successBdr);margin-top:10px;">' +
    '<div style="font-size:13px;font-weight:700;color:var(--success);margin-bottom:6px;">📐 Solution</div>' +
    '<div class="jfx-sol">' + jfT(q, q.sol) + '</div>' +
    (q.con ? '<div style="background:var(--successBdr)22;border-radius:8px;padding:8px 12px;margin-top:10px;"><span style="font-size:12px;font-weight:700;color:var(--success);">🔑 Key Concept: </span><span style="font-size:12px;color:var(--success);">' + jfT(q, q.con) + '</span></div>' : '') +
    '<button data-onclick="jfReportQuestion(' + JSON.stringify(String(q.id)).replace(/"/g, '&quot;') + ')" style="display:block;margin-top:8px;background:none;border:none;color:var(--text3);font-size:11px;font-weight:700;cursor:pointer;text-decoration:underline;">Report an error in this question</button>' +
    (q.src ? '<div style="margin-top:8px;font-size:11px;color:var(--text3);">📖 Source: ' + jfEsc(q.src) + '</div>' : '') + jfSimilarHTML(q) +
    '</div><button data-onclick="nextQuestion()" class="btn-primary" style="margin-top:14px;">Next Question →</button>';
}

/* ── 4. SEEDED HELPERS ─────────────────────────────────────────── */
function jfHash(str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
function jfRng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function jfSeedShuffle(arr, seed) { const a = arr.slice(), r = jfRng(seed); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function jfSeedOpts(q, seed) {
  if (getQType(q) !== 'mcq' || !jfCanShuffle(q)) return Object.assign({}, q);
  const idx = jfSeedShuffle(q.o.map((_, i) => i), seed);
  return Object.assign({}, q, { o: idx.map((i) => q.o[i]), a: idx.indexOf(q.a), _shuf: 1 });
}

/* ── 5. SYLLABUS HELPERS (class 11/12, Botany/Zoology) ─────────── */
const JF_C12 = {
  physics: /electr|magnet|current|capacit|optic|ray|lens|mirror|interference|diffraction|polari|atom|nucle|dual nature|photo|semiconductor|communication|alternating|induction|electromagnetic|modern|x-?ray/i,
  chemistry: /solution|electrochem|chemical kinetic|kinetics|surface|solid state|d-?block|f-?block|d and f|coordination|halo|alcohol|phenol|ether|aldehyde|ketone|carbonyl|carboxylic|amine|nitrogen compound|biomolecule|polymer|everyday|metallurg|isolation of element|p-?block.*(15|16|17|18)/i,
  mathematics: /matri|determinant|inverse trig|continuity|differentiab|derivative|integra|area under|differential equation|vector|three[- ]dimensional|3d|linear programming|bayes|conditional prob/i,
  biology: /reproduc|inherit|genetic|molecular basis|evolution|human health|microbes|biotech|organisms?\s*(&|and)\s*population|ecosystem|biodiversity|environmental issue|ecology/i
};
function jfClassOf(q) {
  const exact = (CLASS11_CHAPTERS[q.s] || []).includes(q.ch);
  if (exact) return 11;
  return (JF_C12[q.s] && JF_C12[q.s].test(q.ch || '')) ? 12 : 11;
}
const JF_BOTANY = /plant|photosynth|flowering|mineral|kingdom (monera|protista|fungi)|monera|protista|fungi|viruses|biological classification|living world|cell|genetic|inherit|ecolog|ecosystem|organisms?\s*(&|and)\s*population|biodiversity|environmental|microbes|reproduction in organisms/i;
function jfBioPart(q) { return JF_BOTANY.test(q.ch || '') ? 'botany' : 'zoology'; }
function jfInExamFor(q, exam) {
  if (q.pyq && !jfPyqAllowed(q, exam)) return false;
  if (exam === 'NEET' && q.s === 'mathematics') return false;
  if (exam !== 'NEET' && q.s === 'biology') return false;
  // v8.1: our own questions follow the official syllabus (jf-syllabus.js): chapter and topic must be in this exam.
  // Previous-year questions keep the older rule below (they were in the syllabus of their year).
  if (!q.pyq && q.c && window.JF_SYL && JF_SYL.chapters[q.c]) {
    const L = exam === 'JEE_MAIN' ? 'M' : exam === 'JEE_ADV' ? 'A' : exam === 'NEET' ? 'N' : '';
    const c = JF_SYL.chapters[q.c], tx = q.t && c.t[q.t];
    if (L && !(typeof tx === 'string' ? tx : c.x).includes(L)) return false;
    return true;
  }
  if (exam === 'NEET') return true;
  if (exam === 'JEE_MAIN' && JF_JEE_MAIN_DROPPED.test(q.ch || '')) return false;
  return true;
}

/* ── 6. MOCK SERIES CATALOG ────────────────────────────────────── */
const JF_MK = { main: { correct: 4, wrong: -1 }, advS: { correct: 3, wrong: -1 }, advN: { correct: 4, wrong: 0 }, advM: { correct: 4, wrong: -2, partial: true }, neet: { correct: 4, wrong: -1 } };
const JF_SUBJ_NAME = { physics: 'Physics', chemistry: 'Chemistry', mathematics: 'Mathematics', biology: 'Biology', botany: 'Botany', zoology: 'Zoology' };
const JF_SUBJ_ABBR = { physics: 'Phy', chemistry: 'Chem', mathematics: 'Maths', botany: 'Bot', zoology: 'Zoo', biology: 'Bio' };
function jfMainSecs(subjects, nA, nB) {
  const out = [];
  subjects.forEach((s) => {
    out.push({ subject: s, type: 'mcq', count: nA, marking: JF_MK.main, name: JF_SUBJ_ABBR[s] + ' · A', label: JF_SUBJ_NAME[s] + ' — Section A (MCQ)' });
    if (nB) out.push({ subject: s, type: 'num', count: nB, marking: JF_MK.main, name: JF_SUBJ_ABBR[s] + ' · B', label: JF_SUBJ_NAME[s] + ' — Section B (Numerical)' });
  });
  return out;
}
function jfAdvSecs(subjects, nS, nN) {
  const out = [];
  subjects.forEach((s) => {
    out.push({ subject: s, type: 'mcq', count: nS, marking: JF_MK.advS, name: JF_SUBJ_ABBR[s] + ' · S1', label: JF_SUBJ_NAME[s] + ' — Single correct' });
    out.push({ subject: s, type: 'num', count: nN, marking: JF_MK.advN, name: JF_SUBJ_ABBR[s] + ' · S2', label: JF_SUBJ_NAME[s] + ' — Numerical (no negative)' });
  });
  return out;
}
function jfNeetSecs(parts, n) {
  return parts.map((p) => ({ subject: p === 'botany' || p === 'zoology' ? 'biology' : p, part: (p === 'botany' || p === 'zoology') ? p : null, type: 'mcq', count: n, marking: JF_MK.neet, name: JF_SUBJ_NAME[p], label: JF_SUBJ_NAME[p] }));
}
const JF_PCM = ['physics', 'chemistry', 'mathematics'];
const JF_ADV_NOTE = 'Single-correct (+3/−1) and numerical (+4/0) sections. Multi-correct and matching questions are in the real JEE Advanced papers under Previous Year Papers.';
const JF_SERIES = [
  // v7.9 mini mocks: 15 questions in 30 minutes with the real marking. Not counted as full mocks; on the Free plan the
  // 15 questions count toward the daily question limit (server-checked in startMockTest).
  { id: 'JM_MINI', track: 'JEE', exam: 'JEE_MAIN', mini: true, icon: '⚡', color: '#0EA5E9', title: 'Mini Mocks', pattern: '15 Q · 60 marks · 30 min · NTA marking', time: 30, max: 30, sections: jfMainSecs(JF_PCM, 4, 1) },
  { id: 'JA_MINI', track: 'JEE', exam: 'JEE_ADV', mini: true, icon: '⚡', color: '#0EA5E9', title: 'Mini Mocks (Adv)', pattern: '15 Q · hard + extreme · 45 min', time: 45, diff: ['hard', 'extreme'], max: 30, sections: jfAdvSecs(JF_PCM, 3, 2) },
  { id: 'NT_MINI', track: 'NEET', exam: 'NEET', mini: true, icon: '⚡', color: '#0EA5E9', title: 'Mini Mocks', pattern: '15 Q · 60 marks · 30 min · NTA marking', time: 30, max: 30, sections: jfNeetSecs(['physics', 'chemistry', 'botany', 'zoology'], 4).map((x, i) => Object.assign(x, { count: i === 3 ? 3 : 4 })) },
  { id: 'JM_PYQ', track: 'JEE', exam: 'JEE_MAIN', pyq: 'JEE_MAIN', icon: '📜', color: '#B45309', title: 'Real NTA Questions — JEE Main (PYQ mix)', pattern: '75 real JEE Main PYQs from different shifts · 300 marks · 3 h', time: 180, max: 30, sections: jfMainSecs(JF_PCM, 20, 5) },
  { id: 'JA_PYQ', track: 'JEE', exam: 'JEE_ADV', pyq: 'JEE_ADV', icon: '📜', color: '#B45309', title: 'Real IIT Questions — JEE Advanced (PYQ mix)', pattern: 'Real JEE Advanced / IIT-JEE PYQs (2007–2025) · 42 Q · 3 h', time: 180, max: 20, sections: jfAdvSecs(JF_PCM, 8, 6) },
  { id: 'NT_PYQ', track: 'NEET', exam: 'NEET', pyq: 'NEET', icon: '📜', color: '#B45309', title: 'Real NTA Questions — NEET (PYQ mix)', pattern: '180 real NEET PYQs (2020–2025) · 720 marks · 3 h', time: 180, max: 10, sections: jfNeetSecs(['physics', 'chemistry', 'botany', 'zoology'], 45) },
  { id: 'JM_FULL', track: 'JEE', exam: 'JEE_MAIN', icon: '📘', color: '#3B82F6', title: 'JEE Main Full Tests', pattern: 'NTA pattern · 75 Q · 300 marks · 3 h', time: 180, rankable: true, max: 30, sections: jfMainSecs(JF_PCM, 20, 5) },
  { id: 'JM_C11', track: 'JEE', exam: 'JEE_MAIN', icon: '📗', color: '#0EA5E9', title: 'JEE Main Part Tests — Class 11', pattern: 'Class 11 syllabus · 75 Q · 3 h', time: 180, cls: 11, max: 15, sections: jfMainSecs(JF_PCM, 20, 5) },
  { id: 'JM_C12', track: 'JEE', exam: 'JEE_MAIN', icon: '📙', color: '#6366F1', title: 'JEE Main Part Tests — Class 12', pattern: 'Class 12 syllabus · 75 Q · 3 h', time: 180, cls: 12, max: 15, sections: jfMainSecs(JF_PCM, 20, 5) },
  { id: 'JM_PHY', track: 'JEE', exam: 'JEE_MAIN', icon: '⚛️', color: '#2563EB', title: 'Sectional Tests — Physics', pattern: '25 Q · 100 marks · 1 h', time: 60, max: 30, sections: jfMainSecs(['physics'], 20, 5) },
  { id: 'JM_CHE', track: 'JEE', exam: 'JEE_MAIN', icon: '🧪', color: '#059669', title: 'Sectional Tests — Chemistry', pattern: '25 Q · 100 marks · 1 h', time: 60, max: 30, sections: jfMainSecs(['chemistry'], 20, 5) },
  { id: 'JM_MAT', track: 'JEE', exam: 'JEE_MAIN', icon: '📐', color: '#7C3AED', title: 'Sectional Tests — Maths', pattern: '25 Q · 100 marks · 1 h', time: 60, max: 30, sections: jfMainSecs(['mathematics'], 20, 5) },
  { id: 'JA_FULL', track: 'JEE', exam: 'JEE_ADV', icon: '🏆', color: '#D97706', title: 'JEE Advanced Full Tests', pattern: 'Paper-style · hard + extreme · 42 Q · 144 marks · 3 h', note: JF_ADV_NOTE, time: 180, diff: ['hard', 'extreme'], max: 30, sections: jfAdvSecs(JF_PCM, 8, 6) },
  { id: 'JA_C11', track: 'JEE', exam: 'JEE_ADV', icon: '📗', color: '#0EA5E9', title: 'JEE Advanced Part Tests — Class 11', pattern: 'Class 11 syllabus · 42 Q · 3 h', note: JF_ADV_NOTE, time: 180, cls: 11, diff: ['hard', 'extreme'], max: 15, sections: jfAdvSecs(JF_PCM, 8, 6) },
  { id: 'JA_C12', track: 'JEE', exam: 'JEE_ADV', icon: '📙', color: '#6366F1', title: 'JEE Advanced Part Tests — Class 12', pattern: 'Class 12 syllabus · 42 Q · 3 h', note: JF_ADV_NOTE, time: 180, cls: 12, diff: ['hard', 'extreme'], max: 15, sections: jfAdvSecs(JF_PCM, 8, 6) },
  { id: 'JA_PHY', track: 'JEE', exam: 'JEE_ADV', icon: '⚛️', color: '#2563EB', title: 'Sectional Tests — Physics (Adv)', pattern: 'Hard + extreme · 14 Q · 48 marks · 1 h', time: 60, diff: ['hard', 'extreme'], max: 30, sections: jfAdvSecs(['physics'], 8, 6) },
  { id: 'JA_CHE', track: 'JEE', exam: 'JEE_ADV', icon: '🧪', color: '#059669', title: 'Sectional Tests — Chemistry (Adv)', pattern: 'Hard + extreme · 14 Q · 48 marks · 1 h', time: 60, diff: ['hard', 'extreme'], max: 30, sections: jfAdvSecs(['chemistry'], 8, 6) },
  { id: 'JA_MAT', track: 'JEE', exam: 'JEE_ADV', icon: '📐', color: '#7C3AED', title: 'Sectional Tests — Maths (Adv)', pattern: 'Hard + extreme · 14 Q · 48 marks · 1 h', time: 60, diff: ['hard', 'extreme'], max: 30, sections: jfAdvSecs(['mathematics'], 8, 6) },
  { id: 'JM_SPEED', track: 'JEE', exam: 'JEE_MAIN', icon: '⏱️', color: '#EC4899', title: 'Speed Drills', pattern: '30 Q · 40 min · +4/−1', time: 40, max: 30, sections: jfMainSecs(JF_PCM, 10, 0) },
  { id: 'NT_FULL', track: 'NEET', exam: 'NEET', icon: '🩺', color: '#10B981', title: 'NEET UG Full Tests', pattern: 'NTA pattern · 180 Q · 720 marks · 3 h', time: 180, rankable: true, max: 30, sections: jfNeetSecs(['physics', 'chemistry', 'botany', 'zoology'], 45) },
  { id: 'NT_C11', track: 'NEET', exam: 'NEET', icon: '📗', color: '#0EA5E9', title: 'NEET Part Tests — Class 11', pattern: 'Class 11 syllabus · 90 Q · 360 marks · 90 min', time: 90, cls: 11, max: 15, sections: jfNeetSecs(['physics', 'chemistry', 'botany', 'zoology'], 22).map((s, i) => Object.assign(s, { count: i < 2 ? 23 : 22 })) },
  { id: 'NT_C12', track: 'NEET', exam: 'NEET', icon: '📙', color: '#6366F1', title: 'NEET Part Tests — Class 12', pattern: 'Class 12 syllabus · 90 Q · 360 marks · 90 min', time: 90, cls: 12, max: 15, sections: jfNeetSecs(['physics', 'chemistry', 'botany', 'zoology'], 22).map((s, i) => Object.assign(s, { count: i < 2 ? 23 : 22 })) },
  { id: 'NT_PHY', track: 'NEET', exam: 'NEET', icon: '⚛️', color: '#2563EB', title: 'Sectional Tests — Physics', pattern: '45 Q · 180 marks · 45 min', time: 45, max: 30, sections: jfNeetSecs(['physics'], 45) },
  { id: 'NT_CHE', track: 'NEET', exam: 'NEET', icon: '🧪', color: '#059669', title: 'Sectional Tests — Chemistry', pattern: '45 Q · 180 marks · 45 min', time: 45, max: 30, sections: jfNeetSecs(['chemistry'], 45) },
  { id: 'NT_BIO', track: 'NEET', exam: 'NEET', icon: '🧬', color: '#16A34A', title: 'Sectional Tests — Biology', pattern: 'Botany 45 + Zoology 45 · 90 min', time: 90, max: 30, sections: jfNeetSecs(['botany', 'zoology'], 45) },
  { id: 'NT_SPEED', track: 'NEET', exam: 'NEET', icon: '⏱️', color: '#EC4899', title: 'Speed Drills', pattern: '40 Q · 40 min · +4/−1', time: 40, max: 30, sections: jfNeetSecs(['physics', 'chemistry', 'botany', 'zoology'], 10) }
];
function jfSeries(id) { return JF_SERIES.find((s) => s.id === id) || null; }

/* Plan = for each section, the seeded question pool; nTests = how many repeat-free tests fit. */
let _jfPlanCache = {};
function jfSeriesPlan(series) {
  const ck = series.id + ':' + Q.length;
  if (_jfPlanCache[ck]) return _jfPlanCache[ck];
  const used = new Set();
  const base = (sec, diffs) => Q.filter((q) => (series.pyq ? (q.pyq && q.pyq.exam === series.pyq) : (!q.pyq && jfInExamFor(q, series.exam))) && q.s === sec.subject &&
    (!sec.part || (q.part && q.part !== 'biology' ? q.part : jfBioPart(q)) === sec.part) && (!series.cls || jfClassOf(q) === series.cls) && (!diffs || diffs.includes(q.d)));
  const pools = new Array(series.sections.length);
  const order = series.sections.map((s, i) => i).sort((a, b) => (series.sections[a].type === 'num' ? 0 : 1) - (series.sections[b].type === 'num' ? 0 : 1));
  for (const i of order) {
    const sec = series.sections[i];
    const pick = (diffs) => {
      const b = base(sec, diffs).filter((q) => !used.has(q.id));
      if (sec.type === 'num') return b.filter((q) => getQType(q) === 'num').concat(b.filter((q) => getQType(q) === 'mcq' && jfNumericForm(q)));
      return b.filter((q) => jfIsChoice(getQType(q)));
    };
    let pool = pick(series.diff);
    if (series.diff && pool.length < sec.count) pool = pick(['medium'].concat(series.diff));
    pool = jfSeedShuffle(pool.sort((a, b) => a.id - b.id), jfHash(series.id + '|' + i));
    pools[i] = pool;
    pool.forEach((q) => used.add(q.id));
  }
  const nTests = Math.min(series.max || 30, ...series.sections.map((s, i) => Math.floor(pools[i].length / s.count)));
  return (_jfPlanCache[ck] = { pools, nTests: Math.max(0, nTests) });
}
function jfBuildBankTest(series, n) {
  const plan = jfSeriesPlan(series);
  if (n < 1 || n > plan.nTests) return null;
  const qs = [];
  series.sections.forEach((sec, si) => {
    plan.pools[si].slice((n - 1) * sec.count, n * sec.count).forEach((q, k) => {
      let mq = sec.type === 'num' && getQType(q) !== 'num' ? jfNumericForm(q) : jfSeedOpts(q, jfHash(series.id + '#' + n + '#' + q.id));
      mq = Object.assign(mq, { _section: si, _sectionType: sec.type, _sectionLabel: sec.label, _marking: sec.marking, _origId: q.id });
      qs.push(mq);
    });
  });
  return {
    key: series.id + '#' + n, series: series.id, testNo: n, exam: series.exam, track: series.track,
    label: series.title.replace(/ Tests?$/, '') + ' · Test ' + n, time: series.time, rankable: !!series.rankable,
    sections: series.sections.map((s) => ({ name: s.name, label: s.label, subject: s.subject, type: s.type, count: s.count, marking: s.marking })),
    questions: qs
  };
}

/* ── 7. PREVIOUS-YEAR PAPERS (verified only) ───────────────────── */
let JF_PYQ_INDEX = null;
const JF_PAPERS = {};
async function jfPyqIndex() {
  if (JF_PYQ_INDEX) return JF_PYQ_INDEX;
  try {
    const r = await fetch('/data/pyq/index.json', { cache: 'no-cache' });
    JF_PYQ_INDEX = r.ok ? await r.json() : { papers: [] };
  } catch (e) { JF_PYQ_INDEX = { papers: [] }; }
  try { jfComputeHot(JF_PYQ_INDEX); } catch (e) {}
  return JF_PYQ_INDEX;
}
/* Turns a stored PYQ into an app question (options/solution text for image questions). */
function jfNormPyq(x, meta, pid) {
  const q = Object.assign({ d: 'hard', con: '' }, x, {
    tex: 1, noShuf: 1, src: meta.label + ' · ' + (JF_SUBJ_NAME[x.part] || JF_SUBJ_NAME[x.s] || x.s) + ' Q' + (x.qno || x.n),
    pyq: { id: pid, exam: meta.exam, year: meta.year, paper: meta.paper || null, shift: meta.shift || null, date: meta.date || null, n: x.n,
      official: /^official/i.test(meta.source || ''), officialKey: /official/i.test(meta.answerKey || '') || /official[^.]*answer key/i.test(meta.source || ''),
      label: JF_EXAM_LABEL[meta.exam] + ' ' + (meta.short || meta.label) + ' · Q' + (x.qno || x.n) }
  });
  if (q.img && !q.o && getQType(q) !== 'num') q.o = ['Option A', 'Option B', 'Option C', 'Option D'];
  if (!q.sol) q.sol = 'Answer: ' + jfAnsText(q) + (q.pyq.officialKey ? ' (official answer key).' : ' (key printed with the question in the source booklet).') + '\nA step-by-step JEEForge solution for this question is being written.';
  return q;
}
/* PYQs may appear in practice for the student's track; JEE Advanced PYQs need the plan that unlocks them. */
/* Which previous-year questions a student's practice draws from.
   JEE Main  → JEE Main PYQs; JEE Advanced PYQs only if they switch them on.
   JEE Adv   → JEE Main + JEE Advanced PYQs.
   NEET      → NEET PYQs; JEE Main/Advanced Physics + Chemistry PYQs only if they switch them on. */
function jfPyqMix(exam) {
  const s = (typeof LS !== 'undefined' && LS.get('jf_pyq_mix', {})) || {};
  if (exam === 'NEET') return { NEET: true, JEE_MAIN: !!s.neetJee, JEE_ADV: !!s.neetJee };
  if (exam === 'JEE_ADV') return { JEE_MAIN: true, JEE_ADV: true, NEET: false };
  return { JEE_MAIN: true, JEE_ADV: false, NEET: false };   // v8.3: Advanced is only for students who chose JEE Advanced
}
/* v8.3: plan side (Plus or Pro). NEET students use it for the optional JEE Physics + Chemistry PYQs. */
function jfAdvPlanOk() { try { return JF_PLAN_CONFIG ? can('pyq_jee_advanced') : isPlanAtLeast('basic'); } catch (e) { return false; } }
/* The JEE Advanced section: students who chose JEE Advanced, on Plus or Pro. */
function jfIsAdvStudent() { try { return (typeof profile !== 'undefined' && profile && profile.exam) === 'JEE_ADV'; } catch (e) { return false; } }
function jfAdvUnlocked() { const ex = (typeof profile !== 'undefined' && profile && profile.exam) || 'JEE_MAIN'; return ex === 'NEET' ? jfAdvPlanOk() : jfIsAdvStudent() && jfAdvPlanOk(); }
function jfPyqAllowed(q, exam) {
  if (!q.pyq) return true;
  const ex = q.pyq.exam, mix = jfPyqMix(exam);
  if (!mix[ex]) return false;
  if (exam === 'NEET' && ex !== 'NEET' && (q.s !== 'physics' && q.s !== 'chemistry' || !jfAdvUnlocked())) return false;   // NEET + JEE Phy/Chem PYQs: Pro
  if (ex === 'JEE_ADV' && !jfAdvUnlocked()) return false;
  return true;
}
window.JF_PYQ_PRACTICE = window.JF_PYQ_PRACTICE || {};
/* v7.6: premium PYQ files are gated by the server (netlify/edge-functions/gate). Public: practice_MAIN, practice_NEET,
   JEE Main / NEET papers and images. Gated (Pro): practice_ADV, JEE_ADV papers, practice_JEE_PC, Advanced images.
   Gated requests carry the Firebase ID token; the server answers with a short-lived cookie that lets <img> tags load. */
async function jfGatedFetch(url) {
  const h = {};
  try { if (typeof _jfIdToken === 'function') h.Authorization = 'Bearer ' + await _jfIdToken(); } catch (e) {}
  return fetch(url, { headers: h, credentials: 'same-origin' });
}
let _jfGateAt = 0;
async function jfGateRefresh(force) {
  if (!jfAdvUnlocked() || typeof _jfUser === 'undefined' || !_jfUser) return false;
  if (!force && Date.now() - _jfGateAt < 5 * 3600000) return true;
  try { const r = await jfGatedFetch('/api/gate'); if (r.ok) { _jfGateAt = Date.now(); return true; } } catch (e) {}
  return false;
}
setInterval(() => { jfGateRefresh(); }, 30 * 60000);
const JF_GATED_PATH = /^\/data\/pyq\/(JEE_ADV\/|practice_ADV\.json|practice_JEE_PC\.json|practice_JEE\.json|img\/adv\/|img\/advold\/|fig\/)/;
/* After a plan ends, remove premium files the service worker cached while the plan was active. */
async function jfPurgeGatedCache() {
  if (!('caches' in window) || !LS.get('jf_gated_cached', 0)) return;
  try {
    for (const k of await caches.keys()) { const c = await caches.open(k); for (const req of await c.keys()) if (JF_GATED_PATH.test(new URL(req.url).pathname)) await c.delete(req); }
    LS.set('jf_gated_cached', 0);
  } catch (e) {}
}
const JF_PACK_GATED = { ADV: true, JEE_PC: true };
async function _jfLoadPack(name) {
  const key = 'pack:' + name;
  if (window.JF_PYQ_PRACTICE[key] !== undefined) return window.JF_PYQ_PRACTICE[key];
  if (JF_PACK_GATED[name]) {
    // Ask only for what the server will give this account: Advanced → JEE exams, JEE Phy/Chem → NEET (see gate/core.mjs).
    const ex = (typeof profile !== 'undefined' && profile && profile.exam) || '';
    if (!jfAdvUnlocked() || (name === 'ADV' && ex !== 'JEE_MAIN' && ex !== 'JEE_ADV') || (name === 'JEE_PC' && ex !== 'NEET')) return 0;
  }
  try {
    const url = '/data/pyq/practice_' + name + '.json';
    const r = JF_PACK_GATED[name] ? await jfGatedFetch(url) : await fetch(url);
    if (!r.ok) return 0;
    if (JF_PACK_GATED[name]) { _jfGateAt = Date.now(); LS.set('jf_gated_cached', 1); }
    const d = await r.json();
    const idx = await jfPyqIndex(); const im = {}; (idx.papers || []).forEach((p) => { im[p.id] = p; });   // source + answer key per paper
    const have = new Set(Q.map((q) => q.id)); let n = 0;
    d.questions.forEach((x) => { if (have.has(x.id)) return; const m = d.papers[x.pid]; if (!m) return; Q.push(jfNormPyq(x, Object.assign({}, m, im[x.pid] ? { source: im[x.pid].source, answerKey: im[x.pid].answerKey } : {}), x.pid)); n++; });
    window.JF_PYQ_PRACTICE[key] = n;
    return n;
  } catch (e) { return 0; }
}
/* Load the gated packs for whatever track is already loaded (used when the plan arrives or changes). */
function jfLoadGatedPacks() {
  const P = window.JF_PYQ_PRACTICE, jobs = [];
  if (P['pack:MAIN'] !== undefined) jobs.push(jfLoadPracticePyq('JEE'));
  if (P['pack:NEET'] !== undefined) jobs.push(jfLoadPracticePyq('NEET'));
  return Promise.all(jobs).then(() => { try { jfRenderTrackCard(); jfUpdateCountTexts(); } catch (e) {} });
}
async function jfLoadPracticePyq(track) {
  track = track || jfTrack();
  let packs;
  if (track === 'JEE') packs = ['MAIN', 'ADV'];
  else if (track === 'NEET') packs = jfPyqMix('NEET').JEE_MAIN ? ['NEET', 'JEE_PC'] : ['NEET'];
  else packs = [track];
  const counts = await Promise.all(packs.map(_jfLoadPack));
  const n = counts.reduce((a, b) => a + b, 0);
  window.JF_PYQ_PRACTICE[track] = n;
  return n;
}
async function jfLoadPaper(pid) {
  if (JF_PAPERS[pid]) return JF_PAPERS[pid];
  const idx = await jfPyqIndex();
  const meta = (idx.papers || []).find((p) => p.id === pid);
  if (!meta) throw new Error('Paper not found');
  const gated = meta.exam === 'JEE_ADV';
  const r = gated ? await jfGatedFetch('/data/pyq/' + meta.file) : await fetch('/data/pyq/' + meta.file);
  if (gated && (r.status === 401 || r.status === 403)) { const e = new Error('This paper is included in Pro'); e.status = r.status; throw e; }
  if (!r.ok) throw new Error('Could not load paper (HTTP ' + r.status + ')');
  if (gated) { _jfGateAt = Date.now(); LS.set('jf_gated_cached', 1); }
  const paper = await r.json();
  const have = new Set(Q.map((q) => q.id));
  const byId = new Map(Q.map((q) => [q.id, q]));
  paper.questions = paper.questions.map((x) => {
    if (byId.has(x.id)) return byId.get(x.id);
    const q = jfNormPyq(x, meta, pid);
    Q.push(q); byId.set(q.id, q);
    return q;
  });
  JF_PAPERS[pid] = paper;
  return paper;
}
function jfBuildPaperTest(paper) {
  const byN = {}; paper.questions.forEach((q) => { byN[q.n] = q; });
  const qs = [];
  paper.sections.forEach((sec, si) => sec.q.forEach((n) => {
    const q = byN[n]; if (!q) return;
    qs.push(Object.assign({}, q, { _section: si, _sectionType: sec.type, _sectionLabel: sec.label, _marking: sec.marking, _origId: q.id }));
  }));
  return {
    key: 'PYQ#' + paper.id, series: 'PYQ', paperId: paper.id, exam: paper.exam, track: paper.exam === 'NEET' ? 'NEET' : 'JEE',
    label: paper.label, time: paper.time || 180, rankable: false, real: true,
    sections: paper.sections.map((s) => ({ name: s.name, label: s.label, subject: s.subject, type: s.type, count: s.q.length, marking: s.marking, attempt: s.attempt || null })),
    questions: qs
  };
}

/* ── 8. MOCK SHEET (series → tests) ────────────────────────────── */
/* v7.6.2: papers are named by their real date and shift, not "Test 1, Test 2". */
function jfPaperName(p) {
  if (!p) return '';
  const m = /^(\d{1,2}) ([A-Za-z]+) (\d{4})$/.exec(String(p.date || '').trim());
  const day = m ? m[1] + ' ' + m[2].slice(0, 3) : '', yr = p.year || (m && m[3]) || '';
  const code = (/(Code \S+)/.exec(p.short || p.label || '') || [])[1];
  if (p.exam === 'JEE_MAIN' && p.shift) return [yr, day, 'Shift ' + p.shift].filter(Boolean).join(' · ');
  if (p.exam === 'JEE_ADV' && p.paper) return [yr, 'Paper ' + p.paper, day].filter(Boolean).join(' · ');
  if (p.exam === 'NEET') return [yr, day, code].filter(Boolean).join(' · ');
  return p.short || p.label || p.id;
}
function jfPaperOrder(a, b) { return b.year - a.year || (Date.parse(a.date) || 0) - (Date.parse(b.date) || 0) || (a.shift || a.paper || 0) - (b.shift || b.paper || 0) || String(a.id).localeCompare(String(b.id)); }
function jfPaperProgress() { return LS.get('jf_paper_progress', {}) || {}; }
/* "✓ Completed · Best 59/300 · tap to retake" for a finished test; plain text otherwise. */
function jfDoneLine(d, notTaken) { return d ? '<em class="jfx-done-tag">✓ Completed</em> · Best ' + d.s + '/' + d.m + ' · tap to retake' : (notTaken || 'Not taken'); }
/* Year headings between papers of different years (list must be sorted by year). */
function jfYearHead(list, i) { return (i === 0 || list[i - 1].year !== list[i].year) ? '<div class="jfx-year-head">' + list[i].year + '</div>' : ''; }
function jfSeriesDone() { return LS.get('jf_series_done', {}) || {}; }
let _jfOpenSeries = null, _jfMockExam = null;
const JF_EXAM_ICON = { JEE_MAIN: '📘', JEE_ADV: '🏆', NEET: '🩺' };
function jfExamTrack(exam) { return exam === 'NEET' ? 'NEET' : 'JEE'; }
async function openMockSetup(seriesId, exam) {
  exam = exam || _jfMockExam || (typeof profile !== 'undefined' && profile && ['JEE_MAIN', 'JEE_ADV', 'NEET'].includes(profile.exam) ? profile.exam : 'JEE_MAIN');
  if (exam !== _jfMockExam) _jfOpenSeries = null;
  _jfMockExam = exam;
  if (seriesId) _jfOpenSeries = seriesId;
  const own = (typeof profile !== 'undefined' && profile && profile.exam) || 'JEE_MAIN';
  // v8.3: JEE Main students see JEE Main mocks only; JEE Advanced students see both (Advanced needs Plus or Pro).
  const allowed = own === 'NEET' ? ['NEET'] : own === 'JEE_ADV' ? ['JEE_MAIN', 'JEE_ADV'] : ['JEE_MAIN'];
  if (!allowed.includes(exam)) exam = _jfMockExam = own === 'JEE_ADV' ? exam === 'JEE_MAIN' ? 'JEE_MAIN' : 'JEE_ADV' : own;
  if (!allowed.includes(exam)) exam = _jfMockExam = allowed[0];
  const advLocked = own === 'JEE_ADV' && !jfAdvUnlocked();
  if (exam === 'JEE_ADV' && advLocked) { exam = _jfMockExam = 'JEE_MAIN'; }
  const tabs = allowed.length < 2 ? '' : '<div class="jfx-seg" role="tablist">' + allowed.map((ex) => {
    const lock = ex === 'JEE_ADV' && advLocked;
    return '<button role="tab" aria-selected="' + (ex === exam) + '" class="' + (ex === exam ? 'on' : '') + '" data-onclick="' + (lock ? 'jfRequire(\'pyq_jee_advanced\')' : 'openMockSetup(null,\'' + ex + '\')') + '">' + (lock ? '🔒 ' : JF_EXAM_ICON[ex] + ' ') + JF_EXAM_LABEL[ex] + (lock ? ' · Pro' : '') + '</button>'; }).join('') + '</div>';
  const head = '<div class="jfx-h1">📝 Mock Test Series</div><div class="jfx-sub" style="margin-bottom:12px;">Timed · real marking scheme · tests never repeat a question inside a series</div>' + tabs;
  if (!window.JF_BANKS[jfExamTrack(exam)]) {
    const o0 = jfSheet('mock-setup-overlay', head + '<div class="jfx-loading"><span class="jfx-spin"></span>Loading ' + JF_EXAM_LABEL[exam] + ' questions…</div>');
    o0.style.zIndex = 8000;
    const ok = await jfEnsureTrackBank(jfExamTrack(exam));
    if (!ok) { showToast('Could not load questions. Check your connection.', 'warn'); return; }
    if (_jfMockExam !== exam) return;
  }
  await jfLoadPracticePyq(jfExamTrack(exam));          // PYQ mix series need the real questions loaded first
  const done = jfSeriesDone();
  const draft = LS.get('jf_mock_draft', null);
  const idx = await jfPyqIndex();
  const papers = (idx.papers || []).filter((p) => p.exam === exam && p.complete !== false);
  let html = head;
  if (draft && draft.key) html += '<button class="jfx-resume" data-onclick="jfResumeMock()"><b>▶ Continue unfinished test</b><span>' + jfEsc(draft.label || draft.key) + ' · ' + Math.max(0, Math.round((draft.left || 0) / 60)) + ' min left</span></button>';
  let nSeries = 0, nTests = 0;
  JF_SERIES.filter((s) => s.exam === exam).forEach((s) => {
    const n = jfSeriesPlan(s).nTests;
    if (!n) return;
    let c = 0; for (let i = 1; i <= n; i++) if (done[s.id + '#' + i]) c++;
    html += jfSeriesCardHTML(s, n, c); nSeries++; nTests += n;
  });
  html += papers.length
    ? jfSeriesCardHTML({ id: 'PYQ', icon: '📜', color: '#B45309', title: JF_EXAM_LABEL[exam] + ' Previous Year Papers', pattern: 'Real papers · official answer keys · original marking' }, papers.length, papers.filter((p) => done['PYQ#' + p.id]).length)
    : '<div class="jfx-series jfx-muted"><div class="jfx-series-head"><span class="jfx-ico">📜</span><span class="jfx-sh-txt"><b>' + JF_EXAM_LABEL[exam] + ' Previous Year Papers</b><span>Being added after answer-key checks</span></span></div></div>';
  html += '<div class="jfx-foot">' + JF_EXAM_LABEL[exam] + ': ' + nSeries + ' series · ' + nTests + ' tests' + (papers.length ? ' · ' + papers.length + ' real paper' + (papers.length > 1 ? 's' : '') : '') + '. These are the real numbers your question bank can fill today.</div>';
  const o = jfSheet('mock-setup-overlay', html);
  o.style.zIndex = 8000;
  if (_jfOpenSeries) jfToggleSeries(_jfOpenSeries, true);
}
function jfSeriesCardHTML(s, n, c) {
  return '<div class="jfx-series" id="jfs-' + s.id + '" style="--sc:' + s.color + '">' +
    '<button class="jfx-series-head" data-onclick="jfToggleSeries(\'' + s.id + '\')" aria-expanded="false">' +
    '<span class="jfx-ico">' + s.icon + '</span><span class="jfx-sh-txt"><b>' + jfEsc(s.title) + '</b><span>' + jfEsc(s.pattern) + '</span></span>' +
    '<span class="jfx-count">' + c + '/' + n + '</span></button><div class="jfx-tests" id="jfst-' + s.id + '"></div></div>';
}
async function jfToggleSeries(id, forceOpen) {
  const box = document.getElementById('jfst-' + id), card = document.getElementById('jfs-' + id);
  if (!box || !card) return;
  const open = forceOpen || !card.classList.contains('open');
  document.querySelectorAll('.jfx-series.open').forEach((el) => { if (el !== card) { el.classList.remove('open'); const h = el.querySelector('.jfx-series-head'); if (h) h.setAttribute('aria-expanded', 'false'); } });
  card.classList.toggle('open', open);
  card.querySelector('.jfx-series-head').setAttribute('aria-expanded', open ? 'true' : 'false');
  _jfOpenSeries = open ? id : null;
  if (!open) { box.innerHTML = ''; return; }
  const done = jfSeriesDone();
  if (id === 'PYQ') {
    const idx = await jfPyqIndex();
    const papers = (idx.papers || []).filter((p) => p.exam === (_jfMockExam || 'JEE_MAIN') && p.complete !== false).sort(jfPaperOrder);
    box.innerHTML = papers.map((p, i) => { const d = done['PYQ#' + p.id]; return jfYearHead(papers, i) + '<button class="jfx-test' + (d ? ' done' : '') + '" data-onclick="jfConfirmTest(\'PYQ#' + p.id + '\')"><b>' + jfEsc(jfPaperName(p)) + '</b><span>' + p.count + ' Q · ' + jfDoneLine(d, p.time + ' min') + '</span></button>'; }).join('');
    return;
  }
  const s = jfSeries(id), n = jfSeriesPlan(s).nTests;
  let h = s.note ? '<div class="jfx-note">' + jfEsc(s.note) + '</div>' : '';
  for (let i = 1; i <= n; i++) { const d = done[id + '#' + i]; h += '<button class="jfx-test' + (d ? ' done' : '') + '" data-onclick="jfConfirmTest(\'' + id + '#' + i + '\')"><b>Test ' + i + '</b><span>' + jfDoneLine(d) + '</span></button>'; }
  box.innerHTML = h;
}
async function jfGetTest(key) {
  if (key.indexOf('PYQ#') === 0) {
    const pid = key.slice(4);
    if (/^JEE_ADV/.test(pid) && !jfRequire('pyq_jee_advanced')) return null;
    return jfBuildPaperTest(await jfLoadPaper(pid));
  }
  const [sid, n] = key.split('#');
  const s = jfSeries(sid);
  if (!s) return null;
  if (s.pyq === 'JEE_ADV' && !jfRequire('pyq_jee_advanced')) return null;
  await jfEnsureTrackBank(s.track);
  if (s.pyq) await jfLoadPracticePyq(s.track);
  return jfBuildBankTest(s, parseInt(n, 10));
}
async function jfConfirmTest(key) {
  let t;
  try { t = await jfGetTest(key); } catch (e) { showToast(e.message || 'Could not load test', 'warn'); return; }
  if (!t) return;
  const max = t.sections.reduce((a, s) => a + (s.attempt || s.count) * s.marking.correct, 0);
  const rows = t.sections.map((s) => '<tr><td>' + jfEsc(s.label) + '</td><td>' + s.count + '</td><td>' + jfMarkLabel(s.marking, s.type) + '</td></tr>').join('');
  const html = '<div class="jfx-h1">' + jfEsc(t.label) + '</div>' +
    '<div class="jfx-sub">' + t.questions.length + ' questions · ' + max + ' marks · ' + t.time + ' minutes' + (t.real ? ' · original paper' : '') + '</div>' +
    '<table class="jfx-table"><thead><tr><th>Section</th><th>Q</th><th>Marking</th></tr></thead><tbody>' + rows + '</tbody></table>' +
    '<ul class="jfx-rules"><li>The timer starts when you press Start and the test submits itself at 0:00.</li>' +
    '<li>You can move between sections and mark questions for review.</li>' +
    (t.sections.some((s) => s.type === 'multi') ? '<li>Multi-correct: full marks only if you tick every correct option; ticking only correct options gives +1 each; any wrong tick gives −2.</li>' : '') +
    (t.sections.some((s) => s.type === 'num') ? '<li>Numerical: type the value. Blank answers get 0.</li>' : '') +
    (t.sections.some((s) => s.attempt) ? '<li>Sections marked “attempt any N”: only your first N answers in that section are marked, as in the real exam.</li>' : '') +
    '<li>If you close the app, you can continue this test from the Mock Tests sheet.</li></ul>' +
    '<button class="btn-primary" data-onclick="startMockTest(\'' + key + '\')">Start test →</button>' +
    '<button class="jfx-btn2" data-onclick="document.getElementById(\'mock-confirm\').remove()">Back</button>';
  jfSheet('mock-confirm', html).style.zIndex = 8100;
}

/* ── 9. MOCK RUNTIME ───────────────────────────────────────────── */
async function startMockTest(key, resume) {
  const _mini = !!(key && (jfSeries(String(key).split('#')[0]) || {}).mini);
  if (!resume && !_mini && _jfBackendConfigured() && _jfUser && !isPlanAtLeast('pro')) {
    try { await jfApi('/usage/mock', {}); }
    catch (e) { if (e.status === 429 && e.data && e.data.limit === 'mocksPerMonth') { showToast('You have used this month\'s full mock tests.', 'warn'); showUpgradeSheet('all_mocks'); return; } }
  }
  if (!key || key.indexOf('#') < 0) { openMockSetup(); return; }
  let t;
  try { t = await jfGetTest(key); } catch (e) { showToast(e.message || 'Could not load test', 'warn'); return; }
  if (!t) return;
  if (_mini && !resume && !isPlanAtLeast('basic') && typeof jfCountQuestion === 'function') {
    // Free plan: a mini mock's questions use the daily free questions (the server counts each once a day).
    for (const q of t.questions) {
      const r = await jfCountQuestion('practice', q._origId || q.id);
      if (r && r.allowed === false) { ['mock-setup-overlay', 'mock-confirm'].forEach((id) => { const el = document.getElementById(id); if (el) el.remove(); }); showPracticeLimitWall(); return; }
    }
  }
  ['mock-setup-overlay', 'mock-confirm'].forEach((id) => { const el = document.getElementById(id); if (el) el.remove(); });
  _mock = {
    config: { label: t.label, sections: t.sections, rankable: t.rankable, exam: t.exam, real: !!t.real }, configKey: key, test: t,
    questions: t.questions, answers: {}, marked: new Set(), visited: new Set(), currentSection: 0, currentQ: 0,
    timerSeconds: t.time * 60, timerInterval: null, startTime: Date.now(), submitted: false
  };
  if (resume && resume.key === key) {
    _mock.answers = resume.answers || {};
    _mock.marked = new Set(resume.marked || []);
    _mock.timerSeconds = Math.max(30, resume.left || 60);
    _mock.startTime = Date.now() - ((t.time * 60 - _mock.timerSeconds) * 1000);
  }
  jfMockSaveDraft(true);
  const screen = document.getElementById('mock-screen');
  if (!screen) return;
  screen.classList.add('active');
  const sb = document.getElementById('mock-submit-bar'); if (sb) sb.style.display = 'block';
  _buildMockSectionNav();
  _renderMockQuestion();
  _startMockTimer();
  _initSessionRecord('mock');
}
function jfResumeMock() {
  const d = LS.get('jf_mock_draft', null);
  if (!d || !d.key) return;
  startMockTest(d.key, d);
}
let _jfDraftT = 0;
function jfMockSaveDraft(force) {
  if (!_mock || !_mock.test || _mock.submitted) return;
  const now = Date.now();
  if (!force && now - _jfDraftT < 4000) return;
  _jfDraftT = now;
  LS.set('jf_mock_draft', { key: _mock.configKey, label: _mock.config.label, track: _mock.test.track, answers: _mock.answers, marked: [..._mock.marked], left: _mock.timerSeconds, savedAt: now });
}
document.addEventListener('visibilitychange', () => { if (document.hidden) jfMockSaveDraft(true); });

function _renderMockQuestion() {
  const q = _mock.questions[_mock.currentQ];
  if (!q) return;
  _jfMockDwell();
  _mock.visited.add(_mock.currentQ);
  const body = document.getElementById('mock-body');
  if (!body) return;
  body.scrollTop = 0;
  const qNum = document.getElementById('mock-q-num'), qTotal = document.getElementById('mock-q-total');
  if (qNum) qNum.textContent = _mock.currentQ + 1;
  if (qTotal) qTotal.textContent = _mock.questions.length;
  const sec = _mock.config.sections[q._section] || {};
  const t = getQType(q);
  const saved = _mock.answers[_mock.currentQ];
  let opts = '';
  if (jfIsChoice(t)) {
    opts = (q.o || []).map((opt, i) => jfMockOptBtn(q, i, saved === i, 'mockSelectOption(' + i + ')')).join('');
  } else if (t === 'multi') {
    const sel = Array.isArray(saved) ? saved : [];
    opts = '<div class="jfx-hint">One or more options correct — tick all that apply.</div>' + (q.o || []).map((opt, i) => jfMockOptBtn(q, i, sel.includes(i), 'mockToggleMulti(' + i + ')', true)).join('');
  } else if (t === 'num') {
    opts = '<div class="jfx-num"><label for="mock-num-inp">Your answer (saved as you type)</label>' +
      '<input type="text" inputmode="decimal" id="mock-num-inp" autocomplete="off" value="' + (saved != null ? jfEsc(saved) : '') + '" placeholder="e.g. 12 or 0.25" data-oninput="mockSaveNum(this.value)"/></div>';
  }
  body.innerHTML = '<div class="jfx-mq-head"><span class="jfx-mq-sec">' + jfEsc(sec.label || sec.name || '') + ' · Q' + (_mock.currentQ + 1) + '</span>' +
    '<span class="jfx-badge">' + JF_TYPE_LABEL[t] + '</span>' + jfPyqBadge(q) + jfHotBadge(q) +
    '<span class="jfx-badge jfx-badge-mk">' + jfMarkLabel(q._marking, t) + '</span></div>' +
    '<div class="jfx-qtext">' + jfQBody(q) + '</div>' +
    '<div id="mock-opts">' + opts + '</div>' +
    ((saved !== undefined) ? '<button data-onclick="mockClearAnswer()" class="jfx-btn2 jfx-clear">✕ Clear response</button>' : '');
  _updateMockPalette();
}
function jfMockOptBtn(q, i, sel, onclick, square) {
  return '<button data-onclick="' + onclick + '" id="mock-opt-' + i + '" class="jfx-mopt' + (sel ? ' sel' : '') + (square ? ' sq' : '') + '" aria-pressed="' + (sel ? 'true' : 'false') + '">' +
    '<span class="jfx-mopt-l">' + JF_LETTERS[i] + '</span><span class="jfx-mopt-t">' + jfT(q, q.o[i]) + '</span></button>';
}
function mockSelectOption(i) {
  _mock.answers[_mock.currentQ] = i;
  _mock.marked.delete(_mock.currentQ);
  document.querySelectorAll('#mock-opts .jfx-mopt').forEach((b, k) => { b.classList.toggle('sel', k === i); b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
  if (!document.querySelector('#mock-body .jfx-clear')) _renderMockQuestion(); else _updateMockPalette();
  jfMockSaveDraft();
}
function mockToggleMulti(i) {
  const cur = Array.isArray(_mock.answers[_mock.currentQ]) ? _mock.answers[_mock.currentQ].slice() : [];
  const k = cur.indexOf(i);
  if (k >= 0) cur.splice(k, 1); else cur.push(i);
  if (cur.length) _mock.answers[_mock.currentQ] = cur.sort(); else delete _mock.answers[_mock.currentQ];
  _renderMockQuestion();
  jfMockSaveDraft();
}
function mockClearAnswer() { delete _mock.answers[_mock.currentQ]; _renderMockQuestion(); jfMockSaveDraft(); }
function mockSaveNum(val) {
  const v = String(val).trim().replace('−', '-');
  if (v === '' || v === '-' || v === '.') { delete _mock.answers[_mock.currentQ]; }
  else if (/^-?\d*\.?\d+$/.test(v) || /^-?\d+\.$/.test(v)) { _mock.answers[_mock.currentQ] = parseFloat(v); }
  const inp = document.getElementById('mock-num-inp');
  if (inp) inp.classList.toggle('bad', v !== '' && isNaN(parseFloat(v)));
  _updateMockPalette();
  jfMockSaveDraft();
}

function submitMockTest(autoSubmit) {
  const answered = Object.keys(_mock.answers).length;
  if (!autoSubmit && !confirm('Submit test?\n' + answered + '/' + _mock.questions.length + ' answered.\nUnanswered = 0 marks.')) return;
  if (_mock.timerInterval) clearInterval(_mock.timerInterval);
  _mock.submitted = true;
  _jfMockDwell(); _mock._dwT = 0; _mock._rv = [];
  const R = { sections: [], subjects: {}, total: 0, max: 0, correct: 0, partial: 0, incorrect: 0, unattempted: 0 };
  let off = 0;
  _mock.config.sections.forEach((sec) => {
    const S = { name: sec.label || sec.name, score: 0, maxScore: (sec.attempt || sec.count) * sec.marking.correct, correct: 0, partial: 0, wrong: 0, skip: 0 };
    let used = 0;
    for (let i = off; i < off + sec.count; i++) {
      const q = _mock.questions[i]; if (!q) continue;
      let ans = _mock.answers[i];
      if (sec.attempt && ans !== undefined && ans !== null && ans !== '') { used++; if (used > sec.attempt) ans = undefined; }   // only the first N attempted count
      const r = jfMark(q, ans, q._marking || sec.marking);
      const ms = (_mock.dwell || {})[i] || 0;
      const sub = R.subjects[q.s] || (R.subjects[q.s] = { score: 0, max: 0, correct: 0, wrong: 0, skip: 0 });
      if (!sec.attempt || i - off < sec.attempt) sub.max += (q._marking || sec.marking).correct;
      S.score += r.m; sub.score += r.m;
      if (r.st === 'skip') { S.skip++; sub.skip++; R.unattempted++; _mock._rv.push({ q, attempted: false, correct: false, ms }); continue; }
      if (r.st === 'correct') { S.correct++; sub.correct++; R.correct++; }
      else if (r.st === 'partial') { S.partial++; R.partial++; }
      else { S.wrong++; sub.wrong++; R.incorrect++; }
      if (r.st !== 'correct') srsOnWrong(q);
      _mock._rv.push({ q, attempted: true, correct: r.st === 'correct', neg: (q._marking || sec.marking).wrong, ms });
      try { jfTrackAnswer(r.st === 'correct', q, ms); } catch (e) {}
    }
    R.total += S.score; R.max += S.maxScore;
    R.sections.push(S);
    off += sec.count;
  });
  _mock._results = R;
  let pct = null, air = null;
  if (_mock.config.rankable) {
    const isNEET = _mock.config.exam === 'NEET';
    pct = Math.min(99.99, Math.max(0, interpolatePercentile(Math.max(0, R.total), isNEET ? NEET_PERCENTILE_CURVE : JEE_MAIN_PERCENTILE_CURVE) || 0));
    air = Math.max(1, Math.round((isNEET ? 2200000 : 1200000) * (1 - pct / 100)));
  }
  const timeTaken = Math.floor((Date.now() - _mock.startTime) / 60000);
  try {
    const hist = LS.get('jf_mock_history', []);
    hist.push({ configKey: _mock.configKey, examLabel: _mock.config.label, score: R.total, maxScore: R.max, correct: R.correct, incorrect: R.incorrect, unattempted: R.unattempted,
      percentile: pct == null ? null : Math.round(pct * 10) / 10, estimatedAIR: air, timeTaken, date: new Date().toDateString() });
    if (hist.length > 50) hist.splice(0, hist.length - 50);
    LS.set('jf_mock_history', hist);
    const done = jfSeriesDone(), prev = done[_mock.configKey];
    done[_mock.configKey] = { s: prev ? Math.max(prev.s, R.total) : R.total, m: R.max, n: (prev ? prev.n : 0) + 1, d: Date.now() };
    LS.set('jf_series_done', done);
    LS.set('jf_mock_draft', null);
  } catch (e) {}
  try { const byCh = {}; _mock._rv.filter((x) => x.attempted).forEach((x) => { const c = byCh[x.q.ch] || (byCh[x.q.ch] = { r: 0, w: 0 }); x.correct ? c.r++ : c.w++; }); LS.set('jf_last_mock_weak', Object.keys(byCh).filter((k) => byCh[k].w > byCh[k].r)); } catch (e) {}
  const ts = document.getElementById('mock-screen'); if (ts) ts.classList.remove('active');
  _saveSessionRecord();
  detectMistakePatterns();
  setTimeout(showMistakeIntervention, 1500);
  _showMockResult(R, pct, air, timeTaken, R.max);
}

/* v8.3 In-app rank: rank among JEEForge students who took this same mock (first attempt counts). Not a national rank. */
async function jfInAppRank(key, score, max) {
  const box = document.getElementById('jf-inapp-rank'); if (!box) return;
  if (!_jfUser || !_jfBackendConfigured()) { box.innerHTML = '<div class="jfx-sub">Sign in and go online to see your in-app rank.</div>'; return; }
  try {
    const r = await jfApi('/mock/rank', { key: String(key), score, max });
    const n = (x) => Number(x || 0).toLocaleString('en-IN');
    box.innerHTML = '<div class="jfx-rank-n">#' + n(r.rank) + '<small> of ' + n(r.takers) + '</small></div>' +
      '<div class="jfx-rank-t">In-app rank among JEEForge students who took this mock' + (r.firstAttempt ? '' : ' (your first attempt counts)') + '</div>' +
      '<div class="jfx-rank-s">' + n(r.enrolled) + ' students on JEEForge · this is not your national (NTA) rank</div>';
  } catch (e) { box.innerHTML = '<div class="jfx-sub">In-app rank not available right now.</div>'; }
}
function _showMockResult(R, pct, air, timeTaken, maxScore) {
  const screen = document.getElementById('mock-result-screen'), content = document.getElementById('mock-result-content');
  if (!screen || !content) return;
  setTimeout(() => jfInAppRank(_mock.configKey, R.total, maxScore), 0);
  screen.style.display = 'block'; screen.scrollTop = 0;
  const sp = maxScore > 0 ? Math.round(Math.max(0, R.total) / maxScore * 100) : 0;
  const col = sp >= 70 ? 'var(--success)' : sp >= 45 ? 'var(--warn)' : 'var(--danger)';
  const subjRows = Object.keys(R.subjects).map((s) => { const x = R.subjects[s]; return '<tr><td>' + (JF_SUBJ_NAME[s] || s) + '</td><td>' + x.correct + '</td><td>' + x.wrong + '</td><td>' + x.skip + '</td><td><b>' + x.score + '</b>/' + x.max + '</td></tr>'; }).join('');
  const hist = (LS.get('jf_mock_history', []) || []).filter((h) => String(h.configKey || '').split('#')[0] === String(_mock.configKey).split('#')[0]).slice(-5);
  content.innerHTML =
    '<div class="jfx-res-top"><div class="jfx-sub" style="text-transform:uppercase;letter-spacing:1px;">' + jfEsc(_mock.config.label) + '</div>' +
    '<div class="jfx-res-score" style="color:' + col + '">' + R.total + '</div><div class="jfx-sub">out of ' + maxScore + ' (' + sp + '%)</div>' +
    '<div class="jfx-bar"><i style="width:' + sp + '%;background:' + col + '"></i></div>' +
    '<div class="jfx-rank" id="jf-inapp-rank"><div class="jfx-sub">Working out your in-app rank…</div></div>' +
    '<div class="jfx-res-stats"><div><b style="color:var(--success)">' + R.correct + '</b><span>Correct</span></div>' +
    (R.partial ? '<div><b style="color:var(--warn)">' + R.partial + '</b><span>Partial</span></div>' : '') +
    '<div><b style="color:var(--danger)">' + R.incorrect + '</b><span>Wrong</span></div><div><b>' + R.unattempted + '</b><span>Skipped</span></div><div><b>' + timeTaken + 'm</b><span>Time</span></div></div></div>' +
    (air != null && !can('percentile_estimate') ? '<button class="jfx-lockcard" data-onclick="showUpgradeSheet(\'percentile_estimate\')"><b>🔒 Estimated AIR & percentile</b><span>See where this score would rank you — included in Pro and above.</span></button>' :
     air != null ? '<div class="jfx-air"><div>Estimated AIR</div><b>' + air.toLocaleString('en-IN') + '</b><span>~' + (Math.round(pct * 10) / 10) + ' percentile</span><small>⚠️ Rough estimate from a practice curve, not official NTA data.</small></div>' :
      (_mock.config.real ? '<div class="jfx-note">Original paper with its original marking. Compare with the real cut-offs for that year on the official site.</div>' : '')) +
    jfNextThreeHTML(_mock._rv || []) +
    '<div class="jfx-h2">Subject-wise</div><table class="jfx-table"><thead><tr><th>Subject</th><th>✓</th><th>✗</th><th>—</th><th>Marks</th></tr></thead><tbody>' + subjRows + '</tbody></table>' +
    '<div class="jfx-h2">Section-wise</div>' + R.sections.map((s) => { const p = s.maxScore ? Math.round(Math.max(0, s.score) / s.maxScore * 100) : 0; return '<div class="jfx-secrow"><div><b>' + jfEsc(s.name) + '</b><span>✓ ' + s.correct + (s.partial ? ' · ◐ ' + s.partial : '') + ' · ✗ ' + s.wrong + ' · — ' + s.skip + '</span></div><b>' + s.score + '/' + s.maxScore + '</b><div class="jfx-bar sm"><i style="width:' + p + '%"></i></div></div>'; }).join('') +
    (hist.length > 1 ? '<div class="jfx-h2">Your last ' + hist.length + ' tests in this series</div>' + hist.map((h) => '<div class="jfx-secrow"><div><b>' + jfEsc(h.examLabel || '') + '</b><span>' + jfEsc(h.date || '') + '</span></div><b>' + h.score + '/' + (h.maxScore || '') + '</b></div>').join('') : '') +
    '<button class="btn-primary" data-onclick="jfOpenReview()" style="margin-top:16px;">🔍 Review every question</button>' +
    '<button class="jfx-btn2" data-onclick="closeMockResult();openMockSetup()">📝 Take another test</button>' +
    '<button class="jfx-btn2" id="mock-share-btn">📤 Share result</button>' +
    '<button class="jfx-btn2" data-onclick="closeMockResult()">Done</button>';
  const sh = document.getElementById('mock-share-btn');
  const rankOk = can('percentile_estimate');
  if (sh) sh.onclick = () => generateShareCard({ score: R.total, maxScore, percentile: (pct == null || !rankOk) ? null : Math.round(pct * 10) / 10, air: rankOk ? air : null, examLabel: _mock.config.label, subjects: (typeof _sRec !== 'undefined' && _sRec && _sRec.subjects) || {} });
  requestAnimationFrame(() => {
    try {
      if (typeof _sRec !== 'undefined' && _sRec && _sRec.questionTimes && _sRec.questionTimes.length >= 3) {
        const d = document.createElement('div'); d.innerHTML = renderTimeAnalysis(_sRec.questionTimes);
        if (d.firstElementChild) content.insertBefore(d.firstElementChild, content.querySelector('.btn-primary'));
      }
      const rv = document.createElement('div'); rv.innerHTML = jfMockReviewHTML(_mock._rv);
      content.insertBefore(rv, content.querySelector('.btn-primary'));
    } catch (e) {}
  });
}
/* v7.9 "Do these 3 things next": one-tap follow-ups from this test (wrong answers, weakest chapter, slowest chapter). */
function jfNextThree(rv) {
  const by = {};
  rv.forEach((x) => { const q = x.q || {}; const k = q.s + '|' + q.ch; const c = by[k] || (by[k] = { s: q.s, ch: q.ch, w: 0, sk: 0, n: 0, ms: 0 }); c.n++; c.ms += x.ms || 0; if (!x.attempted) c.sk++; else if (!x.correct) c.w++; });
  const enc = (ch) => encodeURIComponent(ch).replace(/'/g, '%27');
  const chs = Object.values(by).filter((c) => c.ch && c.s).sort((a, b) => (b.w * 2 + b.sk) - (a.w * 2 + a.sk) || b.n - a.n);
  const out = [];
  const wrong = rv.filter((x) => x.attempted && !x.correct).length;
  if (wrong) out.push({ icon: '🔁', t: 'Redo the ' + wrong + ' you got wrong', s: 'Same questions, solution after each', fn: 'jfRedoMockWrong()' });
  const weak = chs.filter((c) => c.w + c.sk > 0);
  weak.slice(0, out.length ? 1 : 2).forEach((c) => out.push({ icon: '📚', t: 'Practise ' + c.ch, s: c.w + ' wrong · ' + c.sk + ' skipped in this test', fn: "closeMockResult();jfTopicPractice('" + c.s + "','" + enc(c.ch) + "')" }));
  const slow = Object.values(by).filter((c) => c.n >= 2 && c.ch && !out.some((o) => o.t === 'Practise ' + c.ch)).sort((a, b) => b.ms / b.n - a.ms / a.n)[0];
  if (slow && slow.ms / slow.n >= 60000) out.push({ icon: '⏱️', t: 'Speed up ' + slow.ch, s: 'About ' + Math.round(slow.ms / slow.n / 1000) + ' s a question here · timed topic test', fn: "closeMockResult();jfTopicTest('" + slow.s + "','" + enc(slow.ch) + "')" });
  weak.filter((c) => !out.some((o) => o.t === 'Practise ' + c.ch)).forEach((c) => { if (out.length < 3) out.push({ icon: '📚', t: 'Practise ' + c.ch, s: c.w + ' wrong · ' + c.sk + ' skipped in this test', fn: "closeMockResult();jfTopicPractice('" + c.s + "','" + enc(c.ch) + "')" }); });
  if (out.length < 3) out.push({ icon: '⚡', t: 'Take a mini mock tomorrow', s: '15 questions · 30 minutes · real marking', fn: 'closeMockResult();jfStartMini()' });
  return out.slice(0, 3);
}
function jfNextThreeHTML(rv) {
  const items = jfNextThree(rv);
  return '<div class="jfx-h2">Do these 3 things next</div><div class="jfx-next3" id="jfx-next3">' + items.map((x, i) =>
    '<button class="jfx-next" data-onclick="' + x.fn + '"><span class="jfx-next-n">' + (i + 1) + '</span><span class="jfx-next-i">' + x.icon + '</span>' +
    '<span class="jfx-next-t"><b>' + jfEsc(x.t) + '</b><span>' + jfEsc(x.s) + '</span></span><span class="jfx-next-go">›</span></button>').join('') + '</div>';
}
function jfRedoMockWrong() {
  const ids = new Set((_mock && _mock._rv || []).filter((x) => x.attempted && !x.correct).map((x) => x.q._origId || x.q.id));
  const pool = Q.filter((q) => ids.has(q.id));
  if (!pool.length) { showToast('Nothing to redo.', 'info'); return; }
  closeMockResult();
  jfStartQuizSet(pool.map(shuffleQuestion), 'topicp');
}
function jfStartMini() {
  const exam = jfExamNow();
  const sid = exam === 'NEET' ? 'NT_MINI' : (exam === 'JEE_ADV' && jfAdvUnlocked() ? 'JA_MINI' : 'JM_MINI');
  const s = jfSeries(sid);
  return jfEnsureTrackBank(s.track).then((ok) => {
    if (!ok) { showToast('Could not load the questions. Check your internet and try again.', 'warn'); return; }
    const n = jfSeriesPlan(s).nTests, done = jfSeriesDone();
    if (!n) { showToast('Not enough questions for a mini mock yet.', 'warn'); return; }
    let k = 1; while (k <= n && done[sid + '#' + k]) k++;
    ['jfx-testpick', 'mock-setup-overlay'].forEach((id) => { const el = document.getElementById(id); if (el) el.remove(); });
    return jfConfirmTest(sid + '#' + (k > n ? 1 + Math.floor(Math.random() * n) : k));
  });
}
function jfOpenReview(filter) {
  filter = filter || 'all';
  const qs = _mock.questions;
  const items = qs.map((q, i) => ({ q, i, ans: _mock.answers[i], r: jfMark(q, _mock.answers[i], q._marking) })).filter((x) => filter === 'all' || (filter === 'wrong' ? (x.r.st === 'wrong' || x.r.st === 'partial') : x.r.st === filter));
  const chip = (f, l) => '<button class="jfx-chip' + (filter === f ? ' on' : '') + '" data-onclick="jfOpenReview(\'' + f + '\')">' + l + '</button>';
  const html = '<div class="jfx-h1">Answer review</div><div class="jfx-chips">' + chip('all', 'All') + chip('wrong', 'Wrong') + chip('skip', 'Skipped') + chip('correct', 'Correct') + '</div>' +
    (items.length ? items.map((x) => {
      const q = x.q, st = x.r.st, c = st === 'correct' ? 'success' : st === 'partial' ? 'warn' : st === 'skip' ? 'text3' : 'danger';
      return '<details class="jfx-rv"><summary><span class="jfx-rv-n" style="background:var(--' + c + ')">' + (x.i + 1) + '</span><span class="jfx-rv-s">' + jfEsc(q._sectionLabel || '') + ' · ' + jfEsc(q.ch || '') + '</span><b>' + (x.r.m > 0 ? '+' : '') + x.r.m + '</b></summary>' +
        '<div class="jfx-qtext">' + jfQBody(q) + '</div>' +
        (q.o ? '<ol class="jfx-rv-o" type="A">' + q.o.map((o) => '<li>' + jfT(q, o) + '</li>').join('') + '</ol>' : '') +
        '<div class="jfx-rv-a">Your answer: <b>' + jfEsc(jfUserAnsText(q, x.ans)) + '</b> · Correct: <b>' + jfEsc(jfAnsText(q)) + '</b></div>' +
        (typeof jfSolLocked === 'function' && jfSolLocked() ? jfSolLockHTML() : '<div class="jfx-sol">' + jfT(q, q.sol) + '</div>') + jfSimilarHTML(q) + '</details>';
    }).join('') : '<div class="jfx-sub" style="padding:20px 0;text-align:center;">Nothing here.</div>') +
    '<button class="jfx-btn2" data-onclick="document.getElementById(\'mock-review\').remove()">Close</button>';
  jfSheet('mock-review', html).style.zIndex = 8200;
}

/* ── 10. PYQ SCREEN ────────────────────────────────────────────── */
let _pyqExam = null, _pyqPaper = null, _pyqSubject = null;
/* Older bank questions whose source line names an exam + year. Kept for practice, but
   their wording was never checked against the official paper, so they are not called PYQs. */
function jfLegacyTagged(exam) {
  const re = exam === 'NEET' ? /NEET\s+\d{4}/i : exam === 'JEE_ADV' ? /JEE\s*Advanced\s+\d{4}/i : /JEE\s*Main\s+\d{4}/i;
  return Q.filter((q) => !q.pyq && re.test(q.src || '') && jfInExamFor(q, exam));
}
function openPYQScreen() {
  const screen = document.getElementById('pyq-screen');
  if (!screen) return;
  const dm = document.getElementById('diff-modal'); if (dm) dm.style.display = 'none';
  screen.style.display = 'flex';
  _pyqExam = null; _pyqPaper = null; _pyqSubject = null;
  renderPYQScreen();
}
/* v8.3 PYQ section: JEEForge practice in the JEE Main pattern (our own questions, written with AI and checked against
   their answers). Always labelled as NOT previous-year questions (Google Play: no misleading claims). */
function jfPyqStylePool(track) {
  const subs = JF_TRACKS[track].subjects;
  return Q.filter((q) => q.src === 'jf' && !q.pyq && subs.includes(q.s) && (typeof jfInExam !== 'function' || jfInExam(q)) && jfIsChoice(getQType(q)));
}
function jfPyqStyleCardHTML(track) {
  if (track !== 'JEE') return '';
  const n = jfPyqStylePool(track).length;
  if (!n) return '';
  return '<button class="jfx-card jfx-pyqstyle" data-onclick="jfStartPyqStyle()"><span class="jfx-ico">✍️</span><span class="jfx-sh-txt"><b>JEE Main-style practice</b>' +
    '<span>' + n.toLocaleString('en-IN') + ' JEEForge questions in the JEE Main pattern · written with AI, answers checked · not previous-year questions</span></span><span>›</span></button>';
}
function jfStartPyqStyle() {
  const pool = jfPyqStylePool(jfTrack());
  if (!pool.length) { showToast('No questions for your class yet.', 'info'); return; }
  if (typeof closePYQScreen === 'function') closePYQScreen();
  jfStartQuizSet(fisherShuffle(pool).slice(0, 20).map(shuffleQuestion), 'pyqstyle');
}
async function renderPYQScreen() {
  const content = document.getElementById('pyq-content');
  if (!content) return;
  const track = jfTrack();
  const idx = await jfPyqIndex();
  const papers = (idx.papers || []).filter((p) => JF_TRACKS[track].exams.includes(p.exam));
  const done = jfSeriesDone();
  if (!_pyqExam) {
    content.innerHTML = '<div class="jfx-h1">Previous Year Questions</div><div class="jfx-sub" style="margin-bottom:16px;">' + JF_TRACKS[track].label +
      ' · real exam questions set by the NTA and the IITs · each paper shows where its copy and answer key come from · solutions written by JEEForge</div>' +
      JF_TRACKS[track].exams.filter((ex) => ex !== 'JEE_ADV' || (typeof jfIsAdvStudent === 'function' && jfIsAdvStudent())).map((ex) => {
        const ps = papers.filter((p) => p.exam === ex), nq = ps.reduce((a, p) => a + p.count, 0);
        const years = [...new Set(ps.map((p) => p.year))].sort((a, b) => a - b), lock = ex === 'JEE_ADV' && !can('pyq_jee_advanced');
        return '<button class="jfx-card" data-onclick="_selectPYQExam(\'' + ex + '\')"><span class="jfx-ico">' + (ex === 'JEE_ADV' ? '🏆' : ex === 'NEET' ? '🩺' : '📘') + '</span><span class="jfx-sh-txt"><b>' + JF_EXAM_LABEL[ex] + '</b><span>' +
          (ps.length ? ps.length + ' paper' + (ps.length > 1 ? 's' : '') + ' · ' + nq + ' questions · ' + years.join(', ') : 'Papers being added') + '</span></span><span>' + (lock ? '🔒 Plus' : '›') + '</span></button>';
      }).join('') + jfPyqStyleCardHTML(track) +
      '<div class="jfx-note">We add papers only after the answer key is checked. Counts above are exact.</div>';
    return;
  }
  if (!_pyqPaper) {
    const ps = papers.filter((p) => p.exam === _pyqExam).sort(jfPaperOrder);
    const legacy = jfLegacyTagged(_pyqExam);
    content.innerHTML = '<button class="jfx-back" data-onclick="_selectPYQExam(null)">← Back</button><div class="jfx-h1">' + JF_EXAM_LABEL[_pyqExam] + '</div>' +
      (ps.length ? ps.map((p, i) => { const d = done['PYQ#' + p.id], pr = jfPaperProgress()[p.id]; return jfYearHead(ps, i) + '<div class="jfx-card jfx-paper"><span class="jfx-sh-txt"><b>' + jfEsc(jfPaperName(p)) + '</b><span>' + (d ? '<em class="jfx-done-tag">✓ Test completed · Best ' + d.s + '/' + d.m + '</em> · ' : '') + (pr ? (pr.n >= pr.total ? '<em class="jfx-done-tag">✓ Practised</em> · ' : 'Practised ' + pr.n + '/' + pr.total + ' · ') : '') + p.count + ' questions' + (p.heldBack ? ' (' + p.heldBack + ' still being checked)' : '') + ' · ' + p.time + ' min' + '</span></span>' +
        '<span class="jfx-paper-btns"><button class="jfx-chip" data-onclick="_selectPYQPaper(\'' + p.id + '\')">Practise</button>' + (p.complete !== false ? '<button class="jfx-chip on" data-onclick="jfConfirmTest(\'PYQ#' + p.id + '\')">Full test</button>' : '<span class="jfx-badge" title="' + (p.heldBack || 0) + ' questions are held back until their answer is checked">Practice only</span>') + '</span></div>'; }).join('') :
        '<div class="jfx-sub" style="padding:16px 0;">No verified papers for this exam yet.</div>') +
      (legacy.length ? '<div class="jfx-h2">Exam-tagged practice</div><button class="jfx-card" data-onclick="_selectPYQPaper(\'LEGACY\')"><span class="jfx-sh-txt"><b>' + legacy.length + ' older bank questions tagged ' + JF_EXAM_LABEL[_pyqExam] + '</b><span>Source tag not yet checked against the official paper</span></span><span>›</span></button>' : '');
    return;
  }
  let pool;
  if (_pyqPaper === 'LEGACY') pool = jfLegacyTagged(_pyqExam);
  else {
    content.innerHTML = '<div class="jfx-sub" style="padding:24px 0;text-align:center;">Loading paper…</div>';
    try { pool = (await jfLoadPaper(_pyqPaper)).questions; } catch (e) { content.innerHTML = '<button class="jfx-back" data-onclick="_selectPYQPaper(null)">← Back</button><div class="jfx-sub">' + jfEsc(e.message) + '. Check your connection.</div>'; return; }
  }
  const subjs = [...new Set(pool.map((q) => q.s))];
  const sel = _pyqSubject ? pool.filter((q) => q.s === _pyqSubject) : pool;
  const attempted = new Set(LS.get('jf_pyq_attempted', []));
  const fresh = sel.filter((q) => !attempted.has(q.id));
  if (_pyqPaper !== 'LEGACY') { const pp = jfPaperProgress(); pp[_pyqPaper] = { n: pool.filter((q) => attempted.has(q.id)).length, total: pool.length }; LS.set('jf_paper_progress', pp); }
  const types = {}; sel.forEach((q) => { const t = getQType(q); types[t] = (types[t] || 0) + 1; });
  const meta = (papers.find((p) => p.id === _pyqPaper) || {});
  content.innerHTML = '<button class="jfx-back" data-onclick="_selectPYQPaper(null)">← Back</button>' +
    '<div class="jfx-h1">' + jfEsc(_pyqPaper === 'LEGACY' ? JF_EXAM_LABEL[_pyqExam] + ' — tagged practice' : (meta.label || '')) + '</div>' +
    '<div class="jfx-sub">' + sel.length + ' questions · ' + (sel.length - fresh.length) + ' attempted · ' + Object.keys(types).map((t) => types[t] + ' ' + (JF_TYPE_LABEL[t] || t).toLowerCase()).join(' · ') + '</div>' +
    (meta.source ? '<div class="jfx-note">Question paper: ' + jfEsc(meta.source) + '. Answer key: ' + jfEsc(meta.answerKey || '') + '. Solutions: written by JEEForge.</div>' : '') +
    '<div class="jfx-chips"><button class="jfx-chip' + (!_pyqSubject ? ' on' : '') + '" data-onclick="_selectPYQSubject(null)">All</button>' + subjs.map((s) => '<button class="jfx-chip' + (_pyqSubject === s ? ' on' : '') + '" data-onclick="_selectPYQSubject(\'' + s + '\')">' + (JF_SUBJ_NAME[s] || s) + '</button>').join('') + '</div>' +
    (sel.length ? '<button class="btn-primary" data-onclick="startPYQPractice(false)">Practise in paper order (' + sel.length + ') →</button>' +
      (fresh.length && fresh.length < sel.length ? '<button class="jfx-btn2" data-onclick="startPYQPractice(true)">Only new questions (' + fresh.length + ')</button>' : '') : '');
}
function _selectPYQExam(exam) { if (exam === 'JEE_ADV' && !jfRequire('pyq_jee_advanced')) return; _pyqExam = exam; _pyqPaper = null; _pyqSubject = null; renderPYQScreen(); }
function _selectPYQPaper(pid) { _pyqPaper = pid; _pyqSubject = null; renderPYQScreen(); }
function _selectPYQYear(y) { _selectPYQPaper(y); }
function _selectPYQSubject(s) { _pyqSubject = s; renderPYQScreen(); }
function startPYQPractice(newOnly) {
  let pool = _pyqPaper === 'LEGACY' ? jfLegacyTagged(_pyqExam) : ((JF_PAPERS[_pyqPaper] || {}).questions || []);
  if (_pyqSubject) pool = pool.filter((q) => q.s === _pyqSubject);
  if (newOnly) { const a = new Set(LS.get('jf_pyq_attempted', [])); pool = pool.filter((q) => !a.has(q.id)); }
  if (!pool.length) { showToast('No questions available', 'warn'); return; }
  closePYQScreen();
  quizPool = _pyqPaper === 'LEGACY' ? fisherShuffle(pool).map(shuffleQuestion) : pool.slice();
  qIdx = 0; currentDiff = 'pyq';
  quizQ = quizPool[0]; chosen = null; showSol = false;
  sesStats = { correct: 0, total: 0 };
  switchTabSilent('practice');
  renderQuiz();
  startTimer(TIMER_TABLE[quizQ.d || 'medium']);
}

/* ── 11. TRACK SWITCH + HOME TRACK CARD ────────────────────────── */
async function jfSwitchTrack(track) {
  const exam = track === 'NEET' ? 'NEET' : 'JEE_MAIN';
  ['mock-setup-overlay', 'mock-confirm'].forEach((id) => { const el = document.getElementById(id); if (el) el.remove(); });
  const ok = await jfEnsureTrackBank(track);
  if (!ok) { showToast('Could not load the ' + JF_TRACKS[track].short + ' questions. Check your connection.', 'warn'); return; }
  if (typeof changeExamTo === 'function') changeExamTo(exam); else { profile.exam = exam; LS.set('jf_profile', profile); }
  showToast('Switched to ' + JF_TRACKS[track].label, 'success');
  jfRenderTrackCard();
}
function jfRenderTrackCard() {
  const el = document.getElementById('jfx-track-card');
  if (!el) return;
  const t = jfTrack(), c = jfBankCounts(), other = t === 'JEE' ? 'NEET' : 'JEE';
  const subj = JF_TRACKS[t].subjects.map((s) => (JF_SUBJ_NAME[s]) + ' ' + jfFmt(c.by[s])).join(' · ');
  const ex = (profile && profile.exam) || 'JEE_MAIN';
  const npyq = Q.filter((q) => q.pyq && jfPyqAllowed(q, ex)).length;
  el.innerHTML = '<div class="jfx-track jfx-track3">' + (typeof jfExamPillHTML === 'function' ? jfExamPillHTML(ex) : '') +
    '<div class="jfx-track-s">' + jfFmt(c[t]) + ' practice questions · ' + subj + (npyq ? ' · + ' + jfFmt(npyq) + ' real PYQs in your practice' : '') + '</div></div>';
}
function jfUpdateCountTexts() {
  const c = jfBankCounts(), t = jfTrack();
  document.querySelectorAll('[data-jf-count]').forEach((el) => {
    const k = el.getAttribute('data-jf-count');
    el.textContent = k === 'track' ? jfFmt(c[t]) : k === 'all' ? jfFmt(c.by.physics + c.by.chemistry + c.by.mathematics + c.by.biology) : jfFmt(c.by[k] || 0);
  });
  jfPyqIndex().then((idx) => {
    const ps = (idx.papers || []).filter((p) => JF_TRACKS[t].exams.includes(p.exam));
    const n = ps.reduce((a, p) => a + p.count, 0);
    document.querySelectorAll('[data-jf-pyq]').forEach((el) => { el.textContent = n ? n + ' verified questions · ' + ps.length + ' paper' + (ps.length > 1 ? 's' : '') : 'Official papers, year-wise'; });
  });
}
function jfInitExamUI() {
  jfEnsureTrackBank(jfTrack()).then(() => {
    jfRenderTrackCard(); jfUpdateCountTexts();
    const go = () => jfLoadPracticePyq(jfTrack()).then(() => { try { jfRenderTrackCard(); } catch (e) {} });
    (window.requestIdleCallback || ((f) => setTimeout(f, 1500)))(go);
  });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', jfInitExamUI); else setTimeout(jfInitExamUI, 0);

/* ── 12. (v7.8) The onboarding set-up screen was removed: the bank loads in the background (jfWarmStart, jf-start.js). */

/* Tap any question image to read it full-screen (pinch-zoom works natively). */
document.addEventListener('click', (e) => {
  const img = e.target && e.target.closest && e.target.closest('img.jfx-fig');
  if (!img) return;
  e.preventDefault(); e.stopPropagation();
  const o = document.createElement('div');
  o.className = 'jfx-zoom'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Question image');
  o.innerHTML = '<img src="' + img.getAttribute('src') + '" alt="Question, enlarged"/><button aria-label="Close">✕ Close</button>';
  o.addEventListener('click', (ev) => { if (ev.target === o || ev.target.tagName === 'BUTTON') o.remove(); });
  document.body.appendChild(o);
}, true);
