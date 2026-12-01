/* v7.7 plan features test (v7.9 pricing): chapter accuracy (free), weak-chapter drills (Plus), concept notes (Pro), college list (Pro since v8.3; the Parent add-on was removed).
   Run: NODE_PATH=$(npm root -g) node tools/e2e_features.js */
const { chromium } = require('playwright'); const fs = require('fs');
const ROOT = require('path').join(__dirname, '..');
const BAD = /₹|\bupgrade\b|see plans|view plans|\bbuy\b|\brenew\b|subscribe|\btrial\b|\bpay\b|payment|price|pricing|razorpay|checkout/i;
let fails = 0;
const check = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 600) : '')); if (!cond) fails++; };
(async () => {
  const b = await chromium.launch();
  let plan = 'null', solCache = 'null', solCalls = 0;
  async function mkctx(ua) {
    const ctx = await b.newContext({ viewport: { width: 412, height: 900 }, userAgent: ua });
    await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com|razorpay\.com/, r => r.abort());
    await ctx.route(/firebasedatabase\.app/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' },
      body: /\/plan\.json/.test(r.request().url()) ? plan : /\/pyqSolutions\//.test(r.request().url()) ? solCache : 'null' }));
    await ctx.route(/api\.jeeforge\.example/, r => { const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' };
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
      if (new URL(r.request().url()).pathname === '/ai/pyq-solution') { solCalls++; return r.fulfill({ headers: H, contentType: 'application/json', body: JSON.stringify({ sol: 'Step 1: energy is conserved.\nStep 2: so v = $\\sqrt{2gh}$.', cached: false, remaining: 2 }) }); }
      if (new URL(r.request().url()).pathname === '/plans') return r.fulfill({ headers: H, contentType: 'application/json', body: fs.readFileSync(ROOT + '/backend/plans.config.json') });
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
  async function signedIn(ctx, url, name) {
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.dismiss());
    await p.goto(url); await p.waitForTimeout(2000);
    await p.click('#auth-more-btn'); await p.click('#tab-signup'); await p.fill('#su-name', name); await p.fill('#su-username', name.toLowerCase() + 'x1'); await p.fill('#su-password', 'goodpass123'); await p.fill('#su-confirm', 'goodpass123');
    await p.click('#signup-form .auth-btn'); await p.waitForTimeout(1500);
    await p.evaluate(() => { profile.exam = 'JEE_MAIN'; profile.level = 'dropper'; profile.name = 'Test'; finishOnboarding(); });
    await p.waitForTimeout(9000);
    await p.evaluate(() => document.querySelectorAll('.modal-overlay,[role=dialog]').forEach(o => o.remove()));
    return p;
  }
  const future = Date.now() + 30 * 86400000;


  const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36';
  async function asPlan(p, store) {
    plan = p ? JSON.stringify({ plan: p, planExpiresAt: future }) : 'null';
    const ctx = await mkctx(UA);
    const pg = await signedIn(ctx, 'https://jeeforge.test/' + (store ? '?src=twa' : ''), 'F' + (p || 'free'));
    await pg.evaluate(() => { try { jfCloseTour(); } catch (e) {} document.querySelectorAll('.modal-overlay').forEach(o => o.remove()); document.querySelectorAll('.screen.active').forEach((x) => x.classList.remove('active')); showMainApp(); });
    // answers: Kinematics 1/4 (weak), Optics 4/4 (strong), Thermodynamics 1/3 (weak)
    await pg.evaluate(() => { const a = (s, ch, ok) => updateStatsFor(ok, { d: 'medium', s, ch, c: ch, id: Math.random() });
      [0,0,0,1].forEach((x) => a('physics', 'Kinematics', !!x)); [1,1,1,1].forEach((x) => a('physics', 'Optics', !!x)); [1,0,0].forEach((x) => a('physics', 'Thermodynamics', !!x)); });
    await pg.evaluate(() => { const ct = LS.get('jf_chapter_time', {}); if (!Object.keys(ct).length) { ct['physics|Kinematics'] = { n: 4, c: 1, ms: 40000 }; ct['physics|Optics'] = { n: 4, c: 4, ms: 30000 }; ct['physics|Thermodynamics'] = { n: 3, c: 1, ms: 20000 }; LS.set('jf_chapter_time', ct); } });
    return pg;
  }
  const txt = (pg, id) => pg.evaluate((i) => (document.getElementById(i) || {}).innerText || '', id);

  // Free
  let pg = await asPlan(null, false);
  await pg.evaluate(() => { switchTab('progress'); renderProgress(); }); await pg.waitForTimeout(600);
  check('free: chapter accuracy is free (v7.9)', /Chapter accuracy/.test(await txt(pg, 'jf-chapter-acc')) && /weakest first/.test(await txt(pg, 'jf-chapter-acc')) && !/🔒/.test(await txt(pg, 'jf-chapter-acc')), await txt(pg, 'jf-chapter-acc'));
  await pg.evaluate(() => { switchTab('notes'); renderNotes(); }); await pg.waitForTimeout(600);
  check('free: concept notes locked (Pro)', /Concept notes/.test(await txt(pg, 'jf-concepts-card')) && /Pro/.test(await txt(pg, 'jf-concepts-card')), await txt(pg, 'jf-concepts-card'));
  check('practice tab has the Weak-chapter drill tile', await pg.evaluate(() => { switchTab('practice'); return !!document.querySelector('[data-onclick="jfWeakDrill()"]'); }));
  await pg.evaluate(() => jfRunAction('jfWeakDrill()')); await pg.waitForTimeout(800);
  check('free: weak drill shows the plan sheet, does not start', await pg.evaluate(() => getComputedStyle(document.getElementById('upgrade-sheet-overlay')).display !== 'none' && !(typeof quizPool !== 'undefined' && quizPool.length && quizPool.length <= 20)));

  // Basic
  pg = await asPlan('basic', false);
  await pg.evaluate(() => { switchTab('progress'); renderProgress(); }); await pg.waitForTimeout(600);
  const acc = await txt(pg, 'jf-chapter-acc');
  check('basic: chapter accuracy shows weakest first', /Chapter accuracy/.test(acc) && acc.indexOf('Kinematics') < acc.indexOf('Optics') && /25%/.test(acc) && /100%/.test(acc), acc.replace(/\n/g, ' '));

  // Pro (store build: no prices)
  pg = await asPlan('pro', true);
  await pg.evaluate(() => jfRunAction('jfWeakDrill()')); await pg.waitForTimeout(1200);
  const pool = await pg.evaluate(() => ({ n: quizPool.length, chs: [...new Set(quizPool.map((q) => q.ch))] }));
  check('pro: weak drill uses only the weakest chapters', pool.n > 0 && pool.n <= 20 && pool.chs.every((c) => c === 'Kinematics' || c === 'Thermodynamics'), pool);
  await pg.evaluate(() => { document.querySelectorAll('.screen.active').forEach((x) => x.classList.remove('active')); showMainApp(); switchTab('notes'); renderNotes(); }); await pg.waitForTimeout(600);
  await pg.evaluate(() => jfRunAction("jfOpenConcepts('physics')")); await pg.waitForTimeout(1200);
  const cn = await txt(pg, 'jf-concepts');
  check('pro: concept notes open for every physics chapter', (cn.match(/\n/g) || []).length > 15 && /Kinematics/.test(cn) && /Experimental Skills/.test(cn), cn.slice(0, 200));
  const colPro = await pg.evaluate(() => _rePredictCollege(3000, false).join(' | '));
  check('pro: college list included (v8.3)', /NIT/.test(colPro) && !/🔒 College list/.test(colPro), colPro);
  check('pro (store): no price text in features', !BAD.test(cn + colPro + await txt(pg, 'jf-chapter-acc')));

  // Max
  pg = await asPlan('max', false);
  const jm = await pg.evaluate(() => [500, 3000, 30000, 200000].map((r) => _rePredictCollege(r, false).join(' | ')));
  check('max: JEE Main list names NITs/IIITs and never offers an IIT', jm.every((x) => !/IIT (Bombay|Delhi|Madras)|Older IITs|Newer IITs/.test(x)) && /NIT/.test(jm[0]) && /JEE Advanced/.test(jm[1]), jm);
  const adv = await pg.evaluate(() => _rePredictCollegeManual(80, false, true).join(' | '));
  check('max: JEE Advanced list names IITs', /IIT Bombay/.test(adv), adv);
  const neet = await pg.evaluate(() => _rePredictCollege(10000, true).join(' | '));
  check('max: NEET list mentions MBBS + official source', /MBBS/.test(neet) && /mcc\.nic\.in/.test(neet), neet);

  // PYQ step-by-step solution button
  pg = await asPlan('pro', true);
  const setup = () => pg.evaluate(() => {
    const q = jfNormPyq({ id: 101, qno: 5, type: 'mcq', a: 3, img: 1, q: '', fig: [] }, { label: 'JEE Main 2024 · 27 Jan · Shift 1', exam: 'JEE_MAIN', year: 2024, short: '27 Jan · Shift 1' }, 'JEE_MAIN_2024_Jan27_S1');
    quizQ = q; document.querySelectorAll('#sol-box,#sol-btn').forEach((x) => x.remove()); const sb = document.createElement('button'); sb.id = 'sol-btn'; document.body.appendChild(sb);
    const box = document.createElement('div'); box.id = 'sol-box'; box.innerHTML = '<p>' + jfT(q, q.sol) + '</p>'; document.body.appendChild(box);
    toggleSolution(); return !!document.getElementById('jf-pyqsol-btn');
  });
  check('pyq: placeholder becomes a "Show step-by-step solution" button', await setup());
  await pg.evaluate(() => jfRunAction('jfPyqSolution()')); await pg.waitForTimeout(1200);
  let st = await pg.evaluate(() => document.getElementById('sol-box').innerText);
  check('pyq: new solution shown with official key + checked note', /Step 1/.test(st) && /official key/.test(st) && /checked against the official answer/.test(st) && solCalls === 1, st.replace(/\n/g, ' '));
  solCache = JSON.stringify({ sol: 'Cached: Step A then Step B.', ans: 3 });
  await setup(); await pg.evaluate(() => jfRunAction('jfPyqSolution()')); await pg.waitForTimeout(1200);
  st = await pg.evaluate(() => document.getElementById('sol-box').innerText);
  check('pyq: saved solution read from the database, no AI call', /Cached: Step A/.test(st) && solCalls === 1, { st, solCalls });
  check('pyq (store): no price text', !BAD.test(st));
  check('no page errors', errs.length === 0, errs);
  console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
  await b.close(); process.exit(fails ? 1 : 0);
})();
