/* v8.3 class access: Class 11 sees only Class 11 chapters (questions, chapter tree, notes, flashcards, weak chapters),
   Class 12 only Class 12, Dropper both; a Dropper plan or the other-class add-on opens both; class prices; the class goes
   to the server; Google Play product for the student's class.
   Run: NODE_PATH=$(npm root -g) node tools/e2e_classes.js */
const { chromium } = require('playwright'); const fs = require('fs');
const ROOT = require('path').join(__dirname, '..');
const cfg = JSON.parse(fs.readFileSync(ROOT + '/backend/plans.config.json', 'utf8'));
let fails = 0;
const check = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 300) : '')); if (!cond) fails++; };
(async () => {
  const b = await chromium.launch();
  const posted = []; let serverCls = null;
  const ctx = await b.newContext({ viewport: { width: 412, height: 900 } });
  await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com|razorpay\.com/, (r) => r.abort());
  await ctx.route(/firebasedatabase\.app|firebaseio\.com/, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: 'null' }));
  await ctx.route(/api\.jeeforge\.example/, (r) => {
    const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' };
    const u = new URL(r.request().url());
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    if (u.pathname === '/plans') return r.fulfill({ headers: H, contentType: 'application/json', body: JSON.stringify(cfg) });
    if (u.pathname === '/profile/class') {
      if (r.request().method() === 'POST') { const c = JSON.parse(r.request().postData() || '{}').cls; posted.push(c); serverCls = c; }
      const access = serverCls === 'drop' ? ['11', '12'] : serverCls ? [serverCls] : ['12'];
      return r.fulfill({ headers: H, contentType: 'application/json', body: JSON.stringify({ cls: serverCls, changes: 0, access, planCls: null, otherClassAddon: false }) });
    }
    r.fulfill({ headers: H, contentType: 'application/json', body: '{"allowed":true}' });
  });
  await ctx.route(/^https:\/\/jeeforge\.test\//, (r) => {
    const u = new URL(r.request().url()); const f = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname);
    if (/vendor\/firebase\/firebase-app-compat/.test(f)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(ROOT + '/tools/fbmock.js', 'utf8') });
    if (/vendor\/firebase\//.test(f)) return r.fulfill({ contentType: 'text/javascript', body: '' });
    const fp = ROOT + f; if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' });
    const ct = f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.json') ? 'application/json' : 'application/octet-stream';
    r.fulfill({ body: fs.readFileSync(fp), contentType: ct });
  });
  const errs = [];
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
  await p.goto('https://jeeforge.test/'); await p.waitForTimeout(2000);

  // sign up → JEE Main → Class 11
  await p.click('#auth-more-btn'); await p.click('#tab-signup');
  await p.fill('#su-name', 'Class Eleven'); await p.fill('#su-username', 'class11kid'); await p.fill('#su-password', 'goodpass123'); await p.fill('#su-confirm', 'goodpass123');
  await p.click('#signup-form .auth-btn'); await p.waitForTimeout(1500);
  await p.click('#ob-content .ob-card >> text=JEE Mains');
  await p.click('#ob-content .ob-card >> text=Class 11');
  await p.waitForTimeout(3500);

  const state = () => p.evaluate(() => {
    const cls = (q) => jfQClass(q);
    const all = jfAllQuestions();
    return {
      level: profile.level, access: jfClassAccess(),
      q: Q.length, qAll: all.length, qCls: [...new Set(Q.map(cls))].sort(), allCls: [...new Set(all.map(cls))].sort(),
      sylCls: [...new Set(Object.keys(SYLLABUS).flatMap((s) => SYLLABUS[s].units.flatMap((u) => u.chapters.map((c) => String(c.cls)))))].sort(),
      noteCls: [...new Set(Object.keys(NOTES).flatMap((s) => NOTES[s].map((t) => jfNoteClass(s, t))))].sort(),
      noteN: Object.keys(NOTES).reduce((n, s) => n + NOTES[s].length, 0)
    };
  });
  let st = await state();
  check('onboarding Class 11 → profile.level class11', st.level === 'class11', st.level);
  check('Class 11 sent to the server', posted.includes('11'), posted);
  check('Class 11: only Class 11 questions in the bank', st.qCls.join() === '11' && st.q > 100 && st.qAll > st.q, st);
  check('Class 11: full bank kept (both classes)', st.allCls.join() === '11,12');
  check('Class 11: chapter tree has only Class 11 chapters', st.sylCls.join() === '11', st.sylCls);
  check('Class 11: notes + flashcards only Class 11', st.noteCls.join() === '11' && st.noteN > 0, st);
  await p.evaluate(() => switchTab('practice')); await p.waitForTimeout(400);
  const banner = await p.evaluate(() => (document.querySelector('#tab-practice .jfc-banner') || {}).innerText || '');
  check('Class 11: practice shows "Class 12 chapters are locked" with Unlock', /Class 12 chapters are locked/.test(banner) && /Unlock/.test(banner), banner);
  const weak = await p.evaluate(() => { LS.set('jf_chapter_time', { 'physics|Kinematics': { n: 5, c: 1 }, 'physics|Electrostatics': { n: 5, c: 1 } }); return jfWeakByClassHTML(); });
  check('Class 11: weak chapters show Class 11 only', /Class 11/.test(weak) && /Kinematics/.test(weak) && !/Class 12/.test(weak) && !/Electrostatics/.test(weak));
  const topicHeads = await p.evaluate(async () => { await jfOpenTopicPicker('physics'); const h = document.querySelectorAll('#jfx-topic .jfx-cls-head').length; const t = document.getElementById('jfx-topic').innerText; document.getElementById('jfx-topic').remove(); return { h, electro: /Electrostatics/.test(t), kin: /Kinematics/.test(t) }; });
  check('Class 11: chapter picker lists Class 11 chapters only (no class headings needed)', topicHeads.kin && !topicHeads.electro && topicHeads.h === 0, topicHeads);

  // prices + Play product for Class 11
  const pr = await p.evaluate(() => ({ basic: jfPlanPrices('basic'), pro: jfPlanPrices('pro') }));
  check('Class 11: Class 11 prices on the plan sheet', pr.basic.monthly === cfg.plans.basic.classPrices['11'].monthly && pr.pro.exam_pass === cfg.plans.pro.classPrices['11'].exam_pass, pr);
  const sheet = await p.evaluate(() => { showUpgradeSheet(null); const t = (document.getElementById('upgrade-sheet-root') || document.body).innerText; return t; });
  check('plan sheet says Class 11 and offers the other-class add-on', /Class 11 chapters/.test(sheet) && /Other class add-on/.test(sheet) && /Class 12 chapters too/.test(sheet));
  await p.evaluate(() => { try { closeUpgradeSheet(); } catch (e) {} });

  // Dropper plan → both classes; grouped chapter list
  await p.evaluate(() => { _jfPlan = { plan: 'basic', cls: 'drop', term: 'monthly', planActivatedAt: Date.now() - 1000, planExpiresAt: Date.now() + 9e8 }; jfApplyClassAccess(true); });
  st = await state();
  check('Dropper plan: both classes open', st.access.join() === '11,12' && st.qCls.join() === '11,12' && st.sylCls.join() === '11,12', st);
  const heads = await p.evaluate(async () => { await jfOpenTopicPicker('physics'); const h = [...document.querySelectorAll('#jfx-topic .jfx-cls-head')].map((x) => x.textContent); document.getElementById('jfx-topic').remove(); return h; });
  check('both classes: chapter picker has "Class 11" then "Class 12" headings', heads.join('|') === 'Class 11|Class 12', heads);
  const weak2 = await p.evaluate(() => jfWeakByClassHTML());
  check('both classes: weak chapters in two groups', /Class 11/.test(weak2) && /Class 12/.test(weak2) && /Electrostatics/.test(weak2));

  // Class 11 plan + other-class add-on → both; add-on expired → Class 11 again
  await p.evaluate(() => { _jfPlan = { plan: 'basic', cls: '11', term: 'monthly', planActivatedAt: Date.now() - 1000, planExpiresAt: Date.now() + 9e8 }; _jfAddons = { otherclass: { expiresAt: Date.now() + 9e8 } }; jfApplyClassAccess(true); });
  check('Class 11 plan + other-class add-on: both classes', (await state()).access.join() === '11,12');
  await p.evaluate(() => { _jfAddons = {}; jfApplyClassAccess(true); });
  check('add-on gone: Class 11 only again', (await state()).qCls.join() === '11');

  // change class to 12 from Profile
  await p.evaluate(() => { _jfPlan = { plan: 'free', planExpiresAt: 0 }; });
  await p.evaluate(() => jfOpenClassSheet());
  check('Profile → class sheet lists 11 / 12 / Dropper', await p.evaluate(() => document.querySelectorAll('#jf-class-sheet .jfc-opt').length === 3));
  await p.evaluate(() => jfChangeClass('12')); await p.waitForTimeout(800);
  st = await state();
  check('changed to Class 12: server told, only Class 12 open', posted.includes('12') && st.level === 'class12' && st.qCls.join() === '12' && st.sylCls.join() === '12', { posted, st });
  const pr12 = await p.evaluate(() => jfPlanPrices('basic'));
  check('Class 12: Class 12 prices', pr12.monthly === cfg.plans.basic.prices.monthly);

  // questions added later (PYQ packs) are filtered too
  const added = await p.evaluate(() => { const n0 = Q.length, a0 = jfAllQuestions().length;
    Q.push({ id: 'zz11', s: 'physics', ch: 'Kinematics', q: 'x', o: ['a', 'b'], a: 0, d: 'easy' }, { id: 'zz12', s: 'physics', ch: 'Electrostatics', q: 'y', o: ['a', 'b'], a: 0, d: 'easy' });
    return { inQ: Q.length - n0, inAll: jfAllQuestions().length - a0, has12: Q.some((q) => q.id === 'zz12'), has11: Q.some((q) => q.id === 'zz11') }; });
  check('questions added later: only open-class ones reach the bank', added.inQ === 1 && added.inAll === 2 && added.has12 && !added.has11, added);

  // Dropper student on Free: both classes
  await p.evaluate(() => { serverStatus = null; }).catch(() => {});
  serverCls = 'drop';
  await p.evaluate(() => jfChangeClass('drop')); await p.waitForTimeout(800);
  st = await state();
  check('Dropper student (Free): both classes, Dropper prices', st.access.join() === '11,12' && (await p.evaluate(() => jfPlanPrices('pro').monthly)) === cfg.plans.pro.classPrices.drop.monthly, st);

  // v8.3 solutions only for subscribers
  const sol = await p.evaluate(async () => {
    _jfPlan = { plan: 'free', planExpiresAt: 0 };
    const q = Q.find((x) => x.sol && !x.pyq);
    jfStartQuizSet([q], 'practice'); await new Promise((r) => setTimeout(r, 400));
    chosen = 0; try { stopTimer(); } catch (e) {} renderQuizResult(); await new Promise((r) => setTimeout(r, 200));
    toggleSolution();
    const free = (document.getElementById('sol-box') || {}).innerText || '';
    toggleSolution();
    _jfPlan = { plan: 'basic', cls: 'drop', term: 'monthly', planActivatedAt: Date.now() - 1, planExpiresAt: Date.now() + 9e8 };
    renderQuizResult(); await new Promise((r) => setTimeout(r, 200));
    showSol = false; toggleSolution();
    const paid = (document.getElementById('sol-box') || {}).innerText || '';
    return { free, paid, solStart: String(q.sol).replace(/<[^>]+>/g, '').slice(0, 12) };
  });
  check('Free: "Subscribe to see the solution" instead of the solution', /Subscribe to see the solution/.test(sol.free) && /See plans/.test(sol.free), sol.free.slice(0, 120));
  check('Plus/Pro: the solution is shown', !/Subscribe to see/.test(sol.paid) && /Solution/.test(sol.paid), sol.paid.slice(0, 120));

  // v8.3 JEE Advanced section: only for students who chose JEE Advanced, on Plus or Pro
  const adv = await p.evaluate(() => {
    const out = {};
    profile.exam = 'JEE_MAIN'; _jfPlan = { plan: 'pro', cls: 'drop', term: 'monthly', planActivatedAt: Date.now() - 1, planExpiresAt: Date.now() + 9e8 };
    out.mainPro = jfAdvUnlocked(); out.mainMix = jfPyqMix('JEE_MAIN').JEE_ADV;
    profile.exam = 'JEE_ADV'; _jfPlan = { plan: 'free', planExpiresAt: 0 }; out.advFree = jfAdvUnlocked();
    _jfPlan = { plan: 'basic', cls: 'drop', term: 'monthly', planActivatedAt: Date.now() - 1, planExpiresAt: Date.now() + 9e8 }; out.advPlus = jfAdvUnlocked();
    profile.exam = 'JEE_MAIN';
    return out;
  });
  check('Advanced: JEE Main student never gets the Advanced section, even on Pro', adv.mainPro === false && adv.mainMix === false, adv);
  check('Advanced: JEE Advanced student — locked on Free, open on Plus', adv.advFree === false && adv.advPlus === true, adv);

  // v8.3 Lakshya replaces the AI Doubt Solver
  const lk = await p.evaluate(async () => {
    try { LS.set('jf_lakshya_chat', []); } catch (e) {}
    openDoubtSolver(); await new Promise((r) => setTimeout(r, 200));
    const scr = document.getElementById('doubt-screen');
    const r = { open: scr.classList.contains('active'), title: scr.querySelector('.lk-title b').textContent, welcome: !!document.getElementById('lk-welcome'),
      chips: document.querySelectorAll('#lk-welcome .lk-chip').length, oldName: /AI Doubt Solver/.test(document.body.innerText) };
    _appendDoubtMsg('Hello', 'user'); _appendDoubtMsg('**Hi!** I am Lakshya.', 'ai');
    r.saved = (LS.get('jf_lakshya_chat', []) || []).length; r.welcomeGone = !document.getElementById('lk-welcome');
    jfLakshyaNew(); r.cleared = (LS.get('jf_lakshya_chat', []) || []).length === 0 && !!document.getElementById('lk-welcome');
    closeDoubtSolver(); return r;
  });
  check('Lakshya: chat opens with name, welcome and starter questions; no "AI Doubt Solver" left', lk.open && lk.title === 'Lakshya' && lk.welcome && lk.chips === 4 && !lk.oldName, lk);
  check('Lakshya: messages saved on the phone; New chat clears them', lk.saved === 2 && lk.welcomeGone && lk.cleared, lk);

  // v8.3 PYQ section: JEE Main-style JEEForge questions, clearly labelled as not previous-year questions
  const ps = await p.evaluate(() => { const h = jfPyqStyleCardHTML('JEE'); const n = jfPyqStylePool('JEE').length; jfStartPyqStyle();
    return { h, n, mode: currentDiff, pool: quizPool.length, allJf: quizPool.every((q) => q.src === 'jf' && !q.pyq) }; });
  check('PYQ section: JEE Main-style practice card says "not previous-year questions"', /JEE Main-style practice/.test(ps.h) && /not previous-year questions/.test(ps.h) && ps.n > 50, ps.h.slice(0, 200));
  check('PYQ section: JEE Main-style practice starts 20 JEEForge questions', ps.mode === 'pyqstyle' && ps.pool === 20 && ps.allJf, ps);

  // v8.3 chapter notes: document pop-up, only the student's classes, old formula lists hidden
  const nt = await p.evaluate(async () => {
    _jfPlan = { plan: 'free', planExpiresAt: 0 }; _jfAddons = {}; await jfChangeClass('11'); switchTab('notes'); renderNotes(); await new Promise((r) => setTimeout(r, 1500));
    const box = document.getElementById('jfd-notes-box'); const t = box ? box.innerText : '';
    const oldVisible = Array.from(document.getElementById('notes-content').children).some((el) => el !== box && el.offsetParent !== null);
    await jfOpenDocNote('p-kinematics'); await new Promise((r) => setTimeout(r, 300));
    const doc = (document.getElementById('jfd-pop') || {}).innerText || ''; const pop = document.getElementById('jfd-pop'); if (pop) pop.remove();
    return { kin: /Kinematics/.test(t), electro: /Electrostatics/.test(t), oldVisible, eq: /Equations of motion/.test(doc), doc: doc.slice(0, 120), stars: /\*\*|##/.test(doc) };
  });
  check('notes: Class 11 student sees Class 11 chapter notes only; old formula lists hidden', nt.kin && !nt.electro && !nt.oldVisible, nt);
  check('notes: chapter opens as a document with derivations, no raw markdown', nt.eq && /CLASS 11/i.test(nt.doc) && !nt.stars, nt.doc);

  check('no page errors', errs.length === 0, errs);
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
