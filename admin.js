/* v8.1 JEEForge admin dashboard (desktop). Sign in with Firebase; every /v1/admin/* route checks the admin claim on
   the server (first admin: owner email in backend/owner.config.json → "Make me admin"; or backend/scripts/set-admin.js). This page only shows what the server returns. No inline
   scripts (CSP); all text goes through textContent/esc. */
(function () {
  'use strict';
  var FB = { apiKey: 'AIzaSyDuUJ8r1yG5TO92JTJVR9ssbRHW-2bZSzU', authDomain: 'jeeforge-v-8bf02.firebaseapp.com', projectId: 'jeeforge-v-8bf02' };
  var API = document.querySelector('meta[name="jf-api"]').content.replace(/\/$/, '');
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var inr = function (paise) { return '₹' + Math.round((paise || 0) / 100).toLocaleString('en-IN'); };
  var dt = function (t) { return t ? new Date(t).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'; };
  var PLAN = { free: 'Free', basic: 'Plus', pro: 'Pro', max: 'Max (legacy)' };
  if (!window.firebase || !firebase.initializeApp) { $('msg').textContent = 'Could not load sign-in.'; return; }
  firebase.initializeApp(FB);
  var auth = firebase.auth();

  function api(method, path, body) {
    return auth.currentUser.getIdToken().then(function (t) {
      return fetch(API + path, { method: method, headers: Object.assign({ Authorization: 'Bearer ' + t }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw Object.assign(new Error(j.error || ('HTTP ' + r.status)), { status: r.status }); return j; }); });
  }
  function bars(obj) {
    var keys = Object.keys(obj), max = Math.max.apply(null, keys.map(function (k) { return obj[k]; }).concat([1]));
    return '<div class="bars">' + keys.map(function (k) { return '<i title="' + esc(k + ': ' + obj[k]) + '" style="height:' + Math.round(obj[k] / max * 100) + '%"></i>'; }).join('') + '</div><div class="bl"><span>' + esc(keys[0]) + '</span><span>' + esc(keys[keys.length - 1]) + '</span></div>';
  }
  function table(cols, rows) { return rows.length ? '<table><thead><tr>' + cols.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) { return '<tr>' + r.map(function (x) { return '<td>' + x + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>' : '<p class="muted">Nothing yet.</p>'; }
  function tile(label, value) { return '<div class="tile"><span>' + esc(label) + '</span><b>' + esc(value) + '</b></div>'; }

  function loadDash(fresh) {
    return api('GET', '/admin/dashboard' + (fresh ? '?fresh=1' : '')).then(function (d) {
      var dauToday = d.dau[Object.keys(d.dau).pop()] || 0, paid = Object.keys(d.byPlan).filter(function (k) { return k !== 'free'; }).reduce(function (a, k) { return a + d.byPlan[k]; }, 0);
      $('tiles').innerHTML = tile('Students', d.totalUsers) + tile('Active today', dauToday) + tile('Questions today', d.questionsToday) +
        tile("Today's 10 finished", d.todays10.completionRate == null ? '—' : d.todays10.completionRate + '% (' + d.todays10.completed + '/' + d.todays10.started + ')') +
        tile('Paid students', paid) + tile('Revenue (Razorpay)', inr(d.revenue.razorpay.amount)) + tile('Open reports', d.reports.open) + tile('Reminders on', d.reminders.on);
      $('signups').innerHTML = bars(d.signupsLast30d);
      $('dau').innerHTML = bars(d.dau);
      $('ai').innerHTML = bars(d.ai.last14d) + '<p class="muted">' + d.ai.total14d + ' doubts in 14 days' + (d.ai.estCostInr != null ? ' · about ₹' + d.ai.estCostInr.toLocaleString('en-IN') + ' (AI_COST_PER_1K_INR)' : ' · set AI_COST_PER_1K_INR to see a cost estimate') + '</p>';
      var rz = d.revenue.razorpay, pl = d.revenue.play;
      $('rev').innerHTML = table(['Source', 'Paid', 'Amount', 'Refunds'], [
        ['Website (Razorpay)', rz.paid, inr(rz.amount), rz.refunded + ' · ' + inr(rz.refundedAmount)],
        ['App (Google Play)', pl.granted, '≈ ' + inr(pl.estAmount) + ' <span class="muted">(website price; Play keeps its fee)</span>', pl.revoked + ' revoked · ' + pl.refused + ' refused']
      ]) + '<p class="muted">Plans: ' + Object.keys(d.byPlan).map(function (k) { return esc(PLAN[k] || k) + ' ' + d.byPlan[k]; }).join(' · ') + '</p>' +
        '<p class="muted">By month: ' + (Object.keys(rz.byMonth).sort().map(function (m) { return esc(m) + ' ' + inr(rz.byMonth[m]); }).join(' · ') || '—') + '</p>';
      $('weak').innerHTML = table(['Subject', 'Chapter', 'Accuracy', 'Attempts', 'Students'], d.weakChapters.map(function (w) { return [esc(w.subject), esc(w.chapter), w.accuracy + '%', w.attempts, w.students]; }));
      $('rem').innerHTML = '<p>' + d.reminders.on + ' students have the daily reminder on.</p>' + table(['Time', 'Students'], d.reminders.topSlots.map(function (s) { return [esc(s.time), s.n]; }));
      $('who').textContent = (auth.currentUser.email || '') + ' · updated ' + dt(d.at);
      var rb = $('rbadge'); rb.hidden = !d.reports.open; rb.textContent = d.reports.open;
    });
  }
  function loadReports() {
    return api('GET', '/admin/reports?status=' + encodeURIComponent($('rs').value)).then(function (r) {
      $('reports').innerHTML = table(['When', 'Question id', 'Report', 'Status', ''], r.reports.map(function (x) {
        return [dt(x.at), esc(x.qid), esc(x.note) + (x.resolution ? '<br><span class="muted">→ ' + esc(x.resolution) + '</span>' : ''), esc(x.status),
          x.status === 'open' ? '<button data-act="fixed" data-id="' + esc(x.id) + '">Fixed</button> <button class="ghost" data-act="rejected" data-id="' + esc(x.id) + '">Not a problem</button>' : '<button class="ghost" data-act="open" data-id="' + esc(x.id) + '">Reopen</button>'];
      }));
    });
  }
  function loadLog() {
    return api('GET', '/admin/log').then(function (r) { $('log').innerHTML = table(['When', 'Who', 'Action', 'Target', 'Detail'], r.log.map(function (x) { return [dt(x.at), esc(x.by), esc(x.action), esc(x.target), esc(x.detail ? JSON.stringify(x.detail) : '')]; })); });
  }
  function search(q) {
    return api('GET', '/admin/search?q=' + encodeURIComponent(q)).then(function (r) {
      $('users').innerHTML = table(['Name', 'Email', 'Plan', 'Until', 'Questions', 'Last seen', 'Change plan'], r.users.map(function (u) {
        return [esc(u.name) + (u.minor ? ' <span class="muted">(under 18)</span>' : ''), esc(u.email), esc(PLAN[u.plan] || u.plan) + (u.planTerm ? ' <span class="muted">' + esc(u.planTerm) + '</span>' : ''), u.plan === 'free' ? '—' : dt(u.planExpiresAt), u.questions, dt(u.lastLoginAt),
          '<span class="row"><select data-plan="' + esc(u.uid) + '"><option value="basic">Plus</option><option value="pro">Pro</option><option value="free">Free (revoke)</option></select><input data-days="' + esc(u.uid) + '" type="number" min="1" max="3660" value="30" style="width:80px"> days <button data-grant="' + esc(u.uid) + '">Apply</button></span>'];
      }));
    });
  }
  function loadTesters() {
    return api('GET', '/admin/testers').then(function (r) {
      $('tsx').innerHTML = 'Test purchases (pretend Google Play in the test APK): <b>' + (r.sandbox ? 'ON' : 'OFF') + '</b> — set Netlify env PLAY_SANDBOX=on while testing, empty after. ' + r.active.length + ' of ' + r.max + ' tester places used.';
      $('tactive').innerHTML = table(['Name / username', 'Since', 'Last sign-in', ''], r.active.map(function (x) {
        return [x.account ? esc(x.name) + ' · <code>' + esc(x.username) + '</code>' : '<span class="muted">signed in with a tester email</span>', dt(x.at), dt(x.last),
          x.account ? '<button class="ghost" data-pw="' + esc(x.uid) + '" data-un="' + esc(x.username) + '">New password</button>' : ''];
      }));
      var m = r.message;
      $('tmcur').innerHTML = m ? '<div class="new" style="margin-bottom:8px"><b>Showing now:</b> ' + esc(m.title) + ' — <span class="muted">' + esc(m.text) + '</span> <span class="muted">(' + esc({ feedback: 'review in the app', playReview: 'Play rating', none: 'message only' }[m.action] || m.action) + ', sent ' + dt(m.at) + ')</span> <button class="ghost" id="tmstop" type="button">Stop showing</button></div>' : '';
      if ($('tmstop')) $('tmstop').onclick = function () { api('POST', '/admin/testers/message', { clear: true }).then(loadTesters).catch(fail); };
      var fbs = r.feedback || [], avg = fbs.filter(function (x) { return x.stars; });
      $('tfb').innerHTML = (avg.length ? '<p><b>' + (avg.reduce(function (a, x) { return a + x.stars; }, 0) / avg.length).toFixed(1) + ' ★</b> average from ' + avg.length + ' tester' + (avg.length > 1 ? 's' : '') + '</p>' : '') +
        table(['When', 'Tester', 'Stars', 'Review'], fbs.map(function (x) { return [dt(x.at), x.username ? esc(x.name) + ' · <code>' + esc(x.username) + '</code>' : '<span class="muted">' + esc(x.uid) + '</span>', x.playRated ? 'rated on Play' : esc('★★★★★'.slice(0, x.stars || 0)), esc(x.text)]; }));
      $('temails').innerHTML = table(['Email', 'From', ''], r.emails.map(function (x) {
        return [esc(x.email), x.source === 'dashboard' ? 'this page' : '<span class="muted">' + esc(x.source) + ' (change it there)</span>', x.source === 'dashboard' ? '<button class="ghost" data-rm="' + esc(x.email) + '">Remove</button>' : ''];
      }));
    });
  }
  function showNew(list) {
    var lines = list.map(function (a) { return a.name + ' — username: ' + a.username + ' — password: ' + a.password; });
    $('tnew').innerHTML = '<div class="new"><b>Copy these now — passwords are not shown again.</b>' + table(['Name', 'Username', 'Password'], list.map(function (a) { return [esc(a.name), '<code>' + esc(a.username) + '</code>', '<code>' + esc(a.password) + '</code>']; })) +
      '<p class="row"><button id="tcopy" type="button">Copy all</button><span class="muted">They sign in: app → "Sign in with email or username" → username + password.</span></p></div>';
    $('tcopy').onclick = function () { var t = lines.join('\n'); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { $('tcopy').textContent = 'Copied ✓'; }).catch(function () { window.prompt('Copy:', t); }); };
  }
  function fail(e) { $('msg').textContent = e.status === 403 ? 'This account is not an admin.' : e.status === 503 ? 'The server is not set up yet: add FIREBASE_SERVICE_ACCOUNT_JSON in Netlify env, then redeploy.' : (e.message || 'Something went wrong.'); }
  function loadAll(fresh) { $('msg').textContent = ''; return Promise.all([loadDash(fresh), loadTesters(), loadReports(), loadLog()]).catch(fail); }

  function showTab(name) {
    if (!document.querySelector('[data-panel="' + name + '"]')) name = 'overview';
    document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === name); });
    document.querySelectorAll('[data-panel]').forEach(function (p) { p.hidden = p.dataset.panel !== name; });
    try { localStorage.setItem('jf_admin_tab', name); } catch (e) {}
    window.scrollTo(0, 0);
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button'); if (!b) return;
    if (b.dataset.tab) { showTab(b.dataset.tab); return; }
    if (b.dataset.pw) {
      if (!window.confirm('Make a new password for ' + b.dataset.un + '? The old one stops working.')) return;
      api('POST', '/admin/testers/password', { uid: b.dataset.pw }).then(function (r) { showNew([{ name: '(new password)', username: r.username, password: r.password }]); return loadLog(); }).catch(fail);
      return;
    }
    if (b.dataset.rm) { api('POST', '/admin/testers/remove', { email: b.dataset.rm }).then(loadTesters).catch(fail); return; }
    if (b.dataset.act) {
      var note = b.dataset.act === 'open' ? '' : (window.prompt('Note (what was done)?', '') || '');
      api('POST', '/admin/reports/resolve', { id: b.dataset.id, status: b.dataset.act, note: note }).then(function () { return Promise.all([loadReports(), loadLog(), loadDash(true)]); }).catch(fail);
    } else if (b.dataset.grant) {
      var uid = b.dataset.grant, plan = document.querySelector('select[data-plan="' + uid + '"]').value, days = Number(document.querySelector('input[data-days="' + uid + '"]').value);
      if (!window.confirm('Set ' + (PLAN[plan] || plan) + (plan === 'free' ? '' : ' for ' + days + ' days') + '? This is written to the admin log.')) return;
      api('POST', '/admin/grant-plan', { uid: uid, plan: plan, days: plan === 'free' ? 1 : days }).then(function () { return Promise.all([search($('sq').value), loadLog()]); }).catch(fail);
    }
  });
  $('tmake').addEventListener('click', function () {
    var names = $('tnames').value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
    if (!names.length) { $('tmm').textContent = 'Write at least one name.'; return; }
    $('tmake').disabled = true; $('tmm').textContent = 'Creating ' + names.length + '…';
    api('POST', '/admin/testers/accounts', { names: names }).then(function (r) { $('tnames').value = ''; $('tmm').textContent = ''; showNew(r.accounts); return Promise.all([loadTesters(), loadLog()]); })
      .catch(function (e) { $('tmm').textContent = ''; fail(e); }).then(function () { $('tmake').disabled = false; });
  });
  $('tms').addEventListener('click', function () {
    var title = $('tmt').value.trim(), text = $('tmx').value.trim();
    if (!title || !text) { $('tmsm').textContent = 'Write a title and a message.'; return; }
    if (!window.confirm('Send this to all testers? It replaces the message they see now.')) return;
    $('tms').disabled = true; $('tmsm').textContent = 'Sending…';
    api('POST', '/admin/testers/message', { title: title, text: text, action: $('tma').value }).then(function (r) { $('tmt').value = ''; $('tmx').value = ''; $('tmsm').textContent = 'Sent. Popup at next app open' + (r.pushed ? ' · ' + r.pushed + ' phone notification' + (r.pushed > 1 ? 's' : '') : '') + '.'; return Promise.all([loadTesters(), loadLog()]); })
      .catch(function (e) { $('tmsm').textContent = ''; fail(e); }).then(function () { $('tms').disabled = false; });
  });
  $('tef').addEventListener('submit', function (e) { e.preventDefault(); api('POST', '/admin/testers/add', { email: $('tee').value }).then(function () { $('tee').value = ''; return loadTesters(); }).catch(fail); });
  function claimOwner() {
    $('cm').textContent = 'Checking…';
    return api('POST', '/admin/claim-owner').then(function () { return auth.currentUser.getIdToken(true); }).then(function () { $('cm').textContent = ''; route(auth.currentUser, true); })
      .catch(function (e) { $('cm').textContent = e.status === 503 ? 'The server is not set up yet (Netlify env FIREBASE_SERVICE_ACCOUNT_JSON).' : e.status === 403 ? 'This email is not the owner email.' : (e.message || 'Could not check.'); });
  }
  $('claimb').addEventListener('click', claimOwner);
  $('rs').addEventListener('change', function () { loadReports().catch(fail); });
  $('sf').addEventListener('submit', function (e) { e.preventDefault(); search($('sq').value).catch(fail); });
  $('refresh').addEventListener('click', function () { loadAll(true); });
  $('out').addEventListener('click', function () { auth.signOut(); });
  $('lf').addEventListener('submit', function (e) { e.preventDefault(); $('lm').textContent = ''; auth.signInWithEmailAndPassword($('le').value.trim(), $('lp').value).catch(function (x) { $('lm').className = 'err'; signinErr(x); if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(x.code || '')) $('lm').textContent += ' If you signed up with Google, use "Continue with Google" instead (Google accounts have no password here).'; }); });
  var SIGNIN_MSG = { 'auth/invalid-credential': 'Wrong email or password.', 'auth/wrong-password': 'Wrong email or password.', 'auth/user-not-found': 'Wrong email or password.', 'auth/invalid-login-credentials': 'Wrong email or password.', 'auth/too-many-requests': 'Too many tries. Wait a few minutes or reset the password.', 'auth/network-request-failed': 'No internet connection.', 'auth/popup-closed-by-user': 'Google window was closed.', 'auth/unauthorized-domain': 'This website is not allowed to sign in yet (Firebase → Authentication → Settings → Authorized domains → add ' + location.hostname + ').' };
  function signinErr(x) { $('lm').textContent = SIGNIN_MSG[x && x.code] || ('Sign-in failed (' + ((x && x.code) || 'error') + ').'); }
  $('lg').addEventListener('click', function () {
    $('lm').textContent = '';
    var gp = new firebase.auth.GoogleAuthProvider(); gp.setCustomParameters({ prompt: 'select_account' });
    auth.signInWithPopup(gp).catch(function (x) {
      if (x && /popup-blocked|operation-not-supported|cancelled-popup/.test(x.code || '')) return auth.signInWithRedirect(gp);   // phones that block popups
      signinErr(x);
    });
  });
  auth.getRedirectResult().catch(signinErr);
  $('lforgot').addEventListener('click', function () {
    var em = $('le').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { $('lm').textContent = 'Type your email above first.'; return; }
    auth.sendPasswordResetEmail(em).catch(function () {}).then(function () { $('lm').className = 'ok'; $('lm').textContent = 'If that account exists, a reset link is on its way.'; });
  });
  $('vsend').addEventListener('click', function () {
    var u = auth.currentUser; if (!u) return;
    u.sendEmailVerification().then(function () { $('vm').textContent = 'Sent. Open the email, click the link, then tap "check again".'; })
      .catch(function (x) { $('vm').textContent = x && x.code === 'auth/too-many-requests' ? 'Already sent. Check your inbox (and spam).' : 'Could not send (' + ((x && x.code) || 'error') + ').'; });
  });
  $('vcheck').addEventListener('click', function () { var u = auth.currentUser; if (u) u.reload().then(function () { return u.getIdToken(true); }).then(function () { route(auth.currentUser); }); });

  // Who is signed in → which screen. The owner's verified email becomes admin by itself (server checks the owner list).
  function route(u, claimed) {
    ['dash', 'claim', 'verify', 'login', 'tabs'].forEach(function (id) { $(id).hidden = true; });
    $('refresh').hidden = true; $('out').hidden = !u; $('who').textContent = u ? (u.email || '') : ''; $('msg').textContent = '';
    if (!u) { $('login').hidden = false; return; }
    u.getIdTokenResult(!!claimed).then(function (r) {
      if (r.claims && r.claims.admin === true) {
        $('dash').hidden = false; $('tabs').hidden = false; $('refresh').hidden = false;
        var t = 'overview'; try { t = localStorage.getItem('jf_admin_tab') || 'overview'; } catch (e) {}
        var h = (location.hash || '').replace('#', ''); if (h) t = h;   // links from the app: /admin.html#testers
        showTab(t); loadAll(false); return;
      }
      var pw = (u.providerData || []).some(function (p) { return p && p.providerId === 'password'; });
      if (pw && !u.emailVerified) { $('vem').textContent = u.email || ''; $('verify').hidden = false; return; }
      $('cem').textContent = u.email || '(no email)'; $('claim').hidden = false;
      if (!claimed) claimOwner();
    });
  }
  auth.onAuthStateChanged(function (u) { route(u); });
})();
