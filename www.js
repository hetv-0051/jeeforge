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

  // Theme: follows the phone until the visitor picks; the choice is remembered
  const root = document.documentElement, tbtn = $('#theme'), mq = matchMedia('(prefers-color-scheme: dark)');
  let picked = null; try { picked = localStorage.getItem('jf_site_theme'); } catch (e) {}
  const setTheme = (t) => {
    root.dataset.theme = t;
    if (tbtn) tbtn.setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    $$('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', t === 'dark' ? '#11151F' : '#F4F1E8'));
  };
  setTheme(picked === 'light' || picked === 'dark' ? picked : (mq.matches ? 'dark' : 'light'));
  if (mq.addEventListener) mq.addEventListener('change', (e) => { if (!picked) setTheme(e.matches ? 'dark' : 'light'); });
  if (tbtn) tbtn.addEventListener('click', () => {
    root.classList.add('theming');
    picked = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('jf_site_theme', picked); } catch (e) {}
    setTheme(picked); setTimeout(() => root.classList.toggle('theming', false), 500);
  });

  // Headline words rise one by one
  const h1 = $('.hero h1');
  if (h1 && !reduce) {
    let i = 0;
    const split = (node) => Array.from(node.childNodes).forEach((n) => {
      if (n.nodeType === 3) {
        const f = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((w) => {
          if (!w) return;
          if (/^\s+$/.test(w)) f.appendChild(document.createTextNode(w));
          else { const s = document.createElement('span'); s.className = 'w'; s.style.setProperty('--i', i++); s.textContent = w; f.appendChild(s); }
        });
        n.replaceWith(f);
      } else if (n.nodeType === 1) split(n);
    });
    split(h1);
  }

  // Live phone: screens change every few seconds, the caption chip follows
  const imgs = $$('#screens img'), dots = $$('#dots i'), cap = $('#cap'), capText = $('#capText'), capTick = $('#capTick');
  let cur = 0;
  const go = (n) => {
    const old = imgs[cur];
    old.classList.toggle('on', false); old.classList.add('out');
    setTimeout(() => old.classList.toggle('out', false), 900);
    cur = n; imgs[cur].classList.add('on');
    dots.forEach((d, k) => d.classList.toggle('on', k === cur));
    if (cap) {
      cap.classList.add('swap');
      setTimeout(() => {
        const ok = imgs[cur].dataset.tag === 'ok';
        capText.textContent = imgs[cur].dataset.cap; cap.classList.toggle('ok', ok); capTick.textContent = ok ? '✓' : '→';
        cap.classList.toggle('swap', false);
      }, 350);
    }
  };
  if (imgs.length > 1 && !reduce) setInterval(() => { if (!document.hidden) go((cur + 1) % imgs.length); }, 3200);

  // Mock timer ticks down like the exam clock
  const timer = $('#timer');
  if (timer && !reduce) {
    let left = 3 * 3600 - 1;
    const p2 = (x) => String(x).padStart(2, '0');
    setInterval(() => { left = left > 0 ? left - 1 : 3 * 3600 - 1; timer.textContent = p2(Math.floor(left / 3600)) + ':' + p2(Math.floor(left / 60) % 60) + ':' + p2(left % 60); }, 1000);
  }

  // Phone leans toward the pointer and drifts on scroll
  const stage = $('#stage'), art = $('.hero-art');
  if (stage && !reduce) {
    let mx = 0, my = 0, sy = 0, raf = 0;
    const paint = () => { raf = 0; stage.style.transform = 'translateY(' + (sy * -0.08) + 'px) rotateY(' + (mx * 8) + 'deg) rotateX(' + (-my * 6) + 'deg)'; };
    const ask = () => { if (!raf) raf = requestAnimationFrame(paint); };
    art.style.perspective = '1200px';
    if (matchMedia('(pointer:fine)').matches) addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; ask(); }, { passive: true });
    addEventListener('scroll', () => { sy = Math.min(scrollY, 900); ask(); }, { passive: true });
  }

  // Reading-progress line under the nav
  const bar = $('#progress');
  if (bar) {
    let r2 = 0;
    const upd = () => { r2 = 0; const h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = 'scaleX(' + (h > 0 ? scrollY / h : 0) + ')'; };
    addEventListener('scroll', () => { if (!r2) r2 = requestAnimationFrame(upd); }, { passive: true }); upd();
  }

  // Everything else rises in as it scrolls into view, staggered within its group
  const groups = [['.sec-head'], ['.row-text'], ['.ledger'], ['.plans .plan', true], ['.faq details', true], ['.chat'], ['.download .dl-in > *', true], ['.foot .wrap > *', true]];
  const rvs = [];
  groups.forEach(([sel, stag]) => $$(sel).forEach((el, k) => { el.classList.add('rv'); if (stag) el.style.setProperty('--d', (k * 0.09) + 's'); rvs.push(el); }));
  // Ledger bars: each exam's share of all past-paper questions
  const ledRows = $$('.ledger .lr:not(.lh):not(.lt)');
  const qOf = (r) => +(r.children[3].textContent.replace(/[^\d]/g, '')) || 0;
  const tot = ledRows.reduce((a, r) => a + qOf(r), 0);
  ledRows.forEach((r, k) => { const b = document.createElement('i'); b.className = 'bar'; b.style.setProperty('--w', tot ? qOf(r) / tot : 0); b.style.setProperty('--d', (0.2 + k * 0.15) + 's'); r.appendChild(b); });
  const dl = $('.download');
  if (reduce || !IO) { rvs.forEach((el) => el.classList.add('in')); if (dl) dl.classList.add('in'); }
  else {
    const ro = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); ro.unobserve(e.target); } }), { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
    rvs.forEach((el) => ro.observe(el)); if (dl) ro.observe(dl);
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
    ['basic', 'pro'].forEach((id) => { const m = priceOf(id, 'monthly'); if (m == null) return; const pe = $('[data-price="' + id + '"]'); if (pe.textContent !== rs(m)) { pe.textContent = rs(m); pe.classList.toggle('flip-in', false); void pe.offsetWidth; pe.classList.add('flip-in'); } $('[data-perday="' + id + '"]').textContent = 'about ₹' + Math.ceil(m / 3000) + ' a day'; });
    try {
      const a = cfg.addons.otherclass.prices.monthly; if (a) $('[data-addon]').textContent = rs(a);
      $('[data-passdate]').textContent = new Date(cfg.examPassEndsAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
    } catch (e) { /* keep the text in the page */ }
  }
  $$('.seg button').forEach((b) => b.addEventListener('click', () => { $$('.seg button').forEach((x) => x.setAttribute('aria-checked', String(x === b))); cls = b.dataset.pcls; render(); }));
  fetch('/plans.json', { cache: 'no-cache' }).then((r) => r.ok ? r.json() : null).then((c) => { cfg = c; render(); }).catch(() => {});
})();
