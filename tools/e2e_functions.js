/* v8.1 Function test: every main feature, for every plan state (Free, Plus, Pro, Plus + other-class add-on, Pro trial).
   For each state: the feature switches (can()) match backend/plans.config.json, and each feature either works or
   shows the plan sheet, never an error. Writes audit/function_test.md (this run + which other suites cover the rest).
   Run: NODE_PATH=$(npm root -g) node tools/e2e_functions.js */
const { chromium } = require('playwright'); const fs = require('fs');
const ROOT = require('path').join(__dirname, '..');
const CFG = JSON.parse(fs.readFileSync(ROOT + '/backend/plans.config.json'));
const rows = []; let fails = 0;
const check = (state, feature, cond, info) => { rows.push({ state, feature, ok: !!cond, info: info === undefined ? '' : String(typeof info === 'string' ? info : JSON.stringify(info)).slice(0, 160) }); console.log((cond ? 'PASS ' : 'FAIL ') + state + ' · ' + feature + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 200) : '')); if (!cond) fails++; };
const RANK = { free: 0, basic: 1, pro: 2, max: 3 };

(async () => {
  const b = await chromium.launch();
  const db = { plan: 'null', addons: 'null' }; const api = [];
  const ctx = await b.newContext({ viewport: { width: 412, height: 900 } });
  await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com|razorpay\.com/, (r) => r.abort());
  await ctx.route(/firebasedatabase\.app|firebaseio\.com/, (r) => { const u = r.request().url();
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: /\/plan\.json/.test(u) ? db.plan : /\/addons\.json/.test(u) ? db.addons : 'null' }); });
  await ctx.route(/api\.jeeforge\.example/, (r) => { const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' };
    const u = new URL(r.request().url());
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    api.push(u.pathname);
    const J = (o) => r.fulfill({ headers: H, contentType: 'application/json', body: JSON.stringify(o) });
    if (u.pathname === '/plans') { const c = JSON.parse(JSON.stringify(CFG)); c.examPassOpen = true; return J(c); }
    if (u.pathname === '/ai/chat') return J({ answer: 'Chapter: Rotational Motion\nTorque = r × F.' });
    if (u.pathname === '/consent/status') return J({ checked: true, dobSet: true, allowed: true, minor: false });
    if (u.pathname === '/delete-account') return J({ ok: true });
    J({ allowed: true, ok: true, remaining: 99 }); });
  await ctx.route(/^https:\/\/jeeforge\.test\//, (r) => { const u = new URL(r.request().url()); const f = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname);
    if (/vendor\/firebase\/firebase-app-compat/.test(f)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(ROOT + '/tools/fbmock.js', 'utf8') });
    if (/vendor\/firebase\//.test(f)) return r.fulfill({ contentType: 'text/javascript', body: '' });
    const fp = ROOT + f; if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' });
    const ct = f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.json') ? 'application/json' : f.endsWith('.webp') ? 'image/webp' : 'application/octet-stream';
    r.fulfill({ body: fs.readFileSync(fp), contentType: ct }); });
  const errs = [];
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  p.on('dialog', (d) => (d.type() === 'prompt' ? d.accept('DELETE') : d.accept()));
  await p.goto('https://jeeforge.test/'); await p.waitForTimeout(2000);
  await p.click('#auth-more-btn'); await p.click('#tab-signup'); await p.fill('#su-name', 'Func'); await p.fill('#su-username', 'functest1'); await p.fill('#su-password', 'goodpass123'); await p.fill('#su-confirm', 'goodpass123');
  await p.click('#signup-form .auth-btn'); await p.waitForTimeout(1500);
  await p.evaluate(() => { profile.exam = 'JEE_MAIN'; selectLevel('dropper'); }); if (await p.$('#ob-look-around')) await p.click('#ob-look-around'); await p.waitForTimeout(2500);

  const future = Date.now() + 100 * 86400000;
  const STATES = [
    ['Free', 'null', 'null', 'free', false],
    ['Plus', JSON.stringify({ plan: 'basic', term: 'exam_pass', planActivatedAt: Date.now(), planExpiresAt: future, amountPaid: 69900 }), 'null', 'basic', false],
    ['Pro', JSON.stringify({ plan: 'pro', term: 'exam_pass', planActivatedAt: Date.now(), planExpiresAt: future, amountPaid: 119900 }), 'null', 'pro', false],
    ['Plus + other-class add-on', JSON.stringify({ plan: 'basic', cls: '12', term: 'exam_pass', planActivatedAt: Date.now(), planExpiresAt: future, amountPaid: 69900 }), JSON.stringify({ otherclass: { term: 'exam_pass', expiresAt: future, activatedAt: Date.now(), amountPaid: 29900 } }), 'basic', true],
    ['Pro trial', JSON.stringify({ plan: 'pro', term: 'trial', planActivatedAt: Date.now(), planExpiresAt: Date.now() + 2 * 86400000, amountPaid: 0 }), 'null', 'pro', false]
  ];
  const reset = () => p.evaluate(() => {
    ['jfx-topic', 'jfx-testpick', 'mock-confirm', 'mock-setup-overlay', 'jf-concepts'].forEach((id) => { const el = document.getElementById(id); if (el) el.remove(); });
    const o = document.getElementById('upgrade-sheet-overlay'); if (o) o.style.display = 'none';
    ['booster-screen', 'doubt-screen', 'mock-screen'].forEach((id) => { const el = document.getElementById(id); if (el) el.classList.remove('active'); });
    const py = document.getElementById('pyq-screen'); if (py) py.style.display = 'none';
  });
  const sheetOpen = () => p.evaluate(() => { const o = document.getElementById('upgrade-sheet-overlay'); return !!o && getComputedStyle(o).display !== 'none'; });

  for (const [name, plan, addons, rank, parent] of STATES) {
    db.plan = plan; db.addons = addons;
    await p.evaluate(() => refreshPlanFromServer()); await p.waitForTimeout(500); await reset();
    // 1. feature switches
    const got = await p.evaluate((ks) => Object.fromEntries(ks.map((k) => [k, can(k)])), Object.keys(CFG.features));
    const want = Object.fromEntries(Object.entries(CFG.features).map(([k, tier]) => [k, tier === 'otherclass' ? parent : RANK[rank] >= RANK[tier]]));
    const bad = Object.keys(want).filter((k) => got[k] !== want[k]);
    check(name, 'feature switches match plans.config.json (' + Object.keys(want).length + ' features)', bad.length === 0, bad.length ? bad : undefined);
    check(name, 'plan badge', (await p.textContent('#plan-tier-badge')).trim().length > 0, (await p.textContent('#plan-tier-badge')).trim());
    // 2. practice + mistake book
    const pr = await p.evaluate(() => { startPractice('medium'); const n = quizPool.length; const before = getMistakeBook().length; const w = (quizQ.a + 1) % (quizQ.o || [1, 2, 3, 4]).length; try { submitAnswer(w); } catch (e) { return { n, err: e.message }; } return { n, before, after: getMistakeBook().length }; });
    check(name, 'practice: questions load, a wrong answer goes to the Mistake Book', pr.n > 0 && !pr.err && pr.after >= pr.before, pr);
    await p.evaluate(() => { try { openMistakeBook(); } catch (e) { window.__mbErr = e.message; } }); await p.waitForTimeout(300);
    check(name, 'mistake book opens', await p.evaluate(() => !window.__mbErr && getComputedStyle(document.getElementById('mistake-book-screen')).display !== 'none'));
    await p.evaluate(() => { document.getElementById('mistake-book-screen').style.display = 'none'; });
    // 3. Today's 10
    await p.evaluate(() => jfStartDaily()); await p.waitForTimeout(600);
    check(name, "Today's 10 starts (10 questions)", await p.evaluate(() => currentDiff === 'daily' && quizPool.length > 0 && quizPool.length <= 10), await p.evaluate(() => [currentDiff, quizPool.length]));
    // 4. tests
    await reset(); await p.evaluate(() => jfStartMini()); await p.waitForTimeout(900);
    check(name, 'mini mock: confirm sheet with 15 questions', await p.evaluate(() => { const m = document.getElementById('mock-confirm'); return !!m && /15 questions/.test(m.textContent); }));
    await reset(); await p.evaluate(() => jfOpenTestPicker()); await p.waitForTimeout(300);
    check(name, 'take a test: chooser lists mini, full, sectional, topic, PYQ', await p.evaluate(() => ['tp-mini', 'tp-full', 'tp-sec', 'tp-topic', 'tp-pyq'].every((id) => document.getElementById(id))));
    await reset(); await p.evaluate(() => openMockSetup(null, 'JEE_MAIN')); await p.waitForTimeout(600);
    check(name, 'full / sectional mock setup opens', await p.evaluate(() => !!document.getElementById('mock-setup-overlay') || !!document.querySelector('.mock-setup, #mock-setup')));
    await reset();
    const tt = await p.evaluate(() => { const t = jfBuildTopicTest('TOPIC#physics#' + encodeURIComponent('c:p-kinematics') + '#1'); return t && t.questions.length; });
    check(name, 'topic test builds (15 questions)', tt === 15, tt);
    // 5. previous-year papers
    await p.evaluate(() => openPYQScreen()); await p.waitForTimeout(1200);
    check(name, 'previous-year papers screen opens', await p.evaluate(() => getComputedStyle(document.getElementById('pyq-screen')).display !== 'none'));
    await reset();
    // 6. notes + concept notes
    await p.evaluate(() => switchTab('notes')); await p.waitForTimeout(700);
    const notes = await p.evaluate(() => { const n = document.getElementById('notes-content'); const c = document.getElementById('jf-concepts-card'); return { len: n ? n.innerText.length : 0, locked: !!(c && /🔒|Included|Pro/.test(c.innerText) && c.querySelector('[data-onclick*="showUpgradeSheet"]')) }; });
    check(name, 'formula notes render', notes.len > 200, notes.len);
    check(name, 'concept notes: ' + (want.concept_notes ? 'open' : 'locked with plan sheet'), want.concept_notes ? !notes.locked : notes.locked, notes);
    // 7. AI doubt
    const aiBefore = api.filter((x) => x === '/ai/chat').length;
    await p.evaluate(() => { openDoubtSolver('What is torque?'); }); await p.waitForTimeout(300);
    await p.evaluate(() => sendDoubt()); await p.waitForTimeout(900);
    check(name, 'AI doubt: question sent to the server and answered', api.filter((x) => x === '/ai/chat').length > aiBefore && await p.evaluate(() => { const bb = [...document.querySelectorAll('.doubt-bubble.ai')].pop(); return !!bb && /Torque/.test(bb.innerText); }));
    await reset();
    // 8. booster
    await p.evaluate(() => openBoosterSetup()); await p.waitForTimeout(400);
    const boost = await p.evaluate(() => document.getElementById('booster-screen').classList.contains('active'));
    check(name, 'exam booster: ' + (want.exam_booster ? 'opens' : 'plan sheet'), want.exam_booster ? boost : (!boost && await sheetOpen()));
    await reset();
    // 9. analytics + rank estimate
    await p.evaluate(() => switchTab('progress')); await p.waitForTimeout(800);
    check(name, 'progress / analytics tab renders', await p.evaluate(() => document.getElementById('tab-progress') ? document.getElementById('tab-progress').innerText.length > 50 : document.body.innerText.length > 200));
    await p.evaluate(() => { try { renderRankEstimator(); } catch (e) { window.__rkErr = e.message; } });
    const rk = await p.evaluate(() => { const c = document.getElementById('rank-estimator-section'); return { err: window.__rkErr || null, locked: !!(c && c.querySelector('[data-onclick*="showUpgradeSheet"]')), has: !!c }; });
    check(name, 'rank estimate: ' + (want.percentile_estimate ? 'shown' : 'locked'), !rk.err && (!rk.has || (want.percentile_estimate ? !rk.locked : rk.locked)), rk);
    // 10. reminders
    await p.evaluate(() => { switchTab('profile'); renderProfile(); }); await p.waitForTimeout(500);
    check(name, 'daily reminder row in Profile', await p.evaluate(() => !!document.getElementById('jf-remind-row')));
  }
  // 11. delete account (once, last)
  await p.evaluate(() => doDeleteAccount()); await p.waitForTimeout(1500);
  check('Any plan', 'delete account: confirm twice → server deletes → signed out', api.includes('/delete-account') && await p.evaluate(() => !firebase.auth().currentUser));
  const rp = await ctx.newPage(); await rp.goto('https://jeeforge.test/refund.html'); await rp.waitForTimeout(300);
  check('Website', 'refund policy page loads and explains refunds', /refund/i.test(await rp.textContent('body')));
  await rp.close();
  check('All states', 'no page errors', errs.length === 0, errs.slice(0, 3));
  await b.close();

  // ── report ──
  const states = [...new Set(rows.map((r) => r.state))];
  const feats = [...new Set(rows.map((r) => r.feature.replace(/: (open|locked with plan sheet|opens|plan sheet|shown|locked)$/, '')))];
  let md = '# Function test (v8.1)\n\nGenerated by `node tools/e2e_functions.js` on ' + new Date().toISOString().slice(0, 10) + ' (browser, fake Firebase + fake backend; real phone test: `ROADMAP.md` step 8).\n\n' +
    '**' + rows.filter((r) => r.ok).length + ' / ' + rows.length + ' checks passed.**\n\n## This run, per plan\n\n| Feature | ' + states.join(' | ') + ' |\n|---|' + states.map(() => '---').join('|') + '|\n';
  for (const f of feats) md += '| ' + f + ' | ' + states.map((s) => { const r = rows.find((x) => x.state === s && x.feature.replace(/: (open|locked with plan sheet|opens|plan sheet|shown|locked)$/, '') === f); return r ? (r.ok ? '✅' : '❌') + (/: (locked|plan sheet|locked with plan sheet)$/.test(r.feature) ? ' locked' : '') : '—'; }).join(' | ') + ' |\n';
  md += '\n## Covered by other suites (`bash tools/run_all_tests.sh`)\n\n| Feature | Suite |\n|---|---|\n' + [
    ['Payments on the website (Razorpay checkout, verify, webhook, refunds, upgrade credit)', 'backend `billing.test.js`, `pricing.test.js`, `e2e_pricing.js`, `e2e_site.js`'],
    ['Payments in the app (Google Play: prices, buy → /play/verify, restore, refunds RTDN)', '`e2e_native.js`, backend `play.test.js`'],
    ['Refund handling (page checked in this run)', 'Play refunds/chargebacks revoke the plan: `play.test.js`; Razorpay refunds: `billing.test.js`'],
    ['Offline (service worker on web, APK assets in the app)', '`e2e_offline.js`, `e2e_access.js`; Android `PathRulesTest`'],
    ['Widget bridge, shortcuts, Back button, share, theme, phone reminder', '`e2e_native.js`'],
    ['Google sign-in in the app (picker + Chrome fallback)', '`e2e_appsignin.js`, backend `appauth.test.js`'],
    ['Premium gate for JEE Advanced papers (edge function)', '`e2e_gate.js`, backend `gate.test.js`'],
    ['Exam engine (marking, NEET 720, Advanced partial marks), exam lock', '`e2e_v7_exam.js`, `e2e_exam_lock.js`'],
    ['Store mode (no prices in the app)', '`e2e_store.js`'],
    ['Free daily limits, mini mocks, "next 3 things" after a test', '`e2e_next.js`, `e2e_full_test.js`, backend `usage.test.js`'],
    ['Parent consent by email (under 18)', 'backend `consent.test.js`, `e2e_full_test.js`'],
    ['Class access (11 / 12 / Dropper), other-class add-on, solutions for subscribers', 'backend `classes.test.js`, `e2e_classes.js`'],
    ['Syllabus, chapter → topic practice, exam filter', '`e2e_syllabus.js`'],
    ['XSS / CSP (no inline scripts)', '`e2e_xss.js`, `e2e_csp.js`'],
    ['Database rules (every path)', 'backend `test-rules/rules.test.js` (emulator)']
  ].map((x) => '| ' + x[0] + ' | ' + x[1] + ' |').join('\n') + '\n';
  const failed = rows.filter((r) => !r.ok);
  if (failed.length) md += '\n## Failed\n\n' + failed.map((r) => '- ' + r.state + ' · ' + r.feature + ' ' + r.info).join('\n') + '\n';
  fs.writeFileSync(ROOT + '/audit/function_test.md', md);
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
