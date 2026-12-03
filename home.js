/* JEEForge official website (/home): motion and live prices. No inline scripts (strict CSP). */
(function () {
  'use strict';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const fmt = (n) => Number(n).toLocaleString('en-IN');

  // Nav background + scroll progress + active section link
  const nav = $('#nav'), bar = $('#progress');
  const links = $$('.links a');
  function onScroll() {
    const y = window.scrollY, h = document.documentElement.scrollHeight - innerHeight;
    nav.classList.toggle('solid', y > 10);
    bar.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, y / h) : 0) + ')';
  }
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  if ('IntersectionObserver' in window) {
    const so = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) links.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id));
    }), { rootMargin: '-45% 0px -50% 0px' });
    links.forEach((a) => { const s = $(a.getAttribute('href')); if (s) so.observe(s); });
  }

  // Count-up numbers
  function countUp(el) {
    const to = +el.dataset.to; if (!to) return;
    if (reduce) { el.textContent = fmt(to); return; }
    const t0 = performance.now(), dur = 1600;
    (function step(t) { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4); el.textContent = fmt(Math.round(to * e)); if (p < 1) requestAnimationFrame(step); })(t0);
  }

  // Scroll reveals (staggered inside the same parent)
  const ups = $$('.up').filter((el) => !el.closest('.hero'));
  if (!reduce && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      const sibs = $$('.up', e.target.parentElement); e.target.style.setProperty('--dl', (Math.max(0, sibs.indexOf(e.target)) % 6) * 0.08 + 's');
      e.target.classList.add('in'); $$('[data-to]', e.target).forEach(countUp); io.unobserve(e.target);
    }), { threshold: 0.15 });
    ups.forEach((el) => io.observe(el));
    const st = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { $$('[data-to]', e.target).forEach(countUp); st.unobserve(e.target); } }), { threshold: 0.4 });
    st.observe($('#stats'));
  } else { ups.forEach((el) => el.classList.add('in')); $$('[data-to]').forEach(countUp); }

  // Phone screens slideshow
  const shots = $$('.screens img');
  if (shots.length > 1 && !reduce) {
    let i = 0;
    setInterval(() => { if (document.hidden) return; shots[i].classList.remove('on'); i = (i + 1) % shots.length; shots[i].classList.add('on'); }, 3200);
  }

  // Phone tilt follows the pointer (desktop only)
  const dev = $('#device');
  if (dev && !reduce && matchMedia('(pointer:fine)').matches) {
    const wrap = dev.parentElement;
    wrap.addEventListener('pointermove', (e) => {
      const r = wrap.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      dev.style.transform = 'rotateY(' + (-14 + x * 18).toFixed(1) + 'deg) rotateX(' + (6 - y * 12).toFixed(1) + 'deg)';
    });
    wrap.addEventListener('pointerleave', () => { dev.style.transform = ''; });
  }

  // Mock timer chip ticks down
  const timer = $('.chip.c3');
  if (timer && !reduce) {
    let s = 3 * 3600 - 19;
    const small = timer.querySelector('small');
    setInterval(() => { s = s > 0 ? s - 1 : 3 * 3600; const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
      timer.firstChild.nodeValue = h + ':' + String(m).padStart(2, '0') + ':' + String(x).padStart(2, '0') + ' '; if (small) timer.appendChild(small); }, 1000);
  }

  // Lakshya chat plays when it scrolls into view, then loops
  const chat = $('#chat');
  if (chat) {
    const steps = $$('.msg', chat);
    const show = (n) => steps.forEach((m) => { const k = +m.dataset.step; m.classList.toggle('show', k <= n); if (m.classList.contains('typing')) m.classList.toggle('gone', n >= 2); });
    if (reduce || !('IntersectionObserver' in window)) show(2);
    else {
      let timers = [];
      const play = () => { timers.forEach(clearTimeout); show(-1); timers = [setTimeout(() => show(0), 300), setTimeout(() => show(1), 1100), setTimeout(() => show(2), 2600), setTimeout(play, 11000)]; };
      const co = new IntersectionObserver((es) => { if (es[0].isIntersecting) { play(); co.disconnect(); } }, { threshold: 0.4 });
      co.observe(chat);
    }
  }

  // Sliding tab indicator
  function tabs(root, attr, onPick) {
    if (!root) return;
    const btns = $$('button', root), ind = $('.tab-ind', root);
    const move = (b) => { ind.style.width = b.offsetWidth + 'px'; ind.style.transform = 'translateX(' + b.offsetLeft + 'px)'; };
    btns.forEach((b) => b.addEventListener('click', () => { btns.forEach((x) => x.setAttribute('aria-selected', String(x === b))); move(b); onPick(b.dataset[attr]); }));
    const cur = () => btns.find((b) => b.getAttribute('aria-selected') === 'true') || btns[0];
    requestAnimationFrame(() => move(cur())); addEventListener('resize', () => move(cur()));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => move(cur()));
  }

  // Class panel (verified own-question counts by class, marketing/FACTS.md)
  const CLS = {
    '11': { jee: 2424, neet: 2239, note: 'Class 11 students see Class 11 chapters. Add Class 12 any time with the other-class add-on.' },
    '12': { jee: 1815, neet: 1880, note: 'Class 12 students see Class 12 chapters. Add Class 11 any time with the other-class add-on.' },
    drop: { jee: 4239, neet: 4119, note: 'Droppers get both classes: every chapter of Class 11 and Class 12.' }
  };
  tabs($('#class .tabs'), 'cls', (c) => {
    const d = CLS[c], a = $('#clsJee'), b = $('#clsNeet');
    [a, b].forEach((el) => el.classList.add('flip'));
    setTimeout(() => { a.textContent = fmt(d.jee); b.textContent = fmt(d.neet); $('#clsNote').textContent = d.note; [a, b].forEach((el) => el.classList.remove('flip')); }, 200);
  });

  // Plan prices from /plans.json (the same file the app uses), by class
  let cfg = null, pcls = '12';
  const rs = (paise) => '₹' + fmt(Math.round(paise / 100));
  function priceOf(id, term) {
    const p = cfg && cfg.plans && cfg.plans[id]; if (!p) return null;
    const c = pcls !== '12' && p.classPrices && p.classPrices[pcls];
    return (c && c[term] != null) ? c[term] : (p.prices || {})[term];
  }
  function renderPrices() {
    if (!cfg) return;
    ['basic', 'pro'].forEach((id) => {
      const m = priceOf(id, 'monthly'); if (m == null) return;
      const el = $('[data-price="' + id + '"]'), pd = $('[data-perday="' + id + '"]');
      el.textContent = rs(m); pd.textContent = 'Just ₹' + Math.ceil(m / 100 / 30) + ' a day';
    });
    try {
      const a = cfg.addons && cfg.addons.otherclass && cfg.addons.otherclass.prices && cfg.addons.otherclass.prices.monthly;
      if (a) $('[data-addon]').textContent = rs(a);
      if (cfg.examPassEndsAt) $('[data-passdate]').textContent = new Date(cfg.examPassEndsAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
    } catch (e) { /* keep the defaults written in the page */ }
  }
  tabs($('#plans .tabs'), 'pcls', (c) => { pcls = c; renderPrices(); });
  fetch('/plans.json', { cache: 'no-cache' }).then((r) => r.ok ? r.json() : null).then((c) => { cfg = c; renderPrices(); }).catch(() => {});
})();
