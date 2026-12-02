/* v7.8 start test (IMPROVEMENTS.md Top 5 items 1 and 2): one-tap Google sign-in screen, exam + class onboarding,
   one welcome screen → today's 10, no automatic date-of-birth popup or tour, Home main action, Profile setup /
   cloud backup / tour, date of birth asked at payment, and the kinder free-limit wall (review today's mistakes,
   notes; no prices in the Play app).
   Run: NODE_PATH=$(npm root -g) node tools/e2e_start.js */
const { chromium } = require('playwright'); const fs = require('fs');
const ROOT = require('path').join(__dirname, '..');
const BAD = /₹|\bupgrade\b|see plans|view plans|\bbuy\b|\brenew\b|subscribe|\btrial\b|\bpay\b|payment|price|pricing|razorpay|checkout/i;
let fails = 0;
const check = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 400) : '')); if (!cond) fails++; };
(async () => {
  const b = await chromium.launch();
  const usage = []; let blocked = false;   // the fake server allows questions until section 6
  let consent = { dobSet: false, minor: false, consent: 'none', allowed: false };
  async function mkctx() {
    const ctx = await b.newContext({ viewport: { width: 412, height: 900 } });
    await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com|razorpay\.com/, r => r.abort());
    await ctx.route(/firebasedatabase\.app|firebaseio\.com/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: 'null' }));
    await ctx.route(/api\.jeeforge\.example/, r => { const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' };
      const u = new URL(r.request().url());
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
      if (u.pathname === '/plans') return r.fulfill({ headers: H, contentType: 'application/json', body: fs.readFileSync(ROOT + '/backend/plans.config.json') });
      if (u.pathname === '/consent/status') return r.fulfill({ headers: H, contentType: 'application/json', body: JSON.stringify(consent) });
      if (u.pathname === '/profile/details') return r.fulfill({ headers: H, contentType: 'application/json', body: JSON.stringify({ details: null, complete: false, known: { email: '', dob: '' } }) });
      if (u.pathname === '/usage/question') { usage.push(JSON.parse(r.request().postData() || '{}')); return r.fulfill({ status: blocked ? 429 : 200, headers: H, contentType: 'application/json', body: blocked ? '{"allowed":false,"remaining":0,"limit":"questionsPerDay"}' : '{"allowed":true,"remaining":20}' }); }
      r.fulfill({ headers: H, contentType: 'application/json', body: '{"allowed":true}' }); });
    await ctx.route(/^https:\/\/jeeforge\.test\//, r => { const u = new URL(r.request().url()); const f = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname);
      if (/vendor\/firebase\/firebase-app-compat/.test(f)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(ROOT + '/tools/fbmock.js', 'utf8') });
      if (/vendor\/firebase\//.test(f)) return r.fulfill({ contentType: 'text/javascript', body: '' });
      const fp = ROOT + f; if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' });
      const ct = f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.json') ? 'application/json' : 'application/octet-stream';
      r.fulfill({ body: fs.readFileSync(fp), contentType: ct }); });
    return ctx;
  }
  const errs = [];
  const page = async (url) => { const ctx = await mkctx(); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.dismiss()); await p.goto(url); await p.waitForTimeout(2000); return p; };
  const visible = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); return !!e && e.offsetParent !== null; }, sel);

  // ── 1. Sign-in screen: Google is the one big button; email / username are behind a link ──
  const p = await page('https://jeeforge.test/');
  check('sign-in: "Continue with Google" is visible', await visible(p, '#auth-google-main') && /Continue with Google/.test(await p.textContent('#auth-google-main')));
  check('sign-in: Google button is the first button on the card', await p.evaluate(() => document.querySelector('#auth-screen .auth-card button') === document.getElementById('auth-google-main')));
  check('sign-in: one tap → Google sign-in (no panel, no tab choice)', await p.getAttribute('#auth-google-main', 'data-onclick') === 'authGoogleSignIn()');
  check('sign-in: email / username hidden at first', !(await visible(p, '#tab-signup')) && !(await visible(p, '#si-username')));
  await p.click('#auth-more-btn');
  check('sign-in: "Use email or username instead" shows the forms', await visible(p, '#tab-signup') && await visible(p, '#si-username') && (await p.getAttribute('#auth-more-btn', 'aria-expanded')) === 'true');
  check('sign-in / sign-up: one Google button on each form (v8.3)', await p.evaluate(() => document.querySelectorAll('#signin-form [data-onclick*="Google"]').length === 1 && document.querySelectorAll('#signup-form [data-onclick*="Google"]').length === 1 && /Sign up with Google/.test(document.getElementById('signup-form').innerText)));

  // ── 2. Sign up → exam → class → welcome ──
  await p.click('#tab-signup'); await p.fill('#su-name', 'Asha Verma'); await p.fill('#su-username', 'ashav1'); await p.fill('#su-password', 'goodpass123'); await p.fill('#su-confirm', 'goodpass123');
  await p.click('#signup-form .auth-btn'); await p.waitForTimeout(1500);
  check('onboarding: step 1 of 2 is the exam', /Step 1 of 2/.test(await p.textContent('#ob-step-label')) && /Which exam/.test(await p.textContent('#ob-content')));
  await p.click('#ob-content .ob-card >> text=JEE Mains');
  check('onboarding: step 2 of 2 is the class', /Step 2 of 2/.test(await p.textContent('#ob-step-label')) && /Which class/.test(await p.textContent('#ob-content')));
  await p.click('#ob-content .ob-card >> text=Class 12');
  const welcome = (await p.textContent('#ob-content')).replace(/\s+/g, ' ');
  check('welcome: right after the class (no name / school / target steps)', /Welcome, Asha!/.test(welcome) && /JEE Main/.test(welcome) && /Class 12/.test(welcome), welcome);
  check('welcome: one main button "Start your first 10 questions"', await visible(p, '#ob-start-10') && /Start your first 10 questions/.test(await p.textContent('#ob-start-10')));
  check('welcome: name taken from sign-up, exam + class saved', JSON.stringify(await p.evaluate(() => [profile.name, profile.exam, profile.level, !!profile.examSetAt])) === '["Asha Verma","JEE_MAIN","class12",true]');
  await p.waitForTimeout(2200);
  check('no date-of-birth popup after sign-in', await p.evaluate(() => !document.getElementById('jf-dob-sheet') && !document.getElementById('jf-consent-sheet')));
  await p.click('#ob-start-10'); await p.waitForTimeout(3000);
  check('start: main app open, today\'s 10 running', await p.evaluate(() => document.getElementById('main-app').style.display === 'flex' && currentDiff === 'daily' && quizPool.length > 0 && quizPool.length <= 10 && document.getElementById('practice-quiz').style.display === 'block'),
    await p.evaluate(() => [currentDiff, quizPool.length]));
  await p.waitForTimeout(1000);
  check('no tour popup after entering the app', await p.evaluate(() => !document.getElementById('jfx-tour')));
  check('practice hub: tour button moved out', await p.evaluate(() => !/30-second tour/.test(document.getElementById('practice-empty').innerText)));

  // ── 3. Home: one main action ──
  await p.evaluate(() => { stopTimer(); updateStatsFor(true, quizQ); switchTab('home'); }); await p.waitForTimeout(500);
  const t10 = (await p.textContent('#jf-today10')).replace(/\s+/g, ' ');
  check('home: "Today\'s 10" card at the top with progress', /Today's 10/.test(t10) && /1\/\d+/.test(t10) && /Continue today's 10/.test(t10), t10);
  check('home: card is above everything else', await p.evaluate(() => { const h = document.getElementById('tab-home'); const first = [...h.children].find((e) => e.id !== 'home-scroll-top' && e.offsetHeight > 0 && !e.classList.contains('upgrade-nudge')); return first && first.id === 'jf-today10'; }));
  check('home: old "Start Practice Session" button gone', await p.evaluate(() => !document.querySelector('#tab-home .start-btn')));
  check('home: no "complete your details" reminder', await p.evaluate(() => (document.getElementById('jf-details-reminder') || {}).innerHTML === ''));
  await p.evaluate(() => { const st = jfDailyState(); const d = st[jfISTDate()]; d.done = d.ids.slice(); d.correct = 7; LS.set('jf_daily_set', st); renderHome(); });
  const t10b = (await p.textContent('#jf-today10')).replace(/\s+/g, ' ');
  check('home: finished set says done + practise more', /Today's 10 done ✓/.test(t10b) && /7 of \d+ right/.test(t10b) && (await p.getAttribute('#jf-t10-btn', 'data-onclick')) === "switchTab('practice')", t10b);

  // ── 4. Profile: tour, optional setup, cloud backup ──
  await p.evaluate(() => switchTab('profile')); await p.waitForTimeout(600);
  check('profile: tour row', await visible(p, '#jf-tour-row'));
  await p.click('#jf-tour-row'); await p.waitForTimeout(500);
  check('profile: tour opens from Profile', await p.evaluate(() => !!document.getElementById('jfx-tour')));
  await p.evaluate(() => jfCloseTour());
  await p.click('#jf-setup-edit'); await p.waitForTimeout(200);
  check('profile: setup sheet has name prefilled', (await p.inputValue('#jf-setup-name')) === 'Asha Verma');
  await p.selectOption('#jf-setup-target', 'top1000'); await p.selectOption('#jf-setup-hours', '5-6'); await p.fill('#jf-setup-name', 'Asha V');
  await p.evaluate(() => jfRunAction('jfSaveSetup()')); await p.waitForTimeout(300);
  check('profile: setup saved (name, target, hours) and shown', JSON.stringify(await p.evaluate(() => [profile.name, profile.target, profile.studyHours, document.getElementById('prof-detail-target').textContent, JSON.parse(localStorage.getItem('jf_profile_' + window._currentUsername)).target])) === '["Asha V","top1000","5-6","Top 1K AIR","top1000"]');
  const bk = (await p.textContent('#jf-backup-row')).replace(/\s+/g, ' ');
  check('profile: cloud backup off until date of birth, with "Turn on"', /Cloud backup/.test(bk) && /date of birth/.test(bk) && await visible(p, '#jf-backup-on'), bk);
  await p.click('#jf-backup-on'); await p.waitForTimeout(200);
  check('profile: "Turn on" opens the date-of-birth sheet', await p.evaluate(() => !!document.getElementById('jf-dob-sheet')));
  await p.evaluate(() => jfRunAction('_jfDobFinish(false)'));

  // ── 5. Payment asks the date of birth first (only because it is missing), "Later" still continues to details ──
  await p.evaluate(() => { window.__ens = 'pending'; jfEnsureDetails().then((v) => { window.__ens = v; }); }); await p.waitForTimeout(500);
  check('payment: date-of-birth sheet shown before the details form', await p.evaluate(() => !!document.getElementById('jf-dob-sheet') && !document.getElementById('jfd-form')));
  await p.evaluate(() => jfRunAction('_jfDobFinish(false)')); await p.waitForTimeout(500);
  check('payment: "Later" moves on to the student details form', await p.evaluate(() => !document.getElementById('jf-dob-sheet') && !!document.getElementById('jfd-form')));
  check('details form: no "asked on first login" text', await p.evaluate(() => !/first login/.test(document.getElementById('jfd-form').innerText)));
  await p.evaluate(() => document.querySelectorAll('.modal-overlay,[role=dialog]').forEach((o) => o.remove()));

  // ── 6. Free limit reached: review today's mistakes or notes (website) ──
  blocked = true;
  check('no limit wall before the limit', await p.evaluate(() => !document.getElementById('limit-wall')));
  await p.evaluate(() => {
    LS.set('jf_mistake_book', []);
    const qs = Q.filter((q) => q.s === 'physics' && Array.isArray(q.o) && !q.pyq).slice(0, 3);
    qs.forEach((q) => recordMistake(q, 0));
    const old = Q.filter((q) => q.s === 'chemistry' && Array.isArray(q.o)).slice(0, 2);   // older mistakes are not "today"
    const book = getMistakeBook(); old.forEach((q) => book.push({ id: q.id, subject: q.s, chapter: q.ch, difficulty: 'medium', wrongCount: 1, lastWrong: 'Mon Jan 01 2024' })); LS.set('jf_mistake_book', book);
    _jfUsageBlocked = { date: _jfIstDate(), limit: 'questions' };
    currentDiff = 'medium'; quizPool = Q.filter((q) => q.s === 'chemistry').slice(0, 5); qIdx = 0; quizQ = quizPool[0]; renderQuiz();
  }); await p.waitForTimeout(400);
  const wall = (await p.evaluate(() => (document.getElementById('limit-wall') || {}).innerText || '')).replace(/\s+/g, ' ');
  check('limit: wall shown when the free limit is reached', !!wall, wall);
  check('limit: first offer is "Review today\'s mistakes (3)"', /Review today's mistakes \(3\)/.test(wall) && await p.evaluate(() => document.querySelector('#limit-wall button').id === 'lw-review'), wall);
  check('limit: notes offer + done for today', /Read notes/.test(wall) && /Done for today/.test(wall));
  check('limit: no price, no upgrade wall (web keeps one small "See plans" link)', !/₹|View Plans|Upgrade/.test(wall) && await visible(p, '#lw-plans'));
  check('limit: says when new questions come', /unlock at midnight/.test(wall));
  const before = usage.length;
  await p.click('#lw-review'); await p.waitForTimeout(600);
  check('review: starts a set of today\'s 3 mistakes only', await p.evaluate(() => currentDiff === 'review_today' && quizPool.length === 3 && !document.getElementById('limit-wall')), await p.evaluate(() => [currentDiff, quizPool.length]));
  check('review: the server count is still asked (it counts a question once a day)', usage.length > before && usage.every((u) => u.questionId != null));
  await p.evaluate(() => { stopTimer(); nextQuestion(); }); await p.waitForTimeout(400);
  check('review: next question works past the limit (no wall)', await p.evaluate(() => qIdx === 1 && !document.getElementById('limit-wall')));
  await p.evaluate(() => { stopTimer(); nextQuestion(); }); await p.waitForTimeout(300);
  await p.evaluate(() => { stopTimer(); nextQuestion(); }); await p.waitForTimeout(400);
  check('review: ends with a summary, not a new pool', await p.evaluate(() => !!document.getElementById('jfx-review-done') && currentDiff === null));
  await p.evaluate(() => document.querySelectorAll('.modal-overlay').forEach((o) => o.remove()));
  await p.evaluate(() => { currentDiff = 'medium'; quizPool = Q.filter((q) => q.s === 'chemistry').slice(0, 5); qIdx = 0; quizQ = quizPool[0]; renderQuiz(); }); await p.waitForTimeout(300);
  check('limit: normal practice still stops at the limit', await p.evaluate(() => !!document.getElementById('limit-wall')));
  await p.click('#lw-notes'); await p.waitForTimeout(600);
  check('limit: "Read notes" opens the Notes tab', await p.evaluate(() => document.getElementById('tab-notes').classList.contains('active') && !document.getElementById('limit-wall')));
  await p.evaluate(() => { LS.set('jf_mistake_book', []); showPracticeLimitWall(); }); await p.waitForTimeout(200);
  const wall0 = (await p.evaluate(() => document.getElementById('limit-wall').innerText)).replace(/\s+/g, ' ');
  check('limit: no mistakes today → praise + notes, no review button', /No mistakes today/.test(wall0) && await p.evaluate(() => !document.getElementById('lw-review')), wall0);
  await p.evaluate(() => { document.getElementById('limit-wall').remove(); _jfUsageBlocked = { date: _jfIstDate(), limit: 'pyq' }; showPracticeLimitWall(); });
  check('limit: PYQ limit has its own wording', /free previous-year questions/.test(await p.evaluate(() => document.getElementById('limit-wall').innerText)));

  // ── 7. Play app (store mode): same wall, nothing about buying ──
  consent = { dobSet: true, minor: false, consent: 'none', allowed: true };
  const a = await page('https://jeeforge.test/?src=twa');
  check('app: Google button on the sign-in screen', await visible(a, '#auth-google-main'));
  await a.click('#auth-more-btn'); await a.click('#tab-signup'); await a.fill('#su-name', 'Ravi'); await a.fill('#su-username', 'ravi1'); await a.fill('#su-password', 'goodpass123'); await a.fill('#su-confirm', 'goodpass123');
  await a.click('#signup-form .auth-btn'); await a.waitForTimeout(1500);
  await a.evaluate(() => { profile.exam = 'NEET'; selectLevel('dropper'); }); await a.waitForTimeout(300);
  check('app: welcome screen for NEET', /NEET UG/.test(await a.textContent('#ob-content')));
  await a.click('#ob-look-around'); await a.waitForTimeout(1500);
  check('app: "Look around first" opens Home with today\'s 10', await a.evaluate(() => document.getElementById('main-app').style.display === 'flex' && /Start today's 10/.test(document.getElementById('jf-today10').innerText) && /NEET/.test(document.getElementById('jf-today10').innerText)));
  await a.evaluate(() => { const q = Q.find((x) => x.s === 'biology' && Array.isArray(x.o)) || Q.find((x) => Array.isArray(x.o)); recordMistake(q, 0); _jfUsageBlocked = { date: _jfIstDate(), limit: 'questions' }; showPracticeLimitWall(); }); await a.waitForTimeout(300);
  const aw = await a.evaluate(() => document.getElementById('limit-wall').innerText);
  check('app: wall offers review, nothing about buying', /Review today's mistakes \(1\)/.test(aw) && !BAD.test(aw) && await a.evaluate(() => !document.getElementById('lw-plans')), aw.replace(/\s+/g, ' '));
  await a.evaluate(() => { document.getElementById('limit-wall').remove(); switchTab('profile'); }); await a.waitForTimeout(500);
  const bk2 = (await a.textContent('#jf-backup-row')).replace(/\s+/g, ' ');
  check('app: cloud backup shown as on when allowed', /Cloud backup/.test(bk2) && /On\./.test(bk2), bk2);
  check('app: tour row in Profile', await visible(a, '#jf-tour-row'));

  check('no page errors', errs.length === 0, errs);
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
