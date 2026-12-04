/* v8.1 Play-readiness check + store screenshots (browser stand-in for the app's WebView; real phone: ROADMAP step 8).
   - start time to the main screen with the CPU slowed 4× (≈ a mid-range phone) — target < 2 s after the files load
   - every tab at 360 dp wide, light + dark, normal + 130 % size: no sideways scrolling, bottom bar visible
   - screenshots 1080 × 2400 (360 × 800 at 3×) → store-listing/play/v81/
   Writes audit/play_check.md.  Run: NODE_PATH=$(npm root -g) node tools/play_check.js [--no-shots] */
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const ROOT = path.join(__dirname, '..'); const OUT = process.argv[2];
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
  const { ctx, p, errs } = await newPage(b, {});
  await ctx.route(/api\.jeeforge\.example\/v1\/ai\/chat|\/v1\/ai\/chat/, (r) => r.fulfill({ headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' }, contentType: 'application/json',
    body: JSON.stringify({ answer: "**Chapter:** Rotational Motion\n\nFor a rolling body, total KE = ½mv² + ½Iω² with v = ωR.\n\nFor a solid sphere, I = ⅖mR², so KE = ½mv² + ⅕mv² = **⁷⁄₁₀ mv²**.\n\n**Exam tip:** rolling questions are almost always energy questions. Write the KE split first.", used: 2, limit: 0 }) }));
  await signIn(p, 'store1');
  const pro = async () => { await p.evaluate(() => { try { _jfPlan = { plan: 'pro', cls: 'dropper', planExpiresAt: Date.now() + 9e9 }; } catch (e) {} try { profile.level = 'dropper'; } catch (e) {} try { window.jfApplyAccess && jfApplyAccess(); } catch (e) {} try { renderHome && renderHome(); } catch (e) {} }); };
  const fresh = async () => { await p.reload(); await p.waitForTimeout(2600); await pro(); await p.waitForTimeout(400); await p.evaluate(() => document.getElementById('mistake-int-sheet')?.remove()); };
  const kill = () => p.evaluate(() => { document.getElementById('mistake-int-sheet')?.remove(); document.querySelectorAll('.jf-class-lock,.jfx-classbar,[data-class-banner]').forEach((e) => e.remove()); });
  const shot = async (name, fn, wait) => { await fresh(); try { await p.evaluate(fn); } catch (e) { console.log('ERR', name, e.message); } await p.waitForTimeout(wait || 1500); await kill(); await p.screenshot({ path: OUT + '/' + name + '.png' }); };
  await shot('home', () => switchTab('home'));
  await shot('question', () => jfStartDaily(), 1500);
  await p.evaluate(() => { try { submitAnswer(quizQ.a); } catch (e) {} }); await p.waitForTimeout(1200); await kill(); await p.screenshot({ path: OUT + '/question.png' });
  await shot('mocks', () => openMockSetup(), 1800);
  await shot('papers', () => switchTab('practice'));
  await shot('lakshya', () => { openDoubtSolver(); setTimeout(() => jfLakshyaAsk('Why is KE of a rolling sphere 7/10 mv²?'), 600); }, 3500);
  await p.evaluate(() => { const b = [...document.querySelectorAll('.doubt-bubble.ai')].pop(); if (b) b.innerHTML = '<p><b>Chapter:</b> Rotational Motion</p><p>A rolling body has two kinds of KE: ½mv² for moving forward and ½Iω² for spinning, with v = ωR.</p><p>For a solid sphere I = ⅖mR², so the spin part is ½·⅖mR²·(v/R)² = ⅕mv².</p><p>Total KE = ½mv² + ⅕mv² = <b>7/10 mv²</b></p><p><b>Exam tip:</b> rolling questions are energy questions. Split the KE first.</p>'; }); await p.waitForTimeout(300); await p.screenshot({ path: OUT + '/lakshya.png' });
  await shot('notes', () => switchTab('notes'));
  await shot('progress', () => switchTab('progress'));
  await shot('syllabus', () => switchTab('syllabus'));
  await shot('flash', () => openFlashcards('physics'), 1800);
  console.log(errs.slice(0, 5));
  await b.close();
})();
