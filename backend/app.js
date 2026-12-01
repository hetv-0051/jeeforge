'use strict';
/** Express app factory. server.js wires real deps; tests wire fakes. */
const crypto = require('crypto');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const P = require('./lib/plans');
const { createBilling, HttpError } = require('./lib/billing');
const { createUsage, cleanChat } = require('./lib/usage');
const { createConsent } = require('./lib/consent');
const { createDetails } = require('./lib/details');
const { createParentReport } = require('./lib/parentreport');
const { createPyqSol } = require('./lib/pyqsol');
const { createAdmin } = require('./lib/admin');
const { createReminders } = require('./lib/remind');
const { createPlay } = require('./lib/play');
const { createAppAuth } = require('./lib/appauth');
const { createWhatsApp } = require('./lib/whatsapp');
const { createStudentClass } = require('./lib/studentclass');
const { createTesters } = require('./lib/testers');

function safeEqual(a, b) {
  const A = Buffer.from(String(a)), B = Buffer.from(String(b));
  return A.length === B.length && crypto.timingSafeEqual(A, B);
}

/** v7.6: never write tokens, emails, phone numbers or long ids to logs (client reports are untrusted text). */
function scrubLog(v) {
  return String(v)
    .replace(/eyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]*/g, '[token]')
    .replace(/([?&](auth|token|key|code|t|access_token|id_token)=)[^&\s#]+/gi, '$1[x]')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]')
    .replace(/\+?\d[\d\s-]{8,}\d/g, '[number]')
    .replace(/\b[A-Za-z0-9_-]{32,}\b/g, '[id]');
}

function createApp(deps) {
  const {
    db, auth, rzp, config, now = () => Date.now(), log = console,
    env: {
      ALLOWED_ORIGINS = '', RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET,
      GROQ_API_KEY, AI_MODEL = 'llama-3.3-70b-versatile', AI_VISION_MODEL = '', PUBLIC_SITE_URL = '',
      PLAY_SERVICE_ACCOUNT_JSON = '', PLAY_RTDN_TOKEN = ''
    } = {},
    env: rawEnv = {},
    serviceAccount = null,
    fetchImpl = (...a) => fetch(...a)
  } = deps;
  const billing = createBilling({ db, rzp, config, now, log });
  const usage = createUsage({ db, config, now });
  const mailer = deps.mailer || require('./lib/mail').createMailer(rawEnv);   // v8.2.3 parent consent by email
  const consent = createConsent({ db, now, publicSiteUrl: PUBLIC_SITE_URL, mailer });
  const details = createDetails({ db, now });
  const parentReport = createParentReport({ db, config, now, publicSiteUrl: PUBLIC_SITE_URL });
  const reminders = createReminders({ db, now, siteUrl: PUBLIC_SITE_URL });   // v7.9 daily reminder (sending: netlify/functions/remind.js)
  const adminSvc = createAdmin({ db, config, now });
  // v8.0 Google Play Billing (Android app). Its own service account if given, else the Firebase one (add it in Play Console).
  let playSa = serviceAccount;
  try { if (PLAY_SERVICE_ACCOUNT_JSON) playSa = JSON.parse(PLAY_SERVICE_ACCOUNT_JSON); } catch (e) { log.error('PLAY_SERVICE_ACCOUNT_JSON is not valid JSON'); }
  const play = createPlay({ db, config, now, fetchImpl, serviceAccount: playSa, log, sandbox: rawEnv.PLAY_SANDBOX === 'on' });   // v8.1 test-APK purchases
  const appAuth = createAppAuth({ db, auth, now });
  const wa = createWhatsApp({ db, config, now, env: rawEnv, fetchImpl, publicSiteUrl: PUBLIC_SITE_URL, log });   // v8.1 weekly parent report on WhatsApp   // v8.1 app Google sign-in fallback (Chrome Custom Tab)
  const pyqSol = createPyqSol({ db, now, fetchImpl, siteUrl: PUBLIC_SITE_URL, apiKey: GROQ_API_KEY, model: AI_VISION_MODEL || undefined });
  const DETAILS_NEEDED = { status: 428, error: 'Fill in student details before buying', code: 'details_required' };
  const send = (res, r) => (r && r.status ? res.status(r.status).json({ error: r.error }) : res.json(r));

  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet());
  const origins = ALLOWED_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);
  app.use(cors({
    origin: (origin, cb) => cb(null, !origin || origins.includes(origin)),
    methods: ['POST', 'GET'],
    allowedHeaders: ['Content-Type', 'Authorization']
  }));

  const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

  // v8.1 webhooks get their own limiter (they come before the general one): 300 per minute per sender IP.
  const hookLimit = rateLimit({ windowMs: 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false });
  // v8.1 WhatsApp Cloud API webhook (Meta): GET = verification, POST = inbound messages (STOP). Raw body for the signature.
  app.get('/whatsapp/webhook', hookLimit, (req, res) => { const r = wa.verify(req.query || {}); if (r.status) return res.status(r.status).end(); res.type('text/plain').send(r.challenge); });
  app.post('/whatsapp/webhook', hookLimit, express.raw({ type: 'application/json', limit: '200kb' }), wrap(async (req, res) => {
    if (!wa.signatureOk(req.body, req.get('x-hub-signature-256'))) return res.status(403).end();
    let body = {}; try { body = JSON.parse(req.body.toString('utf8')); } catch (e) { return res.status(400).end(); }
    res.json(await wa.inbound(body));
  }));

  // Webhook needs the raw body for its signature – register BEFORE express.json().
  app.post('/razorpay-webhook', hookLimit, express.raw({ type: 'application/json', limit: '100kb' }), wrap(async (req, res) => {
    if (!RAZORPAY_WEBHOOK_SECRET) return res.status(503).end();
    const expected = crypto.createHmac('sha256', RAZORPAY_WEBHOOK_SECRET).update(req.body).digest('hex');
    if (!safeEqual(req.get('x-razorpay-signature') || '', expected)) return res.status(400).end();
    let event; try { event = JSON.parse(req.body.toString('utf8')); } catch (e) { return res.status(400).end(); }
    // v8.1 replay window: ignore signed events older than 3 days (Razorpay retries for 24 h), and each event id once.
    if (Number(event.created_at) && now() / 1000 - Number(event.created_at) > 3 * 86400) return res.json({ ok: true, result: 'too_old' });
    const evId = String(req.get('x-razorpay-event-id') || '').replace(/[^A-Za-z0-9_]/g, '').slice(0, 64);
    if (evId) {
      const seen = await db.ref(`webhookEvents/${evId}`).transaction((cur) => (cur ? undefined : { at: now(), type: String(event.event || '').slice(0, 40) }));
      if (!seen.committed) return res.json({ ok: true, result: 'duplicate' });
    }
    const r = await billing.handleWebhook(event);
    res.json({ ok: true, result: r.result });
  }));

  app.use(express.json({ limit: '32kb' }));
  // v8.2.3: the per-IP limit is keyed on the address Netlify saw (x-nf-client-connection-ip, set by Netlify, not the
  // client) and is wider: many students share one IP (school Wi-Fi, mobile-network NAT), and 60 a minute for all of
  // them made the app show "today's free questions are done" to everyone. Signed-in routes add per-account limits.
  const clientIp = (req) => String(req.get('x-nf-client-connection-ip') || req.ip || '');
  app.use(rateLimit({ windowMs: 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false, keyGenerator: clientIp,
    message: { error: 'Too many requests. Wait a minute.', code: 'rate_limited' } }));

  const requireUser = wrap(async (req, res, next) => {
    const m = /^Bearer (.+)$/.exec(req.get('authorization') || '');
    if (!m) return res.status(401).json({ error: 'Sign in required' });
    try { req.user = await auth.verifyIdToken(m[1], true); }
    catch (e) { return res.status(401).json({ error: 'Session expired. Sign in again.' }); }
    next();
  });

  const body = (req) => ({
    planId: String((req.body || {}).planId || '').toLowerCase(),
    term: String((req.body || {}).term || 'monthly').toLowerCase()
  });

  app.get('/health', (req, res) => res.json({ ok: true }));

  // Client error reports: no auth, no personal data, tight rate limit.
  app.post('/log', rateLimit({ windowMs: 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false }), (req, res) => {
    const b = req.body || {};
    const clip = (v, n) => scrubLog(String(v == null ? '' : v).replace(/[\r\n]+/g, ' ')).slice(0, n);
    log.error('[client]', clip(b.v, 10), clip(b.msg, 300), clip(b.src, 120) + ':' + (parseInt(b.line, 10) || 0), clip(b.ua, 60));
    res.status(204).end();
  });

  // v8.1 Android app: Google sign-in through Chrome (when the phone's account picker fails). See lib/appauth.js.
  const appAuthLimit = rateLimit({ windowMs: 10 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });
  app.post('/auth/app-code', appAuthLimit, requireUser, wrap(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    send(res, await appAuth.issueCode(req.user.uid, (req.body || {}).nonce));
  }));
  app.post('/auth/app-exchange', appAuthLimit, wrap(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const b = req.body || {};
    send(res, await appAuth.exchange(b.code, b.nonce));
  }));

  app.get('/plans', (req, res) => {
    res.set('Cache-Control', 'public, max-age=300');
    res.json(P.publicConfig(config, now()));
  });

  app.post('/quote', requireUser, wrap(async (req, res) => {
    const { planId, term } = body(req);
    const q = await billing.quoteFor(req.user.uid, planId, term);
    res.json({ amount: q.amount, listAmount: q.listAmount, credit: q.credit, kind: q.kind });
  }));

  app.post('/create-order', requireUser, wrap(async (req, res) => {
    const { planId, term } = body(req);
    if (!(await details.isComplete(req.user.uid))) return res.status(428).json(DETAILS_NEEDED);
    const o = await billing.createOrder(req.user.uid, planId, term);
    res.json({ ...o, keyId: RAZORPAY_KEY_ID });
  }));

  app.post('/verify-payment', requireUser, wrap(async (req, res) => {
    const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: sig } = req.body || {};
    if (!orderId || !paymentId || !sig) return res.status(400).json({ error: 'Missing fields' });
    const expected = crypto.createHmac('sha256', RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');
    if (!safeEqual(expected, sig)) return res.status(400).json({ error: 'Signature mismatch' });
    const r = await billing.verifyAndFulfill(req.user.uid, orderId, paymentId);
    res.status(r.pending ? 202 : 200).json(r);
  }));

  // v8.0 Google Play purchase from the Android app → plan (server checks the token with Google).
  const playLimit = rateLimit({ windowMs: 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });
  app.post('/play/verify', requireUser, playLimit, wrap(async (req, res) => {
    try { res.json(await play.verify(req.user.uid, req.body || {})); }
    catch (e) { if (e.status) return res.status(e.status).json({ error: e.message, code: e.code }); throw e; }
  }));
  // Play Real-time developer notifications (Pub/Sub push subscription URL: <site>/v1/play/rtdn?token=<PLAY_RTDN_TOKEN>).
  app.post('/play/rtdn', hookLimit, wrap(async (req, res) => {
    if (!PLAY_RTDN_TOKEN || !safeEqual(String(req.query.token || ''), PLAY_RTDN_TOKEN)) return res.status(403).json({ error: 'Forbidden' });
    res.json(await play.rtdn(req.body));
  }));

  app.post('/trial', requireUser, wrap(async (req, res) => {
    res.json(await billing.startTrial(req.user.uid));
  }));

  app.post('/parent-link', requireUser, wrap(async (req, res) => {
    const { planId, term } = body(req);
    const d = await details.get(req.user.uid);
    if (!(await details.isComplete(req.user.uid))) return res.status(428).json(DETAILS_NEEDED);
    if (!(await details.parentReady(req.user.uid))) return res.status(428).json({ status: 428, error: "Add your parent's name and mobile first", code: 'parent_required' });
    res.json(await billing.createParentLink(req.user.uid, planId, term, { name: d.parentName, mobile: d.parentMobile, email: d.parentEmail }));
  }));

  // ── Student details (asked once before the first purchase) ──
  app.get('/profile/details', requireUser, wrap(async (req, res) => {
    const age = (await db.ref(`users/${req.user.uid}/age`).get()).val();
    res.json({ details: await details.get(req.user.uid), complete: await details.isComplete(req.user.uid), known: { email: req.user.email || '', dob: age ? age.dob : '' } });
  }));
  app.post('/profile/details', requireUser, wrap(async (req, res) => {
    const r = await details.save(req.user.uid, req.body);
    if (r.status) return res.status(r.status).json({ error: r.error, fields: r.fields });
    res.json(r);
  }));

  // ── Parent progress link (read-only, no parent login) ──
  app.get('/parent-report/status', requireUser, wrap(async (req, res) => res.json(await parentReport.status(req.user.uid))));
  app.post('/parent-report/link', requireUser, wrap(async (req, res) => send(res, await parentReport.createLink(req.user.uid))));
  app.post('/parent-report/revoke', requireUser, wrap(async (req, res) => res.json(await parentReport.revoke(req.user.uid))));
  app.post('/parent-report/view', rateLimit({ windowMs: 15 * 60 * 1000, limit: 60 }), wrap(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    send(res, await parentReport.view((req.body || {}).token));
  }));

  // v8.1 WhatsApp weekly report: the PARENT opts in on the report page (token from their link). See lib/whatsapp.js.
  const waLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });
  app.post('/parent-report/wa-status', waLimit, wrap(async (req, res) => { res.set('Cache-Control', 'no-store'); send(res, await wa.status((req.body || {}).token)); }));
  app.post('/parent-report/wa-optin', waLimit, wrap(async (req, res) => { const b = req.body || {}; send(res, await wa.optIn(b.token, b.phone, b.agree)); }));
  app.post('/parent-report/wa-optout', waLimit, wrap(async (req, res) => { send(res, await wa.optOut((req.body || {}).token)); }));

  // ── Owner admin (claim admin) = everything; partner (claim role:'partner') = counts only ──
  const isAdmin = (req) => req.user && req.user.admin === true;
  const isTeam = (req) => isAdmin(req) || (req.user && req.user.role === 'partner');
  app.get('/admin/users', requireUser, wrap(async (req, res) => {
    if (!isAdmin(req)) return res.status(403).json({ error: 'Admin only' });
    res.set('Cache-Control', 'no-store'); res.json(await adminSvc.users());
  }));
  app.get('/admin/users.csv', requireUser, wrap(async (req, res) => {
    if (!isAdmin(req)) return res.status(403).json({ error: 'Admin only' });
    res.set({ 'Cache-Control': 'no-store', 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="jeeforge-students.csv"' });
    res.send('\ufeff' + await adminSvc.csv());
  }));
  app.get('/admin/summary', requireUser, wrap(async (req, res) => {
    if (!isTeam(req)) return res.status(403).json({ error: 'Team only' });
    res.set('Cache-Control', 'no-store'); res.json(await adminSvc.summary());
  }));

  // v7.7 Owner/tester access: admin grants a plan to an account for N days (written server-side, like a payment).
  app.post('/admin/grant-plan', requireUser, wrap(async (req, res) => {
    if (!isAdmin(req)) return res.status(403).json({ error: 'Admin only' });
    const { email, uid: rawUid, plan, days } = req.body || {};
    const d = Math.floor(Number(days));
    if (!['free', 'basic', 'pro', 'max'].includes(plan) || !(d >= 1 && d <= 3660)) return res.status(400).json({ error: 'plan must be free|basic|pro|max and days 1–3660' });
    let uid = typeof rawUid === 'string' && /^[A-Za-z0-9_-]{6,128}$/.test(rawUid) ? rawUid : null;
    if (!uid && typeof email === 'string' && email.length < 200) { try { uid = (await auth.getUserByEmail(email.trim().toLowerCase())).uid; } catch (e) { uid = null; } }
    if (!uid) return res.status(404).json({ error: 'No account with that email' });
    const t = now();
    const record = plan === 'free' ? { plan: 'free', planExpiresAt: 0, revokedAt: t, grantedBy: req.user.uid }
      : { plan, term: 'grant', planActivatedAt: t, planExpiresAt: t + d * 86400000, grantedBy: req.user.uid, amountPaid: 0 };
    await db.ref(`users/${uid}/plan`).set(record);
    await adminSvc.audit(req.user.uid, plan === 'free' ? 'plan.revoke' : 'plan.grant', uid, { plan, days: plan === 'free' ? 0 : d });
    log.info && log.info('[admin] plan granted', plan, d);
    res.json({ ok: true, uid, plan: record });
  }));

  // v8.1 admin dashboard (/admin.html). Every route checks the admin claim on the server; writes go to adminLog/.
  const adminOnly = (req, res) => { if (!isAdmin(req)) { res.status(403).json({ error: 'Admin only' }); return false; } res.set('Cache-Control', 'no-store'); return true; };
  const adminLimit = rateLimit({ windowMs: 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => 'a:' + ((req.user && req.user.uid) || req.ip) });
  // v8.1 testers (lib/testers.js): Pro for everyone on the owner's tester email list + test tools; real Play test purchases.
  const testers = createTesters({ db, config, now, envEmails: [rawEnv.TESTER_EMAILS || ''].concat(rawEnv.TESTER_EMAILS_ONLY_ENV === '1' ? [] : (require('./testers.config.json').emails || [])).join(','), max: Number(rawEnv.TEST_MAX) || 200, auth, push: deps.push || null, audit: (by, a, tg, d) => adminSvc.audit(by, a, tg, d) });
  const testLimit = rateLimit({ windowMs: 10 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });
  app.post('/test/pro', testLimit, requireUser, wrap(async (req, res) => { res.set('Cache-Control', 'no-store'); send(res, await testers.claimPro(req.user)); }));
  app.post('/test/plan', testLimit, requireUser, wrap(async (req, res) => { const b = req.body || {}; send(res, await testers.setPlan(req.user.uid, String(b.plan || ''), b.clearAddons === true)); }));
  app.get('/admin/testers', requireUser, adminLimit, wrap(async (req, res) => { if (!adminOnly(req, res)) return; res.json({ ...(await testers.list()), sandbox: rawEnv.PLAY_SANDBOX === 'on' }); }));
  app.post('/admin/testers/add', requireUser, adminLimit, wrap(async (req, res) => { if (!adminOnly(req, res)) return; send(res, await testers.addEmail(req.user.uid, (req.body || {}).email)); }));
  app.post('/admin/testers/accounts', requireUser, adminLimit, wrap(async (req, res) => { if (!adminOnly(req, res)) return; send(res, await testers.createAccounts(req.user.uid, (req.body || {}).names)); }));
  app.post('/admin/testers/message', requireUser, adminLimit, wrap(async (req, res) => { if (!adminOnly(req, res)) return; send(res, await testers.setMessage(req.user.uid, req.body)); }));
  app.post('/test/feedback', requireUser, wrap(async (req, res) => send(res, await testers.feedback(req.user.uid, req.body))));
  app.post('/admin/testers/password', requireUser, adminLimit, wrap(async (req, res) => { if (!adminOnly(req, res)) return; send(res, await testers.resetPassword(req.user.uid, String((req.body || {}).uid || ''))); }));
  // First admin without a script: the owner's VERIFIED email in env OWNER_EMAILS (Netlify) → admin claim, once.
  app.post('/admin/claim-owner', requireUser, adminLimit, wrap(async (req, res) => {
    const owners = String(rawEnv.OWNER_EMAILS || '').split(',').concat(rawEnv.OWNER_EMAILS_ONLY_ENV === '1' ? [] : (require('./owner.config.json').ownerEmails || [])).map((e) => String(e).trim().toLowerCase()).filter(Boolean);
    const email = String(req.user.email || '').toLowerCase();
    if (!owners.length || !email || req.user.email_verified !== true || !owners.includes(email)) return res.status(403).json({ error: 'This account is not in OWNER_EMAILS (and verified)' });
    if (req.user.admin === true) return res.json({ ok: true, already: true });
    const cur = (await auth.getUser(req.user.uid)).customClaims || {};
    await auth.setCustomUserClaims(req.user.uid, { ...cur, admin: true });
    await adminSvc.audit(req.user.uid, 'admin.claim-owner', req.user.uid, null);
    res.json({ ok: true, signInAgain: true });
  }));
  app.post('/admin/testers/remove', requireUser, adminLimit, wrap(async (req, res) => { if (!adminOnly(req, res)) return; send(res, await testers.removeEmail(req.user.uid, (req.body || {}).email)); }));
  let dashCache = null;
  app.get('/admin/dashboard', requireUser, adminLimit, wrap(async (req, res) => {
    if (!adminOnly(req, res)) return;
    if (!dashCache || now() - dashCache.at > 60 * 1000 || req.query.fresh === '1') dashCache = { at: now(), data: await adminSvc.dashboard({ aiCostPer1k: Number(rawEnv.AI_COST_PER_1K_INR) || null }) };
    res.json(dashCache.data);
  }));
  app.get('/admin/reports', requireUser, adminLimit, wrap(async (req, res) => {
    if (!adminOnly(req, res)) return;
    const st = ['open', 'fixed', 'rejected', 'all'].includes(req.query.status) ? req.query.status : 'open';
    res.json({ reports: await adminSvc.reportsList({ status: st }) });
  }));
  app.post('/admin/reports/resolve', requireUser, adminLimit, wrap(async (req, res) => {
    if (!adminOnly(req, res)) return;
    const b = req.body || {}; send(res, await adminSvc.resolveReport(req.user.uid, b.id, b.status, b.note));
  }));
  app.get('/admin/search', requireUser, adminLimit, wrap(async (req, res) => {
    if (!adminOnly(req, res)) return;
    res.json(await adminSvc.search(req.query.q));
  }));
  app.get('/admin/log', requireUser, adminLimit, wrap(async (req, res) => {
    if (!adminOnly(req, res)) return;
    res.json({ log: await adminSvc.logList(100) });
  }));

  // Google Play requires full account deletion. Payment records are kept (tax law).
  app.post('/delete-account', requireUser, wrap(async (req, res) => {
    const uid = req.user.uid;
    await db.ref().update({ [`users/${uid}`]: null, [`new_users/${uid}`]: null, [`usage/${uid}`]: null, [`ai_usage/${uid}`]: null, [`consents/${uid}`]: null });
    await parentReport.revoke(uid);
    await auth.deleteUser(uid);
    res.json({ success: true });
  }));

  // ── Age gate + parental consent (DPDP) ──
  // ── v8.3 student class (11 / 12 / Dropper): which chapters the app opens, and which class price applies ──
  const studentClass = createStudentClass({ db, config, now });
  app.get('/profile/class', requireUser, wrap(async (req, res) => { res.set('Cache-Control', 'no-store'); res.json(await studentClass.status(req.user.uid)); }));
  app.post('/profile/class', requireUser, wrap(async (req, res) => send(res, await studentClass.set(req.user.uid, (req.body || {}).cls))));

  app.get('/consent/status', requireUser, wrap(async (req, res) => res.json(await consent.status(req.user.uid))));
  app.post('/profile/dob', requireUser, wrap(async (req, res) => send(res, await consent.setDob(req.user.uid, (req.body || {}).dob))));
  const consentLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => 'c:' + req.user.uid,
    message: { error: 'Too many approval emails. Try again in an hour.', code: 'rate_limited' } });
  app.post('/consent/request', requireUser, consentLimit, wrap(async (req, res) => send(res, await consent.request(req.user.uid, (req.body || {}).parentContact))));
  app.post('/consent/confirm', rateLimit({ windowMs: 15 * 60 * 1000, limit: 20 }), wrap(async (req, res) => {
    const b = req.body || {};
    send(res, await consent.confirm(b.token, b.parentName, b.relation));
  }));

  // ── v7.9 daily study reminder: save this device's push token + time; "practised today" ping ──
  app.get('/reminder', requireUser, wrap(async (req, res) => res.json(await reminders.status(req.user.uid))));
  app.post('/reminder', requireUser, wrap(async (req, res) => send(res, await reminders.set(req.user.uid, req.body))));
  app.post('/reminder/off', requireUser, wrap(async (req, res) => res.json(await reminders.off(req.user.uid))));
  app.post('/reminder/active', requireUser, wrap(async (req, res) => res.json(await reminders.active(req.user.uid))));

  // ── Usage limits (IST day / IST month), enforced here, not in the browser ──
  app.get('/usage/today', requireUser, wrap(async (req, res) => {
    res.json(await usage.today(req.user.uid));
  }));

  const usageBurst = rateLimit({ windowMs: 60 * 1000, limit: 90, standardHeaders: true, legacyHeaders: false,
    keyGenerator: (req) => 'q:' + req.user.uid, message: { error: 'Too many requests. Wait a minute.', code: 'rate_limited' } });
  app.post('/usage/question', requireUser, usageBurst, wrap(async (req, res) => {
    const { mode, questionId } = req.body || {};
    const r = await usage.question(req.user.uid, String(mode || 'practice'), questionId);
    if (r.status) return res.status(r.status).json({ error: r.error });
    res.status(r.allowed ? 200 : 429).json(r);
  }));

  app.post('/usage/mock', requireUser, wrap(async (req, res) => {
    const r = await usage.mock(req.user.uid);
    res.status(r.allowed ? 200 : 429).json(r);
  }));

  // ── AI doubt solver: system prompt is set here; client roles limited to user/assistant ──
  // v7.6: per-account burst limit on top of the daily quota (the global limiter is per IP; many students share school/mobile IPs).
  const aiBurst = rateLimit({ windowMs: 60 * 1000, limit: 5, standardHeaders: true, legacyHeaders: false,
    keyGenerator: (req) => 'u:' + req.user.uid, message: { error: 'Too many doubts at once. Wait a minute.', code: 'rate_limited' } });
  app.post('/ai/chat', requireUser, aiBurst, wrap(async (req, res) => {
    if (!GROQ_API_KEY) return res.status(503).json({ error: 'AI not configured' });
    const cs = await consent.status(req.user.uid);
    if (!cs.allowed) return res.status(451).json({ error: cs.dobSet ? 'A parent needs to approve AI use first.' : 'Add your date of birth first.', consent: cs });
    const messages = cleanChat((req.body || {}).messages);
    if (!messages) return res.status(400).json({ error: 'Send your doubt as the last message' });
    const q = await usage.aiDoubt(req.user.uid);
    if (!q.allowed) return res.status(429).json({ error: 'Daily AI doubt limit reached', plan: q.plan, remaining: 0 });
    const r = await fetchImpl('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${GROQ_API_KEY}` },
      body: JSON.stringify({ model: AI_MODEL, messages, max_tokens: 800, temperature: 0.3 })
    });
    if (!r.ok) { await usage.aiRefund(req.user.uid); throw new HttpError(502, 'AI provider error'); }
    const j = await r.json();
    res.json({ answer: (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '', remaining: q.remaining });
  }));

  // v7.7 Step-by-step PYQ solutions: cached answers cost nothing; a new one uses one AI doubt and is kept only if it
  // matches the official key.
  app.post('/ai/pyq-solution', requireUser, aiBurst, wrap(async (req, res) => {
    const { pid, qid } = req.body || {};
    const c = await pyqSol.solve({ pid, qid, cachedOnly: true });
    if (c.status) return res.status(c.status).json({ error: c.error });
    if (c.cached) return res.json(c);
    const cs = await consent.status(req.user.uid);
    if (!cs.allowed) return res.status(451).json({ error: cs.dobSet ? 'A parent needs to approve AI use first.' : 'Add your date of birth first.', consent: cs });
    const q = await usage.aiDoubt(req.user.uid);
    if (!q.allowed) return res.status(429).json({ error: 'Daily AI doubt limit reached', plan: q.plan, remaining: 0 });
    const r = await pyqSol.solve({ pid, qid, bearer: req.get('authorization') });
    if (r.refund || r.status) await usage.aiRefund(req.user.uid);
    if (r.status) return res.status(r.status).json({ error: r.error });
    res.json(Object.assign({ remaining: r.refund ? q.remaining + 1 : q.remaining }, r.verified === false ? { verified: false } : { sol: r.sol, cached: false }));
  }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    // v8.1: body-parser errors (too large, bad JSON) are the client's fault: 413 / 400, not a 500 in the logs.
    if (err && (err.type === 'entity.too.large' || err.status === 413)) return res.status(413).json({ error: 'Request too large' });
    if (err && (err.type === 'entity.parse.failed' || err instanceof SyntaxError)) return res.status(400).json({ error: 'Bad request' });
    log.error(err);
    res.status(500).json({ error: 'Server error' });
  });

  return app;
}

module.exports = { scrubLog, createApp };
