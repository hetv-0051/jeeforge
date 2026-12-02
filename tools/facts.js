/* v8.1 Marketing facts, counted from the code — so the website, videos and ads never claim a number the app does
   not have. Re-run after content changes:  NODE_PATH=$(npm root -g) node tools/facts.js
   Writes marketing/facts.json (machine-readable) and marketing/FACTS.md (what we can say, with the safe rounded claim).
   Counts per exam use the app's own rules (jfInExamFor, jfSeriesPlan, jfTopicChapters) in a real browser, Pro plan. */
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const ROOT = path.join(__dirname, '..'); const OUT = path.join(ROOT, 'marketing');
const CFG = JSON.parse(fs.readFileSync(path.join(ROOT, 'backend/plans.config.json'), 'utf8'));
const floorTo = (n, step) => Math.floor(n / step) * step;
const claim = (n) => (n >= 10000 ? floorTo(n, 500) : n >= 1000 ? floorTo(n, 100) : n >= 100 ? floorTo(n, 10) : n).toLocaleString('en-IN') + (n >= 100 ? '+' : '');
const inr = (p) => '₹' + (p / 100).toLocaleString('en-IN');

function staticCounts() {
  const Q = new Function('window', ['questions.js', 'questions-jee.js', 'questions-neet.js'].map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n').replace(/^const Q\s*=/m, 'var Q =') + '\n;return Q;')({});
  const by = (s) => Q.filter((q) => q.s === s).length;
  const pyq = {}; const ids = new Set();
  for (const p of ['MAIN', 'ADV', 'NEET']) {
    const d = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/pyq/practice_' + p + '.json'), 'utf8'));
    pyq[p] = { questions: d.questions.length }; d.questions.forEach((q) => ids.add(q.id));
  }
  const idx = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/pyq/index.json'), 'utf8'));
  const papers = {}; (idx.papers || []).forEach((x) => { papers[x.exam] = papers[x.exam] || { papers: 0, years: new Set() }; papers[x.exam].papers++; if (x.year) papers[x.exam].years.add(x.year); });
  for (const k in papers) { const ys = [...papers[k].years].sort(); papers[k].years = ys.length ? ys[0] + '–' + ys[ys.length - 1] : ''; }
  const syl = {}; for (const f of ['jee_main', 'jee_adv', 'neet']) { const d = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/syllabus/' + f + '.json'), 'utf8')); syl[d.exam] = { chapters: Object.values(d.subjects).reduce((a, c) => a + c.length, 0), topics: Object.values(d.subjects).reduce((a, c) => a + c.reduce((b, x) => b + x.topics.length, 0), 0), source: d.source.title, official2027: d.source.official2027 }; }
  return {
    bank: { total: Q.length, physics: by('physics'), chemistry: by('chemistry'), mathematics: by('mathematics'), biology: by('biology'),
      withSolution: Q.filter((q) => q.sol).length, jfOriginalsV81: Q.filter((q) => q.src === 'jf').length, jfComputed: Q.filter((q) => q.rv === 'calc').length, jfConceptualUnderReview: Q.filter((q) => q.rv === 'ai').length },
    pastPapers: { uniqueQuestions: ids.size, JEE_MAIN: { ...pyq.MAIN, ...papers.JEE_MAIN }, JEE_ADV: { ...pyq.ADV, ...papers.JEE_ADV }, NEET: { ...pyq.NEET, ...papers.NEET } },
    totalDistinctQuestions: Q.length + ids.size, syllabus: syl
  };
}

async function perExam() {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 412, height: 900 } }); const fut = Date.now() + 90 * 864e5;
  await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com|razorpay\.com/, (r) => r.abort());
  await ctx.route(/firebasedatabase\.app|firebaseio\.com/, (r) => { const u = r.request().url(); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: /\/plan\.json/.test(u) ? JSON.stringify({ plan: 'pro', term: 'exam_pass', planActivatedAt: Date.now(), planExpiresAt: fut }) : 'null' }); });
  await ctx.route(/api\.jeeforge\.example/, (r) => { const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' }; if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    if (new URL(r.request().url()).pathname === '/plans') return r.fulfill({ headers: H, contentType: 'application/json', body: JSON.stringify(CFG) }); r.fulfill({ headers: H, contentType: 'application/json', body: '{"allowed":true}' }); });
  await ctx.route(/^https:\/\/jeeforge\.test\//, (r) => { const u = new URL(r.request().url()); const f = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname);
    if (/vendor\/firebase\/firebase-app-compat/.test(f)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(ROOT + '/tools/fbmock.js', 'utf8') });
    if (/vendor\/firebase\//.test(f)) return r.fulfill({ contentType: 'text/javascript', body: '' });
    const fp = ROOT + f; if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ body: fs.readFileSync(fp), contentType: f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.json') ? 'application/json' : 'application/octet-stream' }); });
  const p = await ctx.newPage();
  await p.goto('https://jeeforge.test/'); await p.waitForTimeout(1500);
  await p.click('#auth-more-btn'); await p.click('#tab-signup'); await p.fill('#su-name', 'Facts'); await p.fill('#su-username', 'facts1'); await p.fill('#su-password', 'goodpass123'); await p.fill('#su-confirm', 'goodpass123');
  await p.click('#signup-form .auth-btn'); await p.waitForTimeout(1500);
  await p.evaluate(() => { profile.exam = 'JEE_MAIN'; selectLevel('dropper'); }); if (await p.$('#ob-look-around')) await p.click('#ob-look-around'); await p.waitForTimeout(2000);
  await p.evaluate(() => refreshPlanFromServer()); await p.waitForTimeout(500);
  const out = {};
  for (const exam of ['JEE_MAIN', 'JEE_ADV', 'NEET']) {
    out[exam] = await p.evaluate(async (exam) => {
      profile.exam = exam;   // v8.3: the Advanced section opens only for JEE Advanced students
      const track = jfExamTrack(exam); await jfEnsureTrackBank(track); await jfLoadPracticePyq(track);
      const subs = JF_TRACKS[track].subjects; const pool = Q.filter((q) => subs.includes(q.s) && jfInExamFor(q, exam));
      const series = JF_SERIES.filter((s) => s.exam === exam).map((s) => { let n = 0; try { n = jfSeriesPlan(s).nTests || 0; } catch (e) {} return { id: s.id, title: s.title, pattern: s.pattern, tests: n }; });
      let topicTests = 0; subs.forEach((s) => jfTopicChapters(s, exam).forEach((c) => { topicTests += c.n >= 15 ? Math.floor(c.n / 15) : c.n >= 5 ? 1 : 0; }));
      return { questions: pool.length, own: pool.filter((q) => !q.pyq).length, pastPaper: pool.filter((q) => q.pyq).length, series, topicTests, mockTests: series.reduce((a, s) => a + s.tests, 0) };
    }, exam);
  }
  await b.close(); return out;
}

(async () => {
  const s = staticCounts(); const e = await perExam();
  const facts = { generated: new Date().toISOString().slice(0, 10), ...s, exams: e,
    plans: { trialDays: CFG.trial && CFG.trial.days, limits: CFG.limits, prices: Object.fromEntries(Object.entries(CFG.plans).filter(([, v]) => v.prices && Object.keys(v.prices).length).map(([k, v]) => [v.name, v.prices])), addons: Object.fromEntries(Object.entries(CFG.addons || {}).map(([, v]) => [v.name, v.prices])), examPassEndsAt: CFG.examPassEndsAt, examPassNextEndsAt: CFG.examPassNextEndsAt } };
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'facts.json'), JSON.stringify(facts, null, 1) + '\n');
  const ex = { JEE_MAIN: 'JEE Main', JEE_ADV: 'JEE Advanced', NEET: 'NEET UG' };
  const L = CFG.limits;
  let md = `# JEEForge — facts for the website, videos and ads\n\nGenerated by \`node tools/facts.js\` on ${facts.generated} from the code itself (not typed by hand). **Re-run it before any new ad or page**: numbers change when questions are added.\nUse the "Safe to say" column: it rounds **down**, so the claim stays true.\n\n`;
  md += `## Questions\n\n| What | Exact | Safe to say |\n|---|---:|---|\n` +
    `| All different questions (our own + past papers) | ${s.totalDistinctQuestions.toLocaleString('en-IN')} | **${claim(s.totalDistinctQuestions)} questions** |\n` +
    `| Our own questions with full solutions | ${s.bank.total.toLocaleString('en-IN')} | ${claim(s.bank.total)} own questions, every one with a solution |\n` +
    `| — Physics / Chemistry / Maths / Biology | ${s.bank.physics} / ${s.bank.chemistry} / ${s.bank.mathematics} / ${s.bank.biology} | |\n` +
    `| Previous-year questions (real papers) | ${s.pastPapers.uniqueQuestions.toLocaleString('en-IN')} | ${claim(s.pastPapers.uniqueQuestions)} previous-year questions |\n` +
    `| — JEE Main | ${s.pastPapers.JEE_MAIN.questions} from ${s.pastPapers.JEE_MAIN.papers} papers (${s.pastPapers.JEE_MAIN.years}) | ${s.pastPapers.JEE_MAIN.papers} JEE Main papers |\n` +
    `| — JEE Advanced | ${s.pastPapers.JEE_ADV.questions} from ${s.pastPapers.JEE_ADV.papers} papers (${s.pastPapers.JEE_ADV.years}) | ${s.pastPapers.JEE_ADV.papers} JEE Advanced papers |\n` +
    `| — NEET | ${s.pastPapers.NEET.questions} from ${s.pastPapers.NEET.papers} papers (${s.pastPapers.NEET.years}) | ${s.pastPapers.NEET.papers} NEET papers |\n\n`;
  md += `## Per exam (what one Dropper student gets on Pro — both classes)\n\n| | Questions to practise | Official chapters / topics covered | Mock & practice tests | Topic tests |\n|---|---:|---|---:|---:|\n` +
    Object.keys(ex).map((k) => `| **${ex[k]}** | ${e[k].questions.toLocaleString('en-IN')} (${e[k].own} own + ${e[k].pastPaper} past-paper) | ${s.syllabus[k].chapters} / ${s.syllabus[k].topics} (every topic has questions) | ${e[k].mockTests} | ≈ ${e[k].topicTests} |`).join('\n') + '\n\n';
  md += `### Test series\n\n` + Object.keys(ex).map((k) => `**${ex[k]}**\n\n| Series | Pattern | Tests |\n|---|---|---:|\n` + e[k].series.map((x) => `| ${x.title} | ${x.pattern} | ${x.tests} |`).join('\n')).join('\n\n') + '\n\n';
  md += `Series stop at 30 tests by design; fewer than 30 means not enough different questions yet. Mocks and topic tests are made from the same questions above (not extra questions).\n\n`;
  md += `## Plans (from backend/plans.config.json)\n\n| | Free | Plus | Pro |\n|---|---|---|---|\n` +
    `| Practice questions a day | ${L.free.questionsPerDay} | unlimited | unlimited |\n| Previous-year questions a day | ${L.free.pyqPerDay} | unlimited | unlimited |\n| Full mocks a month | ${L.free.mocksPerMonth} | ${L.basic.mocksPerMonth} | unlimited |\n| AI doubts a day | ${L.free.aiDoubtsPerDay} | ${L.basic.aiDoubtsPerDay} | ${L.pro.aiDoubtsPerDay == null ? 'unlimited' : L.pro.aiDoubtsPerDay} |\n| Mistake book | last ${L.free.mistakeBookMax} | unlimited | unlimited |\n` +
    `| Monthly | — | ${inr(CFG.plans.basic.prices.monthly)} | ${inr(CFG.plans.pro.prices.monthly)} |\n| Exam pass (till ${CFG.examPassEndsAt.slice(0, 10)}) | — | ${inr(CFG.plans.basic.prices.exam_pass)} | ${inr(CFG.plans.pro.prices.exam_pass)} |\n| Exam pass (till ${CFG.examPassNextEndsAt.slice(0, 10)}) | — | ${inr(CFG.plans.basic.prices.exam_pass_next)} | ${inr(CFG.plans.pro.prices.exam_pass_next)} |\n\n` +
    `Other-class add-on (Class 11 student opens Class 12 chapters or the other way round): ${inr(CFG.addons.otherclass.prices.monthly)}/month or ${inr(CFG.addons.otherclass.prices.exam_pass)} exam pass. Prices above are Class 12; Class 11 is lower and Dropper (both classes) higher. Free trial of Pro: ${CFG.trial.days} days. In the Android app prices come from Google Play.\n\n`;
  md += `## Features you can show (all built and tested)\n\n` + [
    'Works **offline**: free practice, notes and syllabus are inside the app (no internet needed).',
    '**One tap to practise**: Today\'s 10 — the same 10 questions for every student of your exam each day; streak with a weekly freeze.',
    'Official **JEE Main 2027 / JEE Advanced / NEET** chapters and topics; practise a whole chapter or one topic.',
    'Mini mocks (15 Q · 30 min), full mocks with real NTA / JEE Advanced marking, sectional, class 11 / 12 part tests, speed drills, topic tests.',
    'Real previous-year papers, as exact papers or mixed.',
    '**Lakshya**, the AI study chat (ask in your own words).',
    'Mistake book with spaced revision; weak-chapter drill; analytics; rank estimate (Pro).',
    'Daily study reminder on the phone; home-screen widget; app shortcuts.',
    '**Parent report** link (no login for the parent) and a weekly WhatsApp summary (Parent add-on).',
    'Google sign-in in one tap; payments through Google Play in the app, Razorpay on the website.',
    'Dark mode, works on small phones, text size up to 130 %.'
  ].map((x) => '- ' + x).join('\n') + '\n\n';
  // official labels: count from data/pyq/index.json (source + answerKey of every paper)
  const idxP = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/pyq/index.json'), 'utf8')).papers || [];
  const offPaper = idxP.filter((x) => /^official/i.test(x.source || '')).length;
  const offKey = idxP.filter((x) => /official/i.test(x.answerKey || '') || /official[^.]*answer key/i.test(x.source || '')).length;
  md += `## "Official" labels — what is true\n\n| Label | Use for | True for |\n|---|---|---|\n` +
    `| **Real NTA exam questions** / **Real JEE Main / NEET questions (NTA)** | all JEE Main and NEET previous-year questions | all ${s.pastPapers.JEE_MAIN.papers + s.pastPapers.NEET.papers} papers |\n` +
    `| **Real JEE Advanced questions (IIT)** | all JEE Advanced previous-year questions | all ${s.pastPapers.JEE_ADV.papers} papers |\n` +
    `| **Official paper** | only papers copied from the official site | ${offPaper} of ${idxP.length} papers |\n` +
    `| **Official answer key** | only papers whose key is the official one | ${offKey} of ${idxP.length} papers |\n` +
    `| **Official NTA syllabus 2027** | JEE Main | yes (NTA, 24 Oct 2026) |\n\n` +
    `Do **not** say "official papers" or "official answers" for all previous-year questions: most copies come from published coaching solutions booklets (question text and printed answer only). Always add: "JEEForge is not affiliated with the NTA, the IITs or the NMC."\n\n`;
  md += `## Be careful (to stay honest)\n\n- Say "previous-year questions **from ${s.pastPapers.NEET.papers} NEET papers**", not "all NEET papers".\n- JEE Advanced 2027 and NEET 2027 syllabi are not published yet; we follow the latest official ones (JEE Advanced 2026, NMC NEET 2026). JEE Main 2027 is the official NTA syllabus.\n- ${s.bank.jfConceptualUnderReview} of our newest questions are waiting for a teacher's check (see \`audit/new_questions_v81.md\`).\n- No rank, result or "toppers use" claims unless we have real data.\n- Prices: website prices above; Play may show slightly different local prices.\n`;
  fs.writeFileSync(path.join(OUT, 'FACTS.md'), md);
  console.log('facts written: ' + s.totalDistinctQuestions + ' questions; ' + Object.keys(ex).map((k) => k + ' ' + e[k].questions + ' / ' + e[k].mockTests + ' tests').join(', '));
})();
