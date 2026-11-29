/* v8.1 Play-readiness check + store screenshots (browser stand-in for the app's WebView; real phone: ROADMAP step 8).
   - start time to the main screen with the CPU slowed 4× (≈ a mid-range phone) — target < 2 s after the files load
   - every tab at 360 dp wide, light + dark, normal + 130 % size: no sideways scrolling, bottom bar visible
   - screenshots 1080 × 2400 (360 × 800 at 3×) → store-listing/play/v81/
   Writes audit/play_check.md.  Run: NODE_PATH=$(npm root -g) node tools/play_check.js [--no-shots] */
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const ROOT = path.join(__dirname, '..'); const OUT = path.join(ROOT, 'store-listing', 'play', 'v81');
const shots = !process.argv.includes('--no-shots');
const rows = []; let fails = 0;
const check = (name, cond, info) => { rows.push([name, !!cond, info == null ? '' : String(info)]); console.log((cond ? 'PASS ' : 'FAIL ') + name + (info != null ? ' ' + info : '')); if (!cond) fails++; };

async function newPage(b, opts) {
  const ctx = await b.newContext(Object.assign({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, opts));
  await ctx.addInitScript(() => { window.JFNativeBridge = { onmessage: null, postMessage(s) { const m = JSON.parse(s); setTimeout(() => this.onmessage && this.onmessage({ data: JSON.stringify({ id: m.id, ok: true, result: m.cmd === 'hello' ? { versionCode: 7, versionName: '8.1.0', billing: true, browserSignIn: true, reminder: { on: false } } : m.cmd === 'products' ? [] : true }) }), 5); } }; });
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
    const ct = f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.json') ? 'application/json' : f.endsWith('.woff2') ? 'font/woff2' : f.endsWith('.png') ? 'image/png' : f.endsWith('.webp') ? 'image/webp' : 'application/octet-stream';
    r.fulfill({ body: fs.readFileSync(fp), contentType: ct }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
  return { ctx, p, errs };
}
async function signIn(p, user) {
  await p.goto('https://jeeforge.test/?src=app'); await p.waitForTimeout(1500);
  await p.click('#auth-more-btn'); await p.click('#tab-signup'); await p.fill('#su-name', 'Riya Sharma'); await p.fill('#su-username', user); await p.fill('#su-password', 'goodpass123'); await p.fill('#su-confirm', 'goodpass123');
  await p.click('#signup-form .auth-btn'); await p.waitForTimeout(1500);
  await p.evaluate(() => { profile.exam = 'JEE_MAIN'; selectLevel('class12'); }); if (await p.$('#ob-look-around')) await p.click('#ob-look-around'); await p.waitForTimeout(2000);
  // a little history so screens are not empty
  await p.evaluate(() => { for (let i = 0; i < 12; i++) { try { startPractice('medium'); submitAnswer(i % 3 ? quizQ.a : (quizQ.a + 1) % 4); } catch (e) {} } });
}

(async () => {
  const b = await chromium.launch();
  // ── start time, CPU 4× slower ──
  { const { ctx, p } = await newPage(b, { deviceScaleFactor: 1 });
    await signIn(p, 'speed1');
    const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const t0 = Date.now(); await p.reload(); await p.waitForFunction(() => { const m = document.getElementById('main-app'); return m && getComputedStyle(m).display !== 'none'; }, null, { timeout: 20000 });
    const ms = Date.now() - t0;
    check('start: main screen shown, CPU 4× slower (files local, as from the APK)', ms < 2000, ms + ' ms');
    await ctx.close(); }
  // ── layout: 360 dp, light/dark, 100 %/130 % ──
  const TABS = ['home', 'practice', 'syllabus', 'notes', 'progress', 'profile'];
  for (const dark of [false, true]) for (const zoom of [1, 1.3]) {
    const { ctx, p, errs } = await newPage(b, { colorScheme: dark ? 'dark' : 'light', deviceScaleFactor: 1 });
    await signIn(p, 'lay' + (dark ? 'd' : 'l') + Math.round(zoom * 100));
    if (dark) await p.evaluate(() => { try { if (!document.documentElement.classList.contains('dark') && typeof toggleDark === 'function') toggleDark(); } catch (e) {} });
    if (zoom !== 1) await p.addStyleTag({ content: 'html{zoom:' + zoom + '}' });
    const bad = [];
    for (const t of TABS) {
      await p.evaluate((t) => switchTab(t), t); await p.waitForTimeout(350);
      const r = await p.evaluate(() => { const nav = document.querySelector('.bottom-nav'); const nr = nav && nav.getBoundingClientRect(); return { over: document.documentElement.scrollWidth - document.documentElement.clientWidth, nav: !!nr && nr.bottom <= innerHeight + 1 && nr.height > 20 }; });
      if (r.over > 2 || !r.nav) bad.push(t + (r.over > 2 ? ' scrolls sideways ' + r.over + 'px' : '') + (!r.nav ? ' bottom bar hidden' : ''));
    }
    check('layout 360 dp · ' + (dark ? 'dark' : 'light') + ' · text ' + Math.round(zoom * 100) + ' %: every tab fits, bottom bar visible', bad.length === 0, bad.join('; ') || undefined);
    check('layout ' + (dark ? 'dark' : 'light') + ' ' + Math.round(zoom * 100) + ' %: no page errors', errs.length === 0, errs[0]);
    await ctx.close();
  }
  // ── back button on every screen (the page side of Android Back) ──
  { const { ctx, p } = await newPage(b, { deviceScaleFactor: 1 });
    await signIn(p, 'back1');
    const res = [];
    for (const open of ['openMistakeBook()', 'jfOpenTopicPicker()', 'jfOpenTestPicker()', 'openPYQScreen()', "switchTab('profile')"]) {
      await p.evaluate((o) => { try { eval(o); } catch (e) {} }, open); await p.waitForTimeout(700);
      const r = await p.evaluate(() => (window.jfNativeBack ? window.jfNativeBack() : 'none'));
      res.push(open + '→' + r);
    }
    check('back: each screen is closed by Back (jfNativeBack returns true)', res.every((x) => /→true$/.test(x)), res.join(' · '));
    await ctx.close(); }
  // ── screenshots ──
  if (shots) {
    fs.mkdirSync(OUT, { recursive: true });
    const { ctx, p } = await newPage(b, {});
    await signIn(p, 'shots1');
    const snap = async (name, fn) => { await p.evaluate(fn); await p.waitForTimeout(900); await p.screenshot({ path: path.join(OUT, name + '.png') }); };
    await snap('01-home', () => switchTab('home'));
    await snap('02-practice', () => switchTab('practice'));
    await snap('03-question', () => jfStartDaily());
    await p.evaluate(() => { try { exitQuiz(); } catch (e) {} }); await p.reload(); await p.waitForTimeout(2000);
    await snap('04-chapters-topics', () => jfOpenTopicPicker('physics'));
    await p.evaluate(() => { const d = document.querySelector('#jfx-topic details.jfx-topics'); if (d) d.open = true; }); await p.waitForTimeout(300); await p.screenshot({ path: path.join(OUT, '04-chapters-topics.png') });
    await p.evaluate(() => { const o = document.getElementById('jfx-topic'); if (o) o.remove(); });
    await snap('05-tests', () => jfOpenTestPicker());
    await p.evaluate(() => { const o = document.getElementById('jfx-testpick'); if (o) o.remove(); });
    await snap('06-progress', () => switchTab('progress'));
    await snap('07-syllabus', () => switchTab('syllabus'));
    await snap('08-notes', () => switchTab('notes'));
    const files = fs.readdirSync(OUT).filter((f) => f.endsWith('.png'));
    check('screenshots: ' + files.length + ' PNGs at 1080 × 2400 in store-listing/play/v81/', files.length === 8);
    await ctx.close();
  }
  await b.close();
  fs.writeFileSync(path.join(ROOT, 'audit', 'play_check.md'), '# Play-readiness check (v8.1)\n\n`node tools/play_check.js` on ' + new Date().toISOString().slice(0, 10) +
    '. Browser (Chromium) stand-in for the app WebView: 360 × 800 dp; CPU 4× slower for the start time; "130 %" = whole page zoomed to 130 % (stricter than Android text size, which scales only text). Real phone: `ROADMAP.md` step 8.\n\n| Check | Result | Detail |\n|---|---|---|\n' +
    rows.map((r) => '| ' + r[0] + ' | ' + (r[1] ? '✅' : '❌') + ' | ' + String(r[2]).replace(/\|/g, '/') + ' |').join('\n') + '\n');
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
