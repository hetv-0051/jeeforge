/* v7.6 XSS check: marker HTML is pushed through every untrusted input (name at sign-up, Google display name,
   AI answer, admin-imported question, server error text) and the app must never turn it into elements.
   Run: NODE_PATH=$(npm root -g) node tools/e2e_xss.js */
const { chromium } = require('playwright'); const fs = require('fs');
const ROOT = require('path').join(__dirname, '..');
const P = '<b id="xss">X</b><img id="xss2" src="/nope.png">"\'><i id="xss3">';
let fails = 0;
const check = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 600) : '')); if (!cond) fails++; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 412, height: 900 } });
  const errs = [];
  await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com/, r => r.abort());
  await ctx.route(/firebasedatabase\.app/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: 'null' }));
  await ctx.route(/api\.jeeforge\.example/, r => { const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' };
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    const u = new URL(r.request().url());
    if (u.pathname === '/plans') return r.fulfill({ headers: H, contentType: 'application/json', body: fs.readFileSync(ROOT + '/backend/plans.config.json') });
    if (u.pathname === '/consent/status') return r.fulfill({ headers: H, contentType: 'application/json', body: '{"allowed":true,"dobSet":true,"minor":false,"consent":"none"}' });
    if (u.pathname === '/ai/chat') return r.fulfill({ headers: H, contentType: 'application/json', body: JSON.stringify({ answer: 'Chapter: Test\n\n' + P + ' and $x<2$ ' + P, remaining: 2 }) });
    if (u.pathname === '/usage/question') return r.fulfill({ status: 429, headers: H, contentType: 'application/json', body: JSON.stringify({ error: P, allowed: false, limit: 'questionsPerDay' }) });
    return r.fulfill({ headers: H, contentType: 'application/json', body: '{"allowed":true}' }); });
  await ctx.route(/^https:\/\/jeeforge\.test\//, r => { const u = new URL(r.request().url()); let f = u.pathname === '/' ? '/index.html' : u.pathname;
    if (/vendor\/firebase\/firebase-app-compat/.test(f)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(ROOT + '/tools/fbmock.js', 'utf8') });
    if (/vendor\/firebase\//.test(f)) return r.fulfill({ contentType: 'text/javascript', body: '' });
    const fp = ROOT + f; if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' });
    const ct = f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.json') ? 'application/json' : 'application/octet-stream';
    r.fulfill({ body: fs.readFileSync(fp), contentType: ct }); });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('dialog', d => d.dismiss());
  const R = (x, a) => p.evaluate(x, a);
  const leaked = () => R(() => ['xss', 'xss2', 'xss3'].filter((id) => document.getElementById(id)));
  await p.goto('https://jeeforge.test/'); await p.waitForTimeout(2500);
  await p.click('#auth-more-btn'); await p.click('#tab-signup'); await p.fill('#su-name', P.slice(0, 60)); await p.fill('#su-username', 'xsstest1'); await p.fill('#su-password', 'goodpass123'); await p.fill('#su-confirm', 'goodpass123');
  await p.click('#signup-form .auth-btn'); await p.waitForTimeout(1500);
  check('sign-up / onboarding with an HTML name', (await leaked()).length === 0, await leaked());
  await R((n) => { window._preFillName = n; profile.name = n; profile.exam = 'JEE_MAIN'; profile.level = 'class12'; try { showObStep(6); } catch (e) {} }, P);
  await p.waitForTimeout(500);
  check('onboarding welcome screen with an HTML name', (await leaked()).length === 0, await leaked());
  await R(() => { finishOnboarding(); }); await p.waitForTimeout(3000);
  await R(() => { document.querySelectorAll('.modal-overlay').forEach(o => o.remove()); try { jfCloseTour(); } catch (e) {} });
  for (const tab of ['home', 'practice', 'progress', 'profile']) { await R((t) => switchTab(t), tab); await p.waitForTimeout(500); }
  check('every main tab with an HTML name', (await leaked()).length === 0, await leaked());
  await R(() => { jfOpenSetupSheet(); }); await p.waitForTimeout(300);
  check('Profile setup sheet with an HTML name', (await leaked()).length === 0 && (await R(() => document.getElementById('jf-setup-name').value === profile.name)), await leaked());
  await R(() => { const s = document.getElementById('jf-setup-sheet'); if (s) s.remove(); });
  // AI answer
  await R(async () => { try { openDoubtSolver && openDoubtSolver(); } catch (e) {} const i = document.getElementById('doubt-input'); if (i) { i.value = 'q'; } try { await sendDoubt(); } catch (e) {} });
  await p.waitForTimeout(1500);
  check('AI answer with HTML', (await leaked()).length === 0, await leaked()); console.log('AI shown:', await R(() => document.body.innerText.includes('Chapter: Test')));
  // Imported question (admin bulk import / cloud) shown in practice
  await R((pl) => { LS.set('jf_custom_questions', [{ id: 'cx1', s: 'physics', ch: 'Electrostatics', d: 'easy', q: pl + ' x<2', o: [pl, 'b', 'c', 'd'], a: 0, sol: pl, img: 'https://evil.example/x.png' }]);
    injectCustomQuestionsToPool(); const q = Q.find((x) => x.id === 'cx1');
    const box = document.createElement('div'); box.id = 'xss-box'; document.body.appendChild(box);
    box.innerHTML = jfQBody(q) + q.o.map((o) => jfT(q, o)).join('') + jfT(q, q.sol); }, P);
  check('imported question (text, options, solution)', (await leaked()).length === 0, await leaked());
  check('imported question keeps "x<2" as text', await R(() => document.getElementById('xss-box').textContent.includes('x<2')));
  check('imported question: outside image dropped', await R(() => !Q.find((x) => x.id === 'cx1').img));
  check('no page errors', errs.length === 0, errs);
  console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
  await b.close(); process.exit(fails ? 1 : 0);
})();
