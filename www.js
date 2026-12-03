/* JEEForge website (/home, file www.js). Strict CSP: this file is the only script. */
(function () {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const fmt = (n) => Number(n).toLocaleString('en-IN');
  const IO = 'IntersectionObserver' in window;

  // Nav rule + current section underline
  const nav = $('#nav');
  const onScroll = () => nav.classList.toggle('solid', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  const links = $$('.links a');
  if (IO) {
    const so = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) links.forEach((a) => a.classList.toggle('on', a.hash === '#' + e.target.id)); }), { rootMargin: '-45% 0px -50% 0px' });
    links.forEach((a) => { const s = $(a.hash); if (s) so.observe(s); });
  }

  // Hero numbers count up once
  if (!reduce) $$('.facts dd[data-to]').forEach((el, i) => {
    const to = +el.dataset.to, t0 = performance.now() + i * 90, dur = 1400; el.textContent = '0';
    (function step(t) { const p = Math.max(0, Math.min(1, (t - t0) / dur)); el.textContent = fmt(Math.round(to * (1 - Math.pow(1 - p, 4)))); if (p < 1) requestAnimationFrame(step); })(performance.now());
  });

  // OMR answer sheet: 10 questions get filled in, NTA marking adds up
  const rows = $('#omrRows'), scoreEl = $('#omrScore');
  if (rows) {
    const KEY = [1, 3, 0, 2, 2, 1, 0, 3, 1, 2];            // correct option per question
    const PICK = [1, 3, 0, 1, 2, 1, 0, 3, -1, 2];          // what our "student" marks (one wrong, one skipped)
    const L = 'ABCD';
    rows.innerHTML = KEY.map((_, q) => '<div class="omr-row"><span>Q' + String(q + 1).padStart(2, '0') + '</span>' +
      [0, 1, 2, 3].map((o) => '<span class="b">' + L[o] + '</span>').join('') + '<span class="m"></span></div>').join('');
    const R = $$('.omr-row', rows);
    const mark = (q) => {
      const p = PICK[q], m = R[q].querySelector('.m');
      if (p >= 0) R[q].querySelectorAll('.b')[p].classList.add('fill');
      const d = p < 0 ? 0 : p === KEY[q] ? 4 : -1;
      m.textContent = d > 0 ? '+4' : d < 0 ? '−1' : '0'; m.className = 'm show ' + (d > 0 ? 'p' : d < 0 ? 'n' : '');
      return d;
    };
    if (reduce) { scoreEl.textContent = KEY.reduce((s, _, q) => s + mark(q), 0); }
    else {
      const run = () => {
        R.forEach((r) => { r.querySelectorAll('.b').forEach((b) => b.classList.remove('fill')); const m = r.querySelector('.m'); m.className = 'm'; m.textContent = ''; });
        let s = 0; scoreEl.textContent = '0';
        KEY.forEach((_, q) => setTimeout(() => { s += mark(q); scoreEl.textContent = s; }, 900 + q * 520));
        setTimeout(run, 900 + KEY.length * 520 + 4200);
      };
      run();
    }
  }

  // Ticker: the real list of papers in the app (data/pyq/index.json)
  const tk = $('#ticker');
  fetch('/data/pyq/index.json').then((r) => r.ok ? r.json() : null).then((d) => {
    const ps = (d && d.papers) || []; if (!ps.length || !tk) return;
    const order = { JEE_MAIN: 0, JEE_ADV: 1, NEET: 2 };
    const list = ps.slice().sort((a, b) => b.year - a.year || order[a.exam] - order[b.exam]).map((p) => '<span>' + String(p.label).replace(/</g, '') + '</span>').join('');
    tk.innerHTML = list + list;
  }).catch(() => {});
  if (tk && tk.children.length < 20) tk.innerHTML += tk.innerHTML;

  // Screens rise in as they scroll into view
  const shots = $$('.shot');
  if (reduce || !IO) shots.forEach((s) => s.classList.add('in'));
  else { const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.2 }); shots.forEach((s) => io.observe(s)); }

  // Lakshya chat plays once when seen
  const chat = $('#chat');
  if (chat) {
    const steps = $$('.msg', chat);
    const show = (n) => steps.forEach((m) => { m.classList.toggle('show', +m.dataset.step <= n); if (m.classList.contains('typing')) m.classList.toggle('gone', n >= 2); });
    if (reduce || !IO) show(2);
    else { const co = new IntersectionObserver((es) => { if (es[0].isIntersecting) { co.disconnect(); setTimeout(() => show(0), 200); setTimeout(() => show(1), 900); setTimeout(() => show(2), 2300); } }, { threshold: 0.45 }); co.observe(chat); }
  }

  // Prices by class, from /plans.json (the file the app uses)
  let cfg = null, cls = '12';
  const rs = (p) => '₹' + fmt(Math.round(p / 100));
  const priceOf = (id, term) => { const p = cfg && cfg.plans && cfg.plans[id]; if (!p) return null; const c = cls !== '12' && p.classPrices && p.classPrices[cls]; return c && c[term] != null ? c[term] : (p.prices || {})[term]; };
  function render() {
    if (!cfg) return;
    ['basic', 'pro'].forEach((id) => { const m = priceOf(id, 'monthly'); if (m == null) return; $('[data-price="' + id + '"]').textContent = rs(m); $('[data-perday="' + id + '"]').textContent = 'about ₹' + Math.ceil(m / 3000) + ' a day'; });
    try {
      const a = cfg.addons.otherclass.prices.monthly; if (a) $('[data-addon]').textContent = rs(a);
      $('[data-passdate]').textContent = new Date(cfg.examPassEndsAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
    } catch (e) { /* keep the text in the page */ }
  }
  $$('.seg button').forEach((b) => b.addEventListener('click', () => { $$('.seg button').forEach((x) => x.setAttribute('aria-checked', String(x === b))); cls = b.dataset.pcls; render(); }));
  fetch('/plans.json', { cache: 'no-cache' }).then((r) => r.ok ? r.json() : null).then((c) => { cfg = c; render(); }).catch(() => {});
})();
