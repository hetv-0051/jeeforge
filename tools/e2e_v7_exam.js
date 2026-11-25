/* v7.0 exam-engine smoke test: tracks, mock series, scoring, PYQ screen. Run: NODE_PATH=$(npm root -g) node tools/e2e_v7_exam.js */
const { chromium } = require('playwright'); const fs = require('fs');
const ROOT = require('path').join(__dirname, '..');
const SHOT = process.env.SHOT || '';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 412, height: 900 } });
  const errs = [];
  await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com|firebasedatabase\.app/, r => r.abort());
  await ctx.route(/firebaseio\.com/, r => r.fulfill({ contentType: 'application/json', body: 'null' }));
  await ctx.route(/api\.jeeforge\.example/, r => { const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' };
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    const u = new URL(r.request().url());
    if (u.pathname === '/plans') return r.fulfill({ headers: H, contentType: 'application/json', body: fs.readFileSync(ROOT + '/backend/plans.config.json') });
    return r.fulfill({ headers: H, contentType: 'application/json', body: '{"allowed":true}' }); });
  await ctx.route(/^https:\/\/jeeforge\.test\//, r => { const u = new URL(r.request().url()); let f = u.pathname === '/' ? '/index.html' : u.pathname;
    if (/vendor\/firebase\/firebase-app-compat/.test(f)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(ROOT + '/tools/fbmock.js', 'utf8') });
    if (/vendor\/firebase\//.test(f)) return r.fulfill({ contentType: 'text/javascript', body: '' });
    const fp = ROOT + f; if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' });
    const ct = f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.json') ? 'application/json' : f.endsWith('.webp') ? 'image/webp' : f.endsWith('.png') ? 'image/png' : 'application/octet-stream';
    r.fulfill({ body: fs.readFileSync(fp), contentType: ct }); });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 200)); });
  await p.goto('https://jeeforge.test/'); await p.waitForTimeout(2500);
  await p.click('#auth-more-btn'); await p.click('#tab-signup'); await p.fill('#su-name', 'Test'); await p.fill('#su-username', 'tester1'); await p.fill('#su-password', 'goodpass123'); await p.fill('#su-confirm', 'goodpass123');
  await p.click('#signup-form .auth-btn'); await p.waitForTimeout(1500);
  await p.evaluate(() => { profile.exam = 'JEE_MAIN'; profile.level = 'class12'; profile.name = 'Test'; finishOnboarding(); document.querySelectorAll('.modal-overlay').forEach(o=>o.remove()); }); await p.waitForTimeout(800);
  const R = (x) => p.evaluate(x);
  console.log('banks', JSON.stringify(await R(() => window.JF_BANKS)), 'Q', await R(() => Q.length), 'track', await R(() => jfTrack()));
  console.log('series', JSON.stringify(await R(() => JF_SERIES.map(s => s.id + ':' + jfSeriesPlan(s).nTests))));
  await R(() => { if (typeof showScreen==='function') {} }); 
  console.log('trackcard', await R(() => (document.getElementById('jfx-track-card')||{}).innerText));
  await R(() => openMockSetup()); await p.waitForTimeout(600);
  await R(() => jfToggleSeries('JM_FULL')); await p.waitForTimeout(300);
  if (SHOT) await p.screenshot({ path: SHOT + '_sheet.png' });
  await R(() => jfConfirmTest('JM_FULL#1')); await p.waitForTimeout(400);
  if (SHOT) await p.screenshot({ path: SHOT + '_confirm.png' });
  await R(() => startMockTest('JM_FULL#1')); await p.waitForTimeout(600);
  console.log('mock q', await R(() => _mock.questions.length), 'types', JSON.stringify(await R(() => { const c = {}; _mock.questions.forEach(q => { const t = getQType(q); c[t] = (c[t] || 0) + 1; }); return c; })));
  // answer: first 10 correct, next 5 wrong, NAT: jump to first num and answer correct
  await R(() => { for (let i = 0; i < 10; i++) { const q = _mock.questions[i]; _mock.answers[i] = q.a; } for (let i = 10; i < 15; i++) { const q = _mock.questions[i]; _mock.answers[i] = (q.a + 1) % 4; } });
  await R(() => { const i = _mock.questions.findIndex(q => getQType(q) === 'num'); jumpMockQ(i); });
  await p.waitForTimeout(300);
  if (SHOT) await p.screenshot({ path: SHOT + '_num.png' });
  await R(() => { const q = _mock.questions[_mock.currentQ]; const inp = document.getElementById('mock-num-inp'); inp.value = String(q.a); mockSaveNum(inp.value); });
  console.log('num ans saved', await R(() => _mock.answers[_mock.currentQ]), 'draft', !!(await R(() => LS.get('jf_mock_draft', null))));
  await R(() => submitMockTest(true)); await p.waitForTimeout(800);
  console.log('result', JSON.stringify(await R(() => { const r = _mock._results; return { t: r.total, max: r.max, c: r.correct, w: r.incorrect, s: r.unattempted }; })));
  if (SHOT) await p.screenshot({ path: SHOT + '_result.png', fullPage: false });
  await R(() => jfOpenReview('wrong')); await p.waitForTimeout(300);
  console.log('review items', await R(() => document.querySelectorAll('#mock-review .jfx-rv').length));
  await R(() => { document.getElementById('mock-review').remove(); closeMockResult(); });
  // practice
  await R(() => { const m = document.getElementById('diff-modal'); if (m) m.style.display = 'none'; startPractice('medium'); }); await p.waitForTimeout(500);
  console.log('practice q', (await R(() => (document.getElementById('q-text') || {}).textContent || '')).slice(0, 60));
  // PYQ screen
  await R(() => openPYQScreen()); await p.waitForTimeout(500);
  console.log('pyq', (await R(() => document.getElementById('pyq-content').innerText)).slice(0, 300).replace(/\n/g, ' | '));
  await R(() => closePYQScreen());
  // switch track
  await R(() => jfSwitchTrack('NEET')); await p.waitForTimeout(1200);
  console.log('after switch banks', JSON.stringify(await R(() => window.JF_BANKS)), 'track', await R(() => jfTrack()), 'Q', await R(() => Q.length));
  console.log('neet series', JSON.stringify(await R(() => JF_SERIES.filter(s=>s.track==='NEET').map(s => s.id + ':' + jfSeriesPlan(s).nTests))));
  await R(() => startMockTest('NT_FULL#2')); await p.waitForTimeout(500);
  console.log('neet mock', await R(() => _mock.questions.length), JSON.stringify(await R(() => _mock.config.sections.map(s => s.name + ':' + s.count))));
  await R(() => submitMockTest(true)); await p.waitForTimeout(500);
  console.log('neet result max', await R(() => _mock._results.max), 'done keys', JSON.stringify(Object.keys(await R(() => LS.get('jf_series_done', {})))));
  console.log('ERRORS', errs.length, JSON.stringify(errs.slice(0, 8)));
  await b.close();
})();
