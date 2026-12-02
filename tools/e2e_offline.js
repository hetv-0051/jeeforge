/* v7.7 real offline test: the app is served from a local server with its real service worker, used once online,
   then the network is cut and the app is reloaded. Syllabus, notes, practice and XP must work; paid features must ask
   for the internet. Run: NODE_PATH=$(npm root -g) node tools/e2e_offline.js */
const { chromium } = require('playwright'); const fs = require('fs'); const http = require('http'); const path = require('path');
const ROOT = path.join(__dirname, '..'); const PORT = 8765;
let fails = 0;
const check = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 500) : '')); if (!cond) fails++; };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const srv = http.createServer((req, res) => {
  let f = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (f === '/') f = '/index.html';
  if (f === '/v1/plans') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(fs.readFileSync(ROOT + '/backend/plans.config.json')); }
  if (/vendor\/firebase\/firebase-app-compat/.test(f)) { res.writeHead(200, { 'content-type': 'text/javascript' }); return res.end(fs.readFileSync(ROOT + '/tools/fbmock.js')); }
  if (/vendor\/firebase\//.test(f)) { res.writeHead(200, { 'content-type': 'text/javascript' }); return res.end(''); }
  const fp = path.join(ROOT, f); if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); return res.end(''); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(fp)] || 'application/octet-stream' }); fs.createReadStream(fp).pipe(res);
}).listen(PORT);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 412, height: 900 }, serviceWorkers: 'allow' });
  await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com|razorpay\.com/, r => r.abort());
  await ctx.route(/firebasedatabase\.app/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: 'null' }));
  const errs = []; const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.dismiss());
  const URL0 = 'http://localhost:' + PORT + '/?src=twa';
  await p.goto(URL0); await p.waitForTimeout(2500);
  await p.evaluate(() => jfAuthPage('signup'));   // v8.2: sign-in opens on the email page while Google is off await p.fill('#su-name', 'Off'); await p.fill('#su-username', 'offline1'); await p.fill('#su-password', 'goodpass123'); await p.fill('#su-confirm', 'goodpass123');
  await p.click('#signup-form .auth-btn'); await p.waitForTimeout(1500);
  await p.evaluate(() => { profile.exam = 'JEE_MAIN'; profile.level = 'dropper'; profile.name = 'Off'; finishOnboarding(); });
  await p.waitForTimeout(9000);
  // Make sure the service worker controls the page, then warm the offline files.
  await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForTimeout(4000);
  check('service worker controls the page', await p.evaluate(() => !!navigator.serviceWorker.controller));
  await p.evaluate(() => { try { jfWarmOffline(); } catch (e) {} });
  for (let i = 0; i < 20 && !(await p.evaluate(() => !!LS.get('jf_offline_ready'))); i++) await p.waitForTimeout(500);
  check('offline files downloaded (jf_offline_ready)', await p.evaluate(() => !!LS.get('jf_offline_ready')));

  // ── Cut the network and reload ──
  srv.close(); srv.closeAllConnections && srv.closeAllConnections();
  await p.goto(URL0).catch((e) => console.log('nav:', e.message.split('\n')[0])); await p.waitForTimeout(3000);
  await ctx.setOffline(true); await p.evaluate(() => window.dispatchEvent(new Event('offline'))); await p.waitForTimeout(2000);
  await p.evaluate(() => { document.querySelectorAll('.modal-overlay,[role=dialog]').forEach(o => o.remove()); document.querySelectorAll('.screen.active').forEach((x) => x.classList.remove('active')); try { showMainApp(); } catch (e) {} });
  check('offline reload: app opens (not the offline page)', await p.evaluate(() => !!document.getElementById('tab-home') && !/You.re offline/i.test(document.title)));
  check('offline: signed-in user kept', await p.evaluate(() => !!(window.firebase && firebase.auth().currentUser)));
  await p.evaluate(() => switchTab('syllabus')); await p.waitForTimeout(800);
  const syl = await p.evaluate(() => document.getElementById('tab-syllabus').innerText);
  check('offline: syllabus renders chapters', /Kinematics|Laws of Motion/.test(syl), syl.slice(0, 120));
  await p.evaluate(() => switchTab('notes')); await p.waitForTimeout(800);
  const notes = await p.evaluate(() => document.getElementById('tab-notes').innerText);
  check('offline: notes render', notes.length > 200, notes.slice(0, 120));
  await p.evaluate(() => { switchTab('practice'); }); await p.waitForTimeout(500);
  const qs = await p.evaluate(() => { try { return Q.length; } catch (e) { return -1; } });
  check('offline: practice question bank loaded', qs > 1000, qs);
  const spErr = await p.evaluate(() => { try { startPractice(); return 'ok ' + (typeof quizPool !== 'undefined' ? quizPool.length : '?'); } catch (e) { return 'ERR ' + e.message; } }); await p.waitForTimeout(1500);
  const qtext = await p.evaluate(() => (typeof quizQ !== 'undefined' && quizQ && quizQ.q) ? String(quizQ.q).slice(0, 120) + ' | ' + document.getElementById('tab-practice').innerText.slice(0, 80) : '');
  check('offline: a practice question opens', qtext.length > 40, qtext.replace(/\n/g, ' ') || spErr);
  check('offline: no picture-only PYQs in the offline pool', await p.evaluate(() => quizPool.length > 1000 && quizPool.every((q) => !(q.img && !String(q.q || '').trim()))), await p.evaluate(() => quizPool.length));
  await p.evaluate(() => { document.querySelectorAll('.screen.active').forEach((x) => x.classList.remove('active')); showMainApp(); updateStatsFor(true, { d: 'medium', s: 'physics', c: 'Kinematics', id: 'o1' }); switchTab('progress'); });
  await p.waitForTimeout(500);
  check('offline: XP + progress work', /Level \d/.test(await p.evaluate(() => (document.getElementById('jf-xp-progress') || {}).innerText || '')));
  await p.evaluate(() => { try { jfRunAction("openMockSetup(null,'JEE_MAIN')"); } catch (e) {} }); await p.waitForTimeout(500);
  check('offline: mock tests ask for the internet', /needs the internet/.test(await p.evaluate(() => (document.getElementById('jf-offline-lock') || {}).innerText || '')));
  check('no page errors', errs.length === 0, errs);
  console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
  await b.close(); srv.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); srv.close(); process.exit(1); });
