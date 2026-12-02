/* v8.1 syllabus: official chapter (c) + topic (t) on every question, exam filter follows the official syllabus,
   Practice → chapter → topics. Static checks + browser checks.  Run: NODE_PATH=$(npm root -g) node tools/e2e_syllabus.js */
const { chromium } = require('playwright'); const fs = require('fs'); const { execSync } = require('child_process');
const ROOT = require('path').join(__dirname, '..');
let fails = 0;
const check = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 300) : '')); if (!cond) fails++; };
const loadBank = (files) => new Function('window', files.map((f) => fs.readFileSync(f, 'utf8')).join('\n').replace(/^const Q\s*=/m, 'var Q =') + '\n;return Q;')({});

(async () => {
  // ── static ──
  const Q = loadBank(['questions.js', 'questions-jee.js', 'questions-neet.js'].map((f) => ROOT + '/' + f));
  const win = {}; new Function('window', fs.readFileSync(ROOT + '/jf-syllabus.js', 'utf8'))(win); const SYL = win.JF_SYL;
  check('bank: every question has s, ch, c and t', Q.every((q) => q.s && q.ch && q.c && q.t), Q.filter((q) => !(q.s && q.ch && q.c && q.t)).map((q) => q.id).slice(0, 5));
  check('bank: c is an official chapter of the same subject; t is one of its topics (or "Mixed")', Q.every((q) => SYL.chapters[q.c] && SYL.chapters[q.c].s === q.s && (q.t === 'Mixed' || q.t in SYL.chapters[q.c].t)));
  check('bank: ids unique', new Set(Q.map((q) => q.id)).size === Q.length);
  try {
    const old = loadBank(['questions.js', 'questions-jee.js', 'questions-neet.js'].map((f) => { const p = '/tmp/jf_head_' + f; fs.writeFileSync(p, execSync('git show HEAD:' + f, { cwd: ROOT, maxBuffer: 1 << 26 })); return p; }));
    const oldIds = new Set(old.map((q) => q.id));
    check('bank: no question removed or renumbered (all ids of the committed bank still there, same text)', old.every((o) => { const n = Q.find((q) => q.id === o.id); return n && n.q === o.q && n.a === o.a && n.ch === o.ch; }), old.length + ' → ' + Q.length);
    void oldIds;
  } catch (e) { check('bank: compare with committed bank', false, e.message); }
  const jf = Q.filter((q) => q.src === 'jf');
  check('new questions: ≥ 20 per topic that had none, ids 30001+, 4 distinct options, key in range, rv set', jf.length >= 1190 && jf.every((q) => q.id >= 30001 && q.o.length === 4 && new Set(q.o).size === 4 && q.a >= 0 && q.a < 4 && (q.rv === 'calc' || q.rv === 'ai') && q.sol), jf.length);
  const nums = (t) => (String(t).match(/\d+(?:\.\d+)?/g) || []);
  check('new questions (computed): every number in the answer appears in the worked solution', jf.filter((q) => q.rv === 'calc').every((q) => nums(q.o[q.a]).every((n) => q.sol.includes(n))));
  const perTopic = {}; jf.forEach((q) => { perTopic[q.c + '|' + q.t] = (perTopic[q.c + '|' + q.t] || 0) + 1; });
  check('new questions: each new topic has at least 20', Object.values(perTopic).every((n) => n >= 20), perTopic);
  const TARGET = require(ROOT + '/tools/qgen/targets.js');
  check('new questions: each new topic has exactly its target (30 / 40 / 50 by past-paper weight)', Object.keys(TARGET).every((k) => perTopic[k] === TARGET[k]) && Object.keys(perTopic).every((k) => k in TARGET), Object.keys(TARGET).filter((k) => perTopic[k] !== TARGET[k]));
  check('new questions: no repeated question text within a topic', Object.keys(perTopic).every((k) => { const qs = jf.filter((q) => q.c + '|' + q.t === k).map((q) => q.q); return new Set(qs).size === qs.length; }));
  let tagOk = true; try { execSync('node tools/syllabus_tag.js --check', { cwd: ROOT, stdio: 'pipe' }); } catch (e) { tagOk = false; }
  check('tags are up to date (tools/syllabus_tag.js --check)', tagOk);
  for (const f of ['jee_main', 'jee_adv', 'neet']) {
    const d = JSON.parse(fs.readFileSync(ROOT + '/data/syllabus/' + f + '.json', 'utf8'));
    check('data/syllabus/' + f + '.json: source URL + date + chapters', /^https:\/\//.test(d.source.url) && /^\d{4}-\d\d-\d\d/.test(d.source.published) && Object.values(d.subjects).every((cs) => cs.length && cs.every((c) => c.topics.length)));
  }
  const cov = JSON.parse(fs.readFileSync(ROOT + '/audit/syllabus_coverage.json', 'utf8'));
  const byCT = {}; Q.forEach((q) => { byCT[q.c + '|' + q.t] = (byCT[q.c + '|' + q.t] || 0) + 1; });
  let consistent = true, listed = true;
  for (const e of Object.values(cov.exams)) for (const c of e.chapters) for (const t of c.topics) {
    if ((byCT[c.id + '|' + t.topic] || 0) !== t.own) consistent = false;
    if (!(t.own >= 1 || t.status === 'missing')) listed = false;
  }
  check('audit: every official topic has ≥ 1 question or is listed as missing', listed);
  check('audit: no official topic is missing any more', Object.values(cov.exams).every((e) => e.missing === 0), Object.values(cov.exams).map((e) => e.missing));
  check('audit: counts match the current bank (run node tools/syllabus_coverage.js after changes)', consistent);

  // ── browser ──
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 412, height: 900 } });
  await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com|razorpay\.com/, (r) => r.abort());
  await ctx.route(/firebasedatabase\.app|firebaseio\.com/, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: 'null' }));
  await ctx.route(/api\.jeeforge\.example/, (r) => { const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' };
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    if (new URL(r.request().url()).pathname === '/plans') return r.fulfill({ headers: H, contentType: 'application/json', body: fs.readFileSync(ROOT + '/backend/plans.config.json') });
    r.fulfill({ headers: H, contentType: 'application/json', body: '{"allowed":true,"ok":true}' }); });
  await ctx.route(/^https:\/\/jeeforge\.test\//, (r) => { const u = new URL(r.request().url()); const f = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname);
    if (/vendor\/firebase\/firebase-app-compat/.test(f)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(ROOT + '/tools/fbmock.js', 'utf8') });
    if (/vendor\/firebase\//.test(f)) return r.fulfill({ contentType: 'text/javascript', body: '' });
    const fp = ROOT + f; if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' });
    const ct = f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.json') ? 'application/json' : 'application/octet-stream';
    r.fulfill({ body: fs.readFileSync(fp), contentType: ct }); });
  const errs = []; const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
  await p.goto('https://jeeforge.test/'); await p.waitForTimeout(2000);
  await p.click('#auth-more-btn'); await p.click('#tab-signup'); await p.fill('#su-name', 'Syl'); await p.fill('#su-username', 'syltest1'); await p.fill('#su-password', 'goodpass123'); await p.fill('#su-confirm', 'goodpass123');
  await p.click('#signup-form .auth-btn'); await p.waitForTimeout(1500);
  await p.evaluate(() => { profile.exam = 'JEE_MAIN'; selectLevel('dropper'); }); if (await p.$('#ob-look-around')) await p.click('#ob-look-around'); await p.waitForTimeout(2500);
  check('app: syllabus map loaded', await p.evaluate(() => !!(window.JF_SYL && JF_SYL.chapters['p-kinematics'])));
  // exam filter
  const f = await p.evaluate(() => {
    const own = Q.filter((q) => !q.pyq);
    const inn = (ex, pred) => own.filter(pred).filter((q) => jfInExamFor(q, ex)).length;
    return {
      solidMain: inn('JEE_MAIN', (q) => q.c === 'c-solid'), solidAdv: inn('JEE_ADV', (q) => q.c === 'c-solid'), solidNeet: inn('NEET', (q) => q.c === 'c-solid'),
      dopMain: inn('JEE_MAIN', (q) => q.t === 'Doppler effect'), dopAdv: inn('JEE_ADV', (q) => q.t === 'Doppler effect'),
      transportNeet: inn('NEET', (q) => q.c === 'b-transport'), lppJee: inn('JEE_MAIN', (q) => q.c === 'm-lpp'),
      kinMain: inn('JEE_MAIN', (q) => q.c === 'p-kinematics'), kinNeet: inn('NEET', (q) => q.c === 'p-kinematics'), bioMain: inn('JEE_MAIN', (q) => q.s === 'biology'), mathNeet: inn('NEET', (q) => q.s === 'mathematics')
    };
  });
  check('filter: Solid State only for JEE Advanced (removed from JEE Main 2027 and NEET)', f.solidMain === 0 && f.solidNeet === 0 && f.solidAdv > 0, f);
  check('filter: Doppler effect topic only for JEE Advanced', f.dopMain === 0 && f.dopAdv > 0, f);
  check('filter: chapters in no syllabus are hidden (Transport in Plants for NEET, Linear Programming for JEE)', f.transportNeet === 0 && f.lppJee === 0, f);
  check('filter: common chapters stay for every exam; no biology in JEE, no maths in NEET', f.kinMain > 0 && f.kinNeet > 0 && f.bioMain === 0 && f.mathNeet === 0, f);
  // topic picker
  await p.evaluate(() => jfOpenTopicPicker('physics')); await p.waitForTimeout(1200);
  const names = await p.$$eval('#jfx-topic .jfx-ch-t b', (bs) => bs.map((x) => x.textContent));
  check('picker: official chapter names in syllabus order', names[0] === 'Units and Measurements' && names[1] === 'Kinematics' && names.includes('Electromagnetic Induction and Alternating Currents'), names.slice(0, 5));
  const kin = await p.$('#jfx-topic .jfx-ch:has(b:text-is("Kinematics")) details.jfx-topics');
  check('picker: a chapter lists its topics with counts', !!kin && /Projectile motion/.test(await kin.textContent()));
  await kin.click(); await p.waitForTimeout(200);
  const row = await p.$('#jfx-topic .jfx-ch:has(b:text-is("Kinematics")) .jfx-topic-row:has-text("Projectile motion")');
  await row.click(); await p.waitForTimeout(900);
  check('picker: a topic starts practice with only that topic', await p.evaluate(() => currentDiff === 'topicp' && quizPool.length > 0 && quizPool.every((q) => q.t === 'Projectile motion')));
  // topic test still builds with the official chapter key
  const tt = await p.evaluate(() => { const t = jfBuildTopicTest('TOPIC#physics#' + encodeURIComponent('c:p-optics') + '#1'); return t && { n: t.questions.length, label: t.label, ok: t.questions.every((q) => q.c === 'p-optics') }; });
  check('topic test: built from the official chapter (15 questions, label uses the chapter name)', tt && tt.n === 15 && /Optics/.test(tt.label) && tt.ok, tt);
  // search finds topic names
  await p.reload(); await p.waitForTimeout(2500); await p.evaluate(() => switchTab('practice')); await p.waitForTimeout(600);
  await p.fill('#jfx-search', 'alternating currents'); await p.waitForTimeout(900);
  check('search: chapter names come from the official syllabus', /Electromagnetic Induction and Alternating Currents/.test(await p.textContent('#jfx-search-res')));
  // Syllabus tab
  await p.evaluate(() => switchTab('syllabus')); await p.waitForTimeout(800);
  const syl = (await p.textContent('#syllabus-content')).replace(/\s+/g, ' ');
  check('syllabus tab: JEE Main 2027 heading, new chapter, removed chapters marked', /Official NTA syllabus · JEE Main 2027/.test(await p.textContent('#syl-head')) && /Purification and Characterisation of Organic Compounds/.test(syl) && /JEE ADVANCED ONLY/.test(syl) && /Not in your exam/.test(syl));
  check('syllabus tab: a chapter lists its official topics', /official topics/.test(syl) && /Projectile motion/.test(syl));
  // v8.1 official labels only where true
  const lab = await p.evaluate(async () => { await jfLoadPracticePyq('JEE'); const q = Q.find((x) => x.pyq && x.pyq.exam === 'JEE_MAIN'); return { badge: q ? jfPyqBadge(q) : '', sol: q ? q.sol : '', official: q ? q.pyq.official : null }; });
  check('PYQ label: JEE Main question says "NTA · Real exam", not "Official paper" (copy from a solutions booklet)', /NTA · Real exam/.test(lab.badge) && !/Official paper|Official key/.test(lab.badge) && lab.official === false && !/official answer key/.test(lab.sol), lab.badge.slice(0, 160));
  // a JEEForge original shows its source label
  const lbl = await p.evaluate(() => jfSrcLabel('jf'));
  check('new questions show "JEEForge original" as the source', lbl === 'JEEForge original');
  check('no page errors', errs.length === 0, errs);
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
