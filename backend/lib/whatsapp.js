'use strict';
/**
 * v8.1 Weekly parent report on WhatsApp (WhatsApp Business Cloud API, Meta). Off unless WA_TOKEN, WA_PHONE_ID,
 * WA_TEMPLATE, WA_APP_SECRET, WA_VERIFY_TOKEN and WA_LINK_KEY are all set.
 *
 * Consent: the PARENT opts in on their own report page (/parent.html, which only they and the student can open with
 * the link). WhatsApp requires the recipient's opt-in; the student cannot add a number. Under-18 students: a message is
 * sent only if the parent consent of v7.6 (consents/{uid}.status = "granted") exists. Every message ends with
 * "Reply STOP to stop"; STOP (also "UNSUBSCRIBE", "BAND", "रोकें") from that number removes the opt-in at once.
 *
 *  users/{uid}/parent/waOptIn = { phoneHash, phoneEnc, linkEnc, at, lastSentAt }   (server only)
 *  wa_numbers/{phoneHash}     = { uid, at }                                        (server only; for STOP)
 * The phone number and report-link token are stored encrypted (AES-256-GCM, key from WA_LINK_KEY), so a database
 * export alone reveals neither. The weekly message uses an approved UTILITY template with 4 body variables:
 * {{1}} student first name, {{2}} questions this week, {{3}} accuracy, {{4}} report link.
 */
const crypto = require('crypto');
const { buildReport } = require('./parentreport');
const P = require('./plans');

const sha = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');
const DAY = 86400000;
const STOP_WORDS = /^\s*(stop|unsubscribe|band|band karo|रोकें|रोको|बंद)\s*[.!]*\s*$/i;

function keyFrom(secret) { return crypto.createHash('sha256').update('jf-wa|' + String(secret)).digest(); }
function enc(key, text) {
  const iv = crypto.randomBytes(12); const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), body].map((b) => b.toString('base64url')).join('.');
}
function dec(key, s) {
  const [iv, tag, body] = String(s).split('.').map((x) => Buffer.from(x, 'base64url'));
  const d = crypto.createDecipheriv('aes-256-gcm', key, iv); d.setAuthTag(tag);
  return Buffer.concat([d.update(body), d.final()]).toString('utf8');
}
/** Indian mobile → E.164 digits ("919876543210") or null. */
function normPhone(p) {
  const d = String(p || '').replace(/[\s()-]/g, '').replace(/^\+/, '');
  const m = /^(?:91|0)?([6-9]\d{9})$/.exec(d);
  return m ? '91' + m[1] : null;
}

function createWhatsApp({ db, config, now = () => Date.now(), env = {}, fetchImpl = (...a) => fetch(...a), publicSiteUrl = '', log = console }) {
  const { WA_TOKEN, WA_PHONE_ID, WA_TEMPLATE, WA_APP_SECRET, WA_VERIFY_TOKEN, WA_LINK_KEY, WA_TEMPLATE_LANG = 'en' } = env;
  const enabled = !!(WA_TOKEN && WA_PHONE_ID && WA_TEMPLATE && WA_APP_SECRET && WA_VERIFY_TOKEN && WA_LINK_KEY);
  const key = enabled ? keyFrom(WA_LINK_KEY) : null;
  const val = async (p) => (await db.ref(p).get()).val();
  const off = { status: 503, error: 'WhatsApp reports are not switched on yet.' };
  const allowed = async (uid) => P.featureAllowed(config, await val(`users/${uid}/plan`), await val(`users/${uid}/addons`), 'parent_weekly_report', now());
  async function uidForToken(token) {
    if (!/^[0-9a-f]{48}$/.test(String(token || ''))) return null;
    const t = await val(`parent_tokens/${sha(token)}`); return t ? t.uid : null;
  }

  /** Parent page: is WhatsApp available, and is this parent already opted in? */
  async function status(token) {
    if (!enabled) return { enabled: false };
    const uid = await uidForToken(token); if (!uid) return { status: 404, error: 'This link is not valid.' };
    const o = await val(`users/${uid}/parent/waOptIn`);
    return { enabled: true, optedIn: !!o, sendsAt: 'Sunday 7 pm' };
  }

  async function optIn(token, phone, agree) {
    if (!enabled) return off;
    const uid = await uidForToken(token); if (!uid) return { status: 404, error: 'This link is not valid.' };
    if (agree !== true) return { status: 400, error: 'Tick the box to agree to receive the weekly WhatsApp message.' };
    const ph = normPhone(phone); if (!ph) return { status: 400, error: 'Enter a 10-digit Indian mobile number.' };
    if (!(await allowed(uid))) return { status: 402, error: 'Weekly reports are part of the Parent add-on.' };
    const h = sha(ph), t = now();
    const prev = await val(`users/${uid}/parent/waOptIn`);
    const u = { [`users/${uid}/parent/waOptIn`]: { phoneHash: h, phoneEnc: enc(key, ph), linkEnc: enc(key, token), at: t, lastSentAt: 0 }, [`wa_numbers/${h}`]: { uid, at: t } };
    if (prev && prev.phoneHash && prev.phoneHash !== h) u[`wa_numbers/${prev.phoneHash}`] = null;
    await db.ref().update(u);
    return { optedIn: true };
  }

  async function optOut(token) {
    const uid = await uidForToken(token); if (!uid) return { status: 404, error: 'This link is not valid.' };
    return removeFor(uid);
  }
  async function removeFor(uid) {
    const o = await val(`users/${uid}/parent/waOptIn`);
    const u = { [`users/${uid}/parent/waOptIn`]: null };
    if (o && o.phoneHash) u[`wa_numbers/${o.phoneHash}`] = null;
    await db.ref().update(u);
    return { optedIn: false };
  }

  async function sendTemplate(to, params) {
    const r = await fetchImpl(`https://graph.facebook.com/v21.0/${encodeURIComponent(WA_PHONE_ID)}/messages`, {
      method: 'POST', headers: { Authorization: 'Bearer ' + WA_TOKEN, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'template',
        template: { name: WA_TEMPLATE, language: { code: WA_TEMPLATE_LANG }, components: [{ type: 'body', parameters: params.map((text) => ({ type: 'text', text: String(text).slice(0, 200) })) }] } })
    });
    if (!r.ok) { let j = {}; try { j = await r.json(); } catch (e) {} const err = new Error('WhatsApp API ' + r.status); err.code = j.error && j.error.code; throw err; }
  }

  /** Weekly job (scheduled Netlify function, Sunday 19:00 IST). Sends at most `max` messages, never twice in 6 days. */
  async function weekly({ max = 1000 } = {}) {
    if (!enabled) return { enabled: false };
    const nums = (await val('wa_numbers')) || {};
    const res = { sent: 0, skipped: 0, failed: 0, removed: 0 };
    for (const [h, m] of Object.entries(nums)) {
      if (res.sent >= max) break;
      const uid = m && m.uid; const o = uid && await val(`users/${uid}/parent/waOptIn`);
      if (!o || o.phoneHash !== h) { await db.ref(`wa_numbers/${h}`).set(null); res.removed++; continue; }
      if (o.lastSentAt && now() - o.lastSentAt < 6 * DAY) { res.skipped++; continue; }
      if (!(await allowed(uid))) { res.skipped++; continue; }                       // add-on ended: pause, keep opt-in
      const age = await val(`users/${uid}/age`), cons = await val(`consents/${uid}`);
      if (!age || (age.minor && !(cons && cons.status === 'granted'))) { res.skipped++; continue; }   // under 18 needs parent consent
      const token = dec(key, o.linkEnc);
      if (!(await val(`parent_tokens/${sha(token)}`))) { await removeFor(uid); res.removed++; continue; }   // student turned the link off
      const [progress, details, profile] = await Promise.all([val(`users/${uid}/progress`), val(`users/${uid}/details`), val(`users/${uid}/profile`)]);
      const rep = buildReport((progress && progress.data) || {}, details, profile && profile.name, now());
      const link = `${publicSiteUrl.replace(/\/$/, '')}/parent.html#t=${token}`;
      try {
        await sendTemplate(dec(key, o.phoneEnc), [rep.studentFirstName, rep.week.questions, rep.week.accuracy == null ? '—' : rep.week.accuracy + '%', link]);
        await db.ref(`users/${uid}/parent/waOptIn/lastSentAt`).set(now()); res.sent++;
      } catch (e) {
        res.failed++; log.error('[wa] send failed', e.message);
        if (e.code === 131050 || e.code === 131026) { await removeFor(uid); res.removed++; }   // recipient stopped marketing / not on WhatsApp
      }
    }
    return res;
  }

  /** Meta webhook. GET: verification. POST: signature check, then STOP handling. */
  function verify(q) {
    if (enabled && q['hub.mode'] === 'subscribe' && q['hub.verify_token'] && q['hub.verify_token'] === WA_VERIFY_TOKEN) return { challenge: String(q['hub.challenge'] || '') };
    return { status: 403, error: 'Forbidden' };
  }
  function signatureOk(raw, header) {
    if (!enabled || !header) return false;
    const want = 'sha256=' + crypto.createHmac('sha256', WA_APP_SECRET).update(raw).digest('hex');
    const a = Buffer.from(String(header)), b = Buffer.from(want);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  async function inbound(body) {
    let stopped = 0;
    for (const e of (body && body.entry) || []) for (const c of e.changes || []) for (const m of (c.value && c.value.messages) || []) {
      const text = (m.text && m.text.body) || (m.button && m.button.text) || '';
      if (!STOP_WORDS.test(text)) continue;
      const ph = normPhone(m.from); if (!ph) continue;
      const map = await val(`wa_numbers/${sha(ph)}`);
      if (map && map.uid) { await removeFor(map.uid); stopped++; }
    }
    return { ok: true, stopped };
  }

  return { enabled, status, optIn, optOut, weekly, verify, signatureOk, inbound };
}

module.exports = { createWhatsApp, normPhone, STOP_WORDS, enc, dec, keyFrom };
