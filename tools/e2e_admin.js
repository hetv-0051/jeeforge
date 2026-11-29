/* v8.1 /admin.html: sign-in, non-admin refused, dashboard tiles + charts, reports queue (resolve), student search +
   change plan (confirm), admin log, user text escaped (XSS). Fake Firebase + fake /v1/admin/*.
   Run: NODE_PATH=$(npm root -g) node tools/e2e_admin.js */
const { chromium } = require('playwright'); const fs = require('fs');
const ROOT = require('path').join(__dirname, '..');
let fails = 0;
const check = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 300) : '')); if (!cond) fails++; };
const T = Date.now(); const days = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [new Date(T - (n - 1 - i) * 864e5).toISOString().slice(0, 10), i % 5]));
const DASH = { at: T, totalUsers: 120, signupsLast30d: days(30), dau: days(14), questionsToday: 640, todays10: { started: 40, completed: 30, completionRate: 75 }, byPlan: { free: 100, basic: 15, pro: 5 }, byExam: {},
  revenue: { razorpay: { paid: 18, amount: 1258200, refunded: 1, refundedAmount: 9900, byMonth: { '2026-12': 1258200 } }, play: { granted: 4, revoked: 1, refused: 0, estAmount: 479600, byProduct: {} } },
  ai: { last14d: days(14), total14d: 28, estCostInr: null }, weakChapters: [{ subject: 'physics', chapter: 'Optics', attempts: 400, accuracy: 41, students: 30 }], reminders: { on: 22, topSlots: [{ time: '07:30', n: 9 }] }, reports: { open: 1, total: 3 } };
const EVIL = '<img src=x id=pwn onerror="window.__xss=1">';
(async () => {
  const b = await chromium.launch(); const api = []; const errs = [];
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { localStorage.setItem('__mock_users', JSON.stringify({ 'boss@x.com': 'goodpass123', 'kid@x.com': 'goodpass123' })); });
  await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com/, (r) => r.abort());
  await ctx.route(/^https:\/\/jeeforge\.test\//, (r) => {
    const u = new URL(r.request().url()); const f = decodeURIComponent(u.pathname);
    if (f.startsWith('/v1/')) {
      const p = f.slice(3); api.push(r.request().method() + ' ' + p + (u.search || '') + ' ' + (r.request().postData() || '') + ' ' + (r.request().headers().authorization || ''));
      const J = (o, st) => r.fulfill({ status: st || 200, contentType: 'application/json', body: JSON.stringify(o) });
      if (p === '/admin/claim-owner') return J({ error: 'This account is not in OWNER_EMAILS (and verified)' }, 403);
      if (!/^Bearer TOKEN_uid_bossxcom$/.test(r.request().headers().authorization || '')) return J({ error: 'Admin only' }, 403);
      if (p === '/admin/dashboard') return J(DASH);
      if (p === '/admin/reports') return J({ reports: [{ id: 'r1', qid: '101', note: 'answer wrong ' + EVIL, at: T, status: 'open' }] });
      if (p === '/admin/reports/resolve') return J({ ok: true });
      if (p === '/admin/search') return J({ users: [{ uid: 'uid_riya', name: 'Riya ' + EVIL, email: 'r@x.in', plan: 'free', planTerm: '', planExpiresAt: null, questions: 120, lastLoginAt: T, minor: true }] });
      if (p === '/admin/grant-plan') return J({ ok: true });
      if (p === '/admin/testers') return J({ sandbox: true, max: 200, emails: [{ email: 'friend@gmail.com', at: T, source: 'dashboard' }], active: [{ uid: 'uid_t1', at: T, last: T, account: true, name: 'Kavya ' + EVIL, username: 'kavya_234' }], message: { id: '1', title: 'Old note', text: 'hi', action: 'feedback', at: T }, feedback: [{ uid: 'uid_t1', at: T, name: 'Kavya', username: 'kavya_234', stars: 4, text: 'Nice ' + EVIL }, { uid: 'uid_t2', at: T, stars: 2, text: 'slow' }] });
      if (p === '/admin/testers/accounts') return J({ ok: true, accounts: JSON.parse(r.request().postData()).names.map((n, i) => ({ name: n, username: 'u' + i + '_234', password: 'abcdef234' + i, uid: 'n' + i })) });
      if (p === '/admin/testers/password') return J({ ok: true, username: 'kavya_234', password: 'newpass2345' });
      if (p === '/admin/testers/remove') return J({ ok: true });
      if (p === '/admin/testers/message') return J({ ok: true, id: '2', pushed: 3 });
      if (p === '/admin/log') return J({ log: [{ id: 'l1', at: T, by: 'uid_bossxcom', action: 'plan.grant', target: 'uid_riya', detail: { plan: 'pro', days: 30 } }] });
      return J({}, 404);
    }
    if (/vendor\/firebase\/firebase-app-compat/.test(f)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(ROOT + '/tools/fbmock.js', 'utf8') });
    if (/vendor\/firebase\//.test(f)) return r.fulfill({ contentType: 'text/javascript', body: '' });
    const fp = ROOT + f; if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ body: fs.readFileSync(fp), contentType: f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' });
  });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  const dialogs = []; p.on('dialog', (d) => { dialogs.push(d.message()); if (d.type() === 'prompt') d.accept('key corrected'); else d.accept(); });
  await p.goto('https://jeeforge.test/admin.html'); await p.waitForTimeout(600);
  check('signed out: login form shown, dashboard hidden', await p.isVisible('#login') && !(await p.isVisible('#dash')));
  await p.fill('#le', 'kid@x.com'); await p.fill('#lp', 'goodpass123'); await p.click('#lf button'); await p.waitForTimeout(600);
  check('email not verified: "Verify your email" page (send link / check again), no dashboard, nothing asked from the server', await p.isVisible('#verify') && /kid@x\.com/.test(await p.textContent('#vem')) && !(await p.isVisible('#dash')) && api.length === 0);
  await p.click('#vsend'); await p.waitForTimeout(200);
  check('verify: link sent message', /Sent/.test(await p.textContent('#vm')));
  await p.evaluate(() => { firebase.auth().currentUser.emailVerified = true; }); await p.click('#vcheck'); await p.waitForTimeout(600);
  check('non-admin: owner check runs by itself, refused → "Not the owner account", no admin data requested', await p.isVisible('#claim') && /not the owner email/.test(await p.textContent('#cm')) && /kid@x\.com/.test(await p.textContent('#cem')) && !(await p.isVisible('#dash')) && !(await p.isVisible('#tabs')) && api.every((x) => /claim-owner/.test(x)));
  await p.click('#out'); await p.waitForTimeout(300);
  await p.fill('#le', 'boss@x.com'); await p.fill('#lp', 'goodpass123'); await p.click('#lf button'); await p.waitForTimeout(1200);
  const tiles = (await p.textContent('#tiles')).replace(/\s+/g, ' ');
  check("admin: tiles (students, Today's 10, paid, revenue, open reports, reminders)", /Students ?120/.test(tiles) && /75% \(30\/40\)/.test(tiles) && /Paid students ?20/.test(tiles) && /₹12,582/.test(tiles) && /Open reports ?1/.test(tiles) && /Reminders on ?22/.test(tiles), tiles);
  check('admin: charts for sign-ups (30), DAU (14), AI (14)', (await p.$$('#signups .bars i')).length === 30 && (await p.$$('#dau .bars i')).length === 14 && (await p.$$('#ai .bars i')).length === 14);
  const rev = await p.textContent('#rev');
  check('admin: revenue shows Razorpay, refunds and Play estimate', /Razorpay/.test(rev) && /1 · ₹99/.test(rev) && /≈ ₹4,796/.test(rev), rev.slice(0, 200));
  check('admin: weakest chapters and reminder slots', /Optics/.test(await p.textContent('#weak')) && /07:30/.test(await p.textContent('#rem')));
  check('admin: requests carry the admin ID token', api.filter((x) => /admin/.test(x) && !/claim-owner/.test(x)).every((x) => /Bearer TOKEN_uid_bossxcom/.test(x)));
  check('XSS: report text shown as text, not HTML', await p.evaluate(() => !document.getElementById('pwn') && !window.__xss && /<img/.test(document.getElementById('reports').textContent)));
  check('tabs: Overview first, reports badge shows open reports', await p.isVisible('#tiles') && !(await p.isVisible('#reports')) && (await p.textContent('#rbadge')).trim() === '1');
  await p.click('#tabs [data-tab="reports"]'); await p.waitForTimeout(200);
  check('tabs: Reports tab shows only reports', await p.isVisible('#reports') && !(await p.isVisible('#tiles')));
  await p.click('#reports button[data-act="fixed"]'); await p.waitForTimeout(500);
  check('reports: "Fixed" asks for a note and posts it', api.some((x) => /POST \/admin\/reports\/resolve .*"id":"r1".*"status":"fixed".*key corrected/.test(x)));
  await p.click('#tabs [data-tab="students"]'); await p.waitForTimeout(200);
  await p.fill('#sq', 'riya'); await p.click('#sf button'); await p.waitForTimeout(500);
  check('search: student row (escaped), under-18 marked', /Riya/.test(await p.textContent('#users')) && /under 18/.test(await p.textContent('#users')) && await p.evaluate(() => !document.getElementById('pwn')));
  await p.selectOption('select[data-plan="uid_riya"]', 'pro'); await p.fill('input[data-days="uid_riya"]', '45'); await p.click('button[data-grant="uid_riya"]'); await p.waitForTimeout(500);
  check('change plan: confirm first, then grant-plan with uid, plan, days', dialogs.some((d) => /Set Pro for 45 days/.test(d)) && api.some((x) => /POST \/admin\/grant-plan .*"uid":"uid_riya".*"plan":"pro".*"days":45/.test(x)));
  check('admin log listed', /plan\.grant/.test(await p.textContent('#log')));
  await p.click('#tabs [data-tab="testers"]'); await p.waitForTimeout(200);
  const tc = (await p.textContent('#testers-card')).replace(/\s+/g, ' ');
  check('testers: sandbox status, tester accounts (escaped), tester emails', /Test purchases.*ON/.test(tc) && /kavya_234/.test(tc) && /friend@gmail\.com/.test(tc) && await p.evaluate(() => !document.getElementById('pwn')), tc.slice(0, 200));
  await p.fill('#tnames', 'Riya Shah\n\nAman'); await p.click('#tmake'); await p.waitForTimeout(500);
  check('testers: names → create accounts → usernames + passwords shown once with "Copy all"', api.some((x) => /POST \/admin\/testers\/accounts .*"names":\["Riya Shah","Aman"\]/.test(x)) && /u0_234/.test(await p.textContent('#tnew')) && /abcdef2341/.test(await p.textContent('#tnew')) && await p.isVisible('#tcopy'));
  await p.click('button[data-pw="uid_t1"]'); await p.waitForTimeout(400);
  check('testers: "New password" asks first, then shows the new one', dialogs.some((d) => /new password for kavya_234/i.test(d)) && /newpass2345/.test(await p.textContent('#tnew')));
  await p.click('button[data-rm="friend@gmail.com"]'); await p.waitForTimeout(300);
  check('testers: remove a tester email', api.some((x) => /POST \/admin\/testers\/remove .*friend@gmail\.com/.test(x)));
  const fbt = (await p.textContent('#tfb')).replace(/\s+/g, ' ');
  check('reviews: average stars + each review (escaped), current message with "Stop showing"', /3\.0 ★ average from 2 testers/.test(fbt) && /★★★★/.test(fbt) && /Nice <img/.test(fbt) && /Old note/.test(await p.textContent('#tmcur')) && await p.isVisible('#tmstop'), fbt.slice(0, 160));
  await p.fill('#tmt', 'Testing ends Friday'); await p.fill('#tmx', 'Please leave your review'); await p.selectOption('#tma', 'feedback'); await p.click('#tms'); await p.waitForTimeout(500);
  check('message: confirm, then sent to all testers (popup + phone notifications)', dialogs.some((d) => /Send this to all testers/.test(d)) && api.some((x) => /POST \/admin\/testers\/message .*"title":"Testing ends Friday".*"action":"feedback"/.test(x)) && /3 phone notifications/.test(await p.textContent('#tmsm')));
  await p.setViewportSize({ width: 390, height: 800 }); await p.waitForTimeout(200);
  check('phone: tabs become a bottom bar, no sideways scrolling', await p.evaluate(() => { const r = document.getElementById('tabs').getBoundingClientRect(); return Math.abs(r.bottom - innerHeight) < 2 && document.documentElement.scrollWidth <= innerWidth + 1; }));
  await p.reload(); await p.waitForTimeout(1200);
  check('remembers the last tab after reload', await p.isVisible('#testers-card') && !(await p.isVisible('#tiles')));
  check('no page errors', errs.length === 0, errs);
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
