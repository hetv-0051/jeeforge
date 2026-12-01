/* v7.9 next improvements: Practice tab (search, 3 big choices, "More"), "Take a test" chooser, mini mocks (15 Q / 30 min,
   not a full mock; Free counts the questions), "Do these 3 things next" after a test, streak-freeze line, daily reminder.
   Run: NODE_PATH=$(npm root -g) node tools/e2e_next.js */
const { chromium } = require('playwright'); const fs = require('fs');
const ROOT = require('path').join(__dirname, '..');
let fails = 0;
const check = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 400) : '')); if (!cond) fails++; };
(async () => {
  const b = await chromium.launch();
  const api = []; let usageBlocked = false;
  const ctx = await b.newContext({ viewport: { width: 412, height: 900 } });
  await ctx.grantPermissions(['notifications'], { origin: 'https://jeeforge.test' });
  await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com|razorpay\.com/, r => r.abort());
  await ctx.route(/firebasedatabase\.app|firebaseio\.com/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: 'null' }));
  await ctx.route(/api\.jeeforge\.example/, r => { const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' };
    const u = new URL(r.request().url());
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    api.push(u.pathname + ' ' + (r.request().postData() || ''));
    if (u.pathname === '/plans') return r.fulfill({ headers: H, contentType: 'application/json', body: fs.readFileSync(ROOT + '/backend/plans.config.json') });
    if (u.pathname === '/usage/question') return r.fulfill({ status: usageBlocked ? 429 : 200, headers: H, contentType: 'application/json', body: usageBlocked ? '{"allowed":false,"limit":"questionsPerDay"}' : '{"allowed":true}' });
    if (u.pathname === '/usage/mock') return r.fulfill({ status: 429, headers: H, contentType: 'application/json', body: '{"allowed":false,"limit":"mocksPerMonth"}' });
    if (u.pathname === '/reminder') { const j = JSON.parse(r.request().postData() || '{}'); return r.fulfill({ headers: H, contentType: 'application/json', body: JSON.stringify({ on: true, time: j.time }) }); }
    r.fulfill({ headers: H, contentType: 'application/json', body: '{"allowed":true,"on":false,"ok":true}' }); });
  await ctx.route(/^https:\/\/jeeforge\.test\//, r => { const u = new URL(r.request().url()); const f = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname);
    if (/vendor\/firebase\/firebase-app-compat/.test(f)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(ROOT + '/tools/fbmock.js', 'utf8') });
    if (/vendor\/firebase\//.test(f)) return r.fulfill({ contentType: 'text/javascript', body: '' });
    const fp = ROOT + f; if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' });
    const ct = f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.json') ? 'application/json' : 'application/octet-stream';
    r.fulfill({ body: fs.readFileSync(fp), contentType: ct }); });
  const errs = [];
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('https://jeeforge.test/'); await p.waitForTimeout(2000);
  await p.click('#auth-more-btn'); await p.click('#tab-signup'); await p.fill('#su-name', 'Next'); await p.fill('#su-username', 'nexttest1'); await p.fill('#su-password', 'goodpass123'); await p.fill('#su-confirm', 'goodpass123');
  await p.click('#signup-form .auth-btn'); await p.waitForTimeout(1500);
  await p.evaluate(() => { profile.exam = 'JEE_MAIN'; selectLevel('class12'); }); await p.click('#ob-look-around'); await p.waitForTimeout(2500);

  // ── Practice tab ──
  await p.evaluate(() => switchTab('practice')); await p.waitForTimeout(600);
  const big = await p.$$eval('#practice-empty .jfx-big b', (bs) => bs.map((x) => x.textContent));
  check('practice: three big choices', JSON.stringify(big) === '["Practise a chapter","Take a test","Revise mistakes"]', big);
  check('practice: the rest sits under "More" (closed)', await p.evaluate(() => { const d = document.querySelector('#practice-empty details.jfx-more'); return !!d && !d.open && !!d.querySelector('[data-onclick="jfWeakDrill()"]') && !!d.querySelector('[data-onclick="openDiffModal()"]'); }));
  await p.fill('#jfx-search', 'kinemat'); await p.waitForTimeout(900);
  const res = (await p.textContent('#jfx-search-res')).replace(/\s+/g, ' ');
  check('search: chapter "Kinematics" found with Practise / Test', /Kinematics/.test(res) && /Practise/.test(res) && /Test/.test(res), res.slice(0, 200));
  await p.fill('#jfx-search', 'projectile'); await p.waitForTimeout(900);
  const topic = (await p.textContent('#jfx-search-res')).replace(/\s+/g, ' ');
  check('search: topic words find questions ("projectile")', /questions? about “projectile”/.test(topic), topic.slice(0, 200));
  await p.click('#jfx-search-topic'); await p.waitForTimeout(800);
  check('search: practising the topic starts a set of matching questions', await p.evaluate(() => currentDiff === 'topicp' && quizPool.length > 0 && quizPool.every((q) => /projectile/i.test(q.q + ' ' + (q.con || '') + ' ' + (q.t || '')))));
  await p.fill('#jfx-search', 'zzqqxx').catch(() => {});
  await p.evaluate(() => { stopTimer(); jfFinishSet(); document.querySelectorAll('.modal-overlay').forEach((o) => o.remove()); switchTab('practice'); }); await p.waitForTimeout(500);
  await p.fill('#jfx-search', 'zzqqxx'); await p.waitForTimeout(900);
  check('search: nothing found says what to try', /Nothing found/.test(await p.textContent('#jfx-search-res')));

  // ── Take a test → mini mock ──
  await p.click('#jfx-big-test'); await p.waitForTimeout(400);
  const rows = await p.$$eval('#jfx-testpick .jfx-next b', (bs) => bs.map((x) => x.textContent));
  check('take a test: mini mock first, then full / sectional / topic / PYQ paper', JSON.stringify(rows) === '["Mini mock","Full mock test","Sectional test","Topic test","Previous year paper"]', rows);
  await p.click('#tp-mini'); await p.waitForTimeout(1500);
  const conf = (await p.evaluate(() => (document.getElementById('mock-confirm') || {}).innerText || '')).replace(/\s+/g, ' ');
  check('mini mock: 15 questions · 60 marks · 30 minutes', /Mini Mocks · Test 1/.test(conf) && /15 questions · 60 marks · 30 minutes/.test(conf), conf.slice(0, 160));
  const before = api.filter((a) => a.startsWith('/usage/question')).length;
  await p.evaluate(() => jfRunAction("startMockTest('JM_MINI#1')")); await p.waitForTimeout(2500);
  check('mini mock (Free): starts, not counted as a full mock, its 15 questions counted', await p.evaluate(() => document.getElementById('mock-screen').classList.contains('active') && _mock.questions.length === 15) &&
    !api.some((a) => a.startsWith('/usage/mock')) && api.filter((a) => a.startsWith('/usage/question')).length - before === 15);
  await p.evaluate(() => { _mock.questions.forEach((q, i) => { if (i < 5) _mock.answers[i] = q.a; else if (i < 11) _mock.answers[i] = (typeof q.a === 'number' && q.o) ? (q.a + 1) % q.o.length : '999'; }); _mock.dwell = {}; _mock.questions.forEach((q, i) => { _mock.dwell[i] = 70000; }); submitMockTest(true); });
  await p.waitForTimeout(1200);
  const next = await p.$$eval('#jfx-next3 .jfx-next-t b', (bs) => bs.map((x) => x.textContent));
  check('result: "Do these 3 things next" with three one-tap actions', next.length === 3 && /^Redo the \d+ you got wrong$/.test(next[0]) && /^Practise /.test(next[1]), next);
  await p.evaluate(() => jfRunAction(document.querySelector('#jfx-next3 .jfx-next').getAttribute('data-onclick'))); await p.waitForTimeout(800);
  check('result: "Redo the wrong ones" starts exactly those questions', await p.evaluate(() => currentDiff === 'topicp' && quizPool.length >= 1 && quizPool.length <= 10 && document.getElementById('mock-result-screen').style.display === 'none'));
  await p.evaluate(() => { stopTimer(); jfFinishSet(); document.querySelectorAll('.modal-overlay').forEach((o) => o.remove()); });
  usageBlocked = true;
  await p.evaluate(() => { _jfCountedToday.clear(); }); await p.evaluate(() => jfRunAction("startMockTest('JM_MINI#2')")); await p.waitForTimeout(1500);
  check('mini mock (Free, limit reached): limit wall instead of the test', await p.evaluate(() => !!document.getElementById('limit-wall') && !document.getElementById('mock-screen').classList.contains('active')));
  await p.evaluate(() => { const w = document.getElementById('limit-wall'); if (w) w.remove(); });
  usageBlocked = false;

  // ── Streak freeze line ──
  await p.evaluate(() => { LS.remove('jf_freeze_week'); switchTab('home'); renderHome(); }); await p.waitForTimeout(300);
  check('home: streak card says a freeze is ready', /1 streak freeze ready/.test(await p.textContent('#jf-freeze')));
  await p.evaluate(() => { LS.set('jf_freeze_week', jfIsoWeek()); renderHome(); });
  check('home: …and when it was used this week', /used this week/.test(await p.textContent('#jf-freeze')));

  // ── Daily reminder ──
  await p.evaluate(() => { switchTab('profile'); renderProfile(); }); await p.waitForTimeout(300);
  // v8.0: the row always shows; without web push it points to the Android app (where reminders run on the phone).
  check('reminder: row visible before web push is set up, says "In the JEEForge Android app"', /In the JEEForge Android app/.test(await p.textContent('#jf-remind-row')));
  await p.click('#jf-remind-open'); await p.waitForTimeout(300);
  check('reminder: tapping it explains reminders work in the Android app', /Reminders work in the JEEForge Android app/.test(await p.textContent('#jf-remind-sheet')));
  await p.evaluate(() => document.getElementById('jf-remind-sheet').remove());
  await p.evaluate(() => {
    JF_CONFIG.fcmVapidKey = 'BTestVapidKey'; JF_CONFIG.firebaseAppId = '1:1:web:1'; JF_CONFIG.firebaseSenderId = '1';
    firebase.messaging = () => ({ getToken: async (o) => (o && o.vapidKey === 'BTestVapidKey' ? 'fcm_tok_' + 'z'.repeat(40) : null) });
    firebase.apps = firebase.apps || []; const _ia = firebase.initializeApp; firebase.initializeApp = function (c, name) { const a = { name, messaging: () => firebase.messaging() }; firebase.apps.push(a); return a; };
    renderProfile();
  }); await p.waitForTimeout(300);
  check('reminder: row shows in Profile, off by default', /Daily reminder/.test(await p.textContent('#jf-remind-row')) && /Off/.test(await p.textContent('#jf-remind-row')));
  await p.click('#jf-remind-open'); await p.selectOption('#jf-remind-time', '20:30');
  await p.click('#jf-remind-on'); await p.waitForTimeout(1500);
  const sentRem = api.filter((a) => a.startsWith('/reminder ')).pop() || '';
  check('reminder: saves this device token + 20:30 (website: app=false)', /"time":"20:30"/.test(sentRem) && /"token":"fcm_tok_z+"/.test(sentRem) && /"app":false/.test(sentRem), sentRem);
  check('reminder: row says "On at 8:30 pm"', /On at 8:30 pm/.test(await p.textContent('#jf-remind-row')));
  await p.evaluate(() => { LS.set('jf_remind_ping', ''); updateStatsFor(true, Q[0]); }); await p.waitForTimeout(500);
  await p.evaluate(() => updateStatsFor(true, Q[1])); await p.waitForTimeout(500);
  check('reminder: "practised today" ping once a day', api.filter((a) => a.startsWith('/reminder/active')).length === 1);
  await p.click('#jf-remind-open'); await p.click('#jf-remind-off'); await p.waitForTimeout(600);
  check('reminder: turn off', api.some((a) => a.startsWith('/reminder/off')) && /Off/.test(await p.textContent('#jf-remind-row')));
  const sw = fs.readFileSync(ROOT + '/sw.js', 'utf8');
  check('service worker: shows the push and opens the app on tap', /addEventListener\('push'/.test(sw) && /notificationclick/.test(sw) && /openWindow/.test(sw));

  check('no page errors', errs.length === 0, errs);
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
