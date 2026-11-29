/* v8.1 in-app Admin = owner home: key numbers + shortcuts into admin.html tabs; the 15k-question bank tools are
   folded away and load only when opened; students list loads only when opened; non-admins cannot open it.
   Run: NODE_PATH=$(npm root -g) node tools/e2e_owner.js */
const { chromium } = require('playwright'); const fs = require('fs');
const ROOT = require('path').join(__dirname, '..');
let fails = 0;
const check = (name, cond, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? ' ' + JSON.stringify(info).slice(0, 300) : '')); if (!cond) fails++; };
const DASH = { at: Date.now(), totalUsers: 1234, questionsToday: 560, byPlan: { free: 1200, basic: 20, pro: 14 }, dau: { '2026-11-28': 80, '2026-11-29': 95 }, reports: { open: 3 }, revenue: { razorpay: { amount: 1258200 } } };

(async () => {
  const b = await chromium.launch();
  async function run(email) {
    const api = [];
    const ctx = await b.newContext({ viewport: { width: 400, height: 860 } });
    await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com|razorpay\.com/, (r) => r.abort());
    await ctx.route(/firebasedatabase\.app|firebaseio\.com/, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: 'null' }));
    await ctx.route(/api\.jeeforge\.example/, (r) => { const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type,Authorization' };
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
      const u = new URL(r.request().url()); api.push(u.pathname);
      const J = (o) => r.fulfill({ headers: H, contentType: 'application/json', body: JSON.stringify(o) });
      if (u.pathname === '/plans') return r.fulfill({ headers: H, contentType: 'application/json', body: fs.readFileSync(ROOT + '/backend/plans.config.json') });
      if (u.pathname === '/admin/dashboard') return J(DASH);
      if (u.pathname === '/admin/users') return J({ users: [{ uid: 'u1', name: 'Riya', email: 'r@x.in', plan: 'free', questions: 10 }] });
      J({ allowed: true }); });
    await ctx.route(/^https:\/\/jeeforge\.test\//, (r) => { const u = new URL(r.request().url()); const f = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname);
      if (/vendor\/firebase\/firebase-app-compat/.test(f)) return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(ROOT + '/tools/fbmock.js', 'utf8') });
      if (/vendor\/firebase\//.test(f)) return r.fulfill({ contentType: 'text/javascript', body: '' });
      const fp = ROOT + f; if (!fs.existsSync(fp)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ body: fs.readFileSync(fp), contentType: f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'application/json' }); });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
    await p.goto('https://jeeforge.test/'); await p.waitForTimeout(1500);
    await p.click('#auth-new-btn'); await p.fill('#su-name', 'Owner'); await p.fill('#su-username', email); await p.fill('#su-password', 'goodpass123'); await p.fill('#su-confirm', 'goodpass123');
    await p.click('#su-btn'); await p.waitForTimeout(1500);
    await p.evaluate(() => { profile.exam = 'JEE_MAIN'; selectLevel('class12'); }); if (await p.$('#ob-look-around')) await p.click('#ob-look-around'); await p.waitForTimeout(2500);
    return { ctx, p, api, errs };
  }
  { const { ctx, p, api, errs } = await run('boss@x.com');
    await p.evaluate(() => openAdminPanel()); await p.waitForTimeout(800);
    const t = (await p.textContent('#jf-owner')).replace(/\s+/g, ' ');
    check('owner home: key numbers (students, active today, paid, revenue, open reports)', /1234 ?Students/.test(t) && /95 ?Active today/.test(t) && /34 ?Paid/.test(t) && /₹12,582/.test(t) && /3 ?Open reports/.test(t), t.slice(0, 200));
    check('owner home: shortcuts to dashboard tabs (testers, reports, students)', await p.evaluate(() => ['overview', 'testers', 'reports', 'students'].every((x) => document.querySelector('#jf-owner a[href="/admin.html#' + x + '"]'))));
    check('question bank folded away and NOT loaded (no 15k-row list)', await p.evaluate(() => !document.getElementById('adm-qbank').open && document.getElementById('adm-q-list').children.length === 0));
    check('students list not loaded until opened', !api.includes('/admin/users'));
    await p.click('#jf-owner-students > summary'); await p.waitForTimeout(600);
    check('students: opening the fold loads the list there', api.includes('/admin/users') && /Riya/.test(await p.textContent('#jf-owner-students')));
    await p.click('#adm-qbank > summary'); await p.waitForTimeout(1500);
    check('question bank: opening the fold loads the tools', await p.evaluate(() => document.getElementById('adm-q-list').children.length > 0 && document.getElementById('adm-total').textContent !== '—'));
    check('owner: no page errors', errs.length === 0, errs);
    await ctx.close(); }
  { const { ctx, p, api, errs } = await run('kid@x.com');
    await p.evaluate(() => openAdminPanel()); await p.waitForTimeout(500);
    check('not admin: screen does not open, nothing asked from the server', await p.evaluate(() => !document.getElementById('admin-screen').classList.contains('active')) && !api.includes('/admin/dashboard'));
    check('not admin: no page errors', errs.length === 0, errs);
    await ctx.close(); }
  await b.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
