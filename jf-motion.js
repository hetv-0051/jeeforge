/* v7.7 Motion for the app: cards slide in on every tab change, a burst when you level up.
   CSS lives in styles.css (.jf-anim, .jf-burst …). Nothing runs with prefers-reduced-motion. */
(function () {
  'use strict';
  const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SEL = '.card,.jfx-card,.jfx-tile,.jfx-daily,.streak-card,.jf-xp-card,.jfx-paper,.jfx-plan';
  function animate(root) {
    if (!root || reduce()) return;
    const els = [...root.querySelectorAll(SEL)].filter((el) => el.offsetParent !== null).slice(0, 14);
    els.forEach((el, i) => { el.classList.remove('jf-anim'); void el.offsetWidth; el.style.setProperty('--i', i); el.classList.add('jf-anim'); });
  }
  window.jfAnimate = animate;
  const o = window.switchTab;
  if (typeof o === 'function') window.switchTab = function (tab) {
    const r = o.apply(this, arguments);
    try { requestAnimationFrame(() => animate(document.getElementById('tab-' + tab))); } catch (e) {}
    return r;
  };
  window.jfBurst = function (x, y) {
    if (reduce()) return;
    const C = ['#1D6AE5', '#4F8DFF', '#FACC15', '#7DB2FF', '#16A34A'];
    for (let i = 0; i < 26; i++) {
      const s = document.createElement('span'); s.className = 'jf-burst';
      const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 120;
      s.style.cssText = 'left:' + x + 'px;top:' + y + 'px;background:' + C[i % C.length] + ';--dx:' + Math.cos(a) * d + 'px;--dy:' + (Math.sin(a) * d - 40) + 'px;--r:' + (Math.random() * 540 - 270) + 'deg';
      document.body.appendChild(s); setTimeout(() => s.remove(), 1000);
    }
  };
})();
