/* v8.1 parent report on WhatsApp: (b) student "Send on WhatsApp" with this week's numbers (website + app),
   (a) parent opt-in card on parent.html (hidden when the server has no WhatsApp keys).
   Run: NODE_PATH=$(npm root -g) node tools/e2e_whatsapp.js */
const { chromium } = require('playwright'); const fs = require('fs');
const ROOT = require('path').join(__dirname, '..');
let fails = 0;
const check = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 300) : '')); if (!cond) fails++; };
const TOKEN = 'ab'.repeat(24);
const REPORT = { studentFirstName: 'Riya', targetExam: 'JEE_MAIN', targetYear: 2027, generatedAt: Date.now(), week: { questions: 40, correct: 30, minutes: 50, activeDays: 4, accuracy: 75, bySubject: {} }, daily: Array.from({ length: 7 }, (_, i) => ({ date: '2026-11-2' + (3 + i), questions: i * 2 })), overall: { questions: 300, accuracy: 70 }, streak: { days: 4 }, mocks: [], weakChapters: [], strongChapters: [], mistakeReasons: {} };

async function route(ctx, api, wa) {
  await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com|razorpay\.com/, (r) => r.abort());
  await ctx.route(/firebasedatabase\.app|firebaseio\.com/, (r) => { const u = r.request().url(); const fut = Date.now() + 50 * 864e5;
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: /\/plan\.json/.test(u) ? JSON.stringify({ plan: 'basic', term: 'exam_pass', planActivatedAt: Date.now(), planExpiresAt: fut }) : /\/addons\.json/.test(u) ? JSON.stringify({ parent: { term: 'exam_pass', expiresAt: fut, activatedAt: Date.now() } }) : 'null' }); });
  const apiRoute = (r) => { const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' };
    const u = new URL(r.request().url()); const p = u.pathname.replace(/^\/v1/, '');
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    api.push(p + ' ' + (r.request().postData() || ''));
    const J = (o, st) => r.fulfill({ status: st || 200, headers: H, contentType: 'application/json', body: JSON.stringify(o) });
    if (p === '/plans') return J(JSON.parse(fs.readFileSync(ROOT + '/backend/plans.config.json')));
    if (p === '/parent-report/view') return J(REPORT);
    if (p === '/parent-report/wa-status') return J(wa.enabled ? { enabled: true, optedIn: wa.optedIn, sendsAt: 'Sunday 7 pm' } : { enabled: false });
    if (p === '/parent-report/wa-optin') { const b = JSON.parse(r.request().postData()); if (!/^\d{10}$/.test(b.phone) || b.agree !== true) return J({ error: 'Enter a 10-digit Indian mobile number.' }, 400); wa.optedIn = true; return J({ optedIn: true }); }
    if (p === '/parent-report/wa-optout') { wa.optedIn = false; return J({ optedIn: false }); }
    if (p === '/parent-report/link') return J({ link: 'https://jeeforge.test/parent.html#t=' + TOKEN });
    if (p === '/profile/details') return J({ complete: true, details: { fullName: 'Riya Sharma', parentName: 'Asha', parentMobile: '9123456780', city: 'Kota' } });
    J({ allowed: true, ok: true }); };
  await ctx.route(/api\.jeeforge\.example/, apiRoute);
  await ctx.route(/^https:\/\/jeeforge\.test\//, (r) => { const u = new URL(r.request().url()); if (u.pathname.startsWith('/v1/')) return apiRoute(r);
    const f = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname);
    if (/vendor\/firebase\/firebase-app-compat/.test(f)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(ROOT + '/tools/fbmock.js', 'utf8') });
    if (/vendor\/firebase\//.test(f)) return r.fulfill({ contentType: 'text/javascript', body: '' });
    const fp = ROOT + f; if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' });
    const ct = f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'application/json';
    r.fulfill({ body: fs.readFileSync(fp), contentType: ct }); });
}

(async () => {
  const b = await chromium.launch(); const errs = [];
  // ── (a) parent page ──
  { const api = [], wa = { enabled: false, optedIn: false };
    const ctx = await b.newContext({ viewport: { width: 400, height: 860 } }); await route(ctx, api, wa);
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('https://jeeforge.test/parent.html#t=' + TOKEN); await p.waitForTimeout(800);
    check('parent page: report shown', /Riya's week/.test(await p.textContent('#out')));
    check('parent page: no WhatsApp card when the server has no WhatsApp keys', (await p.textContent('#wa')).trim() === '');
    wa.enabled = true; await p.reload(); await p.waitForTimeout(800);
    check('parent page: WhatsApp opt-in card (number + consent tick + STOP note)', await p.isVisible('#wa-f') && /STOP/.test(await p.textContent('#wa')) && /Sunday 7 pm/.test(await p.textContent('#wa')));
    await p.fill('#wa-p', '12345'); await p.check('#wa-a'); await p.click('#wa-f button'); await p.waitForTimeout(400);
    check('parent page: bad number shows the server message', /10-digit/.test(await p.textContent('#wa-m')));
    await p.fill('#wa-p', '9876543210'); await p.click('#wa-f button'); await p.waitForTimeout(600);
    const oi = api.find((x) => /^\/parent-report\/wa-optin .*9876543210/.test(x));
    check('parent page: opt-in sends token + number + agree:true', !!oi && oi.includes(TOKEN) && /"agree":true/.test(oi));
    check('parent page: after opt-in shows "every Sunday 7 pm" + Stop button', await p.isVisible('#wa-off'));
    await p.click('#wa-off'); await p.waitForTimeout(500);
    check('parent page: Stop → opted out, form back', api.some((x) => x.startsWith('/parent-report/wa-optout')) && await p.isVisible('#wa-f'));
    await ctx.close(); }
  // ── (b) student: Send on WhatsApp, website and app ──
  for (const app of [false, true]) {
    const api = [], wa = { enabled: true, optedIn: false };
    const ctx = await b.newContext({ viewport: { width: 412, height: 900 } }); await route(ctx, api, wa);
    if (app) await ctx.addInitScript(() => { window.JFNativeBridge = { onmessage: null, postMessage(s) { const m = JSON.parse(s); setTimeout(() => this.onmessage && this.onmessage({ data: JSON.stringify({ id: m.id, ok: true, result: m.cmd === 'hello' ? { versionCode: 7, billing: true, browserSignIn: true, reminder: { on: false } } : true }) }), 5); } }; });
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
    await p.goto('https://jeeforge.test/' + (app ? '?src=app' : '')); await p.waitForTimeout(2000);
    await p.click('#auth-more-btn'); await p.click('#tab-signup'); await p.fill('#su-name', 'Riya Sharma'); await p.fill('#su-username', 'wa' + (app ? 'app' : 'web')); await p.fill('#su-password', 'goodpass123'); await p.fill('#su-confirm', 'goodpass123');
    await p.click('#signup-form .auth-btn'); await p.waitForTimeout(1500);
    await p.evaluate(() => { profile.exam = 'JEE_MAIN'; selectLevel('class12'); }); if (await p.$('#ob-look-around')) await p.click('#ob-look-around'); await p.waitForTimeout(2000);
    await p.evaluate(() => { const d = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10); LS.set('jf_activity', { [d]: { q: 20, c: 15, ms: 600000 } }); LS.set('jf_parent_link', 'https://jeeforge.test/parent.html#t=' + 'ab'.repeat(24)); window.__open = []; window.open = (u) => { window.__open.push(u); }; try { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); } catch (e) {} });
    await p.evaluate(async () => { await refreshPlanFromServer(); switchTab('profile'); renderProfile(); await jfRenderParentCorner(); }); await p.waitForTimeout(800);
    const corner = (await p.textContent('#parent-corner')).replace(/\s+/g, ' ');
    const L = app ? 'app' : 'website';
    check(L + ': parent corner has "Send on WhatsApp"', /Send on WhatsApp/.test(corner), corner.slice(0, 200));
    check(L + ': "Ask a parent to pay" ' + (app ? 'hidden in the app' : 'still on the website'), app ? !/Ask a parent to pay/.test(corner) : /Ask a parent to pay/.test(corner));
    await p.evaluate(() => jfShareParentLink()); await p.waitForTimeout(300);
    const sent = await p.evaluate(() => (window.__open || [])[0] || ''); const text = decodeURIComponent(sent.split('text=')[1] || '');
    check(L + ': WhatsApp message has this week\'s numbers and the link', /^https:\/\/wa\.me\//.test(sent) && /20 questions, 75% correct, studied 1 of 7 days/.test(text) && /parent\.html#t=/.test(text), text);
    if (!app) check('website: message goes to the parent number from student details', /wa\.me\/919123456780/.test(sent), sent.slice(0, 40));
    await ctx.close();
  }
  check('no page errors', errs.length === 0, errs);
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
