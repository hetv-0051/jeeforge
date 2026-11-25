/* v7.7 XP & levels — works fully offline. XP already comes from correct answers (XP_TABLE by difficulty, stored in
   jf_streak.xp). This adds levels, a daily XP goal and today's XP (jf_xp_days), shown on Home and Progress.
   Stored locally and synced with the rest of the progress data when the device is online. */
(function () {
  'use strict';
  const GOAL = 100;                                     // daily XP goal
  const need = (lvl) => 50 * lvl * (lvl - 1);           // total XP to reach a level: L2=100, L3=300, L4=600, L5=1000 …
  function levelOf(xp) { let l = 1; while (need(l + 1) <= xp) l++; return l; }
  const today = () => new Date().toDateString();
  const getXP = () => { try { return (LS.get('jf_streak', {}) || {}).xp || 0; } catch (e) { return 0; } };
  const days = () => { try { return LS.get('jf_xp_days', {}) || {}; } catch (e) { return {}; } };

  try { if (typeof USER_DATA_KEYS !== 'undefined' && USER_DATA_KEYS.indexOf('jf_xp_days') === -1) USER_DATA_KEYS.push('jf_xp_days'); } catch (e) {}

  // Count today's XP: wrap the function that awards XP after each answer.
  const orig = window.updateStatsFor;
  if (typeof orig === 'function') window.updateStatsFor = function () {
    const before = getXP();
    const r = orig.apply(this, arguments);
    const gain = getXP() - before;
    if (gain > 0) {
      const d = days(), k = today();
      d[k] = (d[k] || 0) + gain;
      const keys = Object.keys(d); if (keys.length > 60) keys.sort((a, b) => new Date(a) - new Date(b)).slice(0, keys.length - 60).forEach((x) => delete d[x]);
      LS.set('jf_xp_days', d);
      const lvlBefore = levelOf(before), lvlAfter = levelOf(getXP());
      if (lvlAfter > lvlBefore) { if (typeof showToast === 'function') showToast('⚡ Level ' + lvlAfter + ' reached!', 'success'); if (typeof jfBurst === 'function') jfBurst(innerWidth / 2, innerHeight / 3); }
    }
    try { render(); } catch (e) {}
    return r;
  };

  function cardHTML() {
    const xp = getXP(), lvl = levelOf(xp), lo = need(lvl), hi = need(lvl + 1);
    const pct = Math.max(2, Math.min(100, Math.round(((xp - lo) / (hi - lo)) * 100)));
    const t = days()[today()] || 0, tp = Math.min(100, Math.round((t / GOAL) * 100));
    return '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">' +
      '<div style="display:flex;align-items:center;gap:12px;"><div class="jf-xp-lvl" style="width:46px;height:46px;border-radius:14px;background:linear-gradient(145deg,#4F8DFF,#1D4ED8);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:18px;">' + lvl + '</div>' +
      '<div><div style="font-size:15px;font-weight:900;color:var(--text);">Level ' + lvl + '</div><div style="font-size:12px;color:var(--text3);">⚡ ' + xp.toLocaleString('en-IN') + ' XP · ' + (hi - xp).toLocaleString('en-IN') + ' XP to level ' + (lvl + 1) + '</div></div></div>' +
      '<div style="text-align:right;font-size:12px;color:var(--text3);"><b style="font-size:15px;color:var(--text);">' + t + '</b>/' + GOAL + '<br>today</div></div>' +
      '<div style="height:8px;border-radius:4px;background:var(--bg2,rgba(127,127,127,.15));margin-top:12px;overflow:hidden;"><div class="jf-xp-fill" data-w="' + pct + '" style="height:100%;width:' + pct + '%;border-radius:4px;background:linear-gradient(90deg,#1D6AE5,#7DB2FF);"></div></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text3);margin-top:6px;"><span>Daily goal ' + (tp >= 100 ? '✓ done' : tp + '%') + '</span><span>Earn XP for every correct answer · works offline</span></div>';
  }
  function place(id, anchorSel, before) {
    const anchor = document.querySelector(anchorSel); if (!anchor) return;
    let el = document.getElementById(id);
    if (!el) { el = document.createElement('div'); el.id = id; el.className = 'card jf-xp-card'; el.style.cssText = 'padding:14px 16px;margin:0 0 12px;'; anchor.parentNode.insertBefore(el, before ? anchor : anchor.nextSibling); }
    const prev = el.dataset.w;
    el.innerHTML = cardHTML();
    const fill = el.querySelector('.jf-xp-fill');            // animate the bar from its last value
    if (fill && prev !== fill.dataset.w) { el.dataset.w = fill.dataset.w; fill.style.width = (prev || 0) + '%'; requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = fill.dataset.w + '%'; })); }
  }
  function render() {
    place('jf-xp-home', '#tab-home #jfx-track-card', false);
    place('jf-xp-progress', '#tab-progress > div', false);
  }
  window.jfXpRender = render;
  window.jfXpLevel = levelOf;
  ['renderHome', 'renderProgress'].forEach((fn) => {
    const o = window[fn]; if (typeof o !== 'function') return;
    window[fn] = function () { const r = o.apply(this, arguments); try { render(); } catch (e) {} return r; };
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render); else render();
})();
