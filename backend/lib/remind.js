'use strict';
/**
 * v7.9 daily study reminder (IMPROVEMENTS.md Top 5 #4).
 *   users/{uid}/reminder = { on, time: 'HH:MM' (IST, 15-minute steps), tokens: { <hash>: <FCM token> }, app: { <hash>: true },
 *                           lastActiveDay, lastSentDay, updatedAt }   (app = token from the Play app: its link keeps ?src=twa,
 *                           so the app stays in store mode with no prices)
 *   reminders/{HHMM}/{uid} = true   (index so the 15-minute job reads one small node)
 * The scheduled job (netlify/functions/remind.js) sends one push at the student's time, only on days they have not
 * practised yet (the app pings /reminder/active once a day after an answer). Dead tokens are removed.
 * All paths are server-only in database.rules.json.
 */
const crypto = require('crypto');

const TIME = /^([01]\d|2[0-3]):(00|15|30|45)$/;
const TOKEN = /^[A-Za-z0-9:_\-]{20,4096}$/;
const IST = 330 * 60000;
const istDate = (t) => new Date(t + IST).toISOString().slice(0, 10);
function istSlot(t) {
  const d = new Date(t + IST);
  return String(d.getUTCHours()).padStart(2, '0') + ':' + String(Math.floor(d.getUTCMinutes() / 15) * 15).padStart(2, '0');
}
const slotKey = (time) => time.replace(':', '');
const tokenKey = (tok) => crypto.createHash('sha256').update(tok).digest('hex').slice(0, 24);

const MESSAGE = { title: 'JEEForge', body: 'Today\'s 10 questions are ready. Keep your streak going 🔥' };

function createReminders({ db, now = () => Date.now(), send = null, siteUrl = '' }) {
  const val = async (p) => (await db.ref(p).get()).val();

  async function status(uid) {
    const r = (await val(`users/${uid}/reminder`)) || {};
    return { on: !!r.on, time: r.time || null, devices: Object.keys(r.tokens || {}).length };
  }

  /** Turn on (or move) the reminder for this device's token. */
  async function set(uid, body) {
    const { time, token, app } = body || {};
    if (!TIME.test(String(time || ''))) return { status: 400, error: 'Pick a time in 15-minute steps (HH:MM)' };
    if (!TOKEN.test(String(token || ''))) return { status: 400, error: 'This device could not register for notifications' };
    const cur = (await val(`users/${uid}/reminder`)) || {};
    const tokens = Object.assign({}, cur.tokens || {}, { [tokenKey(token)]: token });
    const keys = Object.keys(tokens);
    if (keys.length > 5) keys.slice(0, keys.length - 5).forEach((k) => delete tokens[k]);   // keep the 5 newest devices
    const apps = {};
    Object.keys(tokens).forEach((k) => { if ((cur.app || {})[k]) apps[k] = true; });
    if (app === true) apps[tokenKey(token)] = true; else delete apps[tokenKey(token)];
    const u = {
      [`users/${uid}/reminder/on`]: true,
      [`users/${uid}/reminder/time`]: time,
      [`users/${uid}/reminder/tokens`]: tokens,
      [`users/${uid}/reminder/app`]: Object.keys(apps).length ? apps : null,
      [`users/${uid}/reminder/updatedAt`]: now(),
      [`reminders/${slotKey(time)}/${uid}`]: true
    };
    if (cur.time && cur.time !== time) u[`reminders/${slotKey(cur.time)}/${uid}`] = null;
    await db.ref().update(u);
    return { on: true, time };
  }

  async function off(uid) {
    const cur = (await val(`users/${uid}/reminder`)) || {};
    const u = { [`users/${uid}/reminder/on`]: false, [`users/${uid}/reminder/updatedAt`]: now() };
    if (cur.time) u[`reminders/${slotKey(cur.time)}/${uid}`] = null;
    await db.ref().update(u);
    return { on: false };
  }

  /** The app says "this student practised today" (once a day). */
  async function active(uid) {
    await db.ref(`users/${uid}/reminder/lastActiveDay`).set(istDate(now()));
    return { ok: true };
  }

  /** The 15-minute job: everyone whose time is this slot and who has not practised today. */
  async function run() {
    if (typeof send !== 'function') return { slot: null, sent: 0, skipped: 0, error: 'push not configured' };
    const t = now(), today = istDate(t), slot = istSlot(t);
    const uids = Object.keys((await val(`reminders/${slotKey(slot)}`)) || {});
    let sent = 0, skipped = 0, removed = 0;
    for (const uid of uids) {
      const r = await val(`users/${uid}/reminder`);
      if (!r || !r.on || r.time !== slot || r.lastActiveDay === today || r.lastSentDay === today) { skipped++; continue; }
      const entries = Object.entries(r.tokens || {});
      if (!entries.length) { skipped++; continue; }
      const base = siteUrl.replace(/\/$/, '');
      const dead = new Set();
      for (const inApp of [false, true]) {
        const group = entries.filter(([k]) => !!(r.app || {})[k] === inApp).map(([, tok]) => tok);
        if (!group.length) continue;
        const res = await send(group, { ...MESSAGE, link: base + (inApp ? '/?src=twa&from=reminder' : '/?from=reminder') });
        ((res && res.failed) || []).forEach((x) => dead.add(x));
      }
      const u = { [`users/${uid}/reminder/lastSentDay`]: today };
      entries.forEach(([k, tok]) => { if (dead.has(tok)) { u[`users/${uid}/reminder/tokens/${k}`] = null; u[`users/${uid}/reminder/app/${k}`] = null; removed++; } });
      await db.ref().update(u);
      sent++;
    }
    return { slot, sent, skipped, removed };
  }

  return { status, set, off, active, run };
}

/** firebase-admin messaging → send(tokens, msg) returning the tokens FCM says are dead. */
function fcmSender(messaging) {
  const DEAD = new Set(['messaging/registration-token-not-registered', 'messaging/invalid-registration-token']);
  return async (tokens, msg) => {
    const r = await messaging.sendEachForMulticast({
      tokens,
      notification: { title: msg.title, body: msg.body },
      webpush: { notification: { icon: '/icons/icon-192.png', badge: '/icons/icon-96.png', tag: 'jf-daily' }, fcmOptions: { link: msg.link } }
    });
    const failed = [];
    r.responses.forEach((x, i) => { if (!x.success && x.error && DEAD.has(x.error.code)) failed.push(tokens[i]); });
    return { failed, successCount: r.successCount };
  };
}

module.exports = { createReminders, fcmSender, istSlot, istDate, MESSAGE };
