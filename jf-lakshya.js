/* JEEForge v8.3 — Lakshya, the AI study chat (replaces the "AI Doubt Solver").
   The conversation still goes through the server (/ai/chat: system prompt, quotas, consent — backend/app.js); this file
   is the chat box around it: welcome message with starter questions, chat bubbles with a Lakshya avatar and time,
   copy button on answers, the last chats kept on this phone, "New chat", a growing text box and today's count.
   app.js sendDoubt() sends the message; _appendDoubtMsg() is replaced here so every bubble looks the same. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const LSG = (k, d) => { try { return LS.get(k, d); } catch (e) { return d; } };
  const LSS = (k, v) => { try { LS.set(k, v); } catch (e) {} };
  const time = (t) => { try { return new Date(t || Date.now()).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } };
  const examName = () => { try { return profile.exam === 'NEET' ? 'NEET' : profile.exam === 'JEE_ADV' ? 'JEE Advanced' : 'JEE Main'; } catch (e) { return 'JEE'; } };
  const firstName = () => { try { return String(profile.name || '').trim().split(/\s+/)[0] || ''; } catch (e) { return ''; } };
  const CHAT_KEY = 'jf_lakshya_chat';   // [{ role: 'user'|'ai', text, at }] — this phone only, last 40 bubbles

  function starters() {
    const neet = (() => { try { return profile.exam === 'NEET'; } catch (e) { return false; } })();
    return neet
      ? ['Explain the light reaction of photosynthesis', 'Difference between mitosis and meiosis', 'Why is the boiling point of water raised by salt?', 'Solve: a 2 kg body falls 5 m — find its speed']
      : ['Explain Raoult\'s law with an example', 'Solve: ∫ x eˣ dx step by step', 'Why does a rolling ball not slip?', 'A quick trick for SN1 vs SN2'];
  }

  /* ── bubbles ── */
  function bubble(text, role, at, opts) {
    const list = $('doubt-msg-list'); if (!list) return null;
    const row = document.createElement('div');
    row.className = 'doubt-msg lk-row ' + role;
    if (role === 'ai') {
      const av = document.createElement('div'); av.className = 'lk-av'; av.textContent = 'L'; av.setAttribute('aria-hidden', 'true');
      row.appendChild(av);
    }
    const col = document.createElement('div'); col.className = 'lk-col';
    const b = document.createElement('div');
    b.className = 'doubt-bubble lk-bubble ' + role + (opts && opts.note ? ' note' : '');
    if (role === 'ai' && typeof renderAIResponseSafe === 'function') renderAIResponseSafe(b, text);
    else b.textContent = text;
    col.appendChild(b);
    const meta = document.createElement('div'); meta.className = 'lk-meta';
    meta.appendChild(document.createTextNode((role === 'ai' ? 'Lakshya · ' : '') + time(at)));
    if (role === 'ai' && !(opts && opts.note)) {
      const cp = document.createElement('button'); cp.type = 'button'; cp.className = 'lk-copy'; cp.textContent = 'Copy';
      cp.addEventListener('click', () => {
        const done = () => { cp.textContent = 'Copied'; setTimeout(() => { cp.textContent = 'Copy'; }, 1500); };
        try { navigator.clipboard.writeText(b.innerText).then(done, () => {}); } catch (e) {}
      });
      meta.appendChild(cp);
    }
    col.appendChild(meta);
    row.appendChild(col);
    list.appendChild(row);
    list.scrollTop = list.scrollHeight;
    return row;
  }
  function save(role, text) {
    const c = LSG(CHAT_KEY, []) || [];
    c.push({ role, text: String(text).slice(0, 6000), at: Date.now() });
    LSS(CHAT_KEY, c.slice(-40));
  }
  // Every message in the chat comes through here (app.js sendDoubt uses _appendDoubtMsg).
  window._appendDoubtMsg = function (text, role) {
    const note = role === 'ai' && /^(⚠️|You have used|Too many|The doubt solver|Lakshya is not|A parent|Add your date)/.test(String(text));
    bubble(text, role, Date.now(), { note });
    if (!note) save(role, text);
    clearWelcome();
  };

  /* ── welcome + starter chips ── */
  function welcomeHTML() {
    const n = firstName();
    return '<div class="lk-welcome" id="lk-welcome"><div class="lk-w-av">L</div>' +
      '<div class="lk-w-t">' + (n ? 'Hi ' + esc(n) + ', I\'m Lakshya' : 'Hi, I\'m Lakshya') + '</div>' +
      '<div class="lk-w-s">Your ' + esc(examName()) + ' study buddy. Ask any Physics, Chemistry, Maths or Biology doubt and I\'ll explain it step by step.</div>' +
      '<div class="lk-chips">' + starters().map((q) => '<button type="button" class="lk-chip" data-onclick="jfLakshyaAsk(' + esc(JSON.stringify(q)) + ')">' + esc(q) + '</button>').join('') + '</div></div>';
  }
  const esc = (s) => (typeof jfEsc === 'function' ? jfEsc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  function clearWelcome() { const w = $('lk-welcome'); if (w) w.remove(); }
  function renderChat() {
    const list = $('doubt-msg-list'); if (!list) return;
    list.innerHTML = '';
    const c = LSG(CHAT_KEY, []) || [];
    if (!c.length) { list.innerHTML = welcomeHTML(); return; }
    c.forEach((m) => bubble(m.text, m.role, m.at));
  }
  window.jfLakshyaAsk = function (q) {
    const i = $('doubt-input'); if (!i) return;
    i.value = q; jfLakshyaGrow(i);
    if (typeof sendDoubt === 'function') sendDoubt();
  };
  window.jfLakshyaNew = function () {
    LSS(CHAT_KEY, []);
    try { _doubtHistory = []; } catch (e) {}
    renderChat();
    const i = $('doubt-input'); if (i) { i.value = ''; jfLakshyaGrow(i); i.focus(); }
  };
  window.jfLakshyaGrow = function (el) {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(140, el.scrollHeight) + 'px';
  };

  /* ── today's count (from the server's answer) ── */
  window.jfLakshyaQuota = function (remaining) {
    const q = $('lk-quota'); if (!q) return;
    let lim = null; try { lim = jfLimit(getUserPlan(), 'aiDoubtsPerDay'); } catch (e) {}
    if (remaining == null && lim === null) { q.textContent = 'Unlimited questions on your plan'; q.className = 'lk-quota on'; return; }
    if (typeof remaining === 'number') { q.textContent = remaining + ' question' + (remaining === 1 ? '' : 's') + ' left today' + (remaining <= 1 ? ' · Pro has unlimited' : ''); q.className = 'lk-quota on' + (remaining <= 1 ? ' low' : ''); return; }
    if (typeof lim === 'number') { q.textContent = lim + ' questions a day on your plan'; q.className = 'lk-quota on'; return; }
    q.textContent = ''; q.className = 'lk-quota';
  };
  function status(t) { const s = $('lk-status'); if (s) s.textContent = t; }

  /* ── open / close ── */
  window.openDoubtSolver = function (prefillText) {
    const screen = $('doubt-screen'); if (!screen) return;
    screen.classList.add('active');
    renderChat();
    status(navigator.onLine === false ? 'Offline · connect to chat' : 'Your ' + examName() + ' study buddy');
    jfLakshyaQuota(undefined);
    const input = $('doubt-input');
    if (input) {
      if (typeof prefillText === 'string') input.value = prefillText.slice(0, 1500);
      jfLakshyaGrow(input);
      setTimeout(() => { try { input.focus({ preventScroll: true }); } catch (e) {} }, 50);
    }
  };
  window.closeDoubtSolver = function () { const s = $('doubt-screen'); if (s) s.classList.remove('active'); };
  // "Ask Lakshya about this question" from a solution
  window.jfAskLakshyaAbout = function (qid) {
    let q = null;
    try { q = (typeof jfAllQuestions === 'function' ? jfAllQuestions() : Q).find((x) => String(x.id) === String(qid)); } catch (e) {}
    const text = q ? String(q.q || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 400) : '';
    openDoubtSolver(text ? 'Explain this question step by step: ' + text : '');
  };
  window.addEventListener('online', () => status('Your ' + examName() + ' study buddy'));
  window.addEventListener('offline', () => status('Offline · connect to chat'));
})();
