'use strict';
/**
 * v8.0 Google Play Billing for the Android app (the website keeps Razorpay).
 *
 * Exam passes and add-on passes are ONE-TIME products; v8.3: monthly plans are auto-renewing SUBSCRIPTIONS ("sub": true,
 * base plan id "monthly") — see verifySub below. Prices are set in Play Console:
 *   config.play.products = { "<productId>": { "plan": "basic"|"pro", "term": "monthly"|"exam_pass"|"exam_pass_next", "cls": "11"|"12"|"drop" }
 *                           | { "addon": "parent", "term": ... } }
 * The app buys with obfuscatedAccountId = sha256(uid) (hex), then POSTs { productId, purchaseToken } to /play/verify.
 * The server (never the app) asks Google whether the token is a real, paid purchase of that product for this account,
 * grants the plan with the same rules as a website payment, then CONSUMES the purchase (so the same pass can be bought
 * again next season). A purchase the server refuses is never consumed or acknowledged: Google refunds it by itself
 * after 3 days.
 *   playPurchases/{sha256(token)} = { uid, productId, orderId, status: 'processing'|'granted'|'refused'|'revoked',
 *                                     consumed, test, at }      (server-only in database.rules.json)
 * Refunds and chargebacks: Real-time developer notifications (Pub/Sub push to /play/rtdn?token=…) with
 * voidedPurchaseNotification → the plan or add-on from that purchase is revoked.
 */
const crypto = require('crypto');
const P = require('./plans');

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const TOKEN = /^[A-Za-z0-9._\-]{20,2048}$/;
const API = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/';
const SCOPE = 'https://www.googleapis.com/auth/androidpublisher';

class PlayError extends Error { constructor(status, message, code) { super(message); this.status = status; this.code = code; } }

/** OAuth access token for the Play Developer API from a service account (RS256 JWT → token), cached until expiry. */
function googleToken({ serviceAccount, fetchImpl, now }) {
  let cached = null;
  return async () => {
    if (cached && cached.exp - 60000 > now()) return cached.token;
    if (!serviceAccount || !serviceAccount.client_email || !serviceAccount.private_key) throw new PlayError(503, 'Google Play is not set up on the server yet', 'play_not_configured');
    const iat = Math.floor(now() / 1000);
    const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const unsigned = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({ iss: serviceAccount.client_email, scope: SCOPE, aud: 'https://oauth2.googleapis.com/token', iat, exp: iat + 3600 });
    const sig = crypto.createSign('RSA-SHA256').update(unsigned).sign(serviceAccount.private_key).toString('base64url');
    const r = await fetchImpl('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + unsigned + '.' + sig
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) throw new PlayError(502, 'Could not reach Google Play. Try again in a minute.', 'play_auth');
    cached = { token: j.access_token, exp: now() + (j.expires_in || 3600) * 1000 };
    return cached.token;
  };
}

/** v8.1 "dummy" Google Play for the TEST APK (debug build): its Play-style test sheet returns tokens "sandbox_…".
 *  Accepted only when PLAY_SANDBOX=on AND the account is a tester (users/{uid}/tester, from the owner's tester email
 *  list, lib/testers.js). Google is not called for them; everything else (plan rules, upgrade credit, add-ons, records,
 *  consume, duplicate checks) runs exactly as for a real purchase, recorded as test: true + sandbox: true (no revenue). */
const SANDBOX = /^sandbox_[A-Za-z0-9_-]{20,100}$/;
function createPlay({ db, config, now = () => Date.now(), fetchImpl = (...a) => fetch(...a), serviceAccount = null, packageName, log = console, sandbox = false }) {
  if (serviceAccount && !serviceAccount.client_email && serviceAccount.clientEmail) serviceAccount = { client_email: serviceAccount.clientEmail, private_key: serviceAccount.privateKey };
  const play = config.play || {};
  const pkg = packageName || play.packageName || 'com.jeeforge.app';
  const token = googleToken({ serviceAccount, fetchImpl, now });
  const val = async (p) => (await db.ref(p).get()).val();

  const product = (id) => (Object.prototype.hasOwnProperty.call(play.products || {}, id) ? play.products[id] : null);

  async function google(method, path, sbx) {
    if (sbx) return { ok: true, status: 200, body: method === 'GET' ? sbx : {} };   // sandbox: answer like Google, no call
    const r = await fetchImpl(API + encodeURIComponent(pkg) + path, { method, headers: { Authorization: 'Bearer ' + (await token()) } });
    const j = method === 'GET' ? await r.json().catch(() => ({})) : {};
    return { ok: r.ok, status: r.status, body: j };
  }
  const purchasePath = (productId, purchaseToken) => '/purchases/products/' + encodeURIComponent(productId) + '/tokens/' + encodeURIComponent(purchaseToken);

  async function consume(productId, purchaseToken, key) {
    const r = await google('POST', purchasePath(productId, purchaseToken) + ':consume', SANDBOX.test(purchaseToken) ? {} : null);
    if (r.ok) await db.ref(`playPurchases/${key}/consumed`).set(true);
    else log.error('play consume failed', r.status);
    return r.ok;
  }

  /* ── v8.3 Monthly plans as auto-renewing SUBSCRIPTIONS (config.play.products[id].sub === true, base plan "monthly").
     Google keeps one purchase token for the life of a subscription; every renewal moves expiryTime. The server reads
     purchases.subscriptionsv2 (state + expiry), grants the plan until that expiry, acknowledges the first purchase
     (never consumes), and keeps   playSubs/{sha256(token)} = { uid, productId, plan, cls, expiresAt, state, autoRenew }.
     Renewals, cancellations (stay until expiry), expiry and refunds arrive as RTDN subscriptionNotification. ── */
  const subPath = (purchaseToken) => '/purchases/subscriptionsv2/tokens/' + encodeURIComponent(purchaseToken);
  const ACTIVE = ['SUBSCRIPTION_STATE_ACTIVE', 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD', 'SUBSCRIPTION_STATE_CANCELED'];
  async function readSub(purchaseToken, sbx) {
    const g = await google('GET', subPath(purchaseToken), sbx);
    if (!g.ok) throw new PlayError(g.status === 404 || g.status === 400 ? 400 : 502, g.status === 404 || g.status === 400 ? 'Google Play does not know this subscription' : 'Could not reach Google Play. Try again in a minute.', 'google');
    const b = g.body || {}, li = (b.lineItems || [])[0] || {};
    return { state: b.subscriptionState || '', expiresAt: Date.parse(li.expiryTime || '') || 0, productId: li.productId || '', account: ((b.externalAccountIdentifiers || {}).obfuscatedExternalAccountId) || '',
      ack: b.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED', autoRenew: !!((li.autoRenewingPlan || {}).autoRenewEnabled), test: !!b.testPurchase, linked: b.linkedPurchaseToken || '', orderId: String(b.latestOrderId || '').slice(0, 64) };
  }
  // Write the plan for an active subscription (it owns the plan record while it lasts; a higher paid plan is kept).
  async function applySub(uid, prod, productId, key, sub, t) {
    if (prod.addon) {   // other-class add-on as a subscription: needs a paid plan, like the website
      const path = `users/${uid}/addons/${prod.addon}`, cur = await val(path);
      const q = P.quoteAddon(config, await val(`users/${uid}/plan`), cur, prod.addon, 'monthly', t, await val(`users/${uid}/cls`));
      if (!q.ok && !(cur && cur.lastPaymentId === 'playsub_' + key.slice(0, 40))) throw new PlayError(409, q.error || 'This add-on needs Plus or Pro', 'refused');
      const rec = { expiresAt: sub.expiresAt, activatedAt: (cur && cur.activatedAt) || t, term: 'monthly', lastPaymentId: 'playsub_' + key.slice(0, 40), source: 'play', subscription: true, autoRenew: sub.autoRenew, updatedAt: t };
      await db.ref().update({ [path]: rec, [`playSubs/${key}`]: { uid, productId, addon: prod.addon, expiresAt: sub.expiresAt, state: sub.state, autoRenew: sub.autoRenew, test: sub.test, at: t } });
      return { granted: true };
    }
    const pcls = P.normCls(prod.cls) || '12';
    const cur = P.activePlan(config, await val(`users/${uid}/plan`), t);
    // a plan switch in Google Play (linkedPurchaseToken = the replaced subscription of this same account) takes over its plan
    const linked = sub.linked ? await val(`playSubs/${sha(sub.linked)}`) : null;
    const mine = cur && (cur.lastPaymentId === 'playsub_' + key.slice(0, 40) || (linked && linked.uid === uid && cur.lastPaymentId === 'playsub_' + sha(sub.linked).slice(0, 40)));
    // Lower plan while a higher one is active: refused and left unacknowledged, so Google refunds it (like one-time).
    if (cur && !mine && cur.term !== 'trial' && P.rankOf(config, cur.plan) > P.rankOf(config, prod.plan))
      throw new PlayError(409, 'Your ' + config.plans[cur.plan].name + ' plan is still active. Google Play refunds this subscription within 3 days.', 'refused');
    const rec = { plan: prod.plan, cls: pcls, term: 'monthly', planActivatedAt: mine && cur.plan === prod.plan ? cur.planActivatedAt : t, planExpiresAt: sub.expiresAt,
      amountPaid: P.listPrice(config, prod.plan, 'monthly', pcls) || 0, lastPaymentId: 'playsub_' + key.slice(0, 40), lastOrderId: sub.orderId || 'playsub', source: 'play', subscription: true, autoRenew: sub.autoRenew, updatedAt: t };
    await db.ref().update({ [`users/${uid}/plan`]: rec, [`playSubs/${key}`]: { uid, productId, plan: prod.plan, cls: pcls, expiresAt: sub.expiresAt, state: sub.state, autoRenew: sub.autoRenew, test: sub.test, at: t } });
    return { granted: true, record: rec };
  }
  async function verifySub(uid, prod, productId, purchaseToken) {
    const key = sha(purchaseToken), t = now();
    let sbx = null;
    if (SANDBOX.test(String(purchaseToken))) {
      if (!sandbox) throw new PlayError(403, 'Test purchases are switched off on this server', 'sandbox_off');
      if (!(await val(`users/${uid}/tester`))) throw new PlayError(403, 'Test purchases are only for test accounts', 'not_tester');
      sbx = { subscriptionState: 'SUBSCRIPTION_STATE_ACTIVE', testPurchase: {}, latestOrderId: 'GPA.TEST-' + key.slice(0, 16), externalAccountIdentifiers: { obfuscatedExternalAccountId: sha(uid) },
        lineItems: [{ productId, expiryTime: new Date(t + 30 * P.DAY).toISOString(), autoRenewingPlan: { autoRenewEnabled: true } }] };
    }
    const seen = await val(`playSubs/${key}`);
    if (seen && seen.uid !== uid) throw new PlayError(409, 'This subscription belongs to another JEEForge account', 'other_account');
    const sub = await readSub(purchaseToken, sbx);
    if (sub.state === 'SUBSCRIPTION_STATE_PENDING') return { pending: true };
    if (sub.account !== sha(uid)) throw new PlayError(409, 'This subscription was bought from another JEEForge account', 'other_account');
    if (!ACTIVE.includes(sub.state) || !(sub.expiresAt > t)) throw new PlayError(409, 'This subscription is not active', 'not_active');
    const r = await applySub(uid, prod, productId, key, sub, t);
    if (!sub.ack && !sbx) {
      const a = await google('POST', '/purchases/subscriptions/' + encodeURIComponent(productId) + '/tokens/' + encodeURIComponent(purchaseToken) + ':acknowledge', null);
      if (!a.ok) log.error('play sub acknowledge failed', a.status);
    }
    if (prod.addon) return { success: true, addon: prod.addon, subscription: true, expiresAt: sub.expiresAt };
    return { success: true, plan: prod.plan, cls: P.normCls(prod.cls) || '12', subscription: true, expiresAt: sub.expiresAt };
  }
  async function subNotification(n) {
    const key = sha(n.purchaseToken), rec = await val(`playSubs/${key}`);
    if (!rec) return { result: 'unknown_subscription' };
    const t = now();
    const sub = await readSub(n.purchaseToken, null);
    const prod = product(rec.productId) || (rec.addon ? { addon: rec.addon } : { plan: rec.plan, cls: rec.cls });
    const ownerPath = prod.addon ? `users/${rec.uid}/addons/${prod.addon}` : `users/${rec.uid}/plan`;
    const plan = await val(ownerPath), mine = plan && plan.lastPaymentId === 'playsub_' + key.slice(0, 40);
    if (n.notificationType === 12 || sub.state === 'SUBSCRIPTION_STATE_EXPIRED' || !ACTIVE.includes(sub.state) || !(sub.expiresAt > t)) {
      // revoked (12), expired, on hold or paused: the plan ends now (only if this subscription owns it)
      const end = n.notificationType === 12 ? t : Math.min(t, sub.expiresAt || t);
      const up = { [`playSubs/${key}/state`]: sub.state || 'ended', [`playSubs/${key}/expiresAt`]: end };
      if (mine) up[ownerPath + (prod.addon ? '/expiresAt' : '/planExpiresAt')] = end;
      await db.ref().update(up);
      return { result: 'ended' };
    }
    if (mine || (prod.addon ? !P.addonActive(plan, t) : !P.activePlan(config, plan, t))) await applySub(rec.uid, prod, rec.productId, key, sub, t);
    else await db.ref(`playSubs/${key}`).update({ expiresAt: sub.expiresAt, state: sub.state, autoRenew: sub.autoRenew });
    return { result: sub.autoRenew ? 'renewed' : 'cancelled_until_expiry' };
  }

  /** POST /play/verify { productId, purchaseToken } */
  async function verify(uid, body) {
    const { productId, purchaseToken } = body || {};
    const prod = product(String(productId || ''));
    if (!prod) throw new PlayError(400, 'Unknown product', 'bad_product');
    if (!TOKEN.test(String(purchaseToken || ''))) throw new PlayError(400, 'Bad purchase token', 'bad_token');
    if (prod.sub) return verifySub(uid, prod, String(productId), String(purchaseToken));
    const key = sha(purchaseToken);
    let sbx = null;
    if (SANDBOX.test(String(purchaseToken))) {
      if (!sandbox) throw new PlayError(403, 'Test purchases are switched off on this server', 'sandbox_off');
      if (!(await val(`users/${uid}/tester`))) throw new PlayError(403, 'Test purchases are only for test accounts', 'not_tester');
      sbx = { purchaseState: 0, obfuscatedExternalAccountId: sha(uid), purchaseType: 0, orderId: 'GPA.TEST-' + key.slice(0, 16), productId };
    }

    const seen = await val(`playPurchases/${key}`);
    if (seen) {
      if (seen.uid !== uid) throw new PlayError(409, 'This purchase belongs to another JEEForge account', 'other_account');
      if (seen.status === 'granted') { if (!seen.consumed) await consume(productId, purchaseToken, key); return { result: 'already' }; }
      if (seen.status === 'refused') throw new PlayError(409, seen.message || 'This purchase could not be used. Google Play refunds it within 3 days.', 'refused');
      if (seen.status === 'revoked') throw new PlayError(409, 'This purchase was refunded', 'revoked');
    }

    const g = await google('GET', purchasePath(productId, purchaseToken), sbx);
    if (!g.ok) throw new PlayError(g.status === 404 || g.status === 400 ? 400 : 502, g.status === 404 || g.status === 400 ? 'Google Play does not know this purchase' : 'Could not reach Google Play. Try again in a minute.', 'google');
    const p = g.body || {};
    if (p.purchaseState === 2) return { pending: true };
    if (p.purchaseState !== 0) throw new PlayError(400, 'This purchase was cancelled', 'cancelled');
    if (p.obfuscatedExternalAccountId !== sha(uid)) throw new PlayError(409, 'This purchase was made from another JEEForge account', 'other_account');
    const test = p.purchaseType === 0;

    // Claim the token (the app may retry, and two devices may race). A claim left by a crashed run is retried after 2 min.
    const t = now();
    const claim = await db.ref(`playPurchases/${key}`).transaction((cur) => {
      if (cur && !(cur.status === 'processing' && cur.claimedAt < t - 120000)) return undefined;
      return { uid, productId, status: 'processing', claimedAt: t };
    });
    if (!claim.committed) return { result: 'already' };

    const orderKey = 'play_' + key.slice(0, 40);
    const rec = { uid, productId, orderId: String(p.orderId || '').slice(0, 64), at: t, test, consumed: false, ...(sbx ? { sandbox: true } : {}) };
    const refuse = async (message) => {
      await db.ref(`playPurchases/${key}`).set({ ...rec, status: 'refused', message });
      throw new PlayError(409, message + ' Google Play refunds this purchase within 3 days.', 'refused');
    };
    const updates = {};
    const scRec = await val(`users/${uid}/cls`);
    const studentCls = (scRec && P.normCls(scRec.cls)) || '12';
    if (prod.addon) {
      const q = P.quoteAddon(config, await val(`users/${uid}/plan`), await val(`users/${uid}/addons/${prod.addon}`), prod.addon, prod.term, t, studentCls);
      if (!q.ok) await refuse(q.error);
      const order = { planId: prod.addon, term: prod.term, listAmount: q.listAmount, kind: 'play' };
      const a = P.addonAfterPayment(config, await val(`users/${uid}/addons/${prod.addon}`), order, orderKey, orderKey, t);
      updates[`users/${uid}/addons/${prod.addon}`] = { ...a, source: 'play' };
    } else {
      const planRec = await val(`users/${uid}/plan`);
      // v8.3: the product says which class it is for (plus11_*, plus_* = 12, plusdrop_*); Google charged its own price.
      const pcls = P.normCls(prod.cls) || '12';
      const q = P.quote(config, planRec, prod.plan, prod.term, t, pcls);
      if (!q.ok) await refuse(q.error);
      const order = { planId: prod.plan, term: prod.term, listAmount: q.listAmount, kind: 'play', cls: pcls, studentCls };
      const d = P.planAfterPayment(config, planRec, order, orderKey, orderKey, t);
      if (!d.ok) await refuse('You already have a higher plan.');
      const r = { ...d.record, source: 'play' };
      // Google charges the full price, so on an upgrade the unused value of the old plan becomes extra days of the new one.
      if (q.kind === 'upgrade' && q.credit > 0) r.planExpiresAt += Math.floor((r.planExpiresAt - t) * (q.credit / q.listAmount));
      updates[`users/${uid}/plan`] = r;
    }
    updates[`playPurchases/${key}`] = { ...rec, status: 'granted' };
    await db.ref().update(updates);
    await consume(productId, purchaseToken, key);
    return { success: true, ...(prod.addon ? { addon: prod.addon } : { plan: prod.plan, cls: P.normCls(prod.cls) || '12' }) };
  }

  /** Pub/Sub push from Play (Real-time developer notifications). Only refunds/chargebacks change anything. */
  async function rtdn(pushBody) {
    let msg = null;
    try { msg = JSON.parse(Buffer.from(((pushBody || {}).message || {}).data || '', 'base64').toString('utf8')); } catch (e) { msg = null; }
    if (!msg || (msg.packageName && msg.packageName !== pkg)) return { result: 'ignored' };
    if (msg.subscriptionNotification && msg.subscriptionNotification.purchaseToken) return subNotification(msg.subscriptionNotification);
    const v = msg.voidedPurchaseNotification;
    if (!v || !v.purchaseToken) return { result: msg.testNotification ? 'test' : 'ignored' };
    const key = sha(v.purchaseToken);
    const rec = await val(`playPurchases/${key}`);
    if (!rec) return { result: 'unknown_purchase' };
    const orderKey = 'play_' + key.slice(0, 40);
    const updates = { [`playPurchases/${key}/status`]: 'revoked', [`playPurchases/${key}/revokedAt`]: now() };
    const plan = await val(`users/${rec.uid}/plan`);
    if (plan && plan.lastPaymentId === orderKey) updates[`users/${rec.uid}/plan`] = { plan: 'free', planExpiresAt: 0, revokedAt: now(), revokedPaymentId: orderKey };
    const addons = (await val(`users/${rec.uid}/addons`)) || {};
    Object.keys(addons).forEach((id) => {
      if (addons[id] && addons[id].lastPaymentId === orderKey) updates[`users/${rec.uid}/addons/${id}`] = { expiresAt: 0, revokedAt: now(), revokedPaymentId: orderKey };
    });
    await db.ref().update(updates);
    return { result: 'revoked' };
  }

  return { verify, rtdn, product };
}

module.exports = { createPlay, googleToken, PlayError, sha };
